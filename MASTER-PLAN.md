# Saaya: Master Plan (for humans)

TECHNEX-26 CSI Hackathon · Round 2 · Problem Statement R3 · Team Obsidian
One shared care plan for a family looking after an elder at home, with AI help and an optional band.

**Why "Saaya":** Hindi/Urdu for a protective shadow, a presence that's always with you. Pitch line: *"Saaya: always with Ma, even when we can't be."*

> This file is long on purpose. **AI agents should not read it**; they use the small files in the repo.

---

## 1. What we're building (30 seconds)

Ma (72) lives at home. Rohan, Priya and Amit share her care. **Saaya** gives them one shared plan:
tasks and reminders, a duty roster, an escalation ladder when something is missed, AI-written handovers that the
next person must confirm, and AI help (photo/voice → tasks, Ask the care log, gap warnings, nightly digest).
Ma uses **Elder Mode** (one task, big Done button, read-aloud). The **Saaya Band** taps her wrist for reminders and
warns about stairs and obstacles.

---

## 2. Final decisions

| Topic | Decision |
|---|---|
| App type | Web app that installs on phones (PWA). One codebase for phones and laptops. |
| Backend | Python FastAPI + SQLite (a single file database) + one background loop |
| Frontend | React + Vite + Tailwind |
| AI | **DeepSeek** main → **Gemini** fallback 1 → **NVIDIA** fallback 2. Photos: Gemini → NVIDIA. Swappable in `.env`. |
| Speech | Phone/browser built-in voice typing and read-aloud (free) |
| Band | ESP32 + servo tapper + HC-SR04 ultrasonic. **Wi-Fi**, talks straight to the server. |
| Band input | No physical button yet: **Done and SOS are app buttons**. Physical button = "next version". |
| Not in prototype | Fall detection (no motion sensor) → "future feature" in the pitch |
| Notifications | Live in-app alerts (sound + banner) + **Telegram** alerts (work even when the app is closed) |
| Network | One phone hotspot **with mobile data**. Everything joins it. Server runs on **Aditya's laptop** for the demo. |
| Code sharing | GitHub repo created by **Harshavi**. Branch → PR → **Rishi** reviews and merges. Nobody pushes to `main`. |
| Demo & pitch | Everyone together (Stage 6) |

---

## 3. Team and ownership

| Person | Laptop | AI tool | Role | Owns |
|---|---|---|---|---|
| **Rishi** | i3, 4 GB | Claude Code | Backend lead + repo owner | server, database, escalation, roster, handovers, band connection, contract, merging PRs |
| **Harshavi** | i5, RTX 3050 | Claude Code | Family App | all family screens + the shared look and API helper |
| **Aditya** | Ryzen 7, 16 GB, RTX 3050 6 GB | Pi (DeepSeek) | AI engine + hardware helper | all AI features; hosts the final demo server |
| **Tanishka** | i7, 16 GB, RTX 3050 | Pi (DeepSeek) | Elder Mode + outside world + testing | Elder Mode, QR card, doctor link, Telegram, demo data, testing |
| **Ayaan** | Ryzen 7, 24 GB, RTX 4060 | Claude Code | Saaya Band | everything in `band/` |

Each person gets a zip with: `READ-ME-FIRST-<name>.md` (for them), `TEAM-SETUP.md`, their task list and this plan.
Harshavi's zip also has `repo-starter/` (the first commit of the repo: instructions and the contract). Harshavi creates the repo; Rishi reviews and merges PRs.

---

## 4. How the parts connect

```
                         📶 Phone hotspot (mobile data on)
 ┌───────────────┐   ┌────────────────────────────────────────────┐   ┌────────────────────┐
 │ Saaya Band    │   │  SERVER (Aditya's laptop)                  │   │  Phones / laptops  │
 │ ESP32 (Ayaan) │──►│  FastAPI backend (Rishi)                   │◄─►│  Family App        │
 │ POST events   │   │   ├─ tasks, roster, swaps, handovers       │   │  (Harshavi)        │
 │ GET /next     │◄──│   ├─ escalation loop  ──► alerts           │   │  Elder Mode        │
 └───────────────┘   │   ├─ event log + /ws live updates          │   │  (Tanishka)        │
                     │   ├─ AI module (Aditya) ──► DeepSeek /     │   │  QR + doctor pages │
                     │   │                         Gemini / NVIDIA│   │  (Tanishka)        │
                     │   ├─ notify (Tanishka) ──► Telegram ───────┼──►│  Telegram on phones│
                     │   └─ seed data (Tanishka)                  │   └────────────────────┘
                     │  Vite dev server serves the app (port 5173)│
                     └────────────────────────────────────────────┘
```

**The one big idea:** every action (Done tap, band warning, photo, swap, SOS) becomes an **event** in one log on
the server. Screens, AI and alerts all read from that log. As long as everyone follows `docs/CONTRACT.md`,
the parts snap together.

### Who builds which piece of each feature
| Feature | Backend (Rishi) | AI (Aditya) | Family App (Harshavi) | Elder/Public/Telegram (Tanishka) | Band (Ayaan) |
|---|---|---|---|---|---|
| Daily timeline + Done | tasks API, done | | Today screen | Elder Mode Done | `done` taps |
| Reminders | escalation step 0-1 | | | reminder pulse + read-aloud | `remind` taps |
| Escalation ladder | loop + alerts | | live banner + Alerts tab | Telegram alerts | |
| Duty roster + swaps | shifts, swaps API | | Roster screen | seed shifts | |
| Confirmed handover | handover flow | handover writer | Handover screen | | |
| Photo / voice → tasks | tasks API | read-photo, voice-task | Add task screen | | |
| Ask the care log | events API | ask | Ask screen | | |
| Gap detector | shifts | gaps | Insights | empty Thursday in seed | |
| Digest / patterns / workload | events | digest, patterns, workload | Insights | digest to Telegram, history in seed | |
| SOS | SOS endpoint | | alert banner | SOS button | `sos_ack` taps |
| Stair / obstacle warning | band event log | (data story) | shows in Alerts feed | | detection + `stop`/`obstacle` taps |
| Emergency QR, doctor link | | | link button in Circle | pages + endpoints | |

---

## 5. Timeline

H0 = the moment the hackathon starts. (Example: if it starts at 10:00, H8 = 18:00.)

### Stage 0: before the hackathon (allowed prep: installs, accounts, keys, plans, hardware wiring tests)
| Person | Must be done before H0 |
|---|---|
| Everyone | Install tools (`TEAM-SETUP.md`), GitHub account, accept repo invite, read your READ-ME-FIRST |
| Rishi | Read the contract carefully (he owns it and merges PRs); give Harshavi his GitHub username |
| Harshavi | **Create the repo**, push `repo-starter`, invite everyone (Rishi as admin) · sketch 5 screens, pick colours |
| Aditya | DeepSeek + Gemini + NVIDIA keys tested; model names noted; help Ayaan with wiring |
| Tanishka | Telegram bot token + everyone's chat IDs; Sharma family week on paper |
| Ayaan | Arduino IDE + ESP32 setup; servo and ultrasonic tested; resistors for the divider; mount idea |
| Whole team | **Ask the organisers:** is hardware allowed? Is pre-written code allowed? Power sockets? |

### Stage 1: Foundation (H0 → H2)
Goal: a running skeleton that everyone can plug into.
| Person | Work | Must merge by |
|---|---|---|
| Rishi | R1 server + tables · R2 live/event helpers · R3 basic endpoints | **H2** |
| Harshavi | H1 frontend setup + routes · H2 shared look, `api.js`, mocks, live hook | **H2:30** |
| Aditya | A1 AI client + fallbacks · A2 JSON/caching · A3 example-answer endpoints | **H2** |
| Tanishka | T1 seed data · T2 Telegram `send()` | **H2** |
| Ayaan | Y1 wiring · Y2 tap patterns · Y3 Wi-Fi + heartbeat | demo to team at H2 |
**H2 checkpoint (10 min, everyone):** server runs with Sharma data; frontend opens; band taps on command; one Telegram test message.

### Stage 2: Core features, built in parallel (H2 → H8)
Everyone works **against mocks or example answers**, so nobody waits.
| Person | Work |
|---|---|
| Rishi | R4 done + elder now · R5 roster + swaps · R6 escalation + band queue · R7 SOS · R8 handovers |
| Harshavi | H3 Today · H4 Roster · H5 Alerts · H6 Handover · H7 Add task (form, photo, voice) |
| Aditya | A4 handover writer · A5 photo reader · A6 voice → task · A7 Ask the care log |
| Tanishka | T3 Elder Mode · T4 reminder state + read-aloud + Hindi |
| Ayaan | Y4 drop/obstacle detection · Y5 poll server for patterns |
Open a PR at least every 2-3 hours. **H5 mini-sync (5 min):** each person says done / doing / blocked.

### Stage 3: Connect everything (H8 → H12)
| Person | Work |
|---|---|
| Rishi | R9 shared dev server on the hotspot (IP in chat) · R10 demo buttons (reset, due-now, end-shift) |
| Harshavi | H8 switch off mocks, fix against real server |
| Aditya | A8 test all AI on real data, tune prompts |
| Tanishka | T5 Elder Mode live, next to the band |
| Ayaan | Y6 band ↔ server end-to-end |
**H12 checkpoint, the "golden path" must work end to end:**
1. Demo "due now" on BP tablet → Elder Mode pulses + reads aloud → band taps.
2. Nobody taps → Rohan's phone gets live alert + Telegram.
3. Rohan taps Done → ladder stops → band `done` taps.
4. Demo "end shift" → AI handover → Priya taps "I've got it".
If this doesn't work at H12, **everyone stops new features** and fixes it.

### Stage 4: AI screens and extras (H12 → H18)
| Person | Work |
|---|---|
| Rishi | R11 optional HTTPS tunnel · R12 contract fixes, reviews |
| Harshavi | H9 Ask · H10 Insights · H11 Circle + roles |
| Aditya | A9 gaps · A10 digest · A11 patterns · A12 workload |
| Tanishka | T6 emergency QR · T7 doctor link · T8 Telegram "done" replies · T9 nightly digest |
| Ayaan | Y7 mount + tidy · Y8 walking data for Aditya · Y9 30-min soak test |

### Stage 5: Polish and freeze (H18 → H21)
| Person | Work |
|---|---|
| Rishi + Aditya | R13 final server on Aditya's laptop, demo `.env`, `ESC_STEP_SECONDS=20` · A13 warm AI cache, test with Wi-Fi off |
| Harshavi | H12 phone layout, states, icon |
| Tanishka | T10 run the demo 3×, file bugs · T11 backup videos |
| Ayaan | Y10 demo rig + spares |
**H20: feature freeze.** Only bug fixes after this. **H21: tag `v1.0`.**

### Stage 6: Pitch and rehearsal (H21 → H24), everyone
| Time | What |
|---|---|
| H21:00-H22:00 | Build the deck: each person makes their own slides (section 8) |
| H22:00-H23:00 | Rehearse 3 full runs with a timer; fix the slowest parts |
| H23:00-H23:30 | Final device check (section 6); charge everything |
| H23:30-H24 | Buffer. Don't change code. |

### Rest plan (staggered, so the backend is never unattended)
| Slot | Resting | Awake & covering |
|---|---|---|
| H13-H14:30 | Harshavi, Tanishka | Rishi, Aditya, Ayaan |
| H14:30-H16 | Rishi, Ayaan | Aditya, Harshavi, Tanishka |
| H16-H17:30 | Aditya | everyone else |
Eat at H5 and H11. Water on the table.

### Who waits for whom (and how they don't get blocked)
| Waits for | What | Until then |
|---|---|---|
| Everyone → Rishi | server (H2), IP (H8) | mocks / example answers |
| Harshavi, Rishi → Aditya | AI answers | Aditya's stubs (H2) |
| Everyone → Tanishka | seed data (H2) | Rishi's minimal 5 people |
| Tanishka → Harshavi | shared UI + `api.js` (H2:30) | plain layout first |
| Ayaan → Rishi | `/api/band/...` | Serial commands for testing |

---

## 6. Demo-day setup

| Item | Setting |
|---|---|
| Hotspot | one phone, mobile data ON, name and password written on a sticky note |
| Server | Aditya's laptop, plugged in, sleep **off**, firewall "Allow" for Python and Node |
| Backend | `uvicorn app.main:app --host 0.0.0.0 --port 8000` |
| Frontend | `npm run dev -- --host` (or a built version), opened at `http://<IP>:5173` |
| `.env` | demo keys, `ESC_STEP_SECONDS=20` (ladder moves every 20 s on stage) |
| Devices on stage | Ma's tablet/phone (Elder Mode) · "Rohan" phone · "Priya" phone · projector laptop · band on a teammate |
| Telegram | the "Rohan" phone has notifications ON, sound up |
| Reset | `/api/demo/reset` before every run |

---

## 7. Demo script (about 5 minutes)

| # | Time | What we show | Who presses |
|---|---|---|---|
| 1 | 0:30 | The problem: the Sharma family's WhatsApp mess (one slide) | presenter |
| 2 | 0:30 | Setup: template + Care Circle + roles (show, don't build live) | Harshavi |
| 3 | 1:15 | **BP tablet "due now"** → Elder Mode reads aloud → band taps → nobody responds → Rohan's phone alert + Telegram → Rohan taps Done → band `done` | Rishi (demo button), Tanishka (Elder), Ayaan (band) |
| 4 | 0:45 | Photo of prescription → AI suggests medicines → Priya confirms | Aditya |
| 5 | 0:45 | "End shift" → AI handover → Priya taps **"I've got it"** | Harshavi |
| 6 | 0:30 | Gap warning "Thursday evening empty" → Assign; Ask: "Did Ma take all her tablets?" | Aditya / Harshavi |
| 7 | 0:30 | Band finale: walk to a step → **stair warning** taps → shows in the family feed | Ayaan |
| 8 | 0:15 | "And it also does…" slide: QR card, doctor link, digest, patterns, workload, privacy | presenter |

If anything fails on stage: **play the backup video for that step** and keep talking.

---

## 8. Pitch: slides and owners (everyone presents their own part)

| Slide | Owner |
|---|---|
| Problem + Ma's story + R3 in one line | Tanishka |
| Our solution + the family's day (screens) | Harshavi |
| Live demo (section 7) | everyone |
| How the AI works + why it's trustworthy | Aditya |
| The Saaya Band + honest limits + next version | Ayaan |
| Architecture + privacy + scaling + cost | Rishi |
| R3 checklist slide + "and it also does…" | Harshavi |
| Close: impact + what's next | Rishi |

**Scaling answer (if judges ask):** swappable AI (no lock-in), most features are plain code so AI is used only
~15-25 times a day per family, rough estimate ₹20-50 per family per month (check real prices first),
local AI option for care homes so data stays on site, paid plans for home-nursing agencies.

---

## 9. Risks and backups

| Risk | Backup |
|---|---|
| Internet drops | Everything runs on the hotspot; AI uses cache; Telegram is the only thing that stops |
| AI provider fails / free limits hit | DeepSeek → Gemini → NVIDIA → cache → plain text. Fresh demo key kept unused until stage. |
| Band wire comes loose | Band demo is last; backup video; spare jumpers; hot glue/tape |
| Phone can't install the app or use the mic (no HTTPS) | Use the browser tab; do voice on the laptop (`localhost`), or Rishi's HTTPS tunnel |
| Merge conflicts late | Feature freeze at H20; Rishi resolves |
| Laptop sleeps during demo | Sleep off, charger in, test 30 min before |
| Hardware not allowed | Software-only demo still covers all of R3; show the band as a video "prototype" |

---

## 10. Glossary (for beginners)
- **Backend / server:** the program that stores data and does the logic. Phones talk to it.
- **Endpoint / API:** an address on the server like `/api/tasks` that returns or saves data.
- **Contract:** our agreement on the exact endpoint names and data shapes, so parts fit together.
- **Mock:** fake data used until the real server is ready.
- **WebSocket (`/ws`):** a live connection so screens update instantly without refreshing.
- **Event:** one recorded thing that happened ("Ma marked BP tablet done at 8:04").
- **Seed:** the demo data loaded into an empty database.
- **Branch / PR:** your own copy of the code to work on / a request to add it to `main`.
- **`.env`:** a private settings file with keys. Never shared, never committed.
- **IP address:** the laptop's address on the hotspot, e.g. `192.168.43.10`.
- **Fallback:** the backup that's used automatically when the main option fails.
