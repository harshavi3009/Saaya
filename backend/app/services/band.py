"""Band queue: (group, band_id) -> list of tap patterns waiting to be fetched by the ESP32.
Each care group has its own bands (the band says which group with its X-Band-Key, see app/auth.py)."""
from collections import defaultdict, deque
from typing import Optional

from ..db import current_group

queues: dict = defaultdict(deque)       # (group id, band id) -> patterns
known_bands: dict = defaultdict(lambda: {"band-1"})  # group id -> band ids (patterns without a target go to all)


def touch(band_id: str) -> None:
    gid = current_group.get()
    known_bands[gid].add(band_id)
    queues[(gid, band_id)]  # make sure it exists


def queue_pattern(pattern: str, band_id: Optional[str] = None) -> None:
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
