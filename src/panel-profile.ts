import {
  DYNAMIC_PROFILE_PANEL_ACTIONS,
  dynamicProfileStore,
  profileErrorMessage,
  resolveDynamicProfileHome,
} from './dynamic-profile.js';

/** Only native user actions reach this gateway. AI updates use the separate CLI ai-update action. */
export function setPanelProfile(env: NodeJS.ProcessEnv, cwd: string, input: unknown, now = Date.now(), formalHome?: string) {
  if (
    !input ||
    typeof input !== 'object' ||
    Object.getPrototypeOf(input) !== Object.prototype ||
    !('explicitConfirmation' in input) ||
    input.explicitConfirmation !== true ||
    !('action' in input) ||
    typeof input.action !== 'string' ||
    !DYNAMIC_PROFILE_PANEL_ACTIONS.some(action => action === input.action)
  ) {
    throw new Error('Invalid dynamic profile input.');
  }
  try {
    const profileHome = resolveDynamicProfileHome(undefined, env, cwd);
    return dynamicProfileStore(profileHome, env, cwd, formalHome).apply(input, now);
  } catch (error) {
    throw new Error(profileErrorMessage(error));
  }
}
