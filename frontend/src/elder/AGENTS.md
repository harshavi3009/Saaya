# Elder Mode — for AI agents

## Purpose
Single-task, high-contrast interface for Ma (elder). One screen, huge text, big buttons, read-aloud.

## Route
`/elder` — served by `ElderMode.jsx`

## Components

| File | Purpose |
|------|---------|
| `ElderMode.jsx` | Main page: header, NowCard, What's Today button, SOS, WS listener |
| `NowCard.jsx` | Current task card: icon, title, notes, time, repeat, huge Done button, speaking indicator |
| `WhatsToday.jsx` | Modal: full day's tasks grouped by status, summary chips, read-aloud button |
| `SOSButton.jsx` | Red header button, pulses |
| `SOSConfirmModal.jsx` | Confirmation dialog with voice prompt |
| `LanguageToggle.jsx` | EN / हिंदी toggle in header |

## Data Flow

```
ElderMode.jsx
  ├─ useEffect: fetch /api/elder/now + /api/elder/today
  ├─ WebSocket /ws → live updates (task changes, reminders)
  ├─ onDone(taskId) → POST /api/tasks/{id}/done {by:"ma", source:"app"}
  ├─ speak(text) → Web Speech API (lang: en-IN / hi-IN)
  └─ SOS → POST /api/sos {by:"ma"}
```

## Speech (Web Speech API)

```js
const utterance = new SpeechSynthesisUtterance(text)
utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
utterance.rate = 0.9
window.speechSynthesis.speak(utterance)
```

- `speakTask(task)` — reads current task title + notes
- `speakToday()` — reads all pending tasks for the day
- Auto-triggers on WS `task.reminded` event for current task

## Reminder State (T4)

When task status = `reminding`:
- NowCard gets `pulse-animation` (border pulse)
- `speakTask()` called automatically via WS
- Speaking indicator shows in place of Done button
- Green checkmark pop animation on done

## Hindi Support

All UI strings in `TEXTS` object in `ElderMode.jsx`.
Speech uses `hi-IN` locale.

## Testing

1. Start backend: `uvicorn app.main:app --reload`
2. Start frontend: `npm run dev` (port 5173)
3. Open `http://localhost:5173/elder`
4. Use demo buttons: `POST /api/demo/due-now/{task_id}` to trigger reminder
5. Test speech on actual phone/tablet (voices differ)