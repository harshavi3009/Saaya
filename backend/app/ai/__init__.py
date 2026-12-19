"""AI module - A1 client, A2 util + cache, A4 handover, A5 photo, A6 voice, A7 ask, A9-A12 insights."""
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
]
