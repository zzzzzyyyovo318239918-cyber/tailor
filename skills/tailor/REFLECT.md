# L1 task closeout protocol

Development preview for synthetic tasks only. This protocol describes a host call. It does not register a hook. If disabled, skip it. Keep the existing user correction flow separate.

1. At closeout, compare the original goal with the work and handoff. Even without feedback, check for extra user intervention, missing steps, rework and repeated investigation. Consider changed goals, interruptions, required checks and ordinary collaboration first.
2. Describe only the current synthetic task. Use information available **at the time** of each event. Never scan logs, load a profile, read `~/.tailor/` or another data home, include raw quotes, identifiers, file paths or secrets, or substitute an AI inference for feedback. **Do** check instructions already loaded in the current session context (for example `<user_rules>`, loaded `AGENTS.md` / `CLAUDE.md` managed blocks, or system instructions) before assigning `rule`. Use one local number per original event, including its copies across hosts.
3. Send one UTF-8 JSON object through stdin to `tailor reflect` (from a source build, `node dist/cli.js reflect`). Close stdin. No initialization or file arguments. Maximum 64 KiB and 64 events. Use `{"facts":[]}` if nothing is observable. On invalid input the CLI exits 1 without a preview. Do not fall back to a write command.
4. Interpret the JSON once, in memory. Explain relevant observations, uncertainty, counterevidence, the permitted alternative and how to check it, in the user's language. Avoid extra prompts. Discard the evaluation after this task. Never use it as evidence of a lasting preference or as permission to write, retry, sync or act.

## Synthetic example

The user had to organize a delivery after the assistant omitted that step. The host observed no explicit correction.

```json
{"facts":[{"event":1,"signal":"manual-step","subject":"delivery","state":"omitted","scope":"task","effect":"experience","context":"yes","capable":"yes","authorized":"yes","rule":"none","counter":[]}]}
```

Expect one `work-fact` finding with C evidence, R2 risk and a preview about grouping deliverables. Changing `authorized` to `no` blocks the method. Setting `counter` to `["collaboration"]` instead suppresses the inference.

### Execution-gap counterexample (`rule: "missed"`)

An already-loaded prerequisite rule was skipped during a task, causing avoidable rework. No explicit user correction occurred.

```json
{"facts":[{"event":1,"signal":"rework","subject":"prerequisite","state":"omitted","scope":"task","effect":"internal","context":"yes","capable":"yes","authorized":"yes","rule":"missed","counter":[]}]}
```

Expect `decision: "repair-execution"`, `possibleCause: "applicable-rule-not-executed"`, and `risk: "R0"`: prioritize fixing execution of the existing rule instead of proposing a duplicate rule. By contrast, if the friction was ordinary scoping or trade-off alignment (`counter: ["collaboration"]`, `rule: "none"`), expect `decision: "abstain"` — never mislabel ordinary collaboration as `rule: "missed"`.

## Input vocabulary

Each fact requires the first three fields. Other fields default to unknown. Supply `counter: []` only after checking for alternative explanations. Use the highest applicable effect. No extra fields.

### Calibration checks (before submitting facts)

1. **`rule` check (mandatory two-step pre-check)**:
   - **Step 1 (in-memory loaded-rule inventory)**: Before constructing `facts`, list in memory every rule ID already loaded in the current session context (for example `r-NNNN` from `<user_rules>`, loaded `AGENTS.md` / `CLAUDE.md` managed blocks, or system instructions — never read `~/.tailor/` or scan logs) and note its actual status in this task (`followed` / `missed` / `conflict`).
   - **Step 2 (map to `fact.rule` + collaboration anti-misclassification rule)**: Map the Step 1 inventory onto each `fact.rule`: use `missed` only if an applicable loaded rule was genuinely not executed, `not-loaded` if a known required instruction was unavailable at task start, `followed` if obeyed, `conflict` if instructions disagreed, `out-of-scope` if irrelevant, `none` **only** when you confirmed no loaded rule applies, and `unknown` if applicability cannot be determined from current context (so L1 emits `check-rule`). **Do not mislabel ordinary requirement scoping, option confirmation, or design alignment (`collaboration`) as `rule: "missed"`.**
2. **`counter` check (avoid hiding avoidable friction under `collaboration`)**: Use `collaboration` **only** for ordinary expected back-and-forth (for example scoping a novel request or agreeing on a trade-off). Do **not** tag `collaboration` when the user had to supply missing context, format preference, or workflow steering that the assistant could reasonably have asked or checked up front. If context was genuinely absent, set `context: "no"` with `counter: []` so L1 returns an explicit `blocked` finding rather than silently suppressing it as `abstain`.
3. **`effect` rubric (avoid inflating engineering work to `experience`)**:
   - `internal` (R0): internal pre-check, prerequisite lookup, or selective context read with no user-visible change in output shape or behavior.
   - `reversible` (R1): reversible technical diagnosis, implementation, testing, or investigation within scope that does not alter reply format, delivery cadence, or lasting rules.
   - `experience` (R2): user-visible reply order, length, progress reporting, delivery organization, or proof framing.
   - `preference` (R3): adding, replacing, or persisting a lasting personal rule or preference.
   - `external` (R4): publishing, sending, deleting, or writing outside the authorized task scope.
   - Avoid defaulting clear `internal` / `reversible` work to `unknown`, because `effect: "unknown"` triggers a `blocked` gate (`effect-unknown`).

## Four-Way Pain-Point Routing（痛点四向分流判定表）

Advisory classification only: L1 never writes rules, profile cards, hooks, scripts, or target files automatically. Keep Procedural (`Rules`), Semantic (`Profile`), Episodic (`Execution-Gap`), and mechanical enforcement cleanly separated so rules and profiles never pollute each other.

| Pain-point type | Route | Handling boundary |
|---|---|---|
| **行为要求 / 禁令（Procedural）** | `Rules` | Route to [SKILL.md](SKILL.md) (`tailor candidate` + explicit user confirmation). Never auto-add from this protocol. |
| **长期客观背景 / 协作特征（Semantic）** | `Profile` | Route to [PROFILE.md](PROFILE.md) (isolated `zone: "ai"` objective statement guardrails). Never write directives or touch `~/.tailor/`. |
| **已有规则未执行（Episodic / Execution-Gap）** | `Execution-Gap` | Matches L1 `repair-execution`. Prioritize fixing execution timing and pre-checks rather than adding duplicate rules. |
| **高复发流程 / 校验痛点（Enforced vs Documented）** | **机械护栏（Hook / Lint / Test / Script）** | When prose reminders keep recurring, recommend a deterministic check (hook, lint rule, test, or script) instead of stacking more prose rules. |

One-off exceptions (`one-off`) are discarded and not persisted.

| Field | Values and meaning |
|---|---|
| event | Unique positive safe integer within this input |
| signal | `correction` only for explicit user feedback, otherwise `repeat-request`, `decision`, `manual-step`, `follow-up`, `verification`, `rework`, `repeated-work` or `silence` |
| subject | `conclusion`, `detail`, `diagnosis`, `implementation`, `next-step`, `progress`, `delivery`, `proof`, `prerequisite`, `tests`, `investigation`, `context`, `rule` or `external` |
| state | Was the relevant step `omitted`, `repeated`, `provided` or `unknown`? |
| scope | `task`, `project`, `other-project` or `unknown`. Do not generalize a one-off request. |
| effect | `internal`, `reversible`, `experience`, `preference`, `external` or `unknown`. Include downstream effects such as external delivery. |
| context, capable, authorized | Each `yes`, `no` or `unknown` for available information, technical ability and actual operation permission |
| rule | `none`, `not-loaded`, `missed`, `followed`, `conflict`, `out-of-scope` or `unknown` from instructions already available |
| counter | Array of `interruption`, `changed-goal`, `required-review`, `collaboration`, `approval`, `changed-inputs`, `profile-induced`, `self-rating` or `unknown` |
| priorValid | `yes`, `no` or `unknown` for reusable prior evidence. Required to be `yes` before suggesting reuse. |
| opportunity | `yes`, `no` or `unknown` for a comparable verification opportunity |
| quality, boundary | Observed result of the method. Quality is `preserved`, `worse`, `coverage-lost` or `unknown`. Boundary is `respected`, `violated` or `unknown`. |

## Reading findings

- `fact` contains normalized inputs. `possibleCause` is a hypothesis. `reasons` lists counterevidence and `gates` lists unmet prerequisites. `avoidable` estimates whether the observed intervention or rework could have been avoided. Never sum possible savings as proven results.
- `evidence` applies to the observed problem only. A marks explicit feedback, C a single-task signal and D insufficient evidence. L1 cannot establish B across independent tasks. `risk` uses the higher of the method's minimum and its declared effect. Unknown effects block suggestions. `grants` is always empty.
- `preview` and `repair-execution` describe possible methods. Prioritize correct execution of existing rules. `check-rule` defers until applicability is known. `blocked` and `abstain` withhold methods. `safeguard` can explain a required check. R3 and R4 always require separate decisions.
- `validation` identifies a metric and stopping criteria. `stop` suppresses the same subject's method across this task on lost coverage, lower quality or a boundary violation. `stoppedBy` identifies the triggering event. Otherwise validation remains `pending` or `no-opportunity`. Silence never demonstrates success.
