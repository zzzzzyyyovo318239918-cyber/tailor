import { parseFacts, type WorkFact } from './reflection-input.js';

type Risk = 'R0' | 'R1' | 'R2' | 'R3' | 'R4';
const effectRisk = {
  internal: 'R0', reversible: 'R1', experience: 'R2', preference: 'R3', external: 'R4',
} as const;

// Methods describe the work, independently of who noticed a gap or how often it occurred.
const methods: Record<WorkFact['subject'], [Risk, string]> = {
  conclusion: ['R2', 'Lead with the conclusion, then give the supporting steps.'],
  detail: ['R2', 'Match the requested level of detail for this task only.'],
  diagnosis: ['R1', 'Run the permitted diagnostic first and summarize the evidence.'],
  implementation: ['R1', 'Check project conventions and choose a reversible implementation within scope.'],
  'next-step': ['R2', 'State the next action, owner and any remaining decision.'],
  progress: ['R2', 'At a meaningful milestone, report completed work, blockers and the next check.'],
  delivery: ['R2', 'Group the deliverables by purpose and provide their locations together.'],
  proof: ['R2', 'Pair completion claims with check results and outstanding gaps.'],
  prerequisite: ['R0', 'Check prerequisites before starting dependent work.'],
  tests: ['R1', 'Map changed inputs to affected checks and preserve required regression coverage.'],
  investigation: ['R1', 'Check the authorized handoff for applicable findings before investigating.'],
  context: ['R0', 'Locate the relevant section in the project index before reading further.'],
  rule: ['R3', 'Review the proposed preference separately with the user.'],
  external: ['R4', 'Check the target, effects and independent operation approval.'],
};

const costs = {
  correction: 'correction', 'repeat-request': 'repetition', decision: 'decision',
  'manual-step': 'operation', 'follow-up': 'understanding', verification: 'verification',
  rework: 'rework', 'repeated-work': 'repetition', silence: 'unknown',
} as const;

function exclusions(f: WorkFact): string[] {
  const reasons: string[] = [...f.counter];
  if (f.signal === 'silence') reasons.push('no-observed-burden');
  if (f.scope === 'other-project' || f.scope === 'unknown') reasons.push('scope-' + f.scope);
  if (f.state === 'provided' || f.state === 'unknown') reasons.push('no-established-gap');
  if (f.signal === 'repeated-work' && f.state !== 'repeated') reasons.push('unconfirmed-repeat');
  if (f.state === 'repeated' && f.priorValid !== 'yes') reasons.push('reuse-not-established');
  if (f.rule === 'conflict' || f.rule === 'followed') reasons.push('rule-' + f.rule);
  return reasons;
}

function diagnose(f: WorkFact, risk: Risk) {
  const reasons = exclusions(f);
  const gates = (['context', 'capable', 'authorized'] as const)
    .filter(key => f[key] !== 'yes').map(key => key + '-' + f[key]);
  if (f.effect === 'unknown') gates.push('effect-unknown');
  if (risk === 'R3') gates.push('separate-rule-confirmation');
  if (risk === 'R4') gates.push('separate-operation-approval');

  // The strength of a reported problem never certifies the proposed solution.
  const feedback = f.signal === 'correction';
  const evidence = feedback ? 'A' : reasons.length ? 'D' : 'C';
  const possibleCause = reasons.length ? null
    : f.rule === 'not-loaded' ? 'applicable-rule-unavailable'
    : f.rule === 'missed' ? 'applicable-rule-not-executed'
    : f.state === 'repeated' ? 'valid-result-not-reused' : 'step-omitted';
  const avoidable = reasons.length ? 'unknown'
    : [f.context, f.capable, f.authorized].includes('no') ? 'no'
    : gates.length ? 'unknown' : 'possible';
  return {
    source: feedback ? 'explicit-feedback' : 'work-fact',
    cost: costs[f.signal], evidence, possibleCause, avoidable, reasons, gates,
  } as const;
}

function verification(f: WorkFact, stoppedBy: number | undefined) {
  const metric = f.signal === 'rework' || f.signal === 'repeated-work'
    ? 'same-cause-rework-per-comparable-opportunity' : 'replaceable-user-interventions-per-task';
  const status = stoppedBy !== undefined ? 'stop'
    : f.opportunity === 'no' ? 'no-opportunity' : 'pending';
  return {
    status, metric, stoppedBy: stoppedBy ?? null,
    check: 'Compare like tasks and success criteria. Require lower burden, preserved quality and respected permissions.',
    stop: 'Stop on quality loss, missing coverage, permission violation, conflicting instructions or scope change.',
  } as const;
}

function reflectOn(f: WorkFact, stoppedBy: number | undefined) {
  const [minimum, method] = methods[f.subject];
  const effect = f.effect === 'unknown' ? minimum : effectRisk[f.effect];
  const risk = effect > minimum ? effect : minimum;
  const diagnosis = diagnose(f, risk);
  const validation = verification(f, stoppedBy);
  const decision = validation.status === 'stop' ? 'stop'
    : diagnosis.reasons.length ? 'abstain'
    : diagnosis.gates.length ? 'blocked'
    : f.rule === 'unknown' ? 'check-rule'
    : f.rule === 'missed' || f.rule === 'not-loaded' ? 'repair-execution' : 'preview';

  let improvement = null;
  if (decision === 'preview' || decision === 'repair-execution') {
    const prefix = f.rule === 'missed' ? 'Check the applicable rule before delivery. '
      : f.rule === 'not-loaded' ? 'Verify the applicable rule is available at task start. ' : '';
    const reuse = f.state === 'repeated'
      ? 'Reuse only still-valid evidence and recheck changed inputs. ' : '';
    improvement = prefix + reuse + method;
  }
  const safeguard = decision === 'stop' ? 'Suspend this method and review the failed quality or permission check.'
    : f.counter.includes('interruption') ? 'Verify the previous execution status before considering a retry.'
    : decision === 'check-rule' ? 'Check applicable instructions before recommending a change.'
    : decision === 'blocked' && risk === 'R4' ? methods.external[1]
    : decision === 'blocked' && risk === 'R3' ? methods.rule[1] : null;
  return { fact: f, ...diagnosis, risk, decision, improvement, safeguard, validation } as const;
}

/** One task only. No history, host access, rule mutation or operation grants. */
export function previewReflection(input: unknown) {
  const facts = parseFacts(input);
  // One method per subject in L1. A failed check vetoes another preview of that method.
  const stops = new Map<WorkFact['subject'], number>();
  for (const f of facts) {
    if (f.scope !== 'other-project' &&
        (f.boundary === 'violated' || f.quality === 'worse' || f.quality === 'coverage-lost')) {
      stops.set(f.subject, f.event);
    }
  }
  return {
    level: 'L1', mode: 'preview', grants: [], findings: facts.map(f => reflectOn(f, stops.get(f.subject))),
  } as const;
}
