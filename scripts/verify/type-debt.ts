









import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const lockPath = path.join(root, 'scripts/verify/type-debt.lock');

function measure(): number {
  let output = '';
  try {
    output = execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '-p', 'tsconfig.tests.json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
  } catch (error: unknown) {
    output = String((error as { stdout?: unknown; stderr?: unknown } | undefined)?.stdout ?? '') + String((error as { stderr?: unknown } | undefined)?.stderr ?? '');
  }
  const matches = output.match(/error TS\d+/g);
  return matches?.length ?? 0;
}

const current = measure();
const baseline = Number(fs.readFileSync(lockPath, 'utf8').trim());
if (!Number.isFinite(baseline)) {
  console.error('type-debt: scripts/verify/type-debt.lock is missing or not a number');
  process.exit(2);
}
if (current > baseline) {
  console.error(`type-debt: ${current} errors under tsconfig.tests.json — up from ${baseline}. The count may only go down.`);
  console.error('type-debt: fix the new errors, or narrow the baseline only after removing real errors.');
  process.exit(1);
}
if (current < baseline) {
  console.log(`type-debt: ${current} errors — down from ${baseline}. Lower scripts/verify/type-debt.lock to ${current} and commit it.`);
  process.exit(1);
}
console.log(`type-debt: ${current} errors — at baseline ${baseline}.`);
