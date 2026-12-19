"""
Sharma family demo data (T1, owner: Tanishka).

load() WRITES the demo data into the app database (Rishi's services/seeding.py calls it on an empty DB and on
/api/demo/reset, after wiping the tables). It adds:
- the 5 people (contract ids) and Ma's ElderProfile
- today's tasks: thyroid 7:00, BP 8:00, breakfast 8:30, metformin 9:00 + 21:00, walk 18:30, groceries (Meena),
  electricity bill (Amit), doctor visit next Tuesday 11:00. Tasks earlier than "now" are already done, so
  Elder Mode starts clean; use the demo "due now" button to start a reminder.
- shifts for the last 7 and next 7 days: Rohan 7-14, Priya 14-21, Amit "Bills & calls" 10-12 on weekdays.
  THURSDAY EVENING IS EMPTY (gap demo).
- 7 days of history as real tasks + events: most done, walk skipped the last 4 days, BP slowly rising,
  sugar readings, Priya marking most tasks done (workload demo), a few handovers.

Run by hand (from backend/):  python -m app.seed   (wipes and reloads the database)
"""
import random
from datetime import date, datetime, timedelta
from typing import Any, Dict

PEOPLE = [
    # (id, name, role, phone) - phones are fake demo numbers
    ("ma", "Ma (Sunita Sharma, 72)", "elder", "+91-98765-43210"),
    ("rohan", "Rohan (son, lives with Ma)", "lead", "+91-98765-43211"),
    ("priya", "Priya (daughter, 15 min away)", "caregiver", "+91-98765-43212"),
    ("amit", "Amit (son, in Pune)", "caregiver", "+91-98765-43213"),
    ("meena", "Meena (house help)", "helper", "+91-98765-43214"),
]

# Ma's daily tasks: (title, kind, hour, minute, notes)
MA_DAILY = [
    ("Thyroid tablet", "medicine", 7, 0, "Small white tablet, empty stomach"),
    ("BP tablet", "medicine", 8, 0, "Small white tablet"),
    ("Breakfast", "meal", 8, 30, "Idli + sambar, low salt"),
    ("Metformin (morning)", "medicine", 9, 0, "After breakfast"),
    ("Evening walk", "walk", 18, 30, "20 min, slow pace"),
    ("Metformin (evening)", "medicine", 21, 0, "After dinner"),
]


def _at(d: date, h: int, m: int = 0) -> str:
    return datetime.combine(d, datetime.min.time()).replace(hour=h, minute=m).isoformat()


def load() -> Dict[str, Any]:
    """Write the demo data into the database. Returns a small summary (counts)."""
    from sqlmodel import Session

    from .db import engine
    from .models import ElderProfile, Event, Person, Shift, Task

    rnd = random.Random(42)                      # same "random" history every reset
    now = datetime.now().replace(microsecond=0)
    now_iso = now.isoformat()
    today = now.date()
    counts = {"people": 0, "tasks": 0, "shifts": 0, "events": 0}

    with Session(engine) as s:
        def add(obj, kind):
            s.add(obj)
            counts[kind] += 1
            return obj

        def event(at, typ, actor=None, task_id=None, data=None, source="app"):
            add(Event(at=at, type=typ, source=source, actor_id=actor, task_id=task_id, data=data or {}), "events")

        # ---- people + Ma's profile
        for pid, name, role, phone in PEOPLE:
            add(Person(id=pid, name=name, role=role, phone=phone), "people")
        s.add(ElderProfile(
            elder_id="ma", age=72, blood_group="B+", allergies=["Penicillin"],
            conditions_note="High BP, Type 2 diabetes, low thyroid",
            contacts=[{"name": "Rohan (son)", "phone": "+91-98765-43211"},
                      {"name": "Priya (daughter)", "phone": "+91-98765-43212"},
                      {"name": "Dr. Agarwal (GP)", "phone": "+91-98765-43220"}]))

        # ---- shifts: last 7 days + next 7 days, Thursday evening left empty
        for i in range(-7, 7):
            d = today + timedelta(days=i)
            add(Shift(person_id="rohan", start=_at(d, 7), end=_at(d, 14), label="Morning"), "shifts")
            if d.weekday() != 3:                 # 3 = Thursday -> nobody 14-21 (gap demo)
                add(Shift(person_id="priya", start=_at(d, 14), end=_at(d, 21), label="Evening"), "shifts")
            if d.weekday() < 5:
                add(Shift(person_id="amit", start=_at(d, 10), end=_at(d, 12), label="Bills & calls"), "shifts")

        # ---- 7 days of history (real tasks so AI digest/patterns/workload have data, + matching events)
        s.flush()
        for back in range(7, 0, -1):
            d = today - timedelta(days=back)
            for title, kind, h, m, notes in MA_DAILY:
                due = _at(d, h, m)
                if kind == "walk":
                    done = back > 4                  # walk skipped the last 4 days
                else:
                    done = rnd.random() < 0.88
                t = add(Task(title=title, kind=kind, due_at=due, repeat="daily", assignee_id="ma", notes=notes,
                             source="template", status="done" if done else "missed"), "tasks")
                s.flush()                            # get t.id for the events
                if done:
                    # Priya marks most tasks done (workload demo), then Rohan, sometimes Ma herself
                    by = rnd.choices(["priya", "rohan", "ma", "amit"], weights=[55, 25, 15, 5])[0]
                    late = rnd.randint(0, 25) + (40 if title == "Breakfast" and back <= 3 else 0)
                    t.done_at = (datetime.fromisoformat(due) + timedelta(minutes=late)).isoformat()
                    t.done_by = by
                    event(t.done_at, "task.done", by, t.id, {"by": by, "source": "elder" if by == "ma" else "app"},
                          source="elder" if by == "ma" else "app")
                else:
                    event((datetime.fromisoformat(due) + timedelta(hours=1, minutes=40)).isoformat(),
                          "task.missed", None, t.id, source="system")
            if back <= 3:                            # yesterday's handovers, acknowledged
                event(_at(d, 14), "handover.created", "rohan", data={"to": "priya"}, source="system")
                event(_at(d, 14, 6), "handover.acknowledged", "priya", data={"by": "priya"})

        # ---- readings for 14 days (AI patterns compares this week with last week):
        # BP slowly rising ~128/80 -> ~142/87, sugar around 140
        for back in range(14, 0, -1):
            d = today - timedelta(days=back)
            step = 14 - back
            event(_at(d, 8, 15), "reading.bp", "rohan",
                  data={"sys": 128 + step + rnd.randint(-2, 2), "dia": 80 + step // 2 + rnd.randint(-1, 1)})
            event(_at(d, 9, 15), "reading.sugar", "rohan", data={"mg_dl": 140 + rnd.randint(-15, 20)})

        # ---- today: tasks earlier than now are already done (Elder Mode starts clean)
        done_today = []   # their task.done events are written in time order below (the feed sorts by id)

        def today_task(title, kind, due, assignee, notes, repeat="daily"):
            past = due < now_iso
            t = add(Task(title=title, kind=kind, due_at=due, repeat=repeat, assignee_id=assignee, notes=notes,
                         source="template", status="done" if past else "pending"), "tasks")
            if past:
                s.flush()
                t.done_at = (datetime.fromisoformat(due) + timedelta(minutes=5)).isoformat()
                t.done_by = "ma" if assignee == "ma" else assignee
                done_today.append(t)
            return t

        for title, kind, h, m, notes in MA_DAILY:
            today_task(title, kind, _at(today, h, m), "ma", notes)
        today_task("Groceries", "chore", _at(today, 10), "meena", "Vegetables, milk, fruits", repeat="weekly")
        today_task("Electricity bill", "bill", _at(today, 14), "amit", "Pay online, due tomorrow", repeat="none")
        for t in sorted(done_today, key=lambda t: t.done_at):
            src = "elder" if t.done_by == "ma" else "app"
            event(t.done_at, "task.done", t.done_by, t.id, {"by": t.done_by, "source": src}, source=src)
        tuesday = today + timedelta(days=(1 - today.weekday()) % 7 or 7)     # next Tuesday
        add(Task(title="Doctor visit - Dr. Agarwal", kind="appointment", due_at=_at(tuesday, 11), repeat="none",
                 assignee_id="priya", notes="Quarterly checkup, bring BP log", source="manual"), "tasks")

        s.commit()
    print(f"[seed] Sharma family loaded: {counts}")
    return counts


if __name__ == "__main__":
    from .services.seeding import wipe_tables
    from .db import create_db
    create_db()
    wipe_tables()
    load()
