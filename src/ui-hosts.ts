import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const hosts = {
  dsh: { bin: 'dsh', panel: 'DSH sidebar > Tailor', folder: 'dsh-plugin' },
  'claude-code': { bin: 'claude', panel: 'Claude Code > /tailor (graphics or terminal text)', folder: 'claude-plugin' },
  codex: { bin: 'codex', panel: 'Codex > Plugins > Tailor > Open settings', folder: 'codex-plugin' },
  antigravity: { bin: 'agy', panel: 'Antigravity App 2.34+ > Plugins > Tailor', folder: 'antigravity-plugin' },
} as const;

export type Host = keyof typeof hosts;
export type Context = { env: NodeJS.ProcessEnv; cwd: string };
export type Runner = (file: string, args: string[], ctx: Context) => string;

function executable(file: string): boolean {
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

export function onPath(name: string, env: NodeJS.ProcessEnv): string | undefined {
  const names = process.platform === 'win32' ? [name + '.exe', name + '.cmd'] : [name];
  for (const segment of (env.PATH ?? env.Path ?? '').split(path.delimiter)) {
    const dir = segment.replace(/^"|"$/g, '');
    if (!path.isAbsolute(dir)) continue;
    for (const bin of names) {
      const file = path.join(dir, bin);
      if (executable(file)) return file;
    }
  }
}

function subdirs(dir: string): string[] {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && !entry.isSymbolicLink())
      .map(entry => entry.name).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  } catch {
    return [];
  }
}

// A Store-installed desktop app often exposes the CLI only to its own children.
function storeCodex(env: NodeJS.ProcessEnv): string | undefined {
  if (!env.SystemRoot || !env.LOCALAPPDATA ||
      !subdirs(path.join(env.LOCALAPPDATA, 'Microsoft/WindowsApps')).some(name => name.startsWith('OpenAI.Codex_'))) return;
  const powershell = path.join(env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
  const query = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command',
    '[Console]::OutputEncoding=[Text.Encoding]::UTF8; (Get-AppxPackage -Name OpenAI.Codex).InstallLocation'],
    { env, encoding: 'utf8', windowsHide: true, timeout: 5000 });
  const dir = query.stdout?.trim();
  if (query.status !== 0 || !dir || !path.isAbsolute(dir)) return;
  const file = path.join(dir, 'app/resources/codex.exe');
  if (executable(file)) return file;
}

// The desktop executable is a discovery hint only. Never pass it plugin commands.
export function hasAntigravityApp(env: NodeJS.ProcessEnv): boolean {
  if (process.platform === 'win32' && env.LOCALAPPDATA && path.isAbsolute(env.LOCALAPPDATA)) {
    return executable(path.join(env.LOCALAPPDATA, 'Programs/Antigravity/Antigravity.exe'));
  }
  return process.platform === 'darwin' && executable('/Applications/Antigravity.app/Contents/MacOS/Antigravity');
}

// Only inspect known installation locations, never session logs or host profiles.
export function findHost(host: Host, env: NodeJS.ProcessEnv): string | undefined {
  const name = hosts[host].bin;
  const override = env['TAILOR_' + name.toUpperCase() + '_BIN'];
  if (override !== undefined) {
    if (!path.isAbsolute(override) || !executable(override)) throw new Error('Invalid absolute CLI path for ' + name + '.');
    return override;
  }
  const local = env.LOCALAPPDATA;
  // A portable agy on PATH can list plugins yet fail to create .install-*
  // in the user profile. Prefer the Windows installer location unless pinned.
  if (host === 'antigravity' && process.platform === 'win32' && local && path.isAbsolute(local)) {
    const file = path.join(local, 'agy/bin/agy.exe');
    if (executable(file)) return file;
  }
  const found = onPath(name, env);
  if (found) return found;
  if (host === 'antigravity') {
    if (process.platform !== 'win32' && env.HOME && path.isAbsolute(env.HOME)) {
      const file = path.join(env.HOME, '.local/bin/agy');
      if (executable(file)) return file;
    }
    return;
  }
  if (process.platform === 'win32' && local && path.isAbsolute(local)) {
    const programs = path.join(local, 'Programs');
    if (host === 'claude-code') {
      const candidates = [path.join(programs, 'Claude Code', 'claude.exe')];
      if (env.USERPROFILE) candidates.push(path.join(env.USERPROFILE, '.local', 'bin', 'claude.exe'));
      for (const product of ['Claude', 'Claude-3p']) {
        const root = path.join(local, product, 'claude-code');
        for (const version of subdirs(root).filter(v => /^\d+\.\d+\.\d+$/.test(v))) {
          for (const build of subdirs(path.join(root, version))) {
            candidates.push(path.join(root, version, build, 'claude.exe'));
          }
        }
      }
      return candidates.find(executable);
    }
    const relative = {
      dsh: 'DeepSeek Harness/resources/runtime/cli/bin/dsh.cmd',
      codex: 'Codex/app/resources/codex.exe',
    };
    const file = path.join(programs, relative[host]);
    if (executable(file)) return file;
    if (host === 'codex') return storeCodex(env);
  }
  if (process.platform === 'darwin') {
    const files = {
      dsh: '/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh',
      codex: '/Applications/Codex.app/Contents/Resources/codex',
      'claude-code': '/Applications/Claude.app/Contents/Resources/claude',
    };
    if (executable(files[host])) return files[host];
  }
}

export const runManager: Runner = (file, args, ctx) => {
  const batch = process.platform === 'win32' && /\.cmd$/i.test(file);
  if (batch) {
    // cmd re-expands percent variables even inside quotes. Never accept control
    // characters, expansion or embedded quotes in the executable or arguments.
    const words = [file, ...args];
    if (words.some(word => /["%!\r\n\0]/.test(word))) throw new Error('Unsafe Windows launcher path. Use a plain directory or an .exe.');
    file = path.join(ctx.env.SystemRoot ?? 'C:\\Windows', 'System32', 'cmd.exe');
    args = ['/d', '/v:off', '/s', '/c', '"' + words.map(word => '"' + word + '"').join(' ') + '"'];
  }
  const child = spawnSync(file, args, {
    cwd: ctx.cwd, env: ctx.env, shell: false, windowsHide: true, windowsVerbatimArguments: batch,
    encoding: 'utf8', timeout: 60_000, maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (child.error || child.status !== 0) {
    const detail = child.error?.message ?? (child.stderr || child.stdout || '').trim().split(/\r?\n/).at(-1);
    // Keep the underlying filesystem error even after a long manager preamble.
    const reason = detail || 'exit ' + child.status;
    throw new Error('Plugin manager failed: ' + (reason.length > 400 ? reason.slice(0, 157) + '...' + reason.slice(-240) : reason));
  }
  return child.stdout;
};
