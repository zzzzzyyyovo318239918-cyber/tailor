import fs from 'node:fs';
import path from 'node:path';
import { analyze, fingerprint } from './learning-analysis.js';
import { fields, localId, record, requireValid, snapshot, type Evidence } from './learning-evidence.js';

class Busy extends Error {}

function safe<T>(action: () => T): T {
  try {
    return action();
  } catch (error) {
    throw new Error(error instanceof Busy ? 'Learning store busy or interrupted.' :
      'Learning data invalid, out of scope or unavailable.');
  }
}

function directory(dir: string) {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (stat) requireValid(stat.isDirectory());
  return !!stat;
}

function read(file: string): unknown {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return undefined;
  requireValid(stat.isFile() && stat.nlink === 1 && stat.size <= 1024 * 1024);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// The exclusive directory covers the entire read/modify/rename. Never steal a lock
// or overwrite an interrupted write. Leave ambiguous state for explicit recovery.
function locked<T>(root: string, action: () => T) {
  const lock = path.join(root, '.lock');
  try {
    fs.mkdirSync(lock, { mode: 0o700 });
  } catch {
    throw new Busy();
  }
  try {
    return action();
  } finally {
    fs.rmdirSync(lock);
  }
}

function replace(file: string, value: unknown) {
  const pending = file + '.pending';
  const content = JSON.stringify(value);
  requireValid(Buffer.byteLength(content) <= 1024 * 1024);
  const fd = fs.openSync(pending, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, content);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(pending, file);
}

function settings(file: string) {
  if (fs.lstatSync(file + '.pending', { throwIfNoEntry: false })) throw new Busy();
  const data = read(file);
  if (data === undefined) return new Map<string, boolean>();
  const { version, projects } = fields(data, ['version', 'projects']);
  requireValid(version === 1 && Array.isArray(projects));
  const result = new Map<string, boolean>();
  for (const project of projects) {
    const { id, enabled } = fields(project, ['id', 'enabled']);
    const key = localId(id);
    requireValid(typeof enabled === 'boolean' && !result.has(key));
    result.set(key, enabled);
  }
  return result;
}

function checkPending(file: string) {
  if (fs.lstatSync(file + '.pending', { throwIfNoEntry: false })) throw new Busy();
}

// Persist only sorted keys, never a second copy of facts or preview prose.
function index(file: string, projectId: string) {
  const dir = path.dirname(file);
  const present = directory(dir);
  if (present) checkPending(file);
  const data = present ? read(file) : undefined;
  let before: string[] = [];
  if (data !== undefined) {
    const { version, ids, checksum } = fields(data, ['version', 'ids', 'checksum']);
    requireValid(version === 1 && Array.isArray(ids) &&
      ids.every((id, i) => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id) && (!i || ids[i-1] < id)) &&
      checksum === fingerprint([projectId, path.basename(dir), ids]));
    before = ids;
  }
  return {
    ids: new Set(before),
    save(keys: Iterable<string>) {
      const ids = [...keys].sort();
      if (JSON.stringify(before) === JSON.stringify(ids)) return;
      if (!ids.length) return fs.unlinkSync(file);
      if (!present) fs.mkdirSync(dir, { mode: 0o700 });
      replace(file, { version: 1, ids, checksum: fingerprint([projectId, path.basename(dir), ids]) });
    },
  };
}

// No implicit home, project discovery or host access.
export function learningStore(home: string, currentProject: string) {
  return safe(() => {
    const projectId = localId(currentProject);
    requireValid(path.isAbsolute(home));
    const root = path.join(home, 'learning');
    const config = path.join(root, 'settings.json');
    const dir = path.join(root, 'evidence');
    const file = path.join(dir, projectId + '.json');
    const proposals = path.join(root, 'proposals', projectId + '.json');
    const decisions = path.join(root, 'decisions', projectId + '.json');

    function exists() {
      return directory(home) && directory(root);
    }

    function access<T>(missing: T, write: boolean,
      action: (rows: Evidence[], now: number, rejected: Set<string>) => T): T {
      return safe(() => {
        if (!exists()) return missing;
        const allowed = () => {
          const state = settings(config).get(projectId);
          return write ? state === true : state !== undefined;
        };
        if (!allowed()) return missing;
        return locked(root, () => {
          if (!allowed()) return missing;
          const present = directory(dir);
          if (present) checkPending(file);
          const denied = index(decisions, projectId);
          const pending = index(proposals, projectId);
          const data = present ? read(file) : undefined;
          const all = data === undefined ? [] : snapshot(data, projectId);
          const now = Date.now();
          const rows = all.filter(r => r.expiresAt > now);
          const before = JSON.stringify(all);
          const result = action(rows, now, denied.ids);
          if (before !== JSON.stringify(rows)) {
            if (!present) fs.mkdirSync(dir, { mode: 0o700 });
            replace(file, { version: 1, projectId, rows });
          }
          denied.save(denied.ids);
          // Evidence and decisions are authoritative even after an interrupted
          // cache refresh. Never serve an old promotion from disk.
          pending.save(analyze(rows, denied.ids).filter(g => g.status === 'pending').map(g => g.id));
          return result;
        });
      });
    }

    function configure(enabled?: boolean) {
      return safe(() => {
        if (!exists()) {
          if (!enabled) return false;
          fs.mkdirSync(root, { recursive: true, mode: 0o700 });
          requireValid(exists());
        }
        if (enabled === undefined) {
          access(undefined, false, () => undefined);
          return settings(config).get(projectId) === true;
        }
        return locked(root, () => {
          const states = settings(config);
          if ((states.get(projectId) ?? false) !== enabled) {
            states.set(projectId, enabled);
            const projects = Array.from(states, ([id, enabled]) => ({ id, enabled }));
            replace(config, { version: 1, projects });
          }
          return enabled;
        });
      });
    }

    function clear() {
      return safe(() => {
        if (!exists()) return false;
        const cleared = locked(root, () => {
          const states = settings(config);
          if (!states.delete(projectId)) return false;
          const data = directory(dir) ? read(file) : undefined;
          if (data !== undefined) snapshot(data, projectId);
          checkPending(file);
          index(proposals, projectId);
          index(decisions, projectId);
          // Remove only validated project files. Keep suppression until the
          // corresponding facts are gone. Never recursively delete the home.
          for (const item of [file, proposals, decisions]) {
            if (fs.existsSync(item)) fs.unlinkSync(item);
            const parent = path.dirname(item);
            if (directory(parent) && !fs.readdirSync(parent).length) fs.rmdirSync(parent);
          }
          if (!states.size) fs.unlinkSync(config);
          else replace(config, { version: 1, projects: Array.from(states, ([id, enabled]) => ({ id, enabled })) });
          return true;
        });
        if (cleared && !fs.readdirSync(root).length) fs.rmdirSync(root);
        return cleared;
      });
    }

    return {
      enabled: () => configure(),
      enable: () => configure(true),
      disable: () => configure(false),
      record: (input: unknown) => access<ReturnType<typeof record> | { status: 'disabled' }>(
        { status: 'disabled' }, true, (rows, now) => record(rows, projectId, input, now)),
      list: () => access<Evidence[]>([], false, rows => rows),
      review: () => access({ groups: [] as ReturnType<typeof analyze>, evidence: [] as Evidence[],
        decisions: [] as string[] }, false, (rows, _, rejected) => ({
        groups: analyze(rows, rejected), evidence: rows, decisions: [...rejected].sort(),
      })),
      reject: (id: string) => access(false, false, (rows, _, rejected) => {
        if (!analyze(rows, rejected).some(g => g.id === id && g.status === 'pending')) return false;
        rejected.add(id);
        return true;
      }),
      clear,
      forget: (id: string) => access(false, false, (rows, _, rejected) => {
        if (rejected.delete(id)) return true;
        const key = localId(id);
        const index = rows.findIndex(row => row.id === key);
        if (index < 0) return false;
        rows.splice(index, 1);
        return true;
      }),
    };
  });
}
