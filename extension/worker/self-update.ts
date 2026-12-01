













import { applyBuild, newerThan, servedVersion } from '../lib/self-update.js';
import type { BuildFolderHandle } from '../lib/self-update.js';
import { t, applyI18n } from '../lib/i18n.js';
import type { I18nRoot } from '../lib/i18n.js';
import { isRecord } from '../lib/guards.js';

const DB_NAME = 'navego-self-update';
const STORE_NAME = 'handles';
const FOLDER_KEY = 'extension-folder';
const UPDATE_ALARM = 'navego-self-update';
const UPDATE_ALARM_MINUTES = 30;

type PermissionState = 'granted' | 'denied' | 'prompt';

type IDBTransactionMode = 'readonly' | 'readwrite';

interface IDBRequest<T> {
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
  readonly result: T;
  readonly error: unknown;
}

interface IDBOpenDatabaseRequest extends IDBRequest<IDBDatabase> {
  onupgradeneeded: (() => void) | null;
}

interface IDBObjectStore {
  get(key: string): IDBRequest<unknown>;
  put(value: unknown, key: string): IDBRequest<unknown>;
  delete(key: string): IDBRequest<unknown>;
}

interface IDBDatabase {
  createObjectStore(name: string): IDBObjectStore;
  transaction(storeName: string, mode: IDBTransactionMode): { objectStore(name: string): IDBObjectStore };
  close(): void;
}

declare const indexedDB: { open(name: string, version?: number): IDBOpenDatabaseRequest };

interface PageNode {
  hidden: boolean;
  disabled: boolean;
  textContent: string | null;
  readonly dataset: Record<string, string | undefined>;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  addEventListener(type: string, listener: () => void | Promise<void>): void;
}

interface PageDocument extends I18nRoot {
  getElementById(id: string): PageNode | null;
}

declare const document: PageDocument;

interface PermissionedDirectoryHandle extends BuildFolderHandle {
  readonly name: string;
  queryPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
  requestPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
}

type DirectoryPicker = (options?: { mode?: 'read' | 'readwrite' | undefined; id?: string | undefined }) => Promise<PermissionedDirectoryHandle>;

interface ApplyOutcome {
  ok: boolean;
  changed?: boolean | undefined;
  version?: string | undefined;
  reason?: string | null | undefined;
}

const isDirectoryHandle = (value: unknown): value is PermissionedDirectoryHandle =>
  isRecord(value)
  && value.kind === 'directory'
  && typeof value.name === 'string'
  && typeof value.getDirectoryHandle === 'function'
  && typeof value.getFileHandle === 'function'
  && typeof value.queryPermission === 'function';

const openDatabase = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const withStore = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode);
      const request = work(transaction.objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
};

async function folderHandle(): Promise<PermissionedDirectoryHandle | null> {
  try {
    const stored: unknown = await withStore('readonly', (store) => store.get(FOLDER_KEY));
    return isDirectoryHandle(stored) ? stored : null;
  } catch {
    return null;
  }
}

async function saveFolderHandle(handle: PermissionedDirectoryHandle) {
  await withStore('readwrite', (store) => store.put(handle, FOLDER_KEY));
  return handle;
}

export async function forgetFolderHandle() {
  await withStore('readwrite', (store) => store.delete(FOLDER_KEY));
}

async function pickExtensionFolder() {
  const picker = (globalThis as { showDirectoryPicker?: DirectoryPicker | undefined }).showDirectoryPicker;
  if (typeof picker !== 'function') {
    throw new Error(t('update.braveFlag'));
  }
  const handle = await picker({ mode: 'readwrite', id: 'navego-extension-folder' });
  await saveFolderHandle(handle);
  return handle.name;
}

export async function folderPermission() {
  const handle = await folderHandle();
  if (!handle) return 'none';
  try {
    return await handle.queryPermission({ mode: 'readwrite' });
  } catch {
    return 'none';
  }
}

export async function applyNewBuild({ installedVersion }: { installedVersion?: string | undefined } = {}): Promise<ApplyOutcome> {
  const handle = await folderHandle();
  if (!handle) return { ok: false, reason: 'no-folder' };
  const permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') return { ok: false, reason: 'needs-permission' };
  return applyBuild({ folder: handle, installedVersion });
}





export async function applyNewestBuild() {
  const manifest = chrome.runtime.getManifest();
  const outcome = await applyNewBuild({ installedVersion: manifest.version });
  if (outcome.ok && outcome.changed) {
    setTimeout(() => {
      try {
        chrome.runtime.reload();
      } catch (error) {
        void error;
      }
    }, 500);
    return { ok: true, updated: true, version: outcome.version };
  }
  return { ok: outcome.ok !== false, updated: false, version: outcome.version ?? manifest.version, reason: outcome.reason ?? null };
}

async function updateOnTimer() {
  const manifest = chrome.runtime.getManifest();
  const outcome = await applyNewBuild({ installedVersion: manifest.version });
  if (outcome.ok && outcome.changed) chrome.runtime.reload();
  return outcome;
}

export function scheduleSelfUpdate() {
  chrome.alarms.create(UPDATE_ALARM, { periodInMinutes: UPDATE_ALARM_MINUTES }).catch(() => {});
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== UPDATE_ALARM) return;
    updateOnTimer().catch(() => {});
  });
  updateOnTimer().catch(() => {});
}

export { newerThan, servedVersion };










type GateMode = 'allow' | 'apply';
let gateMode: GateMode = 'allow';

const pageElement = (id: string) => document.getElementById(id);

const showPageError = (message: string) => {
  const line = pageElement('gateError');
  if (!line) return;
  line.hidden = !message;
  line.textContent = message || '';
};

const setGateTone = (tone: 'ready' | 'pending') => {
  const host = document.getElementById('gateState');
  if (host) host.dataset.tone = tone;
};

const setGateMain = (text: string) => {
  const main = pageElement('gateStateMain');
  if (main) main.textContent = text;
};

const setGateIcon = (mode: GateMode) => {
  const setHidden = (el: PageNode | null, hidden: boolean) => {
    if (!el) return;
    if (hidden) el.setAttribute('hidden', '');
    else el.removeAttribute('hidden');
  };
  setHidden(document.getElementById('gatePickIconFolder'), mode === 'apply');
  setHidden(document.getElementById('gatePickIconArrow'), mode !== 'apply');
};

const showPageState = async (line?: string) => {
  const permission = await folderPermission();
  const pick = pageElement('gatePick');
  if (!pick) return;
  const isGranted = permission === 'granted';
  gateMode = isGranted ? 'apply' : 'allow';
  if (isGranted) {
    const handle = await folderHandle();
    setGateTone('ready');
    setGateMain(line ?? t('update.state.granted', { name: handle?.name ? handle.name : 'folder extension' }));
  } else {
    setGateTone('pending');
    setGateMain(line ?? t(permission === 'prompt' ? 'update.state.prompt' : 'update.state.none'));
  }
  setGateIcon(gateMode);
  const label = pageElement('gatePickText');
  if (label) label.textContent = t(isGranted ? 'doors.updateNow' : 'update.allowFolder');
};

function wireUpdatePage() {
  applyI18n(document);
  const pick = pageElement('gatePick');
  if (!pick) return;
  pick.addEventListener('click', async () => {
    showPageError('');
    pick.disabled = true;
    try {
      if (gateMode === 'allow') await pickExtensionFolder();

      const outcome = await applyNewBuild({ installedVersion: chrome.runtime.getManifest().version });
      if (outcome.ok && outcome.changed) {
        chrome.runtime.reload();
        return;
      }
      if (outcome.ok) {
        const version = outcome.version || chrome.runtime.getManifest().version;
        await showPageState(t('update.upToDate', { v: version }));
        return;
      }
      showPageError(t('update.needsFolder'));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (error instanceof Error && error.name === 'AbortError') {
        showPageError(t('update.pickAbort'));
      } else {
        showPageError(gateMode === 'allow'
          ? t('update.pickFailed', { message })
          : t('update.failed', { message }));
      }
    } finally {
      pick.disabled = false;
    }
  });
  void showPageState();
}




if (typeof document !== 'undefined') wireUpdatePage();
