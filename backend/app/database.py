import os
import time

from sqlalchemy import text
from sqlmodel import SQLModel, Session, create_engine

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://postgres:postgres@db:5432/restaurant"
)

engine = create_engine(DATABASE_URL, echo=False)

# Columns added to `tables` after the initial release. create_all() only
# creates missing tables, not missing columns on existing ones, so any
# already-running database needs these added by hand. Kept as plain SQL
# instead of a migration framework to stay lightweight for an internal tool.
_TABLE_COLUMN_MIGRATIONS = [
    "ALTER TABLE tables ADD COLUMN IF NOT EXISTS is_fixed BOOLEAN NOT NULL DEFAULT false",
    "ALTER TABLE tables ADD COLUMN IF NOT EXISTS group_id INTEGER",
    "ALTER TABLE tables ADD COLUMN IF NOT EXISTS reservation_name VARCHAR",
    "ALTER TABLE tables ADD COLUMN IF NOT EXISTS reservation_party_size INTEGER",
    "ALTER TABLE tables ADD COLUMN IF NOT EXISTS reservation_note VARCHAR",
    "ALTER TABLE tables ADD COLUMN IF NOT EXISTS reserved_at TIMESTAMP",
]


def init_db() -> None:
    """Create tables, retrying while Postgres is still starting up."""
    retries = 15
    while True:
        try:
            SQLModel.metadata.create_all(engine)
            with engine.begin() as conn:
                for statement in _TABLE_COLUMN_MIGRATIONS:
                    conn.execute(text(statement))
            return
        except Exception:
            retries -= 1
            if retries <= 0:
                raise
            time.sleep(2)


def get_session():
    with Session(engine) as session:
        yield session
