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
    create_db()                 # registry + every group's database (groups are made in the app: "Create a group")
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
    device = auth.device_for_token(ws.query_params.get("token"))
    person = auth.active_person(device) if device else None
    if not person:
        await ws.close(code=4401)  # this device is not (yet) in a group
        return
    await ws.accept()
    live.clients[ws] = (device.group_id, person.id)   # live updates only for this group
    try:
        while True:
            await ws.receive_text()  # server -> browser only; ignore anything received
    except WebSocketDisconnect:
        pass
    finally:
        live.clients.pop(ws, None)
