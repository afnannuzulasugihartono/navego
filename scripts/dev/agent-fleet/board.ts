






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
