from fastapi import APIRouter, Depends, HTTPException, status, Query, Header
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_recent_password, validate_recent_password, get_effective_society_id, ensure_society_access, is_admin
from app.models.broker import Broker
from app.schemas.broker import BrokerCreate, BrokerUpdate, BrokerResponse, BrokerSensitiveResponse
from app.services.pii import encrypt_value, decrypt_value, lookup_hash, mask_pan, mask_aadhaar, normalize_pan, normalize_aadhaar
from typing import List, Optional
from app.models.sale import Sale
from app.models.payment import Payment, MilestoneStatus

router = APIRouter(prefix="/brokers", tags=["Brokers"])


def broker_response(broker: Broker) -> dict:
    data = {column.name: getattr(broker, column.name) for column in Broker.__table__.columns
            if not column.name.endswith("_encrypted") and not column.name.endswith("_hash")}
    data["pan"] = mask_pan(decrypt_value(broker.pan_encrypted))
    data["aadhaar"] = mask_aadhaar(decrypt_value(broker.aadhaar_encrypted))
    return data


@router.get("", response_model=List[BrokerResponse])
def get_brokers(
    society_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    scoped_society_id = get_effective_society_id(user, society_id)
    query = db.query(Broker)
    if scoped_society_id is not None:
        query = query.filter(Broker.society_id == scoped_society_id)
    return [broker_response(item) for item in query.all()]


@router.get("/performance")
def broker_performance(society_id: Optional[int] = Query(default=None), db: Session = Depends(get_db), user=Depends(require_admin)):
    scoped = get_effective_society_id(user, society_id)
    query = db.query(Broker)
    if scoped is not None: query = query.filter(Broker.society_id == scoped)
    result = []
    for broker in query.all():
        sales = db.query(Sale).filter(Sale.broker_id == broker.broker_id).all()
        sale_ids = [sale.sale_id for sale in sales]
        payments = db.query(Payment).filter(Payment.sale_id.in_(sale_ids)).all() if sale_ids else []
        customers = [sale.customer_id for sale in sales]
        stages = {name: sum(1 for sale in sales if sale.status.value == name) for name in ("HOLD", "SOLD", "CANCELLED", "INVESTOR_UNIT")}
        result.append({"broker_id": broker.broker_id, "broker_name": broker.broker_name or "Unnamed broker", "sales_count": len(sales), "sales_value": float(sum((sale.total_value or 0) for sale in sales)), "unique_customers": len(set(customers)), "repeat_customers": len(customers) - len(set(customers)), "amount_due": float(sum((p.total_amount or 0) for p in payments)), "amount_paid": float(sum((p.paid_amount or 0) for p in payments)), "milestones_done": sum(1 for p in payments if p.status == MilestoneStatus.DONE), "milestones_total": len(payments), "stages": stages})
    return result


@router.get("/{broker_id}", response_model=BrokerResponse)
def get_broker(broker_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    broker = db.query(Broker).filter(Broker.broker_id == broker_id).first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker not found")
    ensure_society_access(user, broker.society_id)
    return broker_response(broker)


@router.get("/{broker_id}/sensitive", response_model=BrokerSensitiveResponse)
def reveal_broker_identity(broker_id: int, db: Session = Depends(get_db), user=Depends(require_recent_password)):
    broker = db.query(Broker).filter(Broker.broker_id == broker_id).first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker not found")
    ensure_society_access(user, broker.society_id)
    return {"pan": decrypt_value(broker.pan_encrypted), "aadhaar": decrypt_value(broker.aadhaar_encrypted)}


@router.post("", response_model=BrokerResponse, status_code=status.HTTP_201_CREATED)
def create_broker(data: BrokerCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    ensure_society_access(current_user, data.society_id)

    #  Prevent duplicate phone
    if data.phone:
        existing = db.query(Broker).filter(Broker.phone == data.phone).first()
        if existing:
            raise HTTPException(status_code=400, detail="Phone already exists")

    broker_data = data.model_dump()
    pan = normalize_pan(broker_data.pop("pan", None))
    aadhaar = normalize_aadhaar(broker_data.pop("aadhaar", None))
    for field, value in (("PAN", pan), ("Aadhaar", aadhaar)):
        if value:
            hash_column = Broker.pan_hash if field == "PAN" else Broker.aadhaar_hash
            if db.query(Broker).filter(hash_column == lookup_hash(value)).first():
                raise HTTPException(status_code=400, detail=f"{field} already exists")
    if not is_admin(current_user):
        broker_data["user_id"] = current_user.user_id
    broker = Broker(**broker_data, pan_encrypted=encrypt_value(pan), pan_hash=lookup_hash(pan),
                    aadhaar_encrypted=encrypt_value(aadhaar), aadhaar_hash=lookup_hash(aadhaar))
    db.add(broker)
    db.commit()
    db.refresh(broker)
    return broker_response(broker)


@router.put("/{broker_id}", response_model=BrokerResponse)
def update_broker(broker_id: int, data: BrokerUpdate, db: Session = Depends(get_db), admin=Depends(require_admin), x_reauth_token: Optional[str] = Header(default=None)):
    broker = db.query(Broker).filter(Broker.broker_id == broker_id).first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker not found")
    if {"pan", "aadhaar"} & data.model_fields_set:
        validate_recent_password(admin, x_reauth_token)

    update_data = data.model_dump(exclude_none=True)
    pan = normalize_pan(update_data.pop("pan", None))
    aadhaar = normalize_aadhaar(update_data.pop("aadhaar", None))

    #  prevent user_id null
    if "user_id" in update_data and update_data["user_id"] is None:
        raise HTTPException(status_code=400, detail="user_id cannot be null")

    #  prevent duplicate phone
    if "phone" in update_data:
        existing = db.query(Broker).filter(
            Broker.phone == update_data["phone"],
            Broker.broker_id != broker_id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="Phone already exists")

    for key, value in update_data.items():
        setattr(broker, key, value)
    if pan:
        duplicate = db.query(Broker).filter(Broker.pan_hash == lookup_hash(pan), Broker.broker_id != broker_id).first()
        if duplicate: raise HTTPException(status_code=400, detail="PAN already exists")
        broker.pan_encrypted, broker.pan_hash = encrypt_value(pan), lookup_hash(pan)
    if aadhaar:
        duplicate = db.query(Broker).filter(Broker.aadhaar_hash == lookup_hash(aadhaar), Broker.broker_id != broker_id).first()
        if duplicate: raise HTTPException(status_code=400, detail="Aadhaar already exists")
        broker.aadhaar_encrypted, broker.aadhaar_hash = encrypt_value(aadhaar), lookup_hash(aadhaar)

    db.commit()
    db.refresh(broker)
    return broker_response(broker)


@router.delete("/{broker_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_broker(broker_id: int, db: Session = Depends(get_db), admin=Depends(require_admin)):
    broker = db.query(Broker).filter(Broker.broker_id == broker_id).first()
    if not broker:
        raise HTTPException(status_code=404, detail="Broker not found")
    db.delete(broker)
    db.commit()
