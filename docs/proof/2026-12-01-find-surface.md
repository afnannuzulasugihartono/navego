@last-edited: 2026-12-01 UTC+7.
@related: [../../local/tools.ts](../../local/tools.ts) - [../../local/browser-actions.ts](../../local/browser-actions.ts) - [../../local/page-expressions.ts](../../local/page-expressions.ts) - [../decisions.json](../decisions.json)

# The whole surface by default, and a search that names its road

The request: `read_page` must return every surface without an option, each part labelled (text, button, link, field) so an agent does not guess; the download button inside a menu must appear on its own; and find/select must reach text even when it is not in the DOM.

## What changed

- `browser_read_page` is the whole surface with no flag: `headings` (the document outline), `controls` and `hiddenControls` (with the reason hidden), every control carrying `kind` (button, link, field, control), and every top-level menu opened, read and closed again. `menus:false` is the only way to skip the menus.
- `browser_find_text` walks text nodes, open shadow roots, same-origin frames and the aria labels a canvas editor keeps as its hidden text; when none of them holds the text it falls back to the application find (Ctrl+F, type, Enter, Escape). The answer names `source` (dom, aria, app), the matches with boxes, and whether the match is selected.
- `browser_select_text` selects through the same roads, and `browser_apply_style` sends the application shortcut (heading 1-6, normal, bold, italic, underline, alignment, bullet, number, clear) to that selection.

## The editor owns its selection (found on a real paper)

Measured on Google Docs: `window.find` selected a node in the side DOM, but the editor's own cursor never moved, so a style shortcut landed on whatever paragraph the caret already sat in — and a heading search followed by Enter replaced the matched text. The fix: when the page is an editor (`[contenteditable]`, a canvas, or a focused contenteditable), `select_text` drives the application's own find instead, which moves the selection the editor actually uses. A style applied to a heading search then lands on that heading, and alignment shortcuts (which never change text) can correct a paragraph safely.

The paper in Google Docs was rebuilt after that finding: title bold and centred, author plus affiliation and email centred, abstract justified, keywords and section headings bold on the left, highlights bulleted, references numbered. The document reads 9,418 characters with every section in order and no concatenation.
- Search settles the page first: a canvas editor writes its hidden text a beat after the keystroke, and a search sent in the same breath used to answer "not found".

The surface is 46 tools. `decisions.json -> local-find-surface-01` records the request.

## Why this is the shape (sources)

- Chrome's own documentation states canvas pixels have no Find-in-Page, text selection or accessibility by default, and that the fix is real DOM exposed through HTML-in-Canvas: https://developer.chrome.com/blog/html-in-canvas
- Google Docs draws text on canvas and keeps a side DOM for accessibility; the document text is reachable there, which is why a text-node walk finds it: https://thenewstack.io/google-docs-switches-to-canvas-rendering-sidelining-the-dom/
- W3C guidance for canvas text is the same idea: keep the text in the canvas sub-DOM so tools can read it: https://www.w3.org/wiki/Reading_text_in_canvas

## Evidence (installed package, real pages)

```
read_page Google Docs (no options)
  menus=8 triggers=File,Edit,View,Insert,Format,Tools,Extensions,Help
  downloadItem=True            (File > Download found without menus:true)
  kinds=link:1 field:7 button:52
  headings=5

find_text Wikipedia "Tim Berners-Lee"
  found=True source=dom count=2 selected=True selection="Tim Berners-Lee"

find_text Google Docs "Lampiran: Kesenjangan"
  found=True source=dom count=2 matched="Lampiran: Kesenjangan Tool yang Terpakai" selected=True

select_text + apply_style (scratch doc)
  selected=True source=dom
  applied=heading1
  screenshot: style box reads "Heading 1"; outline lists "alpha beta"
```

## Honest limits

- A canvas app whose text is in neither the DOM nor an aria label still needs the application find; the answer says `source:"app"` and proves the find only by the scroll it caused, not by a DOM selection.
- On Google Docs the `headings` list also picks up the editor's own panels (Outline, Document tabs), because those are real DOM headings; the document's own headings are reachable by text, not by tag.
- The DOM walk is bounded (20,000 nodes), and a list that renders rows lazily can only be found after it scrolls.
- `apply_style` is a keyboard shortcut: the application owns whether the style landed. The selection is read back, and the scratch-doc screenshot is the proof for the one case measured.