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


def warm_cache(session: "Session") -> dict:
    """Before the demo (network up): ask the AI once for today's handovers + the demo questions and voice notes.

    Each good AI answer is saved as "last good answer". It is used only if every AI provider fails later
    AND the facts are still exactly the same (same log lines / same handover lists / same voice text);
    otherwise the plain-Python fallback answers, which is always correct. Never raises.

    Returns a report: {"ok", "saved", "not_saved", "items": [{"what", "provider"}]}
    ok = True only if every item got a real AI answer (provider deepseek/gemini/nvidia).
    """
    from datetime import date, datetime, timedelta
    from sqlmodel import select
    from ..models import Shift

    items = []

    def run(what, fn):
        try:
            provider = (fn() or {}).get("provider", "fallback")
        except Exception as e:  # warm-up never crashes
            provider = f"error: {e}"
        items.append({"what": what, "provider": provider})

    today = date.today()
    day_start = datetime.combine(today, datetime.min.time()).isoformat()
    day_end = datetime.combine(today + timedelta(days=1), datetime.min.time()).isoformat()
    try:
        shifts = session.exec(select(Shift).where(Shift.start >= day_start, Shift.start < day_end)).all()
    except Exception:
        shifts = []
    for shift in shifts:
        run(f"handover: {shift.label or 'shift'} {shift.start[11:16]}-{shift.end[11:16]}",
            lambda sid=shift.id: write_handover(session, sid))

    for q in [
        "Did Ma take her BP tablet today?",
        "Did Ma take all her tablets?",
        "Was the walk done?",
        "What was Ma's sugar reading?",
        "Did Ma have breakfast?",
        "Has Ma taken her evening medicine?",
    ]:
        run(f"ask: {q}", lambda q=q: ask(session, q, "rohan"))

    for v in [
        "Give Ma her evening BP tablet at 8 PM",
        "Remind me about Ma's dinner at 7 PM",
        "Priya please give Ma her medicine",
        "Tell Rohan Ma needs her tablet",
    ]:
        run(f"voice: {v}", lambda v=v: voice_to_task(v, "priya", session))

    real = ("deepseek", "gemini", "nvidia")
    saved = sum(1 for i in items if i["provider"] in real)
    return {"ok": bool(items) and saved == len(items), "saved": saved, "not_saved": len(items) - saved,
            "items": items}
