




import { screenshotCache } from './capture.js';

export const PRIVATE_TABS_KEY = 'privateTabIds';

export async function privateTabIds() {
  const stored = await chrome.storage.local.get(PRIVATE_TABS_KEY);
  return new Set((Array.isArray(stored[PRIVATE_TABS_KEY]) ? stored[PRIVATE_TABS_KEY] : [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id >= 0));
}

export async function isPrivateTab(tabId: number) {
  return (await privateTabIds()).has(tabId);
}

export async function setPrivateTab(tabId: number, value: unknown) {
  const ids = await privateTabIds();
  if (value) ids.add(tabId); else ids.delete(tabId);
  await chrome.storage.local.set({ [PRIVATE_TABS_KEY]: [...ids].slice(-200) });
  screenshotCache.delete(tabId);
  return value;
}
