// decisions.json -> local-cdp-extension-install-01
import { connect, discoverWebSocket } from './transport.js';
import { createCdpClient } from './cdp.js';
import { EXTENSION_ID } from './install.js';

export interface InstalledExtension {
  id: string;
  name: string;
  version: string;
}

export interface ExtensionInstallOptions {
  port: number;
  path: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  Socket?: new (url: string) => never;
}

const asExtensions = (value: unknown): InstalledExtension[] => {
  const list = (value as { extensions?: unknown } | undefined)?.extensions;
  if (!Array.isArray(list)) return [];
  return list.map((entry) => {
    const row = entry as Record<string, unknown>;
    const manifest = (row.manifest ?? {}) as Record<string, unknown>;
    return {
      id: String(row.id ?? ''),
      name: String(manifest.name ?? row.name ?? ''),
      version: String(manifest.version ?? row.version ?? '')
    };
  });
};

export async function listExtensions({ port, timeoutMs = 10000, fetchImpl = globalThis.fetch }: { port: number; timeoutMs?: number; fetchImpl?: typeof fetch }): Promise<InstalledExtension[]> {
  const url = await discoverWebSocket(port, { fetch: fetchImpl });
  const transport = await connect(url, { timeoutMs });
  const client = createCdpClient(transport);
  const answer = await client.send('Extensions.getExtensions');
  transport.close();
  return asExtensions(answer);
}

export async function loadUnpackedExtension({ port, path, timeoutMs = 15000, fetchImpl = globalThis.fetch }: { port: number; path: string; timeoutMs?: number; fetchImpl?: typeof fetch }): Promise<{ loaded: boolean; id: string; name: string; version: string; error?: string }> {
  const url = await discoverWebSocket(port, { fetch: fetchImpl });
  const transport = await connect(url, { timeoutMs });
  const client = createCdpClient(transport);
  try {
    await client.send('Extensions.loadUnpacked', { path });
  } catch (error: unknown) {
    transport.close();
    return { loaded: false, id: '', name: '', version: '', error: String((error as Error)?.message ?? error) };
  }
  const answer = await client.send('Extensions.getExtensions');
  transport.close();
  const extensions = asExtensions(answer);
  const found = extensions.find((entry) => entry.id === EXTENSION_ID) ?? extensions[extensions.length - 1];
  return { loaded: Boolean(found), id: found?.id ?? '', name: found?.name ?? '', version: found?.version ?? '' };
}
