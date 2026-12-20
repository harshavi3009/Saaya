"""Public endpoints (Tanishka): emergency QR, doctor links.
Doctor links are saved in the DoctorLink table (only a hash of the token), so they survive a restart.
Views of the emergency card and doctor links go to the security log (app/auth.py audit)."""
import hashlib
from datetime import datetime, timedelta
from typing import Optional
from secrets import token_urlsafe

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from ..auth import audit
from ..db import current_group, get_registry, get_session
from ..models import DoctorLink, ElderProfile, Person, Task, Event, to_dict

router = APIRouter(prefix="/api")

ELDER_ID = "ma"
DOCTOR_DAYS = 7  # the doctor summary covers the last 7 days


class DoctorLinkCreate(BaseModel):
    created_by: str
    hours: int = Field(24, ge=1, le=72)   # a link lives at most 3 days


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@router.get("/emergency/{group_id}")
def emergency_info(group_id: str, request: Request, session: Session = Depends(get_session)):
    """Emergency info for first responders (the QR card). The path is the care group id; the middleware has
    already switched to that group's database. Only allowed fields per CONTRACT."""
    elder_id = ELDER_ID
    audit("emergency.viewed", None, "emergency card", request)

    # Get elder profile
    prof = session.get(ElderProfile, elder_id)
    if not prof:
        raise HTTPException(404, "Elder profile not found")

    # Get person info (name, phone)
    person = session.get(Person, elder_id)

    # Get today's medicines
    today = datetime.now().date().isoformat()
    tasks = session.exec(select(Task).where(
        Task.due_at.startswith(today),
        Task.assignee_id == elder_id,
        Task.kind == "medicine"
    ).order_by(Task.due_at)).all()

    medicines = _medicine_times(tasks)

    # Get contacts from elder profile
    contacts = prof.contacts if prof.contacts else []

    return {
        "name": person.name if person else "Ma",
        "age": prof.age,
        "blood_group": prof.blood_group,
        "allergies": prof.allergies,
        "medicines": medicines,
        "contacts": contacts,
    }


def _medicine_times(tasks) -> list:
    """[{"name","when"}] with one line per medicine and its time as "07:00" (not a full timestamp)."""
    out, seen = [], set()
    for t in tasks:
        if t.title in seen:
            continue
        seen.add(t.title)
        out.append({"name": t.title, "when": t.due_at[11:16]})
    return out


@router.post("/doctor-links")
def create_doctor_link(body: DoctorLinkCreate, request: Request, session: Session = Depends(get_session),
                       registry: Session = Depends(get_registry)):
    """Create a time-limited doctor access link."""
    # Validate creator exists
    creator = session.get(Person, body.created_by)
    if not creator:
        raise HTTPException(404, "Creator not found")

    token = token_urlsafe(16)
    expires_at = datetime.now() + timedelta(hours=body.hours)

    registry.add(DoctorLink(token_hash=_token_hash(token), group_id=current_group.get(), elder_id=ELDER_ID,
                            created_by=body.created_by, created_at=datetime.now().replace(microsecond=0).isoformat(),
                            expires_at=expires_at.isoformat()))
    registry.commit()
    audit("doctor_link.created", body.created_by, f"valid {body.hours} h", request)

    base_url = "http://localhost:5173"  # Will be overridden by frontend
    return {
        "token": token,
        "url": f"{base_url}/doctor/{token}",
        "expires_at": expires_at.isoformat(),
    }


@router.get("/doctor/{token}")
def doctor_summary(token: str, request: Request, session: Session = Depends(get_session),
                   registry: Session = Depends(get_registry)):
    """Get doctor summary for a valid token (the middleware already switched to the link's group)."""
    link = registry.get(DoctorLink, _token_hash(token))
    if not link:
        raise HTTPException(404, "Invalid or expired token")

    if datetime.fromisoformat(link.expires_at) < datetime.now():
        registry.delete(link)
        registry.commit()
        raise HTTPException(410, "Token expired")
    audit("doctor_link.viewed", None, f"link made by {link.created_by}", request)

    elder_id = link.elder_id
    elder = session.get(Person, elder_id)
    prof = session.get(ElderProfile, elder_id)

    # The doctor sees the last 7 days up to now (not only the time since the link was made,
    # which would be empty when the doctor opens it straight away).
    period_end = datetime.now()
    period_start = period_end - timedelta(days=DOCTOR_DAYS)

    # Adherence = Ma's medicines that were due in the period
    med_tasks = session.exec(select(Task).where(
        Task.assignee_id == elder_id,
        Task.kind == "medicine",
        Task.due_at >= period_start.isoformat(),
        Task.due_at <= period_end.isoformat()
    ).order_by(Task.due_at)).all()
    taken = sum(1 for t in med_tasks if t.status == "done")
    missed = sum(1 for t in med_tasks if t.status == "missed")

    # Readings, oldest first, in the shape the page draws: [{"at","sys","dia"}] and [{"at","mg_dl"}]
    def readings(kind: str, fields: tuple) -> list:
        rows = session.exec(select(Event).where(
            Event.type == kind,
            Event.at >= period_start.isoformat(),
            Event.at <= period_end.isoformat()
        ).order_by(Event.at)).all()
        return [{"at": e.at, **{f: (e.data or {}).get(f) for f in fields}} for e in rows][-20:]

    # Current medicines (today's list) with how many doses were taken in the period
    today = datetime.now().date().isoformat()
    current_meds = session.exec(select(Task).where(
        Task.due_at.startswith(today),
        Task.assignee_id == elder_id,
        Task.kind == "medicine"
    ).order_by(Task.due_at)).all()
    medicines = []
    for m in _medicine_times(current_meds):
        doses = [t for t in med_tasks if t.title == m["name"]]
        medicines.append({**m, "taken": sum(1 for t in doses if t.status == "done"), "total": len(doses)})

    # Get family questions from events (notes)
    question_events = session.exec(select(Event).where(
        Event.type == "note",
        Event.at >= period_start.isoformat(),
        Event.at <= period_end.isoformat()
    ).order_by(Event.at.desc())).all()

    family_questions = [e.data.get("text", "") for e in question_events if e.data.get("text")]

    return {
        "elder": {
            "name": elder.name if elder else "Ma (Sunita Sharma, 72)",
            "age": prof.age if prof else 72,
            "blood_group": prof.blood_group if prof else "B+",
        },
        "period": {
            "start": period_start.isoformat(),
            "end": period_end.isoformat(),
        },
        "adherence": {
            "taken": taken,
            "missed": missed,
        },
        "readings": {
            "bp": readings("reading.bp", ("sys", "dia")),
            "sugar": readings("reading.sugar", ("mg_dl",)),
        },
        "medicines": medicines,
        "family_questions": family_questions,
        "expires_at": link.expires_at,
    }
