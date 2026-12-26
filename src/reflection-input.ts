const answers = ['yes', 'no', 'unknown'] as const;
const signals = [
  'correction', 'repeat-request', 'decision', 'manual-step', 'follow-up', 'verification',
  'rework', 'repeated-work', 'silence',
] as const;
const subjects = [
  'conclusion', 'detail', 'diagnosis', 'implementation', 'next-step', 'progress',
  'delivery', 'proof', 'prerequisite', 'tests', 'investigation', 'context', 'rule', 'external',
] as const;
const exceptions = [
  'interruption', 'changed-goal', 'required-review', 'collaboration', 'approval',
  'changed-inputs', 'profile-induced', 'self-rating', 'unknown',
] as const;
const ruleStates = [
  'none', 'not-loaded', 'missed', 'followed', 'conflict', 'out-of-scope', 'unknown',
] as const;

type Answer = typeof answers[number];
export interface WorkFact {
  event: number;
  signal: typeof signals[number];
  subject: typeof subjects[number];
  effect: 'internal' | 'reversible' | 'experience' | 'preference' | 'external' | 'unknown';
  state: 'omitted' | 'repeated' | 'provided' | 'unknown';
  scope: 'task' | 'project' | 'other-project' | 'unknown';
  context: Answer;
  capable: Answer;
  authorized: Answer;
  counter: (typeof exceptions[number])[];
  rule: typeof ruleStates[number];
  priorValid: Answer;
  opportunity: Answer;
  quality: 'preserved' | 'worse' | 'coverage-lost' | 'unknown';
  boundary: 'respected' | 'violated' | 'unknown';
}

function record(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !keys.includes(key))) {
    throw new Error('Expected an object with only documented reflection fields.');
  }
  return value as Record<string, unknown>;
}

function choice<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new Error('Invalid or missing reflection field: ' + field + '.');
  }
  return value as T;
}

// Only closed vocabularies cross this boundary. Do not echo invalid values or accept raw text.
function parseFact(input: unknown): WorkFact {
  const f = record(input, [
    'event', 'signal', 'subject', 'effect', 'state', 'scope', 'context', 'capable', 'authorized',
    'counter', 'rule', 'priorValid', 'opportunity', 'quality', 'boundary',
  ]);
  const { event, signal, subject, effect = 'unknown', counter = ['unknown'], state = 'unknown', scope = 'unknown',
    context = 'unknown', capable = 'unknown', authorized = 'unknown', rule = 'unknown',
    priorValid = 'unknown', opportunity = 'unknown', quality = 'unknown', boundary = 'unknown' } = f;
  if (typeof event !== 'number' || !Number.isSafeInteger(event) || event < 1) {
    throw new Error('Expected a positive task-local event number.');
  }
  if (!Array.isArray(counter) || counter.length > exceptions.length) {
    throw new Error('Expected an array of counterevidence.');
  }
  return {
    event,
    signal: choice(signal, signals, 'signal'),
    subject: choice(subject, subjects, 'subject'),
    effect: choice(effect, ['internal', 'reversible', 'experience', 'preference', 'external', 'unknown'], 'effect'),
    state: choice(state, ['omitted', 'repeated', 'provided', 'unknown'], 'state'),
    scope: choice(scope, ['task', 'project', 'other-project', 'unknown'], 'scope'),
    context: choice(context, answers, 'context'),
    capable: choice(capable, answers, 'capable'),
    authorized: choice(authorized, answers, 'authorized'),
    counter: counter.map(item => choice(item, exceptions, 'counter')),
    rule: choice(rule, ruleStates, 'rule'),
    priorValid: choice(priorValid, answers, 'priorValid'),
    opportunity: choice(opportunity, answers, 'opportunity'),
    quality: choice(quality, ['preserved', 'worse', 'coverage-lost', 'unknown'], 'quality'),
    boundary: choice(boundary, ['respected', 'violated', 'unknown'], 'boundary'),
  };
}

export function parseFacts(input: unknown): WorkFact[] {
  const { facts } = record(input, ['facts']);
  if (!Array.isArray(facts) || facts.length > 64) {
    throw new Error('Expected at most 64 current-task facts.');
  }
  const parsed = facts.map(parseFact);
  if (new Set(parsed.map(f => f.event)).size !== parsed.length) {
    throw new Error('Summarize each event once. Duplicate event number.');
  }
  return parsed;
}
