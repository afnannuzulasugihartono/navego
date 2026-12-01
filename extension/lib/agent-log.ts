













interface LogEntry {
  t: string;
  level: 'debug' | 'warn' | 'error';
  code: string;
  message: string;
  commandId: string | null;
}

interface FaultRow {
  code: string;
  message: string;
  count: number;
  firstAt?: string;
  lastAt?: string;
}

const scope = globalThis;

(() => {
  'use strict';

  if (!scope.NavegoBrowserId) {
    const nav = globalThis.navigator;
    const ua = String(nav?.userAgent || '');
    let brands: string[] = [];
    try {
      brands = (nav?.userAgentData?.brands ?? []).map((brand) => String(brand?.brand ?? ''));
    } catch {
      brands = [];
    }
    let brave = false;
    try {
      brave = nav?.brave?.isBrave?.() === true;
    } catch {
      brave = false;
    }
    const branded = brands.find((brand) => /brave|edge|opera|vivaldi|chromium|chrome/i.test(brand)) || '';
    let browserName = 'Unknown';
    if (brave) browserName = 'Brave';
    else if (/brave/i.test(branded)) browserName = 'Brave';
    else if (/edge/i.test(branded)) browserName = 'Edge';
    else if (/opera/i.test(branded)) browserName = 'Opera';
    else if (/vivaldi/i.test(branded)) browserName = 'Vivaldi';
    else if (/chromium/i.test(branded)) browserName = 'Chromium';
    else if (/Brave/i.test(ua)) browserName = 'Brave';
    else if (/Edg\//i.test(ua)) browserName = 'Edge';
    else if (/OPR\//i.test(ua)) browserName = 'Opera';
    else if (/Vivaldi/i.test(ua)) browserName = 'Vivaldi';
    else if (/Firefox/i.test(ua)) browserName = 'Firefox';
    else if (/Chrome/i.test(ua)) browserName = 'Chrome';
    scope.NavegoBrowserId = { browserName };
  }

  if (scope.NavegoLog) return;
  const MAX_ENTRIES = 200;
  const MAX_FAULTS = 20;
  const LEVELS = { debug: 10, warn: 30, error: 50 };
  const VALID = new Set(['debug', 'warn', 'error']);
  let threshold = LEVELS.warn;
  let buffer: LogEntry[] = [];
  let faults: FaultRow[] = [];
  let faultTotal = 0;



  function recordFault(entry: LogEntry) {
    faultTotal += 1;
    const key = entry.code + '|' + entry.message;
    const found = faults.find((row) => row.code + '|' + row.message === key);
    if (found) {
      found.count += 1;
      found.lastAt = entry.t;
      return;
    }
    faults.unshift({ code: entry.code, message: entry.message, count: 1, firstAt: entry.t, lastAt: entry.t });
    if (faults.length > MAX_FAULTS) faults = faults.slice(0, MAX_FAULTS);
  }

  function shape(code: unknown, message: unknown) {
    return {
      code: String(code || 'LOG').slice(0, 100),
      message: String(message ?? '').slice(0, 1000)
    };
  }
  function emit(level: 'debug' | 'warn' | 'error', code: unknown, message: unknown, fields?: { commandId?: unknown }) {
    const s = shape(code, message);
    const entry = {
      t: new Date().toISOString(),
      level,
      code: s.code,
      message: s.message,
      commandId: fields && typeof (fields as { commandId?: unknown }).commandId === 'string' ? (fields as { commandId?: unknown }).commandId as string : null
    };
    buffer.push(entry);
    if (buffer.length > MAX_ENTRIES) buffer = buffer.slice(buffer.length - MAX_ENTRIES);
    if (level === 'error') recordFault(entry);
    if (LEVELS[level] >= threshold) {
      const text = `[navego:${level}] ${entry.code} ${entry.message}`;
      if (level === 'error') console.error(text);
      else if (level === 'warn') console.warn(text);
      else console.debug(text);
    }
    return entry;
  }
  scope.NavegoLog = {
    configure(options: { level?: keyof typeof LEVELS } | undefined) {
      const level = options && options.level;
      if (!level || !VALID.has(level)) throw new Error('Invalid log level.');
      threshold = LEVELS[level];
    },
    log: emit,
    debug: (code: unknown, message: unknown, fields?: { commandId?: unknown }) => emit('debug', code, message, fields),
    warn: (code: unknown, message: unknown, fields?: { commandId?: unknown }) => emit('warn', code, message, fields),
    error: (code: unknown, message: unknown, fields?: { commandId?: unknown }) => emit('error', code, message, fields),
    entries() { return buffer.slice(); },
    clear() { buffer = []; },
    errors() { return faults.map((row) => ({ ...row })); },
    clearErrors() { faults = []; },
    errorCount() { return faultTotal; }
  };
})();
