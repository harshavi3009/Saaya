# Elder Mode rules (owner: Tanishka)

- Route `/elder`. For Ma, 72, maybe low vision: ONE task at a time, huge text (min 28 px), very high contrast,
  max 3 buttons on screen: Done, What's today?, SOS.
- Data: `api.elderNow()` every 10 s + live `task` / `alert` messages from `useLive`.
- When a task is `reminding`: card pulses, a gentle sound plays, and the text is read aloud with
  `speechSynthesis` (lang `hi-IN` or `en-IN`; Marathi voice may not exist, fall back to Hindi).
- Done → `api.markDone(id, {by:"ma", source:"elder"})` → big green "Done ✓" for 3 s.
- SOS → confirm screen ("Send help? Yes / No") → `api.sos("ma")`.
- Language toggle EN / हिंदी for the fixed labels. Reuse `src/shared/ui` components where they fit.
