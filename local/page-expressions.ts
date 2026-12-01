


















import { Buffer } from 'node:buffer';

const KEY_CODES: Record<string, KeyDescriptor> = Object.freeze({
  Enter: { windowsVirtualKeyCode: 13, code: 'Enter', key: 'Enter', text: '\r' },
  Tab: { windowsVirtualKeyCode: 9, code: 'Tab', key: 'Tab' },
  Backspace: { windowsVirtualKeyCode: 8, code: 'Backspace', key: 'Backspace' },
  Delete: { windowsVirtualKeyCode: 46, code: 'Delete', key: 'Delete' },
  Escape: { windowsVirtualKeyCode: 27, code: 'Escape', key: 'Escape' },
  ArrowDown: { windowsVirtualKeyCode: 40, code: 'ArrowDown', key: 'ArrowDown' },
  ArrowUp: { windowsVirtualKeyCode: 38, code: 'ArrowUp', key: 'ArrowUp' },
  ArrowLeft: { windowsVirtualKeyCode: 37, code: 'ArrowLeft', key: 'ArrowLeft' },
  ArrowRight: { windowsVirtualKeyCode: 39, code: 'ArrowRight', key: 'ArrowRight' },
  Home: { windowsVirtualKeyCode: 36, code: 'Home', key: 'Home' },
  End: { windowsVirtualKeyCode: 35, code: 'End', key: 'End' },
  Space: { windowsVirtualKeyCode: 32, code: 'Space', key: ' ', text: ' ' }
});

const MODIFIER_BITS = Object.freeze({ Alt: 1, Control: 2, Meta: 4, Shift: 8 });

const TEXT_KEY = /^[A-Za-z0-9]$/;

export interface KeyDescriptor {
  key: string;
  code: string;
  windowsVirtualKeyCode: number;
  text?: string;
}

export function describeKey(name: unknown): KeyDescriptor {
  const keyName = typeof name === 'string' ? name : String(name ?? '');
  const known = (KEY_CODES as Record<string, KeyDescriptor | undefined>)[keyName];
  if (known) return known;
  if (typeof name === 'string' && /^[0-9]$/.test(name)) {
    return { key: name, code: `Digit${name}`, windowsVirtualKeyCode: name.charCodeAt(0), text: name };
  }
  if (typeof name === 'string' && TEXT_KEY.test(name)) {
    return { key: name, code: `Key${name.toUpperCase()}`, windowsVirtualKeyCode: name.toUpperCase().charCodeAt(0), text: name };
  }
  if (typeof name === 'string' && name.length === 1) {
    const punct = PUNCTUATION.get(name);
    if (punct) return { key: name, code: punct[0], windowsVirtualKeyCode: punct[1], text: name };
  }
  throw new Error(`Unknown key: ${JSON.stringify(name)}. Use a named key or a single printable ASCII character.`);
}

const PUNCTUATION = new Map<string, readonly [string, number]>([
  ['_', ['Minus', 189]], ['-', ['Minus', 189]],
  ['=', ['Equal', 187]], ['+', ['Equal', 187]],
  ['[', ['BracketLeft', 219]], ['{', ['BracketLeft', 219]],
  [']', ['BracketRight', 221]], ['}', ['BracketRight', 221]],
  ['\\', ['Backslash', 220]], ['|', ['Backslash', 220]],
  [';', ['Semicolon', 186]], [':', ['Semicolon', 186]],
  ["'", ['Quote', 222]], ['"', ['Quote', 222]],
  ['`', ['Backquote', 192]], ['~', ['Backquote', 192]],
  [',', ['Comma', 188]], ['<', ['Comma', 188]],
  ['.', ['Period', 190]], ['>', ['Period', 190]],
  ['/', ['Slash', 191]], ['?', ['Slash', 191]],
  ['!', ['Digit1', 49]], ['@', ['Digit2', 50]], ['#', ['Digit3', 51]],
  ['$', ['Digit4', 52]], ['%', ['Digit5', 53]], ['^', ['Digit6', 54]],
  ['&', ['Digit7', 55]], ['*', ['Digit8', 56]], ['(', ['Digit9', 57]], [')', ['Digit0', 48]]
]);

const SNAPSHOT_ROLES = new Set([
  'button', 'link', 'menuitem', 'menu', 'toolbar', 'textbox', 'searchbox', 'combobox',
  'listbox', 'option', 'checkbox', 'radio', 'tab', 'switch', 'slider',
  'table', 'grid', 'row', 'gridcell', 'cell', 'columnheader', 'rowheader'
]);












































const SNAPSHOT_EXPRESSION = `(() => {
  const LIMIT = __LIMIT__;
  const ROLES = new Set(__ROLES__);
  const TAG_ROLE = {
    A: 'link', BUTTON: 'button', SELECT: 'combobox', TEXTAREA: 'textbox',
    TABLE: 'table', TR: 'row', TD: 'cell', TH: 'columnheader'
  };
  const INPUT_ROLE = {
    button: 'button', submit: 'button', reset: 'button', checkbox: 'checkbox',
    radio: 'radio', range: 'slider', search: 'searchbox', text: 'textbox',
    email: 'textbox', tel: 'textbox', url: 'textbox', password: 'textbox',
    number: 'textbox'
  };

  const roleOf = (el) => {
    const stated = (el.getAttribute('role') || '').split(' ')[0].toLowerCase();
    if (stated && ROLES.has(stated)) return stated;
    const tag = el.tagName;
    if (tag === 'INPUT') return INPUT_ROLE[(el.type || 'text').toLowerCase()] || null;
    if (tag === 'TH') return el.scope === 'row' ? 'rowheader' : 'columnheader';
    return TAG_ROLE[tag] || null;
  };

  const nameOf = (el) => {
    const label = el.getAttribute('aria-label');
    if (label) return label;
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy.split(' ')
        .map((id) => { const n = document.getElementById(id); return n ? (n.textContent || '') : ''; })
        .join(' ').trim();
      if (text) return text;
    }
    const alt = el.getAttribute('alt');
    if (alt) return alt;
    const placeholder = el.getAttribute('placeholder');
    if (placeholder) return placeholder;
    const title = el.getAttribute('title');
    if (title) return title;
    return (el.innerText || el.textContent || '').trim();
  };

  const valueOf = (el) => {
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (el.getAttribute('autocomplete') === 'one-time-code') return '';
      if (tag === 'INPUT') {
        const kind = (el.type || 'text').toLowerCase();
        if (kind === 'password' || kind === 'hidden') return '';
      }
      return typeof el.value === 'string' ? el.value : '';
    }
    const marked = el.querySelector('[aria-selected="true"], [aria-checked="true"]');
    return marked ? (marked.innerText || marked.textContent || '').trim() : '';
  };

  const CANDIDATES = 'button, a[href], input, select, textarea, table, tr, td, th, [role], [tabindex], [contenteditable]';
  const OVERLAYS = '[role~="menu"],[role~="dialog"],[role~="listbox"]';
  const out = [];
  const nodes = [];

  const tryRow = (el) => {
    const role = roleOf(el);
    if (!role || !ROLES.has(role)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') return;
    const value = valueOf(el);
    nodes.push(el);
    out.push({
      role,
      name: nameOf(el).slice(0, 80),
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
      node: nodes.length - 1,
      ...(value ? { value: value.slice(0, 80) } : {})
    });
  };

  const caretOf = () => {
    const usable = (r) => (r && (r.x !== 0 || r.y !== 0 || r.width !== 0 || r.height !== 0)) ? r : null;
    try {
      const sel = document.getSelection();
      if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
      const r = usable(sel.getRangeAt(0).getBoundingClientRect());
      if (!r) return null;
      return { x: Math.round(r.x), y: Math.round(r.y) };
    } catch { return null; }
  };

  collect: {
    for (const box of document.querySelectorAll(OVERLAYS)) {
      if (box.parentElement && box.parentElement.closest(OVERLAYS)) continue;
      tryRow(box);
      for (const el of box.querySelectorAll(CANDIDATES)) {
        if (out.length >= LIMIT) break collect;
        tryRow(el);
      }
      if (out.length >= LIMIT) break collect;
    }
    for (const el of document.querySelectorAll(CANDIDATES)) {
      if (out.length >= LIMIT) break;
      if (el.closest(OVERLAYS)) continue;
      tryRow(el);
    }
  }
  const caret = caretOf();
  if (caret) out.push({ role: 'caret', name: 'text caret', x: caret.x, y: caret.y });

  // THE ROWS KEEP THEIR ELEMENTS. A snapshot reports where things were; by
  // the time an agent acts on it the page has moved, a menu has closed, a list
  // has scrolled — and the coordinate is a point in the past. The elements stay
  // here beside their rows so a row can be resolved to the node itself and
  // measured again at the moment of the click. The caret row has no element: it
  // is a range in a document, and its coordinates are the only honest answer.
  window.__operaNodes = nodes;
  return out;
})()`;










export const FOCUS_EXPRESSION = `(() => {
  let deep = document.activeElement;
  const trail = [];
  while (deep) {
    trail.push(deep.tagName.toLowerCase()
      + (deep.id ? '#' + deep.id : '')
      + (deep.getAttribute && deep.getAttribute('role') ? '[' + deep.getAttribute('role') + ']' : ''));
    if (deep.shadowRoot && deep.shadowRoot.activeElement) deep = deep.shadowRoot.activeElement;
    else break;
  }
  return {
    trail: trail.join(' > ') || 'nothing',
    tag: deep ? deep.tagName : null,
    editable: deep ? (deep.isContentEditable === true || deep.tagName === 'INPUT' || deep.tagName === 'TEXTAREA') : false
  };
})()`;

export const HANDLE_PREFIX = 'opera-';









export const centreOf = (quad: readonly number[]) => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i + 1 < quad.length; i += 2) {
    const x = quad[i];
    const y = quad[i + 1];
    if (x !== undefined) xs.push(x);
    if (y !== undefined) ys.push(y);
  }
  return {
    x: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length),
    y: Math.round(ys.reduce((a, b) => a + b, 0) / ys.length)
  };
};

export function snapshotExpression(limit: number): string {
  return SNAPSHOT_EXPRESSION
    .replace('__LIMIT__', String(limit))
    .replace('__ROLES__', JSON.stringify([...SNAPSHOT_ROLES]));
}































export const UPLOAD_FIND_ATTEMPTS = 5;
export const UPLOAD_FIND_GAP_MS = 400;







































export const DROP_PHASE_GAP_MS = 120;
export const DROP_FRONT_SETTLE_MS = 700;
export const DROP_SETTLE_MS = 900;
const DRAG_MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.json': 'application/json'
};





export function dragMimeType(filename: unknown): string {
  const name = String(filename ?? '');
  const dot = name.lastIndexOf('.');
  return (dot < 0 ? null : (DRAG_MIME_TYPES as Record<string, string | undefined>)[name.slice(dot).toLowerCase()]) ?? 'application/octet-stream';
}





export const DROP_PHASES = Object.freeze(['dragEnter', 'dragOver', 'dragOver', 'drop']);

export const UPLOAD_INPUT_EXPRESSION = `(() => {
  const seen = new Set();
  const scan = (root) => {
    if (!root || seen.has(root)) return null;
    seen.add(root);
    const direct = root.querySelector ? root.querySelector('input[type=file]') : null;
    if (direct) return direct;
    const elements = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (const el of elements) {
      if (el.shadowRoot) {
        const hit = scan(el.shadowRoot);
        if (hit) return hit;
      }
      if (el.tagName === 'IFRAME') {
        try {
          const inner = el.contentDocument;
          if (inner) {
            const hit = scan(inner);
            if (hit) return hit;
          }
        } catch {}
      }
    }
    return null;
  };
  return scan(document);
})()`;



















export const SELECTION_STATE_EXPRESSION = `(() => {
  const frames = [document, ...[...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument; } catch { return null; } }).filter(Boolean)];
  const stateOf = (doc, sel, frame) => {
    const node = sel.getRangeAt(0).startContainer;
    const host = node.nodeType === 3 ? node.parentElement : node;
    const path = [];
    let here = host;
    while (here && here.parentElement) {
      path.push([...here.parentElement.children].indexOf(here));
      here = here.parentElement;
    }
    const textIndex = node.nodeType === 3 && node.parentElement ? [...node.parentElement.childNodes].indexOf(node) : -1;
    return {
      frame,
      rangeCount: sel.rangeCount,
      collapsed: sel.isCollapsed,
      anchorOffset: sel.anchorOffset,
      text: String(sel),
      hostPath: host ? path.reverse().join('/') + ':' + textIndex : '',
      hostTextLength: host ? String(node.textContent || '').length : 0
    };
  };
  const nothing = { frame: -1, rangeCount: 0, collapsed: null, anchorOffset: 0, text: '', hostPath: '', hostTextLength: 0 };
  let caret = null;
  let richest = null;
  for (let frame = 0; frame < frames.length; frame += 1) {
    let sel = null;
    try { sel = frames[frame].getSelection ? frames[frame].getSelection() : null; } catch { continue; }
    if (!sel || sel.rangeCount === 0) continue;
    const state = stateOf(frames[frame], sel, frame);
    if (!caret) caret = state;
    if (!richest || state.text.length > richest.text.length) richest = state;
  }
  return richest || caret || nothing;
})()`;





export const PAGE_STATE_TEXT_EXPRESSION = `({
  title: document.title,
  url: location.href,
  text: document.body ? document.body.innerText : "",
  ready: document.readyState
})`;

export function modifierMask(modifiers: readonly unknown[] = []): number {
  return modifiers.reduce<number>((mask, name) => {
    const bit = (MODIFIER_BITS as Record<string, number | undefined>)[String(name)];
    if (bit === undefined) throw new Error(`Unknown modifier: ${JSON.stringify(name)}. Use one of ${Object.keys(MODIFIER_BITS).join(', ')}.`);
    return mask | bit;
  }, 0);
}

export function splitText(text: unknown, size: number): string[] {
  const value = String(text ?? '');
  if (value.length === 0) return [];
  const out: string[] = [];
  for (let i = 0; i < value.length; i += size) out.push(value.slice(i, i + size));
  return out;
}














export const KEY_BEAT_MS = 16;


























const SOF = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf];

export const imageSize = async (data: unknown, format: unknown) => {
  const bytes = Buffer.from(String(data ?? ''), 'base64');
  if (format === 'png' && bytes.length > 24) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (format === 'jpeg') {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) break;
      const marker = bytes.readUInt8(at + 1);
      const length = bytes.readUInt16BE(at + 2);
      const frame = SOF.includes(marker);
      if (frame) return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
      at += 2 + length;
    }
  }
  return { width: 0, height: 0 };
};























export const locateExpression = (probe: unknown) => `(() => {
  const t = document.body ? String(document.body.innerText || '').replace(/\\s+/g, ' ') : '';
  const el = document.activeElement;
  const tag = el ? el.tagName : '';
  const editable = Boolean(el) && (el.isContentEditable === true || /^(INPUT|TEXTAREA)$/i.test(tag));
  const v = editable ? String(el.value != null ? el.value : el.textContent || '').replace(/\\s+/g, ' ') : '';
  const probe = ${JSON.stringify(probe)}.replace(/\\s+/g, ' ');
  const inBody = t.lastIndexOf(probe);
  const inValue = inBody >= 0 ? -1 : v.lastIndexOf(probe);
  const at = inBody >= 0 ? inBody : inValue;
  const hay = inBody >= 0 ? t : v;
  return {
    index: at,
    field: inBody < 0 && inValue >= 0,
    before: at < 0 ? t.slice(-40) : hay.slice(Math.max(0, at - 40), at),
    after: at < 0 ? '' : hay.slice(at + probe.length, at + probe.length + 40),
    len: t.length
  };
})() /*opera-locate*/`;

export const hitExpression = (x: unknown, y: unknown) => `(() => {
  const el = document.elementFromPoint(${Math.round(Number(x) || 0)}, ${Math.round(Number(y) || 0)});
  if (!el) return null;
  const get = (name) => (el.getAttribute ? el.getAttribute(name) : null);
  const name = get('aria-label') || (typeof el.value === 'string' ? el.value : '') || el.innerText || el.textContent || '';
  return { tag: el.tagName || '', role: get('role') || '', name: String(name).trim().slice(0, 60) };
})() /*opera-hit*/`;













export const scrollExpression = (probe: unknown) => `(() => {
  const wanted = ${JSON.stringify(probe ?? null)};
  const doc = document.scrollingElement || document.documentElement;
  const viewport = { w: window.innerWidth, h: window.innerHeight };
  const onScreen = (box) => box.bottom > 0 && box.top < viewport.h && box.right > 0 && box.left < viewport.w;
  const canMove = (el) => el && el.scrollHeight - el.clientHeight > 40 && el.clientHeight > 80;
  const nameOf = (el) => el === doc
    ? 'document'
    : String(el.tagName || '').toLowerCase() + (el.className ? '.' + String(el.className).split(' ').slice(0, 2).join('.') : '');
  const lastText = (() => {
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    let last = null;
    let node = walker.nextNode();
    while (node) {
      if ((node.nodeValue || '').trim()) last = node;
      node = walker.nextNode();
    }
    return last ? last.parentElement : null;
  })();
  const pickScroller = () => {
    const all = document.querySelectorAll('div, main, section');
    const rooms = [];
    for (const el of all) {
      if (canMove(el)) rooms.push(el);
    }
    rooms.sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight));
    // THE DOCUMENT DOES NOT WIN BY BEING FIRST. Measured live on a Google Doc:
    // the window itself has 56 pixels of travel - the toolbar strip - and the
    // document below it has 21,874, so preferring the window scrolls 56 pixels and
    // reports a page that barely moved. The container with the most room is the page
    // the caller meant; the window only wins by having more of it.
    const best = rooms[0];
    const docRoom = canMove(doc) ? doc.scrollHeight - doc.clientHeight : 0;
    const bestRoom = best ? best.scrollHeight - best.clientHeight : 0;
    if (canMove(doc) && docRoom >= bestRoom) return doc;
    return best ?? doc;
  };
  const before = { x: Math.round(window.scrollX), y: Math.round(window.scrollY) };
  let root = doc;
  let target = { found: false, visible: false, y: 0, text: '' };
  const finish = (extra) => ({
    from: before,
    to: { x: Math.round(window.scrollX), y: Math.round(window.scrollY) },
    root: nameOf(root),
    target,
    ...extra
  });
  if (wanted && typeof wanted === 'object' && wanted.selector) {
    const el = document.querySelector(wanted.selector);
    if (el) {
      root = pickScroller();
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      const box = el.getBoundingClientRect();
      target = { found: true, visible: onScreen(box), y: Math.round(box.top), text: (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60) };
    }
    return finish({ scroller: { name: nameOf(root), from: 0, to: 0 }, movedPx: target.visible ? 1 : 0, atEnd: false });
  }
  if (wanted && typeof wanted === 'object' && wanted.text) {
    const needle = String(wanted.text).replace(/\\s+/g, ' ').trim();
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    let hit = null;
    let node = walker.nextNode();
    while (node && !hit) {
      const one = (node.nodeValue || '').replace(/\\s+/g, ' ').trim();
      if (one && (one === needle || one.includes(needle))) hit = node.parentElement;
      node = walker.nextNode();
    }
    if (hit) {
      root = pickScroller();
      hit.scrollIntoView({ block: 'center', inline: 'nearest' });
      const box = hit.getBoundingClientRect();
      target = { found: true, visible: onScreen(box), y: Math.round(box.top), text: (hit.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60) };
    }
    return finish({ scroller: { name: nameOf(root), from: 0, to: 0 }, movedPx: target.visible ? 1 : 0, atEnd: false });
  }
  root = pickScroller();
  const from = Math.round(root.scrollTop);
  if (wanted && typeof wanted === 'object' && wanted.end) root.scrollTop = root.scrollHeight;
  else root.scrollTop = from + (Number(wanted && wanted.y) || 0);
  const to = Math.round(root.scrollTop);
  const endVisible = lastText ? onScreen(lastText.getBoundingClientRect()) : false;
  const exhausted = to + root.clientHeight >= root.scrollHeight - 8;
  const atEnd = wanted && typeof wanted === 'object' && wanted.end ? endVisible : false;
  return finish({
    scroller: { name: nameOf(root), from, to },
    movedPx: Math.abs(to - from),
    atEnd,
    exhausted,
    travelPx: Math.round(root.scrollHeight - root.clientHeight)
  });
})() /*opera-scroll*/`;















export const computedExpression = (probe: unknown) => `(() => {
  const probe = ${JSON.stringify(probe ?? {})};
  let el = null;
  if (probe.selector) el = document.querySelector(probe.selector);
  else if (typeof probe.x === 'number' && typeof probe.y === 'number') el = document.elementFromPoint(probe.x, probe.y);
  if (!el) return null;
  const style = window.getComputedStyle(el);
  const box = el.getBoundingClientRect();
  const name = el.getAttribute('aria-label') || (typeof el.value === 'string' ? el.value : '') || el.innerText || el.textContent || '';
  const rect = {
    x: Math.round(box.left), y: Math.round(box.top),
    w: Math.round(box.width), h: Math.round(box.height),
    onScreen: box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth,
    clipped: box.bottom > window.innerHeight || box.right > window.innerWidth
  };
  return {
    tag: el.tagName || '',
    role: el.getAttribute('role') || '',
    name: String(name).replace(/\s+/g, ' ').trim().slice(0, 60),
    rect,
    font: style.fontFamily ? style.fontFamily.split(',')[0].replace(/["']/g, '').trim() : '',
    size: style.fontSize || '',
    weight: style.fontWeight || '',
    color: style.color || '',
    background: style.backgroundColor || '',
    display: style.display || '',
    visibility: style.visibility || '',
    opacity: style.opacity || '',
    disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true'
  };
})() /*opera-computed*/`;

export const EDIT_SIGNATURE_EXPRESSION = `(() => {
  const el = document.activeElement;
  const tag = el ? el.tagName : '';
  const editable = Boolean(el) && (el.isContentEditable === true || /^(INPUT|TEXTAREA)$/i.test(tag));
  const body = document.body ? String(document.body.innerText || '') : '';
  const value = editable ? String(el.value != null ? el.value : el.textContent || '') : '';
  return {
    body: body.length + ':' + body.slice(-160),
    value: value.length + ':' + value.slice(-80),
    holds: editable || body.trim().length > 0
  };
})()`;











export const EDIT_POLL_MS = 150;
export const EDIT_POLLS = 12;


















export const SETTLE_QUIET_MS = 32;
export const SETTLE_MAX_MS = 120;
export const SETTLE_POLL_MS = 8;

export const SETTLE_ARM_EXPRESSION = `(() => {
  const key = '__operaSettle';
  const old = window[key];
  if (old?.observer) return { kept: true, changes: old.changes };
  const started = performance.now();
  const state = { started, lastChange: started, changes: 0, observer: null };
  state.observer = new MutationObserver(() => {
    state.changes += 1;
    state.lastChange = performance.now();
  });
  try {
    state.observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  } catch { /* settling a page that refuses observation is still cheaper than not looking */ }
  window[key] = state;
  return { kept: false, changes: 0 };
})() /*opera-settle-arm*/`;

export const SETTLE_READ_EXPRESSION = `(() => {
  const state = window.__operaSettle;
  if (!state) return { missing: true };
  const now = performance.now();
  return {
    changes: state.changes,
    quietMs: Math.max(0, Math.round(now - state.lastChange)),
    elapsedMs: Math.max(0, Math.round(now - state.started)),
    visibility: document.visibilityState
  };
})() /*opera-settle-read*/`;









export const SERP_EXPRESSION = `(() => {
  const MAX_TEXT = 200000;
  const MAX_LINKS = 500;
  const links = [...document.querySelectorAll('a[href]')].slice(0, MAX_LINKS).map((anchor) => ({
    href: anchor.href,
    text: (anchor.innerText || anchor.textContent || '').replace(/\\s+/g, ' ').trim()
  }));
  const rawText = document.body ? document.body.innerText : '';
  const truncated = rawText.length > MAX_TEXT || document.querySelectorAll('a[href]').length > MAX_LINKS;
  const text = rawText.slice(0, MAX_TEXT);
  return { text, url: location.href, title: document.title, links, truncated };
})()`;












export function controlsExpression(limit: number): string {
  return `(() => {
    const LIMIT = ${limit};
    const SELECTOR = 'a[href], button, input, textarea, select, summary, details, [role="button"], [role="link"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="textbox"], [role="searchbox"], [role="combobox"], [role="slider"], [role="spinbutton"], [contenteditable="true"], [onclick]';
    const ROLE_OF = { A: 'link', BUTTON: 'button', INPUT: 'textbox', TEXTAREA: 'textbox', SELECT: 'combobox', SUMMARY: 'button', DETAILS: 'group' };
    const nameOf = (el) => {
      const aria = el.getAttribute ? (el.getAttribute('aria-label') || '') : '';
      if (aria.trim()) return aria.trim();
      const labelledby = el.getAttribute ? el.getAttribute('aria-labelledby') : '';
      if (labelledby) {
        const parts = labelledby.split(/\\s+/).map((id) => {
          const node = document.getElementById(id);
          return node ? (node.innerText || node.textContent || '') : '';
        });
        const joined = parts.join(' ').replace(/\\s+/g, ' ').trim();
        if (joined) return joined;
      }
      const text = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      if (text) return text.slice(0, 120);
      const value = typeof el.value === 'string' ? el.value.trim() : '';
      if (value) return value.slice(0, 120);
      const title = el.getAttribute ? (el.getAttribute('title') || '') : '';
      if (title.trim()) return title.trim();
      const placeholder = el.getAttribute ? (el.getAttribute('placeholder') || '') : '';
      if (placeholder.trim()) return placeholder.trim();
      const alt = el.querySelector ? el.querySelector('img[alt]') : null;
      if (alt && alt.getAttribute('alt')) return alt.getAttribute('alt').trim();
      return '';
    };
    const roleOf = (el) => {
      const role = el.getAttribute ? (el.getAttribute('role') || '') : '';
      if (role.trim()) return role.trim().split(' ')[0];
      const type = (el.getAttribute ? el.getAttribute('type') : '') || '';
      if (el.tagName === 'INPUT') {
        if (type === 'checkbox') return 'checkbox';
        if (type === 'radio') return 'radio';
        if (type === 'submit' || type === 'button' || type === 'reset') return 'button';
        if (type === 'range') return 'slider';
        if (type === 'number') return 'spinbutton';
        if (type === 'search') return 'searchbox';
        return 'textbox';
      }
      return ROLE_OF[el.tagName] || el.tagName.toLowerCase();
    };
    // EVERY ROW SAYS WHAT KIND OF THING IT IS.
    // A page read mixes words and controls; the caller has to know which is which before it acts, so the kind is named once here rather than inferred from the role at every call site.
    const kindOf = (role) => {
      if (['button', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'tab', 'option', 'summary'].includes(role)) return 'button';
      if (role === 'link') return 'link';
      if (['textbox', 'searchbox', 'combobox', 'spinbutton', 'slider', 'checkbox', 'radio', 'switch'].includes(role)) return 'field';
      return 'control';
    };
    const hiddenWhy = (el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none') return 'display:none';
      if (style.visibility === 'hidden' || style.visibility === 'collapse') return 'visibility:hidden';
      if (Number(style.opacity) === 0) return 'opacity:0';
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return 'no box';
      if (el.closest && el.closest('[hidden]')) return 'hidden attribute';
      if (el.closest && el.closest('[aria-hidden="true"]')) return 'aria-hidden';
      return '';
    };
    const out = [];
    const seen = new Set();
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (out.length >= LIMIT) break;
      const hidden = hiddenWhy(el);
      const name = nameOf(el);
      if (!name && hidden) continue;
      const rect = el.getBoundingClientRect();
      const row = {
        role: roleOf(el),
        name: name || '(no name)',
        hidden: hidden ? true : false,
        why: hidden,
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        expanded: el.getAttribute ? (el.getAttribute('aria-expanded') || '') : '',
        haspopup: el.getAttribute ? (el.getAttribute('aria-haspopup') || '') : '',
        tag: el.tagName.toLowerCase()
      };
      row.kind = kindOf(row.role);
      if (!hidden) {
        row.x = Math.round(rect.x + rect.width / 2);
        row.y = Math.round(rect.y + rect.height / 2);
        row.w = Math.round(rect.width);
        row.h = Math.round(rect.height);
      }
      const key = row.role + '|' + row.name + '|' + row.tag;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(row);
    }
    return out;
  })()`;
}




export const HEADINGS_EXPRESSION = `(() => {
  const out = [];
  for (const el of document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')) {
    const text = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
    if (!text) continue;
    const level = Number(el.getAttribute('aria-level')) || Number(String(el.tagName).slice(1)) || 0;
    out.push({ level: Number.isFinite(level) ? level : 0, text: text.slice(0, 120) });
    if (out.length >= 200) break;
  }
  return out;
})()`;






export function findTextExpression(text: string, all = true, budget = 20000): string {
  return `(() => {
    const NEEDLE = ${JSON.stringify(text)}.toLowerCase();
    const ALL = ${all ? 'true' : 'false'};
    let left = ${budget};
    const out = [];
    const seen = new Set();
    const push = (row) => {
      const key = Math.round(row.x) + ',' + Math.round(row.y) + '|' + row.text;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ index: out.length, ...row });
    };
    const boxOf = (range) => {
      const r = range.getBoundingClientRect();
      return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const visit = (root, frame) => {
      if (left <= 0) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node && left > 0; node = walker.nextNode()) {
        left -= 1;
        const value = String(node.nodeValue || '');
        if (!value || !value.toLowerCase().includes(NEEDLE)) continue;
        const lower = value.toLowerCase();
        let from = 0;
        for (;;) {
          const at = lower.indexOf(NEEDLE, from);
          if (at < 0) break;
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, Math.min(value.length, at + NEEDLE.length));
          const box = boxOf(range);
          if (box.w || box.h) push({ text: value.slice(at, at + 120).replace(/\\s+/g, ' ').trim(), source: 'text', frame, ...box });
          if (!ALL) return;
          from = at + Math.max(1, NEEDLE.length);
        }
      }
      for (const el of root.querySelectorAll('[aria-label], [title]')) {
        if (left <= 0) break;
        left -= 1;
        const label = String(el.getAttribute('aria-label') || el.getAttribute('title') || '');
        if (!label.toLowerCase().includes(NEEDLE)) continue;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        push({ text: label.slice(0, 120), source: 'aria', frame, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) });
        if (!ALL) return;
      }
      for (const el of root.querySelectorAll('*')) {
        if (left <= 0) break;
        left -= 1;
        if (el.shadowRoot) visit(el.shadowRoot, frame + '>shadow');
        if (el.tagName === 'IFRAME') {
          try { if (el.contentDocument) visit(el.contentDocument, frame + '>iframe'); } catch { /* a cross-origin frame has no document to walk */ }
        }
      }
    };
    visit(document, 'top');
    return { matches: out, count: out.length, exhausted: left <= 0 };
  })()`;
}





export function selectTextExpression(text: string): string {
  return `(() => {
    const found = window.find(${JSON.stringify(text)}, false, false, true, false, true, false);
    const selection = window.getSelection();
    return {
      selected: found === true,
      text: String(selection && selection.toString ? selection.toString() : '').slice(0, 400),
      ranges: selection && selection.rangeCount ? selection.rangeCount : 0
    };
  })()`;
}
