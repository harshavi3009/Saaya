"""A5: Photo reader - reads prescriptions/slips and returns TaskDrafts.

Vision model reads the photo -> JSON -> Python cleans every draft so it fits the contract.
Drafts are never saved here: a person confirms them first (POST /api/tasks with source "ai").
Order: vision AI -> last good answer for this same photo (cache) -> empty drafts. Never raises.
"""
import hashlib
from datetime import date, timedelta
from typing import Any, Dict, Optional

from .client import vision
from .util import clean_draft, extract_json, recall, remember

PROMPT = (
    "You are Saaya, helping a family turn a {what} photo into reminders for their elder, Ma.\n"
    "Use ONLY what is visible in the photo. Never invent medicines, doses or diagnoses. "
    "If a word is hard to read, still include it but set confidence to \"low\" and say why.\n"
    "Today is {today}. Tomorrow is {tomorrow}.\n\n"
    "Make one draft per medicine AND per dose time. Dose codes like 1-0-1 mean morning-afternoon-night: "
    "use 08:00, 14:00 and 21:00. Before/after food goes in notes. Start medicines tomorrow unless the photo says otherwise.\n"
    "Follow-up visits become kind \"appointment\" with the date written on the photo (10:00 if no time).\n\n"
    "Reply with ONLY this JSON:\n"
    "{{\"raw_text\": \"all text you can read, line by line\",\n"
    " \"drafts\": [{{\"title\": \"Amlodipine 5mg\", \"kind\": \"medicine\", \"due_at\": \"{tomorrow}T08:00:00\", "
    "\"repeat\": \"daily\", \"assignee_id\": \"ma\", \"notes\": \"after breakfast\", "
    "\"confidence\": \"high\", \"why\": \"printed: Amlodipine 5mg 1-0-0\"}}]}}\n"
    "kind is one of medicine, meal, walk, check, appointment, chore, bill, other. repeat is none, daily or weekly."
)


def read_photo(image_bytes: bytes, kind: str = "prescription", mime: Optional[str] = None) -> Dict[str, Any]:
    """{"drafts": [TaskDraft], "raw_text": str, "provider": str}. Never raises."""
    key = f"photo:{kind}:{hashlib.sha1(image_bytes).hexdigest()}"
    mime = mime if mime and mime.startswith("image/") else "image/jpeg"
    today = date.today()
    tomorrow = (today + timedelta(days=1)).isoformat()
    what = "prescription" if kind == "prescription" else "medical slip / lab report"
    prompt = PROMPT.format(what=what, today=today.isoformat(), tomorrow=tomorrow)
    default_due = f"{tomorrow}T08:00:00"

    last_err: Exception = ValueError("no reply")
    for attempt in range(2):   # retry once if the JSON is broken
        try:
            text, provider = vision(image_bytes, prompt, mime)
            data = extract_json(text)
            drafts = [clean_draft(d, default_due, "ma", {"ma": "Ma"})
                      for d in data.get("drafts") or [] if isinstance(d, dict)]
            result = {"drafts": drafts, "raw_text": str(data.get("raw_text") or "")[:2000],
                      "provider": provider}
            remember(key, result)
            return result
        except Exception as e:
            last_err = e
            if not isinstance(e, ValueError):   # provider error (not bad JSON): no point retrying
                break
    print(f"[ai] read-photo falls back: {last_err}")
    cached = recall(key)
    if cached:
        return cached
    return {"drafts": [], "raw_text": "Couldn't read the photo right now. Please add the medicines by hand.",
            "provider": "fallback"}


def read_photo_bytes(file_content: bytes, kind: str = "prescription", mime: Optional[str] = None) -> Dict[str, Any]:
    """Convenience wrapper for the FastAPI endpoint."""
    return read_photo(file_content, kind, mime)
