from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.database import get_session
from app.models import RestaurantTable, Service, TableSession, TableStatus
from app.schemas import ServiceRead, ServiceSummary, TableSessionSummary

router = APIRouter(prefix="/api/service", tags=["service"])


def get_active_service(session: Session) -> Optional[Service]:
    return session.exec(
        select(Service).where(Service.ended_at == None)  # noqa: E711
    ).first()


def _close_open_sessions_for_service(session: Session, service_id: int) -> None:
    open_sessions = session.exec(
        select(TableSession).where(
            TableSession.service_id == service_id,
            TableSession.closed_at == None,  # noqa: E711
        )
    ).all()
    now = datetime.utcnow()
    for table_session in open_sessions:
        table_session.closed_at = now
        session.add(table_session)

        table = session.get(RestaurantTable, table_session.table_id)
        if table:
            table.status = TableStatus.CLOSED
            table.updated_at = now
            session.add(table)


@router.get("/current", response_model=Optional[ServiceRead])
def read_current_service(session: Session = Depends(get_session)):
    return get_active_service(session)


@router.post("/start", response_model=ServiceRead)
def start_service(session: Session = Depends(get_session)):
    active = get_active_service(session)
    if active:
        _close_open_sessions_for_service(session, active.id)
        active.ended_at = datetime.utcnow()
        session.add(active)

    new_service = Service()
    session.add(new_service)
    session.commit()
    session.refresh(new_service)
    return new_service


@router.post("/end", response_model=ServiceRead)
def end_service(session: Session = Depends(get_session)):
    active = get_active_service(session)
    if not active:
        raise HTTPException(status_code=400, detail="No active service to end")

    _close_open_sessions_for_service(session, active.id)
    active.ended_at = datetime.utcnow()
    session.add(active)
    session.commit()
    session.refresh(active)
    return active


@router.get("/{service_id}/summary", response_model=ServiceSummary)
def service_summary(service_id: int, session: Session = Depends(get_session)):
    service = session.get(Service, service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    sessions = session.exec(
        select(TableSession).where(TableSession.service_id == service_id)
    ).all()

    session_summaries = []
    total_people = 0
    tables_used = set()
    for s in sessions:
        table = session.get(RestaurantTable, s.table_id)
        table_number = table.table_number if table else "?"
        session_summaries.append(
            TableSessionSummary(
                session_id=s.id,
                table_id=s.table_id,
                table_number=table_number,
                number_of_people=s.number_of_people,
                reservation_name=s.reservation_name,
                opened_at=s.opened_at,
                closed_at=s.closed_at,
            )
        )
        total_people += s.number_of_people
        tables_used.add(s.table_id)

    total_sessions = len(session_summaries)
    average = total_people / total_sessions if total_sessions else 0.0

    session_summaries.sort(key=lambda x: (x.table_number, x.opened_at))

    return ServiceSummary(
        service_id=service.id,
        started_at=service.started_at,
        ended_at=service.ended_at,
        total_people_served=total_people,
        total_sessions=total_sessions,
        tables_used=len(tables_used),
        average_people_per_session=round(average, 2),
        sessions=session_summaries,
    )
