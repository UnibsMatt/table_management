import os
import time

from sqlmodel import SQLModel, Session, create_engine

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://postgres:postgres@db:5432/restaurant"
)

engine = create_engine(DATABASE_URL, echo=False)


def init_db() -> None:
    """Create tables, retrying while Postgres is still starting up."""
    retries = 15
    while True:
        try:
            SQLModel.metadata.create_all(engine)
            return
        except Exception:
            retries -= 1
            if retries <= 0:
                raise
            time.sleep(2)


def get_session():
    with Session(engine) as session:
        yield session
