import { createHash } from 'node:crypto';
import { independentTasks, type Evidence } from './learning-evidence.js';
import { previewReflection } from './reflection.js';

export function fingerprint(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

// L1 assigns one base method per subject and a reuse prefix for repeated work.
// A veto can erase the diagnosis. Match it by the observed gap, never infer a
// cause from a negative fact. Execution gaps have their own diagnosis.
function problem(row: Evidence) {
  const { subject, state, scope } = row.fact;
  return [row.projectId, row.category, subject, state, scope];
}

function executionGap(row: Evidence) {
  return row.fact.rule === 'missed' || row.fact.rule === 'not-loaded';
}

function failedCheck({ fact }: Evidence) {
  return fact.boundary === 'violated' || fact.quality === 'worse' || fact.quality === 'coverage-lost';
}

function analyzeGroup(id: string, group: Evidence[], related: Evidence[], rejected: boolean) {
  const [first] = group;
  const { subject, state, scope } = first.fact;
  const findings = group.map(row => previewReflection({ facts: [row.fact] }).findings[0]);
  const reasons = new Set<string>();
  const support: Evidence[] = [];
  let risk = first.risk;
  for (const [i, finding] of findings.entries()) {
    const { fact, gates, decision, evidence } = finding;
    if (finding.risk > risk) risk = finding.risk;
    for (const reason of [...finding.reasons, ...gates]) reasons.add(reason);
    if (fact.rule === 'unknown') reasons.add('rule-unknown');
    if (executionGap(group[i])) reasons.add('execution-gap');
    if (decision === 'stop') reasons.add('failed-check');
    if (decision === 'preview' && evidence === 'C' && finding.avoidable === 'possible' &&
        group[i].originId !== null) support.push(group[i]);
  }
  for (const row of related) {
    if (executionGap(row)) reasons.add('execution-gap');
    if (failedCheck(row)) reasons.add('failed-check');
    if (row.fact.rule === 'conflict' || row.fact.rule === 'unknown') reasons.add('rule-' + row.fact.rule);
  }
  const count = independentTasks(support);
  const gap = executionGap(first);
  const blocked = reasons.size > 0;
  const pending = !blocked && count >= 2 && !rejected;
  const status = rejected ? 'rejected' : pending ? 'pending'
    : blocked && !gap && (count > 0 || reasons.has('rule-unknown') || reasons.has('rule-conflict') ||
      reasons.has('failed-check')) ? 'paused' : 'observing';
  const positive = findings.find(f => f.decision === 'preview' || f.decision === 'repair-execution');
  const grade = pending ? 'B' : positive && !positive.reasons.length ? 'C' : 'D';
  const validation = positive?.validation;
  return {
    id, status, grade, active: false, category: first.category, subject, state, scope,
    cause: positive?.possibleCause ?? null, executionGap: reasons.has('execution-gap'),
    independentTasks: count, evidenceIds: [...group, ...related].map(row => row.id).sort(),
    counter: [...reasons].sort(), risk, experienceRisk: risk === 'R2',
    method: pending ? positive!.improvement : null,
    expectedBenefit: pending ? 'Reduce ' + [...new Set(support.map(row => row.cost))].sort().join(', ') : null,
    verification: pending && validation ? {
      metrics: [...new Set(findings.map(f => f.validation.metric))].sort(),
      check: validation.check, stop: validation.stop,
    } : null,
  };
}

export function analyze(rows: Evidence[], decisions: Set<string>) {
  const groups = new Map<string, Evidence[]>();
  for (const row of rows) {
    const key = problem(row);
    const gap = executionGap(row);
    const id = fingerprint([...key, gap ? row.fact.rule : 'base']);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(row);
  }
  // L1 stops a method by subject even when a later check reports "provided".
  // Cross-group vetoes never add support or change the diagnosed cause.
  const vetoes = rows.filter(row => failedCheck(row) || executionGap(row) ||
    row.fact.rule === 'conflict' || row.fact.rule === 'unknown');
  return [...groups.keys()].sort().map(id => {
    const group = groups.get(id)!;
    const [first] = group;
    const related = vetoes.filter(row => row.projectId === first.projectId && row.category === first.category &&
      row.fact.subject === first.fact.subject && row.fact.scope === first.fact.scope && !group.includes(row));
    return analyzeGroup(id, group, related, decisions.has(id));
  });
}
