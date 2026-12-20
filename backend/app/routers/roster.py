"""R5: shifts, on-duty, swaps."""
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from ..db import get_session
from ..models import Person, Shift, Swap, to_dict
from ..services import roster
from ..services.alerts import send_alert
from ..services.live import broadcast, log_event

router = APIRouter(prefix="/api")


class SwapCreate(BaseModel):
    shift_id: int
    from_id: str


class SwapAccept(BaseModel):
    by: str


class ShiftCreate(BaseModel):
    person_id: str
    start: str                 # "2026-12-20T08:00:00" (local time, like tasks)
    end: str                   # may be on the next day (night shift)
    label: str = ""            # "Morning", "Night", ...
    days: int = Field(1, ge=1, le=14)   # 7 = the same shift every day for a week
    by: Optional[str] = None


@router.get("/shifts")
def shifts(from_: Optional[str] = Query(None, alias="from"), to: Optional[str] = None, session: Session = Depends(get_session)):
    q = select(Shift)
    if from_:
        q = q.where(Shift.end >= from_)
    if to:
        q = q.where(Shift.start < to + "T23:59:59")
    return [to_dict(s) for s in session.exec(q.order_by(Shift.start)).all()]


@router.post("/shifts")
def add_shifts(body: ShiftCreate, request: Request, session: Session = Depends(get_session)):
    """Plan who looks after Ma when. days > 1 adds the same shift on the following days too."""
    from ..auth import me
    try:
        start, end = datetime.fromisoformat(body.start), datetime.fromisoformat(body.end)
    except ValueError:
        raise HTTPException(422, "Start and end must be date-times like 2026-12-20T08:00:00")
    if end <= start:
        raise HTTPException(422, "The shift must end after it starts")
    if end - start > timedelta(hours=24):
        raise HTTPException(422, "A shift can be at most 24 hours")
    person = session.get(Person, body.person_id)
    if not person or person.role in ("removed", "elder"):
        raise HTTPException(422, "Pick someone from the care circle (not Ma)")
    label = body.label.strip()[:30]
    made = []
    for d in range(body.days):
        sh = Shift(person_id=body.person_id, start=(start + timedelta(days=d)).isoformat(timespec="seconds"),
                   end=(end + timedelta(days=d)).isoformat(timespec="seconds"), label=label)
        session.add(sh)
        made.append(sh)
    session.commit()
    for sh in made:
        session.refresh(sh)
    who = me(request) or body.by
    log_event("shift.added", "app", actor_id=who, data={"person_id": body.person_id, "label": label,
                                                         "start": made[0].start, "days": body.days})
    return [to_dict(sh) for sh in made]


@router.delete("/shifts/{shift_id}")
def remove_shift(shift_id: int, request: Request, session: Session = Depends(get_session)):
    from ..auth import me
    sh = session.get(Shift, shift_id)
    if not sh:
        raise HTTPException(404, "Shift not found")
    for w in session.exec(select(Swap).where(Swap.shift_id == shift_id)).all():
        session.delete(w)        # its swap requests go too
    data = {"person_id": sh.person_id, "label": sh.label, "start": sh.start}
    session.delete(sh)
    session.commit()
    log_event("shift.removed", "app", actor_id=me(request), data=data)
    return {"ok": True}


@router.get("/on-duty")
def on_duty(session: Session = Depends(get_session)):
    shift = roster.current_shift(session)
    return {"person_id": roster.on_duty_id(session), "shift": to_dict(shift) if shift else None}


@router.post("/swaps")
def create_swap(body: SwapCreate, session: Session = Depends(get_session)):
    if not session.get(Shift, body.shift_id):
        raise HTTPException(404, "Shift not found")
    swap = Swap(shift_id=body.shift_id, from_id=body.from_id)
    session.add(swap)
    session.commit()
    session.refresh(swap)
    log_event("shift.swap_requested", "app", actor_id=body.from_id, data={"swap_id": swap.id, "shift_id": swap.shift_id})
    from ..services.handover import first_name
    send_alert(1, "Swap requested", f"{first_name(session, body.from_id)} wants someone to cover a shift.",
               [p for p in roster.everyone_but_elder(session) if p != body.from_id])
    return to_dict(swap)


@router.get("/swaps")
def list_swaps(status: Optional[str] = None, session: Session = Depends(get_session)):
    q = select(Swap)
    if status:
        q = q.where(Swap.status == status)
    return [to_dict(s) for s in session.exec(q.order_by(Swap.id.desc())).all()]


@router.post("/swaps/{swap_id}/accept")
def accept_swap(swap_id: int, body: SwapAccept, session: Session = Depends(get_session)):
    swap = session.get(Swap, swap_id)
    if not swap:
        raise HTTPException(404, "Swap not found")
    if swap.status != "open":
        raise HTTPException(409, f"Swap is already {swap.status}")
    shift = session.get(Shift, swap.shift_id)
    swap.status, swap.to_id = "accepted", body.by
    shift.person_id = body.by
    session.add(swap); session.add(shift)
    session.commit()
    session.refresh(swap)
    log_event("shift.swap_accepted", "app", actor_id=body.by, data={"swap_id": swap.id, "by": body.by})
    # tell everyone (the person who asked most of all) who is covering
    from ..services.handover import first_name, others
    when = f"{shift.label} shift on {shift.start[:10]} at {shift.start[11:16]}".strip()
    send_alert(1, "Shift covered", f"{first_name(session, body.by)} will cover {first_name(session, swap.from_id)}'s {when}.",
               others(session, body.by))
    return to_dict(swap)
