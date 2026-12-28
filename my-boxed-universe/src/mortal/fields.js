// The fields of a player who is a farmer: which ones the town leaves to them, what grows there, and what it gives. Kept with
// the farm shop (inside/shops.js): q.fields: [{ i: which field of the town, k: what is sown, '' for nothing, y: when, w: last
// looked after, b: 1 once bone meal lies on it }]. Everything else about the fields of a town is a matter of the season (render/builds.js).
import { AGES, HOURS_PER_YEAR } from '../life/eras.js';
import { clamp } from '../core/noise.js';
// n: name, hours: of the world until it is ripe, cost: coins for the seed, gives: from, to
export const CROPS = { wheat: { n: 'wheat', hours: 9, cost: 5, gives: [26, 38] }, cabbage: { n: 'cabbages', hours: 13, cost: 9, gives: [18, 26] }, flax: { n: 'flax', hours: 11, cost: 7, gives: [22, 32] } };
export const EVERY = 2.5, HELP = 0.14, FEEDS = 0.25; // hours between two rounds with the hoe, how much of the way one of them saves, and how much bone meal does
export const WIDE = 6.4, LONG = 5.6; // half of a field, across and along its rows
const fin = Number.isFinite, r4 = (v) => Math.round(v * 1e4) / 1e4;
// Has the farmer as many fields as the shop is large? They are those of the town that lie nearest to it.
export function assign(l, t, q) {
  q.fields = q.fields || []; const n = l.fields(t); q.fields = q.fields.filter((f) => t.plan && t.plan.plots[f.i]); if (!t.plan || q.fields.length >= q.l) return false; const free = t.plan.plots.slice(0, n).map((p, i) => [Math.hypot(t.x + p[0] - q.x, t.z + p[1] - q.z), i]).filter(([, i]) => !q.fields.some((f) => f.i === i)).sort((a, b) => a[0] - b[0]); let news = false; while (q.fields.length < q.l && free.length) { q.fields.push({ i: free.shift()[1], k: '', y: 0, w: 0 }); news = true; } return news;
}
// The town knows which of its fields are somebody's, for whoever draws them. A list that nobody saves.
export function till(l, shops) { for (const t of l.towns) { const q = shops.find((s) => s.trade === 'farmer' && s.town === t.id && s.l && s.fields), m = q && t.b ? new Map(q.fields.map((f) => [f.i, f])) : undefined, key = m ? q.fields.map((f) => f.i + f.k).join() : ''; if ((t.tillKey || '') === key) continue; for (const [k, v] of [['tilled', m], ['tillKey', key]]) Object.defineProperty(t, k, { value: v, writable: true, configurable: true, enumerable: false }); t.v++; } }
// How far it has got, 0..1.
export const ripeOf = (f, year) => (f && CROPS[f.k] ? clamp((year - f.y) * HOURS_PER_YEAR / CROPS[f.k].hours, 0, 1) : 0);
export const hoursLeft = (f, year) => (1 - ripeOf(f, year)) * CROPS[f.k].hours;
export function sow(f, k, year) { if (!CROPS[k] || f.k) return false; f.k = k; f.y = f.w = r4(year); delete f.b; return true; }
// Bone meal, once between the seed and the harvest.
export const hungry = (f, year) => !!f.k && !f.b && ripeOf(f, year) < 1;
export function strew(f, year) { if (!hungry(f, year)) return false; f.b = 1; f.y = r4(f.y - CROPS[f.k].hours * FEEDS / HOURS_PER_YEAR); return true; }
export const thirsty = (f, year) => !!f.k && ripeOf(f, year) < 1 && (year - f.w) * HOURS_PER_YEAR >= EVERY;
export function tend(f, year) { if (!thirsty(f, year)) return false; f.w = r4(year); f.y = r4(f.y - CROPS[f.k].hours * HELP / HOURS_PER_YEAR); return true; }
// What one carries home. more: 1.25 for whoever does this all day
export function reap(l, f, more = 1, rnd = Math.random) { if (ripeOf(f, l.year) < 1) return 0; const [a, b] = CROPS[f.k].gives, n = Math.max(1, Math.round((a + (b - a) * rnd()) * more * clamp(AGES[l.age.id].crop, 0.6, 1.4))); f.k = ''; delete f.b; return n; }
// The field somebody stands in, or null.
export function under(l, q, x, z) { const t = l.town(q.town); if (!t || !t.plan || !q.fields) return null; for (const f of q.fields) { const p = t.plan.plots[f.i]; if (!p) continue; const X = x - t.x - p[0], Z = z - t.z - p[1], c = Math.cos(p[2]), s = Math.sin(p[2]); if (Math.abs(X * c + Z * s) < WIDE && Math.abs(-X * s + Z * c) < LONG) return f; } return null; }
export const placeOf = (l, q, f) => { const t = l.town(q.town), p = t && t.plan && t.plan.plots[f.i]; return p ? { x: t.x + p[0], z: t.z + p[1], r: p[2] } : null; };
export const cleanFields = (l) => (Array.isArray(l) ? l : []).filter((f) => f && Number.isInteger(f.i) && f.i >= 0 && f.i < 200).slice(0, 3).map((f) => ({ i: f.i, k: CROPS[f.k] && fin(f.y) ? f.k : '', y: fin(f.y) ? f.y : 0, w: fin(f.w) ? f.w : 0, ...(f.b && CROPS[f.k] ? { b: 1 } : {}) }));
// What a gatherer finds where others see a bush: more of it, and now and then a comb of honey. how: 0..1
export const LUCK = { berries: 2, mushroom: 2, herb: 1, stick: 1, flax: 1 }, comb = (id, how) => (id === 'herb' && how < 0.16) || (id === 'berries' && how < 0.05);
