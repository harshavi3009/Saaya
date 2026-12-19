"""Band queue: band_id -> list of tap patterns waiting to be fetched by the ESP32."""
from collections import defaultdict, deque
from typing import Optional

queues: dict = defaultdict(deque)
known_bands: set = {"band-1"}  # patterns without a target go to every known band


def touch(band_id: str) -> None:
    known_bands.add(band_id)
    queues[band_id]  # make sure it exists


def queue_pattern(pattern: str, band_id: Optional[str] = None) -> None:
    targets = [band_id] if band_id else list(known_bands)
    for b in targets:
        touch(b)
        queues[b].append(pattern)


def pop_next(band_id: str) -> Optional[str]:
    touch(band_id)
    q = queues[band_id]
    return q.popleft() if q else None


def clear() -> None:
    for q in queues.values():
        q.clear()
