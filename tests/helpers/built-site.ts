import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const siteDir = path.join(root, 'site');
const client = path.join(siteDir, 'build', 'client');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const done = path.join(siteDir, 'build', '.complete');
const busy = path.join(siteDir, 'build', '.building');

const quiet = (args: string[]): void => {
  execFileSync(npm, args, { cwd: siteDir, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
};

const sleep = (ms: number): void => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
};

export function ensureBuilt(): void {
  if (fs.existsSync(done)) return;
  fs.mkdirSync(path.join(siteDir, 'build'), { recursive: true });

  let mine = false;
  for (let attempt = 0; attempt < 600 && !fs.existsSync(done); attempt++) {
    try {
      fs.writeFileSync(busy, String(process.pid), { flag: 'wx' });
      mine = true;
      break;
    } catch {
      sleep(250);
    }
  }

  if (!mine) {
    if (!fs.existsSync(done)) throw new Error('another process held the site build lock and did not finish it');
    return;
  }

  try {
    if (!fs.existsSync(path.join(siteDir, 'node_modules'))) {
      quiet(['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
    }
    quiet(['run', 'typecheck']);
    quiet(['run', 'build']);
    fs.writeFileSync(done, new Date().toISOString());
  } finally {
    fs.rmSync(busy, { force: true });
  }
}

export function readBuilt(file: string): string {
  ensureBuilt();
  const target = path.join(client, file);
  if (!fs.existsSync(target)) throw new Error(`${file} was not produced by the site build`);
  return fs.readFileSync(target, 'utf8');
}
