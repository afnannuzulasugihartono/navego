









import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const arch = fs.readFileSync(path.join(repo, 'ARCHITECTURE.md'), 'utf8');






const PATH_RE = /`([A-Za-z0-9_./-]+\/[A-Za-z0-9_./-]*\.(?:js|mjs|cjs|ts|py|json|yml|yaml|toml|md|html|css|sql|cmd|bat|lock))`/g;
const DIR_RE = /`([A-Za-z0-9_.-]+\/)`/g;

test('ARCHITECTURE.md names files that exist', () => {
  const missing = [];
  for (const match of arch.matchAll(PATH_RE)) {
    const p = match[1];
    assert.ok(p, 'the path capture is present');
    if (!fs.existsSync(path.join(repo, p))) missing.push(p);
  }
  for (const match of arch.matchAll(DIR_RE)) {
    const p = match[1];
    assert.ok(p, 'the directory capture is present');
    if (!fs.existsSync(path.join(repo, p))) missing.push(p);
  }
  assert.deepEqual(missing, [], missing.join('\n'));
});

test('ARCHITECTURE.md names directories that exist, including every top-level entry it claims', () => {
  for (const match of arch.matchAll(DIR_RE)) {
    const p = match[1];
    assert.ok(p, 'the directory capture is present');
    if (!fs.existsSync(path.join(repo, p))) {
      assert.fail(`ARCHITECTURE.md names a missing path: ${p}`);
    }
  }
});

const EXEMPT = new Set([
  '.agents', '.superpowers', '.serena', '.ruff_cache', '.kilo',
  'node_modules', '.git', '.github', 'store',

]);

test('every top-level entry is named by ARCHITECTURE.md', () => {
  const entries = fs.readdirSync(repo, { withFileTypes: true })
    .filter((entry) => entry.name !== '.' && entry.name !== '..')
    .map((entry) => entry.name)
    .filter((name) => !EXEMPT.has(name) && !name.startsWith('.') && !/^(tmp|coverage|dist|build|out)$/.test(name));
  const unnamed = entries.filter((name) => !arch.includes(`\`${name}`));
  assert.deepEqual(unnamed, [], `these top-level entries are not named in ARCHITECTURE.md: ${unnamed.join(', ')}`);
});



const IMPORT_RULES = [
  { root: 'extension', allowedPrefixes: ['extension/'], reason: 'extension may only import extension' },
  { root: 'local', allowedPrefixes: ['local/'], reason: 'local may only import local' },
  { root: 'shared', allowedPrefixes: ['shared/'] , reason: 'shared must not reach outside' },
];

const IMPORT_RE = /(?:^|\n|['"])(?:import|export)\s+(?:[^'"]*\s+from\s+)?['"]([^'"]+)['"]/g;

function importsOf(file: string) {
  const text = fs.readFileSync(file, 'utf8');
  const out: string[] = [];
  for (const match of text.matchAll(IMPORT_RE)) {
    const spec = match[1];
    assert.ok(spec, 'the import capture is present');
    if (spec.startsWith('node:') || spec.startsWith('npm:') || spec.startsWith('jsr:') || spec.startsWith('https:')) continue;
    if (!spec.startsWith('.') && !spec.startsWith('/')) continue;
    const base = path.posix.dirname(path.relative(repo, file).split(path.sep).join('/'));
    out.push(path.posix.normalize(path.posix.join(base, spec)));
  }
  return out;
}

for (const { root, allowedPrefixes, reason } of IMPORT_RULES) {
  test(`${reason}`, () => {
    const offenders: string[] = [];
    const dir = path.join(repo, root);
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, entry.name);
        if (entry.isDirectory()) { walk(p); continue; }
        if (!/\.(?:js|mjs|cjs|ts|tsx)$/.test(entry.name)) continue;
        for (const target of importsOf(p)) {
          if (target.startsWith(root + '/') || allowedPrefixes.some((prefix) => target.startsWith(prefix))) continue;
          offenders.push(`${path.relative(repo, p)} -> ${target}`);
        }
      }
    };
    walk(dir);
    assert.deepEqual(offenders, [], offenders.join('\n'));
  });
}

test('every function package imports only hosted or shared', () => {
  const offenders: string[] = [];
  for (const entry of fs.readdirSync(path.join(repo, 'hosted', 'functions'), { withFileTypes: true })) {
    if (entry.name === '_shared') continue;
    const p = path.join(repo, 'hosted', 'functions', entry.name);
    if (!entry.isDirectory()) continue;
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, f.name);
        if (f.isDirectory()) { walk(full); continue; }
        if (!/\.(?:js|ts)$/.test(f.name)) continue;
        for (const target of importsOf(full)) {
          if (target.startsWith('hosted/') || target.startsWith('shared/') || target.startsWith('../_shared/') || target.startsWith('../../_shared/')) continue;
          if (target.startsWith('node:')) continue;
          offenders.push(`${path.relative(repo, full)} -> ${target}`);
        }
      }
    };
    walk(p);
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

test('shared modules import only within shared/', () => {
  const offenders = [];
  for (const f of fs.readdirSync(path.join(repo, 'shared'), { withFileTypes: true })) {
    if (!f.isFile() || !/\.(?:js|mjs|cjs|ts)$/.test(f.name)) continue;
    const full = path.join(repo, 'shared', f.name);
    for (const target of importsOf(full)) {
      if (target.startsWith('shared/')) continue;
      offenders.push(`shared/${f.name} -> ${target}`);
    }
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});






const GENERATED_ALLOW = [/^local\/lib\//];

const walkFiles = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
};

test('an emitted .js has a .ts source beside it and is never tracked', () => {
  const tracked = new Set(execFileSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8' }).split('\n').filter(Boolean));
  const offenders = [];
  for (const folder of ['shared', 'local', 'extension']) {
    const dir = path.join(repo, folder);
    if (!fs.existsSync(dir)) continue;
    const files = walkFiles(dir);
    if (!files.some((f) => f.endsWith('.ts'))) continue;
    for (const file of files.filter((f) => f.endsWith('.js'))) {
      const rel = path.relative(repo, file).split(path.sep).join('/');
      if (GENERATED_ALLOW.some((re) => re.test(rel))) continue;
      if (tracked.has(rel)) { offenders.push(`${rel}: a tracked .js in a folder that carries .ts sources`); continue; }
      if (!fs.existsSync(file.replace(/\.js$/, '.ts'))) offenders.push(`${rel}: an emitted .js with no .ts source beside it`);
    }
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});
