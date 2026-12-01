#!/usr/bin/env node










import { createBridgeServer } from '../bridge-ws.js';
import { bridgePort } from '../bridge.js';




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