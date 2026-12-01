




import { codedError, assertCaptureFramesSafe } from './capture.js';
import { recordScanCall, resolveTabId, HTTP_URL_RE } from './tab-content.js';

function toCodedError(error: unknown) {

  const record = error as Record<string, unknown> | null;
  const message = record && 'message' in record ? String(record.message) : String(error);
  return codedError('DUMP_FAILED', message.slice(0, 300), {});
}

export async function dumpPage(tabId: unknown, params: Record<string, unknown> | undefined, _context: unknown) {
  const requestedTabId = tabId || (params && params.tabId);
  const id = await resolveTabId({ ...params, tabId: requestedTabId });

  try {
    const tab = await chrome.tabs.get(id);
    if (!HTTP_URL_RE.test(tab.url || '')) throw codedError('CAPTURE_BLOCKED', 'Dumps only support HTTP/HTTPS tabs.', { tabId: id });
    if (tab.incognito) throw codedError('CAPTURE_BLOCKED', 'Dumps are blocked in incognito tabs.', { tabId: id, reason: 'INCOGNITO' });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) throw error;
    throw toCodedError(error);
  }

  await assertCaptureFramesSafe(id);

  const response = await recordScanCall(id, 'page.dump', {
    offset: params?.offset,
    limit: params?.limit
  });

  if (!response?.ok) {
    throw codedError(String(response?.error || 'DUMP_FAILED').toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 48) || 'DUMP_FAILED', String(response?.error || 'The page did not answer its dump request.').slice(0, 300), { tabId: id });
  }

  return {
    kind: 'dump',
    dump: response,
    tabId: id,
    page: {
      url: response.url || null,
      title: response.title || null
    }
  };
}
