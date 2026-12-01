









import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TOKEN_FILE = path.join(os.homedir(), '.navego', 'bridge-token');

let cached: string | null = null;

export function resolveBridgeToken() {
  if (cached) return cached;
  if (process.env.NAVEGO_BRIDGE_TOKEN) {
    cached = process.env.NAVEGO_BRIDGE_TOKEN;
    return cached;
  }
  try {
    const stored = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
    if (stored) {
      cached = stored;
      return cached;
    }
  } catch {
  }
  const token = randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true, mode: 0o700 });
    fs.writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  } catch {
  }
  cached = token;
  return cached;
}

export function header() {
  return { 'x-opera-bridge-token': resolveBridgeToken() };
}
