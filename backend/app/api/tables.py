from datetime import datetime
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.service import get_active_service
from app.database import get_session
from app.models import RestaurantTable, TableSession, TableStatus
from app.schemas import (
    MergeTablesRequest,
    OpenTableRequest,
    ReservationRead,
    ReservationRequest,
    TableCreate,
    TableRead,
    TableSessionRead,
    TableUpdate,
)

router = APIRouter(prefix="/api/tables", tags=["tables"])


# ---------------------------------------------------------------------------
# Group helpers
#
# Combined tables share a `group_id` equal to the lowest table id in the
# group (the anchor table's own group_id is set to its own id). A table's
# session is always stored against the anchor's table_id, so opening/closing
# any member operates on the whole group.
# ---------------------------------------------------------------------------


def _group_key(table: RestaurantTable) -> int:
    return table.group_id if table.group_id is not None else table.id


def _group_members(session: Session, table: RestaurantTable) -> List[RestaurantTable]:
    if table.group_id is None:
        return [table]
    return session.exec(
        select(RestaurantTable).where(RestaurantTable.group_id == table.group_id)
    ).all()


def _anchor_table_id(session: Session, table: RestaurantTable) -> int:
    return min(t.id for t in _group_members(session, table))


def _get_current_session(session: Session, anchor_table_id: int) -> Optional[TableSession]:
    return session.exec(
        select(TableSession).where(
            TableSession.table_id == anchor_table_id,
            TableSession.closed_at == None,  # noqa: E711
        )
    ).first()


def _to_table_read(
    session: Session,
    table: RestaurantTable,
    all_tables_by_id: Optional[Dict[int, RestaurantTable]] = None,
) -> TableRead:
    if all_tables_by_id is not None and table.group_id is not None:
        members = [t for t in all_tables_by_id.values() if t.group_id == table.group_id]
    else:
        members = _group_members(session, table)

    anchor_id = min(t.id for t in members)
    effective_capacity = sum(t.capacity for t in members)
    combined_numbers = sorted(
        (t.table_number for t in members), key=lambda n: (len(n), n)
    )

    current = _get_current_session(session, anchor_id)

    reservation = None
    if table.reservation_name and table.reserved_at:
        reservation = ReservationRead(
            reservation_name=table.reservation_name,
            party_size=table.reservation_party_size,
            note=table.reservation_note,
            reserved_at=table.reserved_at,
        )

    return TableRead(
        id=table.id,
        table_number=table.table_number,
        capacity=table.capacity,
        position_x=table.position_x,
        position_y=table.position_y,
        status=table.status,
        is_fixed=table.is_fixed,
        group_id=table.group_id,
        effective_capacity=effective_capacity,
        combined_table_numbers=combined_numbers if len(members) > 1 else [],
        current_session=TableSessionRead(**current.dict()) if current else None,
        reservation=reservation,
    )


def _get_table_or_404(session: Session, table_id: int) -> RestaurantTable:
    table = session.get(RestaurantTable, table_id)
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    return table


@router.get("", response_model=List[TableRead])
def list_tables(session: Session = Depends(get_session)):
    tables = session.exec(select(RestaurantTable)).all()
    by_id = {t.id: t for t in tables}
    return [_to_table_read(session, t, by_id) for t in tables]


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

    effective_is_fixed = data.get("is_fixed", table.is_fixed)
    other_fields = set(data.keys()) - {"is_fixed"}
    if effective_is_fixed and other_fields:
        raise HTTPException(
            status_code=400,
            detail="Table is fixed and cannot be modified. Unlock it first.",
        )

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
    if table.is_fixed:
        raise HTTPException(status_code=400, detail="Fixed tables cannot be deleted")
    if table.status == TableStatus.OPEN:
        raise HTTPException(
            status_code=400, detail="Cannot delete a table that is currently open"
        )
    if table.group_id is not None:
        raise HTTPException(
            status_code=400,
            detail="Split the combined tables before deleting this table",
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

    members = _group_members(session, table)
    effective_capacity = sum(t.capacity for t in members)

    if payload.number_of_people > effective_capacity:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Number of people ({payload.number_of_people}) exceeds table "
                f"capacity ({effective_capacity})"
            ),
        )

    active_service = get_active_service(session)
    if not active_service:
        raise HTTPException(
            status_code=400,
            detail="No active service. Start a new service before opening tables.",
        )

    anchor_id = min(t.id for t in members)
    now = datetime.utcnow()

    table_session = TableSession(
        service_id=active_service.id,
        table_id=anchor_id,
        number_of_people=payload.number_of_people,
        reservation_name=payload.reservation_name,
    )
    session.add(table_session)

    for member in members:
        member.status = TableStatus.OPEN
        member.updated_at = now
        # Seating clears any pending reservation on that table.
        member.reservation_name = None
        member.reservation_party_size = None
        member.reservation_note = None
        member.reserved_at = None
        session.add(member)

    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.post("/{table_id}/close", response_model=TableRead)
def close_table(table_id: int, session: Session = Depends(get_session)):
    table = _get_table_or_404(session, table_id)

    if table.status == TableStatus.CLOSED:
        raise HTTPException(status_code=400, detail="Table is already closed")

    members = _group_members(session, table)
    anchor_id = min(t.id for t in members)

    current = _get_current_session(session, anchor_id)
    if current:
        current.closed_at = datetime.utcnow()
        session.add(current)

    now = datetime.utcnow()
    for member in members:
        member.status = TableStatus.CLOSED
        member.updated_at = now
        session.add(member)

    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.get("/{table_id}/current-session", response_model=Optional[TableSessionRead])
def current_session(table_id: int, session: Session = Depends(get_session)):
    table = _get_table_or_404(session, table_id)
    anchor_id = _anchor_table_id(session, table)
    current = _get_current_session(session, anchor_id)
    return TableSessionRead(**current.dict()) if current else None


# ---------------------------------------------------------------------------
# Reservations (do not change table status)
# ---------------------------------------------------------------------------


@router.post("/{table_id}/reserve", response_model=TableRead)
def reserve_table(
    table_id: int, payload: ReservationRequest, session: Session = Depends(get_session)
):
    table = _get_table_or_404(session, table_id)

    if table.status == TableStatus.OPEN:
        raise HTTPException(
            status_code=400, detail="Table is currently open and already seated"
        )

    members = _group_members(session, table)
    effective_capacity = sum(t.capacity for t in members)
    if payload.party_size and payload.party_size > effective_capacity:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Party size ({payload.party_size}) exceeds table capacity "
                f"({effective_capacity})"
            ),
        )

    table.reservation_name = payload.reservation_name
    table.reservation_party_size = payload.party_size
    table.reservation_note = payload.note
    table.reserved_at = datetime.utcnow()
    session.add(table)
    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


@router.delete("/{table_id}/reserve", response_model=TableRead)
def cancel_reservation(table_id: int, session: Session = Depends(get_session)):
    table = _get_table_or_404(session, table_id)

    table.reservation_name = None
    table.reservation_party_size = None
    table.reservation_note = None
    table.reserved_at = None
    session.add(table)
    session.commit()
    session.refresh(table)
    return _to_table_read(session, table)


# ---------------------------------------------------------------------------
# Combining tables
# ---------------------------------------------------------------------------


@router.post("/merge", response_model=List[TableRead])
def merge_tables(payload: MergeTablesRequest, session: Session = Depends(get_session)):
    selected = [_get_table_or_404(session, tid) for tid in set(payload.table_ids)]

    union_ids = set()
    for table in selected:
        for member in _group_members(session, table):
            union_ids.add(member.id)

    union_tables = [session.get(RestaurantTable, tid) for tid in union_ids]

    for table in union_tables:
        if table.is_fixed:
            raise HTTPException(
                status_code=400,
                detail=f"Table {table.table_number} is fixed and cannot be combined",
            )
        if table.status == TableStatus.OPEN:
            raise HTTPException(
                status_code=400,
                detail=f"Table {table.table_number} is open and cannot be combined",
            )

    if len(union_tables) < 2:
        raise HTTPException(status_code=400, detail="Select at least 2 tables")

    new_group_id = min(t.id for t in union_tables)
    now = datetime.utcnow()
    for table in union_tables:
        table.group_id = new_group_id
        table.updated_at = now
        session.add(table)

    session.commit()
    return [_to_table_read(session, session.get(RestaurantTable, tid)) for tid in union_ids]


@router.post("/{table_id}/split", response_model=List[TableRead])
def split_table_group(table_id: int, session: Session = Depends(get_session)):
    table = _get_table_or_404(session, table_id)
    if table.group_id is None:
        raise HTTPException(status_code=400, detail="Table is not combined with others")

    members = _group_members(session, table)
    for member in members:
        if member.status == TableStatus.OPEN:
            raise HTTPException(
                status_code=400,
                detail="Close the table before splitting combined tables",
            )

    now = datetime.utcnow()
    member_ids = [m.id for m in members]
    for member in members:
        member.group_id = None
        member.updated_at = now
        session.add(member)

    session.commit()
    return [_to_table_read(session, session.get(RestaurantTable, tid)) for tid in member_ids]
