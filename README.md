# Saaya

One shared care plan for a family looking after an elder at home, with AI help and an optional band.
TECHNEX-26 CSI Hackathon, Problem Statement R3. Team Obsidian.

## Run it (on the demo / server laptop)
1. Backend: `cd backend` → `python -m venv .venv` → `.venv\Scripts\activate` → `pip install -r requirements.txt`
   → copy `.env.example` to `backend\.env` and fill keys → `uvicorn app.main:app --host 0.0.0.0 --port 8000`
2. Frontend: `cd frontend` → `npm install` → `npm run dev -- --host`
3. Open the address Vite prints (e.g. `http://192.168.43.10:5173`) on any phone or laptop on the same hotspot.
4. Band: open `band/saaya_band/saaya_band.ino` in Arduino IDE, set Wi-Fi + server IP, upload.

## Docs
- `docs/CONTRACT.md`: how all parts talk to each other
- `docs/GIT-RULES.md`: branches and pull requests
- `docs/tasks/`: each person's task list
