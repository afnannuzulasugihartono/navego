












export function windowUpdateFor(window: { state?: string | undefined; focused?: boolean | undefined } | undefined, options: { focus?: boolean } = {}) {
  if (options.focus === false) return null;
  const state = String(window?.state || '');
  if (state === 'minimized') return { focused: true, state: 'normal' };
  if (window?.focused === true) return null;
  return { focused: true };
}





export function windowUpdateCase(update: { focused?: boolean | undefined; state?: string | undefined } | null | undefined) {
  if (!update) return 'left-alone';
  return update.state === 'normal' ? 'restored' : 'focused';
}
