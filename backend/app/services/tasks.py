"""Task logic shared by routes, the loop and (later) Telegram replies."""
from datetime import date, datetime, timedelta
from typing import Optional

from sqlmodel import Session, select

from ..models import Task, to_dict
from . import band
from .live import broadcast, log_event, now_iso


def mark_done(session: Session, task_id: int, by: Optional[str], source: str = "app") -> Optional[Task]:
    """Mark done at any ladder step: stops the ladder, band `done`, broadcast. Returns None if no such task."""
    task = session.get(Task, task_id)
    if not task:
        return None
    task.status = "done"
    task.done_at = now_iso()
    task.done_by = by
    session.add(task)
    session.commit()
    session.refresh(task)
    log_event("task.done", source, actor_id=by, task_id=task.id, data={"by": by, "source": source})
    band.queue_pattern("done")
    broadcast({"kind": "task", "task": to_dict(task)})
    return task


def create_repeats(session: Session, today: Optional[date] = None) -> int:
    """Copy daily/weekly tasks onto today if today has no copy yet. Returns how many were created."""
    today = today or date.today()
    day = today.isoformat()
    rows = session.exec(select(Task).where(Task.repeat != "none", Task.due_at < day)
                        .order_by(Task.due_at.desc())).all()
    seen: set = set()
    made = 0
    for t in rows:  # newest first, so the first one per series is the latest
        key = (t.title, t.due_at[11:], t.assignee_id)
        if key in seen:
            continue
        seen.add(key)
        last = datetime.fromisoformat(t.due_at).date()
        if t.repeat == "weekly" and (today - last).days % 7 != 0:
            continue
        # Same title + person on the same day counts as copied, even at another time: "Due now" (demo)
        # moves today's copy to the current time, and must not make a second one at the old time.
        exists = session.exec(select(Task).where(Task.due_at.startswith(day),
                                                 Task.title == t.title,
                                                 Task.assignee_id == t.assignee_id)).first()
        if exists:
            continue
        copy = Task(title=t.title, kind=t.kind, due_at=f"{day}T{t.due_at[11:]}", repeat=t.repeat,
                    assignee_id=t.assignee_id, notes=t.notes, photo_url=t.photo_url, source=t.source)
        session.add(copy)
        session.commit()
        session.refresh(copy)
        broadcast({"kind": "task", "task": to_dict(copy)})
        made += 1
    return made


def elder_today(session: Session, elder_id: str = "ma") -> list:
    day = date.today().isoformat()
    return session.exec(select(Task).where(Task.assignee_id == elder_id, Task.due_at.startswith(day),
                                           Task.status != "cancelled").order_by(Task.due_at)).all()


def elder_now(session: Session, elder_id: str = "ma") -> dict:
    """now = the task Ma should act on (reminding first, else due/missed-not-done); next = following pending one."""
    tasks = elder_today(session, elder_id)
    iso = now_iso()
    now = (next((t for t in tasks if t.status == "reminding"), None)
           or next((t for t in tasks if t.status == "pending" and t.due_at <= iso), None)
           or next((t for t in tasks if t.status == "missed"), None))
    nxt = next((t for t in tasks if t.status == "pending" and t.due_at > iso and t is not now), None)
    return {"now": to_dict(now) if now else None, "next": to_dict(nxt) if nxt else None}
