// decisions.json -> local-surface-profile-01
// decisions.json -> local-surface-profile-02









import type { JsonRecord } from './types.js';



export const MIN_DOM_TEXT = 40;

export const SURFACE_PROBE_EXPRESSION = `(() => {
  const MIN_DOM_TEXT = ${MIN_DOM_TEXT};
  const body = document.body;
  const text = body ? String(body.innerText || '') : '';
  const canvases = [...document.querySelectorAll('canvas')];
  const viewport = Math.max(1, window.innerWidth * window.innerHeight);
  const covered = canvases.reduce((sum, el) => {
    const box = el.getBoundingClientRect();
    return sum + Math.max(0, box.width) * Math.max(0, box.height);
  }, 0);
  const editableHost = document.querySelector('[contenteditable=""], [contenteditable="true"], [role="textbox"]');
  const active = document.activeElement;
  const editorFrame = Boolean(active && active.tagName === 'IFRAME');
  return {
    textInDom: { value: text.trim().length >= MIN_DOM_TEXT, evidence: text.trim().length },
    canvas: { value: canvases.length > 0 && covered / viewport >= 0.2, evidence: Math.round((covered / viewport) * 100) / 100 },
    editable: { value: Boolean(editableHost), evidence: editableHost ? (editableHost.getAttribute('contenteditable') || editableHost.getAttribute('role')) : 'no editable host' },
    editorFrame: { value: editorFrame, evidence: editorFrame ? 'activeElement is an iframe' : String(active ? active.tagName : 'no activeElement') },
    focused: { value: document.hasFocus() === true, evidence: 'document.hasFocus() is ' + String(document.hasFocus()) }
  };
})()`;



export interface ProbeClaim {
  value?: unknown;
  evidence?: unknown;
}



export interface ProbeAnswers {
  textInDom: ProbeClaim;
  canvas: ProbeClaim;
  editable: ProbeClaim;
  editorFrame: ProbeClaim;
  focused: ProbeClaim;
}

export interface AxMeasurement {
  axRich: boolean;
  textBoxes: number;
  textLength: number;
  documentText: string;
  truncated: boolean;
}

export async function probeSurface({ evaluate }: { evaluate: (expression: string) => Promise<unknown> }): Promise<ProbeAnswers> {

  const probe = (await evaluate(SURFACE_PROBE_EXPRESSION)) as JsonRecord;
  return {
    textInDom: probe?.textInDom ?? { value: false, evidence: 0 },
    canvas: probe?.canvas ?? { value: false, evidence: 0 },
    editable: probe?.editable ?? { value: false, evidence: 'the probe did not answer' },
    editorFrame: probe?.editorFrame ?? { value: false, evidence: 'the probe did not answer' },
    focused: probe?.focused ?? { value: false, evidence: 'the probe did not answer' }
  };
}







const TEXT_ROLES = new Set(['InlineTextBox', 'StaticText']);



interface AxNode {
  nodeId?: unknown;
  parentId?: unknown;
  childIds?: unknown[];
  role?: { value?: unknown };
  name?: { value?: unknown };
  [key: string]: unknown;
}

interface RegionSummary {
  count: number;
  length: number;
  parts: string[];
}

const documentRegion = (nodes: AxNode[]): RegionSummary & { deepest: number } => {
  const byId = new Map<string, AxNode>();
  for (const node of nodes) {
    if (node.nodeId === undefined || node.nodeId === null) continue;
    byId.set(String(node.nodeId), node);
  }

  const children = new Map<string, string[]>();
  for (const [id, node] of byId) {
    const parent = node.parentId === undefined || node.parentId === null ? null : String(node.parentId);
    if (parent && byId.has(parent)) {
      const list = children.get(parent) ?? [];
      if (!list.includes(id)) list.push(id);
      children.set(parent, list);
    }
    for (const child of node.childIds || []) {
      const childId = String(child);
      if (!byId.has(childId)) continue;
      const list = children.get(id) ?? [];
      if (!list.includes(childId)) list.push(childId);
      children.set(id, list);
    }
  }
  const measured = new Map<string, RegionSummary>();
  const textOf = (id: string): RegionSummary => {
    const node = byId.get(id);
    if (!node || !TEXT_ROLES.has(String(node.role?.value ?? ''))) return { count: 0, length: 0, parts: [] };
    const name = String(node.name?.value ?? '');
    return { count: 1, length: name.length, parts: [name] };
  };
  const total = (id: string, seen: Set<string>): RegionSummary => {
    if (measured.has(id)) {
      const cached = measured.get(id);
      if (cached !== undefined) return cached;
    }
    if (seen.has(id)) return { count: 0, length: 0, parts: [] };
    seen.add(id);
    let sum = textOf(id);
    for (const childId of children.get(id) || []) {
      if (!byId.has(childId)) continue;
      const inner = total(childId, seen);
      sum = { count: sum.count + inner.count, length: sum.length + inner.length, parts: [...sum.parts, ...inner.parts] };
    }
    measured.set(id, sum);
    return sum;
  };
  const roots: string[] = [];
  for (const [id, node] of byId) {
    const parent = node.parentId === undefined || node.parentId === null ? null : String(node.parentId);
    if (!parent || !byId.has(parent)) roots.push(id);
  }
  let here: { id: string; sum: RegionSummary } | null = null;
  for (const id of roots) {
    const sum = total(id, new Set());
    if (!here || sum.count > here.sum.count) here = { id, sum };
  }
  if (!here) return { count: 0, length: 0, parts: [], deepest: 0 };

  const start = here;
  let hereRow: { id: string; sum: RegionSummary } = start;
  const visited = new Set([hereRow.id]);
  for (;;) {
    const kids: Array<{ id: string; sum: RegionSummary }> = [];
    for (const childId of children.get(hereRow.id) || []) {
      if (!byId.has(childId) || visited.has(childId)) continue;
      kids.push({ id: childId, sum: total(childId, new Set()) });
    }
    const leader = kids[0];
    if (!leader) break;
    kids.sort((a, b) => b.sum.count - a.sum.count);
    const winning = kids[0];
    if (winning === undefined) break;
    const siblings = kids.reduce((sum, kid) => sum + kid.sum.count, 0);
    if (winning.sum.count * 2 <= siblings) break;
    hereRow = winning;
    visited.add(hereRow.id);
  }

  let deepest = 0;
  const walked = new Set(roots);
  let frontier = roots;
  while (frontier.length) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const childId of children.get(id) || []) {
        if (!byId.has(childId) || walked.has(childId)) continue;
        walked.add(childId);
        next.push(childId);
      }
    }
    if (next.length) deepest += 1;
    frontier = next;
  }
  return { count: hereRow.sum.count, length: hereRow.sum.length, parts: hereRow.sum.parts, deepest };
};



const MAX_AX_DEPTH = 60;

export async function measureAx({ ask, method = 'Accessibility.getFullAXTree' }: { ask: (method: string, params?: Record<string, unknown>) => Promise<JsonRecord>; method?: string }): Promise<AxMeasurement> {
  const empty: AxMeasurement = { axRich: false, textBoxes: 0, textLength: 0, documentText: '', truncated: false };
  let tree: JsonRecord;
  try {
    tree = await ask(method, { maxDepth: MAX_AX_DEPTH });
  } catch {
    return empty;
  }
  const nodes = (Array.isArray(tree.nodes) ? tree.nodes : []) as AxNode[];
  if (!nodes.length) return empty;

  const region = documentRegion(nodes);



  const rich = region.count >= 10;
  return {
    axRich: rich,
    textBoxes: region.count,
    textLength: region.length,
    documentText: region.parts.join(''),
    truncated: region.deepest >= MAX_AX_DEPTH
  };
}



export interface BuiltProfile {
  textInDom: boolean;
  canvas: boolean;
  editable: boolean;
  axRich: boolean;
  truncated: boolean;
  focused: boolean;
  evidence: {
    textInDom: unknown;
    canvas: unknown;
    editable: unknown;
    editorFrame: unknown;
    focused: unknown;
    ax: { textBoxes: number; textLength: number; truncated: boolean };
  };
}

export function buildProfile({ probe = {}, ax = {} }: { probe?: Partial<ProbeAnswers>; ax?: Partial<AxMeasurement> | null } = {}): BuiltProfile {

  const evidenceAx = ax ?? {};

  const editorFrame = probe.editorFrame?.value === true && probe.canvas?.value === true;
  const editable = probe.editable?.value === true || editorFrame;
  return {
    textInDom: probe.textInDom?.value === true,
    canvas: probe.canvas?.value === true,
    editable,
    axRich: evidenceAx.axRich === true,
    truncated: evidenceAx.truncated === true,
    focused: probe.focused?.value === true,

    evidence: {
      textInDom: probe.textInDom?.evidence ?? null,
      canvas: probe.canvas?.evidence ?? null,
      editable: probe.editable?.evidence ?? null,
      editorFrame: probe.editorFrame?.evidence ?? null,
      focused: probe.focused?.evidence ?? null,
      ax: {
        textBoxes: evidenceAx.textBoxes ?? 0,
        textLength: evidenceAx.textLength ?? 0,
        truncated: evidenceAx.truncated === true
      }
    }
  };
}



export function describeProfile(profile: { canvas?: boolean; editable?: boolean; axRich?: boolean; truncated?: boolean; focused?: boolean } = {}): string {
  const parts: string[] = [];
  parts.push(profile.canvas === true ? 'canvas-rendered' : 'text in the DOM');
  if (profile.editable === true) parts.push('editable');
  if (profile.axRich === true) parts.push('accessibility-rich');
  if (profile.truncated === true) parts.push('accessibility tree cut at the depth cap');
  parts.push(profile.focused === true ? 'focused' : 'unfocused');
  return parts.join(', ');
}
