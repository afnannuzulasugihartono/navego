// @last-edited: 2026-11-29 UTC+7.
// @title: growth loop - the audit gap becomes a research ticket automatically.
// @state: failing before scripts/dev/agent-fleet/growth-loop.ts exists, passing after.
// @dependencies: node:test, node:assert, scripts/dev/agent-fleet/growth-loop.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runGrowthLoop, ticketPublishCommands, type LoopPaths } from '../../scripts/dev/agent-fleet/growth-loop.ts';
import { decideResearch, parseTicket } from '../../scripts/dev/agent-fleet/research-gate.ts';

const register = {
  schema: 'navego-audit-v1',
  updated_at: '2026-11-29',
  rule: 'output only',
  output_metrics: ['visitors'],
  dimensions: [
    { id: 'revenue', name: 'money', source: 'docs/economy.json', last_value: 0, target: 1, weight: 5, next_question: 'Why has nobody paid?' },
    { id: 'site_trust', name: 'site', source: 'docs/proof/traffic-trend.md', last_value: 10, target: 35, weight: 4, next_question: 'Why do visitors not reach pricing?' },
    { id: 'product', name: 'product', source: 'docs/economy.json', last_value: 0, target: 0, weight: 3, next_question: 'none' },
    { id: 'agents', name: 'agents', source: 'docs/agent-roles/loop/outcomes.json', last_value: 0, target: 0, weight: 2, next_question: 'none' },
    { id: 'architecture', name: 'architecture', source: 'gates.lock', last_value: 0, target: 0, weight: 1, next_question: 'none' },
    { id: 'feedback', name: 'feedback', source: 'docs/proof/outreach/', last_value: 0, target: 0, weight: 3, next_question: 'none' }
  ]
};

function paths(): LoopPaths {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'growth-loop-'));
  const queue = path.join(root, 'queue');
  const audits = path.join(root, 'audits');
  fs.mkdirSync(queue, { recursive: true });
  fs.mkdirSync(audits, { recursive: true });
  fs.writeFileSync(path.join(audits, 'register.json'), JSON.stringify(register));
  return { root, queueDir: queue, auditsDir: audits, now: Date.parse('2026-11-29T00:00:00Z') };
}

test('the highest output gap becomes one research ticket', () => {
  const p = paths();
  const result = runGrowthLoop(p);
  assert.equal(result.gap, 'revenue');
  assert.ok(result.ticket);
  const text = fs.readFileSync(String(result.ticket), 'utf8');
  assert.match(text, /decision-change:/);
  assert.match(text, /Why has nobody paid\?/);
  assert.match(text, /outreach: no/);
});

test('a second run does not create another ticket for the same gap', () => {
  const p = paths();
  const first = runGrowthLoop(p);
  const second = runGrowthLoop(p);
  assert.equal(second.ticket, first.ticket);
  assert.equal(fs.readdirSync(p.queueDir).length, 1);
});

test('the ticket uses the Jakarta day, not the UTC day', () => {
  const p = paths();
  const result = runGrowthLoop({ ...p, now: Date.parse('2026-11-28T20:00:00Z') });
  assert.match(String(result.ticket), /operator-to-operator-20261129-0300\.md/);
  const text = fs.readFileSync(String(result.ticket), 'utf8');
  assert.match(text, /not-before: 2026-11-29T00:00:00\+07:00/);
});
test('a finished research cycle immediately opens the next ticket', () => {
  const p = paths();
  const first = runGrowthLoop({ ...p, now: Date.parse('2026-11-29T00:00:00Z') });
  assert.ok(first.ticket);
  const again = runGrowthLoop({ ...p, now: Date.parse('2026-11-29T00:05:00Z') });
  assert.equal(again.ticket, first.ticket, 'no duplicate while one ticket is open');
  fs.writeFileSync(path.join(p.queueDir, 'operator-reply-20261129-0005.md'), `answered: ${path.basename(String(first.ticket))}\n`);
  const later = runGrowthLoop({ ...p, now: Date.parse('2026-11-29T00:06:00Z') });
  assert.notEqual(later.ticket, first.ticket, 'the next ticket opens as soon as the previous one is answered');
  assert.equal(fs.readdirSync(p.queueDir).filter((f) => /^operator-to-operator-/.test(f)).length, 2);
});
test('a generated research ticket requires an external internet source', () => {
  const p = paths();
  const result = runGrowthLoop(p);
  const text = fs.readFileSync(String(result.ticket), 'utf8');
  assert.match(text, /https:\/\/www\.nngroup\.com\/articles\/how-users-read-on-the-web\//);
  assert.equal(decideResearch(parseTicket(text), { prior: [], now: Date.parse('2026-11-29T00:00:00Z') }).verdict, 'run');
});
test('a generated ticket is published to main before a worker is created', () => {
  const p = paths();
  const result = runGrowthLoop(p);
  assert.ok(result.ticket);
  const commands = ticketPublishCommands('docs/agent-roles/queue/' + path.basename(String(result.ticket)), 'queue research');
  assert.equal(commands[0]?.[1]?.[0], 'add');
  assert.match(commands[1]?.[1]?.[2] ?? '', /queue research/);
  assert.match(commands[2]?.[1]?.[2] ?? '', /HEAD:main/);
});
test('the loop requires the worker to replace a stale question in the audit register', () => {
  const p = paths();
  const result = runGrowthLoop(p);
  const text = fs.readFileSync(String(result.ticket), 'utf8');
  assert.match(text, /agents\/shared\/audits\/register\.json/);
  assert.match(text, /next_question/);
});