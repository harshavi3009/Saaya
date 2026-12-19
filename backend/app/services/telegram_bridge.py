"""
Telegram Bridge - polls getUpdates for replies like "done" and marks tasks as done.
Runs as a background task in the FastAPI lifespan.
"""

import asyncio
import logging
import os
import requests
from datetime import datetime
from typing import Optional

from ..db import get_session
from ..models import Task, Event, Person, to_dict
from ..services.live import broadcast, log_event
from ..notify import send

logger = logging.getLogger(__name__)

_BOT_TOKEN: Optional[str] = None
_LAST_UPDATE_ID: int = 0


def _load_bot_token() -> Optional[str]:
    global _BOT_TOKEN
    if _BOT_TOKEN is None:
        _BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
    return _BOT_TOKEN


async def poll_telegram_updates():
    """Poll Telegram for new messages and process 'done' replies."""
    token = _load_bot_token()
    if not token:
        logger.info("No TELEGRAM_BOT_TOKEN set; telegram bridge disabled")
        return

    url = f"https://api.telegram.org/bot{token}/getUpdates"
    params = {"offset": _LAST_UPDATE_ID + 1, "timeout": 30}

    try:
        resp = requests.get(url, params=params, timeout=35)
        resp.raise_for_status()
        data = resp.json()

        for update in data.get("result", []):
            _LAST_UPDATE_ID = max(_LAST_UPDATE_ID, update["update_id"])
            await process_update(update)

    except requests.RequestException as e:
        logger.error(f"Telegram getUpdates failed: {e}")
    except Exception as e:
        logger.error(f"Telegram bridge error: {e}")


async def process_update(update: dict):
    """Process a single Telegram update."""
    message = update.get("message") or update.get("edited_message")
    if not message:
        return

    chat_id = message.get("chat", {}).get("id")
    text = message.get("text", "").strip().lower()

    if not chat_id or not text:
        return

    # Find person by chat_id
    person_id = get_person_by_chat_id(chat_id)
    if not person_id:
        logger.warning(f"Unknown chat_id: {chat_id}")
        return

    # Handle "done" reply
    if text in ("done", "✅ done", "done ✅", "डन", "पूरा"):
        await handle_done_reply(person_id)
    elif text in ("help", "?", "commands"):
        await send_help(person_id)


def get_person_by_chat_id(chat_id: int) -> Optional[str]:
    """Map chat_id to person_id using TELEGRAM_CHAT_IDS env var."""
    chat_map_str = os.getenv("TELEGRAM_CHAT_IDS", "")
    for pair in chat_map_str.split(","):
        pair = pair.strip()
        if "=" in pair:
            person_id, cid = pair.split("=", 1)
            try:
                if int(cid.strip()) == chat_id:
                    return person_id.strip()
            except ValueError:
                pass
    return None


async def handle_done_reply(person_id: str):
    """Handle a 'done' reply from a caregiver - mark the task escalating to them as done."""
    from sqlmodel import Session, select

    session = next(get_session())

    # Find the task currently in reminding/escalated state assigned to this person
    # Priority: reminding -> escalated step 2+ to this person
    tasks = session.exec(select(Task).where(
        Task.assignee_id == person_id,
        Task.status.in_(["reminding", "pending"])
    ).order_by(Task.due_at)).all()

    if not tasks:
        # No pending tasks for this person
        await send(person_id, "No pending tasks to mark done.")
        return

    # Mark the earliest due task as done
    task = tasks[0]
    task.status = "done"
    task.done_at = datetime.now().isoformat()
    task.done_by = person_id
    session.add(task)
    session.commit()

    # Log event
    log_event("task.done", "telegram", actor_id=person_id, task_id=task.id, data={"by": person_id, "source": "telegram"})

    # Broadcast update
    broadcast({"kind": "task", "task": to_dict(task)})

    # Stop escalation for this task (handled by escalation loop checking status)
    await send(person_id, f"✅ Marked <b>{task.title}</b> as done via Telegram.")


async def send_help(person_id: str):
    """Send help message with available commands."""
    await send(person_id, "🤖 <b>Saaya Bot Commands</b>\n\n"
                         "• <b>done</b> - Mark current task as done\n"
                         "• <b>help</b> - Show this message")


async def run_telegram_bridge():
    """Main loop for telegram bridge - runs in background."""
    logger.info("Starting Telegram bridge...")
    while True:
        await poll_telegram_updates()
        await asyncio.sleep(2)  # Small delay between polls


# For manual testing
if __name__ == "__main__":
    import sys
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_telegram_bridge())