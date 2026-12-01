








import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { TOOLS } from '../../local/tools.js';

const read = (name: string) => fs.readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
const tools = TOOLS.map((entry) => entry.name);

test('the call guide names the one surface, and no dead one', () => {
  const guide = read('docs/agent-call.md');
  assert.ok(guide.includes('navego'), 'the installed command is named');
  assert.match(guide, /navego local/, 'the local mode is named');
  assert.doesNotMatch(guide, /navego cloud/, 'the deleted cloud mode is not named');
  assert.match(guide, /extension/, 'the extension road is named');
});

test('the guide and the README agree with the tool list', () => {
  const readme = read('local/README.md');
  assert.ok(readme.includes(`The server advertises ${tools.length} tools`), 'the README counts the tools the server registers');
  for (const tool of tools) assert.ok(readme.includes(tool), `the README must name ${tool}`);
});

test('every page a reader is sent to names the install that works today', () => {
  const pages: Array<[string, string]> = [
    ['the guide', read('docs/agent-call.md')],
    ['the README', read('local/README.md')]
  ];
  for (const [name, text] of pages) {
    assert.match(text, /npm i -g navego|npm install -g \./, `${name} must name the install that works today`);
  }
});





test('the guide says the bridge is the one road, with no transport flag left', () => {
  const guide = read('docs/agent-call.md');
  const readme = read('local/README.md');
  const bridge: Array<[string, string]> = [['the guide', guide], ['the README', readme]];
  for (const [name, text] of bridge) {
    assert.doesNotMatch(text, /NAVEGO_LOCAL_TRANSPORT/, `${name} does not carry the dead flag`);
  }
  assert.match(guide, /loopback bridge/i, 'the guide names the road');
});





test('the guide names the doctor as the answer for a broken install', () => {
  const guide = read('docs/agent-call.md');
  assert.match(guide, /navego doctor/, 'the doctor is named');
  assert.match(guide, /PLAN_LIMIT_REACHED/, 'the meter refusal is named');
  assert.doesNotMatch(guide, /No browser is listening on port 9333/, 'the dead port refusal is gone');
});




test('the guide gives the OpenCode config in the shape OpenCode reads', () => {
  const guide = read('docs/agent-call.md');
  assert.match(guide, /"mcp"\s*:\s*\{\s*"servers"/s, 'servers live under mcp.servers');
  assert.match(guide, /"type"\s*:\s*"local"/, 'the server type is local, not remote');
  assert.doesNotMatch(guide, /"type"\s*:\s*"remote"/, 'the deleted remote verb is gone');
  assert.match(guide, /"args"\s*:\s*\[\s*"local"/, 'the local mode is what is passed');
});




test('the guide says what the proof test actually re-checks', () => {
  const guide = read('docs/agent-call.md');
  assert.doesNotMatch(guide, /cannot drift away from the code/, 'the overstated sentence is gone');
  assert.ok(guide.includes('re-hashes'), 'the guide says the test re-hashes the fixture');
});

test('the guide teaches the capture ladder and the settled flag', () => {
  const guide = read('docs/agent-call.md');
  assert.match(guide, /settled/, 'the settled flag is named');
  assert.match(guide, /allowCaretMove/, 'the consented borrow for canvas editors is named');
  assert.match(guide, /grewBy/, 'the two-reads growth bound is named');
  assert.match(guide, /what the page measures as/, 'the read measures the ladder itself, not a prior call');
});

test('the guide says how a device out of quota answers', () => {
  const guide = read('docs/agent-call.md');
  assert.match(guide, /planExhaustedDevices/, 'the exhaustion marker is named');
  assert.match(guide, /5000 and 500|one daily count/i, 'the shape of the meter is named');
});
