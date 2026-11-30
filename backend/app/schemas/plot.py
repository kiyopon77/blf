from pydantic import BaseModel, field_validator, model_validator
from datetime import datetime
from typing import Optional

SQYD_TO_SQFT = 9.0
SQFT_TO_SQYD = 1 / 9.0


class PlotBase(BaseModel):
    society_id: int
    plot_code: str
    area_sqyd: Optional[float] = None
    area_sqft: Optional[float] = None
    type: Optional[str] = None
    plc: Optional[str] = None

    @field_validator("plot_code", mode="before")
    @classmethod
    def normalize_plot_code(cls, value):
        return str(value).strip().upper()

    @field_validator("type", mode="before")
    @classmethod
    def normalize_plot_type(cls, value):
        return str(value).strip().upper() if value is not None else None


class PlotCreate(PlotBase):

    @model_validator(mode="after")
    def fill_missing_area(self):
        if self.area_sqyd is not None:
            self.area_sqft = round(self.area_sqyd * SQYD_TO_SQFT, 2)
        elif self.area_sqft is not None:
            self.area_sqyd = round(self.area_sqft * SQFT_TO_SQYD, 2)
        elif not self.area_sqyd and not self.area_sqft:
            raise ValueError("Provide either area_sqyd or area_sqft")
        return self


class PlotUpdate(BaseModel):
    plot_code: Optional[str] = None
    area_sqyd: Optional[float] = None
    area_sqft: Optional[float] = None
    type: Optional[str] = None
    plc: Optional[str] = None

    @field_validator("plot_code", "type", mode="before")
    @classmethod
    def normalize_uppercase_fields(cls, value):
        return str(value).strip().upper() if value is not None else None

    @model_validator(mode="after")
    def fill_missing_area(self):
        if self.area_sqyd is not None:
            self.area_sqft = round(self.area_sqyd * SQYD_TO_SQFT, 2)
        elif self.area_sqft is not None:
            self.area_sqyd = round(self.area_sqft * SQFT_TO_SQYD, 2)
        return self


class PlotResponse(BaseModel):
    plot_id: int
    plot_code: str
    area_sqyd: Optional[float] = None
    area_sqft: Optional[float] = None
    type: Optional[str] = None
    plc: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class FloorMatrixItem(BaseModel):
    floor_id: int
    floor_no: Optional[int] = None
    status: str
    active_sale_id: Optional[int] = None
    sale_status: Optional[str] = None
    sale_value: Optional[float] = None
    broker_name: Optional[str] = None        # kept
    last_changed_by: Optional[str] = None
    last_changed_at: Optional[datetime] = None
    hold_customer_name: Optional[str] = None
    hold_expires_at: Optional[datetime] = None
    active_hold_id: Optional[int] = None
    hold_created_by: Optional[int] = None

    class Config:
        from_attributes = True


class PlotMatrixResponse(BaseModel):
    plot_id: int
    plot_code: str
    area_sqyd: Optional[float] = None
    area_sqft: Optional[float] = None
    type: Optional[str] = None
    floors: list[FloorMatrixItem]

    class Config:
        from_attributes = True
