// @last-edited: 2026-11-26 UTC+7.
// @title: agent-fleet dispatch - opens one lane session for the oldest ready ticket on a credential slot.
// @state: reads the queue and the credential roster, picks one ready ticket (money before measurement), writes the started marker with the ticket, the slot and the session title, and starts the lane session detached.
// @dependencies: node:fs, node:path, node:child_process, node:url, node:os, strict.

// The dispatcher is the fleet's one entry to a lane (docs/agent-roles/loop/README.md).
// The logic lives here, in the repository, where a test reads it, instead of in a one-line command inside the harness where nobody can change it.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readEvidence, readQueue, type Evidence, type QueueSnapshot, type TicketFile } from './watch.ts';
import { researchDispatchAllowed } from './research-gate.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));

export interface Slot {
  id: string;
  provider: string;
  model: string;
  preferredModel?: string;
  credential: string;
  session: string;
  serves: string[];
  status: string;
  runsLaneWorkers: boolean;
}

export interface Roster {
  version: number;
  slots: Slot[];
}

export const DEFAULT_MARKER_MINUTES = 120;

// A lane is busy while its session is still moving, and a slot is busy while it holds any session at all.
// The process table alone misses a session the service keeps alive after its launcher process is gone, and two sessions on one key is the request multiplication that ends in HTTP 429.

export const liveSessionFor = (evidence: Evidence, lane: string, now: number): boolean => {
  if (!evidence.sessions) return false;
  return evidence.sessions.some((session) => {
    if (!session.title.includes(`/${lane}-`)) return false;
    if (session.outcome) return false;
    return now - session.updatedMs <= evidence.staleMinutes * 60000;
  });
};

export const slotBusy = (slot: Slot, evidence: Evidence, now: number): boolean => {
  if (evidence.processLines?.some((line) => line.includes(`slot-${slot.id}/`))) return true;
  if (!evidence.sessions) return false;
  return evidence.sessions.some((session) => session.title.startsWith(`slot-${slot.id}/`)
    && !session.outcome
    && now - session.updatedMs <= evidence.staleMinutes * 60000);
};

// The register is the list of lanes that may be dispatched.
// A ticket addressed to a retired lane (the folded chief-executive lane, for one) must not open a session that no role file backs.

export const readActiveLanes = (file: string): Set<string> => {
  const register = JSON.parse(fs.readFileSync(file, 'utf8')) as { roles: Array<{ id: string; status: string }> };
  return new Set(register.roles.filter((role) => role.status === 'active').map((role) => role.id));
};

export const readRoster = (file: string): Roster =>
  JSON.parse(fs.readFileSync(file, 'utf8')) as Roster;

export const credentialPresent = (credential: string): boolean => {
  if (credential.startsWith('env:')) return Boolean(process.env[credential.slice(4)]);
  if (credential.startsWith('file:')) {
    const target = credential.slice(5).replace(/^~/, os.homedir());
    return fs.existsSync(target);
  }
  return false;
};

// Two slots that resolve to the same bytes are one key wearing two names, and two lanes on one key is the request multiplication that ends in HTTP 429.
// The credential is read to be hashed and is never printed, stored, or logged: only the first eight characters of its digest are (decisions.json -> docs-agent-roles-05).

export const resolveCredential = (credential: string): string | null => {
  if (credential.startsWith('env:')) return process.env[credential.slice(4)] ?? null;
  if (credential.startsWith('file:')) {
    const target = credential.slice(5).replace(/^~/, os.homedir());
    if (!fs.existsSync(target)) return null;
    return fs.readFileSync(target, 'utf8').trim();
  }
  return null;
};

export const digestOf = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('hex');

export interface CredentialCheck {
  ok: boolean;
  digestPrefix: string | null;
  collisionWith: string | null;
}

export const checkCredential = (roster: Roster, slotId: string): CredentialCheck => {
  const slot = roster.slots.find((candidate) => candidate.id === slotId);
  if (!slot) return { ok: false, digestPrefix: null, collisionWith: null };
  const own = resolveCredential(slot.credential);
  if (own === null) return { ok: false, digestPrefix: null, collisionWith: null };
  const ownDigest = digestOf(own);
  for (const other of roster.slots) {
    if (other.id === slotId) continue;
    const value = resolveCredential(other.credential);
    if (value === null) continue;
    if (digestOf(value) === ownDigest) {
      return { ok: false, digestPrefix: ownDigest.slice(0, 8), collisionWith: other.id };
    }
  }
  return { ok: true, digestPrefix: ownDigest.slice(0, 8), collisionWith: null };
};

const laneBusy = (snapshot: QueueSnapshot, lane: string, now: number, markerMinutes: number, evidence: Evidence): boolean =>
  snapshot.markers.some((marker) => !marker.released
    && marker.lane === lane
    && now - marker.startedMs < markerMinutes * 60000)
  // A detached launcher can outlive its session.
  // A finished session is the ground truth: a process line whose session already has an outcome must not hold the lane forever.
  || (evidence.processLines?.some((line) => {
    const marker = line.match(new RegExp(`lane-${lane}-(\\d{8}-\\d{4})`));
    if (!marker) return line.includes(`lane-${lane}-`);
    const stamp = marker[1] ?? '';
    const finished = evidence.sessions?.some((session) =>
      session.title.includes(`/${lane}-${stamp}`) && Boolean(session.outcome));
    return !finished;
  }) ?? false)
  || liveSessionFor(evidence, lane, now);

export const selectTicket = (
  snapshot: QueueSnapshot,
  now: number,
  markerMinutes = DEFAULT_MARKER_MINUTES,
  evidence: Evidence = { processLines: null, sessions: null, staleMinutes: 30, remoteAnswers: null },
  activeLanes: Set<string> | null = null,
): TicketFile | null => {
  const ready = snapshot.tickets.filter((ticket) => {
    if (activeLanes && !activeLanes.has(ticket.lane)) return false;
    if (ticket.blocked) return false;
    if (ticket.notBefore && ticket.notBefore > now) return false;
    if (ticket.supersededBy) return false;
    if (snapshot.replies.some((reply) => reply.answered === ticket.file)) return false;
    if (evidence.remoteAnswers?.has(ticket.file)) return false;
    return !laneBusy(snapshot, ticket.lane, now, markerMinutes, evidence);
  });
  const money = ready.filter((ticket) => ticket.class === 'money').sort((left, right) => left.stamp.localeCompare(right.stamp));
  if (money[0]) return money[0];
  const product = ready.filter((ticket) => ticket.class === 'product').sort((left, right) => left.stamp.localeCompare(right.stamp));
  if (product[0]) return product[0];
  const measurement = ready.filter((ticket) => ticket.class !== 'money' && ticket.class !== 'product').sort((left, right) => left.stamp.localeCompare(right.stamp));
  return measurement[0] ?? null;
};

export const buildPrompt = (ticket: TicketFile, stamp: string, ticketText?: string): string => [
  `Work the task ${ticket.file} from its contract and its exact ticket text, then do only what it asks. Do not read a role file: one worker follows the task contract, the first-use result and the grader, not a role description.`,
  ...(ticketText ? [
    `The ticket file may exist only in the manager's checkout and be absent from your worktree; here is its exact content. Work from this text and do not stop if the file is missing:`,
    '---',
    ticketText.trim(),
    '---'
  ] : []),
  'Work only inside your scope and the shared communication surface (the queue, docs/agent-roles/status.md, docs/proof/).',
  'Act first: send or write the thing the ticket asks for, then record it (docs/proof/<date>-' + ticket.lane + '.md and a reply artifact next to the ticket named ' + ticket.lane + '-reply-' + stamp + '.md whose text carries the line answered: ' + ticket.file + '), then refresh your line in docs/agent-roles/status.md.',
  'The reply also carries a requests section: what this lane wants another lane to do next, one line each. The manager turns every request into a ticket for the lane that owns it.',
  'Your job is the task contract: make the first screen or first-use result answer the five-second rubric at docs/five-second-rubric.md (price or primary result, click target or call, proof). The scope paths are permissions the harness enforces, not a question to reason about: write scratch files with the shell in C:/Users/ASUS/AppData/Local/Temp/opencode/, and keep repository changes inside your scope. Do not spend steps deciding where you may write.',
  'When the owner rule in docs/autonomy.md and a ticket text disagree, the owner rule wins; if the text you are asked to send misses what that rule requires, fix the text first and send the compliant one.',
  'A product ticket is complete only when a runtime file and its test changed; a reply that changes only documents is not shipped work unless the ticket explicitly says documentation is the deliverable. A product reply must carry a runtime: line naming the changed runtime file and a test: line naming the new or changed test; a reply without both does not close the ticket. The reply and proof files must be committed in the same pull request as the runtime change: an untracked reply is invisible to the queue, so another slot re-dispatches the same finished ticket.',
  'A review message is sent through scripts/dev/agent-fleet/message.ts with --kind report|review|approve, --from, --to, --ticket, --round and --text. Labels and the sender whitelist are enforced there; never post an unlabelled message to another session.',
  'When you drive the live site for verification, set localStorage.setItem(\'navego-own-check\', \'1\') in that browser first: the funnel then labels its events own, not visitor. Never count those events as a stranger.',
  'Ship it the way docs/autonomy.md says: npm test and npm run check, a pull request, and merge by gate.',
  'When the reply or ticket is written, run `node scripts/dev/agent-fleet/handoff.ts` immediately to dispatch the next ready lane. The next task starts from this handoff, not from the next clock tick; polling is only a safety net for a dead worker.',
  'Never claim money that did not move.',
  'Do not dispatch subagents: you are the only worker on this key, and a child session multiplies requests against the same 40 rpm limit.',
].join(' ');

export const stampOf = (now: number): string => {
  const iso = new Date(now).toISOString();
  return `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}-${iso.slice(11, 13)}${iso.slice(14, 16)}`;
};

export const opencodeCandidates = (): string[] => (process.platform === 'win32'
  ? [
    path.join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe'),
    'C:\\Program Files\\nodejs\\node_modules\\@opencode\\cli\\bin\\opencode.exe',
  ]
  : ['/usr/local/bin/opencode', '/usr/bin/opencode']);

export const opencodeExecutable = (): string | null => {
  for (const candidate of opencodeCandidates()) if (candidate && fs.existsSync(candidate)) return candidate;
  return null;
};

export const markerText = (ticket: TicketFile, slot: Slot, stamp: string, title: string): string => [
  `# ${ticket.lane} - started ${stamp}`,
  `Ticket: ${ticket.file}. Slot: ${slot.id}. Worker: ${title}.`,
  '',
].join('\n');

export const dispatchNote = (slot: Slot, ticket: TicketFile, stamp: string, title: string, logDir: string, digestPrefix: string | null): string => [
  `# Dispatch ${stamp}`,
  '',
  `- slot: ${slot.id} (provider ${slot.provider}, model ${slot.model})`,
  `- lane: ${ticket.lane}`,
  `- ticket: ${ticket.file}`,
  `- session title: ${title} (listed by: opencode session list)`,
  `- credential digest: ${digestPrefix ?? 'unavailable'} (first eight characters of the SHA-256 of this slot's key; the key itself is never printed)`,
  `- worker log: ${logDir}`,
  '',
  'The session is not archived, so it can be watched and exported while it runs; it holds its own credential, its own session and its own worktree.',
  '',
].join('\n');

export interface DispatchPlan {
  slot: string;
  lane: string;
  ticket: string;
  digestPrefix: string | null;
  command: string;
}

// The personal free model is tried first; the slot's own keyed model is the fallback when that session stops.

export const fallbackModels = (slot: Slot): string[] => {
  const primary = slot.preferredModel ?? slot.model;
  return primary === slot.model ? [primary] : [primary, slot.model];
};

export const planDispatch = (
  slot: Slot,
  ticket: TicketFile,
  stamp: string,
  digestPrefix: string | null,
  cli: string,
  ticketText?: string,
): DispatchPlan => {
  const title = `slot-${slot.id}/${ticket.lane}-${stamp}`;
  const worktree = `lane-${ticket.lane}-${stamp}`;
  const args = [
    'run',
    '--model', slot.preferredModel ?? slot.model,
    '--agent', ticket.lane,
    '--worktree', worktree,
    '--title', title,
    '--format', 'json',
    '--auto', buildPrompt(ticket, stamp, ticketText),
  ];
  return {
    slot: slot.id,
    lane: ticket.lane,
    ticket: ticket.file,
    digestPrefix,
    command: [cli, ...args].join(' '),
  };
};

// A research ticket must pass the deterministic gate before a model session is opened; the gate itself is tested in research-gate.test.ts.

export const dispatch = async (options: {
  slot: Slot;
  snapshot: QueueSnapshot;
  queueDir: string;
  now: number;
  repoRoot: string;
  evidence?: Evidence;
  digestPrefix?: string | null;
  dryRun?: boolean;
  activeLanes?: Set<string> | null;
}): Promise<{ title: string; pid: number | undefined; stamp: string; plan: DispatchPlan } | null> => {
  const {
    slot, snapshot, queueDir, now, repoRoot,
    evidence = { processLines: null, sessions: null, staleMinutes: 30, remoteAnswers: null },
    digestPrefix = null,
    dryRun = false,
    activeLanes = null,
  } = options;
  if (slotBusy(slot, evidence, now)) return null;
  const ticket = selectTicket(snapshot, now, DEFAULT_MARKER_MINUTES, evidence, activeLanes);
  if (!ticket) return null;
  if (!researchDispatchAllowed(ticket.file, queueDir, path.join(repoRoot, 'agents/shared/findings'))) return null;
  // The dry run describes the command it would run, so it prints the plan even where the CLI is not installed; a real dispatch needs the binary.
  const cli = dryRun ? (opencodeCandidates()[0] ?? 'opencode') : opencodeExecutable();
  if (!cli) return null;
  const stamp = stampOf(now);
  const ticketText = fs.readFileSync(path.join(queueDir, ticket.file), 'utf8');
  const plan = planDispatch(slot, ticket, stamp, digestPrefix, cli, ticketText);
  if (dryRun) return { title: `slot-${slot.id}/${ticket.lane}-${stamp}`, pid: undefined, stamp, plan };
  const title = `slot-${slot.id}/${ticket.lane}-${stamp}`;
  const worktree = `lane-${ticket.lane}-${stamp}`;
  const logDir = path.join(os.tmpdir(), 'opencode', 'lane-logs');
  fs.mkdirSync(logDir, { recursive: true });
  const out = fs.openSync(path.join(logDir, `${stamp}-${ticket.lane}.out`), 'a');
  const err = fs.openSync(path.join(logDir, `${stamp}-${ticket.lane}.err`), 'a');
  const child = spawn(process.execPath, [
    fileURLToPath(new URL('./run-lane.ts', import.meta.url)),
    '--models', fallbackModels(slot).join(','),
    '--cli', cli,
    '--',
    '--agent', ticket.lane,
    '--worktree', worktree,
    '--title', title,
    '--format', 'json',
    '--auto', buildPrompt(ticket, stamp, ticketText),
  ], { cwd: repoRoot, detached: true, stdio: ['ignore', out, err], windowsHide: true });
  child.unref();
  fs.writeFileSync(path.join(queueDir, `${ticket.lane}-started-${stamp}.md`), markerText(ticket, slot, stamp, title));
  fs.writeFileSync(path.join(repoRoot, 'docs', 'proof', `${stamp}-dispatch-${slot.id}.md`), dispatchNote(slot, ticket, stamp, title, logDir, digestPrefix));
  return { title, pid: child.pid, stamp, plan };
};

const usage = (): void => {
  console.error('usage: node scripts/dev/agent-fleet/dispatch.ts --slot <slot-id> [--dry-run] [--queue <dir>] [--roster <file>]');
  console.error('--dry-run prints the plan (slot, lane, ticket, credential digest prefix, command) and writes nothing.');
};

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const flagValue = (flag: string): string | undefined => {
    const at = args.indexOf(flag);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const slotAt = args.indexOf('--slot');
  const slotId = slotAt >= 0 ? args[slotAt + 1] : undefined;
  if (!slotId) {
    usage();
    process.exitCode = 2;
    return;
  }
  if (!fs.existsSync(path.join(root, 'scripts/verify/role-scope.ts'))) {
    console.log('SCOPE_GATE_PENDING');
    return;
  }
  const roster = readRoster(flagValue('--roster') ?? path.join(root, 'docs/agent-roles/keys.json'));
  const slot = roster.slots.find((candidate) => candidate.id === slotId);
  if (!slot) {
    console.log('NO_SLOT');
    return;
  }
  if (!slot.runsLaneWorkers) {
    console.log('SLOT_DOES_NOT_RUN_LANES');
    return;
  }
  if (!credentialPresent(slot.credential)) {
    console.log('CREDENTIAL_MISSING');
    return;
  }
  if (slot.status !== 'ready') {
    console.log(`slot ${slot.id} says ${slot.status} in the roster but its credential is there; dispatching`);
  }
  const credential = checkCredential(roster, slot.id);
  if (!credential.ok && credential.collisionWith) {
    console.error(`credential collision: slot ${slot.id} and slot ${credential.collisionWith} resolve to the same key (digest ${credential.digestPrefix}); refusing the run`);
    process.exitCode = 1;
    return;
  }
  if (!credential.ok) {
    console.log('CREDENTIAL_UNREADABLE');
    return;
  }
  const queueDir = flagValue('--queue') ?? path.join(root, 'docs/agent-roles/queue');
  const snapshot = readQueue(queueDir);
  const evidence = await readEvidence();
  const activeLanes = readActiveLanes(flagValue('--register') ?? path.join(root, 'docs/agent-roles/registry.json'));
  const retired = [...new Set(snapshot.tickets.filter((ticket) => !activeLanes.has(ticket.lane)).map((ticket) => ticket.lane))];
  if (retired.length > 0) console.log(`unregistered lanes: ${retired.join(', ')}`);
  const dryRun = args.includes('--dry-run');
  const started = await dispatch({
    slot,
    snapshot,
    queueDir,
    now: Date.now(),
    repoRoot: root,
    evidence,
    digestPrefix: credential.digestPrefix,
    dryRun,
    activeLanes,
  });
  if (!started) {
    console.log(slotBusy(slot, evidence, Date.now()) ? 'SLOT_BUSY' : 'NO_READY_TICKET');
    return;
  }
  if (dryRun) {
    console.log(`slot: ${started.plan.slot}`);
    console.log(`lane: ${started.plan.lane}`);
    console.log(`ticket: ${started.plan.ticket}`);
    console.log(`credential digest: ${started.plan.digestPrefix ?? 'unavailable'}`);
    console.log(`command: ${started.plan.command}`);
    return;
  }
  console.log(`dispatched ${started.title} (pid ${started.pid ?? '?'})`);
};

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) void main();
