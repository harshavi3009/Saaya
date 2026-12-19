"""Public endpoints (Tanishka): emergency QR, doctor links."""
from datetime import datetime, timedelta
from typing import Optional
from secrets import token_urlsafe

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..models import ElderProfile, Person, Task, Event, to_dict

router = APIRouter(prefix="/api")

ELDER_ID = "ma"


class DoctorLinkCreate(BaseModel):
    created_by: str
    hours: int = 24


@router.get("/emergency/{elder_id}")
def emergency_info(elder_id: str, session: Session = Depends(get_session)):
    """Emergency info for first responders. Only allowed fields per CONTRACT."""
    if elder_id != ELDER_ID:
        raise HTTPException(404, "Elder not found")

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

    medicines = []
    for t in tasks:
        medicines.append({
            "name": t.title,
            "when": t.due_at
        })

    # Get contacts from elder profile
    contacts = prof.contacts if prof.contacts else []

    return {
        "name": person.name if person else "Ma (Sunita Sharma, 72)",
        "age": prof.age,
        "blood_group": prof.blood_group,
        "allergies": prof.allergies,
        "medicines": medicines,
        "contacts": contacts,
    }


@router.post("/doctor-links")
def create_doctor_link(body: DoctorLinkCreate, session: Session = Depends(get_session)):
    """Create a time-limited doctor access link."""
    # Validate creator exists
    creator = session.get(Person, body.created_by)
    if not creator:
        raise HTTPException(404, "Creator not found")

    token = token_urlsafe(16)
    expires_at = datetime.now() + timedelta(hours=body.hours)

    # Store token in a simple in-memory dict (for demo)
    # In production, use a proper table
    DOCTOR_TOKENS[token] = {
        "elder_id": ELDER_ID,
        "created_by": body.created_by,
        "created_at": datetime.now().isoformat(),
        "expires_at": expires_at.isoformat(),
    }

    base_url = "http://localhost:5173"  # Will be overridden by frontend
    return {
        "token": token,
        "url": f"{base_url}/doctor/{token}",
        "expires_at": expires_at.isoformat(),
    }


@router.get("/doctor/{token}")
def doctor_summary(token: str, session: Session = Depends(get_session)):
    """Get doctor summary for a valid token."""
    token_data = DOCTOR_TOKENS.get(token)
    if not token_data:
        raise HTTPException(404, "Invalid or expired token")

    if datetime.fromisoformat(token_data["expires_at"]) < datetime.now():
        del DOCTOR_TOKENS[token]
        raise HTTPException(410, "Token expired")

    elder_id = token_data["elder_id"]
    elder = session.get(Person, elder_id)
    prof = session.get(ElderProfile, elder_id)

    # Get period from token creation
    created_at = datetime.fromisoformat(token_data["created_at"])
    period_start = created_at
    period_end = datetime.now()

    # Get all tasks in period for adherence
    tasks = session.exec(select(Task).where(
        Task.due_at >= period_start.isoformat(),
        Task.due_at <= period_end.isoformat()
    ).order_by(Task.due_at)).all()

    # Calculate adherence
    taken = sum(1 for t in tasks if t.status == "done")
    missed = sum(1 for t in tasks if t.status == "missed")
    medicine_tasks = [t for t in tasks if t.kind == "medicine"]
    medicine_taken = sum(1 for t in medicine_tasks if t.status == "done")
    medicine_total = len(medicine_tasks)

    # Get readings (BP, sugar) from events
    bp_events = session.exec(select(Event).where(
        Event.type == "reading.bp",
        Event.at >= period_start.isoformat(),
        Event.at <= period_end.isoformat()
    ).order_by(Event.at.desc())).all()

    sugar_events = session.exec(select(Event).where(
        Event.type == "reading.sugar",
        Event.at >= period_start.isoformat(),
        Event.at <= period_end.isoformat()
    ).order_by(Event.at.desc())).all()

    # Get current medicines
    today = datetime.now().date().isoformat()
    current_meds = session.exec(select(Task).where(
        Task.due_at.startswith(today),
        Task.assignee_id == elder_id,
        Task.kind == "medicine"
    ).order_by(Task.due_at)).all()

    medicines = []
    for t in current_meds:
        medicines.append({
            "name": t.title,
            "when": t.due_at,
            "taken": 1 if t.status == "done" else 0,
            "total": 1
        })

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
            "medicine_taken": medicine_taken,
            "medicine_total": medicine_total,
        },
        "readings": {
            "bp": [to_dict(e) for e in bp_events[:20]],  # latest 20
            "sugar": [to_dict(e) for e in sugar_events[:20]],
        },
        "medicines": medicines,
        "family_questions": family_questions,
        "expires_at": token_data["expires_at"],
    }


# In-memory token store (for demo; use DB in production)
DOCTOR_TOKENS = {}