# Tanishka: your role in one page

**You build everything Ma sees, plus the parts that reach outside the app:** Elder Mode (one task at a time,
big Done button, read-aloud, "What's today?", SOS), the emergency QR card, the doctor summary link,
**Telegram alerts**, and the **Sharma family demo data** everyone tests with. You also lead **testing** at the end.

## Before the hackathon
- [ ] Install Git, Node LTS, Python 3.11+, VS Code, Pi (see `TEAM-SETUP.md`). Accept Harshavi's repo invite.
- [ ] Telegram: message **@BotFather** → `/newbot` → save the token (never share it publicly).
      Ask each teammate to send any message to the bot, then open
      `https://api.telegram.org/bot<TOKEN>/getUpdates` to read everyone's chat ID. Map them to Rohan/Priya/Amit roles
      for the demo (e.g. Rishi's phone plays "Rohan").
- [ ] Write the Sharma family's week on paper (tasks, who did what, the empty Thursday evening).

## What you build (IDs match `docs/tasks/tanishka.md`)
| Stage | Hours | Your work |
|---|---|---|
| 1 Foundation | H0-H2 | T1 demo data (seed). **Merge by H2**: everyone tests with it · T2 Telegram `send()` |
| 2 Elder Mode | H2-H8 | T3 now card, Done, "What's today?", SOS · T4 reminder pulse + sound + read-aloud, Hindi toggle |
| 3 Connect | H8-H12 | T5 Elder Mode on the real server, next to the band |
| 4 Extras | H12-H18 | T6 emergency QR · T7 doctor link page · T8 reply "done" in Telegram · T9 nightly digest to Telegram |
| 5 Testing | H18-H21 | T10 run the demo 3 times, log bugs as GitHub issues · T11 record backup videos |
| 6 Pitch | H21-H24 | Pitch + rehearsal with everyone |

## Who you depend on
- **Harshavi's** shared components and `api.js` (~H2:30). Start Elder Mode layout before that with plain HTML/CSS.
- **Rishi's** server for real data (H8); **Aditya's** digest for T9.

## Your demo moment and pitch part
- Demo: Ma's tablet reads "BP tablet" aloud; Ma taps Done; Rohan's phone buzzes with a Telegram alert.
- Pitch slide: **the problem + Ma's experience** (why the elder must be a real user).

## Tips
- Elder Mode should look almost empty. If you're adding a fourth button, don't.
- Test read-aloud on the actual demo phone/tablet; voices differ between devices.
