# Notify module rules (owner: Tanishka)

- `telegram.py`: `send(person_id, text) -> bool`. Look up chat id from env `TELEGRAM_CHAT_IDS` (`rohan=123,priya=456`).
  Call `https://api.telegram.org/bot<TOKEN>/sendMessage` with httpx. Timeout 5 s. Never raise; return False on error.
- `__init__.py` exposes `send` so others call `from app.notify import send`.
- Bridge (later task): a background task polls `getUpdates`; a family member replying "done" marks the task that is
  currently escalating to them as done (source `telegram`) by calling the same service Rishi's done endpoint uses.
- Keep messages short, with an emoji for the level, e.g. "⚠️ Ma hasn't taken BP tablet (8:00). Reply done when sorted."
