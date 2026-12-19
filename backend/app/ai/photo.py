"""A5: Photo reader - reads prescriptions/slips and returns TaskDrafts.

Python validates image, sends to vision model, parses JSON response.
Fallback: Python returns empty drafts + raw_text from OCR if available.
"""
from typing import List, Dict, Any
import json

from .client import vision
from .util import (
    cache_get, cache_set,
    TaskDraft, ReadPhotoResponse, validate_response,
)


SYSTEM_PROMPT = (
    "You are Saaya, an AI assistant for family elder care. "
    "Analyze the prescription/medical slip photo and extract medicines and appointments. "
    "Return ONLY valid JSON matching the exact schema. "
    "Use ONLY facts visible in the image. Never invent medicines, doses, or diagnoses. "
    "If uncertain, set confidence to 'low' and explain in 'why'."
)

USER_PROMPT_PRESCRIPTION = (
    "This is a prescription photo. Extract each medicine as a separate task draft.\n"
    "For each medicine, provide:\n"
    "- title: medicine name + dose (e.g., 'Amlodipine 5mg')\n"
    "- kind: 'medicine'\n"
    "- due_at: ISO datetime for first dose (use morning 08:00 if time not specified)\n"
    "- repeat: 'daily' | 'weekly' | 'none' (default 'daily' for medicines)\n"
    "- assignee_id: 'ma' (elder)\n"
    "- notes: instructions (e.g., 'after breakfast', 'with water')\n"
    "- confidence: 'high' | 'low'\n"
    "- why: what you saw that supports this (e.g., 'Clearly printed: Amlodipine 5mg 1 tab daily')\n\n"
    "Also check for follow-up appointments and include as kind='appointment'.\n\n"
    "Return JSON with fields: drafts (array), raw_text (string)."
)

USER_PROMPT_SLIP = (
    "This is a medical slip/lab report photo. Extract any follow-up appointments or medicine changes.\n"
    "Return JSON with fields: drafts (array), raw_text (string)."
)


def _extract_json(text: str) -> Dict[str, Any]:
    """Extract JSON from text, handling markdown code blocks."""
    # Try to find JSON in markdown code blocks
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
    # Try direct JSON
    return json.loads(text)


def read_photo(image_bytes: bytes, kind: str = "prescription") -> Dict[str, Any]:
    """
    Read prescription/slip photo and return TaskDrafts.
    Returns dict with: drafts (list), raw_text (str), provider (str)
    """
    cache_key = f"photo:{kind}:{hash(image_bytes)}"
    cached = cache_get(cache_key)
    if cached:
        cached["provider"] = "cache"
        return cached

    prompt = USER_PROMPT_PRESCRIPTION if kind == "prescription" else USER_PROMPT_SLIP
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
    ]

    try:
        text, provider = vision(image_bytes, prompt)
        # Parse JSON from response
        data = _extract_json(text)
        
        # Validate drafts
        drafts = []
        for d in data.get("drafts", []):
            try:
                draft = TaskDraft(**d)
                drafts.append(draft)
            except Exception:
                continue  # Skip invalid drafts
        
        result = {
            "drafts": [d.model_dump() for d in drafts],
            "raw_text": data.get("raw_text", text[:500]),
            "provider": provider,
        }
        
        # Validate full response
        validated = validate_response("read-photo", result)
        cache_set(cache_key, validated.model_dump_json(), provider)
        return validated.model_dump() | {"provider": provider}
        
    except Exception as e:
        # Fallback: return empty drafts with raw error
        fallback = {
            "drafts": [],
            "raw_text": f"Photo reading failed: {str(e)}",
            "provider": "fallback",
        }
        cache_set(cache_key, json.dumps(fallback), "fallback")
        return fallback


def read_photo_bytes(file_content: bytes, kind: str = "prescription") -> Dict[str, Any]:
    """Convenience wrapper for FastAPI endpoint."""
    return read_photo(file_content, kind)
