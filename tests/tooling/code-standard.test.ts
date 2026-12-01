









import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const source = (rel: string) => readFileSync(new URL(rel, root), 'utf8');

test('the local stdio surface answers through tidyForAi', () => {
  const mcp = source('local/mcp-server.js');
  assert.match(mcp, /import \{ tidyForAi \} from '\.\/tidy\.js'/, 'local tool output goes through the shared K&R flattener - the model sees one shape');
});

test('the local tool table advertises explicit descriptions and argument docs', async () => {
  const mod = (await import(new URL('../../local/tools.js', import.meta.url).href)) as {
    TOOLS: Array<{
      name: string;
      description?: string;
      inputSchema?: { properties?: Record<string, { description?: string }> };
    }>;
  };
  const undocumented: string[] = [];
  for (const tool of mod.TOOLS) {
    if (!tool.description || tool.description.trim().length < 60) {
      undocumented.push(`${tool.name}: description too short`);
    }
    const properties = tool.inputSchema?.properties ?? {};
    for (const [name, schema] of Object.entries(properties)) {
      if (!schema.description || schema.description.trim().length < 8) {
        undocumented.push(`${tool.name}.${name}: argument type lacks a description`);
      }
    }
  }
  assert.deepEqual(undocumented, [], `\n${undocumented.join('\n')}`);
});

test('the tab argument accepts every shape tabs answers with', () => {
  const tools = source('local/tools.js');
  assert.match(tools, /const tabArg = \{ type: \['string', 'number'\]/, 'tabId accepts both strings and numbers - tabs and the bridge both answer with either');
});
