// How a sentence is put together. In a text, [this|that] is a choice drawn from the seed, {hero} a name from the story, and
// {he:hero} a word that fits whoever it is. [@1 a|b] chooses once for the whole story: every [@1 ...] takes the same place. A slot can be a person { n, s }, a word, or a number.
const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const number = (v) => { const n = Math.max(0, Math.round(v)); return n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : n < 1000 && n % 100 === 0 ? `${ONES[n / 100]} hundred` : n.toLocaleString('en-US'); };
const TH = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
export const ordinal = (v) => { const w = number(v); if (/\d$/.test(w)) { const n = Math.round(v); return `${w}${(n % 100 > 10 && n % 100 < 14 ? '' : ['', 'st', 'nd', 'rd'][n % 10]) || 'th'}`; } const m = /^(.*-)?(\w+)$/.exec(w); if (!m) return `${w}th`; const [, a = '', b] = m; return a + (TH[b] || (b.endsWith('y') ? `${b.slice(0, -1)}ieth` : `${b}th`)); };
export const Cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s), low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
export const an = (s) => `${/^([aeio]|u(?!ni|se|r[aeiou]))/i.test(s) ? 'an' : 'a'} ${s}`;
export const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
export const owns = (n) => (/s$/.test(n) ? `${n}’` : `${n}’s`);
export const yearOf = (y) => (y >= 0 ? `the year ${Math.floor(y)}` : `the ${ordinal(-Math.floor(y))} year before the count`);
const SEX = { he: ['he', 'she'], him: ['him', 'her'], his: ['his', 'her'], hers: ['his', 'hers'], himself: ['himself', 'herself'], man: ['man', 'woman'], boy: ['boy', 'girl'], son: ['son', 'daughter'], brother: ['brother', 'sister'], father: ['father', 'mother'], king: ['king', 'queen'], lord: ['lord', 'lady'], husband: ['husband', 'wife'] };
const show = (v) => (v && typeof v === 'object' ? v.n : typeof v === 'number' ? number(v) : v);
export function fill(r, text, slots, kept = new Map()) {
  let s = text; for (let i = 0; i < 60; i++) { const m = /\[([^[\]]*)\]/.exec(s); if (!m) break; const tie = /^@(\w+) /.exec(m[1]), l = (tie ? m[1].slice(tie[0].length) : m[1]).split('|'); let i = r.int(l.length); if (tie) { if (kept.has(tie[1])) i = kept.get(tie[1]) % l.length; else kept.set(tie[1], i); } s = s.slice(0, m.index) + l[i] + s.slice(m.index + m[0].length); }
  s = s.replace(/\{(?:(\w+):)?(\w+)\}/g, (all, how, k) => {
    const v = slots[k]; if (v === undefined || v === null) return `<?${k}>`; if (!how) return show(v); const w = low(how); if (SEX[w]) { const o = SEX[w][v.s ? 1 : 0]; return how === w ? o : Cap(o); }
    if (w === 'of') return owns(show(v)); if (how === 'a') return an(show(v)); if (how === 'A') return Cap(an(show(v))); if (how === 'Up') return Cap(String(show(v))); if (how === 'low') return low(String(show(v))); if (how === 'th') return ordinal(v); return `<?${how}>`;
  });
  return s.replace(/"([^"]*)"/g, '“$1”').replace(/([?!])[,.]”/g, '$1”').replace(/ {2,}/g, ' ').replace(/ ([,.;:!?])/g, '$1').replace(/([.!?]) ([a-z])/g, (_, a, b) => `${a} ${b.toUpperCase()}`).trim();
}
// Lines of a story: '# heading', '> words set apart', '~ a / verse / line by line', '^ picture', the rest are paragraphs.
export const blocks = (r, lines, slots, kept = new Map()) => lines.flat(3).filter(Boolean).map((t) => { if (typeof t !== 'string') return t.t ? { ...t, t: Cap(t.t) } : t; const m = /^([#>~]) /.exec(t), s = fill(r, m ? t.slice(2) : t, slots, kept); return m && m[1] === '#' ? { h: Cap(s) } : m && m[1] === '>' ? { q: s } : m && m[1] === '~' ? { v: s.split(' / ') } : { t: Cap(s) }; });
// A title as printers like it: every word large but the small ones.
const SMALL = new Set(['a', 'an', 'and', 'the', 'of', 'to', 'in', 'on', 'at', 'for', 'from', 'with', 'nor', 'or', 'by']);
export const Title = (s) => s.split(' ').map((w, i) => (i && SMALL.has(w) ? w : Cap(w))).join(' ');
