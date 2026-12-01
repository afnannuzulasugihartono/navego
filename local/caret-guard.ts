

















import { SELECTION_STATE_EXPRESSION } from './page-expressions.js';
import { HARM_CARET_MOVE, HARM_NONE } from './read-strategy.js';






export interface SelectionMemory {
  restorable?: unknown;
  hostPath?: unknown;
  anchorOffset?: number;
  hostTextLength?: number;
  why?: unknown;
  [key: string]: unknown;
}

export function rememberedState(selection: unknown): SelectionMemory & { restorable: boolean; hostPath: string } {
  const seen = (selection && typeof selection === 'object' ? selection : {}) as Record<string, unknown>;
  const hostTextLength = Number(seen.hostTextLength) || 0;
  const anchorOffset = Number(seen.anchorOffset) || 0;
  const hostPath = typeof seen.hostPath === 'string' ? seen.hostPath : '';
  const restorable = Number(seen.rangeCount) > 0 && hostTextLength > 0;
  return {
    restorable,
    hostPath,
    anchorOffset,
    hostTextLength,
    why: restorable
      ? 'the selection names a position inside a node that holds text'
      : 'the selection carries no position inside any text, so there is nothing to put back'
  };
}

export function gateRead({ harm = HARM_NONE, allowCaretMove = false }: { harm?: string; allowCaretMove?: boolean } = {}) {
  if (harm === HARM_NONE) return { allowed: true, why: 'this read asks nothing of the page' };
  if (harm === HARM_CARET_MOVE) {
    return allowCaretMove === true
      ? { allowed: true, why: 'the caller recorded consent on this call' }
      : { allowed: false, why: 'this read moves the caret, and no consent was recorded on the call' };
  }
  return { allowed: false, why: 'this read changes content and is not a read' };
}

export function restoreVerdict({ before, after }: { before?: SelectionMemory | null; after?: SelectionMemory | null } = {}) {
  if (!before || before.restorable !== true) {
    return { restored: false, why: before?.why || 'there was no restorable position to return to' };
  }
  const same = before.hostPath === after?.hostPath
    && before.anchorOffset === after?.anchorOffset
    && before.hostTextLength === after?.hostTextLength;
  return same
    ? { restored: true, why: 'the selection is where it was left' }
    : { restored: false, why: 'the selection is not where it was left, so the restore did not take' };
}





export function createCaretGuard({ evaluate }: { evaluate: (expression: string) => Promise<unknown> }) {
  const remember = async () => {
    const selection = await evaluate(SELECTION_STATE_EXPRESSION);
    return { ...rememberedState(selection), selection };
  };


  const verdict = async (mark: SelectionMemory) => {
    const after = await evaluate(SELECTION_STATE_EXPRESSION);
    return restoreVerdict({ before: mark, after: after as SelectionMemory });
  };

  return { remember, verdict };
}
