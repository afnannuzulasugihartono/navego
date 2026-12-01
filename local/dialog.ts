



















import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const POWERSHELL = path.join(process.env.SystemRoot || process.env.WINDIR || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');









const SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Collections.Generic;

public class OperaDialog {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassNameW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr parent, EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="SendMessageTimeoutW")] public static extern IntPtr SendText(IntPtr h, uint m, IntPtr w, StringBuilder l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll", EntryPoint="SendMessageTimeoutW")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="PostMessageW")] public static extern bool Post(IntPtr h, uint m, IntPtr w, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }

  const uint WM_GETTEXT = 0x000D;
  const uint WM_SETTEXT = 0x000C;
  const uint BM_CLICK = 0x00F5;
  const uint SMTO_ABORTIFHUNG = 0x0002;

  public static string ClassOf(IntPtr h) { var s = new StringBuilder(256); GetClassNameW(h, s, 256); return s.ToString(); }
  public static string TitleOf(IntPtr h) { var s = new StringBuilder(512); GetWindowTextW(h, s, 512); return s.ToString(); }
  public static string Read(IntPtr h) {
    IntPtr r;
    var buf = new StringBuilder(1024);
    var size = SendText(h, WM_GETTEXT, (IntPtr)1024, buf, SMTO_ABORTIFHUNG, 1000, out r);
    return size == IntPtr.Zero ? "" : buf.ToString();
  }
  public static bool Write(IntPtr h, string text) {
    IntPtr r;
    return SendText(h, WM_SETTEXT, IntPtr.Zero, new StringBuilder(text), SMTO_ABORTIFHUNG, 1000, out r) != IntPtr.Zero;
  }
  public static bool Visible(IntPtr h) {
    if (!IsWindowVisible(h)) return false;
    RECT r; if (!GetWindowRect(h, out r)) return false;
    return r.Right > r.Left && r.Bottom > r.Top;
  }
}
"@

function Get-OperaDialog {
  $front = [OperaDialog]::GetForegroundWindow()
  if ([OperaDialog]::Visible($front) -and [OperaDialog]::ClassOf($front) -eq '#32770') { return $front }
  $found = [IntPtr]::Zero
  $cb = [OperaDialog+EnumProc]{
    param($h, $l)
    if ([OperaDialog]::Visible($h) -and [OperaDialog]::ClassOf($h) -eq '#32770') { $script:found = $h; return $false }
    return $true
  }
  [void][OperaDialog]::EnumWindows($cb, [IntPtr]::Zero)
  return $found
}

function Get-OperaChildren($parent) {
  $kids = New-Object System.Collections.ArrayList
  $cb = [OperaDialog+EnumProc]{
    param($h, $l)
    [void]$kids.Add($h)
    return $true
  }
  [void][OperaDialog]::EnumChildWindows($parent, $cb, [IntPtr]::Zero)
  return $kids
}

$mode = $args[0]
$text = if ($args.Length -gt 1) { $args[1] } else { '' }
$name = if ($args.Length -gt 2) { $args[2] } else { '' }

$dlg = Get-OperaDialog
if ($dlg -eq [IntPtr]::Zero) {
  ConvertTo-Json @{ open = $false; platform = 'win32'; why = 'no dialog is open on this machine' } -Compress
  exit 0
}

$children = Get-OperaChildren $dlg
$controls = @()
foreach ($child in $children) {
  $cls = [OperaDialog]::ClassOf($child)
  if (-not [OperaDialog]::Visible($child)) { continue }
  $controls += @{ cls = $cls; name = [OperaDialog]::TitleOf($child); text = [OperaDialog]::Read($child) }
}

if ($mode -eq 'state') {
  $fields = @($controls | Where-Object { $_.cls -eq 'Edit' })
  $field = if ($fields.Count -gt 0) { $fields[0] } else { $null }
  ConvertTo-Json @{
    open = $true
    platform = 'win32'
    title = [OperaDialog]::TitleOf($dlg)
    class = [OperaDialog]::ClassOf($dlg)
    field = if ($field) { $field.text } else { '' }
    buttons = @($controls | Where-Object { $_.cls -eq 'Button' } | ForEach-Object { $_.name })
    controls = $controls
    why = ''
  } -Compress -Depth 5
  exit 0
}

if ($mode -eq 'type') {
  $target = [IntPtr]::Zero
  foreach ($child in $children) {
    if ([OperaDialog]::ClassOf($child) -ne 'Edit') { continue }
    if ([OperaDialog]::Visible($child)) { $target = $child; break }
  }
  if ($target -eq [IntPtr]::Zero) {
    ConvertTo-Json @{ open = $true; platform = 'win32'; typed = $false; why = 'the dialog has no text field to type into' } -Compress
    exit 0
  }
  $ok = [OperaDialog]::Write($target, $text)
  ConvertTo-Json @{ open = $true; platform = 'win32'; typed = $ok; field = [OperaDialog]::Read($target); why = $(if ($ok) { '' } else { 'the field would not take the text' }) } -Compress
  exit 0
}

if ($mode -eq 'press') {
  $target = [IntPtr]::Zero
  $matched = ''
  foreach ($child in $children) {
    if ([OperaDialog]::ClassOf($child) -ne 'Button') { continue }
    $caption = [OperaDialog]::TitleOf($child)
    if ($caption.IndexOf($name, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $target = $child; $matched = $caption; break }
  }
  if ($target -eq [IntPtr]::Zero) {
    ConvertTo-Json @{ open = $true; platform = 'win32'; pressed = $false; buttons = @($controls | Where-Object { $_.cls -eq 'Button' } | ForEach-Object { $_.name }); why = ('no button on this dialog is called ' + $name) } -Compress -Depth 5
    exit 0
  }
  $sent = [OperaDialog]::Post($target, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero)
  if (-not $sent) {
    ConvertTo-Json @{ open = $true; platform = 'win32'; pressed = $false; why = 'the button refused the message' } -Compress
    exit 0
  }
  ConvertTo-Json @{ open = $true; platform = 'win32'; pressed = $true; button = $matched; why = '' } -Compress
  exit 0
}

ConvertTo-Json @{ open = $true; platform = 'win32'; why = ('unknown mode ' + $mode) } -Compress
`;

const powershell = (mode: string, ...rest: unknown[]) => run(POWERSHELL, [
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  `& { ${SCRIPT} } ${mode} ${rest.map((one) => `'${String(one).replace(/'/g, "''")}'`).join(' ')}`
], { timeout: 15000 });

const parse = async (mode: string, ...rest: unknown[]) => {
  const platform = process.platform;
  if (platform !== 'win32') {
    return { open: false, platform, why: `operating system dialogs are not driven on ${platform} yet` };
  }
  try {
    const { stdout } = await powershell(mode, ...rest);
    const parsed = JSON.parse(String(stdout ?? '').trim().split('\n').pop() ?? '');
    return { ...parsed, mode };
  } catch (error: unknown) {
    return { open: false, platform, mode, why: String((error as Error)?.message ?? error).split('\n')[0] };
  }
};

export function dialogState() {
  return parse('state');
}

export function dialogType(text: unknown) {
  return parse('type', String(text ?? ''));
}

export function dialogPress(name: unknown) {
  return parse('press', String(name ?? ''));
}
