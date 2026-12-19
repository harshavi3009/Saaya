# Saaya contract (owner: Rishi; ask him before changing)

All parts must follow this. Times are local ISO strings without timezone: `"2026-12-27T08:00:00"`.
Dates: `"2026-12-27"`. All API paths start with `/api`. JSON everywhere. No login: the caller passes its person id.

## People (fixed ids, created by the seed)
| id | name | role |
|---|---|---|
| `ma` | Ma (Sunita Sharma, 72) | `elder` |
| `rohan` | Rohan (son, lives with Ma) | `lead` |
| `priya` | Priya (daughter, 15 min away) | `caregiver` |
| `amit` | Amit (son, in Pune) | `caregiver` |
| `meena` | Meena (house help) | `helper` |
Roles: `elder`, `lead`, `caregiver`, `helper`. Helpers only see tasks assigned to them.

## Data shapes
**Person** `{"id","name","role","phone"}`
**Circle** `{"id":"sharma","name","elder_id":"ma","people":[Person]}`
**ElderProfile** `{"elder_id","age","blood_group","allergies":[str],"conditions_note","contacts":[{"name","phone"}]}`
**Task**
```json
{"id":12,"title":"BP tablet","kind":"medicine","due_at":"2026-12-27T08:00:00","repeat":"daily",
 "assignee_id":"ma","status":"pending","esc_step":0,"notes":"Small white tablet","photo_url":null,
 "done_at":null,"done_by":null,"source":"manual"}
```
- `kind`: `medicine|meal|walk|check|appointment|chore|bill|other`
- `repeat`: `none|daily|weekly` (server copies daily/weekly tasks to the new day)
- `status`: `pending|reminding|done|missed|cancelled`; `esc_step`: 0-4
- `source`: `manual|template|ai`
**TaskCreate** = Task fields `title, kind, due_at, repeat?, assignee_id?, notes?, source?` + `created_by`
**TaskDraft** = TaskCreate + `"confidence":"high|low"` + `"why"`. Never saved until a human confirms (POST /api/tasks, `source:"ai"`).
**Shift** `{"id","person_id","start","end","label"}` (label e.g. "Morning", "Evening", "Bills & calls")
**Swap** `{"id","shift_id","from_id","to_id","status":"open|accepted|cancelled"}`
**HandoverSummary** `{"text","done":[str],"missed":[str],"pending":[str],"upcoming":[str]}`
**Handover** `{"id","shift_id","from_id","to_id","summary":HandoverSummary,"status":"waiting|acknowledged|overdue","created_at","ack_at"}`
**Event** `{"id","at","type","source","actor_id","task_id","data":{}}`; `source`: `app|elder|band|ai|system|telegram`

## Event types (`type` → `data`)
`task.created` · `task.updated` · `task.reminded {step}` · `task.escalated {step, to:[ids]}` · `task.done {by, source}` ·
`task.missed` · `sos {by}` · `band.heartbeat {rssi}` · `band.obstacle {distance_cm}` · `band.drop {distance_cm, baseline_cm}` ·
`shift.swap_requested` · `shift.swap_accepted {by}` · `handover.created` · `handover.acknowledged {by}` · `handover.overdue` ·
`reading.bp {sys, dia}` · `reading.sugar {mg_dl}` · `note {text}`

## Escalation ladder (Rishi's loop; step length = `ESC_STEP_SECONDS`)
| Step | When | What happens |
|---|---|---|
| 0 | `due_at` | status `reminding`; elder screen + band `remind` |
| 1 | +1 step | remind elder + band again |
| 2 | +2 steps | alert the on-duty person (live + Telegram) |
| 3 | +3 steps | alert the next caregiver (lead first, then others) |
| 4 | +4 steps | alert everyone; after +1 more step status `missed` (can still be marked done) |
Marking done at any step stops the ladder, sends band `done`, broadcasts the updated task.

## Live updates: WebSocket `/ws` (server → browser only)
`{"kind":"event","event":Event}` · `{"kind":"task","task":Task}` · `{"kind":"handover","handover":Handover}` ·
`{"kind":"alert","level":2,"title","body","task_id","to":[ids]}` (level = ladder step; `sos` uses level 4) ·
`{"kind":"reset"}` (sent after `/api/demo/reset`: the app should reload its data, e.g. `location.reload()`)

## Endpoints: Rishi (`backend/app/routers/`)
| Method & path | Body / query | Returns |
|---|---|---|
| GET `/api/health` | | `{"ok":true}` |
| GET `/api/circle` | | Circle |
| GET `/api/elder/profile` | | ElderProfile |
| GET `/api/tasks` | `?date=` (default today) | [Task] |
| POST `/api/tasks` | TaskCreate | Task |
| PATCH `/api/tasks/{id}` | any Task fields | Task |
| POST `/api/tasks/{id}/done` | `{"by","source"}` | Task |
| GET `/api/elder/now` | | `{"now":Task or null,"next":Task or null}` |
| GET `/api/elder/today` | | [Task] for `ma` today |
| POST `/api/sos` | `{"by"}` | `{"ok":true}` |
| GET `/api/shifts` | `?from=&to=` (dates) | [Shift] |
| GET `/api/on-duty` | | `{"person_id","shift":Shift}` |
| POST `/api/swaps` | `{"shift_id","from_id"}` | Swap |
| GET `/api/swaps` | `?status=open` | [Swap] |
| POST `/api/swaps/{id}/accept` | `{"by"}` | Swap (shift moves to `by`) |
| GET `/api/handovers` | `?status=waiting` | [Handover] |
| POST `/api/handovers/{id}/ack` | `{"by"}` | Handover |
| GET `/api/events` | `?since_id=&limit=50&types=a,b` | [Event] newest first |
| POST `/api/band/event` | `{"band_id","type","distance_cm"?,"rssi"?}` | `{"ok":true}` |
| GET `/api/band/{band_id}/next` | | `{"pattern":"remind"/"done"/"stop"/"obstacle"/"sos_ack"/null}` |
| POST `/api/demo/reset` | | wipes everything, reloads `app.seed.load()` (built-in minimal data if the seed writes nothing), broadcasts `{"kind":"reset"}` |
| POST `/api/demo/due-now/{task_id}` | | sets `due_at` = now (starts the ladder) |
| POST `/api/demo/end-shift` | | ends the current shift now → creates a handover (409 if no one to hand over to, 404 if no shift is running) |
Notes: `/api/shifts` takes `from` and `to` as dates. `POST /api/band/event` accepts `type` with or without the `band.` prefix.
`/api/swaps/{id}/accept` returns 409 if the swap is no longer open. A `task.done` event from Telegram has `source:"telegram"`.
Python helpers others may import: `log_event(type, source, actor_id=None, task_id=None, data=None)`, `broadcast(msg)`.

## Endpoints: Aditya (`backend/app/routers/ai.py`). Every response also has `"provider":"deepseek|gemini|nvidia|cache"`
| Method & path | Body / query | Returns |
|---|---|---|
| POST `/api/ai/handover` | `{"shift_id"}` | HandoverSummary |
| POST `/api/ai/ask` | `{"question","asked_by"}` | `{"answer","source_event_ids":[ids],"confidence"}` |
| POST `/api/ai/read-photo` | multipart `file`, `kind=prescription/slip` | `{"drafts":[TaskDraft],"raw_text"}` |
| POST `/api/ai/voice-task` | `{"text","by"}` | `{"draft":TaskDraft}` |
| GET `/api/ai/gaps` | `?days=7` | `{"gaps":[{"start","end","message","suggested_person_id"}],"clashes":[{"task_ids","message"}]}` |
| GET `/api/ai/digest` | `?date=` | `{"text","stats":{"done","missed","pending"}}` |
| GET `/api/ai/patterns` | | `{"items":[{"message","severity":"info/watch"}]}` |
| GET `/api/ai/workload` | `?days=7` | `{"people":[{"id","name","done","share"}],"suggestion"}` |
| POST `/api/ai/warm` | | `{"ok":true}`, or with the report version `{"ok","saved","not_saved","items":[{"what","provider"}]}` (`ok:false` = some items got no real AI answer). Run once before the demo, with keys + internet |
Python function Rishi calls: `write_handover(session, shift_id) -> HandoverSummary dict` (never raises; falls back to a plain list).

## Endpoints: Tanishka (`backend/app/routers/public.py`)
| Method & path | Body / query | Returns |
|---|---|---|
| GET `/api/emergency/{elder_id}` | | name, age, blood_group, allergies, medicines `[{"name","when"}]`, contacts. Nothing else. |
| POST `/api/doctor-links` | `{"created_by","hours":24}` | `{"token","url","expires_at"}` |
| GET `/api/doctor/{token}` | | summary `{"elder","period","adherence":{"taken","missed"},"readings","medicines","family_questions","expires_at"}`; 410 if expired |
Python function Rishi calls: `notify.send(person_id, text) -> bool` (Telegram; never raises).

## Band tap patterns (servo)
Band id is `band-1` (patterns with no target go to every band that has contacted the server).
`remind` 1 long tap · `done` 2 short taps · `stop` 3 quick taps ×3 (drop/stairs) · `obstacle` fast taps for 2 s · `sos_ack` 3 slow taps.
The band decides `stop`/`obstacle` by itself instantly; the server only queues `remind`, `done`, `sos_ack`.

## Frontend routes
`/` person picker · `/family/*` Harshavi · `/elder` Tanishka · `/emergency/:elderId` and `/doctor/:token` Tanishka (public).
Frontend calls relative `/api/...` and `/ws` (Vite proxies to the backend).
