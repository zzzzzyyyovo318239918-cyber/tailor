import {
  formatPilotSummary,
  PILOT_MAX_INPUT_BYTES,
  pilotStore,
} from './pilot.js';

const SAFE_MESSAGES = new Set([
  'Pilot data path must stay isolated from Tailor home.',
  'Pilot store busy or interrupted.',
  'Pilot observation capacity reached.',
  'Invalid pilot observation input.',
]);

function safeErrorMessage(error: unknown): string {
  if (error instanceof Error && SAFE_MESSAGES.has(error.message)) {
    return error.message;
  }
  return 'Invalid pilot request or unavailable pilot data.';
}

export function pilotCommand(
  pilotHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
  args: string[],
  json: boolean,
  readStdin?: () => string,
) {
  try {
    if (args.length !== 1) {
      throw new Error('Invalid pilot observation input.');
    }
    const [command] = args;
    const store = pilotStore(pilotHome, env, cwd);

    function output(value: unknown, text: string) {
      return { exitCode: 0, stdout: (json ? JSON.stringify(value) : text) + '\n', stderr: '' };
    }

    switch (command) {
      case 'status': {
        const result = store.status();
        const text = `Pilot home: ${result.pilotHome}\nInitialized: ${result.initialized}\nTasks: ${result.taskCount}/${result.capacity}\nFormal rules touched: 0 (read-only pilot)`;
        return output(result, text);
      }
      case 'record': {
        const raw = readStdin?.() ?? '';
        if (!raw || Buffer.byteLength(raw) > PILOT_MAX_INPUT_BYTES) {
          throw new Error('Invalid pilot observation input.');
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          throw new Error('Invalid pilot observation input.');
        }
        const result = store.record(parsed);
        return output(
          result,
          `Pilot observation ${result.status} (${result.index}): ${result.taskId} (findings=${result.findingCount}, reviewed=${result.reviewedCount}, misses=${result.missCount})`,
        );
      }
      case 'list': {
        const observations = store.list();
        const text = observations.length
          ? observations
              .map(
                (obs, i) =>
                  `${i + 1}. ${obs.taskId} host=${obs.host} category=${obs.category} findings=${obs.findings.length} reviewed=${obs.reviews.length} misses=${obs.misses.length}`,
              )
              .join('\n')
          : 'No pilot observations.';
        return output({ observations }, text);
      }
      case 'summary': {
        const summary = store.summary();
        return output(summary, formatPilotSummary(summary));
      }
      case 'clear': {
        const cleared = store.clear();
        return output(
          { cleared },
          cleared ? 'Cleared pilot observations.' : 'No pilot observations to clear.',
        );
      }
      default:
        throw new Error('Invalid pilot observation input.');
    }
  } catch (error) {
    const message = safeErrorMessage(error);
    return {
      exitCode: 1,
      stdout: '',
      stderr: (json ? JSON.stringify({ error: message }) : message) + '\n',
    };
  }
}
