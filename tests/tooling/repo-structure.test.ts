// @last-edited: 2026-11-30 UTC+7.
// @title: repo structure - no lane-prefixed artifacts remain and proof files follow one date convention.
// @state: failing before the lane folders are removed, passing after the naming cleanup.
// @dependencies: node:test, node:assert, node:child_process.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const lanePattern = /(?:^|\/)(?:engineer|operator|sales-rep|researcher|onboarding-guide|marketer|release-engineer|ceo)(?:\/|-)/;
const proofFiles = tracked.filter((file) => file.startsWith('docs/proof/') && file.endsWith('.md'));

test('no tracked path carries a retired lane prefix', () => {
  assert.deepEqual(tracked.filter((file) => lanePattern.test(file)), [], 'lane folders and lane-prefixed files are gone');
});

test('proof files follow the date-topic convention, with traffic-trend as the known rolling record', () => {
  const unconventional = proofFiles.filter((file) =>
    file !== 'docs/proof/traffic-trend.md' && !/^docs\/proof\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(file));
  assert.deepEqual(unconventional, [], 'every dated proof file names a date and a lowercase topic');
});
