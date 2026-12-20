# Contributing to Tailor

Thank you for contributing to Tailor. Please read [AGENTS.md](AGENTS.md) and [docs/PLAN.md](docs/PLAN.md) before opening a pull request.

## Scope guardrails (v0.1)

- Keep changes inside the **rule loop**: store → candidate/confirm → provenance → conflict resolution → sync → doctor → report.
- Keep **runtime dependencies at zero**.
- Never write personal paths, real `~/.tailor` data, tokens, or session transcripts into commits, tests, or examples.
- Never silently auto-confirm rules or overwrite content outside `<!-- tailor:begin ... -->` / `<!-- tailor:end -->` managed blocks.
- Ideas outside v0.1 (fact cards, rule packs/marketplace, UI, cloud sync, model API calls) should be discussed in an issue before implementing.

## Development setup

Requires Node.js >= 20 and npm.

```powershell
npm install
npm run build
npm run typecheck
npm test
```

On Windows, if PowerShell blocks `npm.ps1` or `tailor.ps1`, use `npm.cmd` and `tailor.cmd`. If a sandbox blocks `node --test` subprocess spawning (`spawn EPERM`), run individual test files directly:

```powershell
Get-ChildItem test\*.test.mjs | ForEach-Object { node $_.FullName }
```

Tests must always use temporary `TAILOR_HOME` and temporary target directories; never read or write the real `~/.tailor`, `~/.dsh`, `~/.codex`, or `~/.claude`.

## Making changes

1. Work one issue at a time with clear acceptance criteria from [docs/ISSUES.md](docs/ISSUES.md).
2. Add focused tests covering both happy paths and failure paths (invalid input, duplicates, unresolved conflicts, unpaired markers, missing directories).
3. Update relevant docs (`docs/PLAN.md`, `docs/ISSUES.md`, `docs/ACCEPTANCE.md`, `README.md`, `README.zh-CN.md`) when behavior or verification status changes.
4. Do not claim verification you did not run. Explicitly note untested environments or CLIs.
5. Check `git status --short` before editing, and when coordinating multiple AI models/branches use `node scripts/checkpoint.mjs "<summary>"` for recoverable local checkpoints (do not push without approval).

## Pull request checklist

- [ ] `npm run build` passes
- [ ] `npm run typecheck` passes
- [ ] All tests pass using temporary directories only
- [ ] No generated `dist/`, `node_modules/`, `.backups/`, or personal data committed
- [ ] Scope stays within v0.1 guardrails and zero runtime dependencies
- [ ] Docs updated for user-facing changes and untested items noted
