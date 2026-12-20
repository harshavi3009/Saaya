"""Seeding: Tanishka's app.seed.load() if present, else a small built-in demo set (used by startup and /demo/reset)."""
from datetime import date, datetime, timedelta

from sqlmodel import Session, select

from ..db import engine
from ..models import ElderProfile, Person, Shift, Task

PEOPLE = [
    ("ma", "Ma (Sunita Sharma)", "elder"),
    ("rohan", "Rohan", "member"),
    ("priya", "Priya", "member"),
    ("amit", "Amit", "member"),
    ("meena", "Meena", "caretaker"),
]


def load_minimal() -> None:
    """5 people, Ma's profile, a shift running now (Rohan) + the next one (Priya), and a few tasks today."""
    now = datetime.now().replace(microsecond=0)
    iso = lambda d: d.isoformat()
    today = date.today().isoformat()
    with Session(engine) as s:
        for pid, name, role in PEOPLE:
            s.add(Person(id=pid, name=name, role=role))
        s.add(ElderProfile(elder_id="ma", age=72, blood_group="B+", allergies=["Penicillin"],
                           contacts=[{"name": "Dr. Mehta", "phone": ""}]))
        s.add(Shift(person_id="rohan", start=iso(now - timedelta(hours=4)), end=iso(now + timedelta(hours=4)), label="Morning"))
        s.add(Shift(person_id="priya", start=iso(now + timedelta(hours=4)), end=iso(now + timedelta(hours=10)), label="Evening"))
        for title, kind, hhmm, rep in [("BP tablet", "medicine", "08:00", "daily"), ("Lunch", "meal", "13:00", "daily"),
                                        ("Evening walk", "walk", "17:00", "daily"), ("Night tablet", "medicine", "21:00", "daily")]:
            due = f"{today}T{hhmm}:00"
            past = due < iso(now)  # earlier today: show as already done so the demo starts clean
            s.add(Task(title=title, kind=kind, due_at=due, repeat=rep, assignee_id="ma", source="template",
                       status="done" if past else "pending", done_at=due if past else None, done_by="ma" if past else None))
        s.commit()


def load_seed() -> None:
    try:
        from .. import seed  # Tanishka's module
        seed.load()
        with Session(engine) as s:
            if s.exec(select(Person)).first():
                return  # seed really wrote people into our tables
        print("[seed] seed.load() wrote nothing to the database, using built-in minimal data")
    except ImportError:
        pass
    except Exception as e:
        print(f"[seed] load() failed, using built-in minimal data: {e}")
        wipe_tables()
    load_minimal()


def seed_if_empty() -> None:
    with Session(engine) as s:
        if s.exec(select(Person)).first():
            return
    load_seed()


def wipe_tables() -> None:
    """Empty the current group's tables (the security log is kept)."""
    from ..db import _group_tables
    with Session(engine) as s:
        for table in reversed(_group_tables()):
            if table.name == "auditlog":
                continue
            s.exec(table.delete())
        s.commit()


def reset_keep_people(keep: list) -> None:
    """Demo reset for one group: wipe, load the demo family, then put back the people who have enrolled
    devices (keep = [Person dicts]) with their real name and role, so nobody gets signed out."""
    wipe_tables()
    load_seed()
    with Session(engine) as s:
        for p in keep:
            row = s.get(Person, p["id"])
            if row:
                row.name, row.role = p["name"], p["role"]
            else:
                row = Person(**p)
            s.add(row)
        s.commit()
