from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, get_effective_society_id, ensure_society_access, role_value
from app.models.floor import Floor, InventoryStatus
from app.models.plot import Plot
from app.models.sale import Sale, SaleStatus
from app.models.floor_log import FloorStatusLog
from app.models.user import User
from app.schemas.floor import FloorCreate, FloorStatusUpdate, FloorResponse, FloorUpdate
from app.schemas.floor_log import FloorLogResponse
from app.schemas.floor import FloorNoteResponse, FloorNoteUpdate
from app.schemas.hold import HoldCreate, HoldRelease, HoldResponse
from app.models.hold import FloorHold, HoldStatus
from app.models.broker import Broker
from app.models.payment import Payment
from app.models.audit_log import AuditLog
from datetime import datetime
from typing import List, Optional
import os
import logging
from pathlib import Path

router = APIRouter(prefix="/floors", tags=["Floors"])
logger = logging.getLogger(__name__)

# ── S3 / Railway Bucket ─────────────────────────────────
NOTES_DIRECTORY = Path(os.environ.get("NOTES_STORAGE_DIR", Path(__file__).resolve().parents[2] / "uploads" / "notes"))


def _note_path(plot_id: int, floor_id: int) -> Path:
    return NOTES_DIRECTORY / f"{plot_id}_{floor_id}.txt"


def _default_note_content(floor) -> str:
    return (
        f"Floor ID: {floor.floor_id}\n"
        f"Plot ID: {floor.plot_id}\n"
        f"Floor No: {floor.floor_no}\n"
        "Add your notes here...\n"
    )


def _write_note(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def _read_note(path: Path) -> Optional[str]:
    return path.read_text(encoding="utf-8") if path.exists() else None


# ── Routes ──────────────────────────────────────────────

@router.get("", response_model=List[FloorResponse])
def get_floors(
    society_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    scoped_society_id = get_effective_society_id(user, society_id)
    expire_due_holds(db, scoped_society_id)
    query = db.query(Floor)
    if scoped_society_id is not None:
        query = query.join(Plot, Floor.plot_id == Plot.plot_id).filter(Plot.society_id == scoped_society_id)
    return query.all()


@router.get("/{floor_id}", response_model=FloorResponse)
def get_floor(floor_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(user, floor.plot.society_id)
    return floor


@router.post("", response_model=FloorResponse, status_code=status.HTTP_201_CREATED)
def create_floor(data: FloorCreate, db: Session = Depends(get_db), admin=Depends(require_admin)):
    floor = Floor(**data.model_dump())
    db.add(floor)
    db.commit()
    db.refresh(floor)

    try:
        path = _note_path(floor.plot_id, floor.floor_id)
        _write_note(path, _default_note_content(floor))
        floor.file_path = str(path)
        db.commit()
        db.refresh(floor)
    except Exception:
        db.rollback()
        logger.warning(
            "Floor %s was created, but its initial note could not be stored",
            floor.floor_id,
            exc_info=True,
        )

    return floor


@router.put("/{floor_id}", response_model=FloorResponse)
def update_floor(
    floor_id: int,
    data: FloorUpdate,
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    for key, value in data.model_dump(exclude_none=True).items():
        setattr(floor, key, value)

    db.commit()
    db.refresh(floor)
    return floor


@router.put("/{floor_id}/status", response_model=FloorResponse)
def update_floor_status(
    floor_id: int,
    data: FloorStatusUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(current_user, floor.plot.society_id)
    if role_value(current_user) == "rm":
        raise HTTPException(status_code=403, detail="RM may only place an available property on hold")

    old_status = floor.status

    if old_status == data.status:
        return floor

    has_sale_history = db.query(Sale).filter(Sale.floor_id == floor_id).first() is not None

    if old_status == InventoryStatus.SOLD and data.status == InventoryStatus.AVAILABLE and has_sale_history:
        raise HTTPException(
            status_code=400,
            detail="A sold floor with sale history cannot be changed directly to available. Cancel the sale through the sale workflow."
        )

    active_sale = None
    if floor.active_sale_id is not None:
        active_sale = db.query(Sale).filter(Sale.sale_id == floor.active_sale_id).first()

    required_sale_status = {
        InventoryStatus.SOLD: SaleStatus.SOLD,
        InventoryStatus.INVESTOR_UNIT: SaleStatus.INVESTOR_UNIT,
    }.get(data.status)
    if required_sale_status and (active_sale is None or active_sale.status != required_sale_status):
        raise HTTPException(
            status_code=400,
            detail="Complete this change through the existing sale workflow first."
        )

    if data.status == InventoryStatus.HOLD and floor.active_sale_id is None:
        raise HTTPException(
            status_code=400,
            detail="A hold requires a customer and active sale. Create the hold through the sale workflow first."
        )

    if data.status == InventoryStatus.AVAILABLE and active_sale is not None:
        raise HTTPException(
            status_code=400,
            detail="Cancel the active sale through the sale workflow before making this floor available."
        )

    log = FloorStatusLog(
        floor_id=floor_id,
        changed_by=current_user.user_id,
        old_status=str(old_status.value) if old_status else None,
        new_status=str(data.status.value)
    )
    db.add(log)

    floor.status = data.status
    floor.hold_expires_at = data.hold_expires_at if data.status == InventoryStatus.HOLD else None
    db.commit()
    db.refresh(floor)
    return floor


@router.post("/{floor_id}/hold", response_model=HoldResponse, status_code=status.HTTP_201_CREATED)
def create_floor_hold(
    floor_id: int,
    data: HoldCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if role_value(current_user) not in {"rm", "admin", "super_admin"}:
        raise HTTPException(status_code=403, detail="You do not have permission to place a property on hold")
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).with_for_update().first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(current_user, floor.plot.society_id)
    if floor.status != InventoryStatus.AVAILABLE or floor.active_sale_id is not None:
        raise HTTPException(status_code=409, detail="Only an available property without an active sale can be placed on hold")
    if data.broker_id is not None:
        broker = db.query(Broker).filter(Broker.broker_id == data.broker_id).first()
        if not broker or broker.society_id != floor.plot.society_id:
            raise HTTPException(status_code=400, detail="Select a broker from this society or use Direct Sale")
    hold = FloorHold(
        floor_id=floor.floor_id,
        customer_name=data.customer_name.strip(),
        broker_id=data.broker_id,
        created_by=current_user.user_id,
        status=HoldStatus.ACTIVE,
    )
    db.add(hold)
    floor.status = InventoryStatus.HOLD
    floor.hold_expires_at = None
    db.add(FloorStatusLog(floor_id=floor.floor_id, changed_by=current_user.user_id, old_status="AVAILABLE", new_status="HOLD"))
    db.commit()
    db.refresh(hold)
    return hold


@router.put("/{floor_id}/hold/release", response_model=HoldResponse)
def release_floor_hold(
    floor_id: int,
    data: HoldRelease,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).with_for_update().first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(current_user, floor.plot.society_id)
    hold = db.query(FloorHold).filter(FloorHold.floor_id == floor_id, FloorHold.status == HoldStatus.ACTIVE).with_for_update().first()
    if not hold:
        raise HTTPException(status_code=404, detail="No active hold found")
    if role_value(current_user) == "rm" and hold.created_by != current_user.user_id:
        raise HTTPException(status_code=403, detail="Only the RM who placed this hold can release it")
    if role_value(current_user) not in {"rm", "admin", "super_admin"}:
        raise HTTPException(status_code=403, detail="You do not have permission to release this hold")
    hold.status = HoldStatus.CANCELLED
    hold.release_note = data.note.strip()
    hold.released_by = current_user.user_id
    hold.released_at = datetime.utcnow()
    floor.status = InventoryStatus.AVAILABLE
    floor.hold_expires_at = None
    db.add(FloorStatusLog(floor_id=floor.floor_id, changed_by=current_user.user_id, old_status="HOLD", new_status="AVAILABLE", note=data.note.strip()))
    db.commit()
    db.refresh(hold)
    return hold


@router.get("/{floor_id}/hold", response_model=HoldResponse)
def get_active_floor_hold(
    floor_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(current_user, floor.plot.society_id)
    hold = db.query(FloorHold).filter(
        FloorHold.floor_id == floor_id,
        FloorHold.status == HoldStatus.ACTIVE,
    ).first()
    if not hold:
        raise HTTPException(status_code=404, detail="No active hold found")
    return hold


@router.get("/{floor_id}/notes", response_model=FloorNoteResponse)
def get_floor_notes(
    floor_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    ensure_society_access(user, floor.plot.society_id)

    path = _note_path(floor.plot_id, floor.floor_id)
    content = _read_note(path)
    if content is None:
        content = _default_note_content(floor)
        _write_note(path, content)
    return FloorNoteResponse(floor_id=floor_id, content=content)


@router.put("/{floor_id}/notes", response_model=FloorNoteResponse)
def update_floor_notes(
    floor_id: int,
    data: FloorNoteUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_admin)
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")

    ensure_society_access(user, floor.plot.society_id)

    _write_note(_note_path(floor.plot_id, floor.floor_id), data.content)
    return FloorNoteResponse(floor_id=floor_id, content=data.content)


@router.get("/{floor_id}/logs", response_model=List[FloorLogResponse])
def get_floor_logs(
    floor_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(user, floor.plot.society_id)

    logs = db.query(FloorStatusLog).filter(
        FloorStatusLog.floor_id == floor_id
    ).order_by(FloorStatusLog.changed_at.desc()).all()

    result = []
    for log in logs:
        user_obj = db.query(User).filter(User.user_id == log.changed_by).first()
        result.append(FloorLogResponse(
            log_id=log.log_id,
            floor_id=log.floor_id,
            changed_by=log.changed_by,
            changed_by_name=user_obj.full_name if user_obj else None,
            old_status=log.old_status,
            new_status=log.new_status,
            changed_at=log.changed_at,
            note=log.note
        ))
    return result


@router.get("/{floor_id}/history")
def get_floor_history(floor_id: int, db: Session = Depends(get_db), user=Depends(require_admin)):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(user, floor.plot.society_id)
    events = []
    for row in db.query(FloorStatusLog).filter(FloorStatusLog.floor_id == floor_id).all():
        events.append({"id": f"status-{row.log_id}", "category": "Status", "change": "Property status",
                       "old_value": row.old_status, "new_value": row.new_status,
                       "actor": row.user.full_name if row.user else f"User {row.changed_by}",
                       "occurred_at": row.changed_at, "detail": row.note})
    for hold in db.query(FloorHold).filter(FloorHold.floor_id == floor_id).all():
        events.append({"id": f"hold-{hold.hold_id}", "category": "HOLD", "change": "Hold created",
                       "old_value": "AVAILABLE", "new_value": hold.status.value,
                       "actor": hold.creator.full_name if hold.creator else f"User {hold.created_by}",
                       "occurred_at": hold.created_at, "detail": f"Customer: {hold.customer_name}"})
        if hold.released_at:
            events.append({"id": f"hold-release-{hold.hold_id}", "category": "HOLD", "change": "Hold released",
                           "old_value": "ACTIVE", "new_value": hold.status.value,
                           "actor": hold.releaser.full_name if hold.releaser else f"User {hold.released_by}",
                           "occurred_at": hold.released_at, "detail": hold.release_note})
    sale_ids = []
    for sale in db.query(Sale).filter(Sale.floor_id == floor_id).all():
        sale_ids.append(sale.sale_id)
        events.append({"id": f"sale-{sale.sale_id}", "category": "Sale", "change": "Sale transaction",
                       "old_value": None, "new_value": sale.status.value,
                       "actor": "System record", "occurred_at": sale.initiated_at,
                       "detail": f"Price: ₹{sale.total_value:,.2f}"})
    if sale_ids:
        for payment in db.query(Payment).filter(Payment.sale_id.in_(sale_ids)).all():
            events.append({"id": f"payment-{payment.payment_id}", "category": "Milestone", "change": payment.milestone.value,
                           "old_value": None, "new_value": payment.status.value,
                           "actor": "System record", "occurred_at": payment.paid_at or payment.due_date,
                           "detail": f"Paid ₹{payment.paid_amount or 0:,.2f} of ₹{payment.total_amount or 0:,.2f}"})
    payment_ids = [str(p.payment_id) for p in db.query(Payment).filter(Payment.sale_id.in_(sale_ids)).all()] if sale_ids else []
    related = [and_(AuditLog.entity_type == "floor", AuditLog.entity_id == str(floor_id))]
    related.extend(and_(AuditLog.entity_type == "sale", AuditLog.entity_id == str(sale_id)) for sale_id in sale_ids)
    related.extend(and_(AuditLog.entity_type == "payment", AuditLog.entity_id == payment_id) for payment_id in payment_ids)
    for log in db.query(AuditLog).filter(or_(*related)).all():
        events.append({"id": f"audit-{log.audit_id}", "category": "Property", "change": log.action,
                       "old_value": None, "new_value": log.outcome, "actor": log.user_name or log.user_email or "System",
                       "occurred_at": log.occurred_at, "detail": log.detail})
    return sorted(events, key=lambda item: item["occurred_at"] or datetime.min, reverse=True)


@router.delete("/{floor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_floor(
    floor_id: int,
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    floor = db.query(Floor).filter(Floor.floor_id == floor_id).first()
    if not floor:
        raise HTTPException(status_code=404, detail="Floor not found")
    ensure_society_access(admin, floor.plot.society_id)

    if floor.active_sale_id is not None:
        raise HTTPException(status_code=400, detail="Cannot delete floor with an active sale")

    has_sale_history = db.query(Sale).filter(Sale.floor_id == floor_id).first()
    if has_sale_history:
        raise HTTPException(status_code=400, detail="Cannot delete floor with existing sale history")

    try:
        _note_path(floor.plot_id, floor.floor_id).unlink(missing_ok=True)
    except Exception:
        pass  # Don't fail delete if file cleanup fails

    db.delete(floor)
    db.commit()
