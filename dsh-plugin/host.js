/**
 * Host half of the Tailor DSH panel: a read-only JSON route over the same
 * builders as `tailor ui`. It never writes to the Tailor store or sync targets.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROUTE_PREFIX = '/tailor-dsh';
export const STATE_PATH = `${ROUTE_PREFIX}/api/state`;
export const HEALTH_PATH = `${ROUTE_PREFIX}/api/health`;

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

/**
 * Create the Node request handler for the DSH webServer prefix route.
 * Only GET is allowed; every response is JSON.
 */
export function createRouteHandler(options) {
  return async (req, res) => {
    try {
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
        sendJson(res, 200, state);
        return;
      }
      sendJson(res, 404, { error: 'Not found.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 500, { error: message });
    }
  };
}
