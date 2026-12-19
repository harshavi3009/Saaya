"""AI module. Exposes write_handover for Rishi's handover flow."""
from typing import Dict
from sqlmodel import Session


def write_handover(session: Session, shift_id: int) -> Dict:
    """
    Stub for write_handover - returns a HandoverSummary dict.
    Never raises; falls back to a plain list.
    """
    # In the future, this will call the real AI. For now, return stub.
    return {
        "text": "Rohan's morning shift went well. Ma took her BP tablet at 8:05 and had breakfast at 8:30. The 10 AM walk was skipped due to rain. Priya is on duty next at 2 PM.",
        "done": ["BP tablet (8:05)", "Breakfast (8:30)", "Sugar check (9:15)"],
        "missed": ["Morning walk (10:00)"],
        "pending": ["Lunch (13:00)", "Evening BP tablet (20:00)"],
        "upcoming": ["Dinner (19:30)", "Night meds (21:00)"],
        "provider": "cache"
    }


__all__ = ["write_handover"]
