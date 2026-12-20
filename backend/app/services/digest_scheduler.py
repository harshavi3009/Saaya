"""
Nightly Digest Scheduler - sends daily digest to caregivers at 21:00.
"""

import asyncio
import logging
import os
from datetime import datetime, timedelta
from typing import List

from sqlmodel import Session, select

from ..db import engine, main_group_id, use_group
from ..models import Person, Task, Event
from ..notify import send_digest

logger = logging.getLogger(__name__)


async def generate_nightly_digest() -> str:
    """Generate the nightly digest text using AI handover logic."""
    with Session(engine) as session:
        return _build_digest(session)


def _build_digest(session) -> str:
    # Get today's tasks
    today = datetime.now().date().isoformat()
    tasks = session.exec(select(Task).where(Task.due_at.startswith(today))).all()

    done = [t for t in tasks if t.status == "done"]
    missed = [t for t in tasks if t.status == "missed"]
    pending = [t for t in tasks if t.status in ("pending", "reminding")]

    # Get events for today
    events = session.exec(select(Event).where(Event.at.startswith(today))).all()

    # Build digest text
    lines = [
        f"📋 Nightly Digest - {datetime.now().strftime('%A, %d %b %Y')}",
        "",
        f"✅ Done ({len(done)})",
    ]
    for t in done[:10]:
        lines.append(f"  • {t.title} ({t.due_at[11:16]})")

    lines.append("")
    lines.append(f"❌ Missed ({len(missed)})")
    for t in missed[:10]:
        lines.append(f"  • {t.title} ({t.due_at[11:16]})")

    lines.append("")
    lines.append(f"⏳ Pending ({len(pending)})")
    for t in pending[:10]:
        lines.append(f"  • {t.title} ({t.due_at[11:16]})")

    return "\n".join(lines)


async def send_nightly_digest():
    """Send nightly digest to all caregivers and lead."""
    gid = main_group_id()   # Telegram belongs to the main group only
    if not gid:
        return
    with use_group(gid):
        await _send_digest_for_group()


async def _send_digest_for_group():
    try:
        digest_text = await generate_nightly_digest()

        # Send to the family (admin + members), never the elder or the caretaker
        with Session(engine) as session:
            recipients = [p.id for p in session.exec(select(Person)).all() if p.role in ("admin", "member")]

        for person_id in recipients:
            try:
                send_digest(person_id, digest_text)
                logger.info(f"Nightly digest sent to {person_id}")
            except Exception as e:
                logger.error(f"Failed to send digest to {person_id}: {e}")

    except Exception as e:
        logger.error(f"Nightly digest generation failed: {e}")


async def run_digest_scheduler():
    """Run the digest scheduler - checks every minute if it's 21:00."""
    logger.info("Starting nightly digest scheduler...")
    last_sent_date = None

    while True:
        try:
            now = datetime.now()
            # Check if it's 21:00 (9 PM) and we haven't sent today
            if now.hour == 21 and now.minute == 0:
                today = now.date()
                if last_sent_date != today:
                    await send_nightly_digest()
                    last_sent_date = today

            await asyncio.sleep(30)  # Check every 30 seconds
        except Exception as e:
            logger.error(f"Digest scheduler error: {e}")
            await asyncio.sleep(60)


# Demo function to trigger digest manually
async def trigger_digest_now():
    """Trigger nightly digest immediately (for demo)."""
    await send_nightly_digest()


# For manual testing
if __name__ == "__main__":
    import sys
    logging.basicConfig(level=logging.INFO)
    asyncio.run(trigger_digest_now())