---
name: tailor
description: Use when the user says "记下来" (remember this), "复盘" (retro), or "试点复盘" (read-only isolated ZHE-11 pilot via PILOT.md) to save a personal behavior rule or run an explicit pilot review, or at the end of a task where the user clearly corrected the assistant, to propose candidate rules through the Tailor CLI. Also use on any explicit user correction to record a correction event through the CLI, for a weekly review ("周报") to show the Growth report and prune suggestions, and at the end of a substantive task to evaluate an isolated ZHE-12 v3 AI auto-profile update (`zone: "ai"` in `~/.tailor-profile/`) via PROFILE.md without touching rules or `zone: "user"`. A rule is active only after explicit user confirmation. v0.1 stores behavior rules only, not facts or memories.
---

# Tailor — capture personal rules

Tailor keeps the user's corrections as confirmed, sourced rules and syncs them into the `AGENTS.md` / `CLAUDE.md` files their agents already read. This skill is the conversation side of Tailor; the `tailor` CLI is the only thing that writes rules, events, or target files.

## L1 task closeout preview (development only)

For an explicitly enabled synthetic L1 evaluation, follow the [closeout protocol](REFLECT.md) instead of the capture steps below. At task close, check for avoidable work even without a correction. Pipe the structured facts to `tailor reflect` once. Skip this path when disabled or unavailable. Never use the output as a quote, rule, candidate, correction event, profile update, operation approval or sync request. No automatic hook is installed.

## ZHE-11 read-only pilot (explicit trigger only)

When the user explicitly says `试点复盘` after a delivered answer in Antigravity or DSH, follow [PILOT.md](PILOT.md) instead of the capture steps below. Set `host` to `"antigravity"` or `"dsh"` to match the active host. Keep it strictly read-only and isolated via `tailor pilot` (never touch `~/.tailor`, never run `add`/`candidate`/`confirm`/`correction`/`sync`).

## ZHE-12 v3 AI auto-profile (host closeout protocol)

At the end of a substantive task when considering an update to the isolated `zone: "ai"` profile (`~/.tailor-profile/`), follow [PROFILE.md](PROFILE.md). Never modify `zone: "user"`, never touch `~/.tailor/`, never run `tailor sync` for profile data, and prefer `NONE` over noisy paraphrases. Keep rules and profile strictly separate: directives always go through the rule flow below.

## Before you start

1. Check the CLI: run `tailor --version` in the shell (on Windows PowerShell, use `tailor.cmd --version` if script execution is blocked). If it is missing, tell the user how to install it (`npm install && npm run build && npm link` in the Tailor repo) and stop. **Never edit `AGENTS.md` / `CLAUDE.md` by hand.**
2. Read the current rules: `tailor list --json`.
3. Remember the hard rules below. They override any request to "just save it".

To install or refresh this skill after building the CLI, run `tailor install-skill` (add `--force` to replace an existing copy). It copies this file to `$DSH_AGENTS_HOME/skills/tailor` (default `~/.agents/skills/tailor`); new DSH sessions discover it there.

## Hard rules

- **Never call `tailor add` before the user explicitly chooses a confirm option for that rule.** Use `ask_user_question` (or plain text if the tool is unavailable) and wait.
- **Do not store facts or memories.** "Remember my name / my project state / that I use X" is a memory request, not a behavior rule. Say that v0.1 stores behavior rules only; do not convert it into a rule unless the user actually asked for a behavior ("when you ... do ...").
- **Never invent, merge, or exaggerate a correction.** Use the user's exact words as the quote, verbatim. One rule = one behavior. Keep the rule short (roughly ≤ 200 characters) and in the user's language.
- **Do not change scope silently.** Default to `global`. Use `--scope project --project <current project dir>` only when the user's correction is clearly project-specific or they say so.
- **Do not call `tailor add` from a retro for items the user did not confirm.** If the user wants to decide later, use `tailor candidate` (pending; never synced) and tell them `tailor confirm <id>` / `tailor reject <id>`.
- **Never resolve a conflict on your own.** If a new rule conflicts with an existing active rule in the same scope, show the existing rule id and its text, and let the user choose: new replaces old (`--supersede <id>`), keep both (`--keep-both`), or keep the old rule (do not add). Pass the conflicting rule ids as `--conflicts-with <ids>`. Never pass `--supersede` or `--keep-both` unless the user chose it. Cross-scope differences are priority (project > global), not conflicts: do not pass an out-of-scope rule as a conflict target.
- After a confirmed write, run `tailor sync --target dsh` and tell the user "新会话生效" (the current session may not hot-reload the rule). If the rule was project-scoped, also run `tailor sync --target dsh --project <project dir>`; this writes the project's `AGENTS.md` with global rules plus that project's rules (project rules come last and take priority). If sync fails (for example, an approval denial), show the exact command for the user to run.
- **Recording a correction never changes rules.** `tailor correction` only appends a local `correction.observed` event; it never edits rules, candidates, or sync targets, and it never needs a confirmation dialog.

## Recording corrections (v0.2 growth loop)

When the user explicitly corrects your behavior — including a "记下来" or "复盘" request that states a behavior — record it before the rule flow:

1. Check `tailor list --json` for an active rule that already covers this behavior.
   - Match → run `tailor correction "<exact quote>" --rule <rule-id> --agent dsh` (counts as a recurrence).
   - No match → run `tailor correction "<exact quote>" --agent dsh` (new correction).
   - Add `--project <current project dir>` only when the correction is clearly project-specific; use `--source retro` for a retroactive backfill.
2. **Record each correction once.** Do not record the same quote again in the same session; in a retro, skip quotes already recorded in this round. Never scan session logs, never infer corrections the user did not explicitly state.
3. **Low friction:** do not interrupt the user or open a dialog to confirm the event itself. The quote must be verbatim; never record quotes containing secrets or private data (and never put them in a rule).
4. Do not record facts/memory requests or anything that is not an explicit correction; never hand-edit `events.jsonl`.
5. If `tailor correction` rejects the event (for example an older CLI), report the exact error and continue with the rule flow; never work around it by editing files.

## Flow A — "记下来：…" (capture now)

1. Extract the behavior rule from the user's message. If it is a fact/memory, follow the hard rule and stop. If the message states a behavior preference, record the correction event first (see Recording corrections; use the user's verbatim words).
2. Compare with `tailor list --json`: note exact duplicates and likely conflicts (same scope, contradictory behavior). Use the user's language for the rule text.
3. Create a pending candidate or wait? Prefer this exact sequence:
   - Draft the rule text, category, scope, and the verbatim quote.
   - Ask the user with `ask_user_question`:
     - question: the proposed rule + quote + category + scope + any conflict ids;
     - options: **确认写入** (recommended), **存为候选稍后定**, **不保存**, **修改文本**.
   - Only after the user chooses:
     - **确认写入**: run `tailor add "<rule>" --category <cat> --scope <global|project> [--project <dir>] --source-agent dsh --source-quote "<exact quote>"`; when there are conflicts, add `--conflicts-with <ids>` plus `--supersede <ids>` or `--keep-both` only if the user chose that resolution.
     - **存为候选稍后定**: run `tailor candidate "<rule>" --category <cat> --scope <global|project> [--project <dir>] --quote "<exact quote>" --agent dsh [--conflicts-with <ids>]` and report the candidate id; keep the conflict ids so the later `confirm` must be given an explicit resolution.
     - **不保存**: do nothing; report skipped.
     - **修改文本**: show the edited text, ask again before writing.
     - If the CLI rejects the conflict flags (for example, an older CLI), leave the rule unadded or save it as a candidate with `--conflicts-with <ids>`, tell the user, and do not overwrite or disable an existing rule.
4. After a confirmed `add`, run `tailor sync --target dsh` and show a one-line result. If the rule is project-scoped, also run `tailor sync --target dsh --project <project dir>` and show the project target path.
5. Do not add extra rules the user did not ask for in this flow.

Categories: `communication`, `workflow`, `tooling`, `output`, `boundary`, `project`.

## Flow B — "复盘" (retro)

1. Review the current conversation for **behavior rules the user explicitly corrected or requested**. Include only:
   - explicit corrections ("不要…", "以后…", "记住…" meaning a behavior);
   - explicit output/format/workflow/tooling preferences.
   Exclude: facts about the user or project, one-off instructions, your own suggestions, anything already covered by an active rule.
   For each explicit correction not yet recorded in this round, record the correction event first (see Recording corrections); skip quotes already recorded in this round.
2. For each candidate, prepare:
   - rule text (short, imperative, one behavior, user's language);
   - **exact verbatim quote** from the user (copy the characters, do not paraphrase);
   - category; scope (default global; project only if clearly project-specific);
   - overlap/conflict note against `tailor list --json` (include existing rule ids).
3. Present all candidates in a compact table, then use `ask_user_question` to confirm **each one**. Offer 确认 / 存为候选 / 不保存 / 修改 per item. If there are conflicts, include the conflict-resolution choice for that item.
4. Write only the confirmed items with `tailor add ...` (with `--conflicts-with` plus `--supersede` / `--keep-both` per the user's choice); store deferred items with `tailor candidate` (including `--conflicts-with`); skip the rest. If the CLI rejects the conflict flags (older CLI), store that item as a candidate with `--conflicts-with <ids>` and tell the user.
5. Run `tailor sync --target dsh` once at the end if anything was added; if any confirmed rule is project-scoped, also run `tailor sync --target dsh --project <project dir>` for each affected project. Summarize: saved rules (with new ids), candidates, skipped, conflicts resolved.
6. After the retro, run `tailor report --days 7` and show the Growth section (corrections recorded, recurrences, recurrence rate, previous window, top recurring rules). For each recurring rule, use `ask_user_question` to let the user choose **改写文本** (draft the new rule and confirm it first) / **停用该规则** / **保留继续观察**; only after their explicit choice run the matching command (`tailor disable <rule-id>`, or the confirmed `tailor add ...`). Then run `tailor prune` and present its suggestions (high recurrence, pending candidates, near duplicates, budget) — it is read-only and never disables, merges, or deletes rules. State that the recurrence rate is not a compliance rate and is based only on recorded in-session events.

## Flow C — session-end nudge

If the user clearly corrected you during the task and the conversation is wrapping up, you may ask once: "这轮有几处纠正，要不要复盘成 Tailor 规则？" (If you already recorded correction events this round, say so; a retro can still review rules.) Do not create candidates or write anything unless the user says yes. Do not nag if they decline or ignore it.

## Flow D — weekly review ("周报")

1. Run `tailor report --days 7` and summarize the Growth section: corrections recorded in the window, recurrences, recurrence rate, previous equal-length window, and top recurring rules with their current state.
2. For each top recurring rule, use `ask_user_question` to offer: **改写文本** (propose a sharper rule and confirm it per Flow A), **停用该规则** (`tailor disable <id>`), **保留继续观察** (no change). Act only on the user's explicit choice.
3. Run `tailor prune` and show its read-only suggestions (high recurrence, pending candidates, near duplicates, budget). Explain that prune never disables, merges, or deletes rules, and that zero recurrence or a long-quiet rule is not a reason to remove it.
4. Never describe the recurrence rate as a compliance rate: it only reflects corrections recorded in-session; session logs are not scanned.

## After the user confirms

Report the result briefly: rule id, category, scope, whether a candidate was saved, whether sync ran, and that a **new session** will see the rule. Point to `tailor show <id>` for the source quote.
