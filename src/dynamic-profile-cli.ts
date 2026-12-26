import {
  DYNAMIC_PROFILE_ACTIONS,
  DYNAMIC_PROFILE_CARDS,
  DYNAMIC_PROFILE_MAX_INPUT_BYTES,
  DYNAMIC_PROFILE_STATES,
  DYNAMIC_PROFILE_ZONES,
  dynamicProfileStore,
  profileErrorMessage,
  ProfileInvalidError,
} from './dynamic-profile.js';

export function dynamicProfileCommand(
  profileHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
  args: string[],
  options: { json: boolean; state?: string; card?: string; zone?: string; readStdin?: () => string },
) {
  function output(value: unknown, text: string) {
    return { exitCode: 0, stdout: (options.json ? JSON.stringify(value) : text) + '\n', stderr: '' };
  }
  function invalid(): never {
    throw new ProfileInvalidError();
  }

  try {
    const store = dynamicProfileStore(profileHome, env, cwd);
    const [command] = args;
    const { state, card, zone } = options;
    if (args.length !== 1 || (command !== 'list' && (state !== undefined || card !== undefined || zone !== undefined))) {
      invalid();
    }

    if (command === 'list' || command === 'snapshot' || command === 'status') {
      const data = store.snapshot();
      const { status, totals, revisions, budget, note } = data;
      const summary = [
        note,
        'Entries: ' + totals.total + ' (active=' + totals.active +
          ', activeUser=' + totals.activeUser + ', activeAi=' + totals.activeAi +
          ', history=' + totals.history + ')',
        'Budget: user=' + budget.userPoolBytes + '/' + budget.userPoolMaxBytes +
          ' B, ai=' + budget.aiPoolBytes + '/' + budget.aiPoolMaxBytes +
          ' B, total=' + budget.totalActiveBytes + '/' + budget.totalActiveMaxBytes + ' B',
        ...DYNAMIC_PROFILE_CARDS.map(key =>
          key + ' revision: user=' + revisions[key].user + ', ai=' + revisions[key].ai),
      ].join('\n');
      if (command === 'status') {
        return output({
          status,
          version: data.version,
          initialized: status === 'ready',
          cards: DYNAMIC_PROFILE_CARDS,
          totals,
          revisions,
          budget,
          nudge: data.nudge,
          note,
          formalRulesTouched: 0,
        }, summary);
      }
      if (command === 'snapshot') return output(data, summary);
      if (state !== undefined && !DYNAMIC_PROFILE_STATES.some(s => s === state)) invalid();
      if (card !== undefined && !DYNAMIC_PROFILE_CARDS.some(c => c === card)) invalid();
      if (zone !== undefined && !DYNAMIC_PROFILE_ZONES.some(z => z === zone)) invalid();
      const entries = data.entries.filter(
        e => (!state || e.state === state) && (!card || e.card === card) && (!zone || e.zone === zone),
      );
      const lines = entries.map(e => [
        e.id, e.card, '[' + e.zone + '/' + e.actor + '/' + e.state + ']', e.text,
        ...(e.basis ? ['Basis: ' + e.basis] : []),
      ].join(' '));
      return output({ status, entries, revisions, budget, note }, [summary, ...lines].join('\n'));
    }

    if (!DYNAMIC_PROFILE_ACTIONS.some(action => action === command)) invalid();
    let input: unknown;
    try {
      const raw = options.readStdin?.() ?? '';
      if (!raw || Buffer.byteLength(raw) > DYNAMIC_PROFILE_MAX_INPUT_BYTES) invalid();
      input = JSON.parse(raw);
    } catch {
      invalid();
    }
    if (!input || typeof input !== 'object' || !('action' in input) || input.action !== command) invalid();
    const result = store.apply(input);
    if (!('card' in result)) {
      return output(result, 'Profile nudge acknowledged.');
    }
    return output(
      result,
      'Profile ' + result.card + ' [' + result.zone + '] revision ' + result.revision + ': ' + result.id,
    );
  } catch (error) {
    const message = profileErrorMessage(error);
    return { exitCode: 1, stdout: '', stderr: (options.json ? JSON.stringify({ error: message }) : message) + '\n' };
  }
}
