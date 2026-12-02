export interface BumpEntry {
  file: string;
  from: string;
  to: string;
  expect: number;
}

export function countOccurrences(text: string, needle: string): number {
  let count = 0;
  let index = text.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = text.indexOf(needle, index + needle.length);
  }
  return count;
}



export function applyEntry(text: string, entry: BumpEntry): string {
  const found = countOccurrences(text, entry.from);
  if (found !== entry.expect) {
    throw new Error(`${entry.file}: expected ${entry.expect} occurrence(s) of ${JSON.stringify(entry.from)}, found ${found} - the enumeration is stale; fix the list, not the assert`);
  }
  return text.split(entry.from).join(entry.to);
}



export function applyEntries(text: string, entries: BumpEntry[]): string {
  return entries.reduce((acc, entry) => applyEntry(acc, entry), text);
}

export function buildEnumeration(current: string, newVersion: string): BumpEntry[] {
  const q = (value: string) => `'${value}'`;
  return [
    { file: 'extension/lib/protocol.ts', from: `PRODUCT_VERSION = '${current}'`, to: `PRODUCT_VERSION = '${newVersion}'`, expect: 1 },
    { file: 'extension/manifest.json', from: `"version": "${current}"`, to: `"version": "${newVersion}"`, expect: 1 },
    { file: 'docs/store/store-manifest.json', from: `"version": "${current}.0"`, to: `"version": "${newVersion}.0"`, expect: 1 },
    { file: 'package.json', from: `"version": "${current}"`, to: `"version": "${newVersion}"`, expect: 1 },
    { file: 'local/package.json', from: `"version": "${current}"`, to: `"version": "${newVersion}"`, expect: 1 },
    { file: 'server.json', from: `"version": "${current}"`, to: `"version": "${newVersion}"`, expect: 2 },
    { file: 'package-lock.json', from: `"version": "${current}"`, to: `"version": "${newVersion}"`, expect: 2 },
    { file: 'scripts/verify/check.ts', from: q(current), to: q(newVersion), expect: 3 },
    { file: 'tests/extension/burst-atomic-actions.test.ts', from: q(current), to: q(newVersion), expect: 2 },
    { file: 'tests/extension/hover-settle.test.ts', from: q(current), to: q(newVersion), expect: 1 },
    { file: 'tests/extension/protocol.test.ts', from: q(current), to: q(newVersion), expect: 1 },
    { file: 'tests/extension/role-reconcile.test.ts', from: q(current), to: q(newVersion), expect: 1 },
    { file: 'tests/extension/timeout-retry-popup-parity.test.ts', from: q(current), to: q(newVersion), expect: 1 },
    { file: 'site/app/components/Chrome.tsx', from: `VERSION = '${current}'`, to: `VERSION = '${newVersion}'`, expect: 1 },
    { file: 'docs/automations.md', from: `at the ${current} release commit`, to: `at the ${newVersion} release commit`, expect: 1 },
    { file: 'docs/automations.md', from: `everything ${current}`, to: `everything ${newVersion}`, expect: 1 },
    { file: 'docs/automations.md', from: `releases/${current}.md`, to: `releases/${newVersion}.md`, expect: 2 },
  ];
}

export function buildRePinReason(today: string, version: string): string {
  return `The public-surface pins in tests/helpers/boundary-locks.ts were re-pinned on ${today}: the ${version} release moved the version constants (extension/manifest.json version, index.ts SERVER_VERSION) and nothing about the public contract moved with them. The reason for the re-pin lives in the release note and in the commit that carries it, because this file carries no comment.`;
}

export function buildChangelogRow(version: string, today: string): string {
  return `| ${version} | ${today} | [the release notes are written in the PR that carries this bump](docs/releases/${version}.md) |`;
}

export function buildReleaseNote(version: string, today: string, recentCommits: string, rePinReason: string): string {
  return `# @last-edited: ${today} UTC+7.
# @title: ${version} - the release note is written in the PR that carries this file.
# @state: the release note for the version the tree now reads; the prose is filled in by the reviewer before it merges.
# @dependencies: none.

# WHAT REACHED THE SURFACE

filled in review.

# WHAT CHANGED FOR CALLERS

filled in review.

# WHAT IT COSTS THE READER

filled in review.

# THE RE-PIN

${rePinReason}

# RECENT COMMITS

${recentCommits}
`;
}

export function releaseNoteFor(existing: string | null, version: string, today: string, recentCommits: string, rePinReason: string): string {
  return existing ?? buildReleaseNote(version, today, recentCommits, rePinReason);
}
