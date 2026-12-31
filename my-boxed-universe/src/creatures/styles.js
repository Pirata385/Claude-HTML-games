// Which hair, which beard and which clothes somebody of the crowd has: names and lots, no shapes (hair.js, attire.js). The numbers
// of a person stay what they were: from the plain hair they had all along follows one of its kind.
export const HAIRS = ['Messy', 'Long', 'Bun', 'Shaved', 'Cropped', 'Side part', 'Slicked back', 'Curly', 'Afro', 'Bob', 'Ponytail', 'Braid', 'Twin braids', 'Mohawk', 'Undercut', 'Dreadlocks', 'Straight'];
export const BEARDS = ['None', 'Full', 'Stubble', 'Moustache', 'Goatee', 'Sideburns', 'Long', 'Braided'];
// Groups of the body (human.js, which needs this file first).
const SHORT = 1, LONG = 2, BUN = 3, BEARD = 4, HOOD = 5, STRAW = 7, CROWN = 8, MAN = 9, WOMAN = 10, TUNIC = 11, ROBE = 12, ARMOUR = 13, CAPE = 14, STARS = 1 << 23, LATER = ~0xffff & ~STARS, HATS = [HOOD, 6, STRAW, CROWN].reduce((a, g) => a | 1 << g, 0);
const among = (v, l) => { let t = l.reduce((a, q) => a + q[1], 0) * v; for (const [n, w] of l) if ((t -= w) < 0) return n; return l[0][0]; };
// How dark somebody is, 0 to 1, from the colour of the skin.
export const darkOf = (tint) => Math.max(0, Math.min(1, (0.84 - ((tint >> 16 & 255) + (tint >> 8 & 255) + (tint & 255)) / 765) / 0.5));
// mask: what they wear, r(i): numbers from 0 to 1 that are theirs, era: how far their people has got
export function styleOf(mask, r, { era = 1, dark = 0, kid = false, old = 0, horned = false } = {}) {
  const has = (g) => !!(mask & 1 << g), now = era > 5, curly = dark > 0.6 ? 1 : 0.1, tall = horned ? 0 : 1, o = {}; if (has(SHORT)) o.locks = among(r(21), [[0, 34], [4, 22], [5, era > 2 ? 18 : 5], [6, kid ? 0 : era > 3 ? 12 : 4], [7, 14], [8, 26 * curly * tall], [15, kid ? 0 : 9 * curly], [14, now && !kid ? 12 : 0], [13, (now ? 4 : era < 2 ? 3 : 0) * tall]]);
  else if (has(LONG)) o.locks = has(WOMAN) ? among(r(21), [[1, 30], [9, era > 3 ? 26 : 10], [10, 22], [11, 18], [12, kid ? 44 : 9], [15, 10 * curly], [7, 8]]) : among(r(21), [[1, 60], [10, 22], [15, 26 * curly], [11, 6]]); else o.locks = has(BUN) ? 2 : 3;
  o.beard = has(BEARD) ? among(r(22), [[1, 38], [6, old > 0.4 ? 30 : 8], [7, era < 4 ? 9 : 1], [4, 15], [3, era === 4 || era === 5 ? 30 : 10], [5, era === 4 || era === 5 ? 18 : 5], [2, 8]]) : has(MAN) && !kid && r(23) < 0.17 ? 2 : 0; return o;
}
// Some have a garment of the loom or a hat over their plain clothes: { on: ids by place, tone: colours by place }, or null.
// cloth: the colours of their people, cold: whether it freezes there
export function garbOf(mask, r, { era = 1, job = '', cloth = [], cold = false, plain = [120, 90, 70] } = {}) {
  if (era < 1 || !cloth.length || mask & LATER || mask & 1 << ARMOUR || mask & STARS || ['soldier', 'archer', 'captain', 'guard', 'ruler', 'priest', 'mage', 'student', 'child'].includes(job)) return null; const on = {}, tone = {}, of = (i) => cloth[Math.floor(r(i) * cloth.length) % cloth.length], man = !!(mask & 1 << MAN), bare = !(mask & HATS);
  if (mask & 1 << ROBE && !man && r(24) < 0.34) { on.top = 'dress'; tone.top = plain; } else if (mask & 1 << TUNIC && era > 1 && r(24) < 0.36) { on.top = 'waistcoat'; tone.top = of(27).map((v) => v * 0.7); } if (bare && r(25) < (job === 'trader' || job === 'courier' ? 0.5 : 0.13)) on.head = 'hat'; else if (bare && era > 2 && r(25) > 0.9) { on.head = 'beret'; tone.head = of(28); } if (cold && !(mask & (1 << CAPE | 1 << HOOD)) && r(26) < 0.4) { on.back = 'scarf'; tone.back = of(29); } return Object.keys(on).length ? { on, tone } : null;
}
