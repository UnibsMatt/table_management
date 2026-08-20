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
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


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
