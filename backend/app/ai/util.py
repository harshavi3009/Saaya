"""JSON parsing, validation, retry, and tiny in-memory cache for AI answers."""
import json
import os
from typing import Any, Dict, Optional, TypeVar, Callable
from pydantic import BaseModel, ValidationError

# ---- tiny in-memory cache: last good answer per feature ----
# key: feature name (e.g., "handover", "ask", "read-photo", "voice-task", "gaps", "digest", "patterns", "workload")
# value: {"data": dict, "provider": str}  # data is the full parsed response dict
_cache: Dict[str, Dict[str, Any]] = {}


def cache_get(feature: str) -> Optional[Dict[str, Any]]:
    """Get cached answer for a feature."""
    return _cache.get(feature)


def cache_set(feature: str, data: Dict[str, Any], provider: str) -> None:
    """Store a successful answer in the cache."""
    _cache[feature] = {"data": data, "provider": provider}


def cache_get_or_none(feature: str) -> Optional[Dict[str, Any]]:
    """Get just the cached data dict, or None."""
    entry = _cache.get(feature)
    return entry["data"] if entry else None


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
        data = json.loads(raw_text)
        return model_cls(**data), "parsed"
    except (json.JSONDecodeError, ValidationError) as e:
        pass

    # Retry once
    try:
        retry_text, provider = call_llm()
        data = json.loads(retry_text)
        return model_cls(**data), provider
    except (json.JSONDecodeError, ValidationError) as e:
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
