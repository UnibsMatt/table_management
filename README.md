# Restaurant Table Manager

A simple internal tool for restaurant staff to visually manage tables during
service: arrange tables on a floor plan, open/close them, track who's seated
where, and see an end-of-service summary.

No authentication — this is meant to run on a device inside the restaurant.

## Stack

- **Frontend:** React + TypeScript + Vite, plain CSS, served by nginx
- **Backend:** FastAPI + SQLModel (SQLAlchemy), REST API
- **Database:** PostgreSQL
- **Orchestration:** Docker Compose

## Running it

```bash
docker compose up --build
```

Then open **http://localhost:3000** in a browser.

The backend API is available directly at http://localhost:8000 (interactive
docs at http://localhost:8000/docs).

On first startup, the backend seeds 8 example tables and starts an initial
service automatically, so the floor isn't empty.

## How it works

- **Floor view** — the main screen. Tables are draggable cards positioned on
  the restaurant floor. Drag a table to reposition it; the new position is
  saved automatically and restored on reload.
- **Opening a table** — click a closed (green) table, enter the number of
  people and an optional reservation/customer name, and confirm. The number
  of people can't exceed the table's capacity.
- **Closing a table** — click an open (orange) table to see its current
  details, then close it. Closing preserves the session (people served,
  name, opened/closed times) for the service summary.
- **Manage Tables** — add tables, edit a table's number/capacity, or delete a
  table (a table must be closed before it can be deleted). Position is best
  changed by dragging on the floor.
- **Service Summary** — shows totals for the current (or most recently
  ended) service: total people served, tables used, number of sessions,
  average people per session, and a per-table breakdown of every session.
- **Start New Service / End Service** — a service groups all the table
  sessions opened during a shift. Ending a service closes any tables still
  open and shows the summary. Starting a new service begins a fresh, empty
  one; previous service history is preserved in the database.

## Data model

- `tables` — id, table_number, capacity, position_x/position_y (percentage
  of the floor area, so layout is responsive), status, timestamps.
- `services` — id, started_at, ended_at.
- `table_sessions` — one row per time a table was opened: service_id,
  table_id, number_of_people, reservation_name, opened_at, closed_at.

## Database configuration

Configured entirely through environment variables in `docker-compose.yml`:

- `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` (db service)
- `DATABASE_URL` (backend service), e.g.
  `postgresql://postgres:postgres@db:5432/restaurant`

Data is persisted in the `db_data` Docker volume, so it survives container
restarts (`docker compose restart`, `docker compose down` without `-v`,
machine reboots, etc). Tables are created automatically on backend startup
via `SQLModel.metadata.create_all` — there's no separate migration step.

## Resetting the database

To wipe all data and start fresh (re-seeds the example tables):

```bash
docker compose down -v
docker compose up --build
```

`-v` removes the `db_data` volume along with all tables, services, and
session history.

## Project structure

```
table_management/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── database.py
│       ├── models.py
│       ├── schemas.py
│       ├── seed.py
│       └── api/
│           ├── tables.py
│           └── service.py
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── types/
        ├── services/
        └── components/
```
