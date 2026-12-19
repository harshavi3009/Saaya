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
from ..routers.ai import write_handover_stub as write_handover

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
