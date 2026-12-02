import catalog from '../data/tools.json';

export const TOOLS = catalog as Array<{ group: string; items: Array<[string, string]> }>;

export const TOOL_COUNT = TOOLS.reduce((total, group) => total + group.items.length, 0);
