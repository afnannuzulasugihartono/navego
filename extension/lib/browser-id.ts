













const readBrands = () => {
  try {
    return (globalThis.navigator?.userAgentData?.brands ?? []).map((brand) => String(brand?.brand ?? ''));
  } catch {
    return [];
  }
};

const readBrave = () => {
  try {
    return globalThis.navigator?.brave?.isBrave?.() === true;
  } catch {
    return false;
  }
};

const byBrand = (brands: string[]): string | null => {
  const named = brands.find((brand) => /brave|edge|opera|vivaldi|chromium|chrome/i.test(brand));
  if (!named) return null;
  if (/brave/i.test(named)) return 'Brave';
  if (/edge/i.test(named)) return 'Edge';
  if (/opera/i.test(named)) return 'Opera';
  if (/vivaldi/i.test(named)) return 'Vivaldi';
  if (/chromium/i.test(named)) return 'Chromium';
  return 'Chrome';
};

export const browserFamily = (signals: { ua?: string; brands?: Array<{ brand?: unknown } | string>; brave?: boolean } = {}): string => {
  const ua = String(signals.ua ?? globalThis.navigator?.userAgent ?? '');
  const brands = (signals.brands ?? readBrands()).map((brand) => String(typeof brand === 'object' ? brand?.brand ?? '' : brand));
  const brave = signals.brave ?? readBrave();
  if (brave) return 'Brave';
  const branded = byBrand(brands);
  if (branded) return branded;
  if (/Brave/i.test(ua)) return 'Brave';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\//i.test(ua)) return 'Opera';
  if (/Vivaldi/i.test(ua)) return 'Vivaldi';
  if (/Firefox/i.test(ua)) return 'Firefox';
  if (/Chrome/i.test(ua)) return 'Chrome';
  return 'Unknown';
};

export const deviceNameFor = (family: unknown): string => {
  const name = String(family ?? '').trim().toLowerCase();
  if (name === 'unknown') return 'browser';
  return /^[a-z][a-z0-9]{0,15}$/.test(name) ? name : 'browser';
};
