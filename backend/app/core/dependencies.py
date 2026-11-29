from fastapi import Depends, HTTPException, status, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_token
from app.services.auth import get_user_by_id
from app.models.user import User
from typing import Optional

bearer_scheme = HTTPBearer()


def role_value(user: User) -> str:
    return str(user.role.value if hasattr(user.role, "value") else user.role)


def is_admin(user: User) -> bool:
    return role_value(user) in ("admin", "super_admin")


def is_super_admin(user: User) -> bool:
    return role_value(user) == "super_admin"


def granted_society_ids(user: User) -> set[int]:
    ids = {society.society_id for society in user.societies if not society.is_archived}
    if user.society_id is not None and user.society and not user.society.is_archived:
        ids.add(user.society_id)
    return ids


def get_effective_society_id(current_user: User, requested_society_id: Optional[int] = None) -> Optional[int]:
    if is_super_admin(current_user):
        return requested_society_id
    granted = granted_society_ids(current_user)
    if requested_society_id is not None:
        if requested_society_id not in granted:
            raise HTTPException(status_code=403, detail="Not authorized for this society")
        return requested_society_id
    if not granted:
        raise HTTPException(status_code=403, detail="User is not assigned to any society")
    if len(granted) > 1:
        raise HTTPException(status_code=400, detail="Select one of your granted societies")
    return next(iter(granted))


def ensure_society_access(current_user: User, target_society_id: Optional[int]) -> None:
    if is_super_admin(current_user):
        return
    if target_society_id is None or target_society_id not in granted_society_ids(current_user):
        raise HTTPException(status_code=403, detail="Not authorized for this society")


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    sub = payload.get("sub")
    if not sub or not str(sub).isdigit():
        raise HTTPException(status_code=401, detail="Invalid token payload")
    user = get_user_by_id(db, int(sub))
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


def require_super_admin(current_user: User = Depends(get_current_user)) -> User:
    if not is_super_admin(current_user):
        raise HTTPException(status_code=403, detail="Super admin access required")
    return current_user


def require_rm(current_user: User = Depends(get_current_user)) -> User:
    if role_value(current_user) not in ("super_admin", "admin", "rm"):
        raise HTTPException(status_code=403, detail="RM access required")
    return current_user


def require_recent_password(
    current_user: User = Depends(get_current_user),
    x_reauth_token: Optional[str] = Header(default=None),
) -> User:
    return validate_recent_password(current_user, x_reauth_token)


def validate_recent_password(current_user: User, x_reauth_token: Optional[str]) -> User:
    payload = decode_token(x_reauth_token) if x_reauth_token else None
    if not payload or payload.get("type") != "reauth" or str(payload.get("sub")) != str(current_user.user_id):
        raise HTTPException(status_code=428, detail="Password confirmation required")
    return current_user
