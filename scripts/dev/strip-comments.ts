import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../..', import.meta.url));

const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.css', '.sql', '.py', '.html', '.htm', '.yml', '.yaml']);

const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.kilo', '.agents', '.superpowers', '.serena', '.ruff_cache', 'dist', 'build', 'tmp', 'coverage',
  '.next', '.vercel', '__pycache__', '.temp'
]);

type Range = { pos: number; end: number };

function gitBin() {
  const candidates = process.platform === 'win32'
    ? ['C:\\Program Files\\Git\\bin\\git.exe', 'C:\\Program Files\\Git\\cmd\\git.exe']
    : ['/usr/bin/git', '/usr/local/bin/git', '/opt/homebrew/bin/git'];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

function repoFiles(): Set<string> | null {
  try {
    const bin = gitBin();
    if (!bin) return null;
    const output = execFileSync(bin, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
    return new Set(output.split('\0').filter(Boolean));
  } catch {
    return null;
  }
}

async function walk(dir: string, prefix = ''): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await walk(path.join(dir, entry.name), relative));
    else files.push(relative);
  }
  return files;
}

function scriptKind(ext: string): ts.ScriptKind {
  if (ext === '.tsx') return ts.ScriptKind.TSX;
  if (ext === '.jsx') return ts.ScriptKind.JSX;
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function cssRanges(text: string): Range[] {
  const ranges: Range[] = [];
  let i = 0;
  let quote = '';
  while (i < text.length) {
    const c = text[i];
    const d = text[i + 1];
    if (quote) {
      if (c === '\\') { i += 2; continue; }
      if (c === quote) quote = '';
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; i += 1; continue; }
    if (c === '/' && d === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? text.length : end + 2;
      ranges.push({ pos: i, end: stop });
      i = stop;
      continue;
    }
    i += 1;
  }
  return ranges;
}

function sqlRanges(text: string): Range[] {
  const ranges: Range[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const d = text[i + 1];
    if (c === "'") {
      i += 1;
      while (i < text.length) {
        if (text[i] === "'") {
          if (text[i + 1] === "'") { i += 2; continue; }
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (c === '"') {
      i += 1;
      while (i < text.length) {
        if (text[i] === '"') {
          if (text[i + 1] === '"') { i += 2; continue; }
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (c === '$') {
      const match = /^\$[A-Za-z0-9_]*\$/.exec(text.slice(i));
      if (match) {
        const tag = match[0];
        const end = text.indexOf(tag, i + tag.length);
        i = end === -1 ? text.length : end + tag.length;
        continue;
      }
    }
    if (c === '-' && d === '-') {
      const end = text.indexOf('\n', i);
      const stop = end === -1 ? text.length : end;
      ranges.push({ pos: i, end: stop });
      i = stop;
      continue;
    }
    if (c === '/' && d === '*') {
      let depth = 1;
      let j = i + 2;
      while (j < text.length && depth > 0) {
        if (text[j] === '/' && text[j + 1] === '*') { depth += 1; j += 2; continue; }
        if (text[j] === '*' && text[j + 1] === '/') { depth -= 1; j += 2; continue; }
        j += 1;
      }
      ranges.push({ pos: i, end: j });
      i = j;
      continue;
    }
    i += 1;
  }
  return ranges;
}

function pyRanges(text: string): Range[] {
  const ranges: Range[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '#') {
      const end = text.indexOf('\n', i);
      const stop = end === -1 ? text.length : end;
      ranges.push({ pos: i, end: stop });
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      const triple = text.slice(i, i + 3);
      if (triple === '"""' || triple === "'''") {
        const end = text.indexOf(triple, i + 3);
        i = end === -1 ? text.length : end + 3;
        continue;
      }
      i += 1;
      while (i < text.length) {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i] === c) { i += 1; break; }
        if (text[i] === '\n') break;
        i += 1;
      }
      continue;
    }
    i += 1;
  }
  return ranges;
}

function yamlRanges(text: string): Range[] {
  const ranges: Range[] = [];
  const lines = text.split('\n');
  let offset = 0;
  let blockIndent = -1;
  for (const line of lines) {
    const indent = line.length - line.trimStart().length;
    if (blockIndent >= 0) {
      if (line.trim() === '' || indent > blockIndent) { offset += line.length + 1; continue; }
      blockIndent = -1;
    }
    const scalar = /:\s*[|>][-+]?\d?\s*$/.exec(line) ?? /^\s*-\s*[|>][-+]?\d?\s*$/.exec(line);
    let quote = '';
    let cut = -1;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (quote) {
        if (c === '\\' && quote === '"') { i += 1; continue; }
        if (c === quote) quote = '';
        continue;
      }
      if (c === '"' || c === "'") { quote = c; continue; }
      if (c === '#' && (i === 0 || /\s/.test(line[i - 1] ?? ''))) { cut = i; break; }
    }
    if (cut >= 0) {
      const end = offset + cut;
      ranges.push({ pos: end, end: end + (line.length - cut) });
    }
    if (scalar) blockIndent = indent;
    offset += line.length + 1;
  }
  return ranges;
}

function htmlRanges(text: string): Range[] {
  const ranges: Range[] = [];
  const comment = /<!--[\s\S]*?-->/g;
  for (const match of text.matchAll(comment)) {
    if (match.index === undefined) continue;
    ranges.push({ pos: match.index, end: match.index + match[0].length });
  }
  const script = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of text.matchAll(script)) {
    if (match.index === undefined || match[1] === undefined) continue;
    const start = match.index + match[0].indexOf('>') + 1;
    for (const range of tsRanges(match[1], '.js')) ranges.push({ pos: start + range.pos, end: start + range.end });
  }
  const style = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  for (const match of text.matchAll(style)) {
    if (match.index === undefined || match[1] === undefined) continue;
    const start = match.index + match[0].indexOf('>') + 1;
    for (const range of cssRanges(match[1])) ranges.push({ pos: start + range.pos, end: start + range.end });
  }
  return ranges;
}

function tsRanges(text: string, ext: string): Range[] {
  const sf = ts.createSourceFile(`file${ext}`, text, ts.ScriptTarget.Latest, true, scriptKind(ext));
  const ranges = new Map<number, Range>();
  const push = (list: readonly ts.CommentRange[] | undefined) => {
    for (const range of list ?? []) ranges.set(range.pos, { pos: range.pos, end: range.end });
  };
  const visit = (node: ts.Node) => {
    push(ts.getLeadingCommentRanges(text, node.pos));
    push(ts.getTrailingCommentRanges(text, node.end));
    for (const child of node.getChildren(sf)) visit(child);
  };
  visit(sf);
  push(ts.getLeadingCommentRanges(text, sf.endOfFileToken.pos));
  return [...ranges.values()].sort((a, b) => a.pos - b.pos);
}

function rangesOf(text: string, ext: string): Range[] {
  if (ext === '.css') return cssRanges(text);
  if (ext === '.sql') return sqlRanges(text);
  if (ext === '.py') return pyRanges(text);
  if (ext === '.yml' || ext === '.yaml') return yamlRanges(text);
  if (ext === '.html' || ext === '.htm') return htmlRanges(text);
  return tsRanges(text, ext);
}

export function stripText(text: string, ext: string): string {
  const ranges = rangesOf(text, ext)
    .filter((range) => !text.slice(range.pos, range.end).includes('decisions.json ->'))
    .sort((a, b) => a.pos - b.pos);
  const trimmed = ranges.length === 0
    ? text
    : (() => {
      let out = '';
      let last = 0;
      for (const range of ranges) {
        if (range.pos < last) continue;
        out += text.slice(last, range.pos);
        last = range.end;
      }
      out += text.slice(last);
      return out;
    })();
  return trimmed.replace(/^(?:[ \t]*\n)+/, '').split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n');
}

export async function stripTargets(): Promise<string[]> {
  const inRepo = repoFiles();
  const files = (await walk(root))
    .filter((file) => EXTENSIONS.has(path.extname(file).toLowerCase()))
    .filter((file) => !inRepo || inRepo.has(file))
    .sort((a, b) => a.localeCompare(b));
  return files;
}

export async function stripAll(write: boolean): Promise<{ total: number; changed: string[] }> {
  const files = await stripTargets();
  const changed: string[] = [];
  for (const file of files) {
    const text = await readFile(path.join(root, file), 'utf8');
    const next = stripText(text, path.extname(file).toLowerCase());
    if (next === text) continue;
    changed.push(file);
    if (write) await writeFile(path.join(root, file), next);
  }
  return { total: files.length, changed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes('--write');
  const { total, changed } = await stripAll(write);
  if (!write) {
    console.log(changed.length === 0 ? `no comments: ${total} files` : `${changed.length} files still carry comments:\n${changed.slice(0, 20).join('\n')}`);
    process.exitCode = changed.length === 0 ? 0 : 1;
  } else {
    console.log(`stripped ${changed.length} of ${total} files`);
  }
}