(() => {
  'use strict';
  try {
    const host = String((globalThis.location && globalThis.location.hostname) || '');
    if (host !== 'navego.pages.dev' && host !== 'dev.navego.pages.dev') return;
    const match = /(?:^|;\s*)oa_device_id=([A-Za-z0-9._-]{8,64})(?:;|$)/.exec(String(document.cookie || ''));
    const value = match && match[1] ? match[1] : '';
    if (!value) return;
    if (!globalThis.chrome?.storage?.local) return;
    chrome.storage.local.get('oaDeviceCookieId').then((stored) => {
      if (String(stored?.oaDeviceCookieId || '') === value) return;
      chrome.storage.local.set({ oaDeviceCookieId: value }).catch(() => {});
    }).catch(() => {});
  } catch (error) {
    void error;
  }
})();
