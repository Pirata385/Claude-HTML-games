// Couriers: people of a town who carry letters and parcels, one at a time and at once, on horseback. They have a room in the
// town hall and beside it a box for every horse (life/mews.js); a town without a hall has one who waits near the middle.
// Whoever is on the road is not in the room. Rules only: who they are and how they ride is in life/posting.js, the room in
// inside/plan.js, what the player sends with them in mortal/parcels.js and inside/post.js.
//   life.riders: [{ id, t: town, i: which of its couriers, to: town, y0: leaves, y1: is there, y2: is home again,
//     mine: carries something of the player's, f: how far of the way it got when it turned back, lost: when it was struck down }]
// Nothing here throws the dice of the world: where a letter goes follows from the hour and the town.
import { ERAS, STEAM, MODERN, HOURS_PER_YEAR } from './eras.js';
import { social, raceOf } from './races.js';
import { hallOf } from './halls.js';
import { hash2, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const PACE = { courier: 150, caravan: 66 }, WINGS = { courier: 720, caravan: 400 }; // metres in an hour of the day: by road, and through the air, where a people can fly
export const STOP = 0.4, MOST = 4; // hours at a door, couriers in one town
const HOUR = 1 / HOURS_PER_YEAR, r5 = (v) => Math.round(v * 1e5) / 1e5, fin = Number.isFinite;
export const quick = (era) => (era >= MODERN ? 2.6 : era >= STEAM ? 1.6 : 1);
export const priceOf = (d, by) => (by === 'courier' ? Math.max(4, Math.round(5 + d * 0.018)) : Math.max(2, Math.round(2 + d * 0.006)));
export const eraOf = (l, t) => (l.realm(t.k) || { era: 0 }).era;
// ---- ways. A path with the metres to each of its bends: { p, cum, len, air }
export const measured = (p) => { const cum = [0]; for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return { p, cum, len: Math.max(1, cum[cum.length - 1]) }; };
const known = new WeakMap(); // the ways of a world, found once and forgotten when its roads change
export function routeOf(l, a, b) {
  const v = `${l.roads.length}|${(l.rails || []).length}`; let K = known.get(l); if (!K || K.v !== v || K.m.size > 400) known.set(l, (K = { v, m: new Map() })); const boats = ERAS[eraOf(l, a)].boats, key = `${a.id}|${b.id}|${boats}`; let w = K.m.get(key); if (w !== undefined) return w;
  const air = !!raceOf(a.cul).fly, p = air ? [a.x, a.z, b.x, b.z] : l.way(a, b, boats); w = p && p.length >= 4 ? { ...measured(p), ...(air ? { air } : {}) } : null; K.m.set(key, w); return w;
}
export const hoursOf = (l, a, w, by = 'courier') => (w ? Math.max(0.5, w.len / (w.air ? WINGS[by] : PACE[by] * quick(eraOf(l, a)))) : Infinity);
// ---- how many there are, and where to find them
export const couriersIn = (l, t) => (!t || !social(t.cul) || raceOf(t.cul).fly || t.pop < 5 || t.under ? 0 : t.pop < 45 ? 1 : t.pop < 110 ? 2 : t.pop < 220 ? 3 : MOST);
// The house with their room: the town hall, or the great hall of a town that has one.
export const houseOf = (t) => hallOf(t, 'townhall') || (t && t.b ? t.b.find((b) => b.t === 'hall' && b.p >= 1) : null) || null;
// In words, for whoever asks the way.
export const roomOf = (t) => { const b = houseOf(t); return !b ? 'by the sign with the letter' : b.t === 'hall' ? 'in the great hall' : 'in the town hall'; };
export const mounted = (l, t) => eraOf(l, t) >= 1; // in the Stone Age they run
// ---- who is on the road
export const awayOf = (l, t) => l.riders.filter((r) => r.t === t.id && l.year < r.y2);
export function freeOf(l, t) { const n = couriersIn(l, t), A = new Set(awayOf(l, t).map((r) => r.i)), o = []; for (let i = 0; i < n; i++) if (!A.has(i)) o.push(i); return o; }
// Hours until the next one is back, or null when there are none.
export function backIn(l, t) { const A = awayOf(l, t).filter((r) => r.i < couriersIn(l, t)); return A.length ? Math.max(0, Math.min(...A.map((r) => r.y2)) - l.year) * HOURS_PER_YEAR : null; }
export const riderOf = (l, id) => (id === undefined ? null : l.riders.find((r) => r.id === id) || null);
// Somebody rides. o: { i: which of them, mine }. Returns the ride, or null when nobody is there or no way leads there.
export function ride(l, t, b, o = {}) {
  const F = freeOf(l, t), i = o.i !== undefined && F.includes(o.i) ? o.i : F[0], w = b && b !== t && i !== undefined ? routeOf(l, t, b) : null; if (!w) return null; const h = hoursOf(l, t, w), y = l.year, r = { id: 2e7 + (seedFrom(`${t.id}.${i}.${b.id}.${r5(y)}`) >>> 0) % 9e6, t: t.id, i, to: b.id, y0: r5(y), y1: r5(y + h * HOUR), y2: r5(y + (h * 2 + STOP) * HOUR), ...(o.mine ? { mine: 1 } : {}) };
  l.riders = l.riders.filter((q) => q.id !== r.id); l.riders.push(r); return r;
}
// Robbed, or the town is no more: back home from where it is.
export function turnBack(l, r) { const y = l.year; if (!r || r.f !== undefined || y >= r.y1) return; r.f = clamp((y - r.y0) / (r.y1 - r.y0), 0.001, 1); r.y1 = r5(y); r.y2 = r5(y + (y - r.y0)); r.halt = 1; }
// Struck down on the road. The town has lost somebody, and nobody knows it before the evening.
export function fell(l, id) { const r = riderOf(l, id), t = r && l.town(r.t); if (!r || r.lost) return; r.lost = l.year || 1e-9; if (t) { t.pop = Math.max(5, t.pop - 1); t.fear = Math.min(1, (t.fear || 0) + 0.05); } }
// Where one is on the way: how much of it lies behind (0 at home, 1 there), which way it goes, and whether it stands at a door.
export function standOf(r, y) { const top = r.f === undefined ? 1 : r.f, stay = r.halt ? 0 : STOP * HOUR; if (y < r.y1) return { k: clamp((y - r.y0) / Math.max(1e-9, r.y1 - r.y0), 0, 1) * top, back: false, halt: false }; if (y < r.y1 + stay) return { k: top, back: false, halt: true }; return { k: top * clamp(1 - (y - r.y1 - stay) / Math.max(1e-9, r.y2 - r.y1 - stay), 0, 1), back: true, halt: false }; }
// The place itself: { x, z, back, halt }, or null when nobody knows the way any more.
export function placeOf(l, r) {
  const a = l.town(r.t), b = l.town(r.to), w = a && b && routeOf(l, a, b); if (!w) return null; const s = standOf(r, l.year), d = s.k * w.len, C = w.cum, p = w.p; let i = 0; while (i < C.length - 2 && C[i + 1] < d) i++; const k = clamp((d - C[i]) / (C[i + 1] - C[i] || 1), 0, 1); return { x: p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, z: p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k, back: s.back, halt: s.halt };
}
// ---- letters of the townspeople. Every town looks once an hour whether somebody has written, each at a minute of its own.
const WRITES = 0.075; // how often in an hour of the day, for each courier
export function letters(l, dh) {
  const y = l.year, H = y * HOURS_PER_YEAR; if (l.riders.length && Math.floor(H) !== Math.floor(H - dh)) { l.riders = l.riders.filter((r) => y < r.y2 + (r.mine ? 1 : 0) /* what they carried is asked for later */ && l.town(r.t)); for (const r of l.riders) if (!l.town(r.to)) turnBack(l, r); }
  if (!(dh > 0) || dh > 1) return; /* seen from high above nobody asks who is on the road */ const hour = l.clock ? l.clock() : H % 24; if (hour < 6.5 || hour > 17) return; /* clock: the hour of the lamp, set by life/living.js */
  for (const t of l.towns) { const off = hash2(t.seed, 7, 41), now = Math.floor(H + off); if (Math.floor(H - dh + off) === now) continue; const n = couriersIn(l, t); for (let i = 0; i < n; i++) { if (hash2(t.seed ^ now, i, 43) > WRITES || awayOf(l, t).some((r) => r.i === i)) continue; const b = goal(l, t, now + i); if (b) ride(l, t, b, { i }); } }
}
// Whom they write to: towns of friends, near ones more often.
function goal(l, t, n) { const L = l.near(t.x, t.z, l.minDist * 4.5).filter((q) => q !== t && social(q.cul) && !raceOf(q.cul).fly && q.pop >= 5 && !l.atWar(q.k, t.k)).slice(0, 7); if (!L.length) return null; const w = L.map((q, i) => 1 / (1.2 + i) * (q.k === t.k ? 1.4 : 1)); let r = hash2(t.seed ^ 0x3b1, n, 47) * w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) { r -= w[i]; if (r <= 0) return L[i]; } return L[0]; }
// ---- out of a saved world
export function mendRiders(l) { l.riders = (Array.isArray(l.riders) ? l.riders : []).filter((r) => r && [r.id, r.t, r.i, r.to, r.y0, r.y1, r.y2].every(fin) && r.y0 <= r.y1 && r.y1 <= r.y2 && r.y2 - r.y0 < 5).slice(-160).map((r) => ({ id: r.id, t: r.t, i: clamp(Math.floor(r.i), 0, MOST - 1), to: r.to, y0: r.y0, y1: r.y1, y2: r.y2, ...(r.mine ? { mine: 1 } : {}), ...(fin(r.f) ? { f: clamp(r.f, 0, 1) } : {}), ...(r.halt ? { halt: 1 } : {}), ...(r.lost ? { lost: fin(r.lost) ? r.lost : r.y0 } : {}) })); }
