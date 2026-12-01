











export const POPUP_LOG_LIMIT = 8;

export function recordPopup(log: Map<number, Array<{ tabId?: number | undefined; url: string; at: number }>> | undefined, tab: { openerTabId?: number | undefined; pendingUrl?: string | undefined; url?: string | undefined; id?: number | undefined } | undefined, atMs: unknown, limit = POPUP_LOG_LIMIT) {
  if (!log || !tab || tab.openerTabId === undefined || tab.openerTabId === null) return;
  const opener = Number(tab.openerTabId);
  const list = log.get(opener) || [];
  list.push({ tabId: tab.id, url: String(tab.pendingUrl || tab.url || ''), at: Number(atMs) });
  while (list.length > limit) list.shift();
  log.set(opener, list);
}

export function popupsSince(log: Map<number, Array<{ tabId?: number | undefined; url: string; at: number }>> | undefined, tabId: unknown, sinceMs: unknown) {
  if (!log) return [];
  const list = log.get(Number(tabId)) || [];
  return list.filter((e: { at: number }) => Number.isFinite(Number(e.at)) && Number(e.at) >= Number(sinceMs));
}

export function resolvePopupOpener(inFlightTabId: unknown, tab: { openerTabId?: number | undefined } | undefined) {
  if (!tab) return null;
  if (inFlightTabId != null) return Number(inFlightTabId);
  if (tab.openerTabId != null) return Number(tab.openerTabId);
  return null;
}
