# Tasks: Harshavi (Family App)

You own `frontend/src/family/`, `frontend/src/shared/`, `frontend/src/App.jsx` and frontend config.
Tanishka builds on your shared files: finish H1-H2 by ~H2:30.

## Stage 1 (H0-H2:30) foundation
- H1 Vite + React + Tailwind + React Router + vite-plugin-pwa (name "Saaya", icons later).
  `vite.config.js` proxy: `/api` and `/ws` → `VITE_PROXY_TARGET` (default `http://localhost:8000`).
  Routes: `/` person picker (Ma, Rohan, Priya, Amit, Meena → saves `saaya_person`; Ma goes to `/elder`), `/family/*`,
  `/elder`, `/emergency/:elderId`, `/doctor/:token` (empty pages for Tanishka to fill).
- H2 `src/shared/`: theme (calm teal + warm neutrals, big rounded cards), `ui/` (Button, BigButton, Card, Badge,
  StatusChip, AlertBanner, Sheet/Modal, BottomNav, Spinner, EmptyState), `api.js` (one function per contract
  endpoint), `mock.js` + `VITE_USE_MOCK`, `live.js` with `useLive(onMessage)` (WebSocket, reconnect).

## Stage 2 (H2:30-H8) screens on mock data (bottom nav: Today, Roster, Alerts, Ask, More)
- H3 Today: timeline of today's tasks, status chips, who's on duty, tap a task → details + Mark done.
- H4 Roster: this week's shifts per person, "Request swap", open swaps list with "I'll take it".
- H5 Alerts: live alert banner on every screen (sound on level ≥ 2) + Alerts tab feed from `/api/events`.
- H6 Handover: waiting handover card with AI summary (done / missed / pending / upcoming) + big "I've got it".
- H7 Add task: manual form; "Scan photo" (file input with camera) → `/api/ai/read-photo` → review drafts → Confirm;
  "Voice note" (Web Speech API, `hi-IN`/`en-IN`) → `/api/ai/voice-task` → review → Confirm.

## Stage 3 (H8-H12) connect
- H8 Switch off mock, fix everything against the real backend. Live updates must work on two phones at once.

## Stage 4 (H12-H18) AI screens
- H9 Ask: chat UI → `/api/ai/ask`, show answer + "based on" source events.
- H10 Insights (under More): gap warnings with "Assign" button, patterns, workload bars, today's digest.
- H11 Circle (under More): people, roles and "what each role can see"; doctor link button (Tanishka's endpoint).

## Stage 5 (H18-H21) polish
- H12 Phone layout check at 360 px, loading/empty/error states, PWA icons + manifest, consistent spacing.
