"""AI module - A1 client, A2 util + cache, A4 handover, A5 photo, A6 voice, A7 ask, A9-A12 insights, A13 demo cache."""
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
from .handover import write_handover
from .photo import read_photo, read_photo_bytes
from .voice import voice_to_task
from .ask import ask
from . import insights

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
    "read_photo", "read_photo_bytes",
    "voice_to_task",
    "ask", "insights",
    "warm_cache",
]


def warm_cache(session: "Session") -> None:
    """Pre-populate AI cache for today's demo steps so answers work with Wi-Fi off.

    Calls each AI function once while the network is up, storing the result in
    the in-memory cache. During the demo (Wi-Fi off), every function reads from
    cache instead of calling a provider. Never raises.
    """
    from datetime import datetime, date, timedelta
    from sqlmodel import select
    from ..models import Shift

    today = date.today()
    today_start = datetime.combine(today, datetime.min.time()).isoformat()
    today_end = datetime.combine(today + timedelta(days=1), datetime.min.time()).isoformat()

    # --- Warm handover cache for today's shifts only ---
    try:
        shifts = session.exec(select(Shift).where(
            Shift.start >= today_start, Shift.start < today_end
        )).all()
        for shift in shifts:
            try:
                write_handover(session, shift.id)
            except Exception:
                pass  # warm cache never crashes
    except Exception:
        pass

    # --- Warm ask cache for demo questions ---
    demo_questions = [
        "Did Ma take her BP tablet today?",
        "Did Ma take all her tablets?",
        "Was the morning walk done?",
        "What was Ma's sugar reading?",
        "Did Ma have breakfast?",
        "Has Ma taken her evening medicine?",
    ]
    for q in demo_questions:
        try:
            ask(session, q, "rohan")
        except Exception:
            pass

    # --- Warm voice cache for demo voice commands ---
    demo_voice = [
        "Give Ma her evening BP tablet at 8 PM",
        "Remind me about Ma's dinner at 7 PM",
        "Priya please give Ma her medicine",
        "Tell Rohan Ma needs her tablet",
    ]
    for v in demo_voice:
        try:
            voice_to_task(v, "priya", session)
        except Exception:
            pass
