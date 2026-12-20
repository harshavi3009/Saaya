"""Basic endpoints (R3): health, circle, elder profile, tasks, events."""
from datetime import date as date_cls
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session, select

from ..auth import ELDER_ID, me, my_role
from ..db import get_session
from ..models import ElderProfile, Event, Person, Task, to_dict
from ..services.live import broadcast, log_event

router = APIRouter(prefix="/api")

CIRCLE_ID = "sharma"
ELDER_ID = "ma"


@router.get("/health")
def health():
    return {"ok": True}


@router.get("/circle")
def circle(session: Session = Depends(get_session)):
    """The care group: its id + name (from the registry) and its people (removed people left out)."""
    from ..db import current_group, registry_engine
    from ..models import CareGroup
    with Session(registry_engine) as reg:
        g = reg.get(CareGroup, current_group.get())
    people = [p for p in session.exec(select(Person)).all() if p.role != "removed"]
    elder = next((p for p in people if p.role == "elder"), None)
    return {"id": g.id if g else CIRCLE_ID, "name": g.name if g else "Care group",
            "elder_id": elder.id if elder else ELDER_ID,
            "people": [to_dict(p) for p in people]}


@router.get("/elder/profile")
def elder_profile(session: Session = Depends(get_session)):
    prof = session.get(ElderProfile, ELDER_ID)
    if not prof:
        raise HTTPException(404, "No elder profile yet")
    return to_dict(prof)


# ---- tasks ----
class TaskCreate(BaseModel):
    title: str
    kind: str = "other"
    due_at: str
    repeat: str = "none"
    assignee_id: Optional[str] = ELDER_ID
    notes: Optional[str] = None
    photo_url: Optional[str] = None
    source: str = "manual"
    created_by: Optional[str] = None


class TaskPatch(BaseModel):
    title: Optional[str] = None
    kind: Optional[str] = None
    due_at: Optional[str] = None
    repeat: Optional[str] = None
    assignee_id: Optional[str] = None
    status: Optional[str] = None
    esc_step: Optional[int] = None
    notes: Optional[str] = None
    photo_url: Optional[str] = None
    done_at: Optional[str] = None
    done_by: Optional[str] = None
    source: Optional[str] = None


@router.get("/tasks")
def list_tasks(request: Request, date: Optional[str] = None, session: Session = Depends(get_session)):
    day = date or date_cls.today().isoformat()
    q = select(Task).where(Task.due_at.startswith(day))
    if my_role(request) == "caretaker":   # caretakers see Ma's day + their own tasks (not other people's)
        q = q.where(Task.assignee_id.in_([ELDER_ID, me(request)]))
    rows = session.exec(q.order_by(Task.due_at)).all()
    return [to_dict(t) for t in rows]


@router.post("/tasks")
def create_task(body: TaskCreate, session: Session = Depends(get_session)):
    data = body.model_dump(exclude={"created_by"})
    task = Task(**data)
    session.add(task)
    session.commit()
    session.refresh(task)
    out = to_dict(task)
    log_event("task.created", "app", actor_id=body.created_by, task_id=task.id, data={"title": task.title})
    broadcast({"kind": "task", "task": out})
    return out


@router.patch("/tasks/{task_id}")
def patch_task(task_id: int, body: TaskPatch, session: Session = Depends(get_session)):
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    changes = body.model_dump(exclude_unset=True)
    for k, v in changes.items():
        setattr(task, k, v)
    session.add(task)
    session.commit()
    session.refresh(task)
    out = to_dict(task)
    log_event("task.updated", "app", task_id=task.id, data={"fields": list(changes)})
    broadcast({"kind": "task", "task": out})
    return out


# ---- events ----
@router.get("/alerts")
def my_alerts(request: Request, since_id: Optional[int] = None):
    """Alerts for this phone's person (the same ones the live banner shows), for real phone notifications.
    Call without since_id first: it only returns last_id, then ask with since_id=last_id every few seconds."""
    from ..services.alerts import alerts_for
    return alerts_for(me(request), since_id)


@router.get("/events")
def list_events(since_id: Optional[int] = None, limit: int = 50, types: Optional[str] = None,
                session: Session = Depends(get_session)):
    q = select(Event)
    if since_id is not None:
        q = q.where(Event.id > since_id)
    if types:
        q = q.where(Event.type.in_([t.strip() for t in types.split(",") if t.strip()]))
    rows = session.exec(q.order_by(Event.id.desc()).limit(limit)).all()
    return [to_dict(e) for e in rows]
