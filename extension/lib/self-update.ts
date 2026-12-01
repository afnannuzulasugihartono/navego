















import { readZip } from './zip-read.js';
import { UPDATE_BASE_URL } from './endpoints.js';

export interface BuildWritableStream {
  write(chunk: Uint8Array): Promise<void>;
  close(): Promise<void>;
}

export interface BuildWritableFileHandle {
  createWritable(): Promise<BuildWritableStream>;
}

export interface BuildFolderHandle {
  getDirectoryHandle(name: string, options?: { create?: boolean | undefined }): Promise<BuildFolderHandle>;
  getFileHandle(name: string, options?: { create?: boolean | undefined }): Promise<BuildWritableFileHandle>;
}

export const newerThan = (installed: string | undefined, served: string | undefined) => {
  const a = String(installed || '').split('.').map((part) => Number(part) || 0);
  const b = String(served || '').split('.').map((part) => Number(part) || 0);
  for (let index = 0; index < 3; index += 1) {
    if ((b[index] || 0) !== (a[index] || 0)) return (b[index] || 0) > (a[index] || 0);
  }
  return false;
};






const NO_STORE_HEAD = { method: 'HEAD', cache: 'no-store' as const };
const NO_STORE = { method: 'GET', cache: 'no-store' as const };

export async function servedVersion(fetchImpl: typeof fetch = fetch) {
  try {
    const response = await fetchImpl(`${UPDATE_BASE_URL}/download/navego.zip`, NO_STORE_HEAD);
    if (!response.ok) return null;
    const version = String(response.headers?.get('x-opera-version') ?? '').trim();
    return /^\d+\.\d+\.\d+$/.test(version) ? version : null;
  } catch {
    return null;
  }
}

const manifestOf = (entries: ReadonlyArray<{ name: string; bytes: Uint8Array }> | undefined) => {
  const entry = (entries ?? []).find((item) => item.name === 'manifest.json');
  if (!entry) return null;
  try {
    return JSON.parse(new TextDecoder().decode(entry.bytes));
  } catch {
    return null;
  }
};

const isSafePath = (name: string) => {
  const parts = String(name ?? '').split('/').filter(Boolean);
  if (!parts.length) return false;
  return !parts.includes('..');
};

async function writeBuild(folder: BuildFolderHandle, entries: ReadonlyArray<{ name: string; bytes: Uint8Array }>) {
  for (const entry of entries ?? []) {
    if (entry.name.endsWith('/')) continue;
    if (!isSafePath(entry.name)) throw new Error('the build carries a path outside the folder');
    const parts = entry.name.split('/').filter(Boolean);
    const fileName = parts.at(-1);
    if (!fileName) continue;
    let place = folder;
    for (const part of parts.slice(0, -1)) {
      place = await place.getDirectoryHandle(part, { create: true });
    }
    const handle = await place.getFileHandle(fileName, { create: true });
    const writable = await handle.createWritable();

    const payload = new Uint8Array(entry.bytes.length);
    payload.set(entry.bytes);
    await writable.write(payload);
    await writable.close();
  }
  return true;
}





const ACCEPTED_MANIFEST_NAMES = ['Navego', 'Opera Agent'];

export async function applyBuild({ folder, installedVersion, fetchImpl = fetch }: { folder?: BuildFolderHandle | undefined; installedVersion?: string | undefined; fetchImpl?: typeof fetch }) {
  if (!folder) return { ok: false, reason: 'no-folder' };
  const served = await servedVersion(fetchImpl);
  if (served && !newerThan(installedVersion, served)) {
    return { ok: true, changed: false, version: served };
  }

  const response = await fetchImpl(`${UPDATE_BASE_URL}/download/navego.zip`, NO_STORE);
  if (!response.ok) return { ok: false, reason: 'download-failed' };
  const entries = await readZip(new Uint8Array(await response.arrayBuffer()));

  const manifest = manifestOf(entries);
  if (!manifest || !ACCEPTED_MANIFEST_NAMES.includes(String(manifest.name ?? ''))) return { ok: false, reason: 'not-ours' };
  if (!newerThan(installedVersion, String(manifest.version ?? ''))) {
    return { ok: true, changed: false, version: manifest.version ?? installedVersion };
  }
  await writeBuild(folder, entries);
  return { ok: true, changed: true, version: String(manifest.version) };
}
