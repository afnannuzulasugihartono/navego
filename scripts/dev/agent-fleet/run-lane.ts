// @last-edited: 2026-11-28 UTC+7.
// @title: run-lane - try each roster model in order until one lane session finishes cleanly.
// @state: primary first, then the key-specific fallback; a timeout, non-zero exit or spawn error moves to the next model.
// @dependencies: node:child_process, strict.

import { spawnSync } from 'node:child_process';

const TIMEOUT_MS = Number(process.env.NAVEGO_LANE_TIMEOUT_MS || 45 * 60 * 1000);

const args = process.argv.slice(2);
const modelsIndex = args.indexOf('--models');
const cliIndex = args.indexOf('--cli');
const separator = args.indexOf('--');

if (modelsIndex < 0 || cliIndex < 0 || separator < 0) {
  console.error('usage: run-lane --models <a,b> --cli <cli> -- <opencode run args without --model>');
  process.exit(2);
}

const models = String(args[modelsIndex + 1] ?? '').split(',').filter(Boolean);
const cli = String(args[cliIndex + 1] ?? '');
const laneArgs = args.slice(separator + 1);

if (!models.length || !cli || !laneArgs.length) {
  console.error('run-lane needs at least one model, a CLI and the lane arguments');
  process.exit(2);
}

let lastStatus = 1;
for (const model of models) {
  const result = spawnSync(cli, ['run', '--model', model, ...laneArgs], { stdio: 'inherit', timeout: TIMEOUT_MS, windowsHide: true });
  if (result.status === 0) {
    process.exit(0);
  }
  lastStatus = result.status ?? 1;
  console.error(`lane model ${model} stopped with ${result.error?.message ?? lastStatus}; trying the next model`);
}
process.exit(lastStatus);
