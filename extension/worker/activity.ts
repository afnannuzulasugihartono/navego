








import { isRecord } from '../lib/guards.js';

export interface AgentActivity {
  tabId: number | null;
  kinds: string[];
  since: number;
}

let activity: AgentActivity | null = null;

const ACTIVITY_STORAGE_KEY = 'oa_agent_activity';



export function agentTabFor(params: unknown): number | null {
  if (!isRecord(params)) return null;
  const raw = params.tabId;
  if (raw == null) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) return null;
  return value;
}

function now(): number {
  return Date.now();
}



function mirrorToStorage() {
  return chrome.storage.local.set({ [ACTIVITY_STORAGE_KEY]: activity }).catch(() => {});
}

export function beginAgentActivity(tabId: number, kind: string) {
  activity = {
    tabId,
    kinds: activity ? [...new Set([...activity.kinds, kind])] : [kind],
    since: activity?.since ?? now(),
  };
  void mirrorToStorage();
}

export async function endAgentActivity(kind: string) {
  if (!activity) return;
  const kinds = activity.kinds.filter((k) => k !== kind);
  activity = kinds.length === 0 ? null : { ...activity, kinds };
  await mirrorToStorage();
}
