from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, field_validator

from app.models import TableStatus


class TableCreate(BaseModel):
    table_number: str
    capacity: int
    position_x: float = 50.0
    position_y: float = 50.0

    @field_validator("table_number")
    @classmethod
    def table_number_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Table number cannot be empty")
        return v

    @field_validator("capacity")
    @classmethod
    def capacity_positive(cls, v: int) -> int:
        if v < 1:
            raise ValueError("Capacity must be at least 1")
        return v


class TableUpdate(BaseModel):
    table_number: Optional[str] = None
    capacity: Optional[int] = None
    position_x: Optional[float] = None
    position_y: Optional[float] = None

    @field_validator("table_number")
    @classmethod
    def table_number_not_blank(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if not v:
            raise ValueError("Table number cannot be empty")
        return v

    @field_validator("capacity")
    @classmethod
    def capacity_positive(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 1:
            raise ValueError("Capacity must be at least 1")
        return v


class TableSessionRead(BaseModel):
    id: int
    number_of_people: int
    reservation_name: Optional[str] = None
    opened_at: datetime
    closed_at: Optional[datetime] = None


class TableRead(BaseModel):
    id: int
    table_number: str
    capacity: int
    position_x: float
    position_y: float
    status: TableStatus
    current_session: Optional[TableSessionRead] = None


class OpenTableRequest(BaseModel):
    number_of_people: int
    reservation_name: Optional[str] = None

    @field_validator("number_of_people")
    @classmethod
    def people_positive(cls, v: int) -> int:
        if v < 1:
            raise ValueError("Number of people must be at least 1")
        return v

    @field_validator("reservation_name")
    @classmethod
    def clean_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        return v or None


class ServiceRead(BaseModel):
    id: int
    started_at: datetime
    ended_at: Optional[datetime] = None


class TableSessionSummary(BaseModel):
    session_id: int
    table_id: int
    table_number: str
    number_of_people: int
    reservation_name: Optional[str] = None
    opened_at: datetime
    closed_at: Optional[datetime] = None


class ServiceSummary(BaseModel):
    service_id: int
    started_at: datetime
    ended_at: Optional[datetime] = None
    total_people_served: int
    total_sessions: int
    tables_used: int
    average_people_per_session: float
    sessions: List[TableSessionSummary]
