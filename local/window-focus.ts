

















import { execFile, spawn } from 'node:child_process';
import path from 'node:path';

export interface ShellAnswer {
  stdout: string;
  stderr: string;
}

export type ExecFunction = (file: string, args: readonly string[]) => Promise<ShellAnswer>;



const run: ExecFunction = (file, args) => new Promise((resolve, reject) => {
  execFile(file, [...args], { timeout: 8000 }, (error: import('node:child_process').ExecFileException | null, stdout: string | Buffer, stderr: string | Buffer) => {
    if (error) reject(error);
    else resolve({ stdout: String(stdout), stderr: String(stderr) });
  });
});




export interface WindowStateResult {
  platform: string;
  foreground: string;
  windows: string[];
  minimized: string[];
  ownWindow?: boolean;
}

export interface FocusResult extends WindowStateResult {
  match: string;
  focused: boolean;
  title: string;
  why: string;
}

const lines = (text: unknown): string[] => String(text ?? '')
  .split('\n')
  .map((line: string) => line.trim())
  .filter(Boolean);






const WINDOWS_CLASS = `using System;
using System.Text;
using System.Runtime.InteropServices;
public class OperaWindow {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  public static string Read() {
    var sb = new StringBuilder();
    sb.AppendLine("FOREGROUND " + Title(GetForegroundWindow()));
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      var t = Title(h);
      if (t.Length > 0) sb.AppendLine((IsIconic(h) ? "MINIMIZED " : "") + t);
      return true;
    }, IntPtr.Zero);
    return sb.ToString();
  }
  public static string Focus(string match) {
    var sb = new StringBuilder();
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      var t = Title(h);
      if (t.Length == 0) return true;
      if (match.Length > 0 && t.IndexOf(match, StringComparison.OrdinalIgnoreCase) < 0) return true;
      ShowWindow(h, 9);
      keybd_event(0x12, 0, 0, UIntPtr.Zero);
      keybd_event(0x12, 0, 2, UIntPtr.Zero);
      SetForegroundWindow(h);
      sb.AppendLine("BROUGHT " + t);
      return false;
    }, IntPtr.Zero);
    sb.AppendLine(Read());
    return sb.ToString();
  }
  static string Title(IntPtr h) {
    var s = new StringBuilder(512);
    GetWindowTextW(h, s, 512);
    return s.ToString();
  }
}`;




const WINDOWS_SCRIPT = (match: string | null) => `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
${WINDOWS_CLASS}
"@
[OperaWindow]::${match === null ? 'Read()' : `Focus('${match.replace(/'/g, "''")}')`}`;






const READER_END = '###opera-window-end###';
const READER_TIMEOUT_MS = 4000;

const WINDOWS_READER_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
${WINDOWS_CLASS}
"@
$out = [Console]::Out
while ($null -ne ($line = [Console]::In.ReadLine())) {
  if ($line.Length -eq 0) { continue }
  $verb = $line.Substring(0, 1)
  $arg = $line.Substring(1)
  $answer = if ($verb -eq 'F') { [OperaWindow]::Focus($arg) } else { [OperaWindow]::Read() }
  $out.Write($answer)
  $out.Write('${READER_END}')
  $out.Flush()
}`;

interface WarmReader {
  child: import('node:child_process').ChildProcess;
  ask: (verb: string, arg?: string) => Promise<string>;
}

let reader: WarmReader | null = null;







const shells = new Set<import('node:child_process').ChildProcess>();

process.once('exit', () => {
  for (const shell of shells) {
    try { shell.kill(); } catch { }
  }
});




const POWERSHELL = path.join(process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

function warmReader(): WarmReader {
  if (reader) return reader;
  const child = spawn(POWERSHELL, [
    '-NoProfile',
    '-NonInteractive',
    '-EncodedCommand',
    Buffer.from(WINDOWS_READER_SCRIPT, 'utf16le').toString('base64')
  ], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  shells.add(child);
  const waiting: Array<(part: string) => void> = [];
  let buffer = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: unknown) => {
    buffer += String(chunk);
    for (;;) {
      const at = buffer.indexOf(READER_END);
      if (at === -1) break;
      const part = buffer.slice(0, at);
      buffer = buffer.slice(at + READER_END.length);
      waiting.shift()?.(part);
    }
  });





  const drop = () => {
    if (reader?.child === child) reader = null;
    shells.delete(child);
    try { child.kill(); } catch { }
  };
  child.on('exit', () => {
    shells.delete(child);
    if (reader?.child === child) reader = null;
  });
  child.on('error', drop);
  child.unref();
  (child.stdout as unknown as { unref(): void }).unref();
  (child.stdin as unknown as { unref(): void }).unref();
  reader = {
    child,
    ask: (verb: string, arg = '') => new Promise<string>((resolve, reject) => {
      if (/[\r\n]/.test(arg)) {
        reject(new Error('a window title may not contain newline characters'));
        return;
      }
      const waiter = (part: string) => { clearTimeout(timer); resolve(part); };
      const timer = setTimeout(() => {
        const at = waiting.indexOf(waiter);
        if (at !== -1) waiting.splice(at, 1);
        drop();
        reject(new Error('the window reader did not answer'));
      }, READER_TIMEOUT_MS);
      waiting.push(waiter);
      child.stdin.write(`${verb}${arg}\n`, (error) => {
        if (!error) return;
        clearTimeout(timer);
        drop();
        reject(error);
      });
    })
  };
  return reader;
}





if (process.platform === 'win32') warmReader();

const APPLE_READ = 'tell application "System Events" to get name of every process whose frontmost is true';
const APPLE_FOCUS = (match: string) => [
  'tell application "System Events"',
  'set names to name of every process whose visible is true',
  `set target to first item of (every process whose name contains "${match.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}")`,
  'set frontmost of target to true',
  'return name of target',
  'end tell'
].join('\n');





const unsupported = (platform: string, why: string): FocusResult => ({
  platform,
  match: '',
  foreground: '',
  windows: [],
  minimized: [],
  focused: false,
  title: '',
  why
});

const readWindows = (all: string[]): WindowStateResult => {
  const rest = [...all];
  const foreground = (rest.shift() ?? '').replace(/^FOREGROUND\s*/, '');
  const minimized = rest.filter((line) => line.startsWith('MINIMIZED ')).map((line) => line.slice('MINIMIZED '.length));
  return {
    platform: 'win32',
    foreground,
    windows: rest.filter((line) => !line.startsWith('MINIMIZED ')),
    minimized
  };
};





async function windowsAsk(verb: string, match: string | null, run_: ExecFunction): Promise<string> {
  if (run_ === run) {
    const warm = await warmReader().ask(verb, match ?? '').catch(() => null);
    if (warm !== null) return warm;
  }
  const read = await run_(POWERSHELL, [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    WINDOWS_SCRIPT(verb === 'F' ? match : null)
  ]);
  return read.stdout;
}

async function windows(run_: ExecFunction): Promise<WindowStateResult> {
  return readWindows(lines(await windowsAsk('R', '', run_)));
}

async function apple(match: string | null, run_: ExecFunction): Promise<WindowStateResult> {
  const read = await run_('osascript', ['-e', APPLE_READ]);
  const foreground = lines(read.stdout)[0] ?? '';
  if (match === null) return { platform: 'darwin', foreground, windows: [], minimized: [] };
  const out = await run_('osascript', ['-e', APPLE_FOCUS(match)]);
  return { platform: 'darwin', foreground: lines(out.stdout)[0] ?? '', windows: [], minimized: [] };
}

async function x11(match: string | null, run_: ExecFunction): Promise<WindowStateResult> {
  const active = await run_('xdotool', ['getactivewindow', 'getwindowname']);
  const foreground = lines(active.stdout)[0] ?? '';
  if (match === null) return { platform: 'linux', foreground, windows: [], minimized: [] };
  const out = await run_('xdotool', ['search', '--name', match, 'windowactivate', '--sync']);
  return { platform: 'linux', foreground: lines(out.stdout)[0] ?? foreground, windows: [], minimized: [] };
}




interface WindowReadOptions {
  platform?: string;
  exec?: ExecFunction;
}

export async function windowState({ platform = process.platform, exec = run }: WindowReadOptions = {}): Promise<WindowStateResult> {
  try {
    if (platform === 'win32') return await windows(exec);
    if (platform === 'darwin') return await apple(null, exec);
    if (platform === 'linux') return await x11(null, exec);
    return unsupported(platform, `window focus is not implemented on ${platform}`);
  } catch (error: unknown) {
    return unsupported(platform, String((error as Error)?.message ?? error).split('\n')[0] ?? '');
  }
}




export async function focusWindow(match: unknown = '', { platform = process.platform, exec = run }: WindowReadOptions = {}): Promise<FocusResult> {
  const wanted = String(match ?? '').trim();
  if (wanted === '') {
    const state = await windowState({ platform, exec });
    return {
      platform: state.platform ?? platform,
      match: '',
      focused: false,
      title: '',
      foreground: state.foreground ?? '',
      windows: state.windows ?? [],
      minimized: state.minimized ?? [],
      why: 'no match given; pass a piece of the window title to bring forward (e.g. "Google Chrome", "Google Docs")'
    };
  }
  try {
    const text = platform === 'win32'
      ? await windowsAsk('F', wanted, exec)
      : platform === 'darwin'
        ? (await exec('osascript', ['-e', APPLE_FOCUS(wanted)])).stdout
        : platform === 'linux'
          ? (await exec('xdotool', ['search', '--name', wanted, 'windowactivate', '--sync'])).stdout
          : null;
    if (text === null) return unsupported(platform, `window focus is not implemented on ${platform}`);
    const all = lines(text);
    const brought = all.filter((line) => line.startsWith('BROUGHT ')).map((line) => line.slice('BROUGHT '.length));
    const title = brought[brought.length - 1] ?? '';
    const after = all.length ? readWindows(all) : await windowState({ platform, exec });
    const focused = Boolean(title) && after.foreground.toLowerCase().includes(title.toLowerCase().slice(0, 24));
    return {
      platform,
      match: wanted,
      focused,
      title,
      foreground: after.foreground,
      windows: after.windows,
      minimized: after.minimized,
      why: focused
        ? ''
        : title
          ? `the machine brought ${JSON.stringify(title)} forward and then left ${JSON.stringify(after.foreground)} in front of it — something is taking the focus back`
          : `no window on this machine has ${JSON.stringify(wanted)} in its title`
    };
  } catch (error: unknown) {
    return unsupported(platform, String((error as Error)?.message ?? error).split('\n')[0] ?? '');
  }
}
