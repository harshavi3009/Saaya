"""Database tables. Shapes follow docs/CONTRACT.md. Times are local ISO strings (no timezone)."""
from typing import Optional

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Person(SQLModel, table=True):
    id: str = Field(primary_key=True)
    name: str
    role: str  # admin | member | caretaker | elder  (the elder's id is always "ma"; "removed" = left the group)
    phone: Optional[str] = None


class ElderProfile(SQLModel, table=True):
    elder_id: str = Field(primary_key=True)
    age: int = 0
    blood_group: Optional[str] = None
    allergies: list = Field(default_factory=list, sa_column=Column(JSON))
    conditions_note: Optional[str] = None
    contacts: list = Field(default_factory=list, sa_column=Column(JSON))


class Task(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    kind: str = "other"  # medicine|meal|walk|check|appointment|chore|bill|other
    due_at: str
    repeat: str = "none"  # none|daily|weekly
    assignee_id: Optional[str] = "ma"
    status: str = "pending"  # pending|reminding|done|missed|cancelled
    esc_step: int = 0
    notes: Optional[str] = None
    photo_url: Optional[str] = None
    done_at: Optional[str] = None
    done_by: Optional[str] = None
    source: str = "manual"  # manual|template|ai


class Shift(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    person_id: str
    start: str
    end: str
    label: str = ""


class Swap(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shift_id: int
    from_id: str
    to_id: Optional[str] = None
    status: str = "open"  # open|accepted|cancelled


class Handover(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shift_id: int
    from_id: str
    to_id: str
    summary: dict = Field(default_factory=dict, sa_column=Column(JSON))
    status: str = "waiting"  # waiting|acknowledged|overdue
    created_at: str
    ack_at: Optional[str] = None


class Event(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    at: str
    type: str
    source: str = "system"  # app|elder|band|ai|system|telegram
    actor_id: Optional[str] = None
    task_id: Optional[int] = None
    data: dict = Field(default_factory=dict, sa_column=Column(JSON))


# ---------------------------------------------------------------- registry tables (backend/saaya.db)
class CareGroup(SQLModel, table=True):
    """One family / care circle. Its data lives in backend/groups/<id>.db."""
    id: str = Field(primary_key=True)          # random, lowercase letters + digits
    name: str
    code: str = Field(index=True, unique=True)  # invite code, e.g. "K7P4QX" (shown as K7P-4QX)
    band_key: str                               # the band sends this as X-Band-Key
    created_at: str


class Device(SQLModel, table=True):
    """A phone or browser enrolled in a group. Only a hash of its token is stored.
    status: pending (asked to join, waiting for the admin) | active | rejected."""
    id: Optional[int] = Field(default=None, primary_key=True)
    token_hash: str = Field(index=True, unique=True)
    group_id: str = Field(index=True)
    name: str                                   # the name typed when joining
    status: str = "pending"
    person_id: Optional[str] = None             # set when the admin approves
    created_at: str
    last_seen: Optional[str] = None


class DoctorLink(SQLModel, table=True):
    """A time-limited doctor link (registry, because the doctor page has no sign-in). Only a hash of the token."""
    token_hash: str = Field(primary_key=True)
    group_id: str
    elder_id: str
    created_by: str
    created_at: str
    expires_at: str


class AuditLog(SQLModel, table=True):
    """Security log of one group (joins, approvals, emergency card / doctor link views...). Kept on demo reset."""
    id: Optional[int] = Field(default=None, primary_key=True)
    at: str
    action: str            # group.created | join.requested | join.approved | join.rejected | role.changed | ...
    actor_id: Optional[str] = None
    ip: Optional[str] = None
    detail: str = ""


def to_dict(obj) -> dict:
    """Row -> plain dict that matches the contract shape."""
    return obj.model_dump()
