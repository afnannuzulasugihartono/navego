// @last-edited: 2026-11-30 UTC+7.
// @title: run - the one-shot driver for a graded task contract.
// @state: failing before run.ts exists, passing after the runner is implemented.
// @dependencies: ./task-contract.ts, ./orchestrator.ts, ./grade-website.ts, ./board.ts.

// The runner grades the artifact, not the worker's report.
// It is the whole workflow: define, verify, close or stop.

import fs from 'node:fs';
import { validateContract, type TaskContract } from './task-contract.ts';
import { advance, type Gate } from './orchestrator.ts';
import { gradeSurface } from './grade-website.ts';
import { renderBoard, type BoardRow } from './board.ts';

export interface RunResult {
  gate: Gate;
  failures: string[];
  board: string;
}

export const runContract = async (contract: TaskContract, artifact: string): Promise<RunResult> => {
  const check = validateContract(contract);
  if (!check.ok) {
    const row: BoardRow = { id: contract.id ?? 'unknown', surface: contract.surface ?? 'shared-core', gate: 'defining', artifact: contract.reference ?? '-', lastFailure: 'task contract is incomplete', attempts: 0 };
    return { gate: 'defining', failures: ['task contract is incomplete'], board: renderBoard([row]) };
  }
  const grade = await gradeSurface(artifact, contract);
  const state = advance(contract, { attempts: 1, lastFailure: grade.failures[0] ?? null, graderPassed: grade.passed });
  const row: BoardRow = { id: contract.id, surface: contract.surface, gate: state.gate, artifact: contract.reference, lastFailure: grade.failures[0] ?? null, attempts: 1 };
  return { gate: state.gate, failures: grade.failures, board: renderBoard([row]) };
};

const invokedDirectly = process.argv[1] ? import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href : false;

if (invokedDirectly) {
  const contractPath = process.argv[2];
  if (!contractPath) throw new Error('usage: node scripts/dev/agent-fleet/run.ts <contract.json> [harness-result.json]');
  const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8')) as TaskContract;
  const artifact = contract.surface === 'website'
    ? await (await fetch(contract.reference)).text()
    : fs.readFileSync(process.argv[3] ?? '', 'utf8');
  const result = await runContract(contract, artifact);
  console.log(result.board);
  if (result.failures.length > 0) console.error(result.failures.join('\n'));
  if (result.gate !== 'done') process.exitCode = 1;
}
