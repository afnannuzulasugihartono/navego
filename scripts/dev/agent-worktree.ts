

















import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, sep } from 'node:path';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');





const SAFE_FLAGS = new Set(['-b', '-a', '-m', '-D', '--force', '--porcelain', '--list', '--merged']);
const SAFE_ARG = /^[A-Za-z0-9][A-Za-z0-9:._ \/\\()-]{0,299}$/;
const git = (...args: string[]) => {
  for (const arg of args) {
    if (arg.startsWith('-')) {
      if (!SAFE_FLAGS.has(arg)) throw new Error(`git flag refused: ${arg}`);
      continue;
    }
    if (!SAFE_ARG.test(arg)) throw new Error(`git argument refused: ${JSON.stringify(arg)}`);
  }
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
};

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const requireName = (value: string | undefined, what: string): string => {
  if (!value || !SEGMENT.test(value)) {
    throw new Error(`${what} must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}, got: ${JSON.stringify(value ?? '')}`);
  }
  return value;
};
const requireBranch = (value: string | undefined, what: string): string => {
  const branch = value ?? 'main';
  const segments = branch.split('/');
  if (segments.length > 6 || segments.some((segment) => !SEGMENT.test(segment))) {
    throw new Error(`${what} must be 1-6 slash-separated segments of [A-Za-z0-9][A-Za-z0-9._-]{0,63}, got: ${JSON.stringify(branch)}`);
  }
  return branch;
};

const name = process.argv[2];
const arg = process.argv[3];

const commands: Record<string, (arg?: string, base?: string, topic?: string) => void> = {
  create(wanted: string | undefined, base = 'main', topic?: string) {
    const wantedName = requireName(wanted, 'name');
    const baseRef = requireBranch(base, 'base');
    const topicRef = requireName(topic ?? 'main', 'topic');
    const branch = `agent/${wantedName}/${topicRef}`;
    const parent = resolve(repo, '..');
    const path = join(parent, `navego-${wantedName}`);
    if (!path.startsWith(parent + sep)) throw new Error(`refusing to escape ${parent}: ${path}`);
    if (existsSync(path)) throw new Error(`${path} already exists; pick another name, or remove it first`);
    git('worktree', 'add', path, '-b', branch, baseRef);
    console.log(`worktree ${path} on ${branch}`);




    for (const file of readdirSync(repo)) {
      if (/^\.env(\..+)?$/.test(file)) copyFileSync(join(repo, file), join(path, file));
    }





    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    execFileSync(npm, ['install'], { cwd: path, stdio: 'inherit', shell: process.platform === 'win32' });
    console.log(`${path} is ready: dependencies installed, env copied, gates runnable`);
  },

  list() {
    const worktrees = git('worktree', 'list', '--porcelain')
      .split('\n\n')
      .filter(Boolean)
      .map((entry) => Object.fromEntries(entry.split('\n').map((line) => [line.split(' ')[0], line.split(' ').slice(1).join(' ')])));
    for (const entry of worktrees) {
      const branch = entry.branch?.replace('refs/heads/', '') ?? '(detached)';
      const isThis = entry.worktree === repo;
      console.log(`${branch.padEnd(44)} ${entry.worktree}${isThis ? '  <- main checkout, never drive from here' : ''}`);
    }
  },

  remove(wanted?: string) {
    const wantedName = requireName(wanted, 'name');
    const parent = resolve(repo, '..');
    const path = join(parent, `navego-${wantedName}`);
    if (!path.startsWith(parent + sep)) throw new Error(`refusing to escape ${parent}: ${path}`);
    const branch = `agent/${wantedName}`;

    const merged = git('branch', '--merged', 'main').split('\n').map((line) => line.trim().replace('* ', ''));

    if (existsSync(path)) git('worktree', 'remove', path, '--force');
    for (const line of git('branch', '--list', `${branch}/*`).split('\n').map((entry) => entry.trim()).filter(Boolean)) {
      const state = merged.includes(line) ? 'merged' : 'unmerged';
      const tag = `archive/${line}-${new Date().toISOString().slice(0, 10)}`;
      git('tag', '-a', tag, '-m', `${line} (${state})`);
      git('branch', '-D', line);
      console.log(`archived ${line} as ${tag} (${state}), then deleted the branch`);
    }
    console.log(`${wanted} is gone; its branch lives on under archive/`);
  }
};

const fn = name ? commands[name] : undefined;
if (!name || !fn) {
  console.log('usage: node scripts/dev/agent-worktree.ts <create|list|remove> [name] [base] [topic]');
  console.log('  create <name> [base] [topic]  a worktree at ../navego-<name> on agent/<name>/<topic>');
  console.log('  list                          every worktree, and which branch it holds');
  console.log('  remove <name>                 archive the merged branch, drop the worktree');
  process.exit(1);
}

fn(arg ?? '', process.argv[4], process.argv[5]);
