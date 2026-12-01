#!/usr/bin/env node









import { stdin, stdout, stderr, exit, execPath } from 'node:process';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createSupervisor } from '../dev-shim.js';
import type { SupervisorWorker } from '../dev-shim.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

const WATCHED = [
  join(root, 'local'),
  join(root, 'extension', 'lib', 'socket-protocol.js')
];

const log = (message: unknown) => stderr.write(`[navego-local-dev] ${String(message)}\n`);

const supervisor = createSupervisor({

  spawnWorker: () => spawn(execPath, [join(here, 'navego-local.js')], {
    stdio: ['pipe', 'pipe', 'inherit'],
    cwd: join(root, 'local')
  }) as unknown as SupervisorWorker,
  watchFiles: (onChange: () => void) => {
    const watchers: import('node:fs').FSWatcher[] = [];
    for (const target of WATCHED) {
      const stats = fs.statSync(target, { throwIfNoEntry: false });
      if (!stats) continue;
      watchers.push(fs.watch(target, { recursive: stats.isDirectory() }, (_event, name) => {
        if (name && !/\.(mjs|js|json)$/.test(name)) return;
        onChange();
      }));
    }
    return {
      close: () => {
        for (const watcher of watchers) watcher.close();
      }
    };
  },
  input: stdin,
  output: stdout,
  log
});

async function shutdown(code: number) {
  await supervisor.stop();
  exit(code);
}

stdin.on('end', () => {
  void shutdown(0);
});
process.on('SIGINT', () => {
  void shutdown(0);
});
process.on('SIGTERM', () => {
  void shutdown(0);
});
