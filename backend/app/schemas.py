from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, field_validator

from app.models import TableStatus


class TableCreate(BaseModel):
    table_number: str
    capacity: int
    position_x: float = 50.0
    position_y: float = 50.0
    is_fixed: bool = False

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
    is_fixed: Optional[bool] = None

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


class ReservationRead(BaseModel):
    reservation_name: str
    party_size: Optional[int] = None
    note: Optional[str] = None
    reserved_at: datetime


class TableRead(BaseModel):
    id: int
    table_number: str
    capacity: int
    position_x: float
    position_y: float
    status: TableStatus
    is_fixed: bool
    group_id: Optional[int] = None
    effective_capacity: int
    combined_table_numbers: List[str] = []
    current_session: Optional[TableSessionRead] = None
    reservation: Optional[ReservationRead] = None


class ReservationRequest(BaseModel):
    reservation_name: str
    party_size: Optional[int] = None
    note: Optional[str] = None

    @field_validator("reservation_name")
    @classmethod
    def name_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Reservation name is required")
        return v

    @field_validator("party_size")
    @classmethod
    def party_size_positive(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 1:
            raise ValueError("Party size must be at least 1")
        return v

    @field_validator("note")
    @classmethod
    def clean_note(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        return v or None


class MergeTablesRequest(BaseModel):
    table_ids: List[int]

    @field_validator("table_ids")
    @classmethod
    def at_least_two(cls, v: List[int]) -> List[int]:
        if len(set(v)) < 2:
            raise ValueError("Select at least 2 different tables to combine")
        return v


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
