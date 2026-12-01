


















const MENU_ROLES = ['menuitem', 'menuitemcheckbox', 'menuitemradio'];



interface AdviceRow {
  role?: unknown;
  name?: unknown;
}

export interface AdviceContext {
  rows?: AdviceRow[];
}

type AdviceMoves = string[] | ((text: string, context: AdviceContext) => string[]);

interface AdviceRule {
  when: (text: string) => boolean;
  next: AdviceMoves;
}

const trim = (text: unknown, at = 60) => {
  const one = String(text ?? '').replace(/\s+/g, ' ').trim();
  return one.length > at ? `${one.slice(0, at)}...` : one;
};





const rowAdvice = (role: string, name: unknown, rows: AdviceRow[]) => {
  const wanted = String(name ?? '').toLowerCase();
  const sameRole = rows.filter((row) => row.role === role);
  const begins = sameRole.find((row) => String(row.name ?? '').toLowerCase().startsWith(wanted));
  const looks = [...new Set(sameRole.map((row) => row.name))]
    .filter((text) => wanted !== '' && (String(text).toLowerCase().includes(wanted.slice(0, 6)) || wanted.includes(String(text).toLowerCase().slice(0, 6))))
    .slice(0, 3);
  if (begins) return [`the page has "${trim(begins.name)}" — browser_click({role: "${role}", name: "${trim(begins.name, 40)}"})`];
  if (looks.length) return [`the page has: ${looks.map((text) => `"${trim(text, 34)}"`).join(', ')}`];
  if (MENU_ROLES.includes(String(role))) {
    return [
      'browser_list_menu({}) to see what this application can do',
      'browser_walk_menu({path: [...]}) to walk into the menu that holds it',
      `browser_wait_until({until: "row", role: "${role}", name: "..."}) if it has not appeared yet`
    ];
  }
  return [`browser_find_element({role: "${role}"}) to see what is on the page now`];
};

const HANDLE_GONE = [
  'browser_find_element({role: "element-role", name: "element-name"}) again — the element it named is gone, and the row may now be somewhere else',
  'browser_find_element({role: "element-role"}) to find the row under its new name or place'
];

const NOT_A_HANDLE = [
  'a handle comes from browser_find_element and looks like "opera-1234"',
  'browser_click({x, y}) for a point, browser_click({handle}) for an element'
];

const BRIDGE_GONE = [
  'the extension has to be connected: reload it in chrome://extensions, then browser_status() to confirm',
  'nothing that touches a page can succeed until this is fixed'
];

const WRONG_PIPE = [
  'this is the debug-port road, not the real profile: start the local driver and reload the extension so the bridge is used'
];

const NO_TARGET = [
  'browser_list_tabs() for the ids that exist now',
  'browser_open_url() if the page is not open yet'
];





const CLICK_OFF_PAGE = [
  'browser_scroll({text}) or browser_scroll({y}) to bring it into the viewport, then click again',
  'browser_click({role, name}) answers coordinates — a row above the fold is clickable as it is, one below it is not'
];

const EMPTY_FILE_INPUT = [
  'the page has no file input to fill — browser_drop_file({x, y, filename, path}) instead, which is the road into a picker with no input behind it',
  'browser_screenshot() after the drop to see whether the page took it'
];





const EDIT_GONE = [
  'the failure names the element that had focus: if it is not a field, browser_click({role, name}) that field and type again',
  'if a dialog or overlay is over the page, browser_press_key({key: \u201cEscape\u201d}) or click its dismiss button first - measured live, a cookie wall sat over a search box and swallowed the click',
  'browser_find_element({role: "menuitem", name: "..."}) to see where the caret is, or browser_read_page() to see what the page holds',
  'browser_read_page() before typing again on a canvas page - the text may have landed after the check, and retyping duplicates it'
];





const EXTENSION_PAGE = [
  'browser_list_tabs() for the tabs that can be driven - a chrome:// page refuses every move',
  'browser_open_url() if the page belongs in a new tab instead'
];




export const RULES: ReadonlyArray<AdviceRule> = Object.freeze([
  {
    when: (text: string) => /was still in flight when the device disconnected|extension is not connected/.test(text),
    next: BRIDGE_GONE
  },
  {
    when: (text: string) => /is not reachable: fetch failed/.test(text),
    next: BRIDGE_GONE
  },
  {
    when: (text: string) => /not reachable: fetch failed|debugging port/.test(text),
    next: WRONG_PIPE
  },
  {
    when: (text: string) => /No page target/.test(text),
    next: NO_TARGET
  },
  {
    when: (text: string) => /chrome:\/\//.test(text),
    next: EXTENSION_PAGE
  },
  {
    when: (text: string) => /click refused: .* is outside the /.test(text),
    next: CLICK_OFF_PAGE
  },
  {
    when: (text: string) => /is not an element handle/.test(text),
    next: NOT_A_HANDLE
  },
  {
    when: (text: string) => /no longer in the page/.test(text),
    next: HANDLE_GONE
  },
  {
    when: (text: string) => /inputFound|found no file input/.test(text),
    next: EMPTY_FILE_INPUT
  },
  {
    when: (text: string) => /nothing on the page changed|holds no text and no field/.test(text),
    next: EDIT_GONE
  },
  {
    when: (text: string) => /^no \w+ matching/.test(text),
    next: (text: string, context: AdviceContext) => {
      const asked = /^no (\w+) matching "([^"]*)"/.exec(text);
      const role = asked?.[1] ?? 'row';
      const name = asked?.[2] ?? '';
      return rowAdvice(role, name, context.rows ?? []);
    }
  }
]);




export function withAdvice(error: unknown, context: AdviceContext = {}): string {
  const text = String((error as Error)?.message ?? error ?? '');
  if (!text) return text;
  const rule = RULES.find((entry) => entry.when(text));
  if (!rule) return text;
  const moves = typeof rule.next === 'function' ? rule.next(text, context) : rule.next;
  return `${text}\nNext: ${moves.join('\n      ')}`;
}
