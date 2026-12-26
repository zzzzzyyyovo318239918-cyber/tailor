import {
  DYNAMIC_PROFILE_ACTIONS,
  DYNAMIC_PROFILE_CARDS,
  DYNAMIC_PROFILE_MAX_INPUT_BYTES,
  DYNAMIC_PROFILE_STATES,
  dynamicProfileStore,
  profileErrorMessage,
  ProfileInvalidError,
} from './dynamic-profile.js';

export function dynamicProfileCommand(
  profileHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
  args: string[],
  options: { json: boolean; state?: string; card?: string; readStdin?: () => string },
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
    const { state, card } = options;
    if (args.length !== 1 || (command !== 'list' && (state !== undefined || card !== undefined))) invalid();

    if (command === 'list' || command === 'snapshot' || command === 'status') {
      const data = store.snapshot();
      const { status, totals, revisions, note } = data;
      const summary = [
        note,
        'Entries: ' + totals.total + ' (confirmed=' + totals.confirmed +
          ', observing=' + totals.observing + ', expired=' + totals.expired + ')',
        ...DYNAMIC_PROFILE_CARDS.map(key => key + ' revision: ' + revisions[key]),
      ].join('\n');
      if (command === 'status') {
        return output({ status, version: data.version, initialized: status === 'ready',
          cards: DYNAMIC_PROFILE_CARDS, totals, revisions, nudge: data.nudge, note, formalRulesTouched: 0 }, summary);
      }
      if (command === 'snapshot') return output(data, summary);
      if (state !== undefined && !DYNAMIC_PROFILE_STATES.some(s => s === state)) invalid();
      if (card !== undefined && !DYNAMIC_PROFILE_CARDS.some(c => c === card)) invalid();
      const entries = data.entries.filter(e => (!state || e.state === state) && (!card || e.card === card));
      const lines = entries.map(e => [e.id, e.card, '[' + e.state + ']', e.text,
        ...(e.basis ? ['Basis: ' + e.basis] : [])].join(' '));
      return output({ status, entries, revisions, note }, [summary, ...lines].join('\n'));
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
    return output(result, 'Profile ' + result.card + ' revision ' + result.revision + ': ' + result.id);
  } catch (error) {
    const message = profileErrorMessage(error);
    return { exitCode: 1, stdout: '', stderr: (options.json ? JSON.stringify({ error: message }) : message) + '\n' };
  }
}
