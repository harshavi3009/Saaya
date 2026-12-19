# Tasks: Rishi (backend + repo owner)

You own `backend/app/` (except `ai/`, `notify/`, `routers/ai.py`, `routers/public.py`, `seed.py`) and `docs/CONTRACT.md`.
H = hours from hackathon start. Others depend on R1-R3 by H2: do those first.

## Stage 1 (H0-H2) foundation
- R1 FastAPI app: `main.py`, `db.py`, `models.py` (all tables from the contract incl. ElderProfile, Event), CORS open,
  `/api/health`, `requirements.txt` (fastapi, uvicorn[standard], sqlmodel, python-dotenv, httpx, openai, python-multipart).
  On startup: create tables; if DB empty, call `app.seed.load()` if it exists, else add the 5 people only.
- R2 `services/live.py`: `log_event(...)` saves an Event and broadcasts it; `broadcast(msg)` sends to all `/ws` clients.
- R3 `/api/circle`, `/api/elder/profile`, `/api/tasks` GET/POST/PATCH, `/api/events`. Merge by H2.
  Done when: `/docs` shows these and they return seed data.

## Stage 2 (H2-H8) core logic
- R4 `POST /api/tasks/{id}/done`, `/api/elder/now`, `/api/elder/today`, daily/weekly repeat copy for a new day.
- R5 Shifts: `/api/shifts`, `/api/on-duty`, swaps (create, list, accept → shift.person_id changes).
- R6 Escalation loop (every `LOOP_SECONDS`): ladder exactly as in the contract; alerts via `broadcast` + `notify.send`
  (try/except). Band queue: dict band_id → list of patterns; `/api/band/{id}/next` pops one; `/api/band/event` logs.
- R7 `POST /api/sos`: event + level-4 alert to everyone + band `sos_ack`.
- R8 Handover: when a shift ends (or `/api/demo/end-shift`), call `app.ai.write_handover(session, shift_id)`
  (try/except, fallback text), create Handover `waiting` for the next shift's person, alert them. Not acked after
  2 steps → remind; after 4 → `overdue` + alert everyone. `/api/handovers`, `/ack`.

## Stage 3 (H8-H12) connect
- R9 Run the shared dev server on the hotspot (`--host 0.0.0.0`), post its IP in team chat. Help everyone connect.
- R10 Demo endpoints: `/api/demo/reset`, `/api/demo/due-now/{id}`, `/api/demo/end-shift`.
- Checkpoint H12: task due → elder screen + band remind → nobody taps → Rohan gets alert → Done stops it.

## Stage 4 (H12-H18) extras
- R11 Optional HTTPS: `cloudflared tunnel --url http://localhost:5173` so phones can install the app and use the mic.
- R12 Fix contract gaps others report; keep `/docs` clean.

## Stage 5 (H18-H21) freeze
- R13 Set up the final demo server on Aditya's laptop (the strongest stable one), `.env` with demo keys,
  `ESC_STEP_SECONDS=20`. Feature freeze H20. Tag `v1.0`.

## Always
- Review and merge PRs within ~15 min. Keep `main` runnable.
