"""AI endpoints (Aditya). All 8 contract endpoints.
Every response includes "provider": deepseek|gemini|nvidia|cache (or "fallback" = plain Python text, no AI).

The endpoints are plain `def` (not `async def`) on purpose: AI calls can take seconds, and FastAPI runs `def`
endpoints in a worker thread, so the rest of the server (escalation loop, /ws, band polling) keeps running.
"""
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..ai.ask import ask as ask_log
from ..ai import insights
from ..ai import read_photo_bytes, voice_to_task, write_handover, warm_cache
from ..db import get_session

router = APIRouter(prefix="/api/ai", tags=["ai"])

MAX_PHOTO_BYTES = 8 * 1024 * 1024


class HandoverRequest(BaseModel):
    shift_id: int


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=500)   # short questions only (also limits prompt injection)
    asked_by: str


class VoiceTaskRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    by: str


@router.post("/handover")
def ai_handover(body: HandoverRequest, session: Session = Depends(get_session)):
    """HandoverSummary for a shift."""
    return write_handover(session, body.shift_id)


@router.post("/ask")
def ai_ask(body: AskRequest, session: Session = Depends(get_session)):
    """Ask the care log: answer + the event ids it is based on."""
    return ask_log(session, body.question, body.asked_by)


@router.post("/read-photo")
async def ai_read_photo(file: UploadFile = File(...), kind: str = Form("prescription")):
    """Prescription / slip photo -> TaskDrafts (never saved until a person confirms)."""
    content = await file.read()
    if not content:
        raise HTTPException(400, "Empty file")
    if len(content) > MAX_PHOTO_BYTES:
        raise HTTPException(413, "Photo too large (max 8 MB)")
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(400, "Please upload an image")
    return await run_in_threadpool(read_photo_bytes, content, kind, file.content_type)


@router.post("/voice-task")
def ai_voice_task(body: VoiceTaskRequest, session: Session = Depends(get_session)):
    """Voice note text -> one TaskDraft."""
    return voice_to_task(body.text, body.by, session)


@router.get("/gaps")
def ai_gaps(days: int = 7, session: Session = Depends(get_session)):
    """Empty hours in the roster (next N days) + clashing appointments."""
    return insights.gaps(session, days)


@router.get("/digest")
def ai_digest(date: Optional[str] = None, session: Session = Depends(get_session)):
    """End-of-day summary + stats (default today)."""
    return insights.digest(session, date)


@router.get("/patterns")
def ai_patterns(session: Session = Depends(get_session)):
    """Patterns in the last 1-2 weeks (missed/late tasks, BP and sugar trends)."""
    return insights.patterns(session)


@router.get("/workload")
def ai_workload(days: int = 7, session: Session = Depends(get_session)):
    """Who did how much, and one fair suggestion."""
    return insights.workload(session, days)


@router.post("/warm")
def ai_warm(session: Session = Depends(get_session)):
    """Run once before the demo, with the network up. Saves a "last good" AI answer for today's handovers and
    the demo questions / voice notes (used only if the AI is down later and the facts haven't changed).
    Returns which items got a real AI answer: "ok": false means some didn't (check keys / internet)."""
    return warm_cache(session)
