// decisions.json -> local-install-agent-path-01
import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PRODUCTION_ENVIRONMENT, localEnvironment } from './environment.js';

export const ZIP_URL = `${PRODUCTION_ENVIRONMENT.updateBaseUrl}/download/navego.zip?for=chrome`;
export const SHA256_HEADER = 'x-opera-sha256';
export const UNPACKED_FOLDER = 'extension';

export function stageUnpackedArgs(zipPath: string, folder: string): string[] {
  return ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${folder}' -Force`];
}

export function unpackedLaunchArgs(extensionDir: string, profileDir?: string | null): string[] {
  const args: string[] = [];
  if (profileDir) args.push(`--user-data-dir=${profileDir}`);
  args.push('--no-first-run', '--no-default-browser-check', `--load-extension=${extensionDir}`);
  return args;
}

export function cdpLaunchArgs({ port, userDataDir }: { port: number; userDataDir: string }): string[] {
  return [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ];
}

export async function freePort(): Promise<number> {
  const { createServer } = await import('node:net');
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

export async function waitForBrowser(port: number, { timeoutMs = 20000, fetchImpl = globalThis.fetch }: { timeoutMs?: number; fetchImpl?: typeof fetch } = {}): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError = 'no answer';
  while (Date.now() < deadline) {
    try {
      const response = await fetchImpl(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
      lastError = `HTTP ${response.status}`;
    } catch (cause: unknown) {
      lastError = String((cause as Error)?.message ?? cause);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`the browser did not answer on port ${port}: ${lastError}`);
}

export async function waitForBrowserClosed(port: number, { timeoutMs = 10000, fetchImpl = globalThis.fetch }: { timeoutMs?: number; fetchImpl?: typeof fetch } = {}): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetchImpl(`http://127.0.0.1:${port}/json/version`);
      if (!response.ok) return true;
    } catch {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

export async function fetchVerifiedZip({ url = '', sha256Header = SHA256_HEADER, fetchImpl = globalThis.fetch, env = process.env }: { url?: string; sha256Header?: string; fetchImpl?: typeof fetch; env?: NodeJS.ProcessEnv } = {}): Promise<Buffer> {
  const target = url || `${localEnvironment(env).updateBaseUrl}/download/navego.zip?for=chrome`;
  const head = await fetchImpl(target, { method: 'HEAD' });
  if (!head?.ok) throw new Error(`HEAD ${target} answered ${head?.status ?? 'no response'}`);
  const expected = head.headers?.get?.(sha256Header);
  if (!expected) throw new Error(`HEAD ${target} carries no ${sha256Header} header`);
  const body = await fetchImpl(target, { method: 'GET' });
  if (!body?.ok) throw new Error(`GET ${target} answered ${body?.status ?? 'no response'}`);
  const bytes = Buffer.from(await body.arrayBuffer());
  const actual = crypto.createHash('sha256').update(bytes).digest('hex');
  if (actual.toLowerCase() !== String(expected).toLowerCase()) throw new Error(`sha256 mismatch: expected ${expected}, got ${actual}`);
  return bytes;
}

export function crxReadme(browser: unknown): string {
  const name = String(browser);
  return `Navego for ${name}

This folder keeps a verified copy of the extension build (navego.zip) in
case the browser cannot install it from the policy. To install manually:
extract navego.zip, then chrome://extensions (edge: edge://extensions,
brave: brave://extensions) -> Developer mode -> Load unpacked -> the extracted folder.

How the automatic install works: the browser reads HKCU\\Software\\Policies\\...\\ExtensionInstallForcelist,
finds the entry whose data names ${EXTENSION_ID}, fetches the update manifest, downloads the same build from the
update endpoint, installs it, and keeps it there. Deleting the policy entry removes your protection of it;
the installed copy stays until you remove it at chrome://extensions (edge: edge://extensions, brave: brave://extensions).

Uninstall: run \`navego uninstall\`. It removes exactly this extension's policy entries, nothing else.
Pairing: run \`navego auth\` to sign in, then open the extension and pair the device.
`;
}

export async function installCrxInto(root: string, browser: string, bytes: Uint8Array | Buffer, readme = crxReadme(browser)): Promise<{ folder: string; crx: string }> {
  if (!bytes || bytes.length === 0) {
    throw new Error('installCrxInto called with empty bytes; refusing to write');
  }
  const folder = path.join(root, browser.charAt(0).toUpperCase() + browser.slice(1));
  await mkdir(folder, { recursive: true });
  const crx = path.join(folder, 'navego.zip');
  await writeFile(crx, bytes);
  await writeFile(path.join(folder, 'README.txt'), readme);
  return { folder, crx };
}

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { detectBrowsers, resolveBrowserExe } from './browsers.js';
import { writeExtensionKey } from './registry.js';

const NON_WINDOWS = 'Navego installs its extension only into Windows browsers. On this platform, install from the Chrome Web Store or the Navego download page (https://navego.pages.dev/unduh).';

const NO_BROWSER = 'No Chrome, Brave, Edge or Chrome for Testing was found on this machine. Install one of them, or grab the signed build from https://navego.pages.dev/unduh.';



const defaultExec = (cmd: string, args: string[]): string => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

export interface InstallOptions {
  platform?: string;
  env?: NodeJS.ProcessEnv;
  exec?: (cmd: string, args: string[]) => string;
  fetchImpl?: typeof fetch;
  existsAt?: (path: string) => boolean;
  root?: string;
  print?: (message: string) => void;
  spawnImpl?: (cmd: string, args: string[], opts: import('node:child_process').SpawnOptions) => import('node:child_process').ChildProcess;
  profileDir?: string | null;
  launch?: boolean;
  agentInstall?: boolean;
  loadUnpacked?: (input: { port: number; path: string }) => Promise<{ loaded: boolean; id: string; name: string; version: string; error?: string }>;
  listExtensionsImpl?: typeof listExtensions;
  waitForBrowserImpl?: (port: number) => Promise<void>;
  freePortImpl?: () => Promise<number>;
}

export interface BrowserInstallRow {
  id: string;
  keyWritten: boolean;
  crx: 'written' | 'failed' | 'skipped';
  destination?: string | undefined;
  error?: string | undefined;
  staged?: string | undefined;
  launched?: string | undefined;
  installed?: string | undefined;
}

export async function install({
  platform = process.platform,
  env = process.env,
  exec = defaultExec,
  fetchImpl = globalThis.fetch,
  existsAt = fs.existsSync,
  root = env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'Navego') : path.join(os.homedir(), 'Navego'),
  print = () => {},
  spawnImpl = defaultSpawn,
  profileDir = null,
  launch = true,
  agentInstall = false,
  loadUnpacked,
  listExtensionsImpl = listExtensions,
  waitForBrowserImpl = waitForBrowser,
  freePortImpl = freePort,
}: InstallOptions = {}) {
  if (platform !== 'win32') return { ok: false, browsers: [], message: NON_WINDOWS.replace('https://navego.pages.dev', localEnvironment(env).siteOrigin) };
  const found = detectBrowsers({ platform: 'win32', exists: existsAt, env }).filter((entry) => ['chrome', 'brave', 'edge', 'chromeForTesting'].includes(entry.id));
  if (found.length === 0) return { ok: false, browsers: [], message: NO_BROWSER.replace('https://navego.pages.dev', localEnvironment(env).siteOrigin) };

  let reusePort: number | null = null;
  let reuseBrowser: string | null = null;
  if (agentInstall && launch) {
    const state = await readInstallState(root);
    if (state) {
      try {
        const installed = await listExtensionsImpl({ port: state.port, fetchImpl });
        const match = installed.find((entry) => entry.id === state.extensionId);
        if (match) {
          const message = `${match.name} ${match.version} (${match.id}) is already installed in the browser on port ${state.port}; nothing to do.`;
          print(message);
          return { ok: true, browsers: [], message };
        }
        reusePort = state.port;
        reuseBrowser = state.browser;
      } catch {
        reusePort = null;
      }
    }
  }

  const results: BrowserInstallRow[] = [];
  let agentDone = false;
  let agentAttempted = false;

  for (const browser of found) {
    const key = browser.id === 'chromeForTesting'
      ? { ok: false, error: 'the test binary reads no policy path; it runs with the unpacked build instead' }
      : writeExtensionKey({ vendor: browser.id, exec, env });

    let crx: 'written' | 'failed' = 'written';
    let error: string | undefined;
    let destination: string | undefined;
    let staged: string | undefined;
    let launched: string | undefined;
    let installed: string | undefined;
    try {
      const bytes = await fetchVerifiedZip({ fetchImpl, env });
      const written = await installCrxInto(root, browser.id, bytes);
      destination = written.folder;
      const unpacked = path.join(written.folder, UNPACKED_FOLDER);
      try {
        exec('powershell', stageUnpackedArgs(written.crx, unpacked));
        if (existsAt(path.join(unpacked, 'manifest.json'))) staged = unpacked;
      } catch {
        staged = undefined;
      }
      if (browser.id === 'chromeForTesting' && staged && !agentDone && launch) {
        const exe = resolveBrowserExe(browser, { platform: 'win32', env, exists: existsAt });
        if (exe) {
          spawnImpl(exe, unpackedLaunchArgs(staged, profileDir), { detached: true, stdio: 'ignore' });
          launched = exe;
        }
      }
      if (agentInstall && staged && !agentDone && launch) {
        const exe = resolveBrowserExe(browser, { platform: 'win32', env, exists: existsAt });
        if (exe) {
          const load = loadUnpacked ?? loadUnpackedExtension;
          const reuse = reusePort !== null && browser.id === reuseBrowser;
          const port = reuse && reusePort !== null ? reusePort : await freePortImpl();
          reusePort = null;
          const userDataDir = profileDir ?? path.join(root, 'profile');
          if (!reuse) spawnImpl(exe, cdpLaunchArgs({ port, userDataDir }), { detached: true, stdio: 'ignore' });
          agentAttempted = true;
          try {
            await waitForBrowserImpl(port);
            const answer = await load({ port, path: staged });
            if (answer.loaded) {
              installed = `${answer.name} ${answer.version} (${answer.id})`;
              launched = exe;
              agentDone = true;
              await writeInstallState(root, {
                browser: browser.id,
                exe,
                port,
                profileDir: userDataDir,
                extensionId: answer.id || EXTENSION_ID,
                version: answer.version,
                installedAt: new Date().toISOString()
              });
            } else {
              error = answer.error ?? 'the browser refused the extension over the debugging protocol';
            }
          } catch (cause: unknown) {
            error = String((cause as Error)?.message ?? cause);
          }
        }
      }
    } catch (caught: unknown) {
      crx = 'failed';
      error = String((caught as Error)?.message || caught);
    }
    if (!key.ok && browser.id !== 'chromeForTesting') {
      crx = 'failed';
      error = installed ? `${key.error}; the extension is installed over the debugging protocol anyway` : (error ? `${key.error}; ${error}` : key.error);
    }
    results.push({ id: browser.id, keyWritten: key.ok, crx, destination, staged, launched, installed, error });
    if (agentAttempted) break;
  }

  const ok = results.every((entry) => Boolean(entry.installed) || (entry.crx === 'written' && (entry.id === 'chromeForTesting' || entry.keyWritten)));
  const message = [
    ...results.map((entry) => {
      const parts: string[] = [];
      if (entry.crx === 'failed' && !entry.keyWritten) parts.push(`${entry.id}: policy entry not written (${entry.error})`);
      else if (entry.crx === 'failed') parts.push(`${entry.id}: the backup ZIP failed (${entry.error})`);
      else {
        parts.push(`${entry.id}: verified build at ${entry.destination}`);
        if (entry.staged) parts.push(`unpacked build at ${entry.staged}`);
        if (entry.keyWritten) parts.push('policy entry written');
      }
      if (entry.installed) parts.push(`installed ${entry.installed} over the debugging protocol with no clicks`);
      else if (entry.launched) parts.push(`started ${entry.launched} with the extension loaded and no clicks`);
      else if (entry.staged) parts.push(`start it with --load-extension="${entry.staged}"`);
      else if (entry.crx === 'written') parts.push('the unpacked build could not be staged, so only the policy path remains');
      if (entry.error && entry.crx === 'written') parts.push(entry.error);
      return parts.join('; ');
    }),
    'The bridge serves this machine\'s paired device at http://127.0.0.1:9451/pairing, so the extension pairs itself when it starts.'
  ].join('\n');
  print(message);
  return { ok, browsers: results, message };
}

import { existsSync } from 'node:fs';
import { rm, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { deleteExtensionKey } from './registry.js';
import { EXTENSION_ID, listExtensions, loadUnpackedExtension, uninstallExtension, closeBrowser } from './cdp-extensions.js';

export { EXTENSION_ID };

export interface AgentInstallState {
  browser: string;
  exe: string;
  port: number;
  profileDir: string;
  extensionId: string;
  version: string;
  installedAt: string;
}

export const installStateFile = (root: string): string => path.join(root, 'install-state.json');

export async function readInstallState(root: string): Promise<AgentInstallState | null> {
  try {
    const raw = JSON.parse(await readFile(installStateFile(root), 'utf8')) as Partial<AgentInstallState>;
    if (typeof raw.port !== 'number' || typeof raw.exe !== 'string') return null;
    return {
      browser: String(raw.browser ?? 'browser'),
      exe: raw.exe,
      port: raw.port,
      profileDir: String(raw.profileDir ?? ''),
      extensionId: String(raw.extensionId ?? EXTENSION_ID),
      version: String(raw.version ?? ''),
      installedAt: String(raw.installedAt ?? '')
    };
  } catch {
    return null;
  }
}

export async function writeInstallState(root: string, state: AgentInstallState): Promise<string> {
  const file = installStateFile(root);
  await mkdir(root, { recursive: true });
  await writeFile(file, JSON.stringify(state, null, 2));
  return file;
}

export const deviceFile = (home: string): string => path.join(home, '.navego', 'device.json');

const defaultSpawn = (cmd: string, args: string[], opts: import('node:child_process').SpawnOptions) => {
  const child = spawn(cmd, args, opts);
  child.unref();
  return child;
};

export interface UninstallOptions {
  env?: NodeJS.ProcessEnv;
  platform?: string;
  exec?: (cmd: string, args: string[]) => string;
  spawnImpl?: (cmd: string, args: string[], opts: import('node:child_process').SpawnOptions) => import('node:child_process').ChildProcess;
  root?: string;
  home?: string;
  keepPair?: boolean;
  print?: (message: string) => void;
  uninstallOverCdp?: (input: { port: number; id: string }) => Promise<{ removed: boolean; error?: string }>;
  closeBrowserImpl?: (input: { port: number }) => Promise<{ closed: boolean; error?: string }>;
  waitForClosedImpl?: (port: number) => Promise<boolean>;
}

export async function uninstall({
  env = process.env,
  platform = process.platform,
  exec = defaultExec,
  spawnImpl = defaultSpawn,
  root = env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'Navego') : path.join(os.homedir(), 'Navego'),
  home = env.NAVEGO_HOME || os.homedir(),
  keepPair = false,
  print = () => {},
  uninstallOverCdp = uninstallExtension,
  closeBrowserImpl = closeBrowser,
  waitForClosedImpl = waitForBrowserClosed,
}: UninstallOptions = {}) {
  const steps: Array<{ step: string; result: string }> = [];
  let policyRemoved = true;
  for (const vendor of ['chrome', 'brave', 'edge']) {
    const result = deleteExtensionKey({ vendor, exec });
    if (!result.ok) policyRemoved = false;
    steps.push({ step: `policy entry for ${vendor}`, result: result.ok ? `deleted ${result.deleted ?? 0} entr${(result.deleted ?? 0) === 1 ? 'y' : 'ies'}; the browser stops forcing it and will not reinstall it` : `not removed (${result.error})` });
  }
  steps.push({ step: 'chromeForTesting', result: 'not force-installed - no verified policy path for the test binary; use Load unpacked there' });

  const state = await readInstallState(root);
  let agentRemoved = false;
  if (!state) {
    steps.push({ step: 'extension in the browser this install started', result: 'not recorded - no install state was found, so nothing could be removed over the debugging protocol' });
  } else {
    const removal = await uninstallOverCdp({ port: state.port, id: state.extensionId });
    agentRemoved = removal.removed;
    steps.push({
      step: 'extension in the browser this install started',
      result: removal.removed
        ? `removed ${state.extensionId} from the browser on port ${state.port} with no click`
        : `not removed (${removal.error ?? 'the browser did not answer'})`
    });
    const closing = await closeBrowserImpl({ port: state.port });
    const gone = closing.closed ? await waitForClosedImpl(state.port) : false;
    steps.push({
      step: 'browser this install started',
      result: closing.closed
        ? (gone ? `closed the browser on port ${state.port}` : `asked the browser on port ${state.port} to close; it was still answering a moment later`)
        : `left running (${closing.error ?? 'the browser did not answer'})`
    });
    await rm(installStateFile(root), { force: true });
    steps.push({ step: 'install state', result: 'deleted' });
  }

  if (platform === 'win32') {
    let deleted = false;
    let failure = '';
    for (let attempt = 0; attempt < 3 && !deleted; attempt++) {
      try {
        if (!existsSync(root)) {
          deleted = true;
          steps.push({ step: 'Navego folder', result: 'not found' });
          break;
        }
        await rm(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
        deleted = true;
        steps.push({ step: 'Navego folder', result: `deleted ${root}` });
      } catch (error: unknown) {
        failure = String((error as Error)?.message ?? error);
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
    if (!deleted) {
      steps.push({ step: 'Navego folder', result: `could not delete: ${failure}` });
    }
  } else {
    steps.push({ step: 'Navego folder', result: 'not applicable (the folder is Windows-only)' });
  }
  const device = deviceFile(home);
  if (keepPair) {
    steps.push({ step: 'device pairing', result: 'kept (--keep-pair)' });
  } else if (existsSync(device)) {
    try {
      await rm(device, { force: true });
      steps.push({ step: 'device pairing', result: 'deleted' });
    } catch (error: unknown) {
      steps.push({ step: 'device pairing', result: `could not delete: ${String((error as Error)?.message ?? error)}` });
    }
  } else {
    steps.push({ step: 'device pairing', result: 'not found' });
  }




  const npmCommand = platform === 'win32' ? 'cmd.exe' : 'npm';
  const npmArgs = platform === 'win32'
    ? ['/d', '/s', '/c', 'npm', 'uninstall', '-g', 'navego', 'kemudi', 'navego-mcp']
    : ['uninstall', '-g', 'navego', 'kemudi', 'navego-mcp'];
  let spawnError = '';
  try {
    const child = spawnImpl(npmCommand, npmArgs, { detached: true, stdio: 'ignore' });
    spawnError = await new Promise<string>((resolve) => {
      if (typeof child.once !== 'function') { resolve(''); return; }
      child.once('error', (error: Error) => resolve(String(error.message)));
      child.once('spawn', () => resolve(''));
    });
  } catch (error: unknown) {
    spawnError = String((error as Error)?.message ?? error);
  }
  if (spawnError) {
    steps.push({ step: 'npm package', result: `could not start the removal (${spawnError}); run \`npm uninstall -g navego kemudi navego-mcp\` yourself` });
  } else {
    steps.push({ step: 'npm package', result: 'removal started in its own process (both names, new and legacy); it finishes after this command exits' });
  }
  const instructions = [
    policyRemoved
      ? 'The policy entries are gone; the browser no longer forces the extension.'
      : 'The policy entries could not be removed (the registry refused the write); the browser may still force the extension on a managed machine.',
    agentRemoved
      ? 'The extension this install put into the browser it started is removed over the debugging protocol, with no click, and that browser is closed.'
      : 'The extension in the browser this install started was not removed over the debugging protocol; it is still there until that browser is closed.',
    'A copy you loaded yourself in your everyday browser stays until you remove it: chrome://extensions, brave://extensions, edge://extensions -> Remove (Chrome for Testing: chrome://extensions in the testing browser).',
    'Copies installed the manual developer-mode way (Load unpacked) stay until you remove them the same way.',
  ].join('\n');
  const message = [...steps.map((entry) => `${entry.step}: ${entry.result}`), instructions].join('\n');
  print(message);
  return { ok: true, steps, message };
}




export async function installFromCli() {
  const report = await install({ agentInstall: true });
  if (report.message) process.stdout.write(report.message + '\n');
  if (report.ok) return 0;
  if (report.browsers.length === 0) return 0;
  return 1;
}

export async function uninstallFromCli({ keepPair = process.argv.includes('--keep-pair') }: { keepPair?: boolean } = {}) {
  const report = await uninstall({ keepPair });
  if (report.message) process.stdout.write(report.message + '\n');
  return 0;
}
