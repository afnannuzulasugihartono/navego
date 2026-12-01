































import {
  HANDLE_PREFIX,
  centreOf,
  hitExpression
} from './page-expressions.js';

interface Viewport {
  width: number;
  height: number;
  dpr?: number;
}

export function createPointerMethods({ cdp, primitives }: { cdp: { send(method: string, params?: Record<string, unknown>): Promise<import('./cdp.js').CdpResult> }; primitives: import('./types.js').JsonRecord }) {
  const SPOT_MS = 700;

  const spot = (x: number, y: number, color: string) => {
    const px = Math.round(Number(x) || 0);
    const py = Math.round(Number(y) || 0);
    return cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const d = document;
        if (!d || !d.documentElement) return false;
        let el = d.getElementById('opera-spot');
        if (!el) {
          el = d.createElement('div');
          el.id = 'opera-spot';
          el.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:3px solid;border-radius:50%;width:26px;height:26px;margin:0;padding:0;box-sizing:border-box;transition:opacity 120ms linear;';
          d.documentElement.appendChild(el);
        }
        clearTimeout(d.defaultView.__operaSpot);
        el.style.opacity = '1';
        el.style.left = '${px - 13}px';
        el.style.top = '${py - 13}px';
        el.style.borderColor = '${color}';
        d.defaultView.__operaSpot = d.defaultView.setTimeout(() => { el.remove(); }, ${SPOT_MS});
        return true;
      })()`,
      returnByValue: true
    }).catch(() => null);
  };

  const hitAt = async (x: number, y: number) => {
    try {
      const { result } = await cdp.send('Runtime.evaluate', {
        expression: hitExpression(x, y),
        returnByValue: true
      });
      const el = result?.value as Record<string, unknown> | undefined;
      if (!el) return null;
      const tag = String(el.tag ?? '');
      return {
        tag,
        role: String(el.role ?? ''),
        name: String(el.name ?? ''),
        canvas: tag === 'CANVAS'
      };
    } catch {
      return null;
    }
  };

  const ownershipAt = async (handle: unknown, point: { x: number; y: number }) => {
    const raw = String(handle ?? '');
    if (!raw.startsWith(HANDLE_PREFIX)) return {};
    const backendNodeId = Number(raw.slice(HANDLE_PREFIX.length));
    if (!Number.isFinite(backendNodeId)) return {};



    try {
      await cdp.send('DOM.enable').catch(() => null);
      const resolved = await cdp.send('DOM.resolveNode', { backendNodeId });

      const objectId = (resolved as { object?: { objectId?: string } } | undefined)?.object?.objectId;
      if (!objectId) return {};
      const { result } = await cdp.send('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: `function (x, y) {
          const at = document.elementFromPoint(x, y);
          if (!at) return {};
          if (at === this || this.contains(at)) return { covered: false };
          const label = (at.getAttribute('aria-label') || at.innerText || at.textContent || '')
            .replace(/\\s+/g, ' ').trim().slice(0, 60);
          return {
            covered: true,
            coveredBy: at.tagName.toLowerCase() + (at.getAttribute('role') ? '[' + at.getAttribute('role') + ']' : ''),
            coveredText: label
          };
        }`,
        arguments: [{ value: Number(point.x) }, { value: Number(point.y) }],
        returnByValue: true
      });
      return result?.value ?? {};
    } catch {
      return {};
    }
  };








  const withInputFocus = async <T>(work: () => Promise<T>): Promise<T> => {
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => null);
    try {
      return await work();
    } finally {
      await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => null);
    }
  };

  async function clickAt(x: number, y: number) {
    const px = Number(x);
    const py = Number(y);
    const view = await primitives.viewport().catch(() => null);
    if (view && view.width > 0 && view.height > 0
      && (px < 0 || py < 0 || px > view.width || py > view.height)) {
      const at = `${Math.round(px)},${Math.round(py)}`;
      const box = `${view.width}x${view.height}`;
      throw new Error(`click refused: ${at} is outside the ${box} viewport - scroll({text}) or scroll({y}) to bring it into view, then click again`);
    }
    const common = { x: px, y: py, button: 'left', clickCount: 1, buttons: 1 };
    await withInputFocus(() => Promise.all([
      spot(x, y, 'rgb(255,60,60)'),
      cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 }),
      cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...common }),
      cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...common })
    ]));
    return { x, y, hit: await hitAt(x, y) };
  }




  async function clickFraction(at: { x?: unknown; y?: unknown }) {
    const view = (await primitives.viewport()) as Viewport;
    const asked = { x: Number(at?.x) || 0, y: Number(at?.y) || 0 };
    const x = Math.round(Math.min(1, Math.max(0, asked.x)) * view.width);
    const y = Math.round(Math.min(1, Math.max(0, asked.y)) * view.height);
    await clickAt(x, y);
    return { x, y, of: asked, viewport: { width: view.width, height: view.height }, dpr: view.dpr };
  }

  async function hover(x: number, y: number) {
    await withInputFocus(() => Promise.all([
      spot(x, y, 'rgb(66,133,244)'),
      cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 })
    ]));
    return { x, y };
  }








  async function hoverRow(row: import('./types.js').AxRow) {
    const away = { x: Math.max(2, Number(row.x ?? 0) - 80), y: Math.max(2, Number(row.y ?? 0) - 80) };
    await hover(away.x, away.y);
    await primitives.settle();
    const here = (await primitives.handleBox(row.handle)) as { x: number; y: number };
    await hover(here.x, here.y);
    await primitives.settle();
    return here;
  }



  async function resolveHandle(row: import('./types.js').AxRow): Promise<import('./types.js').AxRow> {
    if (row.handle || row.node === undefined) return row;
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: `window.__operaMenuNodes[${row.node}]`,
      returnByValue: false
    });
    if (!result?.objectId) return row;
    const described = await cdp.send('DOM.describeNode', { objectId: result.objectId });
    const backendNodeId = described?.node?.backendNodeId;
    return backendNodeId ? { ...row, handle: HANDLE_PREFIX + backendNodeId } : row;
  }

  async function handleBox(handle: unknown): Promise<{ x: number; y: number }> {
    const backendNodeId = Number(String(handle ?? '').replace(HANDLE_PREFIX, ''));
    if (!Number.isInteger(backendNodeId)) throw new Error(`"${handle}" is not an element handle.`);
    const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId });
    const quad = model?.content ?? model?.border;
    if (!Array.isArray(quad) || quad.length < 4) {
      throw new Error(`handle ${handle} is no longer in the page — resolve the row again`);
    }
    return centreOf(quad);
  }

  async function clickHandle(handle: unknown) {
    const at = await handleBox(handle);
    const owner = await ownershipAt(handle, at);
    await clickAt(at.x, at.y);
    return { ...at, handle: String(handle), ...owner };
  }

  return { clickAt, clickFraction, hover, hoverRow, resolveHandle, handleBox, clickHandle };
}
