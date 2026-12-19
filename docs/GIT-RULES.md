# Git rules (short)

1. Never push straight to `main`. Always: branch → commit → push → Pull Request (PR) → Rishi merges.
2. Branch name: `<name>/<short-task>`, e.g. `harshavi/today-screen`, `aditya/handover-ai`.
3. Before starting new work: `git checkout main` then `git pull` then `git checkout -b <name>/<task>`.
4. Small PRs (one feature each). Open a PR at least every 2-3 hours so others get your work.
5. PR description: what it does, how to test, screenshots for screens. Use the template.
6. Only touch your own folders (see `AGENTS.md`). Shared files and `docs/CONTRACT.md`: Rishi only.
7. Merge conflict? Don't panic: ask your AI "help me resolve this merge conflict, keep both changes where possible",
   or ask Rishi.
8. Never commit `.env`, API keys, `node_modules`, `.venv` or the database file.
9. Rishi reviews PRs within ~15 minutes during the hackathon. Ping him on the team chat.
10. Feature freeze at H20: after that only bug fixes. Final version is tagged `v1.0`.
