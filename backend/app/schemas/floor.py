from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.models.floor import InventoryStatus


class FloorBase(BaseModel):
    plot_id: int
    floor_no: int
    floor_value: Optional[float] = None


class FloorCreate(FloorBase):
    pass


class FloorUpdate(BaseModel):
    floor_no: Optional[int] = None
    floor_value: Optional[float] = None
    hold_expires_at: Optional[datetime] = None
    roof_rights_info: Optional[str] = None


class FloorStatusUpdate(BaseModel):
    status: InventoryStatus
    hold_expires_at: Optional[datetime] = None


class FloorResponse(BaseModel):
    floor_id: int
    plot_id: int
    floor_no: int
    floor_value: Optional[float] = None
    status: InventoryStatus
    active_sale_id: Optional[int] = None
    hold_expires_at: Optional[datetime] = None
    roof_rights_info: Optional[str] = None

    class Config:
        from_attributes = True

class FloorNoteResponse(BaseModel):
    floor_id: int
    content: str


class FloorNoteUpdate(BaseModel):
    content: str
