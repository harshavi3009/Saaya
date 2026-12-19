"""R4 + R7: done, elder views, SOS."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from ..db import get_session
from ..models import to_dict
from ..services import band, roster, tasks as tasks_svc
from ..services.alerts import send_alert
from ..services.live import log_event

router = APIRouter(prefix="/api")


class DoneBody(BaseModel):
    by: Optional[str] = None
    source: str = "app"


class SosBody(BaseModel):
    by: str = "ma"


@router.post("/tasks/{task_id}/done")
def done(task_id: int, body: Optional[DoneBody] = None, session: Session = Depends(get_session)):
    body = body or DoneBody()
    task = tasks_svc.mark_done(session, task_id, body.by, body.source)
    if not task:
        raise HTTPException(404, "Task not found")
    return to_dict(task)


@router.get("/elder/now")
def elder_now(session: Session = Depends(get_session)):
    return tasks_svc.elder_now(session)


@router.get("/elder/today")
def elder_today(session: Session = Depends(get_session)):
    tasks_svc.create_repeats(session)
    return [to_dict(t) for t in tasks_svc.elder_today(session)]


@router.post("/sos")
def sos(body: SosBody, session: Session = Depends(get_session)):
    log_event("sos", "app", actor_id=body.by, data={"by": body.by})
    band.queue_pattern("sos_ack")
    send_alert(4, "SOS", f"{body.by} pressed SOS. Please check on Ma right now.",
               roster.everyone_but_elder(session))
    return {"ok": True}
