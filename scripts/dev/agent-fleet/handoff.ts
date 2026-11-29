// @last-edited: 2026-11-28 UTC+7.
// @title: handoff - dispatch the next ready lane immediately after a ticket or reply is written.
// @state: no clock wait; the completion of one task is the trigger for the next.
// @dependencies: node:fs, node:path, node:url, ./dispatch.ts, ./watch.ts, strict.

// Polling remains a safety net for a worker that died.
// Normal work moves by handoff, not by waiting for :25/:35/:45.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch, readActiveLanes, readRoster } from './dispatch.ts';
import { readEvidence, readQueue } from './watch.ts';
import { validateContract } from './task-contract.ts';

const invokedDirectly = process.argv[1] ? import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href : false;

if (invokedDirectly) {
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const queueDir = path.join(root, 'docs/agent-roles/queue');
  const roster = readRoster(path.join(root, 'docs/agent-roles/keys.json'));
  const active = readActiveLanes(path.join(root, 'docs/agent-roles/registry.json'));
  const snapshot = readQueue(queueDir);
  const now = Date.now();
  const contractPath = path.join(queueDir, 'task-contract.json');
  const contractFile = fs.existsSync(contractPath) ? JSON.parse(fs.readFileSync(contractPath, 'utf8')) as unknown : null;
  const contractCheck = contractFile ? validateContract(contractFile) : { ok: true, reasons: ['no contract file'] };
  if (!contractCheck.ok) {
    console.log(JSON.stringify({ started: [], reason: 'invalid task contract', reasons: contractCheck.reasons, openTickets: snapshot.tickets.length, time: new Date(now).toISOString() }, null, 2));
    process.exitCode = 1;
  }
  const evidence = await readEvidence();
  const started: string[] = [];
  const claimed = new Set<string>();
  // The marker is one file per lane and dispatch minute, so two slots that start the same lane in one cycle overwrite each other and the watchdog can see only the last.
  // One lane starts one ticket per cycle; the next waits for the first worker's handoff or the next tick.
  const claimedLanes = new Set<string>();
  if (contractCheck.ok) {
  for (const slot of roster.slots) {
    if (!slot.runsLaneWorkers || slot.status !== 'ready' || active.size === 0) continue;
    const available = { ...snapshot, tickets: snapshot.tickets.filter((ticket) => !claimed.has(ticket.file) && !claimedLanes.has(ticket.lane)) };
    const result = await dispatch({ slot, snapshot: available, queueDir, now, repoRoot: root, evidence, activeLanes: active });
    if (result) {
      claimed.add(result.plan.ticket);
      claimedLanes.add(result.plan.lane);
      started.push(`${slot.id}: ${result.title}`);
    }
  }
  }
  console.log(JSON.stringify({ started, openTickets: snapshot.tickets.length, time: new Date(now).toISOString() }, null, 2));
  if (!fs.existsSync(queueDir)) process.exitCode = 1;
}
