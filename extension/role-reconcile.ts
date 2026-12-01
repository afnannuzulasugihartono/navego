
































(() => {
  'use strict';
  if (globalThis.NavegoRoleReconcile) return;



  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  interface RoleIndex {
    get(name: string): string | undefined;
  }

  function isRoleIndex(value: unknown): value is RoleIndex {
    return isRecord(value) && typeof value.get === 'function';
  }

  const ROLE_GAP_SAMPLE_SIZE = 3;

  const GENERIC_ROLES = new Set([
    '', 'generic', 'presentation', 'none', 'div', 'span', 'text', 'statictext',
    'paragraph', 'group', 'region', 'section', 'figure', 'blockquote', 'label',
    'list', 'listitem', 'emphasis', 'strong', 'insertion', 'deletion', 'time',
    'definition', 'term', 'caption', 'code', 'subscript', 'superscript', 'abbr'
  ]);

  const INPUT_TYPE_ROLES: Record<string, string> = {
    button: 'button', checkbox: 'checkbox', radio: 'radio', range: 'slider',
    number: 'spinbutton', search: 'searchbox', submit: 'button', reset: 'button',
    image: 'button', color: 'button', file: 'button'
  };

  const TAG_ROLES: Record<string, string> = {
    button: 'button', textarea: 'textbox', select: 'combobox', option: 'option',
    optgroup: 'group', progress: 'progressbar', meter: 'meter', summary: 'button',
    details: 'group', legend: 'legend', fieldset: 'group', form: 'form',
    img: 'img', table: 'table', ul: 'list', ol: 'list', li: 'listitem',
    dialog: 'dialog', menu: 'list', hr: 'separator'
  };

  function isGenericRole(role: unknown): boolean {
    return GENERIC_ROLES.has(String(role == null ? '' : role).trim().toLowerCase());
  }

  function headingRole(tag: string): string {
    const level = /^h([1-6])$/.exec(tag);
    return level ? `heading level-${level[1] ?? ''}` : 'heading';
  }

  function implicitRole(facts: unknown): string {
    const input = isRecord(facts) ? facts : {};
    const tag = String(input.tag == null ? '' : input.tag).trim().toLowerCase();
    const type = String(input.type == null ? '' : input.type).trim().toLowerCase();
    if (tag === 'a' || tag === 'area') {
      return String(input.href == null ? '' : input.href).trim() ? 'link' : '';
    }
    if (tag === 'input') {

      return INPUT_TYPE_ROLES[type] || 'textbox';
    }
    if (input.contenteditable === true) return 'textbox';
    if (/^h[1-6]$/.test(tag)) return headingRole(tag);
    return TAG_ROLES[tag] || '';
  }


  function normalizeAxRole(role: unknown): string {
    const value = String(role == null ? '' : role).trim().toLowerCase();
    if (!value) return '';
    return value.split(/[^a-z0-9]+/).filter(Boolean).join('-');
  }

  function axRoleIndex(axItems: unknown): Map<string, string> {
    const list: unknown[] = Array.isArray(axItems) ? axItems : [];
    const candidates = new Map<string, Set<string>>();
    for (let index = 0; index < list.length; index += 1) {
      const item = list[index];
      const record = isRecord(item) ? item : {};
      const name = String(record.name == null ? '' : record.name).trim().toLowerCase();
      const role = normalizeAxRole(record.role);
      if (!name || !role || isGenericRole(role)) continue;
      const seen = candidates.get(name) ?? new Set<string>();
      seen.add(role);
      candidates.set(name, seen);
    }
    const resolved = new Map<string, string>();
    candidates.forEach((roles, name) => {
      if (roles.size === 1) {
        const only = [...roles][0];
        if (only !== undefined) resolved.set(name, only);
      }
    });
    return resolved;
  }

  function nameForJoin(item: Record<string, unknown>): string {
    return String(item.accessibleName || item.label || item.text || '').trim().toLowerCase();
  }

  function reconcileElementRole(item: unknown, index: unknown): unknown {
    if (!isRecord(item)) return item;
    if (!isRoleIndex(index)) return item;
    if (item.sensitive === true) return item;
    if (!isGenericRole(item.role)) return item;
    const name = nameForJoin(item);
    if (!name) return item;
    const role = index.get(name);
    if (!role) return item;
    return { ...item, role, roleSource: 'ax-reconciled' };
  }

  function hasRoleGap(elements: unknown): boolean {
    if (!Array.isArray(elements) || elements.length === 0) return false;
    let gaps = 0;
    const list: unknown[] = elements;
    for (const item of list) {
      const candidate = item ? (isRecord(item) ? item.role : undefined) : item;

      if (isGenericRole(candidate)) {
        gaps += 1;

        if (gaps >= ROLE_GAP_SAMPLE_SIZE) return true;
      }
    }
    return false;
  }

  function reconcileElements(items: unknown, index: unknown): unknown {
    if (!Array.isArray(items) || !isRoleIndex(index)) return items;
    const list: unknown[] = items;
    return list.map((item) => reconcileElementRole(item, index));
  }

  globalThis.NavegoRoleReconcile = Object.freeze({

    GENERIC_ROLES: Object.freeze([...GENERIC_ROLES]),
    ROLE_GAP_SAMPLE_SIZE,
    isGenericRole,
    hasRoleGap,
    implicitRole,
    normalizeAxRole,
    axRoleIndex,
    reconcileElementRole,
    reconcileElements
  });
})();
