from typing import Optional
from sqlalchemy.orm import Session
from app.models.audit_log import AuditLog


def write_audit_log(db: Session, *, action: str, method: str, path: str, status_code: int,
                    outcome: str, user=None, society_id: Optional[int] = None,
                    entity_type: Optional[str] = None, entity_id: Optional[str] = None,
                    ip_address: Optional[str] = None, user_agent: Optional[str] = None,
                    detail: Optional[str] = None):
    log = AuditLog(
        user_id=getattr(user, "user_id", None), user_name=getattr(user, "full_name", None),
        user_email=getattr(user, "email", None), role=str(getattr(getattr(user, "role", None), "value", getattr(user, "role", ""))) or None,
        society_id=society_id if society_id is not None else getattr(user, "society_id", None),
        action=action, entity_type=entity_type, entity_id=entity_id, method=method,
        path=path, status_code=status_code, outcome=outcome, ip_address=ip_address,
        user_agent=(user_agent or "")[:500] or None, detail=(detail or "")[:2000] or None,
    )
    db.add(log)
    db.commit()
