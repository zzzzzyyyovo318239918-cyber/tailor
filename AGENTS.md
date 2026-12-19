# Tailor — instructions for AI coding agents

Read [docs/PLAN.md](docs/PLAN.md) (product, data model, acceptance) and [docs/ISSUES.md](docs/ISSUES.md) (the work queue) before changing code. Work an issue at a time and keep its acceptance criteria visible while implementing.

## Product in one sentence

Tailor turns a user's corrections into **confirmed, auditable, portable personal rules**, written as standard `AGENTS.md` / `CLAUDE.md` blocks, so every AI agent they use fits them better.

## v0.1 scope guardrails

- Build the **rule loop only**: rule store → candidate/confirmation → provenance → conflict resolution → sync → report.
- **Do not add** long-term memory/fact cards, skill/workflow generation, rule packs/community marketplace, any UI, web-chat/browser integration, automatic session scanning, cloud sync, team features, or paid model API calls. If an issue seems to need one of these, stop and ask for a scope decision instead of adding it.
- **No silent writes.** Candidates are not active rules. Only explicit user confirmation may create an active rule; the DSH skill must not call `tailor add` before the user picks a confirm option.
- **Never modify content outside** the `<!-- tailor:begin ... -->` / `<!-- tailor:end -->` managed block of a target file. Never write to a target file without going through `tailor sync`. Preserve user hand-written content byte-for-byte.
- **Never auto-confirm**, never auto-disable an old rule, and never auto-supersede. A conflict is resolved only by explicit user choice (`--supersede` or `--keep-both`).
- Keep **facts and rules separate**: v0.1 stores behavior rules only. Do not turn a fact/memory request into a rule.
- Runtime dependencies stay at **zero** unless an issue explicitly changes that decision.

## Stack and commands

- Node.js >= 20, TypeScript ESM (`"type": "module"`, `NodeNext`), `tsc` build to `dist/`.
- CLI entry: `src/cli.ts` with shebang; bin name `tailor`, built path `dist/cli.js`.
- Tests: `node --test test/*.test.mjs` against the built `dist/` output. Tests must use temporary `TAILOR_HOME` and temporary target directories; never read or write the real `~/.tailor`, `~/.dsh`, `~/.codex`, or `~/.claude`.
- Run `npm run build` and `npm test` before claiming an issue done. Add `npm run typecheck` where relevant.
- Windows and POSIX paths both matter: use `node:path`, normalize project paths, and test quoting/escaping in JSON frontmatter.

## Data and CLI conventions (v0.1)

- `TAILOR_HOME` / `--home` overrides `~/.tailor`. Rules `rules/r-NNNN.md`, candidates `candidates/c-NNNN.md`, legacy packs `legacy/l-NNNN.md`, events `events.jsonl`.
- Frontmatter is `---` delimited with **JSON literals for values** (no YAML parser dependency). Keep rule files one rule per file.
- `add` is the confirmed write (manual user input or a skill call after explicit confirmation); `candidate` writes pending only; `confirm` promotes; `reject` discards; `sync` includes only `state=active` rules.
- Sync is idempotent, uses `--dry-run` / `--check`, backs up an existing target once before first modification, and refuses unpaired managed-block markers.
- CLI messages and report headings are English; rule text preserves the user's language; the DSH skill replies in the user's language.
- Do not commit generated `dist/`, `node_modules/`, or personal `~/.tailor` data.

## Working style

- One issue, one branch/PR-sized change; state the plan before editing if the issue has design choices.
- Write tests for the behavior you add, including failure paths (bad input, duplicate rule, unresolved conflict, unpaired markers, missing target dirs).
- Update `docs/PLAN.md` when a decision changes the contract; update `docs/ISSUES.md` when an acceptance is met. Record manual/DSH acceptance evidence in `docs/ACCEPTANCE.md`.
- Prefer small, reviewable modules: storage/parser, validation, target adapters, CLI commands, report. Avoid a single giant `cli.ts`.
- Do not claim a test or verification you did not run. Note unverified items explicitly (for example, real Codex / Claude Code sessions when those CLIs are not installed).
