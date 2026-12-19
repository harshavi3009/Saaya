"""R6: band endpoints."""
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from ..services import band
from ..services.live import log_event

router = APIRouter(prefix="/api")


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
        data = {"rssi": body.rssi}
    elif kind == "obstacle":
        data = {"distance_cm": body.distance_cm}
    elif kind == "drop":
        data = {"distance_cm": body.distance_cm, "baseline_cm": body.baseline_cm}
    log_event(f"band.{kind}", "band", data={**data, "band_id": body.band_id})
    return {"ok": True}


@router.get("/band/{band_id}/next")
def band_next(band_id: str):
    return {"pattern": band.pop_next(band_id)}
