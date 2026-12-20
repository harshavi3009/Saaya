"""A9 gaps, A10 digest, A11 patterns, A12 workload.

Python does all counting, comparing and finding empty hours. The model only rewrites the facts as short sentences.
Order everywhere: AI -> last good answer (cache) -> plain Python sentences. Never raises.
"""
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional

from sqlmodel import Session, select

from ..models import Event, Shift, Task
from .util import RULES, ask_json, first_name, people_names, recall, remember

CARE_START_HOUR = 8    # someone should be on duty 08:00-21:00
CARE_END_HOUR = 21    # matches the plan: Rohan 7-14, Priya 14-21
MIN_GAP_HOURS = 1


def _iso(d: datetime) -> str:
    return d.replace(microsecond=0).isoformat()


def _polish(key: str, task: str, lines: List[str]) -> tuple:
    """Ask the model to rewrite each fact as one friendly sentence (same order, same count).
    Returns (sentences, provider). Falls back to the cache, then to the Python lines."""
    if not lines:
        return [], "fallback"
    try:
        def check(d):
            if len(d["sentences"]) != len(lines):
                raise ValueError("wrong number of sentences")
        data, provider = ask_json([
            {"role": "system", "content": "You are Saaya, helping a family care for their elder, Ma. " + RULES},
            {"role": "user", "content": f"{task}\nRewrite each fact as ONE short sentence. Keep every number, "
                                        "name, day and time exactly. Same order.\nFacts:\n" +
                                        "\n".join(f"{i + 1}. {l}" for i, l in enumerate(lines)) +
                                        "\nReply with ONLY JSON: {\"sentences\": [\"...\"]}"},
        ], check=check)
        out = [str(s).strip() for s in data["sentences"]]
        remember(key, {"lines": lines, "out": out})
        return out, provider
    except Exception as e:
        print(f"[ai] {key} wording falls back: {e}")
        cached = recall(key)
        if cached and cached["lines"] == lines:      # only reuse wording for the same facts
            return cached["out"], "cache"
        return lines, "fallback"


def _need_text(d: dict) -> None:
    if not str(d["text"]).strip():
        raise ValueError("empty text")


def _write(key: str, instruction: str, facts: str, fallback: str) -> tuple:
    """One short paragraph from the model, or the cache, or the Python fallback text."""
    try:
        data, provider = ask_json([
            {"role": "system", "content": "You are Saaya, helping a family care for their elder, Ma. " + RULES},
            {"role": "user", "content": f"{instruction}\nFacts:\n{facts}\nReply with ONLY JSON: {{\"text\": \"...\"}}"},
        ], check=_need_text)
        text = data["text"].strip()
        remember(key, {"facts": facts, "text": text})
        return text, provider
    except Exception as e:
        print(f"[ai] {key} falls back: {e}")
        cached = recall(key)
        if cached and cached["facts"] == facts:
            return cached["text"], "cache"
        return fallback, "fallback"


# ---------------------------------------------------------------- A9 gaps
def gaps(session: Session, days: int = 7) -> Dict[str, Any]:
    try:
        days = max(1, min(int(days), 31))
        people = people_names(session)
        now = datetime.now()
        end_all = datetime.combine(now.date() + timedelta(days=days), datetime.min.time())
        shifts = session.exec(select(Shift).where(Shift.end > _iso(now), Shift.start < _iso(end_all))).all()

        found = []
        for i in range(days):
            day = now.date() + timedelta(days=i)
            ws = datetime.combine(day, datetime.min.time()).replace(hour=CARE_START_HOUR)
            we = datetime.combine(day, datetime.min.time()).replace(hour=CARE_END_HOUR)
            ws = max(ws, now.replace(minute=0, second=0, microsecond=0))
            if ws >= we:
                continue
            covered = sorted(c for c in ((max(datetime.fromisoformat(s.start), ws),
                                          min(datetime.fromisoformat(s.end), we)) for s in shifts)
                             if c[0] < c[1])                     # only shifts that overlap this day's care hours
            cursor = ws
            for a, b in covered + [(we, we)]:
                if a > cursor and (a - cursor) >= timedelta(hours=MIN_GAP_HOURS):
                    found.append((cursor, a))
                cursor = max(cursor, b)

        # who usually covers that weekday + hour? (last 28 days of shifts)
        past = session.exec(select(Shift).where(Shift.start >= _iso(now - timedelta(days=28)),
                                                Shift.start < _iso(now))).all()
        load = Counter(s.person_id for s in shifts)

        try:
            from ..services.roster import people_by_role
            roles = people_by_role(session)
            family = roles.get("admin", []) + roles.get("member", [])   # never the elder or the paid caretaker
        except Exception:
            family = [p for p in people if p != "ma"]

        def suggest(a: datetime, b: datetime) -> Optional[str]:
            same_day, any_day = Counter(), Counter()
            for s in list(past) + list(shifts):
                if s.person_id not in family:
                    continue
                ss, se = datetime.fromisoformat(s.start), datetime.fromisoformat(s.end)
                if ss.hour < b.hour and se.hour > a.hour:        # covered these hours
                    any_day[s.person_id] += 1
                    if ss.weekday() == a.weekday() and ss < now:
                        same_day[s.person_id] += 1
            for c in (same_day, any_day):                        # same weekday first, then any day
                if c:
                    return c.most_common(1)[0][0]
            return min(family, key=lambda p: load[p]) if family else None

        gap_items = [{"start": _iso(a), "end": _iso(b), "suggested_person_id": suggest(a, b)} for a, b in found]
        facts = [f"{datetime.fromisoformat(g['start']):%A %d %b} {g['start'][11:16]}-{g['end'][11:16]}: nobody on duty"
                 + (f"; {first_name(people, g['suggested_person_id'])} could cover it" if g["suggested_person_id"] else "")
                 for g in gap_items]

        # clashes: appointments less than 60 min apart, or an appointment while nobody is on duty
        appts = session.exec(select(Task).where(Task.kind == "appointment", Task.status != "cancelled",
                                                Task.due_at >= _iso(now), Task.due_at < _iso(end_all))
                             .order_by(Task.due_at)).all()
        clash_items, clash_facts = [], []
        for x, y in zip(appts, appts[1:]):
            if datetime.fromisoformat(y.due_at) - datetime.fromisoformat(x.due_at) < timedelta(minutes=60):
                clash_items.append({"task_ids": [x.id, y.id]})
                clash_facts.append(f"{x.title} ({x.due_at[11:16]}) and {y.title} ({y.due_at[11:16]}) on "
                                   f"{datetime.fromisoformat(x.due_at):%A %d %b} are less than an hour apart")
        for t in appts:
            due = datetime.fromisoformat(t.due_at)
            if any(datetime.fromisoformat(g["start"]) <= due < datetime.fromisoformat(g["end"]) for g in gap_items):
                clash_items.append({"task_ids": [t.id]})
                clash_facts.append(f"{t.title} on {due:%A %d %b} at {t.due_at[11:16]} falls when nobody is on duty")

        out, provider = _polish("gaps", "These are gaps in the family's care roster.", facts + clash_facts)
        for item, msg in zip(gap_items + clash_items, out):
            item["message"] = msg
        return {"gaps": gap_items, "clashes": clash_items, "provider": provider}
    except Exception as e:
        print(f"[ai] gaps failed: {e}")
        return {"gaps": [], "clashes": [], "provider": "fallback"}


# ---------------------------------------------------------------- A10 digest
def digest(session: Session, day: Optional[str] = None) -> Dict[str, Any]:
    try:
        d = date.fromisoformat(day) if day else date.today()
        start, end = d.isoformat(), (d + timedelta(days=1)).isoformat()
        tasks = session.exec(select(Task).where(Task.due_at >= start, Task.due_at < end,
                                                Task.status != "cancelled").order_by(Task.due_at)).all()
        stats = {"done": sum(t.status == "done" for t in tasks),
                 "missed": sum(t.status == "missed" for t in tasks),
                 "pending": sum(t.status in ("pending", "reminding") for t in tasks)}
        events = session.exec(select(Event).where(Event.at >= start, Event.at < end)).all()
        bp = [e.data for e in events if e.type == "reading.bp"]
        sugar = [e.data for e in events if e.type == "reading.sugar"]
        facts = [f"Date: {d:%A %d %b}",
                 f"Done ({stats['done']}): " + (", ".join(t.title for t in tasks if t.status == "done") or "none"),
                 f"Missed ({stats['missed']}): " + (", ".join(t.title for t in tasks if t.status == "missed") or "none"),
                 f"Still pending ({stats['pending']}): " +
                 (", ".join(t.title for t in tasks if t.status in ("pending", "reminding")) or "none")]
        if bp:
            facts.append("BP readings: " + ", ".join(f"{b.get('sys')}/{b.get('dia')}" for b in bp))
        if sugar:
            facts.append("Sugar readings: " + ", ".join(f"{s.get('mg_dl')} mg/dL" for s in sugar))
        sos = sum(e.type == "sos" for e in events)
        drops = sum(e.type == "band.drop" for e in events)
        if sos:
            facts.append(f"SOS pressed {sos} time(s)")
        if drops:
            facts.append(f"Band stair/drop warnings: {drops}")

        fallback = (f"{d:%A}: {stats['done']} done, {stats['missed']} missed, {stats['pending']} pending."
                    + (f" Missed: {', '.join(t.title for t in tasks if t.status == 'missed')}." if stats["missed"] else ""))
        text, provider = _write(f"digest:{d}", "Write a 2-line end-of-day summary of Ma's day for the family.",
                                "\n".join(facts), fallback)
        return {"text": text, "stats": stats, "provider": provider}
    except Exception as e:
        print(f"[ai] digest failed: {e}")
        return {"text": "Digest not available right now.", "stats": {"done": 0, "missed": 0, "pending": 0},
                "provider": "fallback"}


# ---------------------------------------------------------------- A11 patterns
def _avg(xs: List[float]) -> Optional[float]:
    return sum(xs) / len(xs) if xs else None


def patterns(session: Session) -> Dict[str, Any]:
    try:
        today = date.today()
        week_ago, two_weeks = today - timedelta(days=7), today - timedelta(days=14)
        tasks = session.exec(select(Task).where(Task.due_at >= week_ago.isoformat(),
                                                Task.due_at < today.isoformat(), Task.status != "cancelled")).all()
        facts: List[tuple] = []   # (severity, sentence)

        by_title: Dict[str, List[Task]] = defaultdict(list)
        for t in tasks:
            by_title[t.title].append(t)
        for title, ts in sorted(by_title.items()):
            missed = sum(t.status == "missed" for t in ts)
            late = 0
            for t in ts:
                if t.status == "done" and t.done_at:
                    try:
                        if datetime.fromisoformat(t.done_at) - datetime.fromisoformat(t.due_at) > timedelta(minutes=30):
                            late += 1
                    except ValueError:
                        pass
            if len(ts) >= 3 and missed >= 2:
                facts.append(("watch", f"{title} was missed on {missed} of the last {len(ts)} days"))
            elif len(ts) >= 3 and late >= 3:
                facts.append(("watch", f"{title} was done more than 30 minutes late on {late} of the last {len(ts)} days"))
            elif len(ts) >= 5 and missed == 0 and late == 0:
                facts.append(("info", f"{title} was done on time every day ({len(ts)} of {len(ts)})"))

        events = session.exec(select(Event).where(Event.at >= two_weeks.isoformat(),
                                                  Event.type.in_(["reading.bp", "reading.sugar", "band.drop", "sos"]))).all()
        this_w = [e for e in events if e.at >= week_ago.isoformat()]
        last_w = [e for e in events if e.at < week_ago.isoformat()]

        def nums(evs, typ, field):
            out = []
            for e in evs:
                try:
                    if e.type == typ:
                        out.append(float((e.data or {})[field]))
                except (KeyError, TypeError, ValueError):
                    pass
            return out

        for typ, field, label, unit, step in [("reading.bp", "sys", "BP (top number)", "", 5),
                                              ("reading.sugar", "mg_dl", "Sugar", " mg/dL", 10)]:
            a, b = _avg(nums(this_w, typ, field)), _avg(nums(last_w, typ, field))
            if a is not None and b is not None and abs(a - b) >= step:
                trend = "up" if a > b else "down"
                facts.append(("watch" if trend == "up" else "info",
                              f"{label} average is {trend}: {a:.0f}{unit} this week vs {b:.0f}{unit} last week"))
        drops = sum(e.type == "band.drop" for e in this_w)
        if drops >= 2:
            facts.append(("watch", f"The band warned about stairs/drops {drops} times this week"))

        out, provider = _polish("patterns", "These are patterns found in Ma's care log.", [f for _, f in facts])
        items = [{"message": m, "severity": sev} for (sev, _), m in zip(facts, out)]
        if not items:
            items = [{"message": "No clear patterns yet: keep logging for a few more days.", "severity": "info"}]
        return {"items": items, "provider": provider}
    except Exception as e:
        print(f"[ai] patterns failed: {e}")
        return {"items": [], "provider": "fallback"}


# ---------------------------------------------------------------- A12 workload
def workload(session: Session, days: int = 7) -> Dict[str, Any]:
    try:
        days = max(1, min(int(days), 60))
        people = people_names(session)
        since = (datetime.now() - timedelta(days=days)).replace(microsecond=0).isoformat()
        done = session.exec(select(Task).where(Task.status == "done", Task.done_at >= since)).all()
        counts = Counter(t.done_by for t in done if t.done_by and t.done_by != "ma")
        family = [p for p in people if p != "ma"] or list(counts)
        total = sum(counts[p] for p in family) or 0
        rows = sorted(({"id": p, "name": first_name(people, p), "done": counts[p],
                        "share": round(counts[p] / total, 2) if total else 0.0} for p in family),
                      key=lambda r: -r["done"])
        if total == 0:
            return {"people": rows, "suggestion": "No tasks marked done by the family yet in this period.",
                    "provider": "fallback"}
        try:
            from ..services.roster import people_by_role
            roles = people_by_role(session)
        except Exception:
            roles = {}
        role_of = {pid: role for role, ids in roles.items() for pid in ids}
        family_ids = {pid for pid, role in role_of.items() if role in ("admin", "member")} \
            or {r["id"] for r in rows}                       # never ask the paid caretaker to do more
        top = rows[0]
        low = min((r for r in rows if r["id"] in family_ids), key=lambda r: r["done"], default=rows[-1])
        facts = "\n".join(f"{r['name']} ({role_of.get(r['id'], 'family')}): {r['done']} tasks ({r['share']:.0%})"
                          for r in rows)
        fallback = (f"{top['name']} did {top['share']:.0%} of the care in the last {days} days. "
                    f"Ask {low['name']} to take on a little more.") if top["share"] >= 0.4 and top is not low else \
            "The care is shared fairly evenly. Keep it up."
        text, provider = _write(f"workload:{days}", f"Write ONE kind, fair suggestion (1-2 sentences) to balance "
                                                    f"care over the last {days} days. Name who could do more "
                                                    f"(only family members, never the paid helper).",
                                facts, fallback)
        return {"people": rows, "suggestion": text, "provider": provider}
    except Exception as e:
        print(f"[ai] workload failed: {e}")
        return {"people": [], "suggestion": "Workload not available right now.", "provider": "fallback"}
