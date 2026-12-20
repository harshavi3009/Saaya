"""Who is on duty, and who gets escalated to."""
from datetime import datetime
from typing import Optional

from sqlmodel import Session, select

from ..models import Person, Shift


def current_shift(session: Session, now: Optional[datetime] = None) -> Optional[Shift]:
    iso = (now or datetime.now()).replace(microsecond=0).isoformat()
    return session.exec(select(Shift).where(Shift.start <= iso, Shift.end > iso)
                        .order_by(Shift.start.desc())).first()


def people_by_role(session: Session) -> dict:
    out: dict = {"admin": [], "member": [], "caretaker": [], "elder": []}
    for p in session.exec(select(Person)).all():
        if p.role != "removed":   # people who left the group
            out.setdefault(p.role, []).append(p.id)
    return out


def on_duty_id(session: Session) -> Optional[str]:
    shift = current_shift(session)
    if shift:
        return shift.person_id
    roles = people_by_role(session)
    return (roles["admin"] or roles["member"] or [None])[0]


def everyone_but_elder(session: Session) -> list:
    r = people_by_role(session)
    return r["admin"] + r["member"] + r["caretaker"]
