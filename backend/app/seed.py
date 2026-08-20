from sqlmodel import Session, select

from app.models import RestaurantTable, Service

SEED_TABLES = [
    ("1", 2, 10, 15),
    ("2", 2, 30, 15),
    ("3", 4, 50, 15),
    ("4", 4, 70, 15),
    ("5", 6, 15, 55),
    ("6", 6, 40, 55),
    ("7", 8, 65, 55),
    ("8", 4, 85, 65),
]


def seed_tables_if_empty(session: Session) -> None:
    existing = session.exec(select(RestaurantTable)).first()
    if existing:
        return
    for number, capacity, x, y in SEED_TABLES:
        session.add(
            RestaurantTable(
                table_number=number,
                capacity=capacity,
                position_x=x,
                position_y=y,
            )
        )
    session.commit()


def seed_active_service_if_none(session: Session) -> None:
    existing = session.exec(
        select(Service).where(Service.ended_at == None)  # noqa: E711
    ).first()
    if existing:
        return
    session.add(Service())
    session.commit()
