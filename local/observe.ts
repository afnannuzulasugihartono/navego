



























import { findNode, menuTreeExpression, nearestNames, revealOf, stateOf } from './menu-tree.js';
import type { CdpResult } from './cdp.js';
import type { AxRow } from './types.js';
import { maskCredentialUrl } from './gates.js';
import {
  HANDLE_PREFIX,
  PAGE_STATE_TEXT_EXPRESSION,
  SETTLE_POLL_MS,
  computedExpression,
  controlsExpression,
  imageSize,
  scrollExpression,
  snapshotExpression
} from './page-expressions.js';





const VIEWPORT_EXPRESSION = `({
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: window.devicePixelRatio
})`;






const PAGE_STATE_EXPRESSION = `(() => {
  const body = document.body ? document.body.innerText : '';
  const active = document.activeElement;
  let focus = null;
  if (active && active !== document.body) {
    const name = (active.getAttribute('aria-label')
      || active.getAttribute('placeholder')
      || active.getAttribute('title')
      || active.innerText
      || active.textContent
      || '').trim();
    focus = {
      tag: active.tagName,
      role: active.getAttribute('role') || '',
      name: name.slice(0, 60)
    };
  }
  return { url: location.href, title: document.title, textChars: body.length, focus };
})()`;





const PAGE_LOOK_EXPRESSION = (limit: number) => `(() => {
  const rows = ${snapshotExpression(limit)};
  const state = ${PAGE_STATE_EXPRESSION};
  return { rows, state };
})()`;






interface CaptureOptions {
  format?: string;
  quality?: number;
  fullPage?: boolean;
}



interface ScrollTarget {
  found?: boolean;
  visible?: boolean;
  y?: number;
  text?: string;
}

interface ScrollSeen {
  movedPx?: number;
  atEnd?: boolean;
  exhausted?: boolean;
  travelPx?: number;
  root?: string;
  target?: ScrollTarget;
  [key: string]: unknown;
}



interface ObserveDeps {
  cdp: { send(method: string, params?: Record<string, unknown>): Promise<CdpResult> };
  primitives: import('./types.js').JsonRecord;
  capped: (limit: unknown) => number;
  sleep?: (ms: number) => Promise<unknown>;
}

const rowsOf = (value: unknown): AxRow[] => (Array.isArray(value) ? (value as AxRow[]) : []);
const recordOf = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {});

function scrollWhy({ seen, wanted, end }: { seen: ScrollSeen; wanted: unknown; end: boolean }) {
  if (wanted && !seen.target?.found) {
    const named = JSON.stringify(String(wanted).slice(0, 40));
    return `found nothing on this page for ${named} - read() to see what the page holds`;
  }
  if (end && !seen.atEnd) {
    if (seen.exhausted) {
      return `${seen.root} is as far as it goes, and this page cannot show that its last words are on screen - the text it reports is not the text it draws, so shot() or read() is the proof`;
    }
    return `moved ${seen.movedPx} of the way and the page still has text below`;
  }
  if (!seen.movedPx && !seen.target?.visible) {
    return `nothing moved: ${seen.root} had no room to move (travelPx ${seen.travelPx ?? 'unknown'})`;
  }
  return '';
}

export function createObserveMethods({ cdp, primitives, capped, sleep = () => Promise.resolve() }: ObserveDeps) {
  const readRows = async (limit: number): Promise<AxRow[]> => {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: snapshotExpression(limit),
      returnByValue: true,
      awaitPromise: false
    });
    return rowsOf(result?.value);
  };

  const readState = async (): Promise<Record<string, unknown>> => {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: PAGE_STATE_TEXT_EXPRESSION,
      returnByValue: true
    });
    const state = recordOf(result?.value ?? { title: '', url: '', text: '' });
    return { ...state, url: maskCredentialUrl(state.url) };
  };

  const pageState = async (): Promise<Record<string, unknown>> => {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: PAGE_STATE_EXPRESSION,
      returnByValue: true
    });
    const state = recordOf(result?.value ?? { url: '', title: '', textChars: 0, focus: null });
    return { ...state, url: maskCredentialUrl(state.url) };
  };





  const pageLook = async ({ limit = 120 }: { limit?: number | undefined } = {}) => {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: PAGE_LOOK_EXPRESSION(capped(limit)),
      returnByValue: true,
      awaitPromise: false
    });
    const seen = recordOf(result?.value);
    const rows = rowsOf(seen.rows);
    const state = recordOf(seen.state ?? { url: '', title: '', textChars: 0, focus: null });
    return {
      rows: rows.map(({ node: _node, ...row }) => row),
      state: { ...state, url: maskCredentialUrl(state.url) }
    };
  };

  async function viewport(): Promise<{ width: number; height: number; dpr: number }> {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: VIEWPORT_EXPRESSION,
      returnByValue: true
    });
    const view = recordOf(result?.value);
    return {
      width: Number(view.width) || 0,
      height: Number(view.height) || 0,
      dpr: Number(view.dpr) || 1
    };
  }





  async function captureSized({ format = 'jpeg', quality = 60, fullPage = false }: CaptureOptions = {}) {
    const view = await viewport();
    const { data, road } = await capture({ format, quality, fullPage });
    const pixels = await imageSize(data, format);
    return {
      data,
      viewport: { width: view.width, height: view.height },
      dpr: view.dpr,
      image: pixels,
      road,
      note: fullPage
        ? 'a full-page capture is the whole document, not the window: convert through the page, not the viewport'
        : road === 'beyondviewport'
          ? 'captured beyond the viewport - the compositor had no frame for this tab; the picture is still css pixels times the device scale'
          : `image pixels are css pixels times ${view.dpr}`
    };
  }

  async function scrollY(): Promise<number> {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: 'Math.round(window.scrollY)',
      returnByValue: true
    });
    return Number(result?.value) || 0;
  }

  const shotData = (reply: unknown): string => {
    const data = (reply as { data?: unknown } | null)?.data;
    if (typeof data !== 'string' || data.length === 0) {
      throw new Error('the browser answered Page.captureScreenshot with no picture bytes');
    }
    return data;
  };

  async function capture({ format = 'jpeg', quality = 60, fullPage = false }: CaptureOptions = {}): Promise<{ data: string; road: 'compositor' | 'beyondviewport' }> {
    if (fullPage) {
      const metrics = await cdp.send('Page.getLayoutMetrics', {});
      const content = metrics?.contentSize ?? {};
      const width = Number(content.width);
      const height = Number(content.height);
      if (!(width > 0 && height > 0)) throw new Error('Full-page capture needs a content size the page did not report.');
      const scale = Math.min(1, 1600 / width, 2400 / height);
      const data = shotData(await cdp.send('Page.captureScreenshot', {
        format,
        quality,
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height, scale }
      }));
      return { data, road: 'beyondviewport' as const };
    }
    const { width, height } = await viewport();

    try {
      const data = shotData(await cdp.send('Page.captureScreenshot', {
        format,
        quality,
        clip: { x: 0, y: 0, width, height, scale: 1 }
      }));
      return { data, road: 'compositor' as const };
    } catch {
      const top = await scrollY();
      const data = shotData(await cdp.send('Page.captureScreenshot', {
        format,
        quality,
        captureBeyondViewport: true,
        clip: { x: 0, y: top, width, height, scale: 1 }
      }));
      return { data, road: 'beyondviewport' as const };
    }
  }

  async function resolveRow({ role, name, limit = 120 }: { role: string; name: unknown; limit?: number }) {
    const rows = await readRows(capped(limit));
    const want = String(name ?? '').toLowerCase();
    const row = rows.find((r) => r.role === role && String(r.name ?? '').toLowerCase() === want)
      ?? rows.find((r) => r.role === role && String(r.name ?? '').toLowerCase().includes(want));
    if (!row) {
      const visible = rows.filter((r) => r.role === role).map((r) => r.name).slice(0, 12).join(' | ');
      throw new Error(`no ${role} matching "${name}". Visible: ${visible}`);
    }
    if (row.node === undefined) return { ...row, handle: null };
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: `window.__operaNodes[${row.node}]`,
      returnByValue: false
    });
    if (!result?.objectId) return { ...row, handle: null };
    const described = await cdp.send('DOM.describeNode', { objectId: result.objectId });
    const backendNodeId = described?.node?.backendNodeId;
    return { ...row, handle: backendNodeId ? HANDLE_PREFIX + backendNodeId : null };
  }

  async function snapshot({ limit = 120 }: { limit?: number } = {}) {
    const rows = await readRows(capped(limit));
    return rows.map(({ node: _node, ...row }) => row);
  }




  const controls = async (limit: unknown = 120): Promise<AxRow[]> => {
    const asked = typeof limit === 'object' && limit !== null ? (limit as { limit?: unknown }).limit : limit;
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: controlsExpression(capped(asked)),
      returnByValue: true,
      awaitPromise: false
    });
    return rowsOf(result?.value);
  };

  async function menuTree({ limit }: { limit?: number | undefined } = {}) {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: menuTreeExpression(limit),
      returnByValue: true,
      awaitPromise: false
    });
    const rows = rowsOf(result?.value);
    return rows.map((row) => ({ ...row, state: stateOf(row), revealedBy: revealOf(row), handle: null }));
  }




  async function openMenu({ path = [], clickLeaf = false, limit, timeoutMs = 8000 }: { path?: unknown[]; clickLeaf?: boolean; limit?: number | undefined; timeoutMs?: number } = {}) {
    const wanted = path.map((step) => String(step ?? '').trim()).filter((step) => step !== '');
    if (wanted.length === 0) return { opened: false, at: [], tree: await menuTree({ limit }) };
    let rows = await menuTree({ limit });
    const at: string[] = [];
    let acted = false;
    for (let index = 0; index < wanted.length; index += 1) {
      const name = String(wanted[index] ?? '');
      const last = index + 1 === wanted.length;
      const deadline = Date.now() + timeoutMs;
      let node = findNode(name, rows.filter((row) => row.depth === index));
      let here = rows.filter((row) => row.depth === index);
      while (!node && Date.now() < deadline) {
        await primitives.waitForRow({ role: 'menuitem', name, timeoutMs: 400, intervalMs: 120 });
        rows = await menuTree({ limit });
        here = rows.filter((row) => row.depth === index);
        node = findNode(name, here);
      }
      if (!node) {
        const levelNames = [...new Set(here.map((row) => row.name))];
        return {
          opened: false,
          at,
          brokeAt: name,
          level: index,
          visible: levelNames.slice(0, 20),
          nearest: nearestNames(name, levelNames),
          tree: rows
        };
      }
      at.push(String(node.name ?? ''));
      const row = await primitives.resolveHandle(node);
      const alreadyOpen = Boolean(node.expanded) && here.some((r) => r.depth === index + 1);
      acted = false;
      if (!alreadyOpen) {




        if (index === 0) {
          await primitives.clickAt(Number(row.x), Number(row.y));
          acted = true;
        } else if (node.branch) {
          await primitives.hoverRow(row);
        } else if (last && clickLeaf) {
          await primitives.clickAt(Number(row.x), Number(row.y));
          acted = true;
        }
        const hoverAgain = index > 0 && node.branch;
        const childDeadline = Date.now() + timeoutMs;
        for (;;) {
          rows = await menuTree({ limit });
          if (rows.some((found) => found.depth === index + 1) || Date.now() >= childDeadline) break;
          if (hoverAgain) await primitives.hoverRow(row);
          await primitives.settle();
          await sleep(SETTLE_POLL_MS);
        }
      } else {
        rows = await menuTree({ limit });
      }
      if (last) {
        return { opened: true, at, acted, row: findNode(name, rows.filter((r) => r.depth === index)) ?? node, tree: rows };
      }
    }
    return { opened: true, at, acted, tree: rows };
  }








  async function scroll({ y, end = false, text, selector }: { y?: unknown; end?: boolean; text?: unknown; selector?: unknown } = {}) {
    const probe = { y: Number.isFinite(Number(y)) ? Number(y) : undefined, end: end === true, text, selector };
    void end;
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: scrollExpression(probe),
      returnByValue: true
    });
    const answer = recordOf(result?.value);
    const seen: ScrollSeen = Object.keys(answer).length > 0 ? (answer as ScrollSeen) : {
      from: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      scroller: { name: 'unknown', from: 0, to: 0 },
      movedPx: 0,
      atEnd: false,
      root: 'unknown',
      target: { found: false, visible: false, y: 0, text: '' }
    };
    const wanted = text ?? selector;
    return {
      from: seen.from,
      to: seen.to,
      scroller: seen.scroller,
      movedPx: seen.movedPx,
      atEnd: seen.atEnd === true,
      travelPx: seen.travelPx ?? null,
      root: seen.root,
      target: seen.target,
      why: scrollWhy({ seen, wanted, end })
    };
  }

  async function computed({ x, y, selector }: { x?: unknown; y?: unknown; selector?: unknown } = {}) {
    const probe = {
      selector: selector ?? undefined,
      x: Number.isFinite(Number(x)) ? Number(x) : undefined,
      y: Number.isFinite(Number(y)) ? Number(y) : undefined
    };
    if (!probe.selector && (probe.x === undefined || probe.y === undefined)) {
      throw new Error('computed needs a selector, or an x and a y inside the viewport');
    }
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: computedExpression(probe),
      returnByValue: true
    });
    const seen = result?.value ?? null;
    if (!seen) {
      return {
        found: false,
        why: probe.selector
          ? `no element on this page matches ${JSON.stringify(String(selector).slice(0, 40))}`
          : `nothing at ${probe.x},${probe.y} - scan() to see what is on screen`
      };
    }
    return { found: true, ...seen };
  }

  return {
    readRows,
    readState,
    pageState,
    pageLook,
    viewport,
    capture,
    captureSized,
    resolveRow,
    snapshot,
    controls,
    menuTree,
    openMenu,
    scroll,
    computed
  };
}
