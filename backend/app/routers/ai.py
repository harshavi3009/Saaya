"""AI endpoints (Aditya). All 8 contract endpoints with stub responses.
Every response includes "provider": "deepseek|gemini|nvidia|cache".
"""
from typing import Optional
from fastapi import APIRouter, Depends, File, UploadFile, Form, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from ..db import get_session
from ..models import Task, Event
from ..services.live import log_event
from ..ai import write_handover, read_photo_bytes, voice_to_task
from ..ai.util import (
    TaskDraft, HandoverSummary, AskResponse, ReadPhotoResponse,
    VoiceTaskResponse, GapsResponse, DigestResponse,
    PatternsResponse, WorkloadResponse,
    GapItem, ClashItem, PatternItem,
    cache_get, cache_set, get_response_model, validate_response
)

router = APIRouter(prefix="/api/ai", tags=["ai"])

# ---- Request models ----
class HandoverRequest(BaseModel):
    shift_id: int


class AskRequest(BaseModel):
    question: str
    asked_by: str


class VoiceTaskRequest(BaseModel):
    text: str
    by: str


# ---- Stub responses (realistic example data for the Sharma family) ----
STUB_HANDOVER = HandoverSummary(
    text="Rohan's morning shift went well. Ma took her BP tablet at 8:05 and had breakfast at 8:30. The 10 AM walk was skipped due to rain. Priya is on duty next at 2 PM.",
    done=["BP tablet (8:05)", "Breakfast (8:30)", "Sugar check (9:15)"],
    missed=["Morning walk (10:00)"],
    pending=["Lunch (13:00)", "Evening BP tablet (20:00)"],
    upcoming=["Dinner (19:30)", "Night meds (21:00)"]
)

STUB_ASK = AskResponse(
    answer="Yes, Ma took her BP tablet this morning at 8:05 AM. The event log shows it was marked done by Rohan.",
    source_event_ids=[12, 13],
    confidence="high"
)

STUB_READ_PHOTO = ReadPhotoResponse(
    drafts=[
        TaskDraft(
            title="Amlodipine 5mg",
            kind="medicine",
            due_at="2026-12-27T08:00:00",
            repeat="daily",
            assignee_id="ma",
            notes="Small white tablet for BP",
            confidence="high",
            why="Clearly visible on prescription: Amlodipine 5mg once daily morning"
        ),
        TaskDraft(
            title="Metformin 500mg",
            kind="medicine",
            due_at="2026-12-27T08:00:00",
            repeat="daily",
            assignee_id="ma",
            notes="Take with breakfast",
            confidence="high",
            why="Prescription shows Metformin 500mg twice daily with meals"
        ),
        TaskDraft(
            title="Doctor follow-up",
            kind="appointment",
            due_at="2026-12-30T10:00:00",
            repeat="none",
            assignee_id="rohan",
            notes="Dr. Patel clinic, bring sugar logs",
            confidence="medium",
            why="Handwritten note at bottom: 'Review in 1 week'"
        )
    ],
    raw_text="Dr. Patel Clinic\nPatient: Sunita Sharma (72)\n1. Amlodipine 5mg - 1 tab daily morning\n2. Metformin 500mg - 1 tab twice daily with meals\n\nReview in 1 week - 30 Dec 10 AM"
)

STUB_VOICE_TASK = VoiceTaskResponse(
    draft=TaskDraft(
        title="Give Ma her evening BP tablet",
        kind="medicine",
        due_at="2026-12-27T20:00:00",
        repeat="none",
        assignee_id="priya",
        notes="Small white tablet, water after",
        confidence="high",
        why="Voice note says 'Priya please give Ma her BP tablet at 8 PM tonight'"
    )
)

STUB_GAPS = GapsResponse(
    gaps=[
        GapItem(
            start="2026-12-28T14:00:00",
            end="2026-12-28T22:00:00",
            message="Thursday evening has no caregiver on duty (2 PM - 10 PM)",
            suggested_person_id="priya"
        ),
        GapItem(
            start="2026-12-29T08:00:00",
            end="2026-12-29T14:00:00",
            message="Friday morning shift uncovered (8 AM - 2 PM)",
            suggested_person_id="rohan"
        )
    ],
    clashes=[
        ClashItem(
            task_ids=[45, 46],
            message="BP tablet and sugar check both due at 8:00 AM on Dec 27"
        )
    ]
)

STUB_DIGEST = DigestResponse(
    text="Ma had a good day: 5 of 6 tasks done. Only the morning walk was missed due to rain. BP and sugar readings were normal.",
    stats={"done": 5, "missed": 1, "pending": 0}
)

STUB_PATTERNS = PatternsResponse(
    items=[
        PatternItem(message="Morning walk skipped 3 of last 7 days", severity="watch"),
        PatternItem(message="BP tablet taken on time every day this week", severity="info"),
        PatternItem(message="Sugar readings trending up slightly (avg 145 vs 138 last week)", severity="watch")
    ]
)

STUB_WORKLOAD = WorkloadResponse(
    people=[
        {"id": "rohan", "name": "Rohan", "done": 18, "share": 0.45},
        {"id": "priya", "name": "Priya", "done": 12, "share": 0.30},
        {"id": "amit", "name": "Amit", "done": 6, "share": 0.15},
        {"id": "meena", "name": "Meena", "done": 4, "share": 0.10}
    ],
    suggestion="Priya has capacity for 2-3 more tasks this week. Consider moving Friday morning shift to her."
)

STUBS = {
    "handover": STUB_HANDOVER,
    "ask": STUB_ASK,
    "read-photo": STUB_READ_PHOTO,
    "voice-task": STUB_VOICE_TASK,
    "gaps": STUB_GAPS,
    "digest": STUB_DIGEST,
    "patterns": STUB_PATTERNS,
    "workload": STUB_WORKLOAD,
}


def _stub_response(feature: str, provider: str = "stub") -> dict:
    """Return a stub response with provider field."""
    model = STUBS[feature]
    return model.model_dump() | {"provider": provider}


# ---- Endpoints ----
@router.post("/handover")
async def ai_handover(body: HandoverRequest, session: Session = Depends(get_session)):
    """Generate handover summary for a shift using AI."""
    return write_handover(session, body.shift_id)


@router.post("/ask")
async def ai_ask(body: AskRequest):
    """Ask the care log a question."""
    return _stub_response("ask")


@router.post("/read-photo")
async def ai_read_photo(
    file: UploadFile = File(...),
    kind: str = Form("prescription")
):
    """Read a prescription photo or medical slip and return task drafts."""
    content = await file.read()
    if not content:
        raise HTTPException(400, "Empty file")
    # TODO: validate image type
    return read_photo_bytes(content, kind)


@router.post("/voice-task")
async def ai_voice_task(body: VoiceTaskRequest):
    """Convert a voice note (transcribed text) into a task draft using AI."""
    return voice_to_task(body.text, body.by)


@router.get("/gaps")
async def ai_gaps(days: int = 7):
    """Find gaps in care coverage and clashing appointments."""
    return _stub_response("gaps")


@router.get("/digest")
async def ai_digest(date: Optional[str] = None):
    """Nightly digest for a given date (default today)."""
    return _stub_response("digest")


@router.get("/patterns")
async def ai_patterns():
    """Spot patterns in care log (skipped tasks, trends)."""
    return _stub_response("patterns")


@router.get("/workload")
async def ai_workload(days: int = 7):
    """Workload distribution and fair suggestion."""
    return _stub_response("workload")


# ---- Helper function for Rishi ----
def write_handover_stub(session: Session, shift_id: int) -> dict:
    """
    Stub for write_handover - returns a HandoverSummary dict.
    Never raises; falls back to a plain list.
    """
    # In the future, this will call the real AI. For now, return stub.
    return _stub_response("handover", provider="cache")
