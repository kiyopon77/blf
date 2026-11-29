from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional
from app.models.hold import HoldStatus


class HoldCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=100)
    broker_id: Optional[int] = None


class HoldRelease(BaseModel):
    note: str = Field(min_length=3, max_length=1000)


class HoldResponse(BaseModel):
    hold_id: int
    floor_id: int
    customer_name: str
    broker_id: Optional[int]
    created_by: int
    status: HoldStatus
    created_at: datetime
    updated_at: datetime
    release_note: Optional[str] = None
    released_by: Optional[int] = None
    released_at: Optional[datetime] = None

    class Config:
        from_attributes = True
