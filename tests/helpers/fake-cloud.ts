










import http from 'node:http';

export function pilotSession(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    plan: 'plan.usd-1',
    status: 'active',
    dailyQuota: 1000,
    usedToday: 0,
    sessionAllowance: 50,
    ...overrides
  };
}

export function fakeCloud({ open = pilotSession(), reports = [] as Array<Record<string, unknown>> }: { open?: Record<string, unknown>; reports?: Array<Record<string, unknown>> } = {}) {
  return {
    reports,
    async sessionOpen(identity: any) {
      reports.push({ phase: 'open', ...identity });
      if (open instanceof Error) throw open;
      return open;
    },
    async sessionReport({ commands, ...identity }: { commands?: unknown } & Record<string, unknown>) {
      reports.push({ phase: 'report', commands, ...identity });
      return { ok: true };
    }
  };
}





export async function startFakeCloud({ open = pilotSession() } = {}) {
  const requests: Array<Record<string, unknown>> = [];
  const server = http.createServer((req: http.IncomingMessage, res: http.ServerResponse) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      let parsed: Record<string, unknown> | null = null;
      try { parsed = JSON.parse(body); } catch { parsed = null; }
      if (req.method !== 'POST' || !parsed) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Body must be JSON.' }));
        return;
      }
      if (parsed.action === 'session_open') {
        requests.push(parsed);
        if (open instanceof Error) {
          res.writeHead(502, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: open.message }));
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(open));
        return;
      }
      if (parsed.action === 'session_report') {
        requests.push(parsed);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unknown action.' }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('the fake cloud did not bind');
  const port = address.port;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve()))
  };
}
