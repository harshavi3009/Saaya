"""R10: demo buttons. (end-shift lives in routers/handovers.py)"""
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from ..db import get_session
from ..models import Task, to_dict
from ..services import band, handover as handover_svc, seeding, digest_scheduler
from ..services.live import broadcast, now_iso

router = APIRouter(prefix="/api/demo")


@router.post("/reset")
def reset():
    # TODO(check later): Aditya's write_handover caches by "handover:{shift_id}". Shift ids restart after a reset,
    # so a second demo run could show the previous run's handover text. Aditya is handling it; verify it's fixed.
    seeding.wipe_tables()
    band.clear()
    handover_svc.reminded.clear()
    seeding.load_seed()
    broadcast({"kind": "reset"})
    return {"ok": True}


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
