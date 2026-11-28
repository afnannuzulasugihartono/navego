// @last-edited: 2026-11-28 UTC+7.
// @title: full audit - judge product, architecture, agents, site trust and revenue by real output.
// @state: every dimension needs a measurable source; gaps are ranked by output weight, not by how much code was written.
// @dependencies: node:fs, node:path, node:url, strict.

// ISO/IEC 25010 separates internal quality, external behaviour and quality in use. Our old audit measured only the first two.
// https://en.wikipedia.org/wiki/ISO/IEC_25010 and Stanford credibility guidelines https://credibility.stanford.edu/guidelines/index.html

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AuditDimension {
  id: string;
  name: string;
  source: string;
  last_value: number;
  target: number;
  weight: number;
  next_question: string;
}

export interface AuditRegister {
  schema: string;
  updated_at: string;
  rule: string;
  output_metrics: string[];
  dimensions: AuditDimension[];
}

const REQUIRED = ['product', 'architecture', 'agents', 'site_trust', 'revenue'];

export function validateRegister(register: AuditRegister): string[] {
  const errors: string[] = [];
  for (const id of REQUIRED) {
    if (!register.dimensions.some((dimension) => dimension.id === id)) errors.push(`missing dimension ${id}`);
  }
  for (const dimension of register.dimensions) {
    if (!dimension.source.trim()) errors.push(`${dimension.id} has no measurable source`);
    if (!dimension.next_question.trim()) errors.push(`${dimension.id} has no next question`);
    if (!Number.isFinite(dimension.last_value) || !Number.isFinite(dimension.target)) errors.push(`${dimension.id} has no numeric output`);
  }
  return errors;
}

export function rankGaps(register: AuditRegister): AuditDimension[] {
  return register.dimensions
    .filter((dimension) => dimension.last_value < dimension.target)
    .slice()
    .sort((left, right) => right.weight - left.weight || left.id.localeCompare(right.id));
}

const invokedDirectly = process.argv[1] ? import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href : false;

if (invokedDirectly) {
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const file = path.join(root, 'agents/shared/audits/register.json');
  const register = JSON.parse(fs.readFileSync(file, 'utf8')) as AuditRegister;
  const errors = validateRegister(register);
  const gaps = errors.length ? [] : rankGaps(register);
  console.log(JSON.stringify({ register: file, errors, gaps }, null, 2));
  process.exitCode = errors.length ? 2 : 0;
}
