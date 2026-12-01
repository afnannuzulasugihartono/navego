






















export const FRAME_MAX_BYTES = 4 * 1024 * 1024;

export const DEVICE_PROTOCOL_VERSION = 2;




export interface SocketCommand {
  id: string;
  method: string;
  params: unknown;
  timeoutMs: number;
}

interface CommandFrame {
  type: 'command';
  command: { id: string; method: string; params?: unknown; timeoutMs?: unknown };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function handshakeFrame(token: string, deviceName: string, instanceId: string = '', extensionVersion: string = ''): string {
  return JSON.stringify({
    type: 'hello',
    token,
    deviceName,
    ...(instanceId ? { instanceId } : {}),
    ...(extensionVersion ? { extensionVersion: String(extensionVersion).slice(0, 32) } : {}),
    protocolVersion: DEVICE_PROTOCOL_VERSION
  });
}

export function completionFrame(commandId: string, ok: boolean, result?: unknown, error?: unknown): string {
  return JSON.stringify({
    type: 'complete',
    commandId,
    ok: ok === true,
    ...(ok === true ? { result: result ?? {} } : { error: error ?? { code: 'EXECUTION_ERROR', message: 'Command failed.' } })
  });
}







export const GZIP_FRAME_VERSION = 1;
const GZIP_THRESHOLD_BYTES = 2048;

async function gzipBytes(text: string): Promise<Uint8Array> {
  const stream = new CompressionStream('gzip');
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  const pump = (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      chunks.push(value);
    }
  })();
  pump.catch(() => null);
  await writer.write(new TextEncoder().encode(text));
  await writer.close();
  await pump;
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export async function encodeCompletionFrame(commandId: string, ok: boolean, result?: unknown, error?: unknown): Promise<string | Uint8Array> {
  const text = completionFrame(commandId, ok, result, error);
  if (text.length <= GZIP_THRESHOLD_BYTES) return text;
  if (typeof CompressionStream === 'undefined') return text;
  try {
    const gzipped = await gzipBytes(text);
    const frame = new Uint8Array(gzipped.length + 1);
    frame[0] = GZIP_FRAME_VERSION;
    frame.set(gzipped, 1);
    return frame;
  } catch {
    return text;
  }
}

type ParseFrameResult = { ok: true; message: Record<string, unknown> } | { ok: false; error: string };

export function parseFrame(raw: unknown, maxBytes: number = FRAME_MAX_BYTES): ParseFrameResult {
  if (typeof raw !== 'string') return { ok: false, error: 'Frame must be text.' };
  if (raw.length > maxBytes) return { ok: false, error: 'Frame too large.' };

  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Frame must be JSON.' };
  }

  if (!isRecord(message) || typeof message.type !== 'string') return { ok: false, error: 'Frame needs a type.' };
  return { ok: true, message };
}

export function pongFrame() {
  return JSON.stringify({ type: 'pong' });
}

export function isRunnableCommand(message: unknown): message is CommandFrame {
  if (!isRecord(message) || message.type !== 'command') return false;
  const command = message.command;
  if (!isRecord(command)) return false;
  if (typeof command.id !== 'string' || command.id.length === 0) return false;
  if (typeof command.method !== 'string' || command.method.length === 0) return false;
  return true;
}

export function normalizeCommand(message: unknown): SocketCommand | null {
  if (!isRunnableCommand(message)) return null;
  const command = message.command;
  return {
    id: command.id,
    method: command.method,
    params: command.params ?? {},
    timeoutMs: Number(command.timeoutMs) > 0 ? Number(command.timeoutMs) : 30000
  };
}





export function isReady(message: unknown): boolean {
  return isRecord(message) && message.type === 'ready';
}






export function isFatalClose(code: unknown): boolean {
  return code === 4001;
}
