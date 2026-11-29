from sqlalchemy import Column, Integer, String, Boolean, Enum, ForeignKey, TIMESTAMP, Table
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
import enum

class UserRole(str, enum.Enum):
    super_admin = "super_admin"
    admin = "admin"
    rm = "rm"

user_societies = Table(
    "user_societies", Base.metadata,
    Column("user_id", Integer, ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True),
    Column("society_id", Integer, ForeignKey("society.society_id", ondelete="RESTRICT"), primary_key=True),
)

class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    society_id = Column(Integer, ForeignKey("society.society_id"), nullable=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole, name="user_role"), default=UserRole.rm)
    is_active = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP, server_default=func.now())

    society = relationship("Society", back_populates="users")
    societies = relationship("Society", secondary=user_societies, back_populates="granted_users")
    brokers = relationship("Broker", back_populates="user")
