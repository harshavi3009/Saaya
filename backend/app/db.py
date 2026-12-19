"""Database engine and session helpers (SQLite file backend/saaya.db)."""
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlmodel import Session, SQLModel, create_engine

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

DB_PATH = BACKEND_DIR / "saaya.db"
engine = create_engine(
    f"sqlite:///{DB_PATH}",
    connect_args={"check_same_thread": False},
)


def create_db() -> None:
    from . import models  # noqa: F401  (register tables)
    SQLModel.metadata.create_all(engine)


def get_session():
    """FastAPI dependency."""
    with Session(engine) as session:
        yield session


def esc_step_seconds() -> int:
    return int(os.getenv("ESC_STEP_SECONDS", "20"))


def loop_seconds() -> int:
    return int(os.getenv("LOOP_SECONDS", "3"))
