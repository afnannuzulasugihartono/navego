#!/usr/bin/env node

// @last-edited: 2026-12-01 UTC+7.
// @title: navego-call - one tool, one answer, one exit: the command shape an agent uses like gh and cf.
// @state: the argument parser, the request writer, the reply reader, and the one-shot runner that spawns the local or cloud server.
// @dependencies: node:child_process, node:fs, node:path, node:url.

// A COMMAND IS A PROCESS AND NOT A SESSION.
// The MCP server lives for the life of the client, so a package updated under it is not the code the client runs until the client restarts.
// A call spawns the server, asks one question, prints one answer and exits, so the next call is always the installed code.

// STDOUT IS THE ANSWER AND NOTHING ELSE.
// A caller pipes it into jq or JSON.parse; the server's own chatter goes to stderr, where a shell can ignore it.

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bridgePort } from '../bridge.js';
import { resolveBridgeToken } from '../bridge-token.js';
import { TOOLS } from '../tools.js';

export interface CallOptions {
  tool: string;
  params: unknown;
  mode: 'local' | 'cloud';
  timeoutMs: number;
}

const ENTRY = join(dirname(fileURLToPath(import.meta.url)), 'navego.js');

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function bridgeLinked(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, {
      headers: { 'x-opera-bridge-token': resolveBridgeToken() },
      signal: AbortSignal.timeout(1000)
    });
    if (!response.ok) return false;
    const body = await response.json() as { ok?: unknown; linked?: unknown };
    return body.ok === true && body.linked === true;
  } catch {
    return false;
  }
}

// THE BRIDGE OUTLIVES THE CALL.
// The extension re-discovers a bridge only when it goes away, so a bridge per call makes every call race the discovery.
// One detached bridge is started on the first call and adopted by every call after it; a bridge already on the port is simply used.
// Its working directory is the user's home and never the caller's, because a detached process holds the directory it started in and a project folder must stay removable.

export async function ensureBridge(timeoutMs = 20000): Promise<boolean> {
  const port = bridgePort();
  if (await bridgeLinked(port)) return true;
  const child = spawn(process.execPath, [ENTRY, 'bridge'], { detached: true, stdio: 'ignore', cwd: homedir(), env: { ...process.env } });
  child.unref();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await wait(500);
    if (await bridgeLinked(port)) return true;
  }
  return false;
}

export function parseCallArgs(argv: string[]): CallOptions {
  const tool = String(argv[0] ?? '').trim();
  if (!/^[a-z][a-z0-9_]{1,63}$/.test(tool)) {
    throw new Error(`call needs a tool name, e.g. navego call browser_status - got: ${tool || '(none)'}`);
  }
  let rawParams = '{}';
  let mode: 'local' | 'cloud' = 'local';
  let timeoutMs = 60000;
  for (let index = 1; index < argv.length; index += 1) {
    const arg = argv[index] ?? '';
    if (arg === '--params' || arg === '-d' || arg === '--data') {
      rawParams = String(argv[index + 1] ?? '');
      index += 1;
      if (!rawParams) throw new Error('--params needs a JSON object, e.g. --params \'{"tabId": 12}\'');
      continue;
    }
    if (arg.startsWith('--params=')) { rawParams = arg.slice('--params='.length); continue; }
    if (arg === '--mode') {
      const asked = String(argv[index + 1] ?? '');
      if (asked !== 'local' && asked !== 'cloud') throw new Error('--mode must be local or cloud');
      mode = asked;
      index += 1;
      continue;
    }
    if (arg.startsWith('--mode=')) {
      const asked = arg.slice('--mode='.length);
      if (asked !== 'local' && asked !== 'cloud') throw new Error('--mode must be local or cloud');
      mode = asked;
      continue;
    }
    if (arg === '--timeout-ms') {
      const asked = Number(argv[index + 1]);
      if (!Number.isFinite(asked) || asked < 1000) throw new Error('--timeout-ms must be a number of at least 1000');
      timeoutMs = Math.min(600000, Math.round(asked));
      index += 1;
      continue;
    }
    throw new Error(`unknown argument: ${arg}`);
  }
  let params: unknown;
  try {
    const text = rawParams.startsWith('@') ? readFileSync(rawParams.slice(1), 'utf8') : rawParams;
    params = JSON.parse(text);
  } catch (error: unknown) {
    throw new Error(`--params must be a JSON object (or @path to one): ${String((error as Error)?.message ?? error)}`);
  }
  if (typeof params !== 'object' || params === null || Array.isArray(params)) {
    throw new Error('--params must be a JSON object, not a list or a scalar');
  }
  return { tool, params, mode, timeoutMs };
}

export function callRequest(tool: string, params: unknown): string {
  return `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: params } })}\n`;
}

export function toolsRequest(): string {
  return `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })}\n`;
}

export interface Reply {
  ok: boolean;
  result?: unknown;
  error?: string;
}

// THE ENVELOPE IS FOR THE PROTOCOL AND NOT FOR THE SHELL.
// MCP wraps a tool's answer in content parts; a person piping stdout to jq wants the answer itself, so the text part is parsed back into the JSON it is.
// A picture is named by its bytes and not printed: a base64 dump is not an answer a shell can read.

export function plainResult(result: unknown): unknown {
  const record = result as { content?: Array<{ type?: string; text?: string; data?: string; mimeType?: string }> } | null;
  if (!record || !Array.isArray(record.content)) return result;
  const texts = record.content.filter((part) => part.type === 'text' && typeof part.text === 'string').map((part) => part.text ?? '');
  const images = record.content.filter((part) => part.type === 'image');
  if (images.length) {
    const parsed = texts.length === 1 ? parseJson(texts[0] ?? '') : null;
    return {
      ...(parsed !== null ? { value: parsed } : texts.length ? { text: texts.join('\n') } : {}),
      images: images.map((image) => ({ mimeType: image.mimeType ?? 'image/jpeg', base64Chars: image.data?.length ?? 0 }))
    };
  }
  if (texts.length === 1) {
    const parsed = parseJson(texts[0] ?? '');
    return parsed !== null ? parsed : texts[0];
  }
  return texts.length ? texts.join('\n') : result;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// A TOOL ERROR IS AN ERROR AND SO IS A REFUSED CALL.
// The server answers a refused tool with result.isError and the reason in the text; both exit non-zero so a shell `&&` stops where the work stopped.

export function readReply(line: string): Reply {
  let message: Record<string, unknown>;
  try {
    message = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return { ok: false, error: `the server did not answer with JSON: ${line.slice(0, 200)}` };
  }
  if (message.error) {
    const error = message.error as { message?: unknown } | null;
    return { ok: false, error: String(error?.message ?? 'the server answered an error') };
  }
  const result = message.result as { isError?: unknown; content?: Array<{ type?: string; text?: string }> } | null;
  if (result?.isError === true) {
    const text = (result.content ?? []).filter((part) => part.type === 'text').map((part) => part.text ?? '').join(' ');
    return { ok: false, error: text || 'the tool refused the call' };
  }
  return { ok: true, result };
}

async function exchange(request: string, mode: 'local' | 'cloud', timeoutMs: number): Promise<Reply> {
  return new Promise<Reply>((resolve) => {
    const child = spawn(process.execPath, [ENTRY, mode], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, NAVEGO_OWNER: process.env.NAVEGO_OWNER || 'navego-cli', NAVEGO_LABEL: process.env.NAVEGO_LABEL || 'navego-cli' }
    });
    let buffer = '';
    let settled = false;
    let stderr = '';
    const finish = (reply: Reply) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      resolve(reply);
    };
    const timer = setTimeout(() => {
      finish({ ok: false, error: `no answer in ${timeoutMs} ms - the bridge may be waiting for the browser; run navego doctor` });
    }, timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const text = line.trim();
        if (!text) continue;
        const reply = readReply(text);
        if (reply.ok || reply.error) {
          finish(reply);
          return;
        }
      }
    });
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
    child.on('error', (error: Error) => finish({ ok: false, error: `could not start the ${mode} server: ${error.message}` }));
    child.on('exit', (code) => {
      if (!settled) finish({ ok: false, error: `the ${mode} server exited (${code ?? 'no code'}) before answering${stderr.trim() ? `: ${stderr.trim().slice(0, 300)}` : ''}` });
    });
    child.stdin.write(request);
    child.stdin.on('error', () => null);
  });
}

export async function callOnce(argv: string[]): Promise<number> {
  let options: CallOptions;
  try {
    options = parseCallArgs(argv);
    if (options.mode === 'local' && !(await ensureBridge())) {
      process.stderr.write('the bridge did not come up; run navego doctor (the extension has to be connected)\n');
      return 1;
    }
  } catch (error: unknown) {
    process.stderr.write(`${String((error as Error)?.message ?? error)}\n`);
    return 2;
  }
  const reply = await exchange(callRequest(options.tool, options.params), options.mode, options.timeoutMs);
  if (!reply.ok) {
    process.stderr.write(`${reply.error ?? 'the call failed'}\n`);
    return 1;
  }
  process.stdout.write(`${JSON.stringify(plainResult(reply.result), null, 2)}\n`);
  return 0;
}

export async function listTools(argv: string[]): Promise<number> {
  const raw = argv.includes('--json');
  if (raw) {
    process.stdout.write(`${JSON.stringify(TOOLS, null, 2)}\n`);
    return 0;
  }
  for (const tool of TOOLS) {
    process.stdout.write(`${String(tool.name ?? '')}\t${String(tool.description ?? '').replace(/\s+/g, ' ').slice(0, 140)}\n`);
  }
  return 0;
}