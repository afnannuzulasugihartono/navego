







export type Surface = 'website' | 'extension' | 'mcp-server' | 'local-cli' | 'hosted-function' | 'shared-core';

export interface TaskContract {
  id: string;
  surface: Surface;
  outcome: string;
  firstUse: string[];
  grader: string[];
  reference: string;
  maxAttempts: number;
}

const SURFACES = new Set<Surface>(['website', 'extension', 'mcp-server', 'local-cli', 'hosted-function', 'shared-core']);

const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

export const validateContract = (value: unknown): { ok: boolean; reasons: string[] } => {
  const reasons: string[] = [];
  const contract = value as Partial<TaskContract> | null;
  if (!contract || typeof contract !== 'object') return { ok: false, reasons: ['contract is not an object'] };
  if (!text(contract.id)) reasons.push('id is empty');
  if (!contract.surface || !SURFACES.has(contract.surface)) reasons.push('surface is not recognised');
  if (!text(contract.outcome)) reasons.push('outcome is empty');
  if (!Array.isArray(contract.firstUse) || contract.firstUse.length < 1 || contract.firstUse.length > 5 || !contract.firstUse.every(text)) reasons.push('firstUse must hold 1-5 non-empty strings');
  if (!Array.isArray(contract.grader) || contract.grader.length < 1 || !contract.grader.every(text)) reasons.push('grader must hold at least one command');
  if (!text(contract.reference) || !/^(https:\/\/\S+|[A-Za-z0-9._/-]+)$/.test(contract.reference.trim())) reasons.push('reference must be an https URL or a repo path');
  if (contract.maxAttempts !== 3) reasons.push('maxAttempts must be 3');
  return { ok: reasons.length === 0, reasons };
};
