import fs from 'node:fs';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import { VERSION } from './index.js';
import { configPath } from './store.js';
import { buildUiState, type UiState } from './ui.js';
import { UI_PAGE } from './ui-page.js';

export const MCP_SERVER_NAME = 'tailor';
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

function toolDefinitions(): Record<string, unknown>[] {
  const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  return [
    {
      name: 'tailor.open',
      title: 'Open Tailor',
      description:
        'Open the read-only Tailor dashboard. Shows confirmed personal rules, growth metrics, prune suggestions, health checks, and the personal AI manual for this machine.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: readOnly,
      _meta: {
        ui: { resourceUri: MCP_UI_RESOURCE_URI, visibility: ['app'] },
        // The global entrypoint renders inside Codex's main surface with its chat
        // composer overlaid at the bottom; the settings entrypoint opens the same
        // read-only dashboard in the settings surface without a composer.
        'openai/ui': {
          entrypoints: [{ type: 'settings', searchTerms: ['tailor', 'rules', 'dashboard'] }],
        },
      },
    },
    {
      name: 'tailor.refresh',
      title: 'Refresh Tailor dashboard',
      description: 'Return the current read-only Tailor dashboard state. Used by the Tailor dashboard refresh button.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: readOnly,
      _meta: { ui: { visibility: ['app'] } },
    },
  ];
}

function bridgeScript(stateJson: string, version: string): string {
  return `<script>
(function () {
  'use strict';
  var parentHost = window.parent;
  var pending = {};
  var nextId = 1;
  var initialized = false;
  var initPromise = null;
  var embeddedState = ${stateJson};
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
      '--color-border-primary': '--line',
      '--color-text-link': '--accent'
    };
    Object.keys(map).forEach(function (key) {
      if (typeof vars[key] === 'string' && vars[key]) root.style.setProperty(map[key], vars[key]);
    });
  }
  function ensureInit() {
    if (initialized) return Promise.resolve();
    if (initPromise) return initPromise;
    initPromise = request('ui/initialize', {
      appInfo: { name: 'tailor-dashboard', version: '${version}' },
      appCapabilities: { tools: { listChanged: false }, availableDisplayModes: ['fullscreen'] },
      protocolVersion: '2025-06-18'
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
  window.__tailorLoadState = function () {
    return ensureInit().then(function () {
      return request('tools/call', { name: 'tailor.refresh', arguments: {} });
    }).then(function (result) {
      if (!result || result.isError || !result.structuredContent) throw new Error('tailor.refresh failed');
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
export function buildMcpUiPage(state: UiState, version = VERSION): string {
  const marker = '<script>';
  const index = UI_PAGE.indexOf(marker);
  if (index < 0) throw new Error('UI page script marker not found.');
  const stateJson = jsonForScript(state);
  return `${UI_PAGE.slice(0, index)}${bridgeScript(stateJson, version)}${UI_PAGE.slice(index)}`;
}

export function createMcpHandler(options: McpServerOptions): McpHandler {
  const version = options.version ?? VERSION;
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
            instructions:
              'Tailor is a read-only personal-rule dashboard. tailor.open returns the dashboard state for the MCP Apps UI; tailor.refresh returns fresh read-only state. Nothing here writes to the Tailor store.',
          },
        };
      }
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: toolDefinitions() } };
      case 'tools/call': {
        const name = params.name;
        if (typeof name !== 'string' || name === '') {
          return errorResponse(id, -32602, 'tools/call requires a tool name.');
        }
        if (name !== 'tailor.open' && name !== 'tailor.refresh') {
          return errorResponse(id, -32602, `Unknown tool "${name}".`);
        }
        if (params.arguments !== undefined && !isRecord(params.arguments)) {
          return errorResponse(id, -32602, `tools/call arguments for "${name}" must be an object.`);
        }
        try {
          const state = readState();
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: summarizeState(state) }],
              structuredContent: state,
              isError: false,
              _meta: { ui: { resourceUri: MCP_UI_RESOURCE_URI } },
            },
          };
        } catch (error) {
          const text = error instanceof Error ? error.message : String(error);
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
        return {
          jsonrpc: '2.0',
          id,
          result: {
            resources: [
              {
                uri: MCP_UI_RESOURCE_URI,
                name: 'Tailor Dashboard',
                title: 'Tailor — 只读仪表盘',
                description: 'Read-only Tailor dashboard: rules, growth, health, prune suggestions, personal manual.',
                mimeType: MCP_UI_MIME_TYPE,
              },
            ],
          },
        };
      case 'resources/read': {
        const uri = params.uri;
        if (uri !== MCP_UI_RESOURCE_URI) {
          return errorResponse(id, -32602, `Resource not found: ${String(uri)}`);
        }
        try {
          const state = readState();
          const html = buildMcpUiPage(state, version);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri: MCP_UI_RESOURCE_URI,
                  mimeType: MCP_UI_MIME_TYPE,
                  text: html,
                  _meta: {
                    ui: { preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen'] },
                    'openai/ui': { preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen'] },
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
    const rl = readline.createInterface({ input, crlfDelay: Infinity });
    let closed = false;
    const write = (value: unknown): void => {
      const json = JSON.stringify(value);
      output.write(`${json}\n`);
    };
    rl.on('line', (line: string) => {
      const trimmed = line.trim();
      if (trimmed === '') return;
      let message: unknown;
      try {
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
