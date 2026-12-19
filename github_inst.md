# GitHub instructions for Saaya

Repo: **https://github.com/harshavi3009/Saaya**
Owner: Harshavi (created the repo) · Reviewer and merger: Rishi

## The golden rules
1. **Nobody pushes directly to `main`.** Every change goes: branch → commit → push → Pull Request (PR) → Rishi reviews → merge.
2. **One branch per task**, named `yourname/short-task`, e.g. `tanishka/elder-mode`, `aditya/handover-ai`.
3. **Only change files in your own folders** (see `AGENTS.md`). Need a change in someone else's folder? Ask them.
4. **Never use** `git push --force`, `git reset --hard` on a shared branch, or delete someone else's branch.
5. **No AI co-authors.** Commits and PRs must not contain `Co-Authored-By: Claude`, "Generated with Claude Code"
   or any other AI credit line. (Setup below.)
6. **Never commit secrets**: `.env`, API keys, tokens, `node_modules`, `.venv`, database files.

## One-time setup (everyone)
```
git clone https://github.com/harshavi3009/Saaya.git
cd Saaya
git config user.name "Your Name"
git config user.email "the-email-on-your-github-account"
```

### Turn off AI co-author lines
**Claude Code users (Rishi, Harshavi, Ayaan):** open (or create) the file `%USERPROFILE%\.claude\settings.json`
and put this in it (if the file already has settings, add the `attribution` part inside the existing `{ }`):
```json
{
  "attribution": {
    "commit": "",
    "pr": "",
    "sessionUrl": false
  }
}
```
Save it, restart Claude Code, and run `/status` to check it loaded.

**Pi users (Aditya, Tanishka):** at the start of each session, tell your AI:
"Never add Co-Authored-By lines or any AI credit to commits or PR descriptions."

**Everyone, double-check before pushing:** run `git log -1`. If you see a `Co-Authored-By` line, run
`git commit --amend`, delete that line in the editor, save, close, then push.

## Harshavi: protect `main` (do this once, right after creating the repo)
GitHub → Saaya → **Settings → Branches → Add branch ruleset / protection rule** for `main`:
- ✅ Require a pull request before merging (1 approval)
- ✅ Block force pushes
- ✅ Restrict deletions

Then **Settings → Collaborators**: Rishi = **Admin** (he merges), Aditya, Ayaan, Tanishka = **Write**.

## The loop for every task
```
git checkout main
git pull
git checkout -b yourname/short-task
```
Work with your AI. When the task works and you've tested it:
```
git add .
git status            (check: only YOUR files are listed, no .env)
git commit -m "Short, clear description"
git pull origin main  (bring in everyone else's latest work)
git push -u origin yourname/short-task
```
On github.com → **Compare & pull request** → fill the template (what, how to test, screenshots) → **Create**.
Post the link in the team chat for Rishi.

## Rishi: reviewing and merging
- Check: only the owner's folders changed, no secrets, no AI credit lines, it runs.
- Merge with **"Squash and merge"** (keeps `main` clean, one commit per task). Then **Delete branch**.
- Review within ~15 minutes during the hackathon.

## If `git pull origin main` shows a merge conflict
1. Don't panic, and don't delete anything.
2. Ask your AI: "Help me resolve this merge conflict. Keep both sides' changes where possible and
   don't remove anyone else's code."
3. If the conflict is in someone else's file, stop and ask that person or Rishi.
4. After fixing: `git add .` → `git commit` → `git push`.

## After your PR is merged
```
git checkout main
git pull
```
Start your next task with a new branch. Never keep working on an already-merged branch.

## Quick "did I break someone's work?" checklist
- [ ] `git status` shows only my files
- [ ] I pulled the latest `main` before pushing
- [ ] My PR description says how to test it
- [ ] No `Co-Authored-By` / AI credit lines (`git log -1`)
- [ ] No `.env` or keys
