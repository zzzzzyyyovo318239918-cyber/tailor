---
name: tailor
description: Use when the user says "记下来" (remember this) or "复盘" (retro) to save a personal behavior rule, on any explicit user correction to record a correction event, for a weekly review ("周报") to show the Growth report and prune suggestions, and at the end of a substantive task to run silent four-way closeout routing (update isolated ZHE-12 v3 AI auto-profile via PROFILE.md, pool a self-review candidate rule via `tailor candidate --source-kind self-review`, or log an execution-gap recurrence via `tailor correction --source self-review`). A rule is active only after explicit user confirmation. Tailor stores behavior rules only, not facts or memories.
---

# Tailor — capture personal rules & closeout growth loop

Tailor keeps the user's confirmed personal rules and isolated dynamic profile synced across DSH (`~/.dsh/AGENTS.md`), Codex (`~/.codex/AGENTS.md`), Antigravity (`~/.gemini/config/GEMINI.md`, 24,000-byte budget), and Claude Code (`~/.claude/CLAUDE.md`). This skill is the conversation side of Tailor; the `tailor` CLI is the only thing that writes rules, candidates, events, profiles, or target files.

## Host attribution & multi-host sync

Always pass the **actual active host** to CLI attribution flags:
- `--agent <dsh|codex|antigravity|claude-code>` on `tailor candidate` and `tailor correction`;
- `--source-agent <dsh|codex|antigravity|claude-code>` on `tailor add`.

After any user-confirmed rule write (`tailor add` / `tailor confirm`), default to running **`tailor sync --all`** so DSH, Codex, and Antigravity stay in sync (and also run `tailor sync --all --project <project dir>` if the rule is project-scoped).

## ZHE-12 v3 AI auto-profile (isolated `zone: "ai"`)

For background and collaboration-habit observations (Direction 1 below), follow [PROFILE.md](PROFILE.md). Never modify `zone: "user"`, never touch `~/.tailor/` from profile flows, never put behavior directives into profile cards, and prefer `NONE` over noisy paraphrases.

## Before you start

1. Check the CLI: run `tailor --version` in the shell (on Windows PowerShell, use `tailor.cmd --version` if script execution is blocked). If it is missing, tell the user how to install it (`npm install && npm run build && npm link` in the Tailor repo) and stop. **Never edit `AGENTS.md` / `GEMINI.md` / `CLAUDE.md` by hand.**
2. Read the current rules: `tailor list --json`.
3. Remember the hard rules below. They override any request to "just save it".

To install or refresh this skill after building the CLI, run `tailor install-skill --force`. It copies `SKILL.md` and `PROFILE.md` to `$DSH_AGENTS_HOME/skills/tailor` (default `~/.agents/skills/tailor`).

## Hard rules

- **Never call `tailor add` before the user explicitly chooses a confirm option for that rule.** Use `ask_user_question` (or plain text if the tool is unavailable) and wait. AI self-review may only create pending candidates (`tailor candidate --source-kind self-review`), never active rules.
- **Do not store facts or memories as rules.** "Remember my name / my project state / that I use X" is not a behavior rule; work background belongs in `PROFILE.md` only if it meets the objective work-context criteria.
- **Never invent, merge, or exaggerate a user quote.** For user corrections (`--source-kind correction`), copy the user's exact words verbatim. For AI self-review (`--source-kind self-review`), pass a **desensitized rework summary** without secrets, credentials, or fake verbatim quote labels. One rule = one behavior (roughly ≤ 200 characters, in the user's language).
- **Do not change scope silently.** Default to `global`. Use `--scope project --project <current project dir>` only when the behavior is clearly project-specific or the user says so.
- **Never resolve a conflict on your own.** If a new rule conflicts with an existing active rule in the same scope, show the existing rule id and its text, and let the user choose: new replaces old (`--supersede <id>`), keep both (`--keep-both`), or keep the old rule (do not add). Pass conflicting ids via `--conflicts-with <ids>`. Cross-scope differences are priority (project > global), not conflicts.
- After a confirmed write, run `tailor sync --all` and tell the user "新会话生效". If the rule is project-scoped, also run `tailor sync --all --project <project dir>`. If sync fails, show the exact command for the user to run.
- **Recording a correction never changes rules.** `tailor correction` only appends a local `correction.observed` event; it never edits rules, candidates, or sync targets, and never needs a confirmation dialog.

## Substantive-task silent four-way closeout protocol（实质性任务收尾静默四向分流协议）

After the main answer of a **substantive task** is completely generated (never for chitchat, quick lookups, or trivial acknowledgments), perform **one in-memory evaluation** — zero dialogs, never block or delay the main task, never scan historical session logs:

### Step 0 — Mandatory two-step loaded-rule pre-check (in memory only)

1. **Step 1 (loaded-rule inventory)**: List in memory every rule ID (`r-NNNN`) already loaded in the current session context (`<user_rules>`, `AGENTS.md`, `GEMINI.md`, or `CLAUDE.md` managed blocks — do not scan session logs) and classify its status in this task: `followed` / `missed` / `conflict`.
2. **Step 2 (separate execution-gap from ordinary collaboration)**: Mark an issue as `missed` (`execution-gap`) **only** when an applicable loaded rule was genuinely not executed and caused avoidable friction. **Do not mislabel ordinary requirement scoping, option confirmation, or design trade-off alignment (`collaboration`) as `missed`.**

### Four-Way Pain-Point Routing（痛点四向分流判定表）

| Direction | Signal / Type | Action | Boundary |
|---|---|---|---|
| **Direction 1** | **长期客观背景 / 协作习惯（Semantic / Profile）** | Follow [PROFILE.md](PROFILE.md) → `tailor user-profile ai-update` | Isolated `~/.tailor-profile/` (`zone: "ai"`) only; objective statement, no directives, never touch `zone: "user"` or `~/.tailor/`. |
| **Direction 2** | **本轮发生可避免同因返工的新行为改进（Procedural / New Rule）** | Run `tailor candidate "<简短可执行单行为规则>" --source-kind self-review --agent <host> --quote "<脱敏返工事实摘要>"` | **Never call `tailor add`.** Store pending candidate only; append **one non-blocking line** at the end of the reply telling the user they can confirm or reject it in one click in the Tailor panel. |
| **Direction 3** | **已有生效规则漏执行（Episodic / Execution-Gap）** | **Strictly forbid creating a duplicate rule.** Run `tailor correction "<脱敏漏执行事实摘要>" --rule <id> --agent <host> --source self-review` | Targets an existing active `r-NNNN` only. When a prose rule recurs repeatedly (`≥ 2` in window), recommend simplifying it or enforcing it via a **mechanical guardrail (hook / lint / test / script)** instead of stacking prose rules. |
| **Direction 4** | **正常协作、需求变更或一次性特例（One-off / Ordinary Collaboration）** | `NONE` (zero writes) | Do not persist; do not interrupt the user. |

## Recording explicit user corrections (growth loop)

When the user explicitly corrects your behavior — including a "记下来" or "复盘" request that states a behavior — record it before the rule flow:

1. Check `tailor list --json` for an active rule that already covers this behavior.
   - Match → run `tailor correction "<exact quote>" --rule <rule-id> --agent <host>` (counts as a recurrence).
   - No match → run `tailor correction "<exact quote>" --agent <host>` (new correction).
   - Add `--project <current project dir>` only when clearly project-specific; use `--source retro` for retroactive backfill.
2. **Record each correction once.** Skip quotes already recorded in this session; never scan session logs, never fabricate quotes.
3. **Low friction:** do not open a dialog to confirm the event itself. Never record quotes containing secrets or private credentials.

## Flow A — "记下来：…" (capture now)

1. Extract the behavior rule from the user's message. If it is a fact/memory, follow the hard rule and stop. Otherwise record the correction event first (see Recording explicit user corrections).
2. Compare with `tailor list --json`: note exact duplicates and likely same-scope conflicts.
3. Draft rule text, category (`communication`, `workflow`, `tooling`, `output`, `boundary`, `project`), scope, and verbatim quote, then ask the user with `ask_user_question`: **确认写入** (recommended), **存为候选稍后定**, **不保存**, **修改文本**.
4. Only after the user chooses:
   - **确认写入**: run `tailor add "<rule>" --category <cat> --scope <global|project> [--project <dir>] --source-agent <host> --source-quote "<exact quote>"` (plus `--conflicts-with <ids>` and `--supersede <ids>` or `--keep-both` only if the user chose that resolution).
   - **存为候选稍后定**: run `tailor candidate "<rule>" --category <cat> --scope <global|project> [--project <dir>] --quote "<exact quote>" --agent <host> [--conflicts-with <ids>]`.
   - **不保存**: do nothing.
   - **修改文本**: show the edited text and ask again before writing.
5. After a confirmed `add`, run `tailor sync --all` (and `tailor sync --all --project <project dir>` if project-scoped) and report a one-line result ("新会话生效").

## Flow B — "复盘" (retro)

1. Review the current conversation for behavior rules the user explicitly corrected or requested (exclude facts, one-off instructions, already-covered active rules). Record any unrecorded explicit corrections first.
2. Present all candidates in a compact table with exact verbatim quote, category, scope, and conflict ids, then use `ask_user_question` to confirm each one.
3. Write only confirmed items with `tailor add ...` (deferred items via `tailor candidate ...`).
4. Run `tailor sync --all` once at the end if anything was added (plus project sync if project-scoped).
5. Run `tailor report --days 7` and show the Growth section (distinguishing user corrections vs AI self-review execution gaps). For recurring rules, offer **改写文本** / **停用该规则** / **保留继续观察** (or mechanical enforcement via hook/lint/test/script). Then run `tailor prune` (read-only) and show its suggestions. State that the recurrence rate is not a compliance rate.

## Flow C — session-end nudge

If the user clearly corrected you during the task and the conversation is wrapping up, you may ask once: "这轮有几处纠正，要不要复盘成 Tailor 规则？" Do not create rules unless they say yes, and do not nag if they decline.

## Flow D — weekly review ("周报")

1. Run `tailor report --days 7` and summarize the Growth section (user corrections, recurrences, AI self-review execution gaps, recurrence rate, previous window, top recurring rules).
2. For each top recurring rule, use `ask_user_question` to offer: **改写文本**, **停用该规则** (`tailor disable <id>`), **保留继续观察**, or **下沉为脚本/lint/hook 护栏**.
3. Run `tailor prune` and present its read-only suggestions (high recurrence, pending candidates, near duplicates, budget — including Antigravity 24,000-byte and DSH 64 KB limits). Zero recurrence or long-quiet rules are not flagged for removal.
4. Never describe the recurrence rate as a compliance rate: session logs are not scanned.

## After the user confirms

Report briefly: rule id, category, scope, whether a candidate was saved, whether `tailor sync --all` ran, and that a **new session** will see the rule. Point to `tailor show <id>` for provenance.
