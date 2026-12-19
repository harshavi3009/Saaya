"""
Sharma family demo data seed.
Loads 5 people, ElderProfile for Ma, tasks for today, shifts this week, and 7 days of history.
"""

from datetime import datetime, timedelta, date
from typing import List, Dict, Any
import json


def load() -> Dict[str, Any]:
    """Load all seed data. Returns dict with people, elder_profile, tasks, shifts, events."""
    today = date.today()
    
    # 5 people with fixed IDs from contract
    people = [
        {"id": "ma", "name": "Ma (Sunita Sharma, 72)", "role": "elder", "phone": "+91-98765-43210"},
        {"id": "rohan", "name": "Rohan (son, lives with Ma)", "role": "lead", "phone": "+91-98765-43211"},
        {"id": "priya", "name": "Priya (daughter, 15 min away)", "role": "caregiver", "phone": "+91-98765-43212"},
        {"id": "amit", "name": "Amit (son, in Pune)", "role": "caregiver", "phone": "+91-98765-43213"},
        {"id": "meena", "name": "Meena (house help)", "role": "helper", "phone": "+91-98765-43214"},
    ]
    
    # Elder profile for Ma
    elder_profile = {
        "elder_id": "ma",
        "age": 72,
        "blood_group": "B+",
        "allergies": ["penicillin"],
        "conditions_note": "Hypertension, Type 2 diabetes, hypothyroidism",
        "contacts": [
            {"name": "Rohan (son)", "phone": "+91-98765-43211"},
            {"name": "Priya (daughter)", "phone": "+91-98765-43212"},
            {"name": "Dr. Agarwal (GP)", "phone": "+91-98765-43220"},
        ],
    }
    
    # Today's tasks for Ma (and others)
    base_time = datetime.combine(today, datetime.min.time())
    tasks = [
        {
            "id": 1,
            "title": "Thyroid tablet",
            "kind": "medicine",
            "due_at": (base_time + timedelta(hours=7)).isoformat(),  # 07:00
            "repeat": "daily",
            "assignee_id": "ma",
            "status": "pending",
            "esc_step": 0,
            "notes": "Small white tablet, empty stomach",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 2,
            "title": "BP tablet",
            "kind": "medicine",
            "due_at": (base_time + timedelta(hours=8)).isoformat(),  # 08:00
            "repeat": "daily",
            "assignee_id": "ma",
            "status": "pending",
            "esc_step": 0,
            "notes": "Small white tablet",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 3,
            "title": "Breakfast",
            "kind": "meal",
            "due_at": (base_time + timedelta(hours=8, minutes=30)).isoformat(),  # 08:30
            "repeat": "daily",
            "assignee_id": "ma",
            "status": "pending",
            "esc_step": 0,
            "notes": "Idli + sambar, low salt",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 4,
            "title": "Metformin (morning)",
            "kind": "medicine",
            "due_at": (base_time + timedelta(hours=9)).isoformat(),  # 09:00
            "repeat": "daily",
            "assignee_id": "ma",
            "status": "pending",
            "esc_step": 0,
            "notes": "After breakfast",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 5,
            "title": "Evening walk",
            "kind": "walk",
            "due_at": (base_time + timedelta(hours=18, minutes=30)).isoformat(),  # 18:30
            "repeat": "daily",
            "assignee_id": "ma",
            "status": "pending",
            "esc_step": 0,
            "notes": "20 min, slow pace",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 6,
            "title": "Metformin (evening)",
            "kind": "medicine",
            "due_at": (base_time + timedelta(hours=21)).isoformat(),  # 21:00
            "repeat": "daily",
            "assignee_id": "ma",
            "status": "pending",
            "esc_step": 0,
            "notes": "After dinner",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        # Tasks for others
        {
            "id": 7,
            "title": "Groceries",
            "kind": "chore",
            "due_at": (base_time + timedelta(hours=10)).isoformat(),
            "repeat": "weekly",
            "assignee_id": "meena",
            "status": "pending",
            "esc_step": 0,
            "notes": "Vegetables, milk, fruits",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 8,
            "title": "Electricity bill",
            "kind": "bill",
            "due_at": (base_time + timedelta(hours=14)).isoformat(),
            "repeat": "none",
            "assignee_id": "amit",
            "status": "pending",
            "esc_step": 0,
            "notes": "Pay online, due tomorrow",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
        {
            "id": 9,
            "title": "Doctor visit - Dr. Agarwal",
            "kind": "appointment",
            "due_at": (datetime.combine(today + timedelta(days=(8 - today.weekday()) % 7 or 7), datetime.min.time()) + timedelta(hours=11)).isoformat(),  # Next Tuesday 11:00
            "repeat": "none",
            "assignee_id": "priya",
            "status": "pending",
            "esc_step": 0,
            "notes": "Quarterly checkup, bring BP log",
            "photo_url": None,
            "done_at": None,
            "done_by": None,
            "source": "manual",
        },
    ]
    
    # Shifts this week (7 days from today)
    shifts = []
    for i in range(7):
        day = today + timedelta(days=i)
        day_start = datetime.combine(day, datetime.min.time())
        # Rohan 7-14 (lead)
        shifts.append({
            "id": f"shift-rohan-{i}",
            "person_id": "rohan",
            "start": (day_start + timedelta(hours=7)).isoformat(),
            "end": (day_start + timedelta(hours=14)).isoformat(),
            "label": "Morning",
        })
        # Priya 14-21 (caregiver) - EXCEPT Thursday (weekday 3) evening = GAP DEMO
        if day.weekday() != 3:  # Thursday = 3
            shifts.append({
                "id": f"shift-priya-{i}",
                "person_id": "priya",
                "start": (day_start + timedelta(hours=14)).isoformat(),
                "end": (day_start + timedelta(hours=21)).isoformat(),
                "label": "Afternoon",
            })
        # Amit "Bills & calls" - only weekdays, 10-12
        if day.weekday() < 5:
            shifts.append({
                "id": f"shift-amit-{i}",
                "person_id": "amit",
                "start": (day_start + timedelta(hours=10)).isoformat(),
                "end": (day_start + timedelta(hours=12)).isoformat(),
                "label": "Bills & calls",
            })
    
    # 7 days of history: events (tasks done/missed, readings, etc.)
    events = []
    event_id = 1
    for day_offset in range(7, 0, -1):  # Past 7 days
        day = today - timedelta(days=day_offset)
        day_base = datetime.combine(day, datetime.min.time())
        
        # Daily tasks - most done, some missed
        for task_id in [1, 2, 3, 4, 6]:  # thyroid, BP, breakfast, metformin AM, metformin PM
            # 85% done rate
            import random
            random.seed(day_offset * 10 + task_id)
            done = random.random() < 0.85
            done_time = day_base + timedelta(hours=7 + task_id, minutes=random.randint(0, 15))
            
            events.append({
                "id": event_id,
                "at": done_time.isoformat() if done else (day_base + timedelta(hours=7 + task_id)).isoformat(),
                "type": "task.done" if done else "task.missed",
                "source": "app",
                "actor_id": "ma" if done else "system",
                "task_id": task_id,
                "data": {"by": "ma", "source": "app"} if done else {},
            })
            event_id += 1
        
        # Walk - skipped last 4 days (day_offset 1-4)
        if day_offset <= 4:
            events.append({
                "id": event_id,
                "at": (day_base + timedelta(hours=18, minutes=30)).isoformat(),
                "type": "task.missed",
                "source": "app",
                "actor_id": "system",
                "task_id": 5,
                "data": {},
            })
        else:
            done_time = day_base + timedelta(hours=18, minutes=35)
            events.append({
                "id": event_id,
                "at": done_time.isoformat(),
                "type": "task.done",
                "source": "app",
                "actor_id": "ma",
                "task_id": 5,
                "data": {"by": "ma", "source": "app"},
            })
        event_id += 1
        
        # BP readings - slowly rising over the week
        base_sys = 130 + (7 - day_offset) * 2  # 130 -> 142
        base_dia = 80 + (7 - day_offset) * 1   # 80 -> 86
        events.append({
            "id": event_id,
            "at": (day_base + timedelta(hours=8, minutes=15)).isoformat(),
            "type": "reading.bp",
            "source": "app",
            "actor_id": "rohan",
            "task_id": None,
            "data": {"sys": base_sys + random.randint(-3, 3), "dia": base_dia + random.randint(-2, 2)},
        })
        event_id += 1
        
        # Sugar readings
        events.append({
            "id": event_id,
            "at": (day_base + timedelta(hours=9, minutes=15)).isoformat(),
            "type": "reading.sugar",
            "source": "app",
            "actor_id": "rohan",
            "task_id": None,
            "data": {"mg_dl": 140 + random.randint(-15, 20)},
        })
        event_id += 1
    
    # Add some handover events
    for i in range(3):
        events.append({
            "id": event_id,
            "at": (datetime.combine(today - timedelta(days=i+1), datetime.min.time()) + timedelta(hours=14)).isoformat(),
            "type": "handover.created",
            "source": "system",
            "actor_id": "rohan",
            "task_id": None,
            "data": {"to_id": "priya"},
        })
        event_id += 1
        events.append({
            "id": event_id,
            "at": (datetime.combine(today - timedelta(days=i+1), datetime.min.time()) + timedelta(hours=14, minutes=5)).isoformat(),
            "type": "handover.acknowledged",
            "source": "app",
            "actor_id": "priya",
            "task_id": None,
            "data": {"by": "priya"},
        })
        event_id += 1
    
    # Sort events by time descending (newest first)
    events.sort(key=lambda e: e["at"], reverse=True)
    
    return {
        "people": people,
        "elder_profile": elder_profile,
        "tasks": tasks,
        "shifts": shifts,
        "events": events,
        "circle": {
            "id": "sharma",
            "name": "Sharma Family",
            "elder_id": "ma",
            "people": people,
        },
    }


def load_into_db(db_path: str = "saaya.db") -> None:
    """Load seed data into SQLite database."""
    import sqlite3
    from datetime import datetime
    
    data = load()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    
    # Create tables
    cur.executescript("""
        CREATE TABLE IF NOT EXISTS people (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT NOT NULL,
            phone TEXT
        );
        
        CREATE TABLE IF NOT EXISTS elder_profile (
            elder_id TEXT PRIMARY KEY,
            age INTEGER,
            blood_group TEXT,
            allergies TEXT,  -- JSON array
            conditions_note TEXT,
            contacts TEXT    -- JSON array
        );
        
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            kind TEXT NOT NULL,
            due_at TEXT NOT NULL,
            repeat TEXT NOT NULL DEFAULT 'none',
            assignee_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            esc_step INTEGER NOT NULL DEFAULT 0,
            notes TEXT,
            photo_url TEXT,
            done_at TEXT,
            done_by TEXT,
            source TEXT NOT NULL DEFAULT 'manual',
            created_by TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS shifts (
            id TEXT PRIMARY KEY,
            person_id TEXT NOT NULL,
            start TEXT NOT NULL,
            end TEXT NOT NULL,
            label TEXT
        );
        
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY,
            at TEXT NOT NULL,
            type TEXT NOT NULL,
            source TEXT NOT NULL,
            actor_id TEXT,
            task_id INTEGER,
            data TEXT  -- JSON
        );
        
        CREATE TABLE IF NOT EXISTS handovers (
            id INTEGER PRIMARY KEY,
            shift_id TEXT NOT NULL,
            from_id TEXT NOT NULL,
            to_id TEXT NOT NULL,
            summary TEXT,  -- JSON
            status TEXT NOT NULL DEFAULT 'waiting',
            created_at TEXT NOT NULL,
            ack_at TEXT
        );
        
        CREATE TABLE IF NOT EXISTS swaps (
            id INTEGER PRIMARY KEY,
            shift_id TEXT NOT NULL,
            from_id TEXT NOT NULL,
            to_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open'
        );
    """)
    
    # Insert people
    for p in data["people"]:
        cur.execute(
            "INSERT OR REPLACE INTO people (id, name, role, phone) VALUES (?, ?, ?, ?)",
            (p["id"], p["name"], p["role"], p["phone"])
        )
    
    # Insert elder profile
    ep = data["elder_profile"]
    cur.execute(
        """INSERT OR REPLACE INTO elder_profile 
           (elder_id, age, blood_group, allergies, conditions_note, contacts)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (ep["elder_id"], ep["age"], ep["blood_group"], 
         json.dumps(ep["allergies"]), ep["conditions_note"], json.dumps(ep["contacts"]))
    )
    
    # Insert tasks
    for t in data["tasks"]:
        cur.execute(
            """INSERT OR REPLACE INTO tasks 
               (id, title, kind, due_at, repeat, assignee_id, status, esc_step, 
                notes, photo_url, done_at, done_by, source)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (t["id"], t["title"], t["kind"], t["due_at"], t["repeat"],
             t["assignee_id"], t["status"], t["esc_step"], t["notes"],
             t["photo_url"], t["done_at"], t["done_by"], t["source"])
        )
    
    # Insert shifts (clear first to handle removed shifts like Thursday gap)
    cur.execute("DELETE FROM shifts")
    for s in data["shifts"]:
        cur.execute(
            "INSERT INTO shifts (id, person_id, start, end, label) VALUES (?, ?, ?, ?, ?)",
            (s["id"], s["person_id"], s["start"], s["end"], s["label"])
        )
    
    # Insert events
    for e in data["events"]:
        cur.execute(
            """INSERT OR REPLACE INTO events 
               (id, at, type, source, actor_id, task_id, data)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (e["id"], e["at"], e["type"], e["source"], 
             e["actor_id"], e["task_id"], json.dumps(e["data"]))
        )
    
    conn.commit()
    conn.close()
    print(f"Seed data loaded into {db_path}")


if __name__ == "__main__":
    load_into_db()