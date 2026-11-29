from pydantic import BaseModel, EmailStr, field_validator
import re
from datetime import datetime
from typing import Optional
from enum import Enum


class KYCStatus(str, Enum):
    PENDING = "PENDING"
    DONE = "DONE"


class BrokerBase(BaseModel):
    society_id: int
    broker_name: Optional[str] = None
    phone: Optional[str] = None

    # NEW
    company_name: Optional[str] = None
    email: Optional[EmailStr] = None
    pan: Optional[str] = None
    aadhaar: Optional[str] = None
    kyc_status: Optional[KYCStatus] = KYCStatus.PENDING

    user_id: int

    @field_validator("email", mode="before")
    @classmethod
    def normalize_empty_email(cls, value):
        return value or None

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, value: Optional[str]):
        if value and not re.fullmatch(r"[A-Z]{5}[0-9]{4}[A-Z]", value.replace(" ", "").upper()):
            raise ValueError("PAN must use the format ABCDE1234F")
        return value.replace(" ", "").upper() if value else None

    @field_validator("aadhaar")
    @classmethod
    def validate_aadhaar(cls, value: Optional[str]):
        digits = re.sub(r"\D", "", value or "")
        if value and not re.fullmatch(r"[2-9][0-9]{11}", digits):
            raise ValueError("Aadhaar must contain 12 digits")
        return digits or None


class BrokerCreate(BrokerBase):
    pass


class BrokerUpdate(BaseModel):
    broker_name: Optional[str] = None
    phone: Optional[str] = None

    # NEW
    company_name: Optional[str] = None
    email: Optional[EmailStr] = None
    pan: Optional[str] = None
    aadhaar: Optional[str] = None
    kyc_status: Optional[KYCStatus] = None

    user_id: Optional[int] = None
    society_id: Optional[int] = None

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


class BrokerResponse(BrokerBase):
    broker_id: int
    created_at: datetime
    pan: Optional[str] = None
    aadhaar: Optional[str] = None

    class Config:
        from_attributes = True


class BrokerSensitiveResponse(BaseModel):
    pan: Optional[str] = None
    aadhaar: Optional[str] = None
