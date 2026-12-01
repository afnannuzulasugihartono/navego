







































import {
  EDIT_POLLS,
  EDIT_POLL_MS,
  EDIT_SIGNATURE_EXPRESSION,
  FOCUS_EXPRESSION,
  KEY_BEAT_MS,
  describeKey,
  locateExpression,
  modifierMask,
  splitText
} from './page-expressions.js';

interface InputDeps {
  cdp: { send(method: string, params?: Record<string, unknown>): Promise<import('./cdp.js').CdpResult> };
  primitives: import('./types.js').JsonRecord;
  sleep: (ms: number) => Promise<unknown>;
  chunkSize?: number;
}

export function createInputMethods({ cdp, primitives, sleep, chunkSize = 2000 }: InputDeps) {
  const insertText = async (text: unknown) => {
    const parts = splitText(text, chunkSize);
    await Promise.all(parts.map((part) => cdp.send('Input.insertText', { text: part })));
    return { chunks: parts.length, chars: String(text ?? '').length };
  };

  const editSignature = async (): Promise<Record<string, unknown>> => {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: EDIT_SIGNATURE_EXPRESSION,
      returnByValue: true
    });
    const value = result?.value;
    return (typeof value === 'object' && value !== null ? value : { body: '', value: '', holds: false }) as Record<string, unknown>;
  };

  const moved = (before: Record<string, unknown>, after: Record<string, unknown>) => after.body !== before.body || after.value !== before.value;

  const sigLen = (sig: unknown) => Number(String(sig ?? '').split(':')[0]) || 0;

  const probeOf = (text: unknown) => String(text ?? '').replace(/^\s+/, '').slice(0, 32);

  const locateInsertion = async (text: unknown, before: Record<string, unknown>, after: Record<string, unknown>) => {
    const delta = (sigLen(after?.body) - sigLen(before?.body)) + (sigLen(after?.value) - sigLen(before?.value));
    const missed = { found: false, index: -1, field: false, delta };
    const probe = probeOf(text);
    if (!probe) return { ...missed, before: '', after: '' };
    try {
      const { result } = await cdp.send('Runtime.evaluate', {
        expression: locateExpression(probe),
        returnByValue: true
      });
      const at = result?.value as Record<string, unknown> | undefined;
      if (!at || typeof at.index !== 'number' || at.index < 0) {
        return { ...missed, before: String(at?.before ?? ''), after: '' };
      }
      return {
        found: true,
        index: at.index,
        field: at.field === true,
        before: String(at.before ?? ''),
        after: String(at.after ?? ''),
        delta
      };
    } catch {
      return { ...missed, before: '', after: '' };
    }
  };

  const waitForEdit = async (before: Record<string, unknown>) => {
    for (let ask = 0; ask < EDIT_POLLS; ask += 1) {
      if (ask > 0) await sleep(EDIT_POLL_MS);
      const now = await editSignature();
      if (moved(before, now)) return { moved: true, after: now };
    }
    return { moved: false, after: await editSignature() };
  };

  const focusNow = async (): Promise<Record<string, unknown> | null> => {
    try {
      const { result } = await cdp.send('Runtime.evaluate', {
        expression: FOCUS_EXPRESSION,
        returnByValue: true
      });
      const value = result?.value;
      return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  async function type(text: unknown) {
    const before = await editSignature();
    const out = await insertText(text);
    const seen = await waitForEdit(before);
    if (!seen.moved) {
      const focus = await focusNow();
      const where = focus?.tag
        ? `focus was on ${focus.trail}${focus.editable ? '' : ', which takes no text'}`
        : 'nothing on the page held focus';
      const typed = `typed ${out.chars} characters`;
      throw new Error(seen.after.holds
        ? `${typed} and nothing on the page changed: ${where} - browser_click({role, name}) the field that should receive it, or press Escape if a dialog is over it`
        : `${typed} into a page that holds no text and no field to receive them`);
    }
    return { ...out, landed: true, placed: await locateInsertion(text, before, seen.after) };
  }












  async function append(text: unknown) {
    const chars = String(text ?? '').length;
    await primitives.key('End', ['Control']);
    await primitives.settle();
    const typed = await type(text);
    const atEnd = typed.placed.found && String(typed.placed.after ?? '').trim() === '';
    return {
      ...typed,
      chars,
      atEnd,
      atEndWhy: typed.placed.found
        ? (atEnd ? 'nothing follows the inserted text' : `text follows it: "${String(typed.placed.after).trim().slice(0, 40)}"`)
        : 'the page could not say where the text went - read() is the proof on a canvas page'
    };
  }

  async function key(name: unknown, modifiers: readonly unknown[] = []) {
    const mask = modifierMask(modifiers);
    const descriptor = describeKey(name);
    const virtual = {
      key: descriptor.key,
      code: descriptor.code,
      windowsVirtualKeyCode: descriptor.windowsVirtualKeyCode,
      nativeVirtualKeyCode: descriptor.windowsVirtualKeyCode
    };


    if (mask !== 0) {
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: mask, ...virtual });
      await sleep(KEY_BEAT_MS);
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: mask, ...virtual });
      return { key: name, modifiers: mask };
    }

    const printable = Object.prototype.hasOwnProperty.call(descriptor, 'text');
    await cdp.send('Input.dispatchKeyEvent', printable
      ? { type: 'keyDown', modifiers: mask, ...descriptor }
      : { type: 'rawKeyDown', modifiers: mask, ...virtual });
    await sleep(KEY_BEAT_MS);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: mask, ...virtual });

    return { key: name, modifiers: mask };
  }




  async function keys(events: unknown) {

    const list = (events as Array<{ text?: unknown; key?: unknown; modifiers?: unknown[]; gapMs?: unknown }>) ?? [];
    if (!Array.isArray(events) || events.length === 0) throw new Error('keys needs a non-empty event array.');
    if (events.length > 100) throw new Error('keys holds at most 100 events.');
    for (const [index, event] of list.entries()) {
      const gapMs = Number(event?.gapMs ?? 0);
      if (!Number.isFinite(gapMs) || gapMs < 0 || gapMs > 2000) throw new Error(`event ${index} gap must be between 0 and 2000 ms.`);
      if (event?.text != null && event?.key != null) throw new Error(`event ${index} must be text or a key, not both.`);
      if (event?.text == null && event?.key == null) throw new Error(`event ${index} needs text or a key.`);
      if (event?.key != null) describeKey(event.key);
    }
    const started = Date.now();
    const before = await editSignature();
    let chords = 0;
    let chars = 0;
    let settled = false;
    interface InputJob {
      kind: 'text' | 'chord';
      go: () => Promise<{ chars?: number } | unknown>;
    }
    let run: InputJob[] = [];




    const reportMoved = async () => {
      if (chars === 0) {
        await primitives.settle();
        settled = true;
        return moved(before, await editSignature());
      }
      const focus = await focusNow();
      if (focus && focus.editable === false) return false;
      return (await waitForEdit(before)).moved;
    };

    const flush = async () => {
      for (const job of run) {
        const out = await job.go();
        if (job.kind === 'text') chars += (out as { chars?: number }).chars ?? 0;
        else chords += 1;
      }
      run = [];
    };
    for (const event of list) {
      const gapMs = Number(event.gapMs ?? 0);
      if (event.text != null) run.push({ kind: 'text', go: () => insertText(String(event.text)) });
      else run.push({ kind: 'chord', go: () => key(event.key, event.modifiers ?? []) });
      if (gapMs > 0) {
        await flush();
        await sleep(gapMs);
      }
    }
    await flush();
    return { events: list.length, chords, chars, moved: await reportMoved(), settled, execMs: Date.now() - started };
  }

  async function selectAll() {
    return key('a', ['Control']);
  }

  async function clear() {
    await selectAll();
    await key('Delete');
  }

  return { type, append, key, keys, selectAll, clear };
}
