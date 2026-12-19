"""Saaya backend entry. Run:  uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"""
import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from . import auth
from .db import create_db
from .routers import band, core, demo, handovers, roster, tasks_extra, ai, public
from .services import escalation, live, seeding, telegram_bridge, digest_scheduler

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db()
    seeding.seed_if_empty()
    auth.startup_warning()
    live.set_loop(asyncio.get_running_loop())
    loop_task = asyncio.create_task(escalation.run_loop())
    tg_task = asyncio.create_task(telegram_bridge.run_telegram_bridge())
    digest_task = asyncio.create_task(digest_scheduler.run_digest_scheduler())
    yield
    loop_task.cancel()
    tg_task.cancel()
    digest_task.cancel()


app = FastAPI(title="Saaya API", lifespan=lifespan)
app.add_middleware(auth.AuthMiddleware)  # sign-in check for every /api request (see app/auth.py)
# Browsers may only call the API from this laptop, the hotspot / home network, or origins in CORS_ORIGINS.
# (The web app and the public link go through Vite's proxy, so they are same-origin; the Flutter app isn't a browser.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?",
    allow_methods=["*"], allow_headers=["*"],
)
for r in (auth, core, tasks_extra, roster, handovers, band, ai, demo, public):
    app.include_router(r.router)


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    person = auth.person_for_token(ws.query_params.get("token"))
    if not person:
        await ws.close(code=4401)  # not signed in
        return
    await ws.accept()
    live.clients[ws] = person.id
    try:
        while True:
            await ws.receive_text()  # server -> browser only; ignore anything received
    except WebSocketDisconnect:
        pass
    finally:
        live.clients.pop(ws, None)
