















import nodeFs from 'node:fs';
import nodeOs from 'node:os';
import nodePath from 'node:path';

import { measureAx, probeSurface, buildProfile, describeProfile } from './surface-profile.js';
import { readLadder } from './read-strategy.js';
import { actionLadder } from './action-strategy.js';
import { filePrimitives } from './primitives-file.js';
import { createInputMethods } from './input.js';
import { createPointerMethods } from './pointer.js';
import { createObserveMethods } from './observe.js';
import { createWaits } from './waits.js';
import { createCanvasMethods, type OcrReader } from './canvas.js';
import { windowState as osWindowState } from './window-focus.js';
import { dialogState as osDialogState, dialogType as osDialogType, dialogPress as osDialogPress } from './dialog.js';

export interface PrimitivesFactoryOptions {
  chunkSize?: number;
  sleep?: (ms: number) => Promise<unknown>;
  fs?: typeof import('node:fs');
  os?: typeof import('node:os');
  path?: typeof import('node:path');
  now?: () => number;
  bridge?: boolean;
  ocr?: OcrReader | null;
}

interface PrimitivesCdp {
  send(method: string, params?: Record<string, unknown>): Promise<import('./cdp.js').CdpResult>;
}

export function createPrimitives(cdp: PrimitivesCdp, { chunkSize = 2000, sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)), fs = nodeFs, os = nodeOs, path = nodePath, now = Date.now, bridge = false, ocr = null }: PrimitivesFactoryOptions = {}) {
  const capped = (limit: unknown) => Math.min(Math.max(1, Number(limit) || 120), 500);






  const primitives: Record<string, any> = {
    async navigate(url: string) {
      const target = String(url || '').trim();
      if (!/^(https?|about):/i.test(target)) {
        throw new Error(`the drive refuses to navigate to ${target.split(':')[0] || 'an unspecified scheme'} URLs`);
      }
      await cdp.send('Page.enable');
      await cdp.send('Page.navigate', { url: target });
      return primitives.waitForIdle();
    },

    async front() {
      await cdp.send('Page.bringToFront', {});
      return true;
    },



    async reload() {
      await cdp.send('Page.enable');
      await cdp.send('Page.reload', { ignoreCache: false });
      return primitives.waitForIdle?.() ?? { reloaded: true };
    },



    async history(direction: unknown) {
      const step = direction === 'forward' ? 'forward' : 'back';
      const history = await cdp.send('Page.getNavigationHistory', {});
      const entries = Array.isArray(history?.entries) ? history.entries as Array<Record<string, unknown>> : [];
      const current = Number(history?.currentIndex);
      const target = step === 'back' ? current - 1 : current + 1;
      if (!entries.length || !Number.isInteger(current)) {
        throw new Error('this tab has no history to walk');
      }
      if (target < 0 || target >= entries.length) {
        throw new Error(`this tab has no ${step} page in its history (${entries.length} entries, at ${current})`);
      }
      const entry = entries[target] as Record<string, unknown>;
      await cdp.send('Page.navigateToHistoryEntry', { entryId: Number(entry.id) });
      await primitives.waitForIdle?.().catch(() => null);
      return {
        moved: step,
        entryId: Number(entry.id),
        url: String(entry.url ?? ''),
        title: String(entry.title ?? ''),
        entries: entries.length,
        from: current
      };
    },

    async ask(method: string, params: Record<string, unknown> = {}) {
      return cdp.send(method, params);
    },




    async evaluate(expression: string) {
      const reply = await cdp.send('Runtime.evaluate', {
        expression, returnByValue: true, awaitPromise: true
      });
      if (reply?.exceptionDetails) {

        const detail = reply.exceptionDetails as { text?: string; exception?: { description?: string } };
        throw new Error(`the page threw while evaluating: ${detail.text || 'unknown error'}${detail.exception?.description ? ` (${String(detail.exception.description).split('\n')[0]})` : ''}`);
      }
      return reply?.result?.value;
    },




    async surfaceProfile() {
      const probe = await probeSurface({ evaluate: primitives.evaluate });
      const ax = await measureAx({ ask: primitives.ask });
      const surface = buildProfile({ probe, ax });
      return {
        surface,
        strategy: readLadder(surface),
        action: actionLadder(surface),
        description: describeProfile(surface)
      };
    },




    async hasFocus() {
      const { result } = await cdp.send('Runtime.evaluate', {
        expression: 'document.hasFocus()',
        returnByValue: true
      });
      return result?.value === true;
    },




    async windowState() {
      try {
        const { bounds } = await cdp.send('Browser.getWindowForTarget', {});
        return {
          platform: process.platform,
          foreground: '',
          windows: [],
          minimized: bounds?.windowState === 'minimized' ? ['the browser window'] : [],
          ownWindow: true
        };
      } catch {
        return osWindowState();
      }
    },

    dialogState: () => osDialogState(),
    dialogType: (text: unknown) => osDialogType(text),
    dialogPress: (name: unknown) => osDialogPress(name)
  };

  const observe = createObserveMethods({ cdp, primitives, capped, sleep });
  Object.assign(primitives, observe);
  const { readState, readRows } = observe;

  const input = createInputMethods({ cdp, primitives, sleep, chunkSize });
  Object.assign(primitives, input);

  const pointer = createPointerMethods({ cdp, primitives });
  Object.assign(primitives, pointer);

  const canvas = createCanvasMethods({ primitives, readState, ocr });
  Object.assign(primitives, canvas);

  const waits = createWaits({ cdp, sleep, readState, readRows, read: () => primitives.read(), primitives, now });
  Object.assign(primitives, waits);

  Object.assign(primitives, filePrimitives(primitives, { cdp, sleep, fs, os, path, readState, bridge }));

  return primitives;
}
