"""R10: demo buttons. (end-shift lives in routers/handovers.py)"""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..models import Person, Task, to_dict
from ..services import band, handover as handover_svc, seeding, digest_scheduler
from ..services.live import broadcast, now_iso

router = APIRouter(prefix="/api/demo")


@router.post("/reset")
def reset(session: Session = Depends(get_session)):
    """Admin only: reload the Sharma demo family in THIS group. Enrolled people keep their name and role."""
    from ..auth import claimed_people
    from ..db import current_group
    gid = current_group.get()
    taken = claimed_people(gid)
    keep = [p.model_dump() for p in session.exec(select(Person)).all() if p.id in taken]
    session.close()
    seeding.reset_keep_people(keep)
    band.clear()
    handover_svc.reminded.difference_update({k for k in handover_svc.reminded if k[0] == gid})
    broadcast({"kind": "reset"})
    return {"ok": True}


class BandMode(BaseModel):
    medicine_only: bool


@router.get("/band-mode")
def get_band_mode():
    """Is "medicine buzz only" on? (the band then only taps for medicine reminders)"""
    return {"medicine_only": band.medicine_only()}


@router.post("/band-mode")
def set_band_mode(body: BandMode, request: Request):
    from ..auth import audit, me
    band.set_medicine_only(body.medicine_only)
    audit("band.mode", me(request), "medicine buzz only " + ("on" if body.medicine_only else "off"), request)
    broadcast({"kind": "band_mode", "medicine_only": body.medicine_only})
    return {"medicine_only": body.medicine_only}


@router.post("/due-now/{task_id}")
def due_now(task_id: int, session: Session = Depends(get_session)):
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    task.due_at = now_iso()
    task.status, task.esc_step = "pending", 0
    task.done_at = task.done_by = None
    session.add(task)
    session.commit()
    session.refresh(task)
    out = to_dict(task)
    broadcast({"kind": "task", "task": out})
    return out


@router.post("/trigger-digest")
async def trigger_digest():
    """Manually trigger nightly digest (for demo)."""
    await digest_scheduler.trigger_digest_now()
    return {"ok": True, "message": "Nightly digest triggered"}
