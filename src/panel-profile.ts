import { dynamicProfileStore, profileErrorMessage, resolveDynamicProfileHome } from './dynamic-profile.js';

/** Only native user actions reach this gateway. Suggestions use the separate CLI observe action. */
export function setPanelProfile(env: NodeJS.ProcessEnv, cwd: string, input: unknown, now = Date.now(), formalHome?: string) {
  if (!input || typeof input !== 'object' || !('explicitConfirmation' in input) || input.explicitConfirmation !== true) {
    throw new Error('Invalid dynamic profile input.');
  }
  try {
    const profileHome = resolveDynamicProfileHome(undefined, env, cwd);
    return dynamicProfileStore(profileHome, env, cwd, formalHome).apply(input, now);
  } catch (error) {
    throw new Error(profileErrorMessage(error));
  }
}
