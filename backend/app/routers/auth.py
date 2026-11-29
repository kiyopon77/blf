from fastapi import APIRouter, Depends, HTTPException, status, Response, Cookie, Request
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_super_admin, require_recent_password, is_admin
from app.services.auth import authenticate_user, create_user, generate_tokens, get_user_by_id
from app.services.auth_guard import auth_guard
from app.schemas.user import LoginRequest, TokenResponse, UserCreate, UserResponse, UserUpdate, PasswordConfirmRequest, ReauthResponse
from app.core.security import decode_token, verify_password, create_reauth_token, hash_password
from app.models.society import Society
from app.models.user import User
from app.core.config import settings
from typing import Optional
from app.services.audit import write_audit_log

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _client_ip(request: Request) -> str:
    forwarded_for = request.headers.get("x-forwarded-for")
    if settings.TRUST_X_FORWARDED_FOR and forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _build_key(prefix: str, request: Request, identity: str) -> str:
    return f"{prefix}:{_client_ip(request)}:{identity.lower()}"


def _cookie_options(request: Request) -> dict:
    """Keep production cookies secure while allowing local HTTP development."""
    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    request_is_https = request.url.scheme == "https" or (
        settings.TRUST_X_FORWARDED_FOR and forwarded_proto == "https"
    )
    secure = settings.COOKIE_SECURE and request_is_https
    return {
        "httponly": True,
        "secure": secure,
        "samesite": settings.COOKIE_SAMESITE if secure else "lax",
        "max_age": settings.SESSION_LIFETIME_DAYS * 24 * 60 * 60,
        "path": "/",
    }


# ── Login ──────────────────────────────────────────────────────────────
@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    throttle_key = _build_key("login", request, payload.email)
    allowed, retry_after = auth_guard.check_allowed(
        throttle_key,
        window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
        max_attempts=settings.AUTH_LOGIN_MAX_ATTEMPTS,
        lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
    )

    if not allowed:
        write_audit_log(db, action="LOGIN", method="POST", path="/auth/login", status_code=429, outcome="FAILED", ip_address=_client_ip(request), user_agent=request.headers.get("user-agent"), detail=f"Rate limited login for {payload.email}")
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many login attempts. Try again in {retry_after} seconds"
        )

    user = authenticate_user(db, payload.email, payload.password)

    if not user:
        auth_guard.register_failure(
            throttle_key,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
            max_attempts=settings.AUTH_LOGIN_MAX_ATTEMPTS,
            lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
        )
        write_audit_log(db, action="LOGIN", method="POST", path="/auth/login", status_code=401, outcome="FAILED", ip_address=_client_ip(request), user_agent=request.headers.get("user-agent"), detail=f"Invalid login for {payload.email}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    auth_guard.reset(throttle_key)

    tokens = generate_tokens(user)
    write_audit_log(db, action="LOGIN", method="POST", path="/auth/login", status_code=200, outcome="SUCCESS", user=user, ip_address=_client_ip(request), user_agent=request.headers.get("user-agent"))

    # refresh token goes in httpOnly cookie — JS cannot touch this
    response.set_cookie(
        key="refresh_token",
        value=tokens["refresh_token"],
        **_cookie_options(request),
    )

    return {
        "access_token": tokens["access_token"],
        "token_type": "bearer",
        "role": user.role
    }


# ── Refresh Token ───────────────────────────────────────────────────────
@router.post("/refresh", response_model=TokenResponse)
def refresh_token(
    request: Request,
    response: Response,
    refresh_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(get_db)
):
    throttle_key = _build_key("refresh", request, "cookie")
    allowed, retry_after = auth_guard.check_allowed(
        throttle_key,
        window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
        max_attempts=settings.AUTH_REFRESH_MAX_ATTEMPTS,
        lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many refresh attempts. Try again in {retry_after} seconds"
        )

    if not refresh_token:
        auth_guard.register_failure(
            throttle_key,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
            max_attempts=settings.AUTH_REFRESH_MAX_ATTEMPTS,
            lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No refresh token provided"
        )

    payload = decode_token(refresh_token)

    if not payload or payload.get("type") != "refresh":
        auth_guard.register_failure(
            throttle_key,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
            max_attempts=settings.AUTH_REFRESH_MAX_ATTEMPTS,
            lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )

    sub = payload.get("sub")
    if not sub or not str(sub).isdigit():
        auth_guard.register_failure(
            throttle_key,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
            max_attempts=settings.AUTH_REFRESH_MAX_ATTEMPTS,
            lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload"
        )

    user_id = int(sub)
    user = get_user_by_id(db, user_id)

    if not user or not user.is_active:
        auth_guard.register_failure(
            throttle_key,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
            max_attempts=settings.AUTH_REFRESH_MAX_ATTEMPTS,
            lockout_seconds=settings.AUTH_LOCKOUT_SECONDS,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive"
        )

    auth_guard.reset(throttle_key)

    tokens = generate_tokens(user)

    response.set_cookie(
        key="refresh_token",
        value=tokens["refresh_token"],
        **_cookie_options(request),
    )

    return {
        "access_token": tokens["access_token"],
        "token_type": "bearer",
        "role": user.role
    }


# ── Logout ──────────────────────────────────────────────────────────────
@router.post("/logout")
def logout(request: Request, response: Response):
    cookie_options = _cookie_options(request)
    response.delete_cookie(
        "refresh_token",
        path="/",
        samesite=cookie_options["samesite"],
        secure=cookie_options["secure"],
    )
    return {"message": "Logged out successfully"}


@router.post("/confirm-password", response_model=ReauthResponse)
def confirm_password(payload: PasswordConfirmRequest, current_user=Depends(get_current_user)):
    if not verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(status_code=401, detail="Password is incorrect")
    return {"reauth_token": create_reauth_token({"sub": str(current_user.user_id)})}


@router.post("/require-recent-password", status_code=status.HTTP_204_NO_CONTENT)
def require_recent_password_for_export(_: User = Depends(require_recent_password)):
    """Prompts through the normal 428 flow before client-side sensitive exports."""
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/user/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    if not is_admin(current_user) and current_user.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this user"
        )

    user = get_user_by_id(db, user_id)

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return user


# ── Get Current User ────────────────────────────────────────────────────
@router.get("/me", response_model=UserResponse)
def get_me(current_user=Depends(get_current_user)):
    return current_user


# ── Create User (Admin Only) ────────────────────────────────────────────
@router.post("/users", response_model=UserResponse)
def create_new_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    admin=Depends(require_super_admin),
    confirmed=Depends(require_recent_password),
):
    return create_user(db, user_data)


# ── List All Users (Admin Only)─────────────────────────────────────────
@router.get("/users", response_model=list[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    from app.models.user import User
    return db.query(User).all()

# ── Update User (Admin only) ────────────────────────────
@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    data: UserUpdate,
    db: Session = Depends(get_db),
    admin=Depends(require_super_admin),
    confirmed=Depends(require_recent_password),
):
    from app.models.user import User
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    # check email not taken by someone else
    if data.email:
        existing = db.query(User).filter(
            User.email == data.email,
            User.user_id != user_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already in use"
            )

    values = data.model_dump(exclude_none=True)
    society_ids = values.pop("society_ids", None)
    password = values.pop("password", None)
    if password:
        user.hashed_password = hash_password(password)
    for key, value in values.items():
        setattr(user, key, value)

    if society_ids is not None:
        user.societies = db.query(Society).filter(
            Society.society_id.in_(society_ids), Society.is_archived.is_(False)
        ).all() if society_ids else []

    db.commit()
    db.refresh(user)
    return user
