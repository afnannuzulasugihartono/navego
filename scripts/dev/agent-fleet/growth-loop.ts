// @last-edited: 2026-11-29 UTC+7.
// @title: growth loop - audit, name the gap, queue the research, then let the handoff dispatch it.
// @state: one ticket per gap per day, gate-parseable, no invented output and no owner-only action.
// @dependencies: node:fs, node:path, node:url, ./audit.ts, ./research-gate.ts, strict.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rankGaps, validateRegister, type AuditRegister } from './audit.ts';
import { parseTicket } from './research-gate.ts';

export interface LoopPaths {
  root: string;
  queueDir: string;
  auditsDir: string;
  now: number;
}

export interface LoopResult {
  gap: string;
  question: string;
  ticket?: string | undefined;
  reason: string;
}

export function runGrowthLoop(paths: LoopPaths): LoopResult {
  const register = JSON.parse(fs.readFileSync(path.join(paths.auditsDir, 'register.json'), 'utf8')) as AuditRegister;
  const errors = validateRegister(register);
  if (errors.length) return { gap: '', question: '', reason: errors.join('; ') };
  const gap = rankGaps(register)[0];
  if (!gap) return { gap: '', question: '', reason: 'no output gap is open' };
  const local = new Date(paths.now + 7 * 60 * 60 * 1000).toISOString();
  const date = local.slice(0, 10);
  const stamp = `${date.replaceAll('-', '')}-${local.slice(11, 16).replace(':', '')}`;
  const name = `operator-to-operator-${stamp}.md`;
  const target = path.join(paths.queueDir, name);
  const existing = fs.readdirSync(paths.queueDir).filter((file) => /^operator-to-operator-\d{8}-\d{4}\.md$/.test(file));
  const answered = new Set(fs.readdirSync(paths.queueDir)
    .filter((file) => /reply.*\.md$/.test(file))
    .flatMap((file) => {
      const text = fs.readFileSync(path.join(paths.queueDir, file), 'utf8');
      const match = text.match(/^answered:\s*(\S+)/m);
      return match?.[1] ? [match[1]] : [];
    }));
  const open = existing.find((file) => !answered.has(file));
  if (open) return { gap: gap.id, question: gap.next_question, ticket: path.join(paths.queueDir, open), reason: `research ticket already open for ${gap.id}` };
  const newest = existing
    .map((file) => {
      const stampMatch = file.match(/operator-to-operator-(\d{8})-(\d{4})\.md$/);
      if (!stampMatch?.[1] || !stampMatch[2]) return { file, time: 0 };
      const day = stampMatch[1];
      const clock = stampMatch[2];
      const value = Date.parse(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T${clock.slice(0, 2)}:${clock.slice(2)}:00+07:00`);
      return { file, time: Number.isFinite(value) ? value : 0 };
    })
    .sort((left, right) => right.time - left.time)[0];
  if (newest && paths.now - newest.time >= 0 && paths.now - newest.time < 60 * 60 * 1000) {
    return { gap: gap.id, question: gap.next_question, ticket: path.join(paths.queueDir, newest.file), reason: `research ticket answered, next opens after one hour for ${gap.id}` };
  }
  let next = 28;
  try {
    const index = fs.readFileSync(path.join(paths.root, 'agents/shared/findings/index.md'), 'utf8');
    for (const match of index.matchAll(/RF-(\d{3})/g)) next = Math.max(next, Number(match[1]) + 1);
  } catch {
  }
  const resultId = `RF-${String(next).padStart(3, '0')}`;
  const text = [
    'class: measurement',
    'lane: operator',
    `not-before: ${date}T00:00:00+07:00`,
    '',
    `# operator -> researcher -> ${date} - ${gap.id}`,
    '',
    `decision: ${gap.next_question}`,
    `decision-change: choose one bounded change that could move ${gap.name}`,
    `url: ${gap.source.startsWith('http') ? gap.source : 'https://navego.pages.dev/'}`,
    `date: ${date}`,
    `result: ${resultId}-${date}-${gap.id}.md`,
    'outreach: no',
    '',
    `Current output value: ${gap.last_value}; target: ${gap.target}. Read the source named above and one live artefact. Include counter-evidence. No invented customer, rating or revenue.`
  ].join('\n') + '\n';
  if (!fs.existsSync(target) && parseTicket(text).decisionChange) fs.writeFileSync(target, text);
  return {
    gap: gap.id,
    question: gap.next_question,
    ticket: fs.existsSync(target) ? target : undefined,
    reason: fs.existsSync(target) ? `research ticket queued for ${gap.id}` : `ticket already queued for ${gap.id}`
  };
}

const invokedDirectly = process.argv[1] ? import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href : false;

if (invokedDirectly) {
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const result = runGrowthLoop({
    root,
    queueDir: path.join(root, 'docs/agent-roles/queue'),
    auditsDir: path.join(root, 'agents/shared/audits'),
    now: Date.now()
  });
  console.log(JSON.stringify(result, null, 2));
}
