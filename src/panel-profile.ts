import {
  dynamicProfileStore,
  resolveDynamicProfileHome,
} from './dynamic-profile.js';

const SAFE_ERROR_MESSAGES = new Set([
  'Dynamic profile path must stay isolated from Tailor and pilot homes.',
  'Invalid dynamic profile input.',
  'Self-validation evidence rejected.',
  'Dynamic profile store busy or interrupted.',
  'Dynamic profile capacity reached.',
  'Dynamic profile entry not found.',
  'Dynamic profile data invalid or unavailable.',
]);

const ERR_INVALID = 'Invalid dynamic profile input.';

function safeMessage(error: unknown): string {
  if (error instanceof Error && SAFE_ERROR_MESSAGES.has(error.message)) {
    return error.message;
  }
  return 'Invalid dynamic profile request or unavailable data.';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function hasExactKeys(obj: Record<string, unknown>, required: readonly string[]): boolean {
  const keys = Reflect.ownKeys(obj);
  if (keys.length !== required.length) return false;
  return required.every(k => typeof k === 'string' && Object.hasOwn(obj, k));
}

/**
 * Isolated write gateway for approved native panels (DSH / Codex / Antigravity).
 * Always resolves ~/.tailor-profile/ server-side and never accepts paths, scope,
 * projectId, expiresAt, clear, or free-text fields from the client.
 */
export function setPanelProfile(
  env: NodeJS.ProcessEnv,
  cwd: string,
  input: unknown,
  now = Date.now(),
) {
  if (!isPlainObject(input)) {
    throw new Error(ERR_INVALID);
  }
  if (input.explicitConfirmation !== true) {
    throw new Error(ERR_INVALID);
  }

  try {
    const profileHome = resolveDynamicProfileHome(undefined, env, cwd);
    const store = dynamicProfileStore(profileHome, env, cwd);

    if (input.action === 'set') {
      if (!hasExactKeys(input, ['action', 'dimension', 'key', 'value', 'explicitConfirmation'])) {
        throw new Error(ERR_INVALID);
      }
      return store.setGlobalPreference(
        {
          dimension: input.dimension,
          key: input.key,
          value: input.value,
          explicitConfirmation: true,
        },
        now,
      );
    }

    if (input.action === 'confirm') {
      if (!hasExactKeys(input, ['action', 'id', 'explicitConfirmation'])) {
        throw new Error(ERR_INVALID);
      }
      return store.confirm(
        {
          id: input.id,
          explicitConfirmation: true,
        },
        now,
      );
    }

    if (input.action === 'retract') {
      if (!hasExactKeys(input, ['action', 'id', 'explicitConfirmation'])) {
        throw new Error(ERR_INVALID);
      }
      return store.expire(input.id, 'user-retracted', now);
    }

    throw new Error(ERR_INVALID);
  } catch (error) {
    throw new Error(safeMessage(error));
  }
}
