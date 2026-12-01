
















(() => {
  'use strict';
  const scope = globalThis;
  if (scope.NavegoHoverSettle) return;

  const DEFAULTS = Object.freeze({ timeoutMs: 1500, intervalMs: 50, stableRounds: 2 });

  function clamp(value: unknown, min: number, max: number, fallback: number) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(number)));
  }

  function normalize(options?: { timeoutMs?: unknown; intervalMs?: unknown; stableRounds?: unknown; text?: unknown } | undefined) {
    const input = options || {};
    return {
      timeoutMs: clamp(input.timeoutMs, 50, 8000, DEFAULTS.timeoutMs),
      intervalMs: clamp(input.intervalMs, 25, 1000, DEFAULTS.intervalMs),
      stableRounds: clamp(input.stableRounds, 1, 10, DEFAULTS.stableRounds),
      text: String(input.text == null ? '' : input.text).trim().toLowerCase()
    };
  }

  function plan(state: { text?: unknown; observedText?: unknown; elapsedMs?: unknown; timeoutMs?: unknown; ariaExpanded?: unknown; previousAriaExpanded?: unknown; mutationVersion?: unknown; previousMutationVersion?: unknown; stableRounds?: unknown } | undefined) {
    const input = state || {};
    const wanted = String(input.text == null ? '' : input.text).trim().toLowerCase();

    if (wanted) {
      const seen = String(input.observedText == null ? '' : input.observedText).toLowerCase();
      if (seen.includes(wanted)) {
        return { done: true, reason: 'text_appeared', expectedText: wanted };
      }
      if (Number(input.elapsedMs) >= Number(input.timeoutMs)) {
        return { done: true, reason: 'text_timeout', expectedText: wanted };
      }
      return { done: false, reason: 'awaiting_text' };
    }

    if (input.ariaExpanded != null && input.previousAriaExpanded != null
      && input.ariaExpanded !== input.previousAriaExpanded) {
      return { done: true, reason: 'aria_expanded_changed' };
    }
    if (input.mutationVersion === input.previousMutationVersion) {
      return { done: true, reason: 'dom_stable', stableRounds: input.stableRounds };
    }
    if (Number(input.elapsedMs) >= Number(input.timeoutMs)) {
      return { done: true, reason: 'timeout' };
    }
    return { done: false, reason: 'mutating' };
  }

  scope.NavegoHoverSettle = Object.freeze({ DEFAULTS, normalize, plan });
})();
