"""
Telegram notification sender for Saaya (T2, owner: Tanishka).

send(person_id, text) -> bool. Never raises: logs the problem and returns False.
Settings (backend/.env):
  TELEGRAM_BOT_TOKEN=123:abc
  TELEGRAM_CHAT_IDS=rohan=12345,priya=67890
Test from backend/:  python -m app.notify.telegram rohan "Test message"
"""
import logging
import os
from typing import Dict, Optional

import httpx

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 5
LEVEL_EMOJI = {0: "🔔", 1: "🔔", 2: "⚠️", 3: "🚨", 4: "🚨🚨"}


def _config() -> tuple:
    """(token, {person_id: chat_id}) read from the environment each call, so .env changes need no restart."""
    try:
        from ..db import BACKEND_DIR  # loads backend/.env
        from dotenv import load_dotenv
        load_dotenv(BACKEND_DIR / ".env")
    except Exception:
        pass
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    chats: Dict[str, str] = {}
    for pair in os.getenv("TELEGRAM_CHAT_IDS", "").split(","):
        if "=" in pair:
            pid, chat = pair.split("=", 1)
            if pid.strip() and chat.strip():
                chats[pid.strip()] = chat.strip()
    return token, chats


def send(person_id: str, text: str) -> bool:
    """Send a plain-text Telegram message to a person. True if Telegram accepted it."""
    try:
        token, chats = _config()
        if not token:
            logger.warning("TELEGRAM_BOT_TOKEN not set; skipping Telegram")
            return False
        # TELEGRAM_CHAT_IDS uses person ids, and every care group has its own people ("priya" can exist in
        # two groups), so Telegram only ever serves the main group (MAIN_GROUP in .env, else the oldest group).
        from ..db import current_group, main_group_id
        if current_group.get() != main_group_id():
            return False
        chat_id = chats.get(person_id)
        if not chat_id:
            logger.warning("No Telegram chat id for %s (add it to TELEGRAM_CHAT_IDS)", person_id)
            return False
        # plain text on purpose: with HTML mode a "<" or "&" in the text makes Telegram reject the message
        resp = httpx.post(f"https://api.telegram.org/bot{token}/sendMessage",
                          json={"chat_id": chat_id, "text": text[:4000]}, timeout=TIMEOUT_SECONDS)
        if resp.status_code != 200:
            logger.error("Telegram send to %s failed: HTTP %s %s", person_id, resp.status_code, resp.text[:200])
            return False
        return True
    except Exception as e:  # never raise to the caller
        logger.error("Telegram send to %s failed: %s", person_id, e)
        return False


def send_alert(person_id: str, title: str, body: str, task_id: Optional[int] = None, level: int = 2) -> bool:
    """Escalation alert with an emoji for the ladder level (0-4)."""
    # T8 (reply "done" in Telegram) can add "Reply done when sorted." here once the bridge exists
    return send(person_id, f"{LEVEL_EMOJI.get(level, '⚠️')} {title}\n{body}")


def send_digest(person_id: str, digest_text: str) -> bool:
    """Nightly digest (T9)."""
    return send(person_id, f"📋 Today with Ma\n\n{digest_text}")


def send_handover(person_id: str, summary_text: str) -> bool:
    """Shift handover note."""
    return send(person_id, f"🤝 Shift handover\n\n{summary_text}")


if __name__ == "__main__":
    import sys
    logging.basicConfig(level=logging.INFO)
    if len(sys.argv) > 2:
        print("Sent" if send(sys.argv[1], " ".join(sys.argv[2:])) else "Not sent (see the log above)")
    else:
        print('Usage (from backend/): python -m app.notify.telegram rohan "Test message"')
