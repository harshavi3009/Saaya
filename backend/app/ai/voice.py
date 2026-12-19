"""A6: Voice note -> one TaskDraft.

Python supplies the facts (now, people, on-duty person); the model fills the draft; Python cleans it.
Default assignee = on-duty person. Order: AI -> plain keyword/time parsing. Never raises.
(No cache here: a cached draft for a different sentence would be wrong.)
"""
import re
from datetime import datetime, timedelta
from typing import Any, Dict, Optional

from .util import RULES, ask_json, clean_draft, guess_kind, people_names, person_id, recall, remember


def _on_duty(session) -> Optional[str]:
    try:
        from ..services.roster import on_duty_id
        return on_duty_id(session)
    except Exception:
        return None


def voice_to_task(text: str, by: str, session=None) -> Dict[str, Any]:
    """{"draft": TaskDraft, "provider": str}. Never raises.

    AI-first order per AGENTS.md: try the model, use recall() only as a
    last-good cache when all providers fail, then plain-Python fallback.
    """
    text = (text or "").strip()
    people = people_names(session) if session is not None else {}
    on_duty = _on_duty(session) if session is not None else None
    default_assignee = on_duty or by or None
    now = datetime.now().replace(microsecond=0)
    default_due = _parse_when(text, now)

    # Cache key: exact voice text + speaker. Stored only after a successful AI call.
    key = f"voice:{by}:{text}"

    try:
        names = ", ".join(f"{pid} = {name}" for pid, name in people.items()) or "unknown"
        data, provider = ask_json([
            {"role": "system", "content": "You are Saaya. Turn a family member's voice note into ONE task "
                                          "for the care plan of their elder, Ma. " + RULES},
            {"role": "user", "content": (
                f"Voice note from {by}: \"{text}\"\n"
                f"Now: {now.isoformat()} ({now:%A})\n"
                f"People (id = name): {names}\n"
                f"On duty now: {on_duty or 'nobody'}\n\n"
                "Reply with ONLY JSON: {\"draft\": {\"title\", \"kind\", \"due_at\", \"repeat\", \"assignee_id\", "
                "\"notes\", \"confidence\", \"why\"}}\n"
                "title: short, e.g. \"Give Ma her BP tablet\". kind: medicine|meal|walk|check|appointment|chore|bill|other. "
                "due_at: ISO time; if no time is said use the next sensible time. repeat: none|daily|weekly. "
                "assignee_id: a person id from the list. Things Ma does herself (take a tablet, eye drops, eat, "
                "walk, drink water) go to \"ma\", so her phone and band remind her. Things for the family (buy, pay, "
                "book, take her to the doctor) go to the person named, else the on-duty person. "
                "notes: useful extra details from the note (dose, place, how); \"\" if there are none. "
                "confidence: high if the note is clear, else low. why: the words that support it.")},
        ], check=lambda d: d["draft"]["title"])
        draft = clean_draft(data.get("draft"), default_due, default_assignee, people, text)
        result = {"draft": draft, "provider": provider}
        remember(key, result)   # save last good AI answer for offline reuse
        return result
    except Exception as e:
        print(f"[ai] voice-task falls back: {e}")
        # AI unavailable: reuse last good AI answer for this exact key (offline safety net)
        cached = recall(key)
        if cached:
            return cached
        return {"draft": _fallback_draft(text, by, default_assignee, default_due, people), "provider": "fallback"}


def _parse_when(text: str, now: datetime) -> str:
    """'8 pm', '8:30 am', '20:00', 'tomorrow', 'tonight', 'morning' -> ISO. Default: next full hour."""
    t = text.lower()
    day = now.date() + timedelta(days=1) if "tomorrow" in t else now.date()
    hour = minute = None
    m = re.search(r"\b(\d{1,2})(?::|\.)?(\d{2})?\s*(am|pm|a\.m\.|p\.m\.)", t)
    if m:
        hour, minute = int(m.group(1)) % 12, int(m.group(2) or 0)
        if m.group(3).startswith("p"):
            hour += 12
    else:
        m = re.search(r"\b([01]?\d|2[0-3]):([0-5]\d)\b", t)
        if m:
            hour, minute = int(m.group(1)), int(m.group(2))
        elif "morning" in t:
            hour, minute = 8, 0
        elif "afternoon" in t:
            hour, minute = 14, 0
        elif "evening" in t:
            hour, minute = 18, 0
        elif "night" in t:
            hour, minute = 21, 0
    if hour is None:
        nxt = (now + timedelta(hours=1)).replace(minute=0, second=0)
        return nxt.isoformat() if "tomorrow" not in t else f"{day.isoformat()}T08:00:00"
    when = datetime.combine(day, datetime.min.time()).replace(hour=hour, minute=minute)
    if when < now and "tomorrow" not in t and "today" not in t:
        when += timedelta(days=1)    # "8 am" said in the evening means tomorrow
    return when.isoformat()


def _fallback_draft(text: str, by: str, assignee: Optional[str], due: str, people: Dict[str, str]) -> dict:
    """Plain Python draft from keywords (used when every AI provider fails)."""
    named = None
    for word in re.findall(r"[A-Za-z]+", text):
        pid = person_id(word, people, None)
        if pid and pid != "ma":
            named = pid
            break
    t = text.lower()
    repeat = "daily" if re.search(r"\b(every ?day|daily)\b", t) else "weekly" if "every week" in t else "none"
    return clean_draft({
        "title": text[:80] or "New task",
        "kind": guess_kind(text),
        "due_at": due,
        "repeat": repeat,
        "assignee_id": named or assignee,
        "notes": f"From voice note by {by}: {text}",
        "confidence": "low",
        "why": "Made without AI from the words in the note; please check it.",
    }, due, assignee, people, text)
