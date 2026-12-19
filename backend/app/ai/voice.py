"""A6: Voice note → TaskDraft.

Converts transcribed voice text into a TaskDraft using LLM.
Python handles defaults (assignee = on-duty person), model writes the draft.
"""
from typing import Dict, Any, Optional
import json
from datetime import datetime

from .client import chat
from .util import (
    cache_get, cache_set,
    TaskDraft, VoiceTaskResponse, validate_response,
)
from ..db import get_session
from ..models import Shift
from ..services.roster import on_duty_id
from sqlmodel import select


SYSTEM_PROMPT = (
    "You are Saaya, an AI assistant for family elder care. "
    "Convert a voice note into a single task draft. "
    "Return ONLY valid JSON matching the exact schema. "
    "Use ONLY facts from the voice note. Never invent details. "
    "If uncertain, set confidence to 'low' and explain in 'why'."
)

USER_PROMPT = (
    "Voice note: \"{text}\"\n"
    "Speaker: {by}\n"
    "Current date/time: {now}\n"
    "On-duty person: {on_duty}\n\n"
    "Extract task details:\n"
    "- title: brief task name (e.g., 'Give Ma evening BP tablet')\n"
    "- kind: medicine|meal|walk|check|appointment|chore|bill|other\n"
    "- due_at: ISO datetime (use current date if not specified, default 08:00 for time)\n"
    "- repeat: 'none' | 'daily' | 'weekly' (default 'none')\n"
    "- assignee_id: person responsible (default: on-duty person)\n"
    "- notes: extra details from voice note\n"
    "- confidence: 'high' | 'low'\n"
    "- why: what in the voice note supports this\n\n"
    "Return JSON with single field: draft (object with above fields)."
)


def _extract_json(text: str) -> Dict[str, Any]:
    """Extract JSON from text, handling markdown code blocks."""
    if "```json" in text:
        start = text.find("```json") + 7
        end = text.find("```", start)
        if end > start:
            return json.loads(text[start:end].strip())
    elif "```" in text:
        start = text.find("```") + 3
        end = text.find("```", start)
        if end > start:
            return json.loads(text[start:end].strip())
    return json.loads(text)


def _get_on_duty() -> str:
    """Get current on-duty person ID from DB."""
    try:
        session = next(get_session())
        return on_duty_id(session) or "priya"
    except Exception:
        return "priya"


def voice_to_task(text: str, by: str) -> Dict[str, Any]:
    """
    Convert voice note text to a TaskDraft.
    Returns dict with: draft (TaskDraft), provider (str)
    """
    cache_key = f"voice:{by}:{hash(text)}"
    cached = cache_get(cache_key)
    if cached:
        data = cached["data"]
        data["provider"] = "cache"
        return data

    on_duty = _get_on_duty()
    now = datetime.now().replace(microsecond=0).isoformat()
    
    prompt = USER_PROMPT.format(
        text=text,
        by=by,
        now=now,
        on_duty=on_duty,
    )
    
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
    ]

    try:
        response_text, provider = chat(messages, json_mode=False)
        data = _extract_json(response_text)
        draft_data = data.get("draft", {})
        
        # Apply defaults
        if "assignee_id" not in draft_data or not draft_data["assignee_id"]:
            draft_data["assignee_id"] = on_duty
        if "repeat" not in draft_data:
            draft_data["repeat"] = "none"
        if "due_at" not in draft_data:
            draft_data["due_at"] = now
        
        # Validate draft
        draft = TaskDraft(**draft_data)
        
        result = {
            "draft": draft.model_dump(),
            "provider": provider,
        }
        
        validated = validate_response("voice-task", result)
        validated_dict = validated.model_dump()
        cache_set(cache_key, validated_dict, provider)
        return validated_dict | {"provider": provider}
        
    except Exception as e:
        # Fallback: create basic draft from text
        fallback = _fallback_draft(text, by, on_duty)
        result = {"draft": fallback, "provider": "fallback"}
        cache_set(cache_key, result, "fallback")
        return result


def _fallback_draft(text: str, by: str, on_duty: str) -> Dict[str, Any]:
    """Create basic draft from voice text without LLM."""
    # Simple keyword-based kind detection
    text_lower = text.lower()
    if any(w in text_lower for w in ["medicine", "tablet", "pill", "med", "dose"]):
        kind = "medicine"
    elif any(w in text_lower for w in ["food", "meal", "breakfast", "lunch", "dinner", "eat"]):
        kind = "meal"
    elif any(w in text_lower for w in ["walk", "walking"]):
        kind = "walk"
    elif any(w in text_lower for w in ["check", "bp", "blood pressure", "sugar", "glucose"]):
        kind = "check"
    elif any(w in text_lower for w in ["appointment", "doctor", "clinic", "hospital"]):
        kind = "appointment"
    else:
        kind = "chore"
    
    now = datetime.now().replace(microsecond=0).isoformat()
    
    draft = TaskDraft(
        title=text[:80],
        kind=kind,
        due_at=now,
        repeat="none",
        assignee_id=on_duty,
        notes=f"From voice note by {by}: {text}",
        confidence="low",
        why="Fallback: created from keywords in voice note",
    )
    return draft.model_dump()
