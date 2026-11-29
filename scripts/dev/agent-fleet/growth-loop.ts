// @last-edited: 2026-11-29 UTC+7.
// @title: growth loop - audit, name the gap, queue the research, then let the handoff dispatch it.
// @state: one ticket per gap per day, gate-parseable, no invented output and no owner-only action.
// @dependencies: node:fs, node:path, node:url, ./audit.ts, ./research-gate.ts, strict.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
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

// A worker's worktree is cut from the committed branch.
// A ticket that exists only in the manager's checkout cannot be found there, so publish it before handoff.

export const ticketPublishCommands = (relativePath: string, message: string): Array<[string, string[]]> => [
  ['git', ['add', '--', relativePath]],
  ['git', ['commit', '-m', message, '--', relativePath]],
  ['git', ['push', 'origin', 'HEAD:main']]
];

export function runGrowthLoop(paths: LoopPaths): LoopResult {
  const register = JSON.parse(fs.readFileSync(path.join(paths.auditsDir, 'register.json'), 'utf8')) as AuditRegister;
  const errors = validateRegister(register);
  if (errors.length) return { gap: '', question: '', reason: errors.join('; ') };
  const gap = rankGaps(register)[0];
  if (!gap) return { gap: '', question: '', reason: 'no output gap is open' };
  let localMs = paths.now + 7 * 60 * 60 * 1000;
  let local = new Date(localMs).toISOString();
  let date = local.slice(0, 10);
  let name = `operator-to-operator-${date.replaceAll('-', '')}-${local.slice(11, 16).replace(':', '')}.md`;
  let target = path.join(paths.queueDir, name);
  while (fs.existsSync(target)) {
    localMs += 60 * 1000;
    local = new Date(localMs).toISOString();
    date = local.slice(0, 10);
    name = `operator-to-operator-${date.replaceAll('-', '')}-${local.slice(11, 16).replace(':', '')}.md`;
    target = path.join(paths.queueDir, name);
  }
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
    'barrier: distrust',
    'adoption: no_distribution',
    `url: ${gap.source.startsWith('http') ? gap.source : 'https://navego.pages.dev/'}`,
    'url: https://www.nngroup.com/articles/how-users-read-on-the-web/',
    `date: ${date}`,
    `result: ${resultId}-${date}-${gap.id}.md`,
    'outreach: no',
    '',
    'Replace the placeholder barrier with the measured human barrier: distrust, confusion, cognitive_load, risk, no_proof, social_proof, habit or price_uncertainty. Explain why a person would hesitate, not only why a system failed.',
    'Replace the placeholder adoption with the measured failure mode: no_market_need, bad_timing, unit_economics, no_distribution, low_usefulness, low_ease_of_use, low_trialability, low_observability or social_proof_gap. A working product can still be unused.',
    `Current output value: ${gap.last_value}; target: ${gap.target}. Read the source named above and one live artefact. Include counter-evidence. No invented customer, rating or revenue.`,
    '',
    '## The loop, not a one-off',
    '',
    '1. Write one RF finding with a decision-change sentence and an index row.',
    '2. Hand one bounded product or architecture ticket to the owning lane with acceptance criteria and a test-first requirement.',
    '3. When that lane answers, read the output metric before and after the change (visitors, signups, purchases, installs, feedback) and write the verdict with evidence.',
    '4. If the output did not move, name the next problem from any dimension — product, architecture, agents, site trust or revenue — rewrite that gap\'s next_question in agents/shared/audits/register.json with the new question, and queue the next research ticket. The watcher cannot invent questions; it only reads the register. This loop does not stop at one success and does not touch only the website.'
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
  if (result.ticket && result.reason.includes('queued')) {
    const relative = path.relative(root, result.ticket).replace(/\\/g, '/');
    for (const [command, args] of ticketPublishCommands(relative, `Queue research: ${result.gap}`)) {
      try {
        execFileSync(command, args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });
      } catch (error) {
        console.error(`ticket publish step failed: ${command} ${args.join(' ')} - ${error instanceof Error ? error.message.slice(0, 160) : 'unknown'}`);
        break;
      }
    }
  }
  console.log(JSON.stringify(result, null, 2));
}
