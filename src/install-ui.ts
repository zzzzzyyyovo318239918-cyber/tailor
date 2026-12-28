import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findHost, hasAntigravityApp, hosts, onPath, runManager, type Context, type Host, type Runner } from './ui-hosts.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const marketplace = 'tailor-local';
const pluginId = 'tailor@tailor-local';
const fallback = 'tailor ui --port 0';
export const UI_ASSETS: Record<Host, readonly string[]> = {
  dsh: ['package.json', 'cordis.patch.yml', 'host.js', 'index.js', 'client.js', '../dist/ui.js',
    '../dist/panel-rule.js', '../dist/panel-profile.js', '../dist/dynamic-profile.js', '../dist/profile-sync.js'],
  'claude-code': ['.claude-plugin/marketplace.json', 'plugins/tailor/.claude-plugin/plugin.json',
    'plugins/tailor/hooks/hooks.json', 'plugins/tailor/hooks/register.js', 'plugins/tailor/hooks/graphics.js'],
  codex: ['.agents/plugins/marketplace.json', 'plugins/tailor/.codex-plugin/plugin.json', 'plugins/tailor/.mcp.json'],
  antigravity: ['plugin.json', 'mcp_config.json', 'package.json', 'assets/tailor.svg', 'server.mjs',
    'dist/mcp.js', 'dist/store.js', 'dist/ui.js', 'dist/ui-page.js', 'dist/doctor.js', 'dist/frontmatter.js',
    'dist/index.js', 'dist/panel-rule.js', 'dist/panel-profile.js', 'dist/dynamic-profile.js', 'dist/profile-sync.js', 'dist/profile.js', 'dist/prune.js',
    'dist/report.js', 'dist/sync.js', 'dist/types.js'],
};
type Profile = 'desktop' | 'web';
type Status = 'ready' | 'missing' | 'installed' | 'existing' | 'failed';
export interface Match {
  host: Host;
  panel: string;
  cli?: string;
  source?: string;
  status: Status;
  message: string;
  fallback?: string;
}

type Manager = (...args: string[]) => string;
type Row = Record<string, unknown>;

function rows(output: string, key: string): Row[] {
  let parsed;
  try {
    parsed = JSON.parse(output);
  } catch {
    throw new Error('Invalid JSON from the plugin manager. Check the host CLI version.');
  }
  const list = Array.isArray(parsed) ? parsed : parsed?.[key];
  if (!Array.isArray(list) || list.some(row => !row || typeof row !== 'object')) {
    throw new Error('Unexpected plugin manager response. Check the host CLI version.');
  }
  return list;
}

function sameFolder(a: string, b: string): boolean {
  return path.relative(fs.realpathSync(a), fs.realpathSync(b)) === '';
}

function registerMarketplace(host: 'claude-code' | 'codex', source: string, run: Manager) {
  const codex = host === 'codex';
  function hasSource() {
    const markets = rows(run('marketplace', 'list', '--json'), 'marketplaces');
    const match = markets.find(m => m.name === marketplace);
    if (!match) return false;
    const folder = codex ? match.root : match.path;
    if (typeof folder !== 'string' || !path.isAbsolute(folder) || !fs.existsSync(folder) ||
        !sameFolder(folder, source)) {
      throw new Error('tailor-local has a different source. Review the marketplace in the host before retrying.');
    }
    return true;
  }
  function installed() {
    const output = codex ? run('list', '--marketplace', marketplace, '--json') : run('list', '--json');
    const match = rows(output, 'installed').find(row => (codex ? row.pluginId : row.id) === pluginId);
    if (!match) return undefined;
    if (match.enabled !== true || match.installed === false) {
      throw new Error('Tailor is disabled or unavailable. Review it in the plugin manager.');
    }
    return match;
  }

  if (!hasSource()) {
    run('marketplace', 'add', source);
    if (!hasSource()) throw new Error('Local marketplace registration could not be verified.');
  }
  const existing = installed();
  if (existing) return { status: 'existing', projectEnabled: existing.projectEnabled } as const;
  if (codex) run('add', pluginId, '--json');
  else run('install', pluginId, '--scope', 'user');
  const added = installed();
  if (!added) throw new Error('The plugin manager did not confirm an enabled Tailor plugin.');
  return { status: 'installed', projectEnabled: added.projectEnabled } as const;
}

function registerAntigravity(source: string, assets: readonly string[], run: Manager, env: NodeJS.ProcessEnv) {
  function registered() {
    const list = rows(run('list', '--json'), 'plugins');
    if (list.some(row => typeof row.name !== 'string' || !row.name)) {
      throw new Error('Unexpected agy plugin list. Check the Antigravity CLI version.');
    }
    const matches = list.filter(row => String(row.name).toLowerCase() === 'tailor');
    if (!matches.length) return false;
    const [plugin] = matches;
    const dir = plugin.path;
    if (matches.length !== 1 || plugin.name !== 'tailor') {
      throw new Error('Ambiguous Tailor registration. Review it in Antigravity Plugins.');
    }
    if (plugin.enabled === false) throw new Error('Tailor is disabled. Review it in Antigravity Plugins.');
    const version = JSON.parse(fs.readFileSync(path.join(source, 'plugin.json'), 'utf8')).version;
    if (typeof plugin.version === 'string' && plugin.version !== version) {
      throw new Error('Antigravity reports Tailor ' + plugin.version + ', package is ' + version +
        '. Automatic upgrades are disabled. Review the installed copy in Antigravity Plugins.');
    }
    // agy copies the directory and reports "antigravity" as the source even
    // for local installs. Check the registered files, not just the name.
    if (plugin.enabled !== true ||
        !Array.isArray(plugin.mcpServers) || !plugin.mcpServers.includes('dashboard') ||
        typeof dir !== 'string' || !path.isAbsolute(dir) ||
        !assets.every(file => fs.existsSync(path.join(dir, file)) &&
          fs.readFileSync(path.join(dir, file)).equals(fs.readFileSync(path.join(source, file))))) {
      throw new Error('Existing Tailor plugin is incomplete or different. Review it in Antigravity Plugins.');
    }
    return true;
  }
  if (registered()) return 'existing';
  run('validate', '--strict', source);
  // agy list omits folders without a manifest. Even a broken link belongs
  // to the user. Only proceed when the default global target is absent.
  const home = process.platform === 'win32' ? env.USERPROFILE : env.HOME;
  if (!home || !path.isAbsolute(home)) throw new Error('Cannot verify the Antigravity user directory.');
  const target = path.join(home, '.gemini', 'config', 'plugins', 'tailor');
  if (fs.lstatSync(target, { throwIfNoEntry: false })) {
    throw new Error('Unregistered Tailor directory already exists. Review it in Antigravity Plugins before installing.');
  }
  run('install', source);
  if (!registered()) throw new Error('Antigravity did not confirm the Tailor plugin.');
  return 'installed';
}

function registerDsh(source: string, profile: Profile, run: Manager, ctx: Context) {
  // "dsh plugin list" can initialize a profile. Inspect only the bundle entry
  // and resolved package link. The official manager owns all profile writes.
  const user = process.platform === 'win32' ? ctx.env.USERPROFILE : ctx.env.HOME;
  const home = ctx.env.DSH_HOME || path.join(user || os.homedir(), '.dsh');
  const dir = path.resolve(ctx.cwd, home, 'profiles', profile);
  const manifest = path.join(dir, 'package.json');
  const name = 'dsh-tailor-panel';
  function registered() {
    if (!fs.existsSync(manifest)) return false;
    const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    const bundles = pkg.dsh?.profile?.bundles;
    const link = path.join(dir, 'node_modules', name);
    if (!Array.isArray(bundles)) throw new Error('Unrecognized DSH profile. Check the DSH plugin manager.');
    if (!bundles.includes(name) && !pkg.dependencies?.[name] && !fs.existsSync(link)) return false;
    if (!bundles.includes(name) || !fs.existsSync(link) || !sameFolder(link, source)) {
      throw new Error('Existing DSH bundle is incomplete or from a different source. Check the DSH plugin manager.');
    }
    return true;
  }
  if (registered()) return 'existing';
  run('--profile', profile, 'add', source);
  if (!registered()) throw new Error('DSH did not confirm the bundle and local link. Check the selected profile.');
  return 'installed';
}

export function parseHosts(value: string): Host[] {
  const ids = value.split(',').map(s => s === 'claude' ? 'claude-code' : s);
  if (ids.some(id => !Object.hasOwn(hosts, id)) || new Set(ids).size !== ids.length) {
    throw new Error('Expected unique hosts: dsh,claude-code,codex,antigravity.');
  }
  return ids as Host[];
}

export function matchUi(ctx: Context, apply?: Host[], profile: Profile = 'desktop', runner: Runner = runManager): Match[] {
  const ids = apply ?? Object.keys(hosts) as Host[];
  return ids.map((host): Match => {
    const { panel, folder, bin } = hosts[host];
    const match: Match = { host, panel, status: 'ready', message: '' };
    try {
      match.cli = findHost(host, ctx.env);
      match.source = path.join(root, folder);
      if (!match.cli) {
        const hint = host === 'antigravity'
          ? (hasAntigravityApp(ctx.env) ? 'Desktop app detected. ' : '') +
            'Installer agy not found. Install the Antigravity CLI or set TAILOR_AGY_BIN to its absolute path. Local plugin: ' + match.source
          : 'CLI not found. Add ' + bin + ' to PATH or set TAILOR_' + bin.toUpperCase() + '_BIN.';
        return { ...match, status: 'missing', fallback, message: hint };
      }
      for (const asset of UI_ASSETS[host]) {
        if (!fs.existsSync(path.join(match.source, asset))) throw new Error('Incomplete Tailor package. Missing ' + asset);
      }
      const cli = match.cli;
      const run: Manager = (...args) => runner(cli, ['plugin', ...args], ctx);
      if (host === 'antigravity') {
        if (!apply) return { ...match, message: 'Validate and install the local plugin with agy. Requires Antigravity App 2.34+ to view.' };
        match.status = registerAntigravity(match.source, UI_ASSETS.antigravity, run, ctx.env);
        match.message = 'Open Plugins > Tailor in Antigravity App 2.34+. Restart the app if needed.';
        return match;
      }
      if (host === 'codex' && process.platform !== 'win32') {
        throw new Error('The bundled Codex MCP launcher requires Windows.');
      }
      const tailor = host === 'dsh' ? undefined : onPath('tailor', ctx.env);
      if (host !== 'dsh' && !tailor) {
        throw new Error('Put the installed Tailor CLI on PATH before registering this panel.');
      }
      if (host === 'codex' && !tailor?.toLowerCase().endsWith('.cmd')) {
        throw new Error('The Codex MCP launcher needs the npm tailor.cmd shim on PATH.');
      }
      const hint = host === 'dsh' ? 'DSH profile ' + profile + '. ' +
        (profile === 'desktop' ? 'Open Desktop once, then fully quit it before installation.' : 'Restart DSH Web after installation.')
        : 'Register the local marketplace and user plugin.';
      if (!apply) return { ...match, message: hint };
      if (host === 'dsh') {
        match.status = registerDsh(match.source, profile, run, ctx);
        match.message = 'Reopen DSH (' + profile + ').';
      } else {
        const registration = registerMarketplace(host, match.source, run);
        match.status = registration.status;
        match.message = host === 'claude-code' ? 'Start a new Claude Code session.'
          : 'Restart Codex if the settings entry is missing.';
        if (registration.projectEnabled === false) {
          match.message = 'Registered, but not enabled for this project. Check project permissions in the host.';
          match.fallback = fallback;
        }
      }
      return match;
    } catch (error) {
      let reason = error instanceof Error ? error.message : String(error);
      if (host === 'antigravity' && process.platform === 'win32' && /(?:mkdir |\.install-).*access is denied/i.test(reason)) {
        reason += ' agy could not create a directory. Check the CLI path with install-ui --dry-run --json. ' +
          'Use the official %LOCALAPPDATA%\\agy\\bin\\agy.exe and check TAILOR_AGY_BIN before retrying.';
      }
      return { ...match, status: 'failed', fallback, message: reason +
        (host === 'dsh' && profile === 'desktop' ? ' Open DSH Desktop once, then fully quit and retry.' : '') };
    }
  });
}

export function formatMatches(matches: Match[]): string {
  return matches.map(m => '[' + m.status + '] ' + m.host + ' · ' + m.panel + '\n  ' + m.message +
    (m.status === 'ready' ? '\n  ' + m.cli + ' ← ' + m.source : '') +
    (m.fallback ? '\n  Web fallback: ' + m.fallback : '')).join('\n') + '\n';
}
