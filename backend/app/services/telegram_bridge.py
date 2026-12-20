"""Telegram bridge (T8): polls getUpdates; a family member replying "done" marks the task that is
currently escalating to them as done (source "telegram"), through the same service as the Done endpoint.
Runs as a background task in the app lifespan. Never raises, never blocks the event loop.
"""
import asyncio
import logging
import os
from typing import Optional

import httpx
from sqlmodel import Session, select

from ..db import engine, main_group_id, use_group
from ..models import Event, Task
from . import tasks as tasks_svc

logger = logging.getLogger(__name__)

DONE_WORDS = {"done", "✅ done", "done ✅", "✅", "डन", "पूरा", "हो गया"}
_last_update_id = 0


def _token() -> str:
    return os.getenv("TELEGRAM_BOT_TOKEN", "").strip()


def person_for_chat(chat_id) -> Optional[str]:
    """Map a Telegram chat id to a person id using TELEGRAM_CHAT_IDS (rohan=123,priya=456)."""
    for pair in os.getenv("TELEGRAM_CHAT_IDS", "").split(","):
        if "=" in pair:
            pid, cid = pair.split("=", 1)
            if cid.strip() == str(chat_id):
                return pid.strip()
    return None


def _reply(person_id: str, text: str) -> None:
    try:
        from ..notify import send
        send(person_id, text)
    except Exception as e:
        logger.warning("Telegram reply failed: %s", e)


def find_task_for(session: Session, person_id: str) -> Optional[Task]:
    """The open task most recently escalated to this person; else any task currently reminding."""
    events = session.exec(select(Event).where(Event.type == "task.escalated").order_by(Event.id.desc()).limit(50)).all()
    for ev in events:
        if person_id in (ev.data or {}).get("to", []) and ev.task_id:
            task = session.get(Task, ev.task_id)
            if task and task.status in ("reminding", "missed"):
                return task
    return session.exec(select(Task).where(Task.status == "reminding").order_by(Task.due_at)).first()


def handle_done(person_id: str) -> str:
    """Blocking DB work; call via asyncio.to_thread. Returns the reply text."""
    with Session(engine) as session:
        task = find_task_for(session, person_id)
        if not task:
            return "Nothing is waiting to be marked done right now."
        title = task.title
        tasks_svc.mark_done(session, task.id, person_id, "telegram")
    return f"✅ Marked {title} as done. Thank you!"


async def process_update(update: dict) -> None:
    message = update.get("message") or update.get("edited_message") or {}
    chat_id = (message.get("chat") or {}).get("id")
    text = (message.get("text") or "").strip().lower()
    if not chat_id or not text:
        return
    person_id = person_for_chat(chat_id)
    if not person_id:
        logger.warning("Telegram message from unknown chat id %s", chat_id)
        return
    if text in DONE_WORDS:
        reply = await asyncio.to_thread(handle_done, person_id)
    elif text in ("help", "?", "/help", "/start"):
        reply = "Saaya bot: reply \"done\" to mark the task you were alerted about as done."
    else:
        return
    await asyncio.to_thread(_reply, person_id, reply)


async def poll_once(client: httpx.AsyncClient) -> None:
    global _last_update_id
    resp = await client.get(f"https://api.telegram.org/bot{_token()}/getUpdates",
                            params={"offset": _last_update_id + 1, "timeout": 20})
    resp.raise_for_status()
    for update in resp.json().get("result", []):
        _last_update_id = max(_last_update_id, update["update_id"])  # advance first: never reprocess
        try:
            gid = main_group_id()      # Telegram belongs to the main group only
            if not gid:
                continue
            with use_group(gid):
                await process_update(update)
        except Exception:
            logger.exception("Telegram update failed")


async def run_telegram_bridge() -> None:
    if not _token():
        logger.info("No TELEGRAM_BOT_TOKEN set; Telegram bridge not started")
        return
    logger.info("Telegram bridge started")
    async with httpx.AsyncClient(timeout=35) as client:
        while True:
            try:
                await poll_once(client)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.error("Telegram getUpdates failed: %s", e)
                await asyncio.sleep(5)
            else:
                await asyncio.sleep(1)
