"""JSON parsing, validation, retry, and tiny in-memory cache for AI answers."""
import copy
import json
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, TypeVar, Callable
from pydantic import BaseModel, ValidationError

# ---- tiny in-memory cache: last good answer per feature ----
# key: feature name (e.g., "handover", "ask", "read-photo", "voice-task", "gaps", "digest", "patterns", "workload")
# value: {"text": str, "provider": "cache"}
_cache: Dict[str, Dict[str, str]] = {}


def _k(key: str) -> str:
    """Cache keys are per care group (ids like shift 3 exist in every group)."""
    try:
        from ..db import current_group
        return f"{current_group.get()}|{key}"
    except Exception:
        return key


def cache_get(feature: str) -> Optional[Dict[str, str]]:
    """Get cached answer for a feature."""
    return _cache.get(_k(feature))


def cache_set(feature: str, text: str, provider: str) -> None:
    """Store a successful answer in the cache."""
    _cache[_k(feature)] = {"text": text, "provider": provider}


def cache_get_or_none(feature: str) -> Optional[str]:
    """Get just the cached text, or None."""
    entry = _cache.get(_k(feature))
    return entry["text"] if entry else None


# ---- JSON parsing with one retry ----
T = TypeVar("T", bound=BaseModel)


def parse_json_or_retry(
    raw_text: str,
    model_cls: type[T],
    feature: str,
    call_llm: Callable[[], tuple[str, str]],
) -> tuple[T, str]:
    """
    Parse JSON from raw_text into model_cls.
    If parsing/validation fails, retry once by calling call_llm() again.
    Returns (parsed_model, provider_name).
    Raises if both attempts fail.
    """
    # Try first parse
    try:
        return model_cls(**extract_json(raw_text)), "parsed"
    except (ValueError, ValidationError, TypeError):
        pass

    # Retry once
    try:
        retry_text, provider = call_llm()
        return model_cls(**extract_json(retry_text)), provider
    except (ValueError, ValidationError, TypeError) as e:
        # Both attempts failed - will be handled by caller (fallback to cache or plain text)
        raise ValueError(f"JSON parse/validation failed after retry for {feature}: {e}")


# ---- Pydantic models for AI endpoint responses (matching CONTRACT.md) ----
class TaskDraft(BaseModel):
    title: str
    kind: str  # medicine|meal|walk|check|appointment|chore|bill|other
    due_at: str
    repeat: str = "none"
    assignee_id: Optional[str] = None
    notes: Optional[str] = None
    confidence: str  # high|low
    why: str


class HandoverSummary(BaseModel):
    text: str
    done: list[str]
    missed: list[str]
    pending: list[str]
    upcoming: list[str]


class AskResponse(BaseModel):
    answer: str
    source_event_ids: list[int]
    confidence: str


class ReadPhotoResponse(BaseModel):
    drafts: list[TaskDraft]
    raw_text: str


class VoiceTaskResponse(BaseModel):
    draft: TaskDraft


class GapItem(BaseModel):
    start: str
    end: str
    message: str
    suggested_person_id: Optional[str] = None


class ClashItem(BaseModel):
    task_ids: list[int]
    message: str


class GapsResponse(BaseModel):
    gaps: list[GapItem]
    clashes: list[ClashItem]


class DigestResponse(BaseModel):
    text: str
    stats: dict  # {"done": int, "missed": int, "pending": int}


class PatternItem(BaseModel):
    message: str
    severity: str  # info|watch


class PatternsResponse(BaseModel):
    items: list[PatternItem]


class WorkloadResponse(BaseModel):
    people: list[dict]  # [{"id", "name", "done", "share"}]
    suggestion: str


# Map feature names to response models
RESPONSE_MODELS = {
    "handover": HandoverSummary,
    "ask": AskResponse,
    "read-photo": ReadPhotoResponse,
    "voice-task": VoiceTaskResponse,
    "gaps": GapsResponse,
    "digest": DigestResponse,
    "patterns": PatternsResponse,
    "workload": WorkloadResponse,
}


def get_response_model(feature: str) -> type[BaseModel]:
    """Get the Pydantic model for a feature's response."""
    return RESPONSE_MODELS.get(feature, BaseModel)


def validate_response(feature: str, data: dict) -> BaseModel:
    """Validate response data against the feature's model."""
    model_cls = get_response_model(feature)
    return model_cls(**data)


# =============================================================================
# Shared helpers used by every feature (added in review)
# =============================================================================

# Put in every system prompt (backend/app/ai/AGENTS.md)
RULES = (
    "Use ONLY the facts given. If something is not in the facts, say you don't know. "
    "Never invent medicines, doses or diagnoses. Short, simple English. First names only."
)


def extract_json(text: str) -> dict:
    """Find the JSON object in a model reply: plain JSON, ```json fences, or JSON with words around it.
    Raises ValueError if there is none."""
    if not text:
        raise ValueError("empty reply")
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if fence:
        text = fence.group(1)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object in reply")
    data = json.loads(text[start:end + 1])
    if not isinstance(data, dict):
        raise ValueError("JSON is not an object")
    return data


def ask_json(messages: List[Dict], check: Optional[Callable[[dict], Any]] = None) -> tuple:
    """Ask the text model for JSON. If the reply isn't valid JSON (or check() raises), retry once.
    Returns (data, provider). Raises if both tries fail (callers fall back to cache / plain Python)."""
    from .client import chat  # local import keeps util importable on its own
    last_err: Exception = ValueError("no reply")
    for attempt in range(2):
        msgs = messages if attempt == 0 else messages + [
            {"role": "user", "content": "Your last reply was not valid. Reply with ONLY the JSON object."}]
        text, provider = chat(msgs, json_mode=True)
        try:
            data = extract_json(text)
            if check:
                check(data)
            return data, provider
        except Exception as e:
            last_err = e
    raise ValueError(f"invalid JSON after retry: {last_err}")


# ---- cache: last good answer per feature (same shape as the real answer) ----
_good: Dict[str, dict] = {}


def remember(key: str, result: dict) -> None:
    """Save a good AI answer. Only call this for answers that came from a real provider."""
    _good[_k(key)] = copy.deepcopy(result)


def recall(key: str) -> Optional[dict]:
    """The last good answer for this key, marked provider='cache', or None."""
    hit = _good.get(_k(key))
    if hit is None:
        return None
    return copy.deepcopy(hit) | {"provider": "cache"}


# ---- task drafts: make whatever the model returns fit the contract ----
KINDS = ["medicine", "meal", "walk", "check", "appointment", "chore", "bill", "other"]
REPEATS = ["none", "daily", "weekly"]
_KIND_WORDS = {
    "medicine": ["medicine", "medication", "tablet", "tab", "pill", "capsule", "dose", "syrup", "drug", "insulin"],
    "meal": ["meal", "food", "breakfast", "lunch", "dinner", "eat", "snack"],
    "walk": ["walk", "exercise", "stroll"],
    "check": ["check", "bp", "blood pressure", "sugar", "glucose", "test", "reading"],
    "appointment": ["appointment", "doctor", "clinic", "hospital", "visit", "follow-up", "review"],
    "bill": ["bill", "pay", "payment", "recharge", "rent"],
}


def guess_kind(text: str) -> str:
    t = (text or "").lower()
    for kind, words in _KIND_WORDS.items():
        if any(re.search(rf"\b{re.escape(w)}\b", t) for w in words):
            return kind
    return "other"


def fix_datetime(value: Any, default: str) -> str:
    """Return 'YYYY-MM-DDTHH:MM:SS' or the default."""
    if not isinstance(value, str) or not value.strip():
        return default
    v = value.strip().replace(" ", "T").rstrip("Z")
    try:
        if len(v) == 10:                      # date only
            v += "T08:00:00"
        return datetime.fromisoformat(v).replace(microsecond=0, tzinfo=None).isoformat()
    except ValueError:
        return default


def person_id(value: Any, people: Dict[str, str], default: Optional[str]) -> Optional[str]:
    """Map 'Priya', 'priya', 'Rohan (son)' -> a real person id. people = {id: name}."""
    if not isinstance(value, str) or not value.strip():
        return default
    v = value.strip().lower()
    if v in people:
        return v
    for pid, name in people.items():
        first = (name or "").split()[0].lower() if name else ""
        if first and (v == first or v.startswith(first + " ") or v.startswith(pid + " ")):
            return pid
    return default


def clean_draft(d: Any, default_due: str, default_assignee: Optional[str],
                people: Dict[str, str], source_text: str = "") -> dict:
    """Turn one model draft into a valid TaskDraft dict (never raises on bad fields)."""
    d = d if isinstance(d, dict) else {}
    title = str(d.get("title") or source_text or "New task").strip()[:80]
    kind = str(d.get("kind") or "").lower().strip()
    if kind not in KINDS:
        kind = guess_kind(f"{kind} {title}")
    repeat = str(d.get("repeat") or "none").lower().strip()
    if repeat not in REPEATS:
        repeat = "daily" if "day" in repeat else "weekly" if "week" in repeat else "none"
    confidence = "high" if str(d.get("confidence", "")).lower() == "high" else "low"
    draft = TaskDraft(
        title=title,
        kind=kind,
        due_at=fix_datetime(d.get("due_at"), default_due),
        repeat=repeat,
        assignee_id=person_id(d.get("assignee_id"), people, default_assignee),
        notes=(str(d["notes"]).strip() or None) if d.get("notes") else None,
        confidence=confidence,
        why=str(d.get("why") or "").strip() or "No reason given",
    )
    return draft.model_dump() | {"source": "ai"}


def people_names(session) -> Dict[str, str]:
    """{person_id: name} from the DB. Never raises."""
    try:
        from sqlmodel import select
        from ..models import Person
        return {p.id: p.name for p in session.exec(select(Person)).all()}
    except Exception:
        return {}


def first_name(people: Dict[str, str], pid: Optional[str]) -> str:
    if not pid:
        return "someone"
    name = people.get(pid) or pid
    return name.split()[0] if name else pid
