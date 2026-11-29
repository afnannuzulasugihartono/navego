// @last-edited: 2026-11-29 UTC+7.
// @title: orchestrator - the deterministic gate order one graded worker follows.
// @state: failing before advance exists, passing after the gate rules are implemented.
// @dependencies: ../../scripts/dev/agent-fleet/task-contract.ts.

// The grader's final state decides the gate.
// A worker message never does.

import { validateContract, type TaskContract } from './task-contract.ts';

export type Gate = 'defining' | 'building' | 'verifying' | 'done' | 'blocked';

export interface TaskState {
  attempts: number;
  lastFailure: string | null;
  graderPassed: boolean;
}

export const advance = (contract: TaskContract, state: TaskState): { gate: Gate; reason: string | null } => {
  if (!validateContract(contract).ok) return { gate: 'defining', reason: 'task contract is incomplete' };
  if (state.attempts >= contract.maxAttempts && state.lastFailure) return { gate: 'blocked', reason: state.lastFailure };
  if (state.lastFailure) return { gate: 'building', reason: state.lastFailure };
  if (state.attempts === 0) return { gate: 'defining', reason: null };
  if (state.graderPassed) return { gate: 'done', reason: null };
  return { gate: 'verifying', reason: null };
};
