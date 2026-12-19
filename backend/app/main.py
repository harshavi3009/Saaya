"""Saaya backend entry. Run:  uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"""
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from .db import create_db, engine
from .models import ElderProfile, Person
from .routers import core, ai
from .services import live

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
    yield


app = FastAPI(title="Saaya API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(core.router)
app.include_router(ai.router)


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
