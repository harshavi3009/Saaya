"""AI module - A1: client, A2: util with cache, A3: endpoints."""
from .client import chat, vision
from .util import (
    cache_get, cache_set, cache_get_or_none,
    parse_json_or_retry,
    TaskDraft, HandoverSummary, AskResponse, ReadPhotoResponse,
    VoiceTaskResponse, GapsResponse, DigestResponse,
    PatternsResponse, WorkloadResponse,
    GapItem, ClashItem, PatternItem,
    validate_response, get_response_model,
)
from sqlmodel import Session


def write_handover(session: Session, shift_id: int) -> dict:
    """
    Stub for write_handover - returns a HandoverSummary dict.
    Never raises; falls back to a plain list.
    """
    # In the future, this will call the real AI. For now, return stub.
    return {
        "text": "Rohan's morning shift went well. Ma took her BP tablet at 8:05 and had breakfast at 8:30. The 10 AM walk was skipped due to rain. Priya is on duty next at 2 PM.",
        "done": ["BP tablet (8:05)", "Breakfast (8:30)", "Sugar check (9:15)"],
        "missed": ["Morning walk (10:00)"],
        "pending": ["Lunch (13:00)", "Evening BP tablet (20:00)"],
        "upcoming": ["Dinner (19:30)", "Night meds (21:00)"],
        "provider": "cache"
    }


__all__ = [
    "chat", "vision",
    "cache_get", "cache_set", "cache_get_or_none",
    "parse_json_or_retry",
    "TaskDraft", "HandoverSummary", "AskResponse", "ReadPhotoResponse",
    "VoiceTaskResponse", "GapsResponse", "DigestResponse",
    "PatternsResponse", "WorkloadResponse",
    "GapItem", "ClashItem", "PatternItem",
    "validate_response", "get_response_model",
    "write_handover",
]
