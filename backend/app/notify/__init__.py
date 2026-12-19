"""
Saaya notification module.
Exports send(person_id, text) -> bool for Telegram notifications.
"""

from .telegram import send, send_alert, send_digest, send_handover

__all__ = ["send", "send_alert", "send_digest", "send_handover"]