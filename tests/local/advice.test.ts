




import test from 'node:test';
import assert from 'node:assert/strict';

import { RULES, withAdvice } from '../../local/advice.js';
import { TOOLS } from '../../local/mcp-server.js';

const names = new Set(TOOLS.map((tool) => tool.name));





test('every move names a call the server actually has', () => {
  const rows = [];
  for (const rule of RULES) {
    const asked = {
      'bridge: extension is not connected': {},
      'Browser on port 9450 is not reachable: fetch failed': {},
      'No page target 7. Open pages: 1 | 2': {},
      '"nope" is not an element handle.': {},
      'handle opera-7 is no longer in the page - resolve the row again': {},
      'inputFound: false': {},
      'Cannot access a chrome:// URL': {},
      'click refused: 150,-139 is outside the 1136x770 viewport - scroll({text}) or scroll({y}) to bring it into view, then click again': {},
      'typed 5 characters and nothing on the page changed: focus was on button#button, which takes no text - browser_click({role, name}) the field that should receive it, or press Escape if a dialog is over it': {},
      'no menuitem matching "Image". Visible: Insert | Table': {}
    };
    for (const text of Object.keys(asked)) {
      if (!rule.when(text)) continue;
      const moves = typeof rule.next === 'function' ? rule.next(text, { rows: [] }) : rule.next;
      for (const move of moves) {
        const call = /([a-z_]+)\(/.exec(move);
        if (!call) continue;
        const name = call[1];
        if (!name) continue;
        rows.push([name, names.has(name)]);
      }
      break;
    }
  }
  const unknown = rows.filter(([, known]) => !known);
  assert.deepEqual(unknown, [], `advice names calls that do not exist: ${unknown.map(([n]) => n).join(', ')}`);
  assert.ok(rows.length > 5, 'the rules do name real calls');
});




test('advice adds to the failure and never replaces it', () => {
  const out = withAdvice(new Error('no menuitem matching "Image". Visible: Insert | Table'), { rows: [] });

  assert.ok(out.startsWith('no menuitem matching "Image". Visible: Insert | Table'));
  assert.match(out, /\nNext: /);
});

test('an unknown failure is left exactly as it was', () => {
  const out = withAdvice(new Error('something nobody has ever seen'));

  assert.equal(out, 'something nobody has ever seen');
});

test('an empty failure stays empty rather than gaining advice', () => {
  assert.equal(withAdvice(new Error('')), '');
  assert.equal(withAdvice(undefined), '');
});




test('a row the page nearly has is offered by its real name', () => {
  const rows = [{ role: 'menuitem', name: 'Upload from computer' }];
  const out = withAdvice(new Error('no menuitem matching "Upload". Visible: nothing'), { rows });

  assert.match(out, /Upload from computer/);
  assert.match(out, /browser_click/);
});

test('a missing menu row is sent to the menu tools, which know what a menu is', () => {
  const out = withAdvice(new Error('no menuitem matching "Image". Visible: none'), { rows: [] });

  assert.match(out, /browser_list_menu\(/);
  assert.match(out, /browser_walk_menu\(\{/);
  assert.match(out, /path: \[\.\.\.\]/);
});

test('a missing button is not sent to the menu tools', () => {
  const out = withAdvice(new Error('no button matching "Save". Visible: none'), { rows: [] });

  assert.ok(!/browser_list_menu/.test(out), 'a button is not a menu row');
  assert.match(out, /browser_find_element\(/);
});




test('an input that could not be filled is sent to the drop', () => {
  const out = withAdvice(new Error('upload: inputFound: false'), { rows: [] });

  assert.match(out, /browser_drop_file\(/);
  assert.match(out, /no file input/i);
});





test('a click off the page is sent to the scroll that reaches it', () => {
  const out = withAdvice(new Error('click refused: 150,-139 is outside the 1136x770 viewport - scroll to bring it into view'), { rows: [] });

  assert.match(out, /browser_scroll\(\{text\}\)/);
  assert.match(out, /browser_click\(\{role, name\}\)/);
});





test('an off-page click names the scroll that would reach the point', () => {
  const out = withAdvice(new Error('click refused: 150,-139 is outside the 1136x770 viewport'), { rows: [] });

  assert.match(out, /browser_scroll\(\{y\}\)/);
  assert.match(out, /browser_click\(\{role, name\}\) answers coordinates/, 'because the row is where an off-viewport coordinate comes from');
});

test('an extension page refusal is sent to the tab list, which is all an agent can do about it', () => {
  const out = withAdvice(new Error('Cannot access a chrome:// URL'), { rows: [] });

  assert.match(out, /browser_list_tabs\(\)/);
  assert.match(out, /chrome:\/\//);
});






test('text the page did not take leads with the element that had focus', () => {
  const out = withAdvice(new Error('typed 5 characters and nothing on the page changed: focus was on button#button, which takes no text - tap the field that should receive it, or press Escape if a dialog is over it'), { rows: [] });

  assert.match(out, /browser_click/);
  assert.match(out, /Escape/, 'because a dialog over the field is the case that looks like a lost caret');
  assert.match(out, /browser_find_element\(\{role: "menuitem"/);
  assert.match(out, /browser_read_page\(\) before typing again/, 'because on a canvas page the text may have landed after the check');
});

test('a page with nothing to type into gets the same moves', () => {
  const out = withAdvice(new Error('typed 5 characters into a page that holds no text and no field to receive them'), { rows: [] });

  assert.match(out, /browser_click/);
  assert.match(out, /browser_find_element\(\{role: "menuitem"/);
});




test('a dead link says how to bring it back', () => {
  const out = withAdvice(new Error('bridge: extension is not connected (start the local driver, then reload the extension)'));

  assert.match(out, /reload it in chrome:\/\/extensions/);
});

test('a failure with nothing left to advise stays short', () => {
  const out = withAdvice(new Error('upload needs exactly one of data or path'));

  assert.equal(out, 'upload needs exactly one of data or path');
});
