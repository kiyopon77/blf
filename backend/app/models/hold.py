import enum
from sqlalchemy import Column, Integer, String, Text, Enum, ForeignKey, TIMESTAMP
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base


class HoldStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    EXPIRED = "EXPIRED"
    CONVERTED = "CONVERTED"
    CANCELLED = "CANCELLED"


class FloorHold(Base):
    __tablename__ = "floor_holds"

    hold_id = Column(Integer, primary_key=True, index=True)
    floor_id = Column(Integer, ForeignKey("floors.floor_id", ondelete="RESTRICT"), nullable=False, index=True)
    customer_name = Column(String(100), nullable=False)
    broker_id = Column(Integer, ForeignKey("brokers.broker_id", ondelete="RESTRICT"), nullable=True)
    created_by = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False)
    status = Column(Enum(HoldStatus, name="hold_status"), nullable=False, default=HoldStatus.ACTIVE)
    # Retained only for compatibility with historical rows; active holds no longer expire.
    expires_at = Column(TIMESTAMP, nullable=True)
    created_at = Column(TIMESTAMP, nullable=False, server_default=func.now())
    updated_at = Column(TIMESTAMP, nullable=False, server_default=func.now(), onupdate=func.now())
    release_note = Column(Text, nullable=True)
    released_by = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=True)
    released_at = Column(TIMESTAMP, nullable=True)

    floor = relationship("Floor")
    broker = relationship("Broker")
    creator = relationship("User", foreign_keys=[created_by])
    releaser = relationship("User", foreign_keys=[released_by])
