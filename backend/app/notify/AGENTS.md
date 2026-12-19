# Notify module — for AI agents

## Purpose
Send Telegram messages to family members. Used by:
- Escalation ladder (Rishi's loop)
- Nightly digest (Tanishka's T9)
- Handover acknowledgments
- SOS alerts

## Public API (backend/app/notify/__init__.py)

```python
from backend.app.notify import send, send_alert, send_digest, send_handover

send(person_id: str, text: str) -> bool
send_alert(person_id: str, title: str, body: str, task_id: int | None = None) -> bool
send_digest(person_id: str, digest_text: str) -> bool
send_handover(person_id: str, summary_text: str) -> bool
```

All return `bool` (True = sent, False = failed). **Never raise.**

## Configuration (via `.env`)

```
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
TELEGRAM_CHAT_IDS=ma=111111,rohan=222222,priya=333333,amit=444444,meena=555555
```

Get chat IDs:
1. Message @BotFather → `/newbot` → save token
2. Each person sends any message to the bot
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates`
4. Read `message.chat.id` for each person

## Person IDs (from CONTRACT.md)
- `ma` — elder
- `rohan` — lead
- `priya` — caregiver
- `amit` — caregiver
- `meena` — helper

## Implementation notes
- `send()` loads config lazily on first call
- Uses `requests` with 10s timeout
- Logs errors to `logging.getLogger(__name__)`
- `parse_mode=HTML` for bold/italic

## Testing
```bash
# Set env vars first
export TELEGRAM_BOT_TOKEN=...
export TELEGRAM_CHAT_IDS=rohan=123456

python -m backend.app.notify.telegram rohan "Test from Saaya"
```