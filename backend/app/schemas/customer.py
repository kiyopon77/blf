from pydantic import BaseModel, EmailStr, field_validator
import re
from datetime import datetime
from typing import Optional


def normalize_phone(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    value = value.strip()
    if re.fullmatch(r"\+[1-9]\d{0,3}\s\d{5}\s\d{5}", value):
        return value
    digits = re.sub(r"\D", "", value)
    if len(digits) == 10:
        return f"+91 {digits[:5]} {digits[5:]}"
    if 11 <= len(digits) <= 14:
        local = digits[-10:]
        country = digits[:-10]
        if country and country[0] != "0":
            return f"+{country} {local[:5]} {local[5:]}"
    return value

class CustomerBase(BaseModel):
    society_id: int
    full_name: Optional[str] = None
    pan: Optional[str] = None
    aadhaar: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_empty_email(cls, value):
        return value or None

class CustomerCreate(CustomerBase):
    @field_validator("pan")
    @classmethod
    def validate_pan(cls, value: Optional[str]):
        if value and not re.fullmatch(r"[A-Z]{5}[0-9]{4}[A-Z]", value.upper()):
            raise ValueError("PAN must use the format ABCDE1234F")
        return value.upper() if value else value

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value: Optional[str]):
        value = normalize_phone(value)
        if value and not re.fullmatch(r"\+[1-9]\d{0,3}\s\d{5}\s\d{5}", value):
            raise ValueError("Phone must include a country code and 10-digit number")
        return value

    @field_validator("aadhaar")
    @classmethod
    def validate_aadhaar(cls, value: Optional[str]):
        digits = re.sub(r"\D", "", value or "")
        if value and not re.fullmatch(r"[2-9][0-9]{11}", digits):
            raise ValueError("Aadhaar must contain 12 digits")
        return digits or None

class CustomerUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    pan: Optional[str] = None
    aadhaar: Optional[str] = None

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value: Optional[str]):
        value = normalize_phone(value)
        if value and not re.fullmatch(r"\+[1-9]\d{0,3}\s\d{5}\s\d{5}", value):
            raise ValueError("Phone must include a country code and 10-digit number")
        return value
    address: Optional[str] = None

    kyc_status: Optional[str] = None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_empty_email(cls, value):
        return value or None

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, value: Optional[str]):
        cleaned = value.replace(" ", "").upper() if value else None
        if cleaned and not re.fullmatch(r"[A-Z]{5}[0-9]{4}[A-Z]", cleaned):
            raise ValueError("PAN must use the format ABCDE1234F")
        return cleaned

    @field_validator("aadhaar")
    @classmethod
    def validate_aadhaar(cls, value: Optional[str]):
        digits = re.sub(r"\D", "", value or "")
        if value and not re.fullmatch(r"[2-9][0-9]{11}", digits):
            raise ValueError("Aadhaar must contain 12 digits")
        return digits or None

class CustomerResponse(CustomerBase):
    customer_id: int
    kyc_status: str
    created_at: datetime
    linked_sales_count: int = 0

    class Config:
        from_attributes = True


class CustomerSensitiveResponse(BaseModel):
    pan: Optional[str] = None
    aadhaar: Optional[str] = None

class CustomerPanUpdate(BaseModel):
    pan: str

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, value: str):
        value = value.upper()
        if not re.fullmatch(r"[A-Z]{5}[0-9]{4}[A-Z]", value):
            raise ValueError("PAN must use the format ABCDE1234F")
        return value
