import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

import { localEnvironment } from './environment.js';

const DEVICE_FILE = path.join(os.homedir(), '.navego', 'device.json');

export interface WalletCallOptions {
  home?: string | null;
  billingUrl?: string;
  fetchImpl?: typeof fetch;
  device?: { deviceName: string; token: string } | null;
}

function devicePath(home: string | null) {
  return home ? path.join(home, '.navego', 'device.json') : DEVICE_FILE;
}

export function readDevice({ home = null }: { home?: string | null } = {}): { deviceName: string; token: string } | null {
  try {
    const raw = JSON.parse(fs.readFileSync(devicePath(home), 'utf8'));
    if (typeof raw?.deviceName !== 'string' || typeof raw?.token !== 'string') return null;
    if (!/^[a-f0-9]{64}$/i.test(raw.token)) return null;
    return { deviceName: raw.deviceName, token: raw.token };
  } catch {
    return null;
  }
}





export function saveDevice({ deviceName, token }: { deviceName: string; token: string }, { home = null }: { home?: string | null } = {}): string {
  const file = devicePath(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ deviceName, token }, null, 2), { mode: 0o600 });
  return file;
}





export async function pairDevice({ code, deviceName, home = null, bridgeUrl = '', fetchImpl = fetch, version = '0.0.0' }: { code?: unknown; deviceName?: string; home?: string | null; bridgeUrl?: string; fetchImpl?: typeof fetch; version?: string | undefined }) {
  const name = String(deviceName || '').trim();
  if (!name) throw new Error('a device name is required: it is the name the dashboard will show');
  const token = randomBytes(32).toString('hex');
  const response = await fetchImpl(bridgeUrl || localEnvironment().bridgeUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'pair', code: String(code || '').trim(), token, deviceName: name, extensionVersion: version, protocolVersion: 1 })
  });
  const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok || answer?.ok !== true) {
    throw new Error(String(answer?.error ?? '') || `the pairing was refused (${response.status})`);
  }
  saveDevice({ deviceName: name, token }, { home });
  return { deviceName: name, deviceId: answer.deviceId ?? null };
}

async function call(action: string, body: Record<string, unknown> = {}, { home = null, billingUrl = '', fetchImpl = fetch, device = null }: WalletCallOptions = {}): Promise<Record<string, unknown>> {
  const held = device || readDevice({ home });
  if (!held) throw new Error('this machine is not paired: run pair with the code from the dashboard');
  const response = await fetchImpl(billingUrl || localEnvironment().billingUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action, ...body, device_name: held.deviceName, device_token: held.token })
  });
  const answer = await response.json().catch(() => ({ ok: false, why: `the server answered ${response.status} with no body` })) as Record<string, unknown> & { ok?: boolean };
  return { status: response.status, ...answer };
}

export function walletBalance(options?: WalletCallOptions) {
  return call('wallet-balance', {}, options);
}

export function walletQuote(plan: Record<string, unknown>, options?: WalletCallOptions) {
  return call('wallet-quote', { plan }, options);
}

export function walletTopUp(options?: WalletCallOptions) {
  return call('wallet-deposit', {}, options);
}

export function taskReserve(plan: Record<string, unknown>, options?: WalletCallOptions) {
  return call('task-reserve', { plan }, options);
}

export function taskSettle({ reservationId, artifactHash, actionsActual = null }: { reservationId: string; artifactHash: string; actionsActual?: number | null }, options?: WalletCallOptions) {
  return call('task-settle', {
    reservation_id: reservationId,
    artifact_hash: artifactHash,
    actions_actual: actionsActual
  }, options);
}

export function taskRefund({ reservationId, reason = null }: { reservationId: string; reason?: string | null | undefined }, options?: WalletCallOptions) {
  return call('task-refund', { reservation_id: reservationId, reason }, options);
}
