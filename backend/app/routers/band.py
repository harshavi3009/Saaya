"""R6: band endpoints."""
import time
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from ..db import current_group
from ..services import band
from ..services.live import log_event

router = APIRouter(prefix="/api")

# The band sends a heartbeat every 10 s. Logging each one would fill the Alerts feed (it shows the newest 50
# events) with "Band online" within minutes, so only log it when the band comes back after being silent.
HEARTBEAT_QUIET_S = 60
last_heard: dict = {}  # (group id, band_id) -> time.monotonic() of the last heartbeat


class BandEvent(BaseModel):
    band_id: str = "band-1"
    type: str
    distance_cm: Optional[float] = None
    baseline_cm: Optional[float] = None
    rssi: Optional[int] = None


@router.post("/band/event")
def band_event(body: BandEvent):
    band.touch(body.band_id)
    kind = body.type.removeprefix("band.")
    data: dict = {}
    if kind == "heartbeat":
        now = time.monotonic()
        key = (current_group.get(), body.band_id)
        was_quiet = now - last_heard.get(key, -HEARTBEAT_QUIET_S - 1) > HEARTBEAT_QUIET_S
        last_heard[key] = now
        if not was_quiet:
            return {"ok": True}
        data = {"rssi": body.rssi}
    elif kind == "obstacle":
        data = {"distance_cm": body.distance_cm}
    elif kind == "drop":
        data = {"distance_cm": body.distance_cm, "baseline_cm": body.baseline_cm}
    log_event(f"band.{kind}", "band", data={**data, "band_id": body.band_id})
    return {"ok": True}


@router.get("/band/{band_id}/next")
def band_next(band_id: str):
    # medicine_only: the band skips its own drop/obstacle taps while this is true
    return {"pattern": band.pop_next(band_id), "medicine_only": band.medicine_only()}
