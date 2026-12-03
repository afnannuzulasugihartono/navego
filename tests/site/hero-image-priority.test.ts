import test from 'node:test';
import assert from 'node:assert/strict';
import { readBuilt } from '../helpers/built-site.ts';

test('only the first-screen image is preloaded', () => {
  const html = readBuilt('index.html');
  const preloaded = [...html.matchAll(/<link rel="preload" as="image" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(preloaded, ['/proof/navego-drive-pdf-page1.jpg'], 'the below-the-fold screenshots must not compete with the hero image');
});

test('below-the-fold screenshots are lazy and declare their box', () => {
  const html = readBuilt('index.html');
  for (const name of ['extension-portal', 'popup-pair']) {
    const pattern = new RegExp(`<img[^>]*${name}[^>]*>`, 'g');
    const tags = [...html.matchAll(pattern)].map((m) => m[0]);
    assert.ok(tags.length > 0, `${name} is on the page`);
    for (const tag of tags) {
      assert.match(tag, /loading="lazy"/, `${name} defers until it is near the viewport`);
      assert.match(tag, /width="\d+"/, `${name} declares a width so it cannot shift layout`);
      assert.match(tag, /height="\d+"/, `${name} declares a height so it cannot shift layout`);
    }
  }
});
