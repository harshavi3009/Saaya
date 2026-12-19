"""AI module - A1: client, A2: util with cache."""
from .client import chat, vision
from .util import (
    cache_get, cache_set, cache_get_or_none,
    parse_json_or_retry,
    TaskDraft, HandoverSummary, AskResponse, ReadPhotoResponse,
    VoiceTaskResponse, GapsResponse, DigestResponse,
    PatternsResponse, WorkloadResponse,
    validate_response,
)

__all__ = [
    "chat", "vision",
    "cache_get", "cache_set", "cache_get_or_none",
    "parse_json_or_retry",
    "TaskDraft", "HandoverSummary", "AskResponse", "ReadPhotoResponse",
    "VoiceTaskResponse", "GapsResponse", "DigestResponse",
    "PatternsResponse", "WorkloadResponse",
    "validate_response",
]
