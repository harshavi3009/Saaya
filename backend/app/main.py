"""Saaya backend entry. Run:  uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"""
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from .db import create_db
from .routers import band, core, demo, handovers, roster, tasks_extra, ai
from .services import escalation, live, seeding

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db()
    seeding.seed_if_empty()
    live.set_loop(asyncio.get_running_loop())
    loop_task = asyncio.create_task(escalation.run_loop())
    yield
    loop_task.cancel()


app = FastAPI(title="Saaya API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
for r in (core, tasks_extra, roster, handovers, band, ai, demo):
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
