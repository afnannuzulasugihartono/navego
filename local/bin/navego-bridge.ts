#!/usr/bin/env node

// @last-edited: 2026-12-01 UTC+7.
// @title: navego-bridge - the loopback bridge as a process of its own, so one-shot calls share one link.
// @state: the bounded server on the bridge port; an already-listening port is success, not a failure.
// @dependencies: node:process, ../bridge-ws.js, ../bridge.js.

// A CALL IS A PROCESS, BUT THE LINK IS NOT.
// The extension discovers a bridge and connects to it; a bridge that dies with every one-shot call would make the extension re-discover before every call, and the call would race the discovery.
// One bridge stays up and every call adopts it, which is the same adoption the local server already performs when the port is taken.

import { createBridgeServer } from '../bridge-ws.js';
import { bridgePort } from '../bridge.js';

// THE LISTENING SERVER HOLDS THE EVENT LOOP.
// The promise never resolves on purpose: the process is the bridge, and it ends when the machine or the port does.

export async function runBridge(): Promise<number> {
  const port = bridgePort();
  const server = createBridgeServer({ port });
  try {
    await server.listen();
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'EADDRINUSE') return 0;
    throw error;
  }
  process.stdout.write(`navego bridge on ${port}\n`);
  return new Promise<number>(() => null);
}