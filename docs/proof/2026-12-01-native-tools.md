@last-edited: 2026-12-01 UTC+7.
@related: [../../local/tools.ts](../../local/tools.ts) - [../../local/browser-actions.ts](../../local/browser-actions.ts) - [../../local/agent-guide.ts](../../local/agent-guide.ts) - [../decisions.json](../decisions.json)

# Native tools: the agent stops guessing

The objective was to make every browser tool native for an agent, change the surface by what the benchmark calls load-bearing, and prove the reads on real sites: Wikipedia for the page, Google Docs for the buttons, typecelerate for typing.

## What changed

- `browser_read_page` answers with the page text **and** the controls: `controls` (what the page shows), `hiddenControls` (what it keeps until a pointer goes over it, with the reason it is hidden), and with `menus: true` the tree of every top-level menu the page builds only when it opens. A control the page hides is the one no screenshot can show.
- `browser_click` takes `text` (the page is scrolled to the word first, the way ctrl+F does, then the word is clicked) or `selector`.
- `browser_type_text` takes `role` + `name`, `selector` or `targetText`, clicks that field before the text goes in, and reports `typedInto`.
- `browser_reload_tab`, `browser_go_back` and `browser_go_forward` complete the tab lifecycle; the history tools refuse with the size of the history when there is nowhere to go.
- `browser_status` names the linked browser, its tab count, and the reason a drive finds no page.
- `browser_get_guide` now carries the recipes for these jobs, so the agent reads a route instead of guessing a tool; `decisions.json -> local-native-tools-01` records the request.

Surface: 40 → 43 tools. The benchmark's load-bearing primitives (find 79 refs, click 79, read 69, wait 50) are the ones strengthened; the three new names complete the tab lifecycle the objective named.

No tool was deleted. The benchmark's table says every family carries work (find 79 refs, click 79, read 69, wait 50, artifact 44, refund 17), so removing a name would retire a capability the measurement calls load-bearing; the surface grew where the request named a missing job instead.

## Evidence (installed package, real browser)

The run below used the globally installed package built from this tree and a live Chrome with the extension linked to the loopback bridge. Every line is a check the harness asserts, not a claim.

```
PASS browser_status.linked {"devices":1,"connected":[{"name":"browser","slot":1,"extensionVersion":"current"}],"tabs":14}
PASS wikipedia.full_text {"chars":20429,"originalChars":20429,"truncatedChars":0}
PASS wikipedia.article_words {"sample":["Tim Berners-Lee","History","References","World Wide Web"]}
PASS wikipedia.controls {"visible":21,"hidden":99}
PASS scroll_to_word {"found":true,"text":"References","visible":true,"y":349}
PASS click_word_navigates {"url":"https://en.wikipedia.org/wiki/World_Wide_Web"}
PASS go_back {"url":"https://en.wikipedia.org/wiki/Web_browser","entries":2}
PASS reload_tab {"url":"https://en.wikipedia.org/wiki/Web_browser"}
PASS go_forward {"url":"https://en.wikipedia.org/wiki/World_Wide_Web"}
PASS docs.toolbar_buttons {"found":[...,"File","Edit","View","Insert","Format","Tools","Extensions","Help","Accessibility",...]}
PASS docs.nested_menu_items {"fileItems":[...,"Open\nCtrl+O","Make a copy",...]}
PASS typecelerate.read {"chars":1171,"controls":26}
PASS typecelerate.typing_lands {"first":{"placed":{"found":true,"index":0,"field":true,"delta":5}},"second":{"placed":{"found":true,"index":5,"field":true,"before":"disk ","delta":9}}}
```

The full-page pictures are the visual half of the same run:

- `2026-12-01-native-wikipedia-full.jpg` — the whole article rendered; the read reported 20,429 characters and no truncation, matching the page.
- `2026-12-01-native-google-docs-full.jpg` — the Docs toolbar; the read named its eight menus, and `menus: true` read the File tree down to `Download` and `Make a copy`.
- `2026-12-01-native-typecelerate-typed.jpg` — the typing page after two inserts; the field kept `disk ` and the second insert landed at index 5.

## What a read now answers without guessing

```
read_page(tabId)        -> text + controls + hiddenControls (each hidden one with why)
read_page({menus:true}) -> the same, plus menus: [{trigger, rows:[{name, depth, state, revealedBy}]}]
click({text})           -> scroll to the word (ctrl+F) then click it
type_text({targetText}) -> click that field, then type, and say typedInto
status()                -> linked browser, tab count, and why a drive finds no page
```

## Honest limits

- A canvas editor whose text is not in the DOM still needs the selection copy (`allowCaretMove`) or the OCR fallback (`allowVision`); the DOM read cannot invent it.
- A menu the page refuses to open is reported as `{trigger, rows: [], refused}` instead of disappearing.
- The Doc used for the button test was a blank document created for the run; no account data was read.
- The npm package on this machine was rebuilt and installed from this tree to prove the fixes; the published npm version still needs its own release dispatch.