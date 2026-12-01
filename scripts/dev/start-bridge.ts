








import { createBridgeServer } from '../../local/bridge-ws.js';

const PORT = Number(process.env.NAVEGO_BRIDGE_PORT || 9451);

const server = createBridgeServer({ port: PORT });
try {
  const address = await server.listen();
  console.log(JSON.stringify({ ok: true, address }));
} catch (error) {
  console.error('bridge failed:', (error as Error | undefined)?.message ?? error);
  process.exit(1);
}




setInterval(() => {}, 60_000);
