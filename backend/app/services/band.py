"""Band queue: (group, band_id) -> list of tap patterns waiting to be fetched by the ESP32.
Each care group has its own bands (the band says which group with its X-Band-Key, see app/auth.py).

"Medicine buzz only" (a switch under the demo buttons): when it is on, the band only taps for medicine
reminders (so also "Meds now"). Done / SOS taps and reminders for other tasks are skipped, and the band
is told (in GET /next) to skip its own drop/obstacle taps too. Saved per group in groups/band_modes.json."""
import json
from collections import defaultdict, deque
from typing import Optional

from ..db import GROUPS_DIR, current_group

MODES_FILE = GROUPS_DIR / "band_modes.json"   # {group id: {"medicine_only": true}}

queues: dict = defaultdict(deque)       # (group id, band id) -> patterns
known_bands: dict = defaultdict(lambda: {"band-1"})  # group id -> band ids (patterns without a target go to all)


def touch(band_id: str) -> None:
    gid = current_group.get()
    known_bands[gid].add(band_id)
    queues[(gid, band_id)]  # make sure it exists


def _modes() -> dict:
    try:
        return json.loads(MODES_FILE.read_text())
    except (OSError, ValueError):
        return {}


def medicine_only() -> bool:
    """Is "medicine buzz only" on for the current group?"""
    return bool(_modes().get(current_group.get(), {}).get("medicine_only", False))


def set_medicine_only(on: bool) -> None:
    modes = _modes()
    modes.setdefault(current_group.get(), {})["medicine_only"] = bool(on)
    GROUPS_DIR.mkdir(exist_ok=True)
    tmp = MODES_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(modes, indent=1))
    tmp.replace(MODES_FILE)


def queue_pattern(pattern: str, band_id: Optional[str] = None, medicine: bool = False) -> None:
    """medicine=True: this is a medicine reminder, so it still taps when "medicine buzz only" is on."""
    if not medicine and medicine_only():
        return
    gid = current_group.get()
    targets = [band_id] if band_id else list(known_bands[gid])
    for b in targets:
        touch(b)
        queues[(gid, b)].append(pattern)


def pop_next(band_id: str) -> Optional[str]:
    touch(band_id)
    q = queues[(current_group.get(), band_id)]
    return q.popleft() if q else None


def clear() -> None:
    """Empty the current group's band queues (demo reset)."""
    gid = current_group.get()
    for (g, _), q in queues.items():
        if g == gid:
            q.clear()
