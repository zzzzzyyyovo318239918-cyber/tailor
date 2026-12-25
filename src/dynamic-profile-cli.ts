import {
  DYNAMIC_PROFILE_DIMENSIONS,
  DYNAMIC_PROFILE_EXPIRE_REASONS,
  DYNAMIC_PROFILE_MAX_INPUT_BYTES,
  DYNAMIC_PROFILE_STATES,
  dynamicProfileStore,
  formatDynamicProfileSnapshot,
  type DynamicProfileDimension,
  type DynamicProfileState,
} from './dynamic-profile.js';

const SAFE_MESSAGES = new Set([
  'Dynamic profile path must stay isolated from Tailor and pilot homes.',
  'Invalid dynamic profile input.',
  'Self-validation evidence rejected.',
  'Dynamic profile store busy or interrupted.',
  'Dynamic profile capacity reached.',
  'Dynamic profile entry not found.',
  'Dynamic profile data invalid or unavailable.',
]);

function safeErrorMessage(error: unknown): string {
  if (error instanceof Error && SAFE_MESSAGES.has(error.message)) {
    return error.message;
  }
  return 'Invalid dynamic profile request or unavailable data.';
}

function readJsonStdin(readStdin?: () => string): unknown {
  const raw = readStdin?.() ?? '';
  if (!raw || Buffer.byteLength(raw) > DYNAMIC_PROFILE_MAX_INPUT_BYTES) {
    throw new Error('Invalid dynamic profile input.');
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('Invalid dynamic profile input.');
  }
}

export function dynamicProfileCommand(
  profileHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
  args: string[],
  options: {
    json: boolean;
    reason?: string;
    state?: string;
    dimension?: string;
    readStdin?: () => string;
  },
) {
  try {
    const store = dynamicProfileStore(profileHome, env, cwd);
    const [command, targetId] = args;

    function output(value: unknown, text: string) {
      return {
        exitCode: 0,
        stdout: (options.json ? JSON.stringify(value) : text) + '\n',
        stderr: '',
      };
    }

    switch (command) {
      case 'status': {
        if (args.length !== 1) throw new Error('Invalid dynamic profile input.');
        const status = store.status();
        const text =
          `Profile home: ${status.profileHome}\n` +
          `Initialized: ${status.initialized}\n` +
          `Entries: ${status.totals.total}/${status.capacity} (confirmed=${status.totals.confirmed}, observing=${status.totals.observing}, expired=${status.totals.expired}, conflicts=${status.totals.conflicts})\n` +
          `Formal rules touched: 0 (isolated dynamic profile)`;
        return output(status, text);
      }
      case 'observe': {
        if (args.length !== 1) throw new Error('Invalid dynamic profile input.');
        const result = store.observe(readJsonStdin(options.readStdin));
        return output(
          result,
          `Dynamic profile ${result.status}: ${result.id} (state=${result.state}, evidence=${result.evidenceCount})`,
        );
      }
      case 'confirm': {
        if (args.length !== 1) throw new Error('Invalid dynamic profile input.');
        const result = store.confirm(readJsonStdin(options.readStdin));
        return output(
          result,
          `Dynamic profile ${result.status}: ${result.id} (state=${result.state})`,
        );
      }
      case 'expire': {
        if (args.length !== 2 || !targetId || !options.reason) {
          throw new Error('Invalid dynamic profile input.');
        }
        if (!(DYNAMIC_PROFILE_EXPIRE_REASONS as readonly string[]).includes(options.reason)) {
          throw new Error('Invalid dynamic profile input.');
        }
        const result = store.expire(targetId, options.reason);
        return output(
          result,
          `Dynamic profile ${result.status}: ${result.id} (reason=${result.reason})`,
        );
      }
      case 'list': {
        if (args.length !== 1) throw new Error('Invalid dynamic profile input.');
        let stateFilter: DynamicProfileState | undefined;
        let dimFilter: DynamicProfileDimension | undefined;
        if (options.state !== undefined) {
          if (!(DYNAMIC_PROFILE_STATES as readonly string[]).includes(options.state)) {
            throw new Error('Invalid dynamic profile input.');
          }
          stateFilter = options.state as DynamicProfileState;
        }
        if (options.dimension !== undefined) {
          if (!(DYNAMIC_PROFILE_DIMENSIONS as readonly string[]).includes(options.dimension)) {
            throw new Error('Invalid dynamic profile input.');
          }
          dimFilter = options.dimension as DynamicProfileDimension;
        }
        const entries = store.list({ state: stateFilter, dimension: dimFilter });
        const text = entries.length
          ? entries
              .map(
                (e, i) =>
                  `${i + 1}. ${e.id} [${e.effectiveState}] ${e.dimension}.${e.key}=${e.value} scope=${e.scope} evidence=${e.evidenceCount} usable=${e.usable}${e.conflict ? ' CONFLICT' : ''}`,
              )
              .join('\n')
          : 'No dynamic profile entries.';
        return output({ entries }, text);
      }
      case 'snapshot': {
        if (args.length !== 1) throw new Error('Invalid dynamic profile input.');
        const snapshot = store.snapshot();
        return output(snapshot, formatDynamicProfileSnapshot(snapshot));
      }
      case 'clear': {
        if (args.length !== 1) throw new Error('Invalid dynamic profile input.');
        const cleared = store.clear();
        return output(
          { cleared },
          cleared ? 'Cleared dynamic profile entries.' : 'No dynamic profile entries to clear.',
        );
      }
      default:
        throw new Error('Invalid dynamic profile input.');
    }
  } catch (error) {
    const message = safeErrorMessage(error);
    return {
      exitCode: 1,
      stdout: '',
      stderr: (options.json ? JSON.stringify({ error: message }) : message) + '\n',
    };
  }
}
