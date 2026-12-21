# Tailor Rule Activity Report (7 days)

> This report summarizes rule-store activity only. It does not measure AI compliance or violation rates.

- Window: `2026-12-13T12:00:00+00:00` → `2026-12-20T12:00:00+00:00`
- Generated: `2026-12-20T12:00:00+00:00`
- Store total: 3 rule(s) (2 active: 1 global, 1 project; 1 disabled), 1 pending candidate(s), 1 legacy pack(s)

## Activity in Window

| Metric | Count |
| --- | ---: |
| Rules added (direct) | 1 |
| Rules confirmed (from candidates) | 1 |
| Rules disabled | 1 |
| Rules enabled | 0 |
| Rules superseded | 0 |
| Candidates created | 2 |
| Candidates rejected | 0 |
| Conflicts decided | 0 |
| Legacy packs imported | 1 |
| Sync writes | 2 |
| Events in window / total | 10 / 10 |

## Growth

> Based on in-session correction events recorded via the skill or CLI; session logs are not scanned, and this does not measure every correction or AI compliance.

- Corrections recorded in window: 2
- Recurrences (correction matched an active rule id): 1
- Recurrence rate: 1/2 = 50.0%
- Previous window: 1/2 = 50.0%

### Top Recurring Rules

- **r-0001** x1 (active) [global] `communication`: Answer with the conclusion first, then list the steps.
- **r-0099** x1 (missing): (rule file not found)

### Prune Summary

- High recurrence rules: 0
- Stale pending candidates: 0
- Near-duplicate pairs: 0
- Budget warnings: 0

_Run `tailor prune` for details; it is read-only._

## Categories

| Category | Active | Disabled | Total |
| --- | ---: | ---: | ---: |
| communication | 1 | 0 | 1 |
| workflow | 0 | 1 | 1 |
| tooling | 0 | 0 | 0 |
| output | 0 | 0 | 0 |
| boundary | 0 | 0 | 0 |
| project | 1 | 0 | 1 |

## Pending Candidates

- **c-0002** [global] `output`: Prefer concise unified diffs in code review notes.

## Legacy Packs

- **l-0001** [global] `~/.codex/AGENTS.md` (sha256: `0123456789ab...`, imported `2026-12-19T09:00:00+00:00`)

## Sync Targets

| Target | Scope | Path | Last Written | Rules | Legacy | Writes in Window |
| --- | --- | --- | --- | ---: | ---: | ---: |
| dsh | global | `~/.dsh/AGENTS.md` | `2026-12-20T10:30:00+00:00` | 1 | 1 | 1 |
| dsh | project | `/path/to/repo/AGENTS.md` | `2026-12-20T11:00:00+00:00` | 2 | 0 | 1 |
