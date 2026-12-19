# Team setup and daily workflow (everyone reads this once)

## 1. Install before the hackathon
| Tool | Who | Where |
|---|---|---|
| Git | Everyone | git-scm.com (keep the default options) |
| VS Code | Everyone | code.visualstudio.com |
| Node.js LTS | Rishi, Harshavi, Tanishka | nodejs.org |
| Python 3.11 or newer | Rishi, Aditya, Tanishka | python.org (tick **"Add python.exe to PATH"** on the first screen) |
| Arduino IDE 2 + "esp32" board package + ESP32Servo library | Ayaan, Aditya | arduino.cc |
| Your AI tool | Claude Code: Rishi, Harshavi, Ayaan · Pi: Aditya, Tanishka | |

Check it worked: open PowerShell and run `git --version`, `node --version`, `python --version`.

## 2. Get the code
1. Make a GitHub account (if you don't have one) and accept Harshavi's invite to the `saaya` repo.
2. In PowerShell, go to where you keep projects, then:
   ```
   git clone https://github.com/<harshavi-github-username>/saaya.git
   cd saaya
   ```

## 3. The loop you repeat for every task
```
git checkout main
git pull
git checkout -b yourname/short-task-name
```
Now work with your AI (section 4). When the task works:
```
git add .
git commit -m "Short description of what you did"
git push -u origin yourname/short-task-name
```
Open the repo on github.com → click **"Compare & pull request"** → fill in the template → **Create pull request**.
Tell Rishi in the team chat. After he merges it, start again from the top for your next task.

## 4. Using your AI with our files
The repo has small instruction files (`AGENTS.md`, `CLAUDE.md`) that your AI reads automatically, plus
`docs/CONTRACT.md` (how all parts connect) and `docs/tasks/<yourname>.md` (your task list).

1. Open PowerShell **in your own folder** (e.g. `cd frontend`, `cd backend\app\ai`, `cd band`).
2. Start your AI: `claude` (Claude Code) or `pi` (Pi).
3. First message, every session:
   > Read docs/tasks/<yourname>.md and docs/CONTRACT.md. Do task <ID> only. Explain each step simply,
   > ask me before adding any library, and tell me exactly how to test it when you're done.

   (If your AI says it can't find the files, it's started in the wrong folder. Paths are from the repo root,
   so you can also say "the repo root is two folders up".)
4. **One task per session.** When a task is done and committed, start a fresh session (`/clear` in Claude Code,
   or start a new Pi session). This saves a lot of usage.
5. When something breaks, paste only the **last ~30 lines** of the error, not the whole log.
6. Never paste API keys into the chat. Keys go only in `backend\.env`.

## 5. Team network
- One phone runs a **hotspot with mobile data on**. Everyone's laptop and the band join it.
- Rishi posts the **server IP** in the team chat (e.g. `192.168.43.10`). Use it as:
  - backend: `http://<IP>:8000` (test page: `http://<IP>:8000/docs`)
  - app: `http://<IP>:5173`
- Windows will ask "Allow Python / Node on networks?" → click **Allow** (private and public).

## 6. If you're stuck
**15-minute rule:** stuck for 15 minutes → ask in the team chat with a screenshot. Don't lose an hour alone.
