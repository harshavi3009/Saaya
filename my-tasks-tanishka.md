# Tasks: Tanishka (Elder Mode, public pages, Telegram, demo data, testing)

You own `frontend/src/elder/`, `frontend/src/public/`, `backend/app/notify/`, `backend/app/routers/public.py`,
`backend/app/seed.py`. Everyone needs your seed data early: T1 by H2.

## Stage 1 (H0-H2) foundation
- T1 `seed.py` with `load()`: the 5 people (contract ids), ElderProfile for Ma (72, blood group, 1 allergy, contacts),
  today's tasks: thyroid 7:00, BP tablet 8:00, breakfast 8:30, metformin 9:00 and 21:00, walk 18:30, groceries (Meena),
  electricity bill (Amit), doctor visit next Tuesday 11:00. Shifts this week: Rohan 7-14, Priya 14-21, Amit "Bills & calls";
  leave THURSDAY EVENING EMPTY (gap demo). 7 days of history: tasks done/missed, walk skipped last 4 days,
  BP readings slowly rising, Priya doing most tasks (workload demo).
- T2 `notify/telegram.py` `send(person_id, text)` (see `backend/app/notify/AGENTS.md`). Test with your own chat.

## Stage 2 (H2-H8) Elder Mode (`/elder`, see `frontend/src/elder/AGENTS.md`)
- T3 Now card (one task, huge text, pill photo if any), big Done, "What's today?" (reads the day aloud), SOS with confirm.
- T4 Reminder state: pulse + sound + read-aloud when a task is `reminding`; green "Done ✓" confirmation; EN/हिंदी toggle.

## Stage 3 (H8-H12) connect
- T5 Elder Mode on real API + live updates. Test on a phone/tablet next to the band.

## Stage 4 (H12-H18) extras
- T6 `/api/emergency/{elder_id}` + `/emergency/:elderId` page (only the allowed fields) + printable QR card (qrcode lib).
- T7 Doctor links: `POST /api/doctor-links`, `GET /api/doctor/{token}` (410 when expired) + printable `/doctor/:token` page.
- T8 Telegram bridge: poll `getUpdates`; reply "done" marks the task escalating to that person as done.
- T9 Nightly digest to Telegram at 21:00 (uses `/api/ai/digest`) + a demo button to send it now.

## Stage 5 (H18-H21) testing
- T10 Run the full demo script 3 times; log every bug as a GitHub issue with the owner's name.
- T11 Record a backup video of every demo step (with Ayaan's band).
