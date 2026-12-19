# Saaya: guide for AI coding agents

Saaya is a 24-hour hackathon prototype (TECHNEX-26, problem statement R3): one shared care plan for a family
looking after an elder at home, with AI help and an optional ESP32 band. Team of 5; each person owns certain folders.

## Read before coding
- `docs/CONTRACT.md`: data shapes, API endpoints, events. Everything that talks to another part MUST follow it.
- `docs/tasks/<name>.md`: the task list for the person you're helping.
- The `AGENTS.md` in the folder you're working in.
- Do NOT read `MASTER-PLAN.md` (it's for humans and is large).

## Stack (don't change without asking the human)
- Backend: Python 3.11+, FastAPI, SQLModel + SQLite (file `backend/saaya.db`), one asyncio background loop. No Docker.
- Frontend: React + Vite + Tailwind + React Router + vite-plugin-pwa. Plain JavaScript (no TypeScript).
- Band: ESP32, Arduino C++ (Arduino IDE), WiFi + HTTPClient + ESP32Servo.
- AI: OpenAI-compatible calls via the `openai` Python package. DeepSeek first, then Gemini, then NVIDIA.

## Folder owners
| Folder / file | Owner |
|---|---|
| `backend/app/` (except below), `docs/CONTRACT.md`, root files | Rishi |
| `backend/app/ai/`, `backend/app/routers/ai.py` | Aditya |
| `backend/app/notify/`, `backend/app/routers/public.py`, `backend/app/seed.py` | Tanishka |
| `frontend/src/family/`, `frontend/src/shared/`, frontend config | Harshavi |
| `frontend/src/elder/`, `frontend/src/public/` | Tanishka |
| `band/` | Ayaan |

## Rules
1. Only edit files your person owns. If something elsewhere must change, stop and tell the human who to ask.
2. Never edit `docs/CONTRACT.md` unless you are helping Rishi. If the contract seems wrong, tell the human.
3. Keep it simple: this is a demo prototype. No login system, no extra databases, no big frameworks.
   Ask the human before adding any new library.
4. Secrets live only in `.env` (never committed). Use the names in `.env.example`.
5. The humans are beginners. After each change, explain in plain words: what changed, how to run it, how to test it.
6. Before saying "done": actually run it and test it (endpoint, screen or board).
7. Commands must work on Windows PowerShell.
8. Work on a branch named `<name>/<short-task>`; small commits; the human opens a PR (see `docs/GIT-RULES.md`).
