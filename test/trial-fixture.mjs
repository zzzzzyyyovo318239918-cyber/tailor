import { randomUUID } from 'node:crypto';
import { analyze } from '../dist/learning-analysis.js';
import { record } from '../dist/learning-evidence.js';
import { createBaseline } from '../dist/trial-baseline.js';
import { startTrial } from '../dist/trial-application.js';

const day = 86400000;

export function fixture(count = 3, primary = 'interventions-per-task', source = 'task-result') {
  let now = 2000000000000;
  const projectId = randomUUID();
  const category = 'development';
  const evidence = [];
  function add(change = {}) {
    const taskId = randomUUID();
    record(evidence, projectId, { projectId, category, taskId, originId: taskId, fact: {
      event: 1, signal: 'rework', subject: 'tests', state: 'omitted', scope: 'project',
      context: 'yes', capable: 'yes', authorized: 'yes', effect: 'internal', rule: 'none', counter: [],
      ...change,
    } }, now);
  }
  add();
  add();
  const review = () => ({ evidence, groups: analyze(evidence, new Set()), decisions: [] });
  const [{ id: candidateId, method }] = review().groups;
  const scope = { projectId, category, method, phase: 'observe' };
  const request = { ...scope, candidateId, enabled: true, risk: 'R1', conflictFree: true, permissionsVerified: true };
  const observation = { ...scope, startsAt: now, expiresAt: now + 14 * day, candidateId: null };
  const match = { complexity: 'medium', criteriaId: randomUUID(), environmentId: randomUUID() };
  function task(changes = {}) {
    const taskId = randomUUID();
    return { ...match, projectId, category, candidateId, taskId, originId: taskId, event: 1,
      startedAt: now, context: 'yes', capable: 'yes', authorized: 'yes', ...changes };
  }
  const first = task();
  function observe() {
    const baseline = createBaseline(request, review(), observation,
      { ...match, durationMs: 14 * day, primary }, () => now);
    for (let i = 0; i < count; i++) {
      const { sequence } = baseline.register(i ? task() : first);
      baseline.complete(sequence, { interventions: i ? [] : ['avoidable'], sameCauseRework: !i }, source);
    }
    return baseline;
  }
  const baseline = observe();
  const controls = {
    request: { ...request, phase: 'trial' },
    grant: { ...observation, phase: 'trial', startsAt: observation.expiresAt, expiresAt: now + 31 * day },
  };
  const read = () => ({ ...controls, review: review() });
  const advance = (ms = 14 * day) => { now += ms; };
  function start() {
    advance();
    return startTrial(baseline, read);
  }
  return { baseline, first, evidence, observe, observation, controls, add, task, read, start, advance };
}
