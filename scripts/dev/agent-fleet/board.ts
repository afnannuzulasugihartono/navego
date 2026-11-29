// @last-edited: 2026-11-30 UTC+7.
// @title: board - the single owner-facing row per task after the fleet was retired.
// @state: failing before board.ts exists, passing after the renderer is implemented.
// @dependencies: ../../scripts/dev/agent-fleet/task-contract.ts, tests/tooling/board.test.ts.

// The owner reads one row, not a conversation.

import type { Gate } from './orchestrator.ts';
import type { Surface } from './task-contract.ts';

export interface BoardRow {
  id: string;
  surface: Surface;
  gate: Gate;
  artifact: string;
  lastFailure: string | null;
  attempts: number;
}

export const renderBoard = (rows: BoardRow[]): string => [
  '# Graded worker board',
  '',
  '| task | surface | gate | artifact | last failed | attempts |',
  '|---|---|---|---|---|---|',
  ...rows.map((row) => `| ${row.id} | ${row.surface} | ${row.gate} | ${row.artifact} | ${row.lastFailure ?? '-'} | ${row.attempts} |`),
  '',
].join('\n');
