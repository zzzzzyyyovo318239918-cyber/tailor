import fs from 'node:fs';
import http from 'node:http';
import {
  configPath,
  listCandidates,
  listLegacy,
  listRules,
  loadConfig,
  nowIso,
  ruleText,
  type StoredCandidate,
  type StoredLegacy,
  type StoredRule,
} from './store.js';
import { buildReport, type ReportData } from './report.js';
import { buildPruneReport, type PruneReport } from './prune.js';
import { runDoctor, type DoctorReport } from './doctor.js';
import {
  buildDynamicProfileUiSnapshot,
  type DynamicProfileUiSnapshot,
} from './dynamic-profile.js';
import { resolveSyncTargets, syncTarget } from './sync.js';
import { VERSION } from './index.js';
import { UI_PAGE } from './ui-page.js';
import type { Category, RuleSource, Scope, TargetName } from './types.js';

export const UI_HOST = '127.0.0.1';
export const DEFAULT_UI_PORT = 7575;

export interface UiLaunchOptions {
  home: string;
  env: NodeJS.ProcessEnv;
  cwd: string;
  port: number;
}

export interface UiRuleView {
  id: string;
  text: string;
  scope: Scope;
  project_path: string | null;
  category: Category;
  state: 'active' | 'disabled';
  created: string;
  updated: string;
  tags: string[];
  source: RuleSource;
  confirmed_at: string | null;
  superseded_by: string | null;
}

export interface UiCandidateView {
  id: string;
  text: string;
  scope: Scope;
  project_path: string | null;
  category: Category;
  state: 'candidate';
  created: string;
  updated: string;
  source: RuleSource;
  conflicts: string[];
}

export interface UiLegacyView {
  id: string;
  scope: Scope;
  project_path: string | null;
  source_path: string;
  sha256: string;
  imported_at: string;
  text: string;
}

export interface UiSyncStatus {
  needsSync: boolean;
  driftedTargets: TargetName[];
  configuredTargets: TargetName[];
  profileSync: { user: boolean; ai: boolean };
}

export interface UiState {
  version: string;
  generated_at: string;
  home: string;
  counts: DoctorReport['counts'];
  rules: UiRuleView[];
  candidates: UiCandidateView[];
  legacy: UiLegacyView[];
  report: ReportData;
  prune: PruneReport;
  doctor: DoctorReport;
  dynamic_profile: DynamicProfileUiSnapshot;
  sync: UiSyncStatus;
}

export interface UiStateOptions {
  home: string;
  env: NodeJS.ProcessEnv;
  cwd: string;
  now?: Date;
}

function ruleView(doc: StoredRule): UiRuleView {
  return {
    id: doc.meta.id,
    text: ruleText(doc),
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    category: doc.meta.category,
    state: doc.meta.state,
    created: doc.meta.created,
    updated: doc.meta.updated,
    tags: [...doc.meta.tags],
    source: doc.meta.source,
    confirmed_at: doc.meta.confirmed_at ?? null,
    superseded_by: doc.meta.superseded_by ?? null,
  };
}

function candidateView(doc: StoredCandidate): UiCandidateView {
  return {
    id: doc.meta.id,
    text: ruleText(doc),
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    category: doc.meta.category,
    state: doc.meta.state,
    created: doc.meta.created,
    updated: doc.meta.updated,
    source: doc.meta.source,
    conflicts: [...doc.meta.conflicts],
  };
}

function legacyView(doc: StoredLegacy): UiLegacyView {
  return {
    id: doc.meta.id,
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    source_path: doc.meta.source_path,
    sha256: doc.meta.sha256,
    imported_at: doc.meta.imported_at,
    text: doc.body,
  };
}

/**
 * Read-only projection of the whole Tailor store for the local Web dashboard.
 * Reuses the same builders as the CLI; nothing here writes to disk.
 */
export function buildUiState(options: UiStateOptions): UiState {
  const home = options.home;
  const config = loadConfig(home);
  const now = options.now ?? new Date();
  const rules = listRules(home).map(ruleView);
  const candidates = listCandidates(home).map(candidateView);
  const legacy = listLegacy(home).map(legacyView);
  const report = buildReport({ home, env: options.env, cwd: options.cwd, now });
  const prune = buildPruneReport({ home, env: options.env, cwd: options.cwd, now });
  const doctor = runDoctor({ home, env: options.env, cwd: options.cwd });
  const dynamic_profile = buildDynamicProfileUiSnapshot(options.env, options.cwd, home);
  const configuredTargets = resolveSyncTargets(config);
  const driftedTargets: TargetName[] = [];
  for (const target of configuredTargets) {
    try {
      const checkRes = syncTarget({ home, env: options.env, cwd: options.cwd, target, check: true });
      if (checkRes.changed) driftedTargets.push(target);
    } catch {
      driftedTargets.push(target);
    }
  }
  const sync: UiSyncStatus = {
    needsSync: driftedTargets.length > 0,
    driftedTargets,
    configuredTargets,
    profileSync: {
      user: config.profile_sync?.user === true,
      ai: config.profile_sync?.ai === true,
    },
  };
  return {
    version: VERSION,
    generated_at: nowIso(now),
    home,
    counts: doctor.counts,
    rules,
    candidates,
    legacy,
    report,
    prune,
    doctor,
    dynamic_profile,
    sync,
  };
}

export interface UiServerHandle {
  server: http.Server;
  home: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const HTML_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:";
const JSON_CSP = "default-src 'none'";

function send(
  res: http.ServerResponse,
  status: number,
  contentType: string,
  body: string,
  csp: string | null,
  extra: Record<string, string> = {},
): void {
  const buffer = Buffer.from(body, 'utf8');
  const headers: Record<string, string> = {
    ...SECURITY_HEADERS,
    'Content-Type': contentType,
    'Content-Length': String(buffer.length),
    ...extra,
  };
  if (csp !== null) headers['Content-Security-Policy'] = csp;
  res.writeHead(status, headers);
  res.end(buffer);
}

function sendJson(res: http.ServerResponse, status: number, value: unknown): void {
  send(res, status, 'application/json; charset=utf-8', `${JSON.stringify(value)}\n`, JSON_CSP);
}

function sendText(res: http.ServerResponse, status: number, text: string, extra: Record<string, string> = {}): void {
  send(res, status, 'text/plain; charset=utf-8', text, JSON_CSP, extra);
}

function isAllowedHost(hostHeader: string | undefined, localPort: number | undefined): boolean {
  if (!hostHeader || localPort === undefined) return false;
  return hostHeader === `${UI_HOST}:${localPort}` || hostHeader === `localhost:${localPort}`;
}

export function createUiHandler(options: { home: string; env: NodeJS.ProcessEnv; cwd: string }): http.RequestListener {
  return (req, res) => {
    const localPort = req.socket.localPort;
    if (!isAllowedHost(req.headers.host, localPort)) {
      sendText(res, 400, 'Invalid Host header.\n');
      return;
    }
    if (req.method !== 'GET') {
      sendText(res, 405, 'Method Not Allowed\n', { Allow: 'GET' });
      return;
    }
    let pathname: string;
    try {
      pathname = new URL(req.url ?? '/', `http://${UI_HOST}`).pathname;
    } catch {
      sendText(res, 400, 'Invalid request URL.\n');
      return;
    }
    if (pathname === '/') {
      send(res, 200, 'text/html; charset=utf-8', UI_PAGE, HTML_CSP);
      return;
    }
    if (pathname === '/api/state') {
      try {
        const state = buildUiState({ home: options.home, env: options.env, cwd: options.cwd });
        sendJson(res, 200, state);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 500, { error: message });
      }
      return;
    }
    if (pathname === '/favicon.ico') {
      res.writeHead(204, { ...SECURITY_HEADERS });
      res.end();
      return;
    }
    sendJson(res, 404, { error: 'Not found.' });
  };
}

/**
 * Start the read-only local Web dashboard on 127.0.0.1.
 * Never binds other interfaces, never serves external assets, never writes.
 */
export function startUiServer(options: UiLaunchOptions): Promise<UiServerHandle> {
  const home = options.home;
  if (!fs.existsSync(configPath(home))) {
    return Promise.reject(
      new Error(`Tailor home is not initialized at ${home}. Run "tailor init" first.`),
    );
  }
  return new Promise((resolve, reject) => {
    const server = http.createServer(createUiHandler({ home, env: options.env, cwd: options.cwd }));
    let settled = false;
    server.once('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    server.listen(options.port, UI_HOST, () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : options.port;
      const url = `http://${UI_HOST}:${port}`;
      const close = (): Promise<void> =>
        new Promise((closeResolve, closeReject) => {
          server.close((error) => (error ? closeReject(error) : closeResolve()));
          server.closeAllConnections();
        });
      if (!settled) settled = true;
      resolve({ server, home, port, url, close });
    });
  });
}
