"""A4: Handover writer - generates AI summary for shift handovers.

Python collects facts from DB and decides the done/missed/pending/upcoming lists;
the model only writes the 2-3 sentence `text`.
Order: AI -> last good answer for this shift (cache) -> plain Python text. Never raises.
"""
from datetime import datetime, timedelta
from typing import Any, Dict, List

from sqlmodel import Session, select

from ..models import Event, Shift, Task
from .client import chat
from .util import RULES, first_name, people_names, recall, remember

UPCOMING_HOURS = 12   # "upcoming" = pending tasks in the 12 hours after the shift


def _fmt(t: Task) -> str:
    return f"{t.title} ({t.due_at[11:16]})"


def _facts(session: Session, shift: Shift) -> Dict[str, List[str]]:
    """Python decides the lists - the model never changes them."""
    tasks = session.exec(select(Task).where(Task.due_at >= shift.start, Task.due_at <= shift.end)
                         .order_by(Task.due_at)).all()
    try:
        until = (datetime.fromisoformat(shift.end) + timedelta(hours=UPCOMING_HOURS)).isoformat()
    except ValueError:
        until = "9999"
    upcoming = session.exec(select(Task).where(Task.due_at > shift.end, Task.due_at <= until,
                                               Task.status == "pending")
                            .order_by(Task.due_at).limit(5)).all()
    return {
        "done": [_fmt(t) for t in tasks if t.status == "done"],
        "missed": [_fmt(t) for t in tasks if t.status == "missed"],
        "pending": [_fmt(t) for t in tasks if t.status in ("pending", "reminding")],
        "upcoming": [_fmt(t) for t in upcoming],
    }


def _event_lines(session: Session, shift: Shift, people: Dict[str, str]) -> List[str]:
    events = session.exec(select(Event).where(Event.at >= shift.start, Event.at <= shift.end)
                          .order_by(Event.id.desc()).limit(30)).all()
    titles = {t.id: t.title for t in session.exec(select(Task).where(
        Task.id.in_([e.task_id for e in events if e.task_id]))).all()} if events else {}
    lines = []
    for e in events:
        when = e.at[11:16]
        who = first_name(people, e.actor_id or (e.data or {}).get("by"))
        title = titles.get(e.task_id, "a task")
        d = e.data or {}
        if e.type == "task.done":
            lines.append(f"{when} {title} done by {who}")
        elif e.type == "task.missed":
            lines.append(f"{when} {title} was missed")
        elif e.type == "sos":
            lines.append(f"{when} SOS pressed by {who}")
        elif e.type == "note":
            lines.append(f"{when} note from {who}: {d.get('text', '')}")
        elif e.type == "reading.bp":
            lines.append(f"{when} BP {d.get('sys')}/{d.get('dia')}")
        elif e.type == "reading.sugar":
            lines.append(f"{when} sugar {d.get('mg_dl')} mg/dL")
        elif e.type == "band.drop":
            lines.append(f"{when} band warned about a drop/stairs")
    return lines[:15]


def _plain_text(shift: Shift, facts: Dict[str, List[str]]) -> str:
    text = (f"{shift.label or 'Shift'} summary: {len(facts['done'])} done, "
            f"{len(facts['missed'])} missed, {len(facts['pending'])} still pending.")
    if facts["missed"]:
        text += f" Missed: {', '.join(facts['missed'])}."
    if facts["upcoming"]:
        text += f" Next up: {facts['upcoming'][0]}."
    return text


def write_handover(session: Session, shift_id: int) -> Dict[str, Any]:
    """HandoverSummary dict + "provider". Never raises."""
    try:
        shift = session.get(Shift, shift_id)
        if not shift:
            return {"text": f"Shift {shift_id} not found.", "done": [], "missed": [], "pending": [],
                    "upcoming": [], "provider": "fallback"}
        people = people_names(session)
        facts = _facts(session, shift)
    except Exception as e:
        print(f"[ai] handover facts failed: {e}")
        return {"text": "Handover summary is not available right now.", "done": [], "missed": [],
                "pending": [], "upcoming": [], "provider": "fallback"}

    key = f"handover:{shift_id}:{shift.start}"
    try:
        events = _event_lines(session, shift, people)
        user = (
            f"Shift: {shift.label or 'Shift'} {shift.start[11:16]}-{shift.end[11:16]}, "
            f"by {first_name(people, shift.person_id)}\n"
            f"Done: {', '.join(facts['done']) or 'none'}\n"
            f"Missed: {', '.join(facts['missed']) or 'none'}\n"
            f"Still pending: {', '.join(facts['pending']) or 'none'}\n"
            f"Coming up next: {', '.join(facts['upcoming']) or 'none'}\n"
            f"Events:\n" + ("\n".join(events) or "none") + "\n\n"
            "Write 2-3 sentences for the next caregiver: what happened, any problem, what needs attention next. "
            "Plain text, no lists, no markdown."
        )
        text, provider = chat([
            {"role": "system", "content": "You are Saaya, writing a shift handover note for a family caring "
                                          "for their elder, Ma. " + RULES},
            {"role": "user", "content": user},
        ], json_mode=False)
        text = text.strip().strip('"').replace("**", "")
        if not text:
            raise ValueError("empty reply")
        result = facts | {"text": text, "provider": provider}
        remember(key, result)
        return result
    except Exception as e:
        print(f"[ai] handover falls back: {e}")
        cached = recall(key)
        # Reuse the saved AI text only if it was written for exactly these facts. Shift ids restart after
        # /api/demo/reset, so "handover:1" may belong to an earlier demo run; tasks may also have changed since.
        if cached and all(cached.get(k) == facts[k] for k in facts):
            return cached
        return facts | {"text": _plain_text(shift, facts), "provider": "fallback"}
