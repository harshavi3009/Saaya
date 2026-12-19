# Tasks: Aditya (AI engine + hardware helper)

You own `backend/app/ai/` and `backend/app/routers/ai.py`. Read `backend/app/ai/AGENTS.md` first.
Others integrate with your endpoints early: ship stubs (A3) by H2.

## Stage 1 (H0-H2) foundation
- A1 `ai/client.py`: `chat(messages, json_mode=True)` → DeepSeek → Gemini → NVIDIA fallback chain with timeout;
  `vision(image_bytes, prompt)` → Gemini vision → NVIDIA vision. Return `(text, provider)`.
- A2 `ai/util.py`: JSON parse + validate + one retry; tiny cache (last good answer per feature).
- A3 `routers/ai.py`: all 8 contract endpoints returning realistic example JSON (stubs). Merge by H2.
  Expose `write_handover(session, shift_id)` from `app/ai/__init__.py` (stub first).

## Stage 2 (H2-H8) main AI features
- A4 Handover writer: gather the shift's tasks + events → HandoverSummary. Python decides done/missed/pending lists;
  the model writes the 2-3 sentence `text`.
- A5 Read photo: vision prompt → list of medicines/appointment → TaskDrafts (kind, title, times, notes, confidence, why).
- A6 Voice note → one TaskDraft (who/what/when; default assignee = on-duty person).
- A7 Ask the care log: pick relevant events by keywords + dates in Python (max ~40), model answers with
  `source_event_ids`; says "I don't know from the log" if not found.

## Stage 3 (H8-H12) connect
- A8 Test every endpoint against the seed data and real DB with Rishi; tune prompts on the Sharma story.

## Stage 4 (H12-H18) insight features
- A9 Gaps: Python finds hours with no shift in the next 7 days + clashing appointments; model writes the message;
  suggestion = person who most often covered that slot.
- A10 Digest (today's stats in Python, model writes 2 lines). A11 Patterns (Python counts, e.g. walk skipped 4 days,
  BP average up). A12 Workload (Python shares, model writes one fair suggestion).

## Stage 5 (H18-H21)
- A13 Demo safety: warm the cache with good answers for every demo step; test with Wi-Fi off (cache/fallback works).
- Help Ayaan whenever he asks (wiring checks, voltage divider, reading the Serial output).
