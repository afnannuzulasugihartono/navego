








import { createHash, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';







const MAX_FRAME_BYTES = 16 * 1024 * 1024;





const handshakeDigest = (text: string): string => createHash('sha1').update(text).digest('base64');

export function acceptKey(key: string): string {
  return handshakeDigest(`${key}${GUID}`);
}

export function encodeText(text: unknown): Buffer {
  const payload = Buffer.from(String(text), 'utf8');
  const length = payload.length;
  let header: Buffer;
  if (length < 126) {
    header = Buffer.alloc(2);
    header[1] = length;
  } else if (length < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  header[0] = 0x81;
  return Buffer.concat([header, payload]);
}





function encodeClose(code: number = 1000, reason: unknown = ''): Buffer {
  const head = Buffer.alloc(2);
  head.writeUInt16BE(code, 0);
  const payload = Buffer.concat([head, Buffer.from(String(reason), 'utf8').subarray(0, 120)]);
  return Buffer.concat([Buffer.from([0x88, payload.length]), payload]);
}

function encodePong(): Buffer {
  return Buffer.from([0x8a, 0x00]);
}









export type ControlEvent = 'close' | 'ping' | 'binary';

export function createFrameReader(onText: (text: string) => void, onControl: (kind: ControlEvent, code?: number) => void = () => {}) {
  let buffer = Buffer.alloc(0);
  let fragments: { opcode: number; parts: Buffer[]; length: number } | null = null;
  let skipping = false;

  const fail = (code: number): void => {
    fragments = null;
    skipping = false;
    buffer = Buffer.alloc(0);
    onControl('close', code);
  };

  const dropPayload = (offset: number, length: number): void => {
    buffer = buffer.subarray(offset + length);
  };

  return (chunk: Buffer): void => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      if (buffer.length < 2) return;
      const first = buffer[0];
      const second = buffer[1];
      if (first === undefined || second === undefined) return;
      const fin = (first & 0x80) === 0x80;
      const opcode = first & 0x0f;
      const masked = (second & 0x80) === 0x80;
      let length = second & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (buffer.length < offset + 2) return;
        length = buffer.readUInt16BE(offset);
        offset += 2;
      } else if (length === 127) {
        if (buffer.length < offset + 8) return;
        length = Number(buffer.readBigUInt64BE(offset));
        offset += 8;
      }
      let mask: Buffer | null = null;
      if (masked) {
        if (buffer.length < offset + 4) return;
        mask = buffer.subarray(offset, offset + 4);
        offset += 4;
      }
      if (buffer.length < offset + length) return;
      if (process.env.NAVEGO_BRIDGE_DEBUG_FRAMES) {
        console.error(`[ws-server] opcode=${opcode} fin=${fin} length=${length}`);
      }
      const held = fragments ? fragments.length : 0;
      if (length > MAX_FRAME_BYTES || held + length > MAX_FRAME_BYTES) {
        fragments = null;
        if (fin) {
          dropPayload(offset, length);
        } else {
          skipping = true;
          dropPayload(offset, length);
        }
        continue;
      }
      const payload = Buffer.from(buffer.subarray(offset, offset + length));
      buffer = buffer.subarray(offset + length);
      if (mask) {
        for (let i = 0; i < payload.length; i += 1) {
          const byte = payload[i];
          const maskByte = mask[i % 4];
          if (byte !== undefined && maskByte !== undefined) payload[i] = byte ^ maskByte;
        }
      }
      if (opcode === 0x8) { onControl('close', 1000); return; }
      if (opcode === 0x9) { onControl('ping'); continue; }
      if (opcode === 0xa) continue;
      if (skipping) {
        if (opcode === 0x0 && fin) skipping = false;
        continue;
      }
      if (opcode === 0x0) {
        if (!fragments) { fail(1002); return; }
        fragments.parts.push(payload);
        fragments.length += payload.length;
        if (fin) {
          const whole = Buffer.concat(fragments.parts);
          const was = fragments.opcode;
          fragments = null;
          if (was === 0x2) { onControl('binary'); continue; }
          onText(whole.toString('utf8'));
        }
        continue;
      }
      if (fragments) { fail(1002); return; }
      if (opcode === 0x2) {
        if (!fin) { fragments = { opcode, parts: [payload], length: payload.length }; continue; }
        onControl('binary');
        continue;
      }
      if (opcode === 0x1) {
        if (!fin) { fragments = { opcode, parts: [payload], length: payload.length }; continue; }
        onText(payload.toString('utf8'));
      }
    }
  };
}

export class BridgeSocket extends EventEmitter {
  readonly id: string;
  readonly socket: Socket;
  readonly request: IncomingMessage;
  closed = false;
  readonly read: (chunk: Buffer) => void;

  constructor(socket: Socket, request: IncomingMessage) {
    super();
    this.id = randomUUID();
    this.socket = socket;
    this.request = request;
    this.closed = false;
    this.read = createFrameReader(
      (text: string) => this.emit('text', text),
      (kind: ControlEvent, code?: number) => {
        if (kind === 'ping') this.raw(encodePong());
        else this.close(code ?? 1000);
      }
    );
    socket.on('data', (chunk: Buffer) => this.read(chunk));
    socket.on('close', () => this.finish());
    socket.on('error', () => this.finish());
  }

  raw(buffer: Buffer): boolean {
    if (this.closed || this.socket.destroyed) return false;
    try {
      this.socket.write(buffer);
      return true;
    } catch {
      this.finish();
      return false;
    }
  }

  send(text: string): boolean {
    return this.raw(encodeText(text));
  }

  close(code: number = 1000, reason: unknown = ''): void {
    if (this.closed) return;
    this.raw(encodeClose(code, reason));
    this.socket.end();
    this.finish();
  }

  finish(): void {
    if (this.closed) return;
    this.closed = true;
    this.emit('close');
  }
}

export function isWebSocketUpgrade(request: IncomingMessage): boolean {
  const upgrade = String(request.headers.upgrade || '').toLowerCase();
  const connection = String(request.headers.connection || '').toLowerCase();
  return upgrade === 'websocket' && connection.includes('upgrade');
}









export function isOriginAllowed(origin: string | undefined, allowed: readonly string[]): boolean {
  if (!origin) return true;
  const host = hostOf(origin);
  if (host === null) return false;
  return allowed.some((entry) => origin === entry || host === entry);
}

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).hostname || null;
  } catch {
    return null;
  }
}
