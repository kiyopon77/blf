from datetime import datetime
from sqlalchemy.orm import Session
from app.models.hold import FloorHold, HoldStatus
from app.models.floor import Floor, InventoryStatus


def expire_due_holds(db: Session, society_id: int | None = None) -> int:
    query = db.query(FloorHold).join(Floor, FloorHold.floor_id == Floor.floor_id).filter(
        FloorHold.status == HoldStatus.ACTIVE,
        FloorHold.expires_at <= datetime.utcnow(),
    )
    if society_id is not None:
        from app.models.plot import Plot
        query = query.join(Plot, Floor.plot_id == Plot.plot_id).filter(Plot.society_id == society_id)
    holds = query.with_for_update(skip_locked=True).all()
    for hold in holds:
        hold.status = HoldStatus.EXPIRED
        if hold.floor.status == InventoryStatus.HOLD and hold.floor.active_sale_id is None:
            hold.floor.status = InventoryStatus.AVAILABLE
            hold.floor.hold_expires_at = None
    if holds:
        db.commit()
    return len(holds)
