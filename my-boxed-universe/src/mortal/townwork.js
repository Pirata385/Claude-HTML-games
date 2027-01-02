// What a builder does: the next house that a town would put up anyway, or one that lies in ruins. The builder brings the
// material and raises it with their own hands; as long as they do, nobody else touches it (b.site). Rules only.
import { ITEMS } from './items.js';
import { blocked } from '../life/lots.js';
import { clamp } from '../core/noise.js';
// need: material, blows: how many strokes of the hammer, pay: for the work alone
export const WORK = {
  home: { n: 'a house', need: { wood: 18, stone: 10 }, blows: 10, pay: 48 }, store: { n: 'a storehouse', need: { wood: 26, stone: 16 }, blows: 13, pay: 70 }, well: { n: 'a well', need: { stone: 18, wood: 4 }, blows: 7, pay: 40 }, market: { n: 'a market', need: { wood: 22, cloth: 4 }, blows: 9, pay: 62 }, shipyard: { n: 'a shipyard', need: { wood: 34, iron: 3 }, blows: 14, pay: 120 }, forge: { n: 'a smithy', need: { stone: 24, wood: 10, iron: 1 }, blows: 13, pay: 84 }, mill: { n: 'a mill', need: { stone: 30, wood: 20 }, blows: 15, pay: 104 }, idol: { n: 'a statue of the one above', need: { stone: 26 }, blows: 12, pay: 66 },
  shrine: { n: 'a temple', need: { stone: 48, wood: 20 }, blows: 19, pay: 150 }, hall: { n: 'a great hall', need: { stone: 40, wood: 40, iron: 2 }, blows: 20, pay: 190 }, keep: { n: 'a keep', need: { stone: 70, wood: 30, iron: 4 }, blows: 24, pay: 270 }, school: { n: 'a school', need: { stone: 44, wood: 30, iron: 3 }, blows: 19, pay: 200 }, office: { n: 'an office', need: { stone: 50, iron: 6 }, blows: 20, pay: 230 }, factory: { n: 'a factory', need: { stone: 60, iron: 8 }, blows: 23, pay: 280 }, hospital: { n: 'a hospital', need: { stone: 56, wood: 20, iron: 5 }, blows: 21, pay: 240 },
};
const free = (b) => b.own === undefined && !b.site;
// What this town could do with: { t, s, x, z, r } like the entries of its list of buildings, again: it is a ruin of its own. Null when there is nothing.
export function next(l, t) {
  if (!t || !t.b || !t.plan || t.camp) return null; const old = t.b.find((b) => b.p < 0 && free(b) && WORK[b.t]); if (old) return { t: old.t, s: old.s, x: old.x, z: old.z, r: old.r, again: 1 }; const w = l._want(t); if (w && WORK[w.t]) return w; const going = t.b.find((b) => b.p >= 0 && b.p < 0.6 && free(b) && WORK[b.t]); if (going) return { t: going.t, s: going.s, x: going.x, z: going.z, r: going.r, again: 1 };
  const used = new Set([...t.b.map((b) => b.s), ...blocked(t)]), i = t.plan.slots.findIndex((_, j) => !used.has(j)); if (i < 0) return null; const s = t.plan.slots[i]; return { t: 'home', s: i, x: t.x + s[0], z: t.z + s[1], r: s[2] };
}
export const worthOfWork = (k) => { const W = WORK[k]; return Object.entries(W.need).reduce((a, [id, n]) => a + ITEMS[id].v * n, 0) * 1.35 + W.pay; };
// The stakes are set: the place is kept for the builder. Returns the building, or null when somebody was quicker.
export function stake(l, t, w) { if (!t || !t.b || !w) return null; const e = l.realm(t.k) ? l.realm(t.k).era : 0, had = t.b.find((b) => b.s === w.s); if (had) { if (!(had.p < 0.95) || !free(had)) return null; had.p = 0.02; had.l = e; had.site = 1; t.v++; return had; } const b = { t: w.t, s: w.s, x: w.x, z: w.z, r: w.r, p: 0.02, l: e, site: 1 }; t.b.push(b); t.v++; return b; }
export const siteOf = (l, o) => { const t = l.town(o.far === undefined ? o.at0 : o.far); return (t && t.b && t.b.find((b) => b.s === o.s && b.site)) || null; };
// 0..1: how much of the material is there, and how far up the walls may go with it
export const stocked = (o) => { const N = WORK[o.w].need; let a = 0, b = 0; for (const [id, n] of Object.entries(N)) { a += Math.min(n, (o.put || {})[id] || 0); b += n; } return a / b; };
export const lacks = (o) => Object.entries(WORK[o.w].need).map(([id, n]) => [id, n - ((o.put || {})[id] || 0)]).filter((e) => e[1] > 0);
// Out of the bag of m onto the site. Returns [[id, n]]
export function bring(o, m) { const got = []; o.put = o.put || {}; for (const [id, n] of lacks(o)) { const k = Math.min(n, m.count(id)); if (k > 0 && m.take(id, k)) { o.put[id] = (o.put[id] || 0) + k; got.push([id, k]); } } return got; }
// One stroke. Returns false when there is nothing left to build with, true, or 'done'.
export function strike(l, o, by = 1) { const b = siteOf(l, o), W = WORK[o.w]; if (!b) return false; const top = Math.floor(W.blows * stocked(o) + 1e-9); if ((o.blows || 0) >= top) return false; o.blows = Math.min(top, (o.blows || 0) + by); b.p = clamp(0.04 + 0.95 * o.blows / W.blows, 0.02, 0.99); if (o.blows < W.blows) return true; finish(l, o, b); return 'done'; }
function finish(l, o, b) { const t = l.town(o.far === undefined ? o.at0 : o.far); delete b.site; b.p = 1; t.v++; if (o.w === 'home') t.pop += 2 + Math.floor(Math.random() * 2); /* a family moves in */ }
// Nobody works there any more. The town goes on by itself.
export function leave(l, o) { const b = siteOf(l, o); if (b) delete b.site; }
