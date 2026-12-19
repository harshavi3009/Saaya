"""R8: handovers + demo end-shift (full demo set comes in R10)."""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..models import Handover, to_dict
from ..services import handover as handover_svc, roster
from ..services.live import now_iso

router = APIRouter(prefix="/api")


class AckBody(BaseModel):
    by: str


@router.get("/handovers")
def list_handovers(status: Optional[str] = None, session: Session = Depends(get_session)):
    q = select(Handover)
    if status:
        q = q.where(Handover.status == status)
    return [to_dict(h) for h in session.exec(q.order_by(Handover.id.desc())).all()]


@router.post("/handovers/{handover_id}/ack")
def ack(handover_id: int, body: AckBody, session: Session = Depends(get_session)):
    h = session.get(Handover, handover_id)
    if not h:
        raise HTTPException(404, "Handover not found")
    return to_dict(handover_svc.acknowledge(session, h, body.by))


@router.post("/demo/end-shift")
def end_shift(session: Session = Depends(get_session)):
    shift = roster.current_shift(session)
    if not shift:
        raise HTTPException(404, "No shift is running right now")
    old_end = shift.end
    shift.end = now_iso()
    session.add(shift)
    session.commit()
    session.refresh(shift)
    h = handover_svc.create_for_shift(session, shift)
    if not h:
        shift.end = old_end
        session.add(shift); session.commit()
        raise HTTPException(409, "No one to hand over to")
    return to_dict(h)
