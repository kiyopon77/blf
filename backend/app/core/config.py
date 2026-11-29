from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    SESSION_LIFETIME_DAYS: int = 30
    REAUTH_TOKEN_EXPIRE_MINUTES: int = 15
    
    # ✅ Change these for production
    COOKIE_SECURE: bool = True        # was False
    COOKIE_SAMESITE: str = "none"     # was "lax" — needed for cross-domain cookies

    AUTH_RATE_LIMIT_WINDOW_SECONDS: int = 60
    AUTH_LOGIN_MAX_ATTEMPTS: int = 8
    AUTH_REFRESH_MAX_ATTEMPTS: int = 20
    AUTH_LOCKOUT_SECONDS: int = 300

    SECURITY_HEADERS_ENABLED: bool = True
    HSTS_ENABLED: bool = True         # was False
    HSTS_MAX_AGE_SECONDS: int = 31536000

    CORS_ALLOW_ORIGINS: str = "http://localhost:3000"
    TRUST_X_FORWARDED_FOR: bool = True
    ENABLE_TRUSTED_HOSTS: bool = True
    TRUSTED_HOSTS: str = "localhost,127.0.0.1,healthcheck.railway.app"

    class Config:
        env_file = ".env"

settings = Settings()
