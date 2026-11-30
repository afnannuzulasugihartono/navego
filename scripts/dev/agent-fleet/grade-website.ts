// @last-edited: 2026-11-29 UTC+7.
// @title: grade-website - outcome graders for every surface, with the website HTML grader first.
// @state: failing before the graders exist, passing after the final-artifact checks are implemented.
// @dependencies: ./task-contract.ts, tests/tooling/grade-website.test.ts.

// The artifact is the evidence.
// A message that claims success is not.

import type { TaskContract } from './task-contract.ts';

export interface Grade {
  passed: boolean;
  failures: string[];
}

const SCREEN_CHARS = 1200;

export const gradeWebsite = async (html: string, contract: TaskContract): Promise<Grade> => {
  const failures: string[] = [];
  const clean = html.replace(/<!--[^>]*-->/g, '');
  const start = clean.indexOf('<main');
  const end = clean.indexOf('</main>', start);
  const screen = (start >= 0 && end > start) ? clean.slice(start, Math.min(end, start + SCREEN_CHARS)) : clean.slice(0, SCREEN_CHARS);
  for (const expected of contract.firstUse) {
    if (!screen.includes(expected)) failures.push(`missing: ${expected}`);
  }
  const widths = [...screen.matchAll(/width:\s*(\d+)px/g)].map((match) => Number(match[1] ?? 0));
  const oversized = widths.filter((width) => width > 375);
  if (oversized.length > 0) failures.push(`horizontal overflow at 375px: ${oversized.join(', ')}`);
  return { passed: failures.length === 0, failures };
};

export const gradeSurface = async (artifact: string, contract: TaskContract): Promise<Grade> => {
  if (contract.surface === 'website') return gradeWebsite(artifact, contract);
  try {
    const result = JSON.parse(artifact) as Partial<Grade>;
    return {
      passed: result.passed === true,
      failures: Array.isArray(result.failures) ? result.failures : [],
    };
  } catch {
    return { passed: false, failures: ['harness result is not JSON'] };
  }
};
