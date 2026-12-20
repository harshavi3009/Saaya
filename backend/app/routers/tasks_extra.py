"""R4 + R7: done, elder views, SOS."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session

from ..auth import ELDER_ID, me, my_role
from ..db import get_session
from ..models import Task, to_dict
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
def done(task_id: int, request: Request, body: Optional[DoneBody] = None, session: Session = Depends(get_session)):
    body = body or DoneBody()
    who = me(request) or body.by
    role = my_role(request)
    if role in ("elder", "caretaker"):   # Ma: only her own tasks; caretakers: their own and Ma's (they look after her)
        t = session.get(Task, task_id)
        allowed = {who} | ({ELDER_ID} if role == "caretaker" else set())
        if t and t.assignee_id not in allowed:
            raise HTTPException(403, "This task is not yours")
    task = tasks_svc.mark_done(session, task_id, who, body.source)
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
def sos(request: Request, body: Optional[SosBody] = None, session: Session = Depends(get_session)):
    who = me(request) or (body or SosBody()).by
    log_event("sos", "app", actor_id=who, data={"by": who})
    band.queue_pattern("sos_ack")
    from ..services.handover import first_name
    send_alert(4, "SOS", f"{first_name(session, who)} pressed SOS. Please check on Ma right now.",
               roster.everyone_but_elder(session))
    return {"ok": True}
