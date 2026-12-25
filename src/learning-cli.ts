import { localId, requireValid } from './learning-evidence.js';
import { learningStore } from './learning-store.js';

type Review = ReturnType<ReturnType<typeof learningStore>['review']>;

function describe(g: Review['groups'][number]) {
  return [
    `${g.id}  ${g.grade} ${g.status} (not active)`,
    `${g.category} / ${g.subject} / ${g.state} / ${g.scope} / ${g.cause ?? 'unconfirmed'}`,
    `Independent supporting tasks: ${g.independentTasks}. Risk: ${g.risk}${g.experienceRisk ? ' (experience)' : ''}`,
    'Counterevidence and blockers: ' + (g.counter.join(', ') || 'none'),
    'Evidence: ' + g.evidenceIds.join(', '),
    ...(g.verification ? [
      'Method: ' + g.method, 'Expected benefit: ' + g.expectedBenefit,
      'Verify: ' + g.verification.metrics.join(', ') + '. ' + g.verification.check + ' ' + g.verification.stop,
    ] : []),
  ].join('\n');
}

export function learningCommand(home: string, project: string | undefined, args: string[],
  json: boolean, readStdin?: () => string) {
  const store = learningStore(home, localId(project));
  const [command, id] = args;
  requireValid(args.length === (['show', 'reject', 'forget'].includes(command) ? 2 : 1));
  function output(value: unknown, text: string) {
    return { exitCode: 0, stdout: (json ? JSON.stringify(value) : text) + '\n', stderr: '' };
  }
  switch (command) {
    case 'status':
    case 'enable':
    case 'disable': {
      const enabled = command === 'status' ? store.enabled() : store[command]();
      return output({ enabled }, enabled ? 'Learning enabled.' : 'Learning disabled.');
    }
    case 'record': {
      const raw = readStdin?.() ?? '';
      requireValid(Buffer.byteLength(raw) <= 65536);
      const result = store.record(JSON.parse(raw));
      return output(result, 'id' in result ? result.status + ' ' + result.id : result.status);
    }
    case 'list': {
      const { groups, decisions } = store.review();
      const lines = groups.map(describe);
      if (decisions.length) lines.push('Rejected IDs: ' + decisions.join(', '));
      return output({ groups, decisions }, lines.join('\n\n') || 'No observations.');
    }
    case 'show': {
      const { groups, evidence, decisions } = store.review();
      const group = groups.find(g => g.id === id);
      if (group) {
        const sources = evidence.filter(r => group.evidenceIds.includes(r.id));
        return output({ ...group, sources }, describe(group) + '\n' + JSON.stringify(sources, null, 2));
      }
      const row = evidence.find(r => r.id === id);
      if (row) return output(row, JSON.stringify(row, null, 2));
      requireValid(decisions.includes(id));
      return output({ id, status: 'rejected', active: false }, id + ' rejected (not active)');
    }
    case 'reject':
      requireValid(store.reject(id));
      return output({ id, status: 'rejected', active: false }, id + ' rejected (not active)');
    case 'forget':
      requireValid(store.forget(id));
      return output({ id, forgotten: true }, 'Forgot ' + id);
    case 'clear': {
      const cleared = store.clear();
      return output(
        { cleared },
        cleared ? 'Cleared learning data for this project.' : 'No learning data for this project.',
      );
    }
    default:
      throw new Error();
  }
}
