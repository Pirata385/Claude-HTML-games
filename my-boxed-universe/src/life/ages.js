// How long a life lasts. Everybody grows up in the same time. After that an Archaen takes more than four years for what a human
// does in one, and an Azhuran a good two (slow in races.js): about 300 and 150 years in all. Whoever wants to know whether
// somebody is old, grey, or past having children asks for the age a human would look like that.
import { hash2 } from '../core/rng.js';
import { raceOf } from './races.js';
export const YOUTH = 20;
export const slowness = (cul) => raceOf(cul).slow || 1;
export const humanAge = (age, cul) => (age <= YOUTH ? age : YOUTH + (age - YOUTH) / slowness(cul));
export const trueAge = (seen, cul) => (seen <= YOUTH ? seen : YOUTH + (seen - YOUTH) * slowness(cul));
// The same for somebody of the crowd.
export const looksAged = (a) => humanAge(a.age, a.who && a.who.cul !== undefined ? a.who.cul : (a.town || a.unit || { cul: 0 }).cul);
// Behind every door of a town one follows the other. Which one is it, and how old? base: years a human stays there.
// t.aged: the year since which lives in this town are as long as they are now, null where they always were. Those who lived
// there that year stay who they are and look as they did: they were older than anybody thought, and only stay longer.
export function slotLife(t, i, year, base) {
  if (t.came) for (const [j, y, n] of t.came) if (j === i && year >= y) { const age = 22 + 16 * hash2(t.seed, n, 43) + year - y; if (age < trueAge(base, t.cul)) return { turn: 5000 + n, age }; }
  const span = trueAge(base, t.cul), h = hash2(t.seed, i, 41), at = (off, s, y) => { const turn = Math.floor((y + off) / s); return { turn, age: y + off - turn * s }; }; if (span === base) return at(h * base, base, year); if (!Number.isFinite(t.aged)) return at(h * span, span, year);
  if (year < t.aged) return at(h * base, base, year); const was = at(h * base, base, t.aged), old = trueAge(was.age, t.cul), left = t.aged + span - old; if (year < left) return { turn: was.turn, age: old + year - t.aged }; const n = Math.floor((year - left) / span); return { turn: was.turn + 1 + n, age: year - left - n * span };
}
// Grown people who came to a town that had too few of them left: [which door, since when, which one]. They live there until they are old.
export const cleanCame = (l) => { const o = (Array.isArray(l) ? l : []).filter((q) => Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < 9000 && Number.isFinite(q[1]) && Number.isInteger(q[2])).slice(-24).map((q) => q.slice(0, 3)); return o.length ? o : null; };
// The same for those on thrones and in great houses, when a box from before is opened for the first time.
export function older(l) {
  const put = (p, cul) => { if (p && Number.isFinite(p.born)) { const a = l.year - p.born; if (a > YOUTH) p.born = l.year - trueAge(a, cul); } }; for (const k of l.realms) { if (slowness(k.cul) === 1) continue; if (!k.led) put(k.rule, k.cul); const C = k.court; if (C) { for (const h of C.houses || []) put(h.head, k.cul); for (const q of C.kids || []) put(q, k.cul); put(C.heir, k.cul); } } for (const c of l.chosen || []) { const t = l.town(c.t); put(c, t ? t.cul : undefined); }
}
