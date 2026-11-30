import base64
import hashlib
import re

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


def _fernet() -> Fernet:
    raw = hashlib.sha256(f"blf-pii:{settings.SECRET_KEY}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(raw))


def normalize_pan(value: str | None) -> str | None:
    cleaned = re.sub(r"\s+", "", value or "").upper()
    return cleaned or None


def normalize_aadhaar(value: str | None) -> str | None:
    cleaned = re.sub(r"\D", "", value or "")
    return cleaned or None


def encrypt_value(value: str | None) -> str | None:
    return _fernet().encrypt(value.encode()).decode() if value else None


def decrypt_value(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        return None


def lookup_hash(value: str | None) -> str | None:
    if not value:
        return None
    return hashlib.sha256(f"blf-lookup:{settings.SECRET_KEY}:{value}".encode()).hexdigest()


def mask_pan(value: str | None) -> str | None:
    return f"{value[:2]}******{value[-2:]}" if value else None


def mask_aadhaar(value: str | None) -> str | None:
    return f"**** **** {value[-4:]}" if value else None
