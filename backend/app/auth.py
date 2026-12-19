"""Sign-in for Saaya: each person has a 4-digit PIN, the app gets a token, every request carries it.

How it works (no extra libraries):
- POST /api/auth/login {person_id, pin} -> {token, person, expires_at}. PINs come from .env SAAYA_PINS
  ("rohan=2468,priya=1357,..."). Without it every PIN is 1234 (demo only; a warning is printed).
  5 wrong PINs for one person -> that person is locked for 60 s.
- Requests send  Authorization: Bearer <token>. The WebSocket uses  /ws?token=<token>.
- AuthMiddleware checks every /api request:
    * public on purpose: health, login, emergency card (QR for responders), doctor summary (secret link)
    * /api/band/*: header X-Band-Key must equal .env BAND_KEY (if BAND_KEY is empty, the band stays open)
    * everything else needs a valid token
    * "who did it" fields in the JSON body (by, asked_by, created_by, from_id) must be the signed-in
      person; if missing they are filled in. So nobody can act as someone else.
    * roles: Ma (elder) only reaches Elder Mode endpoints; helpers can't use demo buttons or doctor links.
    * limits: request body max 64 KB (photos 9 MB), any text field max 2000 characters,
      AI endpoints max 20 requests per minute per person, doctor links max 5 per hour per person.
- Security log (AuditLog table, GET /api/auth/audit for family): sign-ins, wrong PINs, sign-outs,
  emergency card views, doctor links made and opened. Write to it with audit(...).
- Handlers read the signed-in person with  me(request)  (a Person id string).
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session, select

from .db import engine
from .models import AuditLog, AuthSession, Person

TOKEN_DAYS = 30            # a phone stays signed in for 30 days (Ma shouldn't have to type a PIN daily)
MAX_FAILS, LOCK_SECONDS = 5, 60
DEMO_PIN = "1234"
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
    ("POST", re.compile(r"^/api/auth/login$")),
    ("GET", re.compile(r"^/api/emergency/[^/]+$")),
    ("GET", re.compile(r"^/api/doctor/[^/]+$")),
]
ELDER_ALLOWED = [
    ("GET", re.compile(r"^/api/elder/(now|today)$")),
    ("POST", re.compile(r"^/api/tasks/\d+/done$")),
    ("POST", re.compile(r"^/api/sos$")),
    ("GET", re.compile(r"^/api/auth/me$")),
    ("POST", re.compile(r"^/api/auth/logout$")),
]
HELPER_BLOCKED = [
    ("*", re.compile(r"^/api/demo/")),
    ("GET", re.compile(r"^/api/auth/audit$")),
    ("POST", re.compile(r"^/api/doctor-links$")),
    ("PATCH", re.compile(r"^/api/tasks/\d+$")),
]

_fails: dict = {}  # person_id -> (count, locked_until)

MAX_BODY = 64 * 1024                 # JSON and other bodies
MAX_UPLOAD = 9 * 1024 * 1024         # /api/ai/read-photo (8 MB photo + form overhead)
MAX_TEXT = 2000                      # any single text field in a JSON body
# (method, path, limit, per seconds): counted per signed-in person
RATE_LIMITS = [
    ("*", re.compile(r"^/api/ai/"), 20, 60),
    ("POST", re.compile(r"^/api/doctor-links$"), 5, 3600),
]
_hits: dict = {}  # (person_id, rule index) -> [timestamps]


def _rate_ok(person_id: str, method: str, path: str) -> Optional[str]:
    """None if allowed, else a message saying when to try again."""
    now = time.time()
    for i, (m, rx, limit, per) in enumerate(RATE_LIMITS):
        if (m == "*" or m == method) and rx.match(path):
            hits = [t for t in _hits.get((person_id, i), []) if t > now - per]
            if len(hits) >= limit:
                _hits[(person_id, i)] = hits
                return f"Too many requests. Try again in {int(hits[0] + per - now) + 1} s."
            hits.append(now)
            _hits[(person_id, i)] = hits
    return None


def _too_long(value, limit: int = MAX_TEXT) -> bool:
    if isinstance(value, str):
        return len(value) > limit
    if isinstance(value, dict):
        return any(_too_long(v, limit) for v in value.values())
    if isinstance(value, list):
        return any(_too_long(v, limit) for v in value)
    return False


# ---------------------------------------------------------------- security log
def client_ip(request_or_scope) -> Optional[str]:
    """Best guess at the caller's IP (Cloudflare / proxy header first, as reported)."""
    scope = request_or_scope.scope if hasattr(request_or_scope, "scope") else request_or_scope
    h = {k.decode().lower(): v.decode() for k, v in scope.get("headers", [])}
    ip = h.get("cf-connecting-ip") or h.get("x-forwarded-for", "").split(",")[0].strip()
    if not ip and scope.get("client"):
        ip = scope["client"][0]
    return ip or None


def audit(action: str, actor_id: Optional[str] = None, detail: str = "", request=None) -> None:
    """Add one line to the security log. Never raises (a log problem must not break the app)."""
    try:
        with Session(engine) as s:
            s.add(AuditLog(at=_now(), action=action, actor_id=actor_id,
                           ip=client_ip(request) if request is not None else None, detail=detail[:300]))
            s.commit()
    except Exception as e:  # pragma: no cover
        print(f"[audit] could not write {action}: {e}")


# ---------------------------------------------------------------- PINs + tokens
def pins() -> dict:
    raw = os.getenv("SAAYA_PINS", "").strip()
    out = {}
    for pair in raw.split(","):
        if "=" in pair:
            pid, pin = pair.split("=", 1)
            out[pid.strip()] = pin.strip()
    return out


def using_demo_pins() -> bool:
    return not pins()


def check_pin(person_id: str, pin: str) -> bool:
    expected = pins().get(person_id, DEMO_PIN if using_demo_pins() else None)
    return expected is not None and hmac.compare_digest(str(pin), expected)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def person_for_token(token: Optional[str]) -> Optional[Person]:
    if not token:
        return None
    with Session(engine) as s:
        row = s.get(AuthSession, _hash(token))
        if not row:
            return None
        if row.expires_at < _now():
            s.delete(row)
            s.commit()
            return None
        return s.get(Person, row.person_id)


def me(request: Request) -> Optional[str]:
    """The signed-in person id (None only on public endpoints)."""
    return getattr(request.state, "person_id", None)


def my_role(request: Request) -> Optional[str]:
    return getattr(request.state, "role", None)


# ---------------------------------------------------------------- endpoints
router = APIRouter(prefix="/api/auth")


class LoginBody(BaseModel):
    person_id: str
    pin: str


@router.post("/login")
def login(body: LoginBody, request: Request):
    pid = body.person_id.strip().lower()
    count, until = _fails.get(pid, (0, 0.0))
    if until > time.time():
        raise HTTPException(429, f"Too many wrong PINs. Try again in {int(until - time.time()) + 1} s.")
    with Session(engine) as s:
        person = s.get(Person, pid)
        if not person or not check_pin(pid, body.pin):
            count += 1
            locked = count >= MAX_FAILS
            _fails[pid] = (0, time.time() + LOCK_SECONDS) if locked else (count, 0.0)
            audit("auth.login_failed", pid[:40], f"wrong PIN #{count}" + (" -> locked 60 s" if locked else ""), request)
            raise HTTPException(401, "Wrong name or PIN")
        _fails.pop(pid, None)
        token = secrets.token_urlsafe(32)
        expires = (datetime.now() + timedelta(days=TOKEN_DAYS)).replace(microsecond=0).isoformat()
        s.add(AuthSession(token_hash=_hash(token), person_id=pid, created_at=_now(), expires_at=expires))
        s.commit()
        audit("auth.login", pid, "", request)
        return {"token": token, "expires_at": expires,
                "person": {"id": person.id, "name": person.name, "role": person.role}}


@router.get("/me")
def who_am_i(request: Request):
    with Session(engine) as s:
        p = s.get(Person, me(request))
        return {"id": p.id, "name": p.name, "role": p.role}


@router.post("/logout")
def logout(request: Request):
    token = _bearer(request.headers.get("authorization"))
    with Session(engine) as s:
        row = s.get(AuthSession, _hash(token)) if token else None
        if row:
            s.delete(row)
            s.commit()
    audit("auth.logout", me(request), "", request)
    return {"ok": True}


@router.get("/audit")
def audit_log(limit: int = 50):
    """GET /api/auth/audit: security log, newest first (family only; Ma and helpers get 403)."""
    with Session(engine) as s:
        rows = s.exec(select(AuditLog).order_by(AuditLog.id.desc()).limit(max(1, min(limit, 200)))).all()
        return [r.model_dump() for r in rows]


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

        if path.startswith("/api/band/"):
            key = os.getenv("BAND_KEY", "").strip()
            if key and not hmac.compare_digest(headers.get("x-band-key", ""), key):
                return await _send_error(send, 401, "Band key missing or wrong")
            return await self.app(scope, receive, send)

        person = person_for_token(_bearer(headers.get("authorization")))
        if not person:
            return await _send_error(send, 401, "Please sign in")
        if person.role == "elder" and not _match(ELDER_ALLOWED, method, path):
            return await _send_error(send, 403, "Elder Mode can't do that")
        if person.role == "helper" and _match(HELPER_BLOCKED, method, path):
            return await _send_error(send, 403, "Only family members can do that")
        scope.setdefault("state", {})
        scope["state"]["person_id"], scope["state"]["role"] = person.id, person.role
        wait = _rate_ok(person.id, method, path)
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
                for m, rx, f in FILL:
                    if m == method and rx.match(path):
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
            return await self.app(scope, replay, send)

        return await self.app(scope, receive, send)


def startup_warning() -> None:
    if using_demo_pins():
        print("[auth] WARNING: SAAYA_PINS is not set in backend/.env, so every PIN is 1234 (demo only).")
    if not os.getenv("BAND_KEY", "").strip():
        print("[auth] note: BAND_KEY is not set, so /api/band/* is open (set it + the same key on the band).")
