"""Send an alert to people: live banner (WebSocket) + Telegram (never raises)."""
import asyncio
import contextvars
from typing import Optional

from .live import broadcast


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
    broadcast({"kind": "alert", "level": level, "title": title, "body": body,
               "task_id": task_id, "to": to})
    text = f"{title}\n{body}"
    try:
        loop = asyncio.get_running_loop()
        loop.run_in_executor(None, contextvars.copy_context().run, _notify, list(to), text)  # keeps the group
    except RuntimeError:
        _notify(list(to), text)
