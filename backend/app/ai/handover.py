"""A4: Handover writer - generates AI summary for shift handovers.

Python collects facts from DB, model writes the 2-3 sentence narrative text.
"""
from typing import List, Dict, Any
from sqlmodel import Session, select

from ..models import Task, Event, Shift, to_dict
from .client import chat
from .util import (
    cache_get, cache_set, parse_json_or_retry,
    HandoverSummary, validate_response,
)


def _get_shift_tasks(session: Session, shift: Shift) -> List[Task]:
    """Get all tasks due during this shift."""
    return session.exec(
        select(Task).where(
            Task.due_at >= shift.start,
            Task.due_at <= shift.end
        ).order_by(Task.due_at)
    ).all()


def _get_recent_events(session: Session, shift: Shift) -> List[Event]:
    """Get events during this shift (for context)."""
    return session.exec(
        select(Event).where(
            Event.at >= shift.start,
            Event.at <= shift.end
        ).order_by(Event.id.desc()).limit(30)
    ).all()


def _classify_tasks(tasks: List[Task]) -> Dict[str, List[str]]:
    """Python decides the lists - model only writes text."""
    fmt = lambda t: f"{t.title} ({t.due_at[11:16]})"
    return {
        "done": [fmt(t) for t in tasks if t.status == "done"],
        "missed": [fmt(t) for t in tasks if t.status == "missed"],
        "pending": [fmt(t) for t in tasks if t.status in ("pending", "reminding")],
    }


def _build_prompt(shift: Shift, classified: Dict[str, List[str]], events: List[Event]) -> List[Dict[str, str]]:
    """Build the prompt for the LLM."""
    from_person = shift.person_id
    
    # Build event summary for context
    event_notes = []
    for e in events[:10]:
        if e.type in ("task.done", "task.missed", "sos", "note"):
            actor = e.actor_id or "system"
            event_notes.append(f"- {e.type}: {actor} at {e.at[11:16]}")
    
    events_text = "\n".join(event_notes) if event_notes else "No notable events."
    
    system = (
        "You are Saaya, an AI assistant for family elder care. "
        "Write a 2-3 sentence handover summary in simple English. "
        "Use ONLY the facts provided. Never invent medicines, doses, or diagnoses. "
        "Use first names only. Keep it brief and factual."
    )
    
    user = (
        f"Shift: {shift.label or 'Shift'} ({shift.start[11:16]}-{shift.end[11:16]}) by {from_person}\n\n"
        f"Done ({len(classified['done'])}): {', '.join(classified['done']) or 'none'}\n"
        f"Missed ({len(classified['missed'])}): {', '.join(classified['missed']) or 'none'}\n"
        f"Pending ({len(classified['pending'])}): {', '.join(classified['pending']) or 'none'}\n\n"
        f"Events:\n{events_text}\n\n"
        f"Write a 2-3 sentence summary for the next caregiver. "
        f"Focus on what happened, any issues, and what needs attention."
    )
    
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]


def write_handover(session: Session, shift_id: int) -> Dict[str, Any]:
    """
    Generate handover summary for a shift using AI with fallback chain.
    Returns HandoverSummary dict with provider field.
    """
    # Get shift
    shift = session.get(Shift, shift_id)
    if not shift:
        fb = _fallback_summary(session, shift_id, "Shift not found")
        return fb.model_dump() | {"provider": "fallback"}
    
    # Check cache first - include shift start time to avoid stale cache after demo reset
    cache_key = f"handover:{shift_id}:{shift.start}"
    cached = cache_get(cache_key)
    if cached:
        # cached is {"data": {...}, "provider": "..."}
        data = cached["data"]
        data["provider"] = "cache"
        return data
    
    # Python gathers facts
    tasks = _get_shift_tasks(session, shift)
    events = _get_recent_events(session, shift)
    classified = _classify_tasks(tasks)
    
    # Get upcoming tasks for next shift
    upcoming_tasks = session.exec(
        select(Task).where(
            Task.due_at > shift.end,
            Task.status == "pending"
        ).order_by(Task.due_at).limit(5)
    ).all()
    upcoming = [f"{t.title} ({t.due_at[11:16]})" for t in upcoming_tasks]
    
    # Build prompt
    messages = _build_prompt(shift, classified, events)
    
    # Call AI with JSON mode for structured response
    try:
        text, provider = chat(messages, json_mode=False)
        
        # Build full response
        result = {
            "text": text.strip(),
            "done": classified["done"],
            "missed": classified["missed"],
            "pending": classified["pending"],
            "upcoming": upcoming,
            "provider": provider,
        }
        
        # Validate and cache
        validated = validate_response("handover", result)
        validated_dict = validated.model_dump()
        cache_set(cache_key, validated_dict, provider)
        return validated_dict | {"provider": provider}
        
    except Exception as e:
        # Fallback to plain Python text
        fallback = _fallback_summary(session, shift_id, str(e))
        fallback_dict = fallback.model_dump()
        cache_set(cache_key, fallback_dict, "fallback")
        return fallback_dict | {"provider": "fallback"}


def _fallback_summary(session: Session, shift_id: int, error: str = "") -> HandoverSummary:
    """Plain Python fallback - never raises."""
    shift = session.get(Shift, shift_id)
    if not shift:
        return HandoverSummary(
            text=f"Shift {shift_id} not found.",
            done=[], missed=[], pending=[], upcoming=[]
        )
    
    tasks = _get_shift_tasks(session, shift)
    classified = _classify_tasks(tasks)
    
    upcoming_tasks = session.exec(
        select(Task).where(
            Task.due_at > shift.end,
            Task.status == "pending"
        ).order_by(Task.due_at).limit(5)
    ).all()
    upcoming = [f"{t.title} ({t.due_at[11:16]})" for t in upcoming_tasks]
    
    text = (
        f"{shift.label or 'Shift'} summary: "
        f"{len(classified['done'])} done, "
        f"{len(classified['missed'])} missed, "
        f"{len(classified['pending'])} still pending."
    )
    
    return HandoverSummary(
        text=text,
        done=classified["done"],
        missed=classified["missed"],
        pending=classified["pending"],
        upcoming=upcoming,
    )
