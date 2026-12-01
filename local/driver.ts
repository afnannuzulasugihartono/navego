













import { existsSync } from 'node:fs';

import { detectBrowsers, expandPath } from './browsers.js';
import { createPrimitives } from './primitives.js';
import { createCdpClient } from './cdp.js';
import {
  bridgeReachable,
  connectBridgeTarget,
  listBridgeTargets,
  openBridgeTarget,
  waitForBridgeLink,
  LINK_ERROR
} from './bridge.js';

export function installedBrowsers({ platform = process.platform, exists = existsSync, env = process.env }: { platform?: string; exists?: (path: string) => boolean; env?: NodeJS.ProcessEnv } = {}) {
  return detectBrowsers({ platform, exists, env }).map((entry) => ({
    ...entry,
    binary: (entry.paths[platform] ?? []).map((candidate) => expandPath(candidate, env)).find((candidate) => exists(candidate)) ?? null
  }));
}







async function openBridgeSession({ tabUrl, targetId, timeoutMs, primitivesOptions }: { tabUrl?: string | null | undefined; targetId?: unknown; timeoutMs?: number; primitivesOptions?: Record<string, unknown> | undefined }) {
  const linked = await waitForBridgeLink(timeoutMs === undefined ? {} : { timeoutMs });
  if (!linked) throw new Error(LINK_ERROR);
  let numericId: unknown;
  if (tabUrl) {
    numericId = (await openBridgeTarget(tabUrl)).id;
  } else if (targetId !== null && targetId !== undefined && targetId !== '') {
    const known = await listBridgeTargets();
    if (!known.some((t) => String(t.id) === String(targetId))) {
      throw new Error(`No page target ${String(targetId)}. Open pages: ${known.map((t) => String(t.id)).join(' | ')}`);
    }
    numericId = Number(targetId);
  } else {
    const pages = await listBridgeTargets();
    if (!pages.length) throw new Error('bridge: the browser has no page to drive');
    const firstPage = pages[0];
    if (firstPage === undefined) throw new Error('bridge: the browser has no page to drive');
    numericId = firstPage.id;
  }
  const cdp = createCdpClient(connectBridgeTarget(numericId));
  return {
    port: null,
    reused: true,
    binary: null,
    bridge: true,
    targetId: numericId,
    cdp,
    ...createPrimitives(cdp, { ...primitivesOptions, bridge: true }),
    close() {
      cdp.close();
    }
  };
}






export async function openSession({
  tabUrl = null,
  targetId = null,
  timeoutMs = 15000,
  primitives: primitivesOptions = {}
}: { tabUrl?: string | null; targetId?: unknown; timeoutMs?: number; primitives?: Record<string, unknown> } = {}) {
  const linked = await bridgeReachable().catch(() => false);
  if (!linked) throw new Error(LINK_ERROR);
  return openBridgeSession({ tabUrl, targetId, timeoutMs, primitivesOptions });
}
