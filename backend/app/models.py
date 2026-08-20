from datetime import datetime
from enum import Enum
from typing import Optional

from sqlmodel import Field, SQLModel


class TableStatus(str, Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class RestaurantTable(SQLModel, table=True):
    __tablename__ = "tables"

    id: Optional[int] = Field(default=None, primary_key=True)
    table_number: str = Field(index=True)
    capacity: int
    position_x: float = 50.0
    position_y: float = 50.0
    status: TableStatus = Field(default=TableStatus.CLOSED)
    is_fixed: bool = Field(default=False)
    # When part of a combined group, every member (anchor included) shares
    # the same group_id, equal to the lowest table id in the group.
    group_id: Optional[int] = Field(default=None, index=True)
    # A reservation is purely informational and never changes `status`.
    reservation_name: Optional[str] = None
    reservation_party_size: Optional[int] = None
    reservation_note: Optional[str] = None
    reserved_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class RestaurantSettings(SQLModel, table=True):
    """Singleton row (id=1) holding restaurant-wide configuration."""

    __tablename__ = "restaurant_settings"

    id: Optional[int] = Field(default=1, primary_key=True)
    background_image_path: Optional[str] = None
    background_image_content_type: Optional[str] = None


class Service(SQLModel, table=True):
    __tablename__ = "services"

    id: Optional[int] = Field(default=None, primary_key=True)
    started_at: datetime = Field(default_factory=datetime.utcnow)
    ended_at: Optional[datetime] = None


class TableSession(SQLModel, table=True):
    __tablename__ = "table_sessions"

    id: Optional[int] = Field(default=None, primary_key=True)
    service_id: int = Field(foreign_key="services.id")
    table_id: int = Field(foreign_key="tables.id")
    number_of_people: int
    reservation_name: Optional[str] = None
    opened_at: datetime = Field(default_factory=datetime.utcnow)
    closed_at: Optional[datetime] = None
