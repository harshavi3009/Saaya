"""Care groups and device sign-in. No passwords: a phone or browser is ENROLLED in a group once and stays signed in.

How it works
- Create a group:  POST /api/groups {group_name, your_name, demo}  -> you are its admin. The group gets an invite
  code (e.g. K7P-4QX). demo=true loads the Sharma demo family (tasks, shifts, history) into the new group.
- Join a group:    POST /api/groups/join {code, name}  -> a join request; the admin gets an alert.
  The admin accepts it as member, caretaker or elder (POST /api/groups/requests/{id}/approve {role}) or declines it.
- Both answers give the device a token (kept in the browser / app). Requests send  Authorization: Bearer <token>,
  the WebSocket uses  /ws?token=<token>. GET /api/auth/me says if the device is pending, active or declined.
- A device can be enrolled in several groups (one token each); the app remembers them and opens the last one.
- Leaving a group on this device: POST /api/auth/logout.

Roles (hierarchy): admin > member > caretaker; elder is Ma's own phone.
- admin: everything, plus join requests, roles, removing people, new invite code, security log, demo reset.
- member: family. Everything except the admin things above.
- caretaker: paid help. Sees Ma's tasks and their own (and can tick them off); no demo buttons, doctor links,
  task edits, shift planning or group settings.
- elder: only Elder Mode (now/today, mark own task done, SOS). The elder's person id is always "ma".
Nobody can pick or switch their own role; only the admin changes roles.

Every /api request goes through AuthMiddleware, which finds the device's group, switches the database to that group
(app/db.py use_group), checks the role, and makes sure "who did it" fields (by, asked_by, created_by, from_id) are
the signed-in person (filled in when missing). Public on purpose: health, create/join, the emergency card
(/api/emergency/<group id>, for the QR) and doctor links (secret token). The band: X-Band-Key = the group's band key
(shown to the admin); a band without a key belongs to the main group (MAIN_GROUP in .env, else the oldest group).
Limits: body 64 KB (photos 9 MB), text fields 2000 characters, AI 20 requests/min and doctor links 5/hour per person,
create/join 10 per 10 min per IP. Security log per group (GET /api/auth/audit, admin only).
"""
import hashlib
import hmac
import json
import re
import secrets
import time
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from .db import create_group_db, current_group, engine, main_group_id, registry_engine, use_group
from .models import AuditLog, CareGroup, Device, ElderProfile, Person

ROLES = ("admin", "member", "caretaker", "elder")
ELDER_ID = "ma"
IDENTITY_FIELDS = ("by", "asked_by", "created_by", "from_id")
# which "who did it" field each endpoint uses: filled in with the signed-in person when missing
FILL = [
    ("POST", re.compile(r"^/api/tasks/\d+/done$"), "by"),
    ("POST", re.compile(r"^/api/sos$"), "by"),
    ("POST", re.compile(r"^/api/handovers/\d+/ack$"), "by"),
    ("POST", re.compile(r"^/api/swaps/\d+/accept$"), "by"),
    ("POST", re.compile(r"^/api/swaps$"), "from_id"),
    ("POST", re.compile(r"^/api/tasks$"), "created_by"),
    ("POST", re.compile(r"^/api/doctor-links$"), "created_by"),
    ("POST", re.compile(r"^/api/ai/ask$"), "asked_by"),
    ("POST", re.compile(r"^/api/ai/voice-task$"), "by"),
]

PUBLIC = [
    ("GET", re.compile(r"^/api/health$")),
    ("POST", re.compile(r"^/api/groups$")),
    ("POST", re.compile(r"^/api/groups/join$")),
]
EMERGENCY = re.compile(r"^/api/emergency/([a-z0-9]{6,32})$")
DOCTOR = re.compile(r"^/api/doctor/([^/]+)$")
PENDING_ALLOWED = [
    ("GET", re.compile(r"^/api/auth/me$")),
    ("POST", re.compile(r"^/api/auth/logout$")),
]
ELDER_ALLOWED = PENDING_ALLOWED + [
    ("GET", re.compile(r"^/api/elder/(now|today)$")),
    ("POST", re.compile(r"^/api/tasks/\d+/done$")),
    ("POST", re.compile(r"^/api/sos$")),
    ("GET", re.compile(r"^/api/alerts$")),   # "Time for BP tablet" on the elder phone's lock screen
]
ADMIN_ONLY = [
    ("*", re.compile(r"^/api/groups/(requests|members|new-code)")),
    ("GET", re.compile(r"^/api/auth/audit$")),
    ("POST", re.compile(r"^/api/demo/reset$")),
]
CARETAKER_BLOCKED = ADMIN_ONLY + [
    ("*", re.compile(r"^/api/demo/")),
    ("POST", re.compile(r"^/api/doctor-links$")),
    ("PATCH", re.compile(r"^/api/tasks/\d+$")),
    ("POST", re.compile(r"^/api/shifts$")),          # planning the roster is for the family
    ("DELETE", re.compile(r"^/api/shifts/\d+$")),
]

MAX_BODY = 64 * 1024                 # JSON and other bodies
MAX_UPLOAD = 9 * 1024 * 1024         # /api/ai/read-photo (8 MB photo + form overhead)
MAX_TEXT = 2000                      # any single text field in a JSON body
# (method, path, limit, per seconds): counted per signed-in person
RATE_LIMITS = [
    ("*", re.compile(r"^/api/ai/"), 20, 60),
    ("POST", re.compile(r"^/api/doctor-links$"), 5, 3600),
]
JOIN_LIMIT, JOIN_PER = 10, 600       # create/join attempts per IP
CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"   # no 0/O, 1/I/L
_hits: dict = {}                     # (who, rule) -> [timestamps]


# ---------------------------------------------------------------- small helpers
def _now() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _limited(who: str, rule, limit: int, per: int) -> Optional[str]:
    """None if allowed, else a message saying when to try again."""
    now = time.time()
    hits = [t for t in _hits.get((who, rule), []) if t > now - per]
    if len(hits) >= limit:
        _hits[(who, rule)] = hits
        return f"Too many requests. Try again in {int(hits[0] + per - now) + 1} s."
    hits.append(now)
    _hits[(who, rule)] = hits
    return None


def _rate_ok(person_key: str, method: str, path: str) -> Optional[str]:
    for i, (m, rx, limit, per) in enumerate(RATE_LIMITS):
        if (m == "*" or m == method) and rx.match(path):
            wait = _limited(person_key, i, limit, per)
            if wait:
                return wait
    return None


def _too_long(value, limit: int = MAX_TEXT) -> bool:
    if isinstance(value, str):
        return len(value) > limit
    if isinstance(value, dict):
        return any(_too_long(v, limit) for v in value.values())
    if isinstance(value, list):
        return any(_too_long(v, limit) for v in value)
    return False


def pretty_code(code: str) -> str:
    return f"{code[:3]}-{code[3:]}"


def _clean_code(code: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", (code or "").upper())


def _clean_name(name: str) -> str:
    name = re.sub(r"\s+", " ", (name or "").strip())
    if not name:
        raise HTTPException(422, "Please type your name")
    return name[:40]


def client_ip(request_or_scope) -> Optional[str]:
    """Best guess at the caller's IP (Cloudflare / proxy header first, as reported)."""
    scope = request_or_scope.scope if hasattr(request_or_scope, "scope") else request_or_scope
    h = {k.decode().lower(): v.decode() for k, v in scope.get("headers", [])}
    ip = h.get("cf-connecting-ip") or h.get("x-forwarded-for", "").split(",")[0].strip()
    if not ip and scope.get("client"):
        ip = scope["client"][0]
    return ip or None


def audit(action: str, actor_id: Optional[str] = None, detail: str = "", request=None) -> None:
    """One line in the current group's security log. Never raises."""
    try:
        with Session(engine) as s:
            s.add(AuditLog(at=_now(), action=action, actor_id=actor_id,
                           ip=client_ip(request) if request is not None else None, detail=detail[:300]))
            s.commit()
    except Exception as e:  # pragma: no cover
        print(f"[audit] could not write {action}: {e}")


def me(request: Request) -> Optional[str]:
    """The signed-in person id (None on public endpoints and for pending devices)."""
    return getattr(request.state, "person_id", None)


def my_role(request: Request) -> Optional[str]:
    return getattr(request.state, "role", None)


def device_for_token(token: Optional[str]) -> Optional[Device]:
    if not token:
        return None
    with Session(registry_engine) as s:
        return s.exec(select(Device).where(Device.token_hash == _hash(token))).first()


def active_person(device: Device) -> Optional[Person]:
    """The person behind an active device (None if pending/declined/removed)."""
    if device.status != "active" or not device.person_id:
        return None
    with use_group(device.group_id), Session(engine) as s:
        p = s.get(Person, device.person_id)
        return p if p and p.role != "removed" else None


def claimed_people(group_id: str) -> set:
    """Person ids that have at least one active device in this group."""
    with Session(registry_engine) as s:
        return {d.person_id for d in s.exec(select(Device).where(Device.group_id == group_id,
                                                                  Device.status == "active")).all() if d.person_id}


def _new_code(s: Session) -> str:
    while True:
        code = "".join(secrets.choice(CODE_CHARS) for _ in range(6))
        if not s.exec(select(CareGroup).where(CareGroup.code == code)).first():
            return code


def _person_for(name: str, role: str, group_id: str) -> Person:
    """Find or create the Person for a new admin / approved device (inside use_group).
    The elder is always id "ma". Others get their first name as id ("priya"); a demo person with that id who has
    no device yet is taken over, otherwise "priya2", "priya3", ..."""
    taken = claimed_people(group_id)
    with Session(engine) as s:
        if role == "elder":
            p = s.get(Person, ELDER_ID)
            if p and p.role != "removed" and ELDER_ID in taken:
                raise HTTPException(409, f"This group already has an elder ({p.name.split(' (')[0]})")
            pid = ELDER_ID
        else:
            base = re.sub(r"[^a-z]", "", name.lower().split(" ")[0]) or "person"
            if base == ELDER_ID:
                base = "maa"
            pid, n = base, 1
            while True:
                p = s.get(Person, pid)
                if not p or (pid not in taken and p.role != "elder"):
                    break
                n += 1
                pid = f"{base}{n}"
        p = s.get(Person, pid) or Person(id=pid, name=name, role=role)
        p.name, p.role = name, role
        s.add(p)
        if role == "elder" and not s.get(ElderProfile, ELDER_ID):
            s.add(ElderProfile(elder_id=ELDER_ID))
        s.commit()
        s.refresh(p)
        return p


def _group_out(g: CareGroup, role: Optional[str]) -> dict:
    out = {"id": g.id, "name": g.name}
    if role == "admin":   # only the admin shares the invite code and sets up the band
        out |= {"code": pretty_code(g.code), "band_key": g.band_key}
    return out


def _person_out(p: Optional[Person]) -> Optional[dict]:
    return {"id": p.id, "name": p.name, "role": p.role} if p else None


def _admins() -> list:
    with Session(engine) as s:
        return [p.id for p in s.exec(select(Person).where(Person.role == "admin")).all()]


# ---------------------------------------------------------------- endpoints
router = APIRouter(prefix="/api")


class CreateBody(BaseModel):
    group_name: str = Field(min_length=1, max_length=60)
    your_name: str = Field(min_length=1, max_length=40)
    demo: bool = False      # load the Sharma demo family into the new group


class JoinBody(BaseModel):
    code: str = Field(min_length=4, max_length=20)
    name: str = Field(min_length=1, max_length=40)


@router.post("/groups")
def create_group(body: CreateBody, request: Request):
    wait = _limited(client_ip(request) or "?", "join", JOIN_LIMIT, JOIN_PER)
    if wait:
        raise HTTPException(429, wait)
    name = _clean_name(body.your_name)
    token = secrets.token_urlsafe(32)
    with Session(registry_engine) as s:
        g = CareGroup(id=secrets.token_hex(6), name=body.group_name.strip()[:60], code=_new_code(s),
                      band_key=secrets.token_urlsafe(12), created_at=_now())
        s.add(g)
        s.commit()
        s.refresh(g)
    create_group_db(g.id)
    with use_group(g.id):
        if body.demo:
            from .services import seeding
            seeding.load_seed()
        p = _person_for(name, "admin", g.id)
        audit("group.created", p.id, f"'{g.name}'" + (" with demo data" if body.demo else ""), request)
    with Session(registry_engine) as s:
        s.add(Device(token_hash=_hash(token), group_id=g.id, name=name, status="active", person_id=p.id,
                     created_at=_now(), last_seen=_now()))
        s.commit()
    return {"token": token, "status": "active", "group": _group_out(g, "admin"), "person": _person_out(p)}


@router.post("/groups/join")
def join_group(body: JoinBody, request: Request):
    wait = _limited(client_ip(request) or "?", "join", JOIN_LIMIT, JOIN_PER)
    if wait:
        raise HTTPException(429, wait)
    name = _clean_name(body.name)
    with Session(registry_engine) as s:
        g = s.exec(select(CareGroup).where(CareGroup.code == _clean_code(body.code))).first()
        if not g:
            raise HTTPException(404, "No group with that code. Check it with your admin.")
        group = _group_out(g, None)
        token = secrets.token_urlsafe(32)
        d = Device(token_hash=_hash(token), group_id=g.id, name=name, status="pending", created_at=_now())
        s.add(d)
        s.commit()
        s.refresh(d)
    with use_group(group["id"]):
        audit("join.requested", None, f"{name} (request {d.id})", request)
        from .services.alerts import send_alert
        from .services.live import broadcast
        broadcast({"kind": "join_request", "id": d.id, "name": name})
        send_alert(2, "Join request", f"{name} wants to join {group['name']}. Open Profile to accept.", _admins())
    return {"token": token, "status": "pending", "group": group, "person": None}


@router.get("/auth/me")
def who_am_i(request: Request):
    d: Device = request.state.device
    with Session(registry_engine) as s:
        g = s.get(CareGroup, d.group_id)
    p = active_person(d) if d.status == "active" else None
    status = d.status if (d.status != "active" or p) else "removed"
    return {"status": status, "name": d.name, "group": _group_out(g, p.role if p else None),
            "person": _person_out(p)}


def _devices_of(group_id: str, person_id: Optional[str]) -> list:
    with Session(registry_engine) as s:
        return s.exec(select(Device).where(Device.group_id == group_id, Device.person_id == person_id,
                                           Device.status == "active")).all()


@router.post("/auth/logout")
def leave_on_this_device(request: Request):
    """Forget this group on this device (a pending request is cancelled)."""
    d: Device = request.state.device
    if my_role(request) == "admin":
        other_admins = [x for x in _admins() if x != me(request)]
        my_other_devices = [x for x in _devices_of(d.group_id, me(request)) if x.id != d.id]
        others_enrolled = claimed_people(d.group_id) - {me(request)}
        if not other_admins and not my_other_devices and others_enrolled:
            raise HTTPException(409, "You are the only admin. Make someone else admin first (Profile > People).")
    with Session(registry_engine) as s:
        row = s.get(Device, d.id)
        if row:
            s.delete(row)
            s.commit()
    audit("device.left", me(request), d.name, request)
    return {"ok": True}


@router.get("/groups/requests")
def join_requests():
    with Session(registry_engine) as s:
        rows = s.exec(select(Device).where(Device.group_id == current_group.get(), Device.status == "pending")
                      .order_by(Device.id)).all()
        return [{"id": d.id, "name": d.name, "created_at": d.created_at} for d in rows]


class ApproveBody(BaseModel):
    role: str


@router.post("/groups/requests/{request_id}/approve")
def approve(request_id: int, body: ApproveBody, request: Request):
    if body.role not in ("member", "caretaker", "elder"):
        raise HTTPException(422, "Role must be member, caretaker or elder")
    gid = current_group.get()
    with Session(registry_engine) as s:
        d = s.get(Device, request_id)
        if not d or d.group_id != gid or d.status != "pending":
            raise HTTPException(404, "No such join request")
        p = _person_for(d.name, body.role, gid)
        d.status, d.person_id = "active", p.id
        s.add(d)
        s.commit()
        name = d.name
    audit("join.approved", me(request), f"{name} as {body.role} (id {p.id})", request)
    _tell_circle(f"{p.name} joined as {body.role}", others_than=p.id)
    return _person_out(p)


@router.post("/groups/requests/{request_id}/reject")
def reject(request_id: int, request: Request):
    gid = current_group.get()
    with Session(registry_engine) as s:
        d = s.get(Device, request_id)
        if not d or d.group_id != gid or d.status != "pending":
            raise HTTPException(404, "No such join request")
        d.status = "rejected"
        s.add(d)
        s.commit()
        name = d.name
    audit("join.rejected", me(request), name, request)
    from .services.live import broadcast
    broadcast({"kind": "circle"})
    return {"ok": True}


class RoleBody(BaseModel):
    role: str


@router.get("/groups/members")
def members():
    """People with how many devices each has (admin view)."""
    gid = current_group.get()
    with Session(registry_engine) as s:
        devs = s.exec(select(Device).where(Device.group_id == gid, Device.status == "active")).all()
    with Session(engine) as s:
        people = [p for p in s.exec(select(Person)).all() if p.role != "removed"]
    return [{**_person_out(p), "devices": sum(1 for d in devs if d.person_id == p.id),
             "last_seen": max((d.last_seen or "" for d in devs if d.person_id == p.id), default="") or None}
            for p in people]


@router.patch("/groups/members/{person_id}")
def change_role(person_id: str, body: RoleBody, request: Request):
    if body.role not in ("admin", "member", "caretaker"):
        raise HTTPException(422, "Role must be admin, member or caretaker (the elder role is set when joining)")
    with Session(engine) as s:
        p = s.get(Person, person_id)
        if not p or p.role == "removed":
            raise HTTPException(404, "No such person")
        if p.role == "elder":
            raise HTTPException(409, "The elder's role can't be changed")
        if p.role == "admin" and body.role != "admin" and len(_admins()) <= 1:
            raise HTTPException(409, "The group needs at least one admin")
        old, p.role = p.role, body.role
        s.add(p)
        s.commit()
        name = p.name
    audit("role.changed", me(request), f"{name}: {old} -> {body.role}", request)
    _tell_circle(f"{name.split(' (')[0]} is now {body.role}")
    return {"id": person_id, "name": name, "role": body.role}


@router.delete("/groups/members/{person_id}")
def remove_member(person_id: str, request: Request):
    if person_id == me(request):
        raise HTTPException(409, "To leave the group, use Leave on your Profile")
    gid = current_group.get()
    with Session(engine) as s:
        p = s.get(Person, person_id)
        if not p or p.role == "removed":
            raise HTTPException(404, "No such person")
        p.role = "removed"           # kept for the history (old tasks and events still show the name)
        s.add(p)
        s.commit()
        name = p.name
    with Session(registry_engine) as s:
        for d in s.exec(select(Device).where(Device.group_id == gid, Device.person_id == person_id)).all():
            s.delete(d)
        s.commit()
    audit("member.removed", me(request), name, request)
    _tell_circle(f"{name.split(' (')[0]} was removed from the group")
    return {"ok": True}


@router.post("/groups/new-code")
def new_invite_code(request: Request):
    """Make a new invite code (the old one stops working)."""
    with Session(registry_engine) as s:
        g = s.get(CareGroup, current_group.get())
        g.code = _new_code(s)
        s.add(g)
        s.commit()
        s.refresh(g)
    audit("code.changed", me(request), "", request)
    return _group_out(g, "admin")


@router.get("/auth/audit")
def audit_log(limit: int = 50):
    """Security log of this group, newest first (admin only)."""
    with Session(engine) as s:
        rows = s.exec(select(AuditLog).order_by(AuditLog.id.desc()).limit(max(1, min(limit, 200)))).all()
        return [r.model_dump() for r in rows]


def _tell_circle(text: str, others_than: Optional[str] = None) -> None:
    from .services.alerts import send_alert
    from .services.live import broadcast
    from .services.roster import everyone_but_elder
    broadcast({"kind": "circle"})
    with Session(engine) as s:
        to = [p for p in everyone_but_elder(s) if p != others_than]
    if to:
        send_alert(1, "Care group", text, to)


# ---------------------------------------------------------------- middleware
def _bearer(header: Optional[str]) -> Optional[str]:
    if header and header.lower().startswith("bearer "):
        return header[7:].strip()
    return None


def _match(rules, method: str, path: str) -> bool:
    return any((m == "*" or m == method) and rx.match(path) for m, rx in rules)


async def _send_error(send, status: int, detail: str):
    body = json.dumps({"detail": detail}).encode()
    await send({"type": "http.response.start", "status": status,
                "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
    await send({"type": "http.response.body", "body": body})


def _group_exists(gid: str) -> bool:
    with Session(registry_engine) as s:
        return s.get(CareGroup, gid) is not None


def _band_group(key: str) -> Optional[str]:
    if not key:
        return main_group_id()
    with Session(registry_engine) as s:
        for g in s.exec(select(CareGroup)).all():
            if hmac.compare_digest(g.band_key, key):
                return g.id
    return None


def _doctor_group(token: str) -> Optional[str]:
    from .models import DoctorLink
    with Session(registry_engine) as s:
        link = s.get(DoctorLink, _hash(token))
        return link.group_id if link else None


def _touch(device: Device) -> None:
    """Remember when a device was last used (at most every 5 minutes, to keep writes low)."""
    now = datetime.now().replace(microsecond=0)
    if device.last_seen and (now - datetime.fromisoformat(device.last_seen)).total_seconds() < 300:
        return
    with Session(registry_engine) as s:
        row = s.get(Device, device.id)
        if row:
            row.last_seen = now.isoformat()
            s.add(row)
            s.commit()


class AuthMiddleware:
    """Pure ASGI middleware (so it can read and rewrite the JSON body safely)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/api/") or scope["method"] == "OPTIONS":
            return await self.app(scope, receive, send)
        method, path = scope["method"], scope["path"]
        headers = {k.decode().lower(): v.decode() for k, v in scope.get("headers", [])}

        max_body = MAX_UPLOAD if path == "/api/ai/read-photo" else MAX_BODY
        try:
            if int(headers.get("content-length") or 0) > max_body:
                return await _send_error(send, 413, "Request too large")
        except ValueError:
            return await _send_error(send, 400, "Bad Content-Length")

        if _match(PUBLIC, method, path):
            return await self.app(scope, receive, send)

        # public pages that belong to one group: emergency card (by group id) and doctor link (by its token)
        m = EMERGENCY.match(path) if method == "GET" else None
        if m:
            if not _group_exists(m.group(1)):
                return await _send_error(send, 404, "No such care group")
            return await self._as_group(m.group(1), scope, receive, send)
        m = DOCTOR.match(path) if method == "GET" else None
        if m:
            gid = _doctor_group(m.group(1))
            if not gid:
                return await _send_error(send, 404, "Invalid or expired token")
            return await self._as_group(gid, scope, receive, send)

        if path.startswith("/api/band/"):
            gid = _band_group(headers.get("x-band-key", "").strip())
            if not gid:
                return await _send_error(send, 401, "Band key wrong (or no care group yet)")
            return await self._as_group(gid, scope, receive, send)

        device = device_for_token(_bearer(headers.get("authorization")))
        if not device:
            return await _send_error(send, 401, "This device is not in a care group")
        scope.setdefault("state", {})
        scope["state"]["device"] = device
        person = active_person(device)
        if not person:
            if not _match(PENDING_ALLOWED, method, path):
                if device.status == "pending":
                    return await _send_error(send, 403, "Waiting for the admin to accept you")
                return await _send_error(send, 401, "You are no longer in this group")
            return await self._as_group(device.group_id, scope, receive, send)
        _touch(device)

        if person.role == "elder" and not _match(ELDER_ALLOWED, method, path):
            return await _send_error(send, 403, "Elder Mode can't do that")
        if person.role == "caretaker" and _match(CARETAKER_BLOCKED, method, path):
            return await _send_error(send, 403, "Only family members can do that")
        if person.role == "member" and _match(ADMIN_ONLY, method, path):
            return await _send_error(send, 403, "Only the group admin can do that")
        scope["state"]["person_id"], scope["state"]["role"] = person.id, person.role
        wait = _rate_ok(f"{device.group_id}:{person.id}", method, path)
        if wait:
            return await _send_error(send, 429, wait)

        # JSON body: the "who did it" fields must be me (filled in when missing)
        if method in ("POST", "PATCH", "PUT") and headers.get("content-type", "").startswith("application/json"):
            raw = b""
            more = True
            while more:
                msg = await receive()
                raw += msg.get("body", b"")
                more = msg.get("more_body", False)
                if len(raw) > MAX_BODY:
                    return await _send_error(send, 413, "Request too large")
            try:
                data = json.loads(raw or b"{}")
            except ValueError:
                return await _send_error(send, 400, "Body is not valid JSON")
            if _too_long(data):
                return await _send_error(send, 422, f"Text too long (max {MAX_TEXT} characters)")
            if isinstance(data, dict):
                for f in IDENTITY_FIELDS:
                    if data.get(f) not in (None, "") and data[f] != person.id:
                        return await _send_error(send, 403, f"You are signed in as {person.id}; '{f}' must be you")
                for m_, rx, f in FILL:
                    if m_ == method and rx.match(path):
                        data[f] = person.id
                raw = json.dumps(data).encode()
            sent = False

            async def replay():
                nonlocal sent
                if not sent:
                    sent = True
                    return {"type": "http.request", "body": raw, "more_body": False}
                return await receive()

            scope["headers"] = [(k, v) for k, v in scope.get("headers", []) if k.lower() != b"content-length"] + \
                               [(b"content-length", str(len(raw)).encode())]
            return await self._as_group(device.group_id, scope, replay, send)

        return await self._as_group(device.group_id, scope, receive, send)

    async def _as_group(self, gid, scope, receive, send):
        with use_group(gid):
            return await self.app(scope, receive, send)


def startup_warning() -> None:
    from .db import all_group_ids
    n = len(all_group_ids())
    print(f"[groups] {n} care group(s). " + ("Open the app and tap 'Create a group' to start." if not n else
          f"Band without a key and Telegram use the main group ({main_group_id()})."))
