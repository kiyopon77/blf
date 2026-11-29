from pydantic import BaseModel, EmailStr, Field, model_validator
from enum import Enum
from datetime import datetime
from typing import Optional


class UserRole(str, Enum):
    super_admin = "super_admin"
    admin = "admin"
    rm = "rm"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole


class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    role: UserRole = UserRole.rm
    society_id: Optional[int] = None
    society_ids: list[int] = Field(default_factory=list)


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    society_id: Optional[int] = None
    society_ids: Optional[list[int]] = None
    role: Optional[UserRole] = None
    password: Optional[str] = Field(default=None, min_length=6)


class UserResponse(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: UserRole
    is_active: bool
    society_id: Optional[int] = None
    society_ids: list[int] = Field(default_factory=list)
    created_at: datetime

    @model_validator(mode="before")
    @classmethod
    def include_society_ids(cls, value):
        if hasattr(value, "societies"):
            data = {column.name: getattr(value, column.name) for column in value.__table__.columns}
            data["society_ids"] = [society.society_id for society in value.societies if not society.is_archived]
            return data
        return value

    class Config:
        from_attributes = True


class PasswordConfirmRequest(BaseModel):
    password: str


class ReauthResponse(BaseModel):
    reauth_token: str
