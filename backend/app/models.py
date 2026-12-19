"""Database tables. Shapes follow docs/CONTRACT.md. Times are local ISO strings (no timezone)."""
from typing import Optional

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Person(SQLModel, table=True):
    id: str = Field(primary_key=True)
    name: str
    role: str  # elder | lead | caregiver | helper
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


class DoctorLink(SQLModel, table=True):
    """A time-limited doctor link. Only a hash of the token is stored. Kept on demo reset."""
    token_hash: str = Field(primary_key=True)
    elder_id: str
    created_by: str
    created_at: str
    expires_at: str


class AuditLog(SQLModel, table=True):
    """Security log (sign-ins, emergency card / doctor link views...). Separate from the care log. Kept on demo reset."""
    id: Optional[int] = Field(default=None, primary_key=True)
    at: str
    action: str            # auth.login | auth.login_failed | auth.logout | emergency.viewed | doctor_link.created | ...
    actor_id: Optional[str] = None
    ip: Optional[str] = None
    detail: str = ""


class AuthSession(SQLModel, table=True):
    """A signed-in phone. Only a hash of the token is stored. Kept on demo reset."""
    token_hash: str = Field(primary_key=True)
    person_id: str
    created_at: str
    expires_at: str


def to_dict(obj) -> dict:
    """Row -> plain dict that matches the contract shape."""
    return obj.model_dump()
