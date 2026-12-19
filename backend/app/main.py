"""Saaya backend entry. Run:  uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"""
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from .db import create_db, engine
from .models import ElderProfile, Person
from .routers import band, core, handovers, roster, tasks_extra, ai
from .services import escalation, live

PEOPLE = [
    ("ma", "Ma (Sunita Sharma)", "elder"),
    ("rohan", "Rohan", "lead"),
    ("priya", "Priya", "caregiver"),
    ("amit", "Amit", "caregiver"),
    ("meena", "Meena", "helper"),
]


def seed_if_empty() -> None:
    with Session(engine) as session:
        if session.exec(select(Person)).first():
            return
    try:
        from . import seed  # Tanishka's module; may not exist yet
        seed.load()
        return
    except ImportError:
        pass
    except Exception as e:  # seed exists but broke: don't crash the server
        print(f"[seed] load() failed, adding the 5 people only: {e}")
    with Session(engine) as session:
        if not session.exec(select(Person)).first():
            for pid, name, role in PEOPLE:
                session.add(Person(id=pid, name=name, role=role))
            session.add(ElderProfile(elder_id="ma", age=72))
            session.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db()
    seed_if_empty()
    live.set_loop(asyncio.get_running_loop())
    loop_task = asyncio.create_task(escalation.run_loop())
    yield
    loop_task.cancel()


app = FastAPI(title="Saaya API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
for r in (core, tasks_extra, roster, handovers, band, ai):
    app.include_router(r.router)


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    live.clients.add(ws)
    try:
        while True:
            await ws.receive_text()  # server -> browser only; ignore anything received
    except WebSocketDisconnect:
        pass
    finally:
        live.clients.discard(ws)
