










import { completionFrame, handshakeFrame, normalizeCommand, pongFrame } from '../../extension/lib/socket-protocol.js';
import type { SocketCommand } from '../../extension/lib/socket-protocol.js';

export function createScriptedDevice({ url, handle = () => [], answerProof = true, deaf = false, instanceId = undefined, token = '', deviceName = 'scripted' }: { url?: string | undefined; handle?: (command: SocketCommand) => unknown; answerProof?: boolean | undefined; deaf?: boolean | undefined; instanceId?: string | undefined; token?: string | undefined; deviceName?: string | undefined } = {}) {
  const seen: any = [];
  const events: Array<Record<string, unknown>> = [];
  let socket: WebSocket | null = null;
  let open = false;
  let resolveClosed: ((info: { code: number; reason: string }) => void) | null = null;
  const closed = new Promise<{ code: number; reason: string }>((resolve) => { resolveClosed = resolve; });

  const connected = new Promise<void>((resolve, reject) => {
    if (typeof url !== 'string' || url.length === 0) {
      reject(new Error('the scripted device needs a url to connect to'));
      return;
    }
    const ws = new WebSocket(url);
    socket = ws;
    ws.addEventListener('open', () => {
      open = true;
      ws.send(handshakeFrame(token, deviceName, instanceId));
      resolve();
    });
    ws.addEventListener('error', () => reject(new Error('the scripted device could not connect')));
    ws.addEventListener('close', (event) => {
      open = false;
      resolveClosed?.({ code: event.code, reason: event.reason });
    });
    ws.addEventListener('message', (event) => {
      let frame;
      try {
        frame = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
      } catch {
        return;
      }
      events.push(frame);
      if (frame.type === 'ping') {
        if (!deaf) ws.send(pongFrame());
        return;
      }
      if (frame.type !== 'command') return;

      const command = normalizeCommand(frame);
      if (!command) return;
      seen.push(command);
      if (deaf) return;
      if (command.method === 'ping') {
        if (answerProof) ws.send(completionFrame(command.id, true, { pong: true }));
        return;
      }
      Promise.resolve()
        .then(() => handle(command))
        .then((result) => { ws.send(completionFrame(command.id, true, result)); })
        .catch((error) => { ws.send(completionFrame(command.id, false, null, { code: 'EXECUTION_ERROR', message: String(error) })); });
    });
  });

  return {
    seen,
    events,
    closed,
    connected,
    pings: () => seen.filter((command: { method: string }) => command.method === 'ping').length,


    async stop() {
      if (open && socket) socket.close();
      await Promise.race([connected, new Promise((resolve) => setTimeout(resolve, 250))]);
    }
  };
}

export function scriptedDevice(url: string, handle: (command: SocketCommand) => unknown, { answerProof = true, deaf = false, instanceId = undefined }: { answerProof?: boolean | undefined; deaf?: boolean | undefined; instanceId?: string | undefined } = {}) {
  return createScriptedDevice({ url, handle, answerProof, deaf, instanceId });
}
