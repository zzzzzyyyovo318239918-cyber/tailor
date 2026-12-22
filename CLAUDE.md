# CLAUDE.md

The repository's agent instructions live in [AGENTS.md](AGENTS.md). Read it
before changing anything, then read [docs/PLAN.md](docs/PLAN.md) and
[docs/ISSUES.md](docs/ISSUES.md).

Follow the **Checkpoint & backup protocol (multi-model work)** in AGENTS.md:
run `node scripts/checkpoint.mjs "<summary>"` after each coherent change, never
overwrite another model's uncommitted work, and do not push, rewrite history,
or discard work without the user's approval.

For multi-agent roles and handoff rules, read [docs/AGENT_ROLES.md](docs/AGENT_ROLES.md).
