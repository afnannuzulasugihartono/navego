// decisions.json -> local-oauth-session-state-01



















import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PRODUCTION_ENVIRONMENT, localEnvironment } from './environment.js';

export const HOSTED_MCP_URL = PRODUCTION_ENVIRONMENT.hostedMcpUrl;
const REDIRECT_PORT = 19876;
const REDIRECT_PATH = '/mcp/oauth/callback';
const REDIRECT_URI = `http://127.0.0.1:${REDIRECT_PORT}${REDIRECT_PATH}`;
const SCOPE = 'openid email offline_access';

const CALLBACK_TIMEOUT_MS = 180000;
const SKEW_MS = 60000;



interface StoredToken {
  access_token: string;
  refresh_token?: string | null;
  token_type?: string;
  scope?: string;
  expires_at?: number;
  [key: string]: unknown;
}

const b64url = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url');

export function configDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.NAVEGO_MCP_CONFIG_HOME) return String(env.NAVEGO_MCP_CONFIG_HOME);
  const home = os.homedir();
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'navego');
  }
  return path.join(home, '.config', 'navego');
}

export function tokenPath(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(configDir(env), 'token.json');
}

export function readStoredToken(env: NodeJS.ProcessEnv = process.env): StoredToken | null {
  try {
    const raw = fs.readFileSync(tokenPath(env), 'utf8');
    const token = JSON.parse(raw) as StoredToken;
    return typeof token?.access_token === 'string' && token.access_token ? token : null;
  } catch {
    return null;
  }
}

function writeStoredToken(token: StoredToken, env: NodeJS.ProcessEnv = process.env): string {
  const dir = configDir(env);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = tokenPath(env);
  fs.writeFileSync(file, `${JSON.stringify(token, null, 2)}\n`, { mode: 0o600 });
  return file;
}

export function authorizeUrl(verifier: string, state: string, env: NodeJS.ProcessEnv = process.env): string {
  const config = localEnvironment(env);
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const query = new URLSearchParams({
    client_id: config.oauthClientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256'
  });
  return `${config.authorizeUrl}?${query.toString()}`;
}

function personalBrowserCommand(url: string): { command: string; args: string[] } {
  if (process.platform === 'win32') return { command: 'cmd', args: ['/d', '/s', '/c', 'start', '', url] };
  if (process.platform === 'darwin') return { command: 'open', args: [url] };
  return { command: 'xdg-open', args: [url] };
}

export function openBrowser(url: string, runner: typeof spawn = spawn): import('node:child_process').ChildProcess {
  const { command, args } = personalBrowserCommand(url);
  const child = runner(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  if (typeof child.unref === 'function') child.unref();
  return child;
}

export function waitForCode({ url, state, open, port = REDIRECT_PORT, timeoutMs = CALLBACK_TIMEOUT_MS, onListening }: {
  url: string;
  state: string;
  open: (url: string) => unknown;
  port?: number;
  timeoutMs?: number;
  onListening?: (port: number) => void;
}): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    const done = (error: unknown, value?: string) => {
      server.close();
      if (error) reject(error instanceof Error ? error : new Error(String(error))); else resolve(value ?? '');
    };
    const timer = setTimeout(() => done(new Error('no sign-in completed within three minutes')), timeoutMs);
    server.on('request', (req: http.IncomingMessage, res: http.ServerResponse) => {
      const asked = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (asked.pathname !== REDIRECT_PATH) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found\n');
        return;
      }
      const code = asked.searchParams.get('code');
      const got = asked.searchParams.get('state');

      if (!code || got !== state) {
        res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<h1>Sign-in did not match the request.</h1>');
        return;
      }
      clearTimeout(timer);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<h1>Navego is signed in.</h1><p>You can close this window.</p>');
      done(null, code);
    });
    server.on('error', (error: Error) => {
      clearTimeout(timer);
      done(new Error(`the sign-in callback could not listen on ${port}: ${error.message}`));
    });
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      if (onListening && address && typeof address === 'object') onListening(address.port);
      const opened = open(url);
      if (opened instanceof Promise) opened.catch(() => {});
    });
  });
}

export async function exchangeCode({ code, verifier, fetchImpl = fetch, env = process.env }: { code: string; verifier: string; fetchImpl?: typeof fetch; env?: NodeJS.ProcessEnv }): Promise<StoredToken> {
  const config = localEnvironment(env);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.oauthClientId,
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier
  });
  const response = await fetchImpl(config.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(15000)
  });
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new Error(String(payload?.error_description ?? payload?.error ?? `the sign-in exchange failed (${response.status})`));
  return persistentToken(payload);
}

export async function refreshAccessToken(refreshToken: string, fetchImpl: typeof fetch = fetch, env: NodeJS.ProcessEnv = process.env): Promise<StoredToken> {
  const config = localEnvironment(env);
  const body = new URLSearchParams({ grant_type: 'refresh_token', client_id: config.oauthClientId, refresh_token: refreshToken });
  const response = await fetchImpl(config.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(15000)
  });
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new Error(String(payload?.error_description ?? payload?.error ?? `the refresh failed (${response.status})`));
  return persistentToken(payload, refreshToken);
}

function persistentToken(payload: Record<string, unknown>, previousRefresh: unknown = null): StoredToken {
  const access = String(payload?.access_token ?? '');
  if (!access) throw new Error('the server answered without an access token');
  const expiresIn = Number(payload?.expires_in) > 0 ? Number(payload.expires_in) : 3600;
  return {
    access_token: access,
    refresh_token: payload?.refresh_token ? String(payload.refresh_token) : (previousRefresh === null || previousRefresh === undefined ? null : String(previousRefresh)),
    token_type: String(payload?.token_type ?? 'bearer'),
    scope: String(payload?.scope ?? SCOPE),
    expires_at: Date.now() + expiresIn * 1000
  };
}




export interface CloudSession {
  live: boolean;
  renewable: boolean;
  signedIn: boolean;
  expiresAt: number | null;
}

export function cloudSession(stored: StoredToken | null, now: () => number = () => Date.now()): CloudSession {
  if (!stored) return { live: false, renewable: false, signedIn: false, expiresAt: null };
  const rawExpiry: unknown = stored.expires_at;
  const parsed = typeof rawExpiry === 'number' ? rawExpiry : Number(rawExpiry);
  const expiresAt = rawExpiry === null || rawExpiry === undefined || !Number.isFinite(parsed) ? null : parsed;
  const live = expiresAt !== null && expiresAt > now() + SKEW_MS;
  const renewable = typeof stored.refresh_token === 'string' && stored.refresh_token.trim() !== '';
  return { live, renewable, signedIn: live || renewable, expiresAt };
}

export async function accessToken({ env = process.env, fetchImpl = fetch, now = () => Date.now() }: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch; now?: () => number } = {}): Promise<string | null> {
  if (String(env.NAVEGO_MCP_TOKEN ?? '').trim()) return String(env.NAVEGO_MCP_TOKEN).trim();
  const stored = readStoredToken(env);
  if (!stored) return null;
  const session = cloudSession(stored, now);
  if (session.live) return stored.access_token;
  if (!session.renewable) return null;
  const refreshed = await refreshAccessToken(String(stored.refresh_token ?? ''), fetchImpl, env).catch(() => null);
  if (!refreshed) return null;
  writeStoredToken(refreshed, env);
  return refreshed.access_token;
}



export async function login({ env = process.env, fetchImpl = fetch, open = openBrowser, write = writeStoredToken }: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch; open?: (url: string) => unknown; write?: (token: StoredToken, env?: NodeJS.ProcessEnv) => string } = {}) {
  const verifier = b64url(crypto.randomBytes(32));
  const state = b64url(crypto.randomBytes(16));
  const url = authorizeUrl(verifier, state, env);
  const code = await waitForCode({ url, state, open });
  const token = await exchangeCode({ code, verifier, fetchImpl, env });
  const file = write(token, env);
  return { ok: true, file, scope: token.scope, expiresAt: token.expires_at };
}

export function loginInstructions(env: NodeJS.ProcessEnv = process.env): string {
  const config = localEnvironment(env);
  return [
    'No Navego token yet. Sign in once with a browser:',
    '  navego auth',
    '',
    'which opens this URL and stores the token beside this install:',
    `  ${config.authorizeUrl}?client_id=${config.oauthClientId}&redirect_uri=${REDIRECT_URI}&response_type=code&scope=${encodeURIComponent(SCOPE)}`,
    '',
    'On a machine without a browser, set NAVEGO_MCP_TOKEN instead.'
  ].join('\n');
}
