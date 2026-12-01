













import test from 'node:test';
import assert from 'node:assert/strict';

import { browserFamily, deviceNameFor } from '../../extension/lib/browser-id.js';

const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36';
const withToken = (token: any) => `${CHROME_UA} ${token}`;

test('the browser that says so is believed before the string is read', () => {
  assert.equal(browserFamily({ brave: true, ua: CHROME_UA }), 'Brave', 'navigator.brave is the answer Brave gives');
  assert.equal(browserFamily({ brands: [{ brand: 'Brave' }], ua: CHROME_UA }), 'Brave', 'and so is its brand');
  assert.equal(browserFamily({ brands: [{ brand: 'Microsoft Edge' }], ua: CHROME_UA }), 'Edge');
  assert.equal(browserFamily({ brands: [{ brand: 'Chromium' }], ua: CHROME_UA }), 'Chromium');
});

test('the string answers for the browsers that hide themselves in the brand list', () => {
  assert.equal(browserFamily({ ua: withToken('Brave/1.62.3') }), 'Brave');
  assert.equal(browserFamily({ ua: withToken('Edg/153.0.0.0') }), 'Edge');
  assert.equal(browserFamily({ ua: withToken('OPR/116.0.0.0') }), 'Opera');
  assert.equal(browserFamily({ ua: withToken('Vivaldi/7.0.3538.5') }), 'Vivaldi');
  assert.equal(browserFamily({ ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0' }), 'Firefox');
  assert.equal(browserFamily({ ua: CHROME_UA }), 'Chrome');
  assert.equal(browserFamily({ ua: '' }), 'Unknown', 'a browser that says nothing is named Unknown, not Chrome');
});

test('a new device takes the browser name, in lower case', () => {
  assert.equal(deviceNameFor('Brave'), 'brave');
  assert.equal(deviceNameFor('Chrome'), 'chrome');
  assert.equal(deviceNameFor('Edge'), 'edge');
  assert.equal(deviceNameFor('Unknown'), 'browser', 'a browser with no name still gets a usable name');
  assert.equal(deviceNameFor('Not A Name'), 'browser', 'and a name that is not a name is refused');
});

test('the page copy answers the same as the worker copy', async () => {
  const cases = [
    { ua: CHROME_UA },
    { ua: withToken('Brave/1.62.3') },
    { ua: withToken('Edg/153.0.0.0') },
    { ua: withToken('OPR/116.0.0.0') },
    { ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0' }
  ];

  for (const { ua } of cases) {
    Object.defineProperty(globalThis, 'navigator', { value: { userAgent: ua }, configurable: true });
    delete (globalThis as { NavegoBrowserId?: { browserName: string } | undefined }).NavegoBrowserId;
    await import(`../../extension/lib/agent-log.js?ua=${encodeURIComponent(ua)}`);
    const fromPage = globalThis.NavegoBrowserId?.browserName;
    assert.equal(fromPage, browserFamily({ ua }), `both copies call ${ua.slice(-24)} the same browser`);
  }
});
