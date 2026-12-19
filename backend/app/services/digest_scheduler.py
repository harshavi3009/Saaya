"""
Nightly Digest Scheduler - sends daily digest to caregivers at 21:00.
"""

import asyncio
import logging
import os
from datetime import datetime, timedelta
from typing import List

from ..db import get_session
from ..models import Person, Task, Event
from ..notify import send_digest
from . import handover  # uses write_handover

logger = logging.getLogger(__name__)


async def generate_nightly_digest() -> str:
    """Generate the nightly digest text using AI handover logic."""
    session = next(get_session())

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
        f"📋 <b>Nightly Digest - {datetime.now().strftime('%A, %d %b %Y')}</b>",
        "",
        f"✅ <b>Done ({len(done)})</b>",
    ]
    for t in done[:10]:
        lines.append(f"  • {t.title} ({t.due_at[11:16]})")

    lines.append("")
    lines.append(f"❌ <b>Missed ({len(missed)})</b>")
    for t in missed[:10]:
        lines.append(f"  • {t.title} ({t.due_at[11:16]})")

    lines.append("")
    lines.append(f"⏳ <b>Pending ({len(pending)})</b>")
    for t in pending[:10]:
        lines.append(f"  • {t.title} ({t.due_at[11:16]})")

    return "\n".join(lines)


async def send_nightly_digest():
    """Send nightly digest to all caregivers and lead."""
    try:
        digest_text = await generate_nightly_digest()

        # Send to lead and caregivers
        recipients = ["rohan", "priya", "amit"]  # lead + caregivers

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