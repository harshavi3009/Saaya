"""Handover creation and follow-up (R8)."""
from datetime import datetime, timedelta
from typing import Optional

from sqlmodel import Session, select

from ..models import Handover, Person, Shift, Task, to_dict
from . import roster
from .alerts import send_alert
from .live import broadcast, log_event, now_iso

reminded: set = set()  # (group id, handover id) already reminded
COVER_HOURS = 8        # how long someone covers when no later shift is planned


def first_name(session: Session, person_id: Optional[str]) -> str:
    p = session.get(Person, person_id) if person_id else None
    return p.name.split(" (")[0] if p else (person_id or "someone")


def others(session: Session, *exclude: str) -> list:
    """Everyone in the family (not the elder) except the given people."""
    return [p for p in roster.everyone_but_elder(session) if p not in exclude]


def take_over(session: Session, person_id: str, from_id: str) -> Optional[Shift]:
    """The person who accepted a handover is on duty from now until the next planned shift starts,
    so on-duty, escalations and "End shift" all follow them. Nothing to do if they're already on duty."""
    current = roster.current_shift(session)
    if current and current.person_id == person_id:
        return None
    now = now_iso()
    nxt = session.exec(select(Shift).where(Shift.start > now).order_by(Shift.start)).first()
    end = nxt.start if nxt else (datetime.now() + timedelta(hours=COVER_HOURS)).replace(microsecond=0).isoformat()
    cover = Shift(person_id=person_id, start=now, end=end, label=f"Cover for {first_name(session, from_id)}")
    session.add(cover)
    session.commit()
    session.refresh(cover)
    return cover


def fallback_summary(session: Session, shift: Shift) -> dict:
    tasks = session.exec(select(Task).where(Task.due_at >= shift.start, Task.due_at <= shift.end)).all()
    upcoming = session.exec(select(Task).where(Task.due_at > shift.end, Task.status == "pending")
                            .order_by(Task.due_at).limit(5)).all()
    fmt = lambda t: f"{t.title} ({t.due_at[11:16]})"
    done = [fmt(t) for t in tasks if t.status == "done"]
    missed = [fmt(t) for t in tasks if t.status == "missed"]
    pending = [fmt(t) for t in tasks if t.status in ("pending", "reminding")]
    return {"text": f"{shift.label or 'Shift'} summary: {len(done)} done, {len(missed)} missed, {len(pending)} still pending.",
            "done": done, "missed": missed, "pending": pending, "upcoming": [fmt(t) for t in upcoming]}


def _summary(session: Session, shift: Shift) -> dict:
    try:
        from ..ai import write_handover  # Aditya's module; may be missing
        out = write_handover(session, shift.id)
        if isinstance(out, dict) and out.get("text"):
            return out
    except Exception:
        pass
    return fallback_summary(session, shift)


def next_person(session: Session, shift: Shift) -> Optional[str]:
    nxt = session.exec(select(Shift).where(Shift.start >= shift.end, Shift.person_id != shift.person_id)
                       .order_by(Shift.start)).first()
    if nxt:
        return nxt.person_id
    roles = roster.people_by_role(session)
    others = [p for p in roles["admin"] + roles["member"] if p != shift.person_id]
    return others[0] if others else None


def create_for_shift(session: Session, shift: Shift) -> Optional[Handover]:
    to_id = next_person(session, shift)
    if not to_id:
        return None
    h = Handover(shift_id=shift.id, from_id=shift.person_id, to_id=to_id,
                 summary=_summary(session, shift), created_at=now_iso())
    session.add(h)
    session.commit()
    session.refresh(h)
    log_event("handover.created", "system", actor_id=h.from_id, data={"handover_id": h.id, "to": to_id})
    broadcast({"kind": "handover", "handover": to_dict(h)})
    giver, taker = first_name(session, h.from_id), first_name(session, to_id)
    send_alert(2, "Handover waiting",
               f"{giver} handed over to you. Open Saaya and tap \"I've got it\".",
               [to_id])
    # tell the rest of the family too, so nobody is left wondering who is on duty
    rest = others(session, to_id, h.from_id)
    if rest:
        send_alert(1, "Shift handed over", f"{giver} ended the shift. Waiting for {taker} to take over.", rest)
    return h


def remind(h: Handover) -> None:
    from ..db import current_group
    reminded.add((current_group.get(), h.id))
    send_alert(2, "Handover still waiting", "Please confirm you've got the handover.", [h.to_id])


def mark_overdue(session: Session, h: Handover) -> None:
    h.status = "overdue"
    session.add(h)
    session.commit()
    session.refresh(h)
    log_event("handover.overdue", "system", data={"handover_id": h.id, "to": h.to_id})
    broadcast({"kind": "handover", "handover": to_dict(h)})
    send_alert(4, "Handover not confirmed", f"{h.to_id} hasn't confirmed the handover from {h.from_id}.",
               roster.everyone_but_elder(session))


def acknowledge(session: Session, h: Handover, by: str) -> Handover:
    if h.status == "acknowledged":   # tapped twice / on two phones: nothing more to do
        return h
    h.status = "acknowledged"
    h.ack_at = now_iso()
    session.add(h)
    session.commit()
    session.refresh(h)
    log_event("handover.acknowledged", "app", actor_id=by, data={"handover_id": h.id, "by": by})
    take_over(session, by, h.from_id)
    broadcast({"kind": "handover", "handover": to_dict(h)})
    rest = others(session, by)
    if rest:
        send_alert(1, f"{first_name(session, by)} is on duty now",
                   f"{first_name(session, by)} took over from {first_name(session, h.from_id)}.", rest)
    return h
