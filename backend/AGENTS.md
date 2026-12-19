# Backend rules (FastAPI)

- Entry: `backend/app/main.py` creates the app, includes routers, starts the background loop, serves `/ws`.
- Layout: `app/db.py` (engine/session), `app/models.py` (SQLModel tables), `app/routers/*.py`, `app/services/*.py`,
  `app/ai/` (Aditya), `app/notify/` (Tanishka), `app/seed.py` (Tanishka).
- Follow `docs/CONTRACT.md` exactly for paths and JSON shapes.
- Use helpers `log_event(...)` and `broadcast(msg)` from `app/services/live.py`; don't write your own versions.
- Other people's modules may fail or be missing: wrap calls in try/except and keep working.
- Run: `uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`. Test with the browser at `/docs`.
- Keep `requirements.txt` updated when adding a library (ask the human first).
- Read settings with `os.getenv` after `load_dotenv()` (python-dotenv). Never hard-code keys.
