from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.service import get_active_service
from app.database import get_session
from app.models import RestaurantTable, TableSession, TableStatus
from app.schemas import (
    OpenTableRequest,
    TableCreate,
    TableRead,
    TableSessionRead,
    TableUpdate,
)

router = APIRouter(prefix="/api/tables", tags=["tables"])


def _get_current_session(session: Session, table_id: int) -> Optional[TableSession]:
    return session.exec(
        select(TableSession).where(
            TableSession.table_id == table_id,
            TableSession.closed_at == None,  # noqa: E711
        )
    ).first()


def _to_table_read(session: Session, table: RestaurantTable) -> TableRead:
    current = _get_current_session(session, table.id)
    return TableRead(
        id=table.id,
        table_number=table.table_number,
        capacity=table.capacity,
        position_x=table.position_x,
        position_y=table.position_y,
        status=table.status,
        current_session=TableSessionRead(**current.dict()) if current else None,
    )


def _get_table_or_404(session: Session, table_id: int) -> RestaurantTable:
    table = session.get(RestaurantTable, table_id)
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    return table


@router.get("", response_model=List[TableRead])
def list_tables(session: Session = Depends(get_session)):
    tables = session.exec(select(RestaurantTable)).all()
    return [_to_table_read(session, t) for t in tables]


@router.post("", response_model=TableRead)
def create_table(payload: TableCreate, session: Session = Depends(get_session)):
    existing = session.exec(
        select(RestaurantTable).where(
            RestaurantTable.table_number == payload.table_number
        )
    ).first()
    if existing:
        raise HTTPException(
            status_code=400, detail=f"Table {payload.table_number} already exists"
        )

    table = RestaurantTable(**payload.dict())
    session.add(table)
    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.put("/{table_id}", response_model=TableRead)
def update_table(
    table_id: int, payload: TableUpdate, session: Session = Depends(get_session)
):
    table = _get_table_or_404(session, table_id)

    data = payload.dict(exclude_unset=True)

    if "table_number" in data and data["table_number"] != table.table_number:
        existing = session.exec(
            select(RestaurantTable).where(
                RestaurantTable.table_number == data["table_number"],
                RestaurantTable.id != table_id,
            )
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"Table {data['table_number']} already exists",
            )

    for key, value in data.items():
        setattr(table, key, value)
    table.updated_at = datetime.utcnow()

    session.add(table)
    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.delete("/{table_id}")
def delete_table(table_id: int, session: Session = Depends(get_session)):
    table = _get_table_or_404(session, table_id)
    if table.status == TableStatus.OPEN:
        raise HTTPException(
            status_code=400, detail="Cannot delete a table that is currently open"
        )

    sessions = session.exec(
        select(TableSession).where(TableSession.table_id == table_id)
    ).all()
    for s in sessions:
        session.delete(s)

    session.delete(table)
    session.commit()
    return {"ok": True}


@router.post("/{table_id}/open", response_model=TableRead)
def open_table(
    table_id: int, payload: OpenTableRequest, session: Session = Depends(get_session)
):
    table = _get_table_or_404(session, table_id)

    if table.status == TableStatus.OPEN:
        raise HTTPException(status_code=400, detail="Table is already open")

    if payload.number_of_people > table.capacity:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Number of people ({payload.number_of_people}) exceeds table "
                f"capacity ({table.capacity})"
            ),
        )

    active_service = get_active_service(session)
    if not active_service:
        raise HTTPException(
            status_code=400,
            detail="No active service. Start a new service before opening tables.",
        )

    table_session = TableSession(
        service_id=active_service.id,
        table_id=table.id,
        number_of_people=payload.number_of_people,
        reservation_name=payload.reservation_name,
    )
    session.add(table_session)

    table.status = TableStatus.OPEN
    table.updated_at = datetime.utcnow()
    session.add(table)

    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.post("/{table_id}/close", response_model=TableRead)
def close_table(table_id: int, session: Session = Depends(get_session)):
    table = _get_table_or_404(session, table_id)

    if table.status == TableStatus.CLOSED:
        raise HTTPException(status_code=400, detail="Table is already closed")

    current = _get_current_session(session, table_id)
    if current:
        current.closed_at = datetime.utcnow()
        session.add(current)

    table.status = TableStatus.CLOSED
    table.updated_at = datetime.utcnow()
    session.add(table)

    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.get("/{table_id}/current-session", response_model=Optional[TableSessionRead])
def current_session(table_id: int, session: Session = Depends(get_session)):
    _get_table_or_404(session, table_id)
    current = _get_current_session(session, table_id)
    return TableSessionRead(**current.dict()) if current else None
