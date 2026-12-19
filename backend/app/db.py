"""Database engines and session helpers.

Saaya keeps one SQLite file per care group, so one family can never see another family's data:
- backend/saaya.db            the registry: groups, enrolled devices (phones/browsers), doctor links
- backend/groups/<id>.db      everything of one group: people, tasks, shifts, events, ...

`engine` always points at the CURRENT group's file. The current group is set per request by the sign-in
middleware (app/auth.py) and per group by the background loops, using  with use_group(group_id): ...
So the rest of the code keeps writing  Session(engine)  as before and automatically uses the right file.
"""
import os
import re
import sqlite3
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from sqlalchemy.pool import NullPool
from sqlmodel import Session, SQLModel, create_engine

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

DB_PATH = BACKEND_DIR / "saaya.db"          # registry
GROUPS_DIR = BACKEND_DIR / "groups"          # one file per group
REGISTRY_TABLES = ("caregroup", "device", "doctorlink")

current_group: ContextVar[Optional[str]] = ContextVar("saaya_group", default=None)
_GROUP_ID = re.compile(r"^[a-z0-9]{6,32}$")


def group_db_path(group_id: str) -> Path:
    if not _GROUP_ID.match(group_id or ""):
        raise ValueError(f"bad group id {group_id!r}")
    return GROUPS_DIR / f"{group_id}.db"


def _connect_current_group():
    gid = current_group.get()
    if not gid:
        raise RuntimeError("No care group selected for this request (sign in first)")
    return sqlite3.connect(group_db_path(gid), check_same_thread=False)


# The current group's database (a new connection per session, to the file of the group in context).
engine = create_engine("sqlite://", creator=_connect_current_group, poolclass=NullPool)
# The registry (groups, devices, doctor links).
registry_engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})


@contextmanager
def use_group(group_id: str):
    """Run the code inside with this group's database (and live updates, band queue, ...)."""
    token = current_group.set(group_id)
    try:
        yield
    finally:
        current_group.reset(token)


def _group_tables():
    return [t for t in SQLModel.metadata.sorted_tables if t.name not in REGISTRY_TABLES]


def _registry_tables():
    return [t for t in SQLModel.metadata.sorted_tables if t.name in REGISTRY_TABLES]


def create_group_db(group_id: str) -> None:
    """Create (or update with new tables) one group's database file."""
    from . import models  # noqa: F401  (register tables)
    GROUPS_DIR.mkdir(exist_ok=True)
    group_db_path(group_id)  # validates the id
    with use_group(group_id):
        SQLModel.metadata.create_all(engine, tables=_group_tables())


def create_db() -> None:
    """Startup: the registry, then every group's file (new tables only)."""
    from . import models  # noqa: F401  (register tables)
    SQLModel.metadata.create_all(registry_engine, tables=_registry_tables())
    for gid in all_group_ids():
        create_group_db(gid)


def all_group_ids() -> list:
    from .models import CareGroup
    from sqlmodel import select
    with Session(registry_engine) as s:
        return [g.id for g in s.exec(select(CareGroup).order_by(CareGroup.created_at)).all()]


def main_group_id() -> Optional[str]:
    """The group the band (without a key) and Telegram belong to: MAIN_GROUP in .env (invite code or id),
    else the oldest group."""
    from .models import CareGroup
    from sqlmodel import select
    want = os.getenv("MAIN_GROUP", "").strip().upper().replace("-", "")
    with Session(registry_engine) as s:
        if want:
            for g in s.exec(select(CareGroup)).all():
                if g.code == want or g.id.upper() == want:
                    return g.id
        first = s.exec(select(CareGroup).order_by(CareGroup.created_at)).first()
        return first.id if first else None


def get_session():
    """FastAPI dependency: a session on the current group's database."""
    with Session(engine) as session:
        yield session


def get_registry():
    """FastAPI dependency: a session on the registry."""
    with Session(registry_engine) as session:
        yield session


def esc_step_seconds() -> int:
    return int(os.getenv("ESC_STEP_SECONDS", "20"))


def loop_seconds() -> int:
    return int(os.getenv("LOOP_SECONDS", "3"))
