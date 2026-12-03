import test from 'node:test';
import assert from 'node:assert/strict';
import { readBuilt } from '../helpers/built-site.ts';

test('the hero image is preloaded because it is the first screen', () => {
  const html = readBuilt('index.html');
  const preloaded = [...html.matchAll(/<link rel="preload" as="image" href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(preloaded.includes('/proof/navego-drive-pdf-page1.jpg'), 'the artifact the hero shows is fetched early');
});

test('the proof screenshot is lazy and declares its box', () => {
  const html = readBuilt('index.html');
  const tags = [...html.matchAll(/<img[^>]*extension-portal[^>]*>/g)].map((m) => m[0]);
  assert.ok(tags.length > 0, 'the portal screenshot is on the page');
  for (const tag of tags) {
    assert.match(tag, /loading="lazy"/, 'it defers until it is near the viewport');
    assert.match(tag, /width="\d+"/, 'it declares a width so it cannot shift layout');
    assert.match(tag, /height="\d+"/, 'it declares a height so it cannot shift layout');
  }
});

test('no image inside a collapsed block is lazy, because Chrome never raises an intersection for it', () => {
  const html = readBuilt('index.html');
  const details = html.match(/<details[^>]*>[\s\S]*?<\/details>/g) ?? [];
  assert.ok(details.length > 0, 'the page still folds its extension screenshot into a details block');
  for (const block of details) {
    assert.doesNotMatch(block, /loading="lazy"/, 'a lazy image inside a closed details never loads, even after the block opens');
    for (const tag of [...block.matchAll(/<img[^>]*>/g)].map((m) => m[0])) {
      assert.match(tag, /width="\d+"/, 'the image still declares a width');
      assert.match(tag, /height="\d+"/, 'the image still declares a height');
    }
  }
});
