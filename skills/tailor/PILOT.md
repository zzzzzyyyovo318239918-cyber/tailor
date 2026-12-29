# ZHE-11 Read-Only Pilot Protocol (Antigravity / DSH)

Manual closeout protocol for the ZHE-11 Real Read-Only Pilot. Trigger **only** when the user explicitly says `试点复盘` after the foreground answer has already been delivered. This phrase is strictly distinct from `复盘` (rule retro) and `记下来` (rule capture).

## Hard Constraints

1. **Foreground first**: Deliver the full answer to the user's real task before running this protocol. Never block or delay normal responses.
2. **Read-only & physically isolated**: Store pilot observations only via `tailor pilot record --json` (defaults to `~/.tailor-pilot/`, override with `--pilot-home` or `TAILOR_PILOT_HOME`). Never read or write `~/.tailor/`, never run `tailor add`, `tailor candidate`, `tailor confirm`, `tailor correction`, `tailor sync`, or `tailor learning`.
3. **No history scanning, no extra API calls**: Use only the current task context and the current session model. Never scan session logs.
4. **Pure closed-enum data only**: Never pass user quotes, free text, code, file paths, project names, credentials, or reasoning text into `tailor pilot record`. The CLI rejects unknown fields and raw text without echoing them.
5. **Supported hosts**: Primary host is **Antigravity** (`"host": "antigravity"`); **DSH** (`"host": "dsh"`) is also supported when running real tasks there. Set `host` to match the actual active host.

## Step-by-Step Flow (On `试点复盘`)

1. **Extract structured facts**: Following [REFLECT.md](REFLECT.md), build one UTF-8 JSON object `{"facts":[...]}` (closed vocabulary only; use `{"facts":[]}` when nothing observable occurred). Run all three calibration checks from `REFLECT.md` before piping to L1:
   - Run the mandatory two-step `rule` pre-check: first list loaded rule IDs (e.g. `r-NNNN`) and their status (`followed` / `missed` / `conflict`) in memory from instructions **already loaded in the current session context** (never read `~/.tailor/` or scan logs), then map to `fact.rule` (`unknown` if uncertain). Do **not** mislabel ordinary `collaboration` as `rule: "missed"`.
   - Reserve `counter: ["collaboration"]` strictly for ordinary back-and-forth, not avoidable friction from missing context or unaligned preference.
   - Match `effect` to downstream impact (`internal` for R0 pre-checks/context reads, `reversible` for R1 diagnosis/implementation/tests/investigation, `experience` only for user-visible output/cadence/delivery).
2. **Run L1 preview (in memory)**: Pipe the facts JSON to `tailor reflect` (no writes, no init).
3. **Present concise preview**: Summarize at most the top 1–3 actionable findings in 2–3 lines of Chinese (or state `0 条发现`), clearly marked **「未入库、未生效」**. For each shown actionable finding, append one compact advisory line: `建议分流去向（仅参考、未入库：规则 / 画像 / 漏执行 / 建议机械护栏）`, aligned with [REFLECT.md](REFLECT.md)'s Four-Way Pain-Point Routing without prompting immediate writes or rule creation (note: `建议机械护栏` is advisory-only and is **not** a closed-enum `gapKind`; during Step 4, map it to an existing enum such as `execution-gap` or `rule`). **Do not silently hide `abstain` or `blocked` events**: when L1 returns any `abstain` or `blocked` finding, append one compact line listing the count and trigger reason/gate codes (e.g. `另已过滤/被阻塞 N 条：abstain(collaboration) / blocked(context-no)`) so the user can inspect or mark an `over-filtered` miss if needed.
4. **One low-friction option-prompt round** (`ask_question` in Antigravity, `ask_user_question` in DSH):
   - For each shown finding (up to 3):
     - Verdict (4-way): **准确** (`accurate`) / **仅限此场景** (`scene-only`) / **不准确** (`inaccurate`) / **暂观察** (`observe`).
     - If `accurate` or `scene-only`, classify gap kind: **行为规则** (`rule`) / **动态画像** (`profile:communication|decision|workflow|risk|expertise|efficiency|pain-history`) / **已有规则漏执行** (`execution-gap`) / **词表装不下** (`vocab-gap`) / **单次偶然** (`one-off`).
     - If `inaccurate`, optionally tag false-positive kind: `normal-collaboration` / `required-review` / `over-generalized` / `speculation` / `other`.
   - Always include 1 closing question for missed pain points: **无漏识别** / **有（行为规则）** / **有（动态画像）** / **有（规则漏执行或词表不足）**. If missed, map `reason` (`extract-missed` / `vocab-gap` / `over-filtered` / `unknown`) and `gapKind` (non-`none`).
   - Optionally tag session disruption (`none` / `low` / `medium` / `high`).
5. **Record closed-enum observation**: Pipe the validated JSON object to `tailor pilot record --json` and confirm the stored count (e.g. `已记录第 N/目标任务数 个试点任务（如首轮 8、DSH 复测 5），未触碰正式规则库`). Do not suggest immediately adding rules.

## Inspection, Stop-Loss & Rollback

- Check metrics anytime: `tailor pilot summary` (or `--json`).
- List stored IDs: `tailor pilot list`.
- Wipe pilot data completely: `tailor pilot clear` (removes `~/.tailor-pilot/` when empty; zero impact on `~/.tailor/`).
- **Stop immediately** if any formal Tailor file changes, any sensitive text leaks into pilot data, foreground replies are delayed, 3 consecutive evaluated tasks exceed 50% false positives (`consecutive-high-fp`), or disruption feels `high`.

## Cross-Host DSH Runbook（DSH 跨宿主靶向复测指引）

Run cross-host validation directly in real daily DSH sessions without mixing samples into prior Antigravity pilot stores:

- **Host & prompt tool**: Set `"host": "dsh"` in every observation and use `ask_user_question` for the single annotation round.
- **Isolated storage**: Always pass an explicit expanded path via `--pilot-home "$HOME\.tailor-pilot-dsh-r2"` on Windows PowerShell (or `"$HOME/.tailor-pilot-dsh-r2"` on POSIX, or set `TAILOR_PILOT_HOME`) on every `tailor pilot` command so observations stay separate from `~/.tailor/`, `~/.tailor-pilot/`, and `~/.tailor-pilot-r2/`. **Do not pass a literal `~`** (PowerShell 5.1 / `cmd.exe` does not expand `~` for native CLI arguments, and `tailor` resolves relative paths against `cwd`). Never pass `--home`.
- **5-task natural distribution**: Trigger `试点复盘` after 5 natural real daily tasks covering `development` (2), `review` (1), `research` (1), and `delivery` (1), including 1–2 tasks with explicit user correction (`hadExplicitCorrection: true`) alongside self-review-only tasks (`false`).
- **Stop-loss red lines**: Stop immediately on any change to `~/.tailor/`, any raw quote/path/secret leak, foreground reply blocking, `consecutive-high-fp`, or `disruption: "high"`.
- **Before/after zero-mutation check (external, user-run out-of-band — NOT executed by the host AI during `试点复盘`)**: Before task 1 and after task 5, have the user run an external shell command to snapshot and compare SHA-256 of `$HOME\.tailor\config.json`, `$HOME\.tailor\events.jsonl`, `$HOME\.tailor\rules\*`, `$HOME\.tailor-pilot\observations.json`, `$HOME\.tailor-pilot-r2\observations.json`, `$HOME\.dsh\AGENTS.md`, and `$HOME\.codex\AGENTS.md` (100% byte-identical). Inspect summary via `tailor pilot summary --pilot-home "$HOME\.tailor-pilot-dsh-r2" --json`; clear via `tailor pilot clear --pilot-home "$HOME\.tailor-pilot-dsh-r2"`.

## Synthetic `record` Payload Example

```json
{
  "host": "antigravity",
  "category": "development",
  "hadExplicitCorrection": false,
  "disruption": "low",
  "facts": [
    {
      "event": 1,
      "signal": "manual-step",
      "subject": "delivery",
      "state": "omitted",
      "scope": "task",
      "effect": "experience",
      "context": "yes",
      "capable": "yes",
      "authorized": "yes",
      "rule": "none",
      "counter": []
    }
  ],
  "reviews": [
    {
      "event": 1,
      "verdict": "accurate",
      "gapKind": "profile:workflow"
    }
  ],
  "misses": []
}
```
