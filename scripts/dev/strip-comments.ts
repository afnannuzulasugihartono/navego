import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../..', import.meta.url));

const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx', '.css']);

const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.kilo', '.agents', '.superpowers', '.serena', '.ruff_cache', 'dist', 'build', 'tmp', 'coverage',
  '.next', '.vercel', '__pycache__', '.temp'
]);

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

function cssRanges(text: string): Array<{ pos: number; end: number }> {
  const ranges: Array<{ pos: number; end: number }> = [];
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

function tsRanges(text: string, ext: string): Array<{ pos: number; end: number }> {
  const sf = ts.createSourceFile(`file${ext}`, text, ts.ScriptTarget.Latest, true, scriptKind(ext));
  const ranges = new Map<number, { pos: number; end: number }>();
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

export function stripText(text: string, ext: string): string {
  const ranges = ext === '.css' ? cssRanges(text) : tsRanges(text, ext);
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
  return trimmed.split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n');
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