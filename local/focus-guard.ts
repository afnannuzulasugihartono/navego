



























import { focusWindow, windowState } from './window-focus.js';
import type { FocusResult, WindowStateResult } from './window-focus.js';

export interface FocusGuardOptions {
  focus?: (match?: string) => Promise<FocusResult>;
  read?: () => Promise<WindowStateResult>;
  machineTtlMs?: number;
  settleMs?: number;
  sleep?: (ms: number) => Promise<unknown>;
  clock?: () => number;
}

export function createFocusGuard({
  focus = focusWindow,
  read = windowState,
  machineTtlMs = 1500,
  settleMs = 120,
  sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
  clock = () => Date.now()
}: FocusGuardOptions = {}) {
  let seen: { at: number; state: WindowStateResult | null } = { at: 0, state: null };

  const machine = async () => {
    if (clock() - seen.at < machineTtlMs && seen.state) return { state: seen.state, asked: false };
    const state = await read().catch(() => null);
    seen = { at: clock(), state };
    return { state, asked: true };
  };

  return async function ensureFront({ hasFocus, match = '' }: { hasFocus?: unknown; match?: string } = {}) {
    if (typeof hasFocus !== 'function') {
      return { window: 'this driver cannot tell whether the window is there', checked: 'nothing' };
    }
    if (await hasFocus().catch(() => false)) {
      return { window: 'the page hears input', checked: 'page' };
    }

    const { state, asked } = await machine();
    const wanted = String(match ?? '').trim().toLowerCase();









    const own = state?.ownWindow === true ? (state?.minimized ?? [])[0] ?? '' : '';
    const minimized = own || (wanted
      ? (state?.minimized ?? []).find((title) => String(title).toLowerCase().includes(wanted)) ?? ''
      : '');




    if (minimized) {
      const out = await focus(minimized);
      seen = { at: clock(), state: null };
      if (!out?.focused) {
        return {
          window: `the window is on the taskbar and the machine would not bring ${minimized} back: ${out?.why ?? 'it said nothing'}`,
          checked: 'machine',
          foreground: out?.foreground ?? state?.foreground ?? '',
          focused: false,
          blocked: true
        };
      }

      await sleep(settleMs).catch(() => null);
      const heard = await hasFocus().catch(() => false);
      return {
        window: heard
          ? `brought ${out.title} back from the taskbar`
          : `brought ${out.title} back from the taskbar, but the page still cannot hear input`,
        checked: 'machine',
        foreground: out?.foreground ?? state?.foreground ?? '',
        focused: heard,
        ...(heard ? {} : { blocked: true })
      };
    }
    return {
      window: `the page is in the background and hears input anyway; ${state?.foreground || 'another window'} is in front`,
      checked: asked ? 'machine' : 'memory',
      foreground: state?.foreground ?? ''
    };
  };
}




