"""A7: Ask the care log.

Python picks relevant events (keywords + dates, max 40); the model answers ONLY from them and cites event ids.
If the answer isn't in the log it says so. Order: AI -> plain Python list of matching events. Never raises.
"""
import hashlib
import re
from datetime import date, timedelta
from typing import Any, Dict, List

from sqlmodel import Session, select

from ..models import Event, Task
from .util import RULES, ask_json, first_name, people_names, recall, remember

MAX_EVENTS = 40
DONT_KNOW = "I don't know from the log."

# question words -> words that appear in event lines
SYNONYMS = {
    "tablet": ["tablet", "medicine", "pill", "dose"], "tablets": ["tablet", "medicine", "pill", "dose"],
    "medicine": ["tablet", "medicine", "pill"], "medicines": ["tablet", "medicine", "pill"],
    "pill": ["tablet", "medicine", "pill"], "pills": ["tablet", "medicine", "pill"],
    "meds": ["tablet", "medicine", "pill"], "bp": ["bp", "blood pressure"], "sugar": ["sugar", "glucose"],
    "fall": ["drop", "fall", "sos"], "fell": ["drop", "fall", "sos"], "stairs": ["drop", "stairs"],
    "missed": ["missed"], "miss": ["missed"], "ate": ["meal", "breakfast", "lunch", "dinner"],
    "eat": ["meal", "breakfast", "lunch", "dinner"], "walk": ["walk"], "sos": ["sos"],
    "handover": ["handover"], "swap": ["swap", "shift"],
    "blood": ["bp"], "pressure": ["bp"], "glucose": ["sugar"], "diabetes": ["sugar"], "reading": ["reading"],
    "readings": ["reading"], "work": ["done"], "helped": ["done"], "help": ["done"], "busy": ["done"],
}
STOP = {"did", "does", "do", "has", "have", "the", "a", "an", "her", "his", "ma", "is", "was", "were", "what",
        "when", "who", "how", "many", "much", "any", "all", "take", "taken", "took", "today", "yesterday", "week",
        "this", "last", "of", "to", "in", "on", "at", "and", "or", "she", "he", "it", "for", "with", "be", "been"}


def _date_range(q: str):
    today = date.today()
    if "yesterday" in q:
        d = today - timedelta(days=1)
        return d, d
    if "today" in q or "this morning" in q or "tonight" in q:
        return today, today
    if "week" in q:
        return today - timedelta(days=6), today
    return today - timedelta(days=6), today          # default: last 7 days


def _describe(e: Event, titles: Dict[int, str], people: Dict[str, str]) -> str:
    d = e.data or {}
    who = first_name(people, e.actor_id or d.get("by"))
    title = titles.get(e.task_id, "")
    kind = e.type
    if kind == "task.done":
        what = f"{title} marked done by {who}"
    elif kind == "task.missed":
        what = f"{title} was missed"
    elif kind == "task.reminded":
        what = f"reminder for {title}"
    elif kind == "task.escalated":
        what = f"{title} not done, alerted {', '.join(first_name(people, p) for p in d.get('to', []))}"
    elif kind == "task.created":
        what = f"task added: {title}"
    elif kind == "reading.bp":
        what = f"BP reading {d.get('sys')}/{d.get('dia')}"
    elif kind == "reading.sugar":
        what = f"sugar reading {d.get('mg_dl')} mg/dL"
    elif kind == "sos":
        what = f"SOS pressed by {who}"
    elif kind == "note":
        what = f"note from {who}: {d.get('text', '')}"
    elif kind == "band.drop":
        what = "band warned about a drop / stairs"
    elif kind == "band.obstacle":
        what = "band warned about an obstacle"
    elif kind.startswith("handover."):
        what = kind.replace(".", " ") + (f" by {who}" if e.actor_id or d.get("by") else "")
    elif kind.startswith("shift."):
        what = kind.replace(".", " ").replace("_", " ") + (f" by {who}" if d.get("by") else "")
    else:
        what = kind
    return f"#{e.id} {e.at[:16].replace('T', ' ')} {what}"


def _pick(session: Session, question: str):
    q = question.lower()
    start, end = _date_range(q)
    events = session.exec(select(Event).where(Event.at >= start.isoformat(), Event.at < (end + timedelta(days=1)).isoformat(),
                                              Event.type != "band.heartbeat")
                          .order_by(Event.id.desc()).limit(500)).all()
    people = people_names(session)
    ids = {e.task_id for e in events if e.task_id}
    titles = {t.id: t.title for t in session.exec(select(Task).where(Task.id.in_(ids))).all()} if ids else {}
    lines = {e.id: _describe(e, titles, people) for e in events}

    words = [w for w in re.findall(r"[a-z]+", q) if w not in STOP and len(w) > 1]
    terms = set(words)
    for w in words:
        terms.update(SYNONYMS.get(w, []))
    for pid, name in people.items():          # "Priya" in the question -> her events (not Ma: she is in every line)
        first = name.split()[0].lower() if name else ""
        if pid != "ma" and first and re.search(rf"\b{re.escape(first)}\b", q):
            terms.add(first)

    def score(line: str) -> int:              # whole words only ("ma" must not match "marked")
        low = line.lower()
        return sum(1 for t in terms if re.search(rf"\b{re.escape(t)}", low))

    scored = [(score(lines[e.id]), e) for e in events]
    hits = [e for s, e in sorted(scored, key=lambda x: (-x[0], -x[1].id)) if s > 0][:MAX_EVENTS]
    if not hits:                              # general question, or no word matched: the most recent events
        hits = events[:MAX_EVENTS]
    hits.sort(key=lambda e: e.id)
    return [lines[e.id] for e in hits], {e.id for e in hits}, (start, end), _facts(events, people)


def _facts(events, people: Dict[str, str]) -> List[str]:
    """Counts and trends worked out in Python for the whole period (the model must not count by itself)."""
    out = []
    done = {}
    for e in events:
        if e.type == "task.done":
            who = first_name(people, e.actor_id or (e.data or {}).get("by"))
            done[who] = done.get(who, 0) + 1
    if done:
        out.append("Tasks marked done, by person: " + ", ".join(f"{k} {v}" for k, v in sorted(done.items(), key=lambda x: -x[1])))
    missed = sum(1 for e in events if e.type == "task.missed")
    out.append(f"Tasks missed: {missed}")
    for kind, label, fmt in (("reading.bp", "BP readings (oldest first)", lambda d: f"{d.get('sys')}/{d.get('dia')}"),
                             ("reading.sugar", "Sugar readings mg/dL (oldest first)", lambda d: f"{d.get('mg_dl')}")):
        rows = sorted((e for e in events if e.type == kind), key=lambda e: e.at)
        if rows:
            out.append(f"{label}: " + ", ".join(f"{e.at[5:10]} {fmt(e.data or {})}" for e in rows))
    out += _trends(events)
    return out


def _trends(events) -> List[str]:
    """'BP trend: rising (average 132 -> 141)': first half of the readings vs the second half."""
    out = []
    for kind, label, field in (("reading.bp", "BP (top number)", "sys"), ("reading.sugar", "Sugar", "mg_dl")):
        vals = [float((e.data or {}).get(field)) for e in sorted(events, key=lambda e: e.at)
                if e.type == kind and isinstance((e.data or {}).get(field), (int, float))]
        if len(vals) < 4:
            continue
        half = len(vals) // 2
        a, b = sum(vals[:half]) / half, sum(vals[half:]) / (len(vals) - half)
        change = (b - a) / a if a else 0
        word = "rising" if change > 0.03 else "falling" if change < -0.03 else "steady"
        out.append(f"{label} trend: {word} (average of the earlier readings {a:.0f}, later readings {b:.0f})")
    return out


def ask(session: Session, question: str, asked_by: str) -> Dict[str, Any]:
    """{"answer", "source_event_ids", "confidence", "provider"}. Never raises.

    AI-first order per AGENTS.md: try the model, use recall() only as a
    last-good cache when all providers fail, then plain-Python fallback.
    """
    try:
        lines, valid_ids, (start, end), facts = _pick(session, question)
    except Exception as e:
        print(f"[ai] ask: reading the log failed: {e}")
        return {"answer": DONT_KNOW, "source_event_ids": [], "confidence": "low", "provider": "fallback"}

    if not lines:
        return {"answer": f"{DONT_KNOW} Nothing about that between {start:%d %b} and {end:%d %b}.",
                "source_event_ids": [], "confidence": "low", "provider": "fallback"}

    # Cache key: the question + the exact log lines the model would see (their content, not just ids:
    # ids restart after /api/demo/reset, so the same id can be a different event). Any new or changed
    # event (e.g. Ma taps Done) changes the key -> the old answer is never reused for new facts.
    fingerprint = hashlib.sha1((question.strip().lower() + "\n" + "\n".join(facts + lines)).encode()).hexdigest()
    key = f"ask:{fingerprint}"

    try:
        data, provider = ask_json([
            {"role": "system", "content": "You are Saaya. Answer a family member's question about their elder, Ma, "
                                          "using ONLY the facts and care log lines given. Each log line starts with #id. "
                                          "The facts were counted by the app and are correct: use them for "
                                          "'how many', 'who did most' and 'is it going up' questions. "
                                          f"If the log doesn't answer it, the answer is \"{DONT_KNOW}\". " + RULES},
            {"role": "user", "content": (
                f"Today is {date.today():%A %d %b %Y}.\nFacts ({start:%d %b} to {end:%d %b}):\n" + "\n".join(facts) +
                f"\nCare log ({start:%d %b} to {end:%d %b}):\n" + "\n".join(lines) +
                f"\n\nQuestion: {question}\n\n"
                "Reply with ONLY JSON: {\"answer\": \"1-3 short sentences\", \"source_event_ids\": [ids of the lines used], "
                "\"confidence\": \"high\" or \"low\"}")},
        ], check=lambda d: d["answer"])
        ids = []
        for i in data.get("source_event_ids") or []:
            try:
                if int(i) in valid_ids and int(i) not in ids:   # never cite an event the model wasn't shown
                    ids.append(int(i))
            except (TypeError, ValueError):
                pass
        confidence = "high" if str(data.get("confidence")).lower() == "high" and ids else "low"
        result = {"answer": str(data["answer"]).strip(), "source_event_ids": ids, "confidence": confidence,
                "provider": provider}
        remember(key, result)   # save last good AI answer for offline reuse
        return result
    except Exception as e:
        print(f"[ai] ask falls back: {e}")
        # AI unavailable: reuse last good AI answer for this exact key (offline safety net)
        cached = recall(key)
        if cached:
            return cached
        shown = lines[-5:]
        return {"answer": "AI is unavailable. Matching log entries: " + "; ".join(l.split(" ", 1)[1] for l in shown),
                "source_event_ids": [int(l.split(" ", 1)[0][1:]) for l in shown],
                "confidence": "low", "provider": "fallback"}
