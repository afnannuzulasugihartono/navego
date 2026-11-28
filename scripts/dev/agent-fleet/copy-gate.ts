// @last-edited: 2026-11-28 UTC+7.
// @title: copy gate - public text states value, price and authorship without begging.
// @state: begging phrases, invented proof, missing price and missing disclosure are refused before a message is sent.
// @dependencies: strict.

// https://www.nngroup.com/articles/how-users-read-on-the-web/ and https://credibility.stanford.edu/guidelines/index.html

export interface CopyVerdict {
  verdict: 'pass' | 'refuse';
  reasons: string[];
}

const BEGGING = [
  /no reply needed/i,
  /not asking for (a |any )?(customer|anything|favour|favor)/i,
  /if it is not useful/i,
  /if you have a moment/i,
  /sorry to bother/i,
  /would be grateful/i,
  /please consider/i
];

export function checkCopy(text: string): CopyVerdict {
  const reasons: string[] = [];
  if (BEGGING.some((pattern) => pattern.test(text))) reasons.push('begging language lowers trust; state the value and stop');
  if (!/(price|harga|\$)/i.test(text)) reasons.push('no price stated');
  if (!/disclosure|maintain|author/i.test(text)) reasons.push('no plain authorship disclosure');
  if (/ribuan pengguna|thousands of users|testimonial|review|limited time|only today/i.test(text) && !/https:\/\//.test(text)) {
    reasons.push('social proof or urgency without an openable source');
  }
  return { verdict: reasons.length ? 'refuse' : 'pass', reasons };
}
