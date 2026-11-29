from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.requests import Request
from app.core.config import settings

from app.routers import auth
from app.routers import plots
from app.routers import floors
from app.routers import brokers
from app.routers import customers
from app.routers import sales
from app.routers import payments
from app.routers import dashboard
from app.routers import documents
from app.routers import society
from app.routers import coapplicant
from app.routers import audit_logs
from app.core.database import SessionLocal
from app.core.security import decode_token
from app.models.user import User
from app.services.audit import write_audit_log
from sqlalchemy import text

import app.models

app = FastAPI(
    title="Land Inventory API",
    version="1.0.0",
    root_path=""
)

@app.middleware("http")
async def support_api_prefix(request: Request, call_next):
    """Accept both direct Railway /api routes and legacy proxy-stripped routes."""
    if request.scope.get("path", "").startswith("/api/"):
        request.scope["path"] = request.scope["path"][4:]
        request.scope["raw_path"] = request.scope["path"].encode()
    return await call_next(request)



def _csv_to_list(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


cors_allow_origins = _csv_to_list(settings.CORS_ALLOW_ORIGINS)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if settings.ENABLE_TRUSTED_HOSTS:
    trusted_hosts = _csv_to_list(settings.TRUSTED_HOSTS)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=trusted_hosts)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)

    if not settings.SECURITY_HEADERS_ENABLED:
        return response

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

    if settings.HSTS_ENABLED:
        response.headers["Strict-Transport-Security"] = f"max-age={settings.HSTS_MAX_AGE_SECONDS}; includeSubDomains"

    return response


@app.middleware("http")
async def audit_requests(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path.endswith("/audit-logs") or path.startswith("/health/") or path == "/" or request.method == "OPTIONS" or path.endswith("/auth/login"):
        return response
    db = SessionLocal()
    try:
        user = None
        authorization = request.headers.get("authorization", "")
        if authorization.lower().startswith("bearer "):
            payload = decode_token(authorization.split(" ", 1)[1])
            if payload and str(payload.get("sub", "")).isdigit():
                user = db.query(User).filter(User.user_id == int(payload["sub"])).first()
        clean_path = path.removeprefix("/api/").strip("/")
        parts = clean_path.split("/") if clean_path else []
        entity_type = parts[0].rstrip("s") if parts else None
        entity_id = parts[1] if len(parts) > 1 and parts[1].isdigit() else None
        action = {"GET": "READ", "POST": "CREATE", "PUT": "UPDATE", "PATCH": "UPDATE", "DELETE": "DELETE"}.get(request.method, request.method)
        forwarded_for = request.headers.get("x-forwarded-for")
        client_ip = (forwarded_for.split(",")[0].strip()
                     if settings.TRUST_X_FORWARDED_FOR and forwarded_for
                     else request.client.host if request.client else None)
        write_audit_log(db, action=action, method=request.method, path=path,
                        status_code=response.status_code, outcome="SUCCESS" if response.status_code < 400 else "FAILED",
                        user=user, entity_type=entity_type, entity_id=entity_id,
                        ip_address=client_ip,
                        user_agent=request.headers.get("user-agent"))
    except Exception:
        db.rollback()
    finally:
        db.close()
    return response

app.include_router(auth.router)
app.include_router(society.router)
app.include_router(plots.router)
app.include_router(floors.router)
app.include_router(brokers.router)
app.include_router(customers.router)
app.include_router(sales.router)
app.include_router(payments.router)
app.include_router(dashboard.router)
app.include_router(documents.router)
app.include_router(coapplicant.router)
app.include_router(audit_logs.router)

@app.get("/")
def root():
    return {"message": "Land Inventory API is running"}

@app.get("/health/live", include_in_schema=False)
def liveness():
    return {"status": "ok"}

@app.get("/health/ready", include_in_schema=False)
def readiness():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "ok"}
    finally:
        db.close()
