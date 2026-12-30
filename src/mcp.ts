import fs from 'node:fs';
import readline from 'node:readline';
import { createHash, randomBytes } from 'node:crypto';
import {
  DYNAMIC_PROFILE_CARDS,
  DYNAMIC_PROFILE_MAX_INPUT_BYTES,
  DYNAMIC_PROFILE_MAX_ZONE_BYTES,
  DYNAMIC_PROFILE_PANEL_ACTIONS,
  PROFILE_CONFLICT,
} from './dynamic-profile.js';
import { setPanelCandidate } from './panel-candidate.js';
import { setPanelProfile } from './panel-profile.js';
import { setPanelRule } from './panel-rule.js';
import { runPanelSync, type PanelSyncResult } from './panel-sync.js';
import { VERSION } from './index.js';
import { configPath } from './store.js';
import { buildUiState, type UiState } from './ui.js';
import { UI_PAGE } from './ui-page.js';

export const MCP_SERVER_NAME = 'tailor';
const profileFailure = 'Refresh and review the profile card before trying again.';
// Codex caches MCP App HTML per resource URI. Fingerprint the page template and
// bridge so a rebuilt dashboard gets a fresh URI and is re-read by hosts.
export const MCP_UI_RESOURCE_URI = `ui://tailor/dashboard/${createHash('sha256')
  .update(`${VERSION}\n${UI_PAGE}\n${bridgeScript('{}', VERSION)}`)
  .digest('hex')
  .slice(0, 12)}`;
export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const MCP_UI_MIME_TYPE = 'text/html;profile=mcp-app';

export interface McpLaunchOptions {
  home: string;
  env: NodeJS.ProcessEnv;
  cwd: string;
  host?: 'codex' | 'antigravity';
}

export interface McpServerOptions extends McpLaunchOptions {
  version?: string;
}

type JsonRpcId = string | number | null;

interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result?: unknown;
  error?: JsonRpcError;
}

export interface McpHandler {
  handleMessage(message: unknown): JsonRpcResponse | null;
  toolDefinitions(): Record<string, unknown>[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function errorResponse(id: JsonRpcId, code: number, message: string, data?: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: data === undefined ? { code, message } : { code, message, data } };
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function summarizeState(state: UiState): string {
  const growth = state.report.growth;
  const rate = growth.recurrence_rate === null
    ? 'no baseline yet'
    : `${(growth.recurrence_rate * 100).toFixed(1)}% (${growth.recurrences}/${growth.corrections_total})`;
  return (
    `Tailor ${state.version} read-only state from ${state.home}: ` +
    `${state.counts.active_rules} active rule(s), ${state.counts.disabled_rules} disabled, ` +
    `${state.counts.candidates} pending candidate(s), ${state.counts.events} event(s). ` +
    `Window corrections: ${growth.corrections_total}, recurrence: ${rate}; ` +
    `doctor: ${state.doctor.ok ? 'ok' : 'needs attention'}.`
  );
}

const antigravityUi = 'com.google.antigravity/ui';
const fallback = 'Open Tailor in Antigravity App 2.34+ under Plugins, or run "tailor ui --port 0" locally.';

function supportsFullPage(capabilities: unknown): boolean {
  if (!isRecord(capabilities) || !isRecord(capabilities.extensions)) return false;
  const extensions = capabilities.extensions;
  const ui = extensions[antigravityUi];
  return isRecord(extensions['io.modelcontextprotocol/ui']) &&
    isRecord(ui) && Array.isArray(ui.entrypoints) && ui.entrypoints.includes('global');
}

// Antigravity rejects dots in tool names. Keep the Codex contract unchanged.
function toolNames(antigravity: boolean) {
  return antigravity
    ? {
        open: 'tailor_open',
        refresh: 'tailor_refresh',
        set: 'tailor_set_rule',
        setProfile: 'tailor_set_profile',
        resolveCandidate: 'tailor_resolve_candidate',
        syncHosts: 'tailor_sync_hosts',
      }
    : {
        open: 'tailor.open',
        refresh: 'tailor.refresh',
        set: 'tailor.setRule',
        setProfile: 'tailor.setProfile',
        resolveCandidate: 'tailor.resolveCandidate',
        syncHosts: 'tailor.syncHosts',
      };
}

function dashboardTools(antigravity: boolean, resourceUri: string): Record<string, unknown>[] {
  const names = toolNames(antigravity);
  const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  return [
    {
      name: names.open,
      title: 'Open Tailor',
      description:
        'Open the Tailor dashboard. Shows confirmed personal rules, growth metrics, prune suggestions, health checks, and the personal AI manual for this machine.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: readOnly,
      _meta: {
        ui: { resourceUri, visibility: ['app'] },
        // The global entrypoint renders inside Codex's main surface with its chat
        // composer overlaid at the bottom; the settings entrypoint opens the same
        // dashboard in the settings surface without a composer.
        ...(antigravity
          ? { [antigravityUi]: { entrypoints: [{ type: 'global', title: 'Tailor' }] } }
          : { 'openai/ui': { entrypoints: [{ type: 'settings', searchTerms: ['tailor', 'rules', 'dashboard'] }] } }),
      },
    },
    {
      name: names.refresh,
      title: 'Refresh Tailor dashboard',
      description: 'Return the current read-only Tailor dashboard state. Used by the Tailor dashboard refresh button.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: readOnly,
      _meta: { ui: { visibility: ['app'] } },
    },
    {
      name: names.set,
      title: 'Set rule status',
      description: 'Enable or disable one confirmed local rule when the user operates its switch.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', pattern: '^r-[0-9]+$' },
          enabled: { type: 'boolean' },
          updated: { type: 'string' },
          capability: { type: 'string' },
        },
        required: ['id', 'enabled', 'updated', 'capability'],
        additionalProperties: false,
      },
      annotations: { ...readOnly, readOnlyHint: false },
      _meta: { ui: { visibility: ['app'] } },
    },
    {
      name: names.setProfile,
      title: 'Edit or clear a profile zone',
      description: 'Save, restore, or clear one zone (My notes or AI auto-profile) on an isolated profile card after explicit user confirmation.',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: [...DYNAMIC_PROFILE_PANEL_ACTIONS] },
          card: { type: 'string', enum: DYNAMIC_PROFILE_CARDS },
          baseRevision: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
          text: { type: 'string', minLength: 1, maxLength: DYNAMIC_PROFILE_MAX_ZONE_BYTES },
          id: { type: 'string' },
          restoreId: { type: 'string' },
          explicitConfirmation: { type: 'boolean', const: true },
          capability: { type: 'string' },
        },
        required: ['action', 'card', 'baseRevision', 'explicitConfirmation', 'capability'],
        additionalProperties: false,
      },
      annotations: { ...readOnly, readOnlyHint: false },
      _meta: { ui: { visibility: ['app'] } },
    },
    {
      name: names.resolveCandidate,
      title: 'Confirm or reject a pending candidate',
      description: 'Confirm (with mandatory conflict decision when conflicts exist) or reject one pending candidate after explicit user confirmation.',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['confirm', 'reject'] },
          id: { type: 'string', pattern: '^c-[0-9]+$' },
          updated: { type: 'string' },
          explicitConfirmation: { type: 'boolean', const: true },
          decision: { type: 'string', enum: ['supersede', 'keep-both'] },
          targets: { type: 'array', items: { type: 'string', pattern: '^r-[0-9]+$' } },
          capability: { type: 'string' },
        },
        required: ['action', 'id', 'updated', 'explicitConfirmation', 'capability'],
        additionalProperties: false,
      },
      annotations: { ...readOnly, readOnlyHint: false },
      _meta: { ui: { visibility: ['app'] } },
    },
    {
      name: names.syncHosts,
      title: 'Sync global host files',
      description: 'Write Tailor managed blocks to configured global host instruction files after explicit user confirmation.',
      inputSchema: {
        type: 'object',
        properties: {
          explicitConfirmation: { type: 'boolean', const: true },
          capability: { type: 'string' },
        },
        required: ['explicitConfirmation', 'capability'],
        additionalProperties: false,
      },
      annotations: { ...readOnly, readOnlyHint: false },
      _meta: { ui: { visibility: ['app'] } },
    },
  ];
}

function bridgeScript(stateJson: string, version: string, antigravity = false, capability = ''): string {
  return `<script>
(function () {
  'use strict';
  var parentHost = window.parent;
  var pending = {};
  var nextId = 1;
  var initialized = false;
  var initPromise = null;
  var embeddedState = ${stateJson};
  var switchCapability = ${jsonForScript(capability)};
  if (parentHost && parentHost !== window) {
    try { document.documentElement.classList.add('embedded'); } catch (ignore) {}
  }
  function post(message) {
    try { parentHost.postMessage(message, '*'); } catch (ignore) {}
  }
  function wrapState(state, snapshot) {
    return {
      snapshot: !!snapshot,
      ok: true,
      status: 200,
      json: function () { return Promise.resolve(state); },
      text: function () { return Promise.resolve(JSON.stringify(state)); }
    };
  }
  function request(method, params) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      var timer = setTimeout(function () {
        if (pending[id]) { delete pending[id]; reject(new Error('timed out: ' + method)); }
      }, 4000);
      pending[id] = {
        resolve: function (value) { clearTimeout(timer); resolve(value); },
        reject: function (error) { clearTimeout(timer); reject(error); }
      };
      post({ jsonrpc: '2.0', id: id, method: method, params: params });
    });
  }
  function applyHostContext(context) {
    if (!context) return;
    var root = document.documentElement;
    var safe = context.safeAreaInsets || context.safeArea;
    if (safe) {
      var bottom = typeof safe.bottom === 'number' ? safe.bottom : (typeof safe.insetBottom === 'number' ? safe.insetBottom : null);
      if (bottom !== null && isFinite(bottom)) root.style.setProperty('--host-safe-bottom', Math.max(0, bottom) + 'px');
    }
    if (context.theme === 'dark' || context.theme === 'light') root.style.colorScheme = context.theme;
    if (!context.styles || !context.styles.variables) return;
    var vars = context.styles.variables;
    var map = {
      '--color-background-primary': '--bg',
      '--color-background-secondary': '--panel',
      '--color-background-tertiary': '--panel-2',
      '--color-text-primary': '--ink',
      '--color-text-secondary': '--muted',
      '--color-border-primary': '--line'
    };
    Object.keys(map).forEach(function (key) {
      if (typeof vars[key] === 'string' && vars[key]) root.style.setProperty(map[key], vars[key]);
    });
  }
  function ensureInit() {
    if (initialized) return Promise.resolve();
    if (initPromise) return initPromise;
    initPromise = request('ui/initialize', {
      appInfo: { name: 'tailor-dashboard', version: ${jsonForScript(version)} },
      appCapabilities: { tools: { listChanged: false }, availableDisplayModes: ['fullscreen'] },
      protocolVersion: '${antigravity ? '2026-01-26' : '2025-06-18'}'
    }).then(function (result) {
      initialized = true;
      applyHostContext(result && result.hostContext);
      post({ jsonrpc: '2.0', method: 'ui/notifications/initialized' });
    }).catch(function (error) {
      initPromise = null;
      throw error;
    });
    return initPromise;
  }
  window.addEventListener('message', function (event) {
    if (event.source !== parentHost) return;
    var data = event.data;
    if (!data || typeof data !== 'object' || data.jsonrpc !== '2.0') return;
    if (data.id !== undefined && data.id !== null && pending[data.id]) {
      var entry = pending[data.id];
      delete pending[data.id];
      if (data.error) entry.reject(new Error(data.error.message || 'MCP Apps request failed'));
      else entry.resolve(data.result);
      return;
    }
    if (data.method === 'ui/notifications/tool-result') {
      var result = data.params || {};
      if (result.structuredContent) embeddedState = result.structuredContent;
    } else if (data.method === 'ui/notifications/host-context-changed') {
      applyHostContext(data.params || {});
    }
  });
  window.__tailorSetRule = function (change) {
    return ensureInit().then(function () {
      return request('tools/call', {
        name: '${toolNames(antigravity).set}',
        arguments: {
          id: change.id, enabled: change.enabled, updated: change.updated,
          capability: switchCapability
        }
      });
    }).then(function (result) {
      if (!result || result.isError || !result.structuredContent) throw new Error('Refresh to verify rule status.');
      embeddedState = result.structuredContent;
      return embeddedState;
    });
  };
  window.__tailorSetProfile = function (change) {
    var failure = ${jsonForScript(profileFailure)};
    var conflict = ${jsonForScript(PROFILE_CONFLICT)};
    if (!switchCapability || !change || change.explicitConfirmation !== true) {
      return Promise.reject(new Error(failure));
    }
    // Keep unknown fields intact so the server can reject the entire request.
    var args = Object.assign(Object.create(null), change, { capability: switchCapability });
    return ensureInit().then(function () {
      return request('tools/call', {
        name: '${toolNames(antigravity).setProfile}',
        arguments: args
      });
    }).then(function (result) {
      if (!result || result.isError || !result.structuredContent) {
        var msg = result && result.content && result.content[0] && result.content[0].text;
        throw new Error(msg === 'Tailor error: ' + conflict ? conflict : failure);
      }
      embeddedState = result.structuredContent;
      return embeddedState;
    }, function () {
      // Host diagnostics may include arguments. Never reflect them into the page.
      throw new Error(failure);
    });
  };
  window.__tailorResolveCandidate = function (change) {
    if (!switchCapability || !change || change.explicitConfirmation !== true) {
      return Promise.reject(new Error('Refresh to verify candidate status.'));
    }
    var args = Object.assign(Object.create(null), change, { capability: switchCapability });
    return ensureInit().then(function () {
      return request('tools/call', {
        name: '${toolNames(antigravity).resolveCandidate}',
        arguments: args
      });
    }).then(function (result) {
      if (!result || result.isError || !result.structuredContent) {
        var msg = result && result.content && result.content[0] && result.content[0].text;
        throw new Error(msg || 'Refresh to verify candidate status.');
      }
      embeddedState = result.structuredContent;
      return embeddedState;
    });
  };
  window.__tailorSyncHosts = function () {
    if (!switchCapability) {
      return Promise.reject(new Error('Refresh before syncing hosts.'));
    }
    return ensureInit().then(function () {
      return request('tools/call', {
        name: '${toolNames(antigravity).syncHosts}',
        arguments: { explicitConfirmation: true, capability: switchCapability }
      });
    }).then(function (result) {
      if (!result || result.isError || !result.structuredContent) {
        var msg = result && result.content && result.content[0] && result.content[0].text;
        throw new Error(msg || 'Sync failed.');
      }
      embeddedState = result.structuredContent;
      return {
        state: embeddedState,
        result: (result._meta && result._meta.syncResult) || {
          ok: !(embeddedState && embeddedState.sync && embeddedState.sync.needsSync),
          targets: []
        }
      };
    });
  };
  window.__tailorLoadState = function () {
    return ensureInit().then(function () {
      return request('tools/call', { name: '${toolNames(antigravity).refresh}', arguments: {} });
    }).then(function (result) {
      if (!result || result.isError || !result.structuredContent) throw new Error('${toolNames(antigravity).refresh} failed');
      if (result._meta && result._meta.switchCapability) switchCapability = result._meta.switchCapability;
      embeddedState = result.structuredContent;
      return wrapState(embeddedState);
    }).catch(function () {
      return wrapState(embeddedState, true);
    });
  };
})();
</script>`;
}

/**
 * Build the single-file MCP Apps dashboard. Reuses the read-only Web panel and
 * injects a bridge that talks to the MCP Apps host over postMessage; it never
 * uses network fetches, so the embedded state is the fallback if the host does
 * not proxy tools/call.
 */
export function buildMcpUiPage(state: UiState, version = VERSION, antigravity = false, capability = ''): string {
  const marker = '<script>';
  const index = UI_PAGE.indexOf(marker);
  if (index < 0) throw new Error('UI page script marker not found.');
  const stateJson = jsonForScript(state);
  return `${UI_PAGE.slice(0, index)}${bridgeScript(stateJson, version, antigravity, capability)}${UI_PAGE.slice(index)}`;
}

export function createMcpHandler(options: McpServerOptions): McpHandler {
  const version = options.version ?? VERSION;
  const antigravity = options.host === 'antigravity';
  const names = toolNames(antigravity);
  // agy CLI ignores app-only visibility. Gate both discovery and direct reads.
  let dashboard = !antigravity;
  // Codex can discover, read and refresh the same dashboard in separate processes.
  const resourceUri = antigravity ? MCP_UI_RESOURCE_URI + '/' + randomBytes(12).toString('hex') : MCP_UI_RESOURCE_URI;
  let capability: string | undefined;
  const toolDefinitions = () => dashboard ? dashboardTools(antigravity, resourceUri) : [];
  const readState = (): UiState =>
    buildUiState({ home: options.home, env: options.env, cwd: options.cwd });

  function handleMessage(message: unknown): JsonRpcResponse | null {
    if (!isRecord(message)) {
      return errorResponse(null, -32600, 'Invalid Request');
    }
    const hasId = Object.prototype.hasOwnProperty.call(message, 'id');
    const id = hasId ? (message.id as JsonRpcId) : null;
    const method = message.method;
    if (message.jsonrpc !== '2.0' || typeof method !== 'string') {
      return hasId ? errorResponse(id, -32600, 'Invalid Request') : null;
    }
    if (!hasId) {
      // Notifications (initialized, cancelled, ...) are accepted without a reply.
      return null;
    }
    const params = isRecord(message.params) ? message.params : {};
    switch (method) {
      case 'initialize': {
        capability = undefined;
        dashboard = !antigravity || supportsFullPage(params.capabilities);
        const requested = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
        const supported = ['2025-06-18', '2025-03-26', '2024-11-05'];
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: supported.includes(requested) ? requested : MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
            serverInfo: { name: MCP_SERVER_NAME, version },
            instructions: antigravity
              ? (dashboard ? 'Open the Tailor dashboard from Plugins.' : fallback)
              : 'Open and refresh are read-only. The dashboard supports explicit rule switches, candidate confirmation/rejection, isolated profile edits, and one-click global host sync.',
          },
        };
      }
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: toolDefinitions() } };
      case 'tools/call': {
        if (!dashboard) return errorResponse(id, -32602, fallback);
        const name = params.name;
        if (typeof name !== 'string' || name === '') {
          return errorResponse(id, -32602, 'tools/call requires a tool name.');
        }
        if (
          name !== names.open &&
          name !== names.refresh &&
          name !== names.set &&
          name !== names.setProfile &&
          name !== names.resolveCandidate &&
          name !== names.syncHosts
        ) {
          return errorResponse(id, -32602, `Unknown tool "${name}".`);
        }
        if (params.arguments !== undefined && !isRecord(params.arguments)) {
          return errorResponse(id, -32602, `tools/call arguments for "${name}" must be an object.`);
        }
        // Keep rule text and source quotes out of the host's saved launch result.
        // The page reads its snapshot from resources/read and refreshes via the bridge.
        if (antigravity && name === names.open) {
          return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Tailor dashboard.' }] } };
        }
        try {
          let syncResult: PanelSyncResult | undefined;
          if (name === names.set) {
            const args = params.arguments;
            if (!capability || !isRecord(args) || args.capability !== capability || Object.keys(args).length !== 4) {
              return errorResponse(id, -32602, 'Invalid switch request. Reopen the dashboard.');
            }
            setPanelRule(options.home, { id: args.id, enabled: args.enabled, updated: args.updated });
          } else if (name === names.setProfile) {
            const args = params.arguments;
            if (!capability || !isRecord(args) || args.capability !== capability) {
              return errorResponse(id, -32602, 'Invalid profile request. Reopen the dashboard.');
            }
            if (Buffer.byteLength(JSON.stringify(args)) > DYNAMIC_PROFILE_MAX_INPUT_BYTES) {
              return errorResponse(id, -32602, 'Profile request too large.');
            }
            const { capability: _, ...payload } = args;
            setPanelProfile(options.env, options.cwd, payload, Date.now(), options.home);
          } else if (name === names.resolveCandidate) {
            const args = params.arguments;
            if (!capability || !isRecord(args) || args.capability !== capability) {
              return errorResponse(id, -32602, 'Invalid candidate request. Reopen the dashboard.');
            }
            if (Buffer.byteLength(JSON.stringify(args)) > 4096) {
              return errorResponse(id, -32602, 'Candidate request too large.');
            }
            const { capability: _, ...payload } = args;
            setPanelCandidate(options.home, payload);
          } else if (name === names.syncHosts) {
            const args = params.arguments;
            if (!capability || !isRecord(args) || args.capability !== capability || Object.keys(args).length !== 2) {
              return errorResponse(id, -32602, 'Invalid sync request. Reopen the dashboard.');
            }
            syncResult = runPanelSync(options.home, options.env, options.cwd, {
              explicitConfirmation: args.explicitConfirmation,
            });
          }
          const state = readState();
          const refreshSession = !antigravity && name === names.refresh;
          if (refreshSession) capability ??= randomBytes(32).toString('hex');
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: summarizeState(state) }],
              structuredContent: state,
              isError: false,
              _meta: {
                ui: { resourceUri },
                ...(refreshSession && { switchCapability: capability }),
                ...(syncResult !== undefined && { syncResult }),
              },
            },
          };
        } catch (error) {
          const text = name === names.setProfile
            ? (error instanceof Error && error.message === PROFILE_CONFLICT ? PROFILE_CONFLICT : profileFailure)
            : error instanceof Error ? error.message : String(error);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: `Tailor error: ${text}` }],
              isError: true,
            },
          };
        }
      }
      case 'resources/list':
        if (!dashboard) return { jsonrpc: '2.0', id, result: { resources: [] } };
        return {
          jsonrpc: '2.0',
          id,
          result: {
            resources: [
              {
                uri: resourceUri,
                name: 'Tailor Dashboard',
                title: 'Tailor Dashboard',
                description: 'Tailor dashboard: rules, growth, health, prune suggestions, personal manual.',
                mimeType: MCP_UI_MIME_TYPE,
              },
            ],
          },
        };
      case 'resources/read': {
        if (!dashboard) return errorResponse(id, -32602, fallback);
        const uri = params.uri;
        // Existing Codex settings entries may still reference a pre-upgrade fingerprinted or session URI.
        const legacy = !antigravity && typeof uri === 'string'
          && /^ui:\/\/tailor\/dashboard\/[a-f0-9]{12}(?:\/[a-f0-9]{24})?$/.test(uri);
        if (uri !== resourceUri && uri !== MCP_UI_RESOURCE_URI && !legacy) {
          return errorResponse(id, -32602, `Resource not found: ${String(uri)}`);
        }
        try {
          const state = readState();
          capability ??= randomBytes(32).toString('hex');
          const html = buildMcpUiPage(state, version, antigravity, capability);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: MCP_UI_MIME_TYPE,
                  text: html,
                  _meta: {
                    ui: { preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen'] },
                    ...(!antigravity && { 'openai/ui': { preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen'] } }),
                  },
                },
              ],
            },
          };
        } catch (error) {
          const text = error instanceof Error ? error.message : String(error);
          return errorResponse(id, -32603, `Failed to build Tailor UI: ${text}`);
        }
      }
      case 'resources/templates/list':
        return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
      case 'prompts/list':
        return { jsonrpc: '2.0', id, result: { prompts: [] } };
      default:
        return errorResponse(id, -32601, `Method not found: ${method}`);
    }
  }

  return { handleMessage, toolDefinitions };
}

export interface McpStdioHandle {
  close: () => Promise<void>;
}

export interface McpStdioOptions extends McpLaunchOptions {
  input?: NodeJS.ReadableStream;
  output?: NodeJS.WritableStream;
}

/**
 * Serve MCP over stdio using newline-delimited JSON-RPC 2.0.
 * stdout is reserved for protocol frames; diagnostics go to stderr.
 */
export function startMcpStdio(options: McpStdioOptions): Promise<void> {
  const home = options.home;
  if (!fs.existsSync(configPath(home))) {
    return Promise.reject(new Error(`Tailor home is not initialized at ${home}. Run "tailor init" first.`));
  }
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const handler = createMcpHandler(options);
  return new Promise((resolve) => {
    // Preserve each byte until the frame is complete. readline's default UTF-8
    // replacement decoding would silently change malformed profile text.
    const rl = readline.createInterface({ input: input.setEncoding('latin1'), crlfDelay: Infinity });
    const utf8 = new TextDecoder('utf-8', { fatal: true });
    let closed = false;
    const write = (value: unknown): void => {
      const json = JSON.stringify(value);
      output.write(`${json}\n`);
    };
    rl.on('line', (line: string) => {
      let message: unknown;
      try {
        const trimmed = utf8.decode(Buffer.from(line, 'latin1')).trim();
        if (trimmed === '') return;
        message = JSON.parse(trimmed);
      } catch {
        write(errorResponse(null, -32700, 'Parse error'));
        return;
      }
      try {
        const response = handler.handleMessage(message);
        if (response) write(response);
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        write(errorResponse(null, -32603, `Internal error: ${text}`));
      }
    });
    rl.on('close', () => {
      closed = true;
      resolve();
    });
    rl.on('error', () => {
      if (!closed) {
        closed = true;
        resolve();
      }
    });
  });
}
