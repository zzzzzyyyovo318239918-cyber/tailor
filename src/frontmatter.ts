/**
 * Minimal frontmatter parser/serializer for Tailor documents.
 *
 * Format:
 *   ---
 *   key: <JSON literal>
 *   ...
 *   ---
 *   <body, preserved verbatim>
 *
 * Values are JSON literals (not YAML) so the store needs no parser dependency.
 * The body is everything after the newline that follows the closing `---`.
 */

export type Frontmatter = Record<string, unknown>;

export interface ParsedDocument {
  meta: Frontmatter;
  body: string;
}

export class FrontmatterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrontmatterError';
  }
}

function readLine(text: string, start: number): { line: string; next: number } {
  const newline = text.indexOf('\n', start);
  if (newline === -1) {
    let line = text.slice(start);
    if (line.endsWith('\r')) line = line.slice(0, -1);
    return { line, next: text.length };
  }
  let line = text.slice(start, newline);
  if (line.endsWith('\r')) line = line.slice(0, -1);
  return { line, next: newline + 1 };
}

export function parseDocument(text: string): ParsedDocument {
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const first = readLine(source, 0);
  if (first.line.trim() !== '---') {
    throw new FrontmatterError('missing opening frontmatter delimiter "---"');
  }

  const meta: Frontmatter = {};
  let pos = first.next;
  let closed = false;
  let body = '';

  while (pos <= source.length) {
    const current = readLine(source, pos);
    if (current.line.trim() === '---') {
      closed = true;
      body = source.slice(current.next);
      break;
    }
    if (current.line.trim() !== '') {
      const colon = current.line.indexOf(':');
      if (colon <= 0) {
        throw new FrontmatterError(`invalid frontmatter line: ${current.line}`);
      }
      const key = current.line.slice(0, colon).trim();
      const raw = current.line.slice(colon + 1).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        throw new FrontmatterError(`invalid frontmatter key: ${key}`);
      }
      if (Object.prototype.hasOwnProperty.call(meta, key)) {
        throw new FrontmatterError(`duplicate frontmatter key: ${key}`);
      }
      if (raw === '') {
        throw new FrontmatterError(`missing JSON value for frontmatter key: ${key}`);
      }
      try {
        meta[key] = JSON.parse(raw);
      } catch (error) {
        throw new FrontmatterError(
          `invalid JSON for frontmatter key "${key}": ${(error as Error).message}`,
        );
      }
    }
    if (current.next === pos) break;
    pos = current.next;
  }

  if (!closed) {
    throw new FrontmatterError('missing closing frontmatter delimiter "---"');
  }
  return { meta, body };
}

export function serializeDocument(meta: Frontmatter, body: string): string {
  const lines = ['---'];
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined) continue;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      throw new FrontmatterError(`invalid frontmatter key: ${key}`);
    }
    const encoded = JSON.stringify(value);
    if (encoded === undefined) {
      throw new FrontmatterError(`frontmatter value for "${key}" is not JSON-serializable`);
    }
    lines.push(`${key}: ${encoded}`);
  }
  lines.push('---');
  return `${lines.join('\n')}\n${body}`;
}
