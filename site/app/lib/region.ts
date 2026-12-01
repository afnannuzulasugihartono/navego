










const PREMIUM_COUNTRIES = new Set([

  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT',
  'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',

  'GB', 'NO', 'IS', 'LI', 'CH', 'AD', 'MC', 'SM', 'VA', 'GI',

  'US', 'CA',

  'AU', 'NZ'
]);

export type PricingBand = 'affordable' | 'premium';

export function bandForCountry(code: string | null | undefined): PricingBand | null {
  const country = String(code ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return null;
  return PREMIUM_COUNTRIES.has(country) ? 'premium' : 'affordable';
}
