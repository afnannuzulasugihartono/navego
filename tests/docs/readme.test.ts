









import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const repo = (p: string) => new URL(p, root);
const read = (name: string) => fs.readFileSync(repo(name), 'utf8');
const readme = read('README.md');



const protocol = read('extension/lib/protocol.ts');
const specs = /METHOD_SPECS[^{]*\{([\s\S]*?)\n\}\)/.exec(protocol)?.[1] ?? '';
const primitives = [...specs.matchAll(/^\s*'([a-z_]+\.[a-z_]+)':/gm)].map((m) => m[1]);



const localTools = new Set([...read('local/tools.js').matchAll(/name:\s*'([a-z_]+)'/g)].map((m) => m[1]));



const edgeFunctions = fs.readdirSync(repo('hosted/functions'))
  .filter((name) => name !== '_shared')
  .filter((name) => fs.readdirSync(repo(`hosted/functions/${name}`)).includes('index.ts'));



const row = (label: string) => {
  const line = readme.split('\n').find((candidate) => candidate.startsWith(`| ${label} |`));
  assert.ok(line, `the README must have a ${label} row in its contract table`);
  return line;
};
const countIn = (label: string) => {
  const match = /\*\*(\d+)\*\*/.exec(row(label));
  assert.ok(match, `the README ${label} row must state a number`);
  return Number(match[1]);
};

test('the README states the number of browser primitives the protocol allows', () => {
  assert.ok(primitives.length > 0, 'the protocol must export an allowlist to count');
  assert.equal(countIn('Browser primitives'), primitives.length,
    `the README must say the protocol allows ${primitives.length} primitives`);
});

test('the README states the number of local MCP tools the server registers', () => {
  assert.ok(localTools.size > 0, 'the local server must register tools to count');
  assert.equal(countIn('Local MCP surface'), localTools.size,
    `the README must say the local surface has ${localTools.size} tools`);
});

test('the README states how many edge functions are deployed, and names them', () => {
  const layout = readme.split('\n').find((line) => line.startsWith('| `hosted/functions/` |'));
  assert.ok(layout, 'the README must have a row for the edge functions');
  const claimed = /\((\d+) deployed\)/.exec(layout);
  assert.ok(claimed, 'the README must say how many edge functions are deployed');
  assert.equal(Number(claimed[1]), edgeFunctions.length,
    `the README must say ${edgeFunctions.length} edge functions are deployed`);
  for (const directory of edgeFunctions) {
    const short = directory.replace('navego-', '');
    assert.ok(layout.toLowerCase().includes(short.toLowerCase()),
      `the README must name the ${directory} edge function`);
  }
});
