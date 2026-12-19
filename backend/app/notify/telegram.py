"""
Telegram notification sender for Saaya.
Provides send(person_id, text) -> bool function.
Never raises exceptions; logs errors and returns False.
"""

import os
import logging
import requests
from typing import Dict, Optional

logger = logging.getLogger(__name__)

# Person ID -> Telegram chat_id mapping
# In production, this would be in the database. For demo, we use env var or config.
# Format: "ma=123456,rohan=234567,priya=345678,amit=456789,meena=567890"
_CHAT_ID_MAP: Dict[str, int] = {}
_BOT_TOKEN: Optional[str] = None


def _load_config() -> None:
    """Load bot token and chat ID map from environment."""
    global _BOT_TOKEN, _CHAT_ID_MAP
    
    if _BOT_TOKEN is not None:
        return  # Already loaded
    
    _BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
    
    # Parse chat ID map from env var
    chat_map_str = os.getenv("TELEGRAM_CHAT_IDS", "")
    for pair in chat_map_str.split(","):
        pair = pair.strip()
        if "=" in pair:
            person_id, chat_id = pair.split("=", 1)
            try:
                _CHAT_ID_MAP[person_id.strip()] = int(chat_id.strip())
            except ValueError:
                logger.warning(f"Invalid chat ID for {person_id}: {chat_id}")


def send(person_id: str, text: str) -> bool:
    """
    Send a Telegram message to a person.
    
    Args:
        person_id: One of 'ma', 'rohan', 'priya', 'amit', 'meena'
        text: Message text to send
        
    Returns:
        True if sent successfully, False otherwise
    """
    _load_config()
    
    if not _BOT_TOKEN:
        logger.warning("TELEGRAM_BOT_TOKEN not set; skipping send")
        return False
    
    chat_id = _CHAT_ID_MAP.get(person_id)
    if not chat_id:
        logger.warning(f"No Telegram chat_id mapped for person_id: {person_id}")
        return False
    
    url = f"https://api.telegram.org/bot{_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
    }
    
    try:
        resp = requests.post(url, json=payload, timeout=10)
        resp.raise_for_status()
        logger.info(f"Telegram sent to {person_id} ({chat_id})")
        return True
    except requests.RequestException as e:
        logger.error(f"Telegram send failed for {person_id}: {e}")
        return False


def send_alert(person_id: str, title: str, body: str, task_id: Optional[int] = None) -> bool:
    """
    Send a formatted alert message (used by escalation ladder).
    
    Args:
        person_id: Recipient person ID
        title: Alert title
        body: Alert body
        task_id: Optional task ID for context
        
    Returns:
        True if sent successfully
    """
    emoji_map = {
        0: "🔔",
        1: "🔔",
        2: "⚠️",
        3: "🚨",
        4: "🚨🚨",
    }
    # Default to warning emoji
    emoji = emoji_map.get(2, "⚠️")
    
    text = f"{emoji} <b>{title}</b>\n{body}"
    if task_id:
        text += f"\n\nTask ID: {task_id}"
    
    return send(person_id, text)


def send_digest(person_id: str, digest_text: str) -> bool:
    """Send nightly digest to a person."""
    text = f"📋 <b>Nightly Digest</b>\n\n{digest_text}"
    return send(person_id, text)


def send_handover(person_id: str, summary_text: str) -> bool:
    """Send handover summary to a person."""
    text = f"🤝 <b>Shift Handover</b>\n\n{summary_text}"
    return send(person_id, text)


# For testing
if __name__ == "__main__":
    import sys
    logging.basicConfig(level=logging.INFO)
    
    if len(sys.argv) > 2:
        person = sys.argv[1]
        msg = " ".join(sys.argv[2:])
        result = send(person, msg)
        print(f"Send result: {result}")
    else:
        print("Usage: python -m backend.app.notify.telegram <person_id> <message>")
        print("Example: python -m backend.app.notify.telegram rohan \"Test message\"")