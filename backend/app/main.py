from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session

from app.api import floor_plan, service, tables
from app.database import engine, init_db
from app.seed import seed_active_service_if_none, seed_tables_if_empty

app = FastAPI(title="Restaurant Table Manager")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    with Session(engine) as session:
        seed_tables_if_empty(session)
        seed_active_service_if_none(session)


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(tables.router)
app.include_router(service.router)
app.include_router(floor_plan.router)
