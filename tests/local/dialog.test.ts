









import test from 'node:test';
import assert from 'node:assert/strict';

import { dialogState, dialogType, dialogPress } from '../../local/dialog.js';
import { TOOLS } from '../../local/mcp-server.js';
import { guide } from '../../local/agent-guide.js';




test('with no dialog open, every call says so in words', async () => {
  for (const call of [await dialogState(), await dialogType('C:\\\\nope.png'), await dialogPress('Open')]) {
    assert.equal(typeof call.open, 'boolean');
    assert.equal(call.platform, process.platform);
    if (!call.open) assert.ok(call.why.length > 0, 'a refusal says why');
  }
});





test('a type that reports success also reads back what it typed', async () => {
  const typed = await dialogType('C:\\\\Users\\\\ASUS\\\\AppData\\\\Local\\\\Temp\\\\opencode\\\\thesis-test.png');
  if (!typed.open) return;
  const seen = await dialogState();
  if (!seen.open) return;
  if (typed.typed) {
    assert.equal(seen.field, 'C:\\\\Users\\\\ASUS\\\\AppData\\\\Local\\\\Temp\\\\opencode\\\\thesis-test.png');
  }
});




test('the catalogue names the dialog roads, and says they are outside the browser', () => {
  const read = TOOLS.find((candidate) => candidate.name === 'browser_read_dialog');
  const type = TOOLS.find((candidate) => candidate.name === 'browser_type_into_dialog');
  const press = TOOLS.find((candidate) => candidate.name === 'browser_press_dialog_button');

  assert.ok(read && type && press, 'all three dialog tools are in the catalogue');
  assert.match(read.description, /outside the browser/i);
  assert.deepEqual(Object.keys(type.inputSchema.properties), ['text']);
  assert.deepEqual(type.inputSchema.required, ['text']);
  assert.deepEqual(Object.keys(press.inputSchema.properties), ['name']);
  assert.deepEqual(press.inputSchema.required, ['name']);
});

test('the guide says a dialog is answerable now, not only avoidable', () => {
  const { recipes } = guide(undefined);
  const chooser = recipes.find((recipe) => /chooser has no input/i.test(recipe.task));

  assert.ok(chooser, 'the recipe for a chooser with no input is there');
  assert.match(chooser.note, /dialog/, 'and it names the road that answers one that is already open');
});

test('the guide declares what the dialog call does to the machine', () => {
  const { sideEffects } = guide(undefined);
  const byTool = Object.fromEntries(sideEffects.map((entry) => [entry.tool, entry.effects]));
  const readDialog = byTool.browser_read_dialog;
  const typeDialog = byTool.browser_type_into_dialog;
  const pressDialog = byTool.browser_press_dialog_button;
  assert.ok(readDialog && typeDialog && pressDialog, 'all three dialog tools declare side effects');

  assert.ok(readDialog.some((line) => /outside the browser/.test(line)), 'and names the outside browser');
  assert.ok(typeDialog.some((line) => /writes text/.test(line)), 'type writes');
  assert.ok(pressDialog.some((line) => /presses a button/.test(line)), 'press presses');
});
