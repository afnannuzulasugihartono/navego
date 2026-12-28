import { execFileSync } from 'node:child_process';
import { PRODUCTION_ENVIRONMENT, localEnvironment } from './environment.js';

export const EXTENSION_ID = 'ofgemipoobcnbjkfanmofjbdonjapmgl';
export const UPDATE_URL = `${PRODUCTION_ENVIRONMENT.updateBaseUrl}/update.xml?id=${EXTENSION_ID}`;
const EXTENSION_PREFIX = `${EXTENSION_ID};`;



const policyKeys: Record<string, string> = {
  chrome: `HKCU\\Software\\Policies\\Google\\Chrome\\ExtensionInstallForcelist`,
  brave: `HKCU\\Software\\Policies\\BraveSoftware\\Brave-Browser\\ExtensionInstallForcelist`,
  edge: `HKCU\\Software\\Policies\\Microsoft\\Edge\\ExtensionInstallForcelist`,
};

type Exec = (cmd: string, args: string[]) => string;
const defaultExec: Exec = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

export interface ForcelistEntry { number: number; data: string; }



export function parseForcelistEntries(output: string): ForcelistEntry[] {
  const entries: ForcelistEntry[] = [];
  for (const line of String(output).split(/\r?\n/)) {
    if (!/^\s/.test(line)) continue;
    const trimmed = line.trim();
    const head = /^(\d+)/.exec(trimmed);
    if (!head) continue;
    const number = Number(head[1]);
    const rest = trimmed.slice(head[0].length).trimStart();
    if (!rest.startsWith('REG_SZ')) continue;
    const data = rest.slice(6).trim();
    if (Number.isFinite(number) && data) entries.push({ number, data });
  }
  return entries.sort((a, b) => a.number - b.number);
}

const isOurs = (data: string) => data.startsWith(EXTENSION_PREFIX);

function queryEntries(key: string, exec: Exec): ForcelistEntry[] {
  try {
    return parseForcelistEntries(exec('reg', ['query', key]));
  } catch {
    return [];
  }
}

export function writeExtensionKey({ vendor, exec = defaultExec, env = process.env }: { vendor: string; exec?: Exec; env?: NodeJS.ProcessEnv }): { ok: boolean; error?: string; value?: string } {
  const key = policyKeys[vendor];
  if (!key) return { ok: false, error: `unknown vendor: ${vendor}` };
  const value = `${EXTENSION_PREFIX}${localEnvironment(env).updateBaseUrl}/update.xml?id=${EXTENSION_ID}`;
  try {
    const entries = queryEntries(key, exec);
    const taken = new Set<number>();
    for (const entry of entries) {
      if (isOurs(entry.data)) {
        exec('reg', ['delete', key, '/v', String(entry.number), '/f']);
        continue;
      }
      taken.add(entry.number);
    }
    let number = 1;
    while (taken.has(number)) number++;
    exec('reg', ['add', key, '/v', String(number), '/t', 'REG_SZ', '/d', value, '/f']);
    return { ok: true, value: String(number) };
  } catch (error: unknown) {
    return { ok: false, error: String((error as Error)?.message || error) };
  }
}

export function deleteExtensionKey({ vendor, exec = defaultExec }: { vendor: string; exec?: Exec }): { ok: boolean; error?: string; deleted?: number } {
  const key = policyKeys[vendor];
  if (!key) return { ok: false, error: `unknown vendor: ${vendor}` };
  try {
    const entries = queryEntries(key, exec).filter((entry) => isOurs(entry.data));
    for (const entry of entries) exec('reg', ['delete', key, '/v', String(entry.number), '/f']);
    return { ok: true, deleted: entries.length };
  } catch (error: unknown) {
    return { ok: false, error: String((error as Error)?.message || error) };
  }
}
