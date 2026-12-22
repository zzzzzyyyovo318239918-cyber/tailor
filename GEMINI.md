# GEMINI.md

Read [AGENTS.md](AGENTS.md) before changing anything in this repository, then read
[docs/PLAN.md](docs/PLAN.md) and [docs/ISSUES.md](docs/ISSUES.md).

In particular, follow the **Checkpoint & backup protocol (multi-model work)** in
AGENTS.md: run `node scripts/checkpoint.mjs "<summary>"` after each coherent change,
never overwrite another model's uncommitted work, and do not push, rewrite
history, or discard work without the user's approval.

Your default role in this project is **Direction Reviewer / Red Team** (read-only
review by default; write code only on a task branch assigned by the user or DSH).
Read [docs/AGENT_ROLES.md](docs/AGENT_ROLES.md) for the DSH / Codex / Gemini division
of labor, handoff format and task routing.
