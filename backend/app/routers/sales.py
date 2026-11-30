from fastapi import APIRouter, Depends, HTTPException, status, Query, Header
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, validate_recent_password, get_effective_society_id, ensure_society_access
from app.models.sale import Sale, SaleStatus
from app.models.floor import Floor, InventoryStatus
from app.models.plot import Plot
from app.models.payment import Payment, MilestoneType, MilestoneStatus
from app.models.broker import Broker
from app.models.customer import Customer
from app.models.coapplicant import CoApplicant
from app.schemas.sale import SaleCreate, SaleStatusUpdate, SaleResponse, SaleDetailResponse, SaleUpdate, FloorInfoResponse, FloorCodeSaleResponse, MoveCustomerToCoApplicant, PromoteCoApplicant
from app.services.pii import encrypt_value, lookup_hash, normalize_pan
from app.schemas.payment import PaymentResponse
from app.models.hold import FloorHold, HoldStatus
from typing import List, Optional
from datetime import datetime

router = APIRouter(prefix="/sales", tags=["Sales"])


@router.get("", response_model=List[SaleResponse])
def get_sales(
    society_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    user=Depends(require_admin)
):
    scoped_society_id = get_effective_society_id(user, society_id)
    query = db.query(Sale)
    if scoped_society_id is not None:
        query = query.join(Floor, Sale.floor_id == Floor.floor_id).join(Plot, Floor.plot_id == Plot.plot_id).filter(
            Plot.society_id == scoped_society_id
        )
    return query.all()


@router.get("/floor-code-info", response_model=List[FloorCodeSaleResponse])
def get_floor_code_info_with_sales(
    society_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    user=Depends(require_admin)
):
    scoped_society_id = get_effective_society_id(user, society_id)
    query = db.query(Sale, Floor, Plot).join(
        Floor, Sale.floor_id == Floor.floor_id
    ).join(
        Plot, Floor.plot_id == Plot.plot_id
    )

    if scoped_society_id is not None:
        query = query.filter(Plot.society_id == scoped_society_id)

    rows = query.order_by(Plot.plot_code.asc(), Floor.floor_no.asc()).all()

    return [
        FloorCodeSaleResponse(
            sale_id=sale.sale_id,
            floor_id=floor.floor_id,
            plot_id=plot.plot_id,
            society_id=plot.society_id,
            plot_code=plot.plot_code,
            floor_no=floor.floor_no,
            floor_code=f"{plot.plot_code}-{floor.floor_no}",
            broker_id=sale.broker_id,
            customer_id=sale.customer_id,
            total_value=float(sale.total_value),
            commission_amount=float(sale.commission_amount) if sale.commission_amount is not None else None,
            status=sale.status,
            initiated_at=sale.initiated_at,
        )
        for sale, floor, plot in rows
    ]


@router.get("/{sale_id}", response_model=SaleDetailResponse)
def get_sale(sale_id: int, db: Session = Depends(get_db), user=Depends(require_admin)):
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    ensure_society_access(user, sale.floor.plot.society_id)
    total_paid_amount = sum(float(p.paid_amount or 0) for p in sale.payments)
    total_amount = sum(float(p.total_amount or 0) for p in sale.payments)
    return SaleDetailResponse(
        sale_id=sale.sale_id,
        total_value=float(sale.total_value),
        commission_amount=float(sale.commission_amount) if sale.commission_amount else None,
        status=sale.status,
        initiated_at=sale.initiated_at,
        broker_name=sale.broker.broker_name if sale.broker else "Direct Sale",
        customer_name=sale.customer.full_name,
        customer_kyc_status=sale.customer.kyc_status,
        floor_no=sale.floor.floor_no,
        plot_code=sale.floor.plot.plot_code,
        floor=FloorInfoResponse(
            floor_id=sale.floor.floor_id,
            plot_id=sale.floor.plot_id,
            floor_no=sale.floor.floor_no,
            status=sale.floor.status.value,
            active_sale_id=sale.floor.active_sale_id
        ),
        payments=sale.payments,
        total_paid_amount=total_paid_amount,
        total_amount=total_amount
    )


@router.post("", response_model=SaleResponse, status_code=status.HTTP_201_CREATED)
def create_sale(data: SaleCreate, db: Session = Depends(get_db), user=Depends(require_admin)):

    floor = db.query(Floor).filter(Floor.floor_id == data.floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    ensure_society_access(user, floor.plot.society_id)

    if floor.status not in (InventoryStatus.AVAILABLE, InventoryStatus.HOLD):
        raise HTTPException(status_code=400, detail=f"Floor is not available — current status: {floor.status}")

    broker = None
    if data.broker_id is not None:
        broker = db.query(Broker).filter(Broker.broker_id == data.broker_id).first()
        if not broker:
            raise HTTPException(status_code=404, detail="Broker not found")

    customer = db.query(Customer).filter(Customer.customer_id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    if (broker and broker.society_id != floor.plot.society_id) or customer.society_id != floor.plot.society_id:
        raise HTTPException(status_code=400, detail="Broker/Customer must belong to same society")
    
    if floor.active_sale_id is not None:
        raise HTTPException(status_code=400, detail="Floor already has an active sale")

    # ✅ create sale
    sale = Sale(**data.model_dump(exclude={"payments", "payment_plan"}))
    db.add(sale)
    db.flush()

    # ✅ update floor
    floor.status = InventoryStatus.HOLD
    floor.active_sale_id = sale.sale_id
    floor.hold_expires_at = None
    active_hold = db.query(FloorHold).filter(FloorHold.floor_id == floor.floor_id, FloorHold.status == HoldStatus.ACTIVE).first()
    if active_hold:
        active_hold.status = HoldStatus.CONVERTED

    # ✅ NEW payment structure
    payments_by_milestone = {}
    for milestone in MilestoneType:
        payment = Payment(
            sale_id=sale.sale_id,
            milestone=milestone,
            total_amount=0,
            paid_amount=0,
            status=MilestoneStatus.PENDING
        )
        db.add(payment)
        payments_by_milestone[milestone] = payment

    if data.payments:
        for payload in data.payments:
            payment = payments_by_milestone.get(payload.milestone)
            if not payment:
                continue

            if payload.total_amount is not None:
                payment.total_amount = payload.total_amount

            if payload.paid_amount is not None:
                payment.paid_amount = payload.paid_amount

            if payload.mratio is not None:
                payment.mratio = payload.mratio

            if payload.due_date is not None:
                payment.due_date = payload.due_date

            if payload.paid_at is not None:
                payment.paid_at = payload.paid_at

            if payment.total_amount is not None and payment.paid_amount is not None:
                if payment.paid_amount >= payment.total_amount:
                    payment.status = MilestoneStatus.DONE
                    if payment.paid_at is None:
                        payment.paid_at = datetime.utcnow()
                else:
                    payment.status = MilestoneStatus.PENDING
                    payment.paid_at = None
            elif payload.status is not None:
                payment.status = payload.status
                if payload.status == MilestoneStatus.DONE:
                    payment.paid_at = payload.paid_at or datetime.utcnow()
                else:
                    payment.paid_at = None

    ratios = {
        "30:10:60": {MilestoneType.ATS: 30, MilestoneType.SUPERSTRUCTURE: 10, MilestoneType.REGISTRY: 60},
        "30:70": {MilestoneType.ATS: 30, MilestoneType.SUPERSTRUCTURE: 70},
        "40:60": {MilestoneType.ATS: 40, MilestoneType.SUPERSTRUCTURE: 60},
    }
    plan_value = data.payment_plan.value
    token = payments_by_milestone[MilestoneType.TOKEN]
    token_total = float(token.total_amount or 0)
    ats_allocation = float(data.total_value) * ratios[plan_value][MilestoneType.ATS] / 100
    if token_total > ats_allocation:
        raise HTTPException(status_code=400, detail="Token total cannot exceed the ATS allocation")
    for milestone, payment in payments_by_milestone.items():
        payment.mratio = data.payment_plan
        if milestone == MilestoneType.TOKEN:
            continue
        ratio = ratios[plan_value].get(milestone)
        payment.total_amount = (float(data.total_value) * ratio / 100) if ratio is not None else 0
        if milestone == MilestoneType.ATS:
            payment.total_amount = max(float(payment.total_amount) - token_total, 0)

    db.commit()
    db.refresh(sale)
    return sale


@router.put("/{sale_id}/status", response_model=SaleResponse)
def update_sale_status(sale_id: int, data: SaleStatusUpdate, db: Session = Depends(get_db), admin=Depends(require_admin), x_reauth_token: Optional[str] = Header(default=None)):
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    ensure_society_access(admin, sale.floor.plot.society_id)

    if data.status == SaleStatus.CANCELLED:
        validate_recent_password(admin, x_reauth_token)

    if data.status == SaleStatus.SOLD:
        pending = [payment for payment in sale.payments if payment.status != MilestoneStatus.DONE]
        paid_total = sum(float(payment.paid_amount or 0) for payment in sale.payments)
        if pending or paid_total < float(sale.total_value):
            remaining = max(float(sale.total_value) - paid_total, 0)
            raise HTTPException(
                status_code=400,
                detail=f"Complete all payment milestones and collect the remaining amount ({remaining:.2f}) before completing the sale",
            )

    sale.status = data.status

    # update floor status accordingly
    floor = db.query(Floor).filter(Floor.floor_id == sale.floor_id).first()
    if floor and floor.active_sale_id == sale.sale_id:
        if data.status == SaleStatus.SOLD:
            floor.status = InventoryStatus.SOLD
            floor.active_sale_id = sale.sale_id
        elif data.status == SaleStatus.CANCELLED:
            # Keep sale record details unchanged, but release floor for a new sale.
            floor.status = InventoryStatus.AVAILABLE
            floor.active_sale_id = None
        elif data.status == SaleStatus.HOLD:
            floor.status = InventoryStatus.HOLD
            floor.active_sale_id = sale.sale_id
        elif data.status == SaleStatus.INVESTOR_UNIT:
            floor.status = InventoryStatus.INVESTOR_UNIT
            floor.active_sale_id = sale.sale_id

    db.commit()
    db.refresh(sale)
    return sale


@router.get("/{sale_id}/payments", response_model=List[PaymentResponse])
def get_sale_payments(sale_id: int, db: Session = Depends(get_db), user=Depends(require_admin)):
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    ensure_society_access(user, sale.floor.plot.society_id)
    return sale.payments



@router.put("/{sale_id}", response_model=SaleResponse)
def update_sale(sale_id: int, data: SaleUpdate, db: Session = Depends(get_db), admin=Depends(require_admin)):
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    ensure_society_access(admin, sale.floor.plot.society_id)
    values = data.model_dump(exclude_none=True)
    if "customer_id" in values:
        customer = db.query(Customer).filter(Customer.customer_id == values["customer_id"]).first()
        if not customer or customer.society_id != sale.floor.plot.society_id:
            raise HTTPException(status_code=400, detail="Customer must belong to the same society")
    for key, value in values.items():
        setattr(sale, key, value)
    db.commit()
    db.refresh(sale)
    return sale


@router.post("/{sale_id}/move-customer-to-coapplicant", response_model=SaleResponse)
def move_customer_to_coapplicant(sale_id: int, data: MoveCustomerToCoApplicant, db: Session = Depends(get_db), admin=Depends(require_admin), x_reauth_token: Optional[str] = Header(default=None)):
    validate_recent_password(admin, x_reauth_token)
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).with_for_update().first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    ensure_society_access(admin, sale.floor.plot.society_id)
    old_customer = sale.customer
    new_customer = db.query(Customer).filter(Customer.customer_id == data.new_primary_customer_id).first()
    if not new_customer or new_customer.society_id != old_customer.society_id:
        raise HTTPException(status_code=400, detail="New primary customer must belong to the same society")
    if new_customer.customer_id == old_customer.customer_id:
        raise HTTPException(status_code=400, detail="Select a different primary customer")
    existing = db.query(CoApplicant).filter(CoApplicant.customer_id == new_customer.customer_id, CoApplicant.full_name == old_customer.full_name, CoApplicant.phone == old_customer.phone).first()
    if not existing:
        db.add(CoApplicant(customer_id=new_customer.customer_id, full_name=old_customer.full_name or "Unnamed customer", phone=old_customer.phone, email=old_customer.email, address=old_customer.address, kyc_status=old_customer.kyc_status))
    sale.customer_id = new_customer.customer_id
    db.commit()
    db.refresh(sale)
    return sale


@router.post("/{sale_id}/promote-coapplicant", response_model=SaleResponse)
def promote_coapplicant(sale_id: int, data: PromoteCoApplicant, db: Session = Depends(get_db), admin=Depends(require_admin), x_reauth_token: Optional[str] = Header(default=None)):
    validate_recent_password(admin, x_reauth_token)
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).with_for_update().first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    ensure_society_access(admin, sale.floor.plot.society_id)
    promoted = db.query(CoApplicant).filter(CoApplicant.coapplicant_id == data.coapplicant_id, CoApplicant.customer_id == sale.customer_id).with_for_update().first()
    if not promoted:
        raise HTTPException(status_code=404, detail="Co-applicant is not linked to this sale's primary customer")
    pan = normalize_pan(promoted.pan)
    if pan and db.query(Customer).filter(Customer.pan_hash == lookup_hash(pan)).first():
        raise HTTPException(status_code=400, detail="This co-applicant PAN already belongs to a customer record")
    old_customer = sale.customer
    new_customer = Customer(society_id=old_customer.society_id, full_name=promoted.full_name, phone=promoted.phone, email=promoted.email, address=promoted.address, kyc_status=promoted.kyc_status, pan=None, pan_encrypted=encrypt_value(pan), pan_hash=lookup_hash(pan))
    db.add(new_customer)
    db.flush()
    for coapplicant in list(old_customer.coapplicants):
        if coapplicant.coapplicant_id != promoted.coapplicant_id:
            coapplicant.customer_id = new_customer.customer_id
    db.add(CoApplicant(customer_id=new_customer.customer_id, full_name=old_customer.full_name or "Unnamed customer", phone=old_customer.phone, email=old_customer.email, address=old_customer.address, kyc_status=old_customer.kyc_status))
    sale.customer_id = new_customer.customer_id
    db.delete(promoted)
    db.commit()
    db.refresh(sale)
    return sale


@router.delete("/{sale_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sale(sale_id: int, db: Session = Depends(get_db), admin=Depends(require_admin)):
    sale = db.query(Sale).filter(Sale.sale_id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    floor = db.query(Floor).filter(Floor.floor_id == sale.floor_id).first()
    if floor and floor.active_sale_id == sale.sale_id:
        floor.status = InventoryStatus.AVAILABLE
        floor.active_sale_id = None

    db.delete(sale)
    db.commit()
