"""Live updates + event log. Others import:  from app.services.live import log_event, broadcast

Both are plain (non-async) functions and safe to call from route handlers or the background loop.
"""
import asyncio
from datetime import datetime
from typing import Optional

from sqlmodel import Session

from ..db import current_group, engine
from ..models import Event, to_dict

clients: dict = {}  # connected /ws WebSockets -> (group id, person id)
_loop: Optional[asyncio.AbstractEventLoop] = None


def set_loop(loop: asyncio.AbstractEventLoop) -> None:
    global _loop
    _loop = loop


def now_iso() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


async def _send_all(msg: dict, group_id: Optional[str]) -> None:
    to = msg.get("to") if msg.get("kind") == "alert" else None
    for ws, (gid, person) in list(clients.items()):
        if gid != group_id:           # only phones of the same care group
            continue
        if to and person not in to:   # alerts only go to the people they are for
            continue
        try:
            await ws.send_json(msg)
        except Exception:
            clients.pop(ws, None)


def broadcast(msg: dict) -> None:
    """Send msg to every connected /ws client of the current group. Never raises."""
    gid = current_group.get()
    try:
        try:
            running = asyncio.get_running_loop()
        except RuntimeError:
            running = None
        if running is not None and running is _loop:
            running.create_task(_send_all(msg, gid))
        elif _loop is not None and _loop.is_running():
            asyncio.run_coroutine_threadsafe(_send_all(msg, gid), _loop)
    except Exception:
        pass


def log_event(type: str, source: str, actor_id: Optional[str] = None,
              task_id: Optional[int] = None, data: Optional[dict] = None) -> dict:
    """Save an Event and broadcast it. Returns the event as a dict."""
    with Session(engine) as session:
        ev = Event(at=now_iso(), type=type, source=source, actor_id=actor_id,
                   task_id=task_id, data=data or {})
        session.add(ev)
        session.commit()
        session.refresh(ev)
        out = to_dict(ev)
    broadcast({"kind": "event", "event": out})
    return out
