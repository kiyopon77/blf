from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import require_admin
from app.models.audit_log import AuditLog
from app.schemas.audit_log import AuditLogPage

router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])


@router.get("", response_model=AuditLogPage)
def list_audit_logs(
    search: str = "", action: Optional[str] = None, entity_type: Optional[str] = None,
    role: Optional[str] = None, society_id: Optional[int] = None, outcome: Optional[str] = None,
    status_code: Optional[int] = None, user_id: Optional[int] = None,
    method: Optional[str] = None, ip_address: Optional[str] = None,
    date_from: Optional[datetime] = None, date_to: Optional[datetime] = None,
    limit: int = Query(100, ge=1, le=500), offset: int = Query(0, ge=0),
    db: Session = Depends(get_db), admin=Depends(require_admin),
):
    query = db.query(AuditLog)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(or_(AuditLog.user_name.ilike(term), AuditLog.user_email.ilike(term),
                                 AuditLog.path.ilike(term), AuditLog.entity_id.ilike(term), AuditLog.detail.ilike(term), AuditLog.ip_address.ilike(term)))
    if action: query = query.filter(AuditLog.action == action)
    if entity_type: query = query.filter(AuditLog.entity_type == entity_type)
    if role: query = query.filter(AuditLog.role == role)
    if society_id is not None: query = query.filter(AuditLog.society_id == society_id)
    if outcome: query = query.filter(AuditLog.outcome == outcome)
    if status_code is not None: query = query.filter(AuditLog.status_code == status_code)
    if user_id is not None: query = query.filter(AuditLog.user_id == user_id)
    if method: query = query.filter(AuditLog.method == method.upper())
    if ip_address: query = query.filter(AuditLog.ip_address.ilike(f"%{ip_address.strip()}%"))
    if date_from: query = query.filter(AuditLog.occurred_at >= date_from)
    if date_to: query = query.filter(AuditLog.occurred_at <= date_to)
    total = query.count()
    items = query.order_by(AuditLog.occurred_at.desc()).offset(offset).limit(limit).all()
    return {"items": items, "total": total}
