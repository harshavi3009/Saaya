"""Send an alert to people: live banner (WebSocket) + Telegram (never raises).
Each alert is also kept in a short per-group inbox, so phones can show it as a real notification
(lock screen / notification bar) even when the app is closed: GET /api/alerts?since_id=..."""
import asyncio
import contextvars
import time
from collections import defaultdict, deque
from typing import Optional

from ..db import current_group
from .live import broadcast, now_iso

INBOX: dict = defaultdict(lambda: deque(maxlen=100))   # group id -> newest 100 alerts
_last_id = 0


def _next_id() -> int:
    """Time based (ms), so ids keep growing after a server restart and phones don't miss alerts."""
    global _last_id
    _last_id = max(_last_id + 1, int(time.time() * 1000))
    return _last_id


def _keep(alert: dict) -> None:
    try:
        INBOX[current_group.get()].append({"id": _next_id(), "at": now_iso(), **alert})
    except Exception:   # no group in this context: nothing to keep
        pass


def alerts_for(person_id: Optional[str], since_id: Optional[int]) -> dict:
    """Alerts for one person (to = [] means everyone), newer than since_id.
    No since_id: no alerts, only last_id (a phone that just started doesn't get old alerts)."""
    box = INBOX[current_group.get()]
    last = box[-1]["id"] if box else 0
    if since_id is None:
        return {"alerts": [], "last_id": last}
    mine = [a for a in box if a["id"] > since_id and (not a["to"] or person_id in a["to"])]
    return {"alerts": mine, "last_id": max(last, since_id)}


def _notify(person_ids: list, text: str) -> None:
    try:
        from ..notify import send  # Tanishka's module; may be missing
    except Exception:
        return
    for pid in person_ids:
        try:
            send(pid, text)
        except Exception:
            pass


def send_alert(level: int, title: str, body: str, to: list, task_id: Optional[int] = None) -> None:
    """Sync version (safe in route handlers). Telegram runs in a thread so it can't block."""
    alert = {"level": level, "title": title, "body": body, "task_id": task_id, "to": list(to or [])}
    _keep(alert)
    broadcast({"kind": "alert", **alert})
    text = f"{title}\n{body}"
    try:
        loop = asyncio.get_running_loop()
        loop.run_in_executor(None, contextvars.copy_context().run, _notify, list(to), text)  # keeps the group
    except RuntimeError:
        _notify(list(to), text)
