/**
 * Local dashboard with explicit rule switches and isolated profile edits.
 */
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROUTE_PREFIX = '/tailor-dsh';
export const STATE_PATH = `${ROUTE_PREFIX}/api/state`;
export const HEALTH_PATH = `${ROUTE_PREFIX}/api/health`;
export const PROFILE_PATH = `${ROUTE_PREFIX}/api/profile`;
export const CANDIDATE_PATH = `${ROUTE_PREFIX}/api/candidate`;
export const SYNC_PATH = `${ROUTE_PREFIX}/api/sync`;

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(PLUGIN_DIR, '..');

function pickString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  return undefined;
}

/**
 * Resolve the Tailor home and repository directory for this plugin instance.
 * The plugin normally links from the Tailor repository, so the repository root
 * is the parent of this directory; `tailorDir`/`TAILOR_DIR` can override it.
 */
export function resolvePluginOptions(config = {}, env = process.env, cwd = process.cwd()) {
  const home = path.resolve(
    pickString(config.home, env.TAILOR_HOME) ?? path.join(os.homedir(), '.tailor'),
  );
  const candidates = [pickString(config.tailorDir, env.TAILOR_DIR), REPO_DIR].filter(Boolean);
  const tailorDir =
    candidates.find((dir) => fs.existsSync(path.join(dir, 'dist', 'ui.js'))) ?? candidates[0];
  return {
    home,
    tailorDir: path.resolve(tailorDir),
    cwd: path.resolve(pickString(config.cwd) ?? cwd),
    env,
  };
}

/**
 * Build the UI state with the actual Tailor build. The module is imported with
 * a cache-busting query so a rebuilt `dist/` is picked up without restarting
 * the DSH host.
 */
export async function buildState(options) {
  const uiPath = path.join(options.tailorDir, 'dist', 'ui.js');
  if (!fs.existsSync(uiPath)) {
    throw new Error(
      `Tailor UI build not found at ${uiPath}. Run "npm.cmd run build" in the Tailor repository.`,
    );
  }
  const version = fs.statSync(uiPath).mtimeMs;
  const ui = await import(`${pathToFileURL(uiPath).href}?build=${version}`);
  return ui.buildUiState({ home: options.home, env: options.env, cwd: options.cwd });
}

function sendJson(res, status, value, extra = {}) {
  if (res.writableEnded || res.destroyed) return;
  const body = Buffer.from(`${JSON.stringify(value)}\n`, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extra,
  });
  res.end(body);
}

const LOCAL_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function requireLocalHost(req, res) {
  if (!LOCAL_ADDRESSES.has(req.socket?.remoteAddress)) {
    sendJson(res, 403, { error: 'Local only' });
    return false;
  }
  const host = typeof req.headers?.host === 'string' ? req.headers.host : '';
  if (!LOCAL_HOST_RE.test(host)) {
    sendJson(res, 403, { error: 'Host' });
    return false;
  }
  return true;
}

async function updateRule(req, res, options, session) {
  const { host, origin } = req.headers;
  const scheme = req.socket.encrypted ? 'https' : 'http';
  // Desktop forwards custom-protocol requests without a browser HTTP origin.
  const desktop = !origin || origin === 'null' || origin === 'dsh-app://app';
  if (!desktop && origin !== `${scheme}://${host}`) return sendJson(res, 403, { error: 'Origin' });
  if (req.headers['x-tailor-session'] !== session) return sendJson(res, 403, { error: 'Session' });
  if (req.headers['x-tailor-panel'] !== 'rule' || req.headers['content-type'] !== 'application/json') {
    return sendJson(res, 403, { error: 'Request headers' });
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 1024) {
      req.resume();
      return sendJson(res, 413, { error: 'Request too large.' });
    }
    chunks.push(chunk);
  }
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    return sendJson(res, 400, { error: 'Invalid rule request.' });
  }
  const file = path.join(options.tailorDir, 'dist', 'panel-rule.js');
  const version = fs.statSync(file).mtimeMs;
  const { setPanelRule } = await import(`${pathToFileURL(file).href}?build=${version}`);
  try {
    setPanelRule(options.home, parsed);
  } catch (error) {
    return sendJson(res, 400, { error: error.message });
  }
  sendJson(res, 200, await buildState(options), { 'X-Tailor-Session': session });
}

async function updateProfile(req, res, options, session) {
  const { host, origin } = req.headers;
  const scheme = req.socket.encrypted ? 'https' : 'http';
  const desktop = !origin || origin === 'null' || origin === 'dsh-app://app';
  if (!desktop && origin !== `${scheme}://${host}`) return sendJson(res, 403, { error: 'Origin' });
  if (req.headers['x-tailor-session'] !== session) return sendJson(res, 403, { error: 'Session' });
  if (req.headers['x-tailor-panel'] !== 'profile' || req.headers['content-type'] !== 'application/json') {
    return sendJson(res, 403, { error: 'Request headers' });
  }
  // Count wire bytes before decoding. Reject malformed UTF-8 instead of saving replacement characters.
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 8192) {
      req.resume();
      return sendJson(res, 413, { error: 'Request too large.' });
    }
    chunks.push(chunk);
  }
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    return sendJson(res, 400, { error: 'Invalid dynamic profile input.' });
  }
  const file = path.join(options.tailorDir, 'dist', 'panel-profile.js');
  const version = fs.statSync(file).mtimeMs;
  const { setPanelProfile } = await import(`${pathToFileURL(file).href}?build=${version}`);
  try {
    setPanelProfile(options.env, options.cwd, parsed, Date.now(), options.home);
  } catch (error) {
    const conflict = error?.message === 'Dynamic profile changed. Refresh and review before saving.';
    return sendJson(res, conflict ? 409 : 400, { error: conflict ? error.message : 'Invalid or unavailable profile.' });
  }
  sendJson(res, 200, await buildState(options), { 'X-Tailor-Session': session });
}

async function updateCandidate(req, res, options, session) {
  const { host, origin } = req.headers;
  const scheme = req.socket.encrypted ? 'https' : 'http';
  const desktop = !origin || origin === 'null' || origin === 'dsh-app://app';
  if (!desktop && origin !== `${scheme}://${host}`) return sendJson(res, 403, { error: 'Origin' });
  if (req.headers['x-tailor-session'] !== session) return sendJson(res, 403, { error: 'Session' });
  if (req.headers['x-tailor-panel'] !== 'candidate' || req.headers['content-type'] !== 'application/json') {
    return sendJson(res, 403, { error: 'Request headers' });
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 4096) {
      req.resume();
      return sendJson(res, 413, { error: 'Request too large.' });
    }
    chunks.push(chunk);
  }
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    return sendJson(res, 400, { error: 'Invalid candidate request.' });
  }
  const file = path.join(options.tailorDir, 'dist', 'panel-candidate.js');
  const version = fs.statSync(file).mtimeMs;
  const { setPanelCandidate } = await import(`${pathToFileURL(file).href}?build=${version}`);
  try {
    setPanelCandidate(options.home, parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid candidate request.';
    const conflict = /Candidate changed|busy/i.test(message);
    return sendJson(res, conflict ? 409 : 400, { error: message });
  }
  sendJson(res, 200, await buildState(options), { 'X-Tailor-Session': session });
}

async function syncHosts(req, res, options, session) {
  const { host, origin } = req.headers;
  const scheme = req.socket.encrypted ? 'https' : 'http';
  const desktop = !origin || origin === 'null' || origin === 'dsh-app://app';
  if (!desktop && origin !== `${scheme}://${host}`) return sendJson(res, 403, { error: 'Origin' });
  if (req.headers['x-tailor-session'] !== session) return sendJson(res, 403, { error: 'Session' });
  if (req.headers['x-tailor-panel'] !== 'sync' || req.headers['content-type'] !== 'application/json') {
    return sendJson(res, 403, { error: 'Request headers' });
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 1024) {
      req.resume();
      return sendJson(res, 413, { error: 'Request too large.' });
    }
    chunks.push(chunk);
  }
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    return sendJson(res, 400, { error: 'Invalid sync request.' });
  }
  const file = path.join(options.tailorDir, 'dist', 'panel-sync.js');
  const version = fs.statSync(file).mtimeMs;
  const { runPanelSync } = await import(`${pathToFileURL(file).href}?build=${version}`);
  let result;
  try {
    result = runPanelSync(options.home, options.env, options.cwd, parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Sync failed.';
    const conflict = /in progress/i.test(message);
    return sendJson(res, conflict ? 409 : 400, { error: message });
  }
  const state = await buildState(options);
  sendJson(res, 200, { state, result }, { 'X-Tailor-Session': session });
}

export function createRouteHandler(options) {
  const session = randomUUID();
  return async (req, res) => {
    try {
      if (!requireLocalHost(req, res)) return;
      if (req.method === 'POST' && req.url === `${ROUTE_PREFIX}/api/rule`) {
        await updateRule(req, res, options, session);
        return;
      }
      if (req.method === 'POST' && req.url === PROFILE_PATH) {
        await updateProfile(req, res, options, session);
        return;
      }
      if (req.method === 'POST' && req.url === CANDIDATE_PATH) {
        await updateCandidate(req, res, options, session);
        return;
      }
      if (req.method === 'POST' && req.url === SYNC_PATH) {
        await syncHosts(req, res, options, session);
        return;
      }
      if ((req.method ?? 'GET') !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: 'GET' });
        return;
      }
      let pathname;
      try {
        pathname = new URL(req.url ?? '/', 'http://tailor.local').pathname;
      } catch {
        sendJson(res, 400, { error: 'Invalid request URL.' });
        return;
      }
      if (pathname === HEALTH_PATH) {
        sendJson(res, 200, {
          ok: true,
          service: 'dsh-tailor-panel',
          route: ROUTE_PREFIX,
          home: options.home,
        });
        return;
      }
      if (pathname === STATE_PATH) {
        const state = await buildState(options);
        sendJson(res, 200, state, { 'X-Tailor-Session': session });
        return;
      }
      sendJson(res, 404, { error: 'Not found.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 500, { error: message });
    }
  };
}
