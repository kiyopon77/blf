from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from app.core.database import get_db
from app.core.dependencies import require_admin, ensure_society_access
from app.models.payment import Payment, MilestoneStatus
from app.schemas.payment import PaymentUpdate, PaymentResponse

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.put("/{payment_id}", response_model=PaymentResponse)
def update_payment(payment_id: int, data: PaymentUpdate, db: Session = Depends(get_db), user=Depends(require_admin)):

    payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    ensure_society_access(user, payment.sale.floor.plot.society_id)

    next_total = data.total_amount if data.total_amount is not None else payment.total_amount
    next_paid = data.paid_amount if data.paid_amount is not None else payment.paid_amount
    if next_total is not None and float(next_total) < 0:
        raise HTTPException(status_code=400, detail="Milestone amount cannot be negative")
    if next_paid is not None and float(next_paid) < 0:
        raise HTTPException(status_code=400, detail="Paid amount cannot be negative")
    if next_total is not None and next_paid is not None and float(next_paid) > float(next_total):
        raise HTTPException(status_code=400, detail="Paid amount cannot exceed the milestone amount")

    if data.total_amount is not None:
        payment.total_amount = data.total_amount

    if data.paid_amount is not None:
        payment.paid_amount = data.paid_amount

    if data.due_date is not None:
        payment.due_date = data.due_date

    if data.mratio is not None:
        payment.mratio = data.mratio

    
    if payment.total_amount is not None and float(payment.total_amount) > 0:
        if payment.paid_amount is not None and float(payment.paid_amount) >= float(payment.total_amount):
            payment.status = MilestoneStatus.DONE
        else:
            payment.status = MilestoneStatus.PENDING

        if payment.paid_amount is not None and float(payment.paid_amount) > 0:
            payment.paid_at = data.paid_at or payment.paid_at or datetime.utcnow()
        else:
            payment.paid_at = None
    else:
        # fallback manual override when status is provided
        if data.status is not None:
            payment.status = data.status
            if data.status == MilestoneStatus.DONE:
                payment.paid_at = data.paid_at or datetime.utcnow()
            else:
                payment.paid_at = None

    db.commit()
    db.refresh(payment)
    return payment
