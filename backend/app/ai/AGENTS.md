# AI module rules (owner: Aditya)

- `client.py`: one function `chat(messages, json_mode=True)` that tries DeepSeek → Gemini → NVIDIA (env names in
  `.env.example`), with a timeout. `vision(image_bytes, prompt)` tries Gemini vision → NVIDIA vision.
  Return the text plus which provider answered.
- Every feature: (1) plain Python collects only the needed facts from the DB, (2) the model gets those facts plus strict
  instructions, (3) reply is JSON in the shape from `docs/CONTRACT.md`, validated; retry once if invalid.
- Prompt rules (put in every system prompt): use ONLY the given facts; if unknown say so; never invent medicines,
  doses or diagnoses; short, simple English; first names only.
- Counting, finding empty shifts, comparing numbers: do it in Python, not with the model. The model only writes words.
- If all providers fail: return the last good answer from a small in-memory cache, else a plain fallback built in Python.
  Never raise to the caller; never let the app crash.
- Send no phone numbers or other personal details to the models.
