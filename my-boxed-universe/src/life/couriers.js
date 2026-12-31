// Couriers: people of a town who carry letters and parcels, one at a time and at once. Humans ride, and in the Modern Age they
// drive; Azhurans fly, as the dragon that is in them; the Archaen fly as they are, or walk when it is not far. They have
// a room in the town hall and beside it a box for every horse (life/mews.js), and later a house of their own with the cars at
// the door (halls.js: depot); a town without a hall has one who waits near the middle. Whoever is on the road is not in the
// room. Rules only: how they look on the way is in life/posting.js, the rooms in inside/plan.js, what the player sends with
// them in mortal/parcels.js and inside/post.js.
//   life.riders: [{ id, t: town, i: which of its couriers, to: town, y0: leaves, y1: is there, y2: is home again,
//     air: on wings, mine: carries something of the player's, f: how far of the way it got when it turned back, lost: when it was struck down }]
// Nothing here throws the dice of the world: where a letter goes follows from the hour and the town.
import { ERAS, STEAM, MODERN, HOURS_PER_YEAR } from './eras.js';
import { social, raceOf, rails } from './races.js';
import { SPECIES } from '../creatures/species.js';
import { hallOf } from './halls.js';
import { firmBy } from './firms.js';
import { dweller } from './people.js';
import { hash2, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { humanAge } from './ages.js';
import { DAYS, HOUR } from './calendar.js';
export const PACE = { courier: 150, caravan: 66 }, WINGS = { courier: 720, caravan: 400 }; // metres in an hour of the day: by road, and through the air, where a people can fly
export const NEAR = 280; // the Archaen go on foot when it is not farther than this
export const STOP = 0.4, MOST = 4; // hours at a door, couriers in one town
const r5 = (v) => Math.round(v * 1e5) / 1e5, fin = Number.isFinite;
export const quick = (era) => (era >= MODERN ? 2.6 : era >= STEAM ? 1.6 : 1);
export const priceOf = (d, by) => (by === 'courier' ? Math.max(4, Math.round(5 + d * 0.018)) : Math.max(2, Math.round(2 + d * 0.006)));
export const eraOf = (l, t) => (l.realm(t.k) || { era: 0 }).era;
// ---- ways. A path with the metres to each of its bends: { p, cum, len, air }
export const measured = (p) => { const cum = [0]; for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return { p, cum, len: Math.max(1, cum[cum.length - 1]) }; };
const known = new WeakMap(); // the ways of a world, found once and forgotten when its roads change
export function routeOf(l, a, b, air = false) {
  const v = `${l.roads.length}|${(l.rails || []).length}`; let K = known.get(l); if (!K || K.v !== v || K.m.size > 400) known.set(l, (K = { v, m: new Map() })); const boats = ERAS[eraOf(l, a)].boats, key = `${a.id}|${b.id}|${air ? 'air' : boats}`; let w = K.m.get(key); if (w !== undefined) return w;
  const p = air ? [a.x, a.z, b.x, b.z] : l.way(a, b, boats); w = p && p.length >= 4 ? { ...measured(p), ...(air ? { air } : {}) } : null; K.m.set(key, w); return w;
}
export const hoursOf = (l, a, w, by = 'courier') => (w ? Math.max(0.5, w.len / (w.air ? WINGS[by] : raceOf(a.cul).apart ? PACE.courier * 1.4 /* on long legs */ : PACE[by] * quick(eraOf(l, a)))) : Infinity);
// The way a courier takes who can fly or not: through the air, or on foot for those who fly and have not far to go.
export function wayOf(l, a, b, air) { if (air && raceOf(a.cul).fly && Math.hypot(a.x - b.x, a.z - b.z) < NEAR) { const w = routeOf(l, a, b); if (w && w.len < NEAR * 1.5 && (w.dry === undefined ? (w.dry = dry(l, w)) : w.dry)) return w; } return routeOf(l, a, b, air); }
const dry = (l, w) => { if (!l.land || !l.land.wet) return true; for (let i = 0; i < w.p.length - 2; i += 2) { const n = Math.ceil((w.cum[i / 2 + 1] - w.cum[i / 2]) / 6); for (let j = 0; j <= n; j++) { const x = w.p[i] + (w.p[i + 2] - w.p[i]) * j / Math.max(1, n), z = w.p[i + 1] + (w.p[i + 3] - w.p[i + 1]) * j / Math.max(1, n); if (l.land.wet[l.land.cellOf(x, z)] === 2) return false; } } return true; };
// ---- how many there are, and where to find them
export const couriersIn = (l, t) => (!t || t.pop < 5 || t.under || t.camp || !(social(t.cul) || raceOf(t.cul).fly) ? 0 : raceOf(t.cul).apart ? (t.pop < 40 ? 1 : 2) : t.pop < 45 ? 1 : t.pop < 110 ? 2 : t.pop < 220 ? 3 : MOST);
// Who they are: the number of each of them among the people of a town. The same for years, whoever else grows old. Where the
// people have wings those who can use them come first.
const NOT = new Set(['child', 'elder', 'guard', 'priest', 'smith', 'clerk', 'teacher', 'doctor', 'noble', 'chosen']), MANY = 26, posts = new WeakMap();
export const soars = (b) => !!b && (b.wings || (SPECIES[b.body].wings > 0 && b.body !== 'hydra')); // in one form or the other
function chosen(l, t) {
  const n = couriersIn(l, t), no = (i) => !!(l.absent && l.absent(`t${t.id}.${i}`)), key = `${Math.floor(l.year * DAYS)}|${Math.ceil(t.pop / 6)}|${n}|${(t.firms || []).map((f) => f.o).join()}`; let K = posts.get(t); if (K && K.key === key && !K.list.some(no)) return K; const list = [], air = [], horns = !!raceOf(t.cul).wings, few = !!raceOf(t.cul).apart /* in a village every hauler is needed, and foragers go far anyway */; if (n) {
    const most = Math.min(MANY, Math.max(5, Math.ceil(t.pop * 0.5))), all = []; for (let i = 0; i < Math.min(most, Math.ceil(t.pop)); i++) { if (no(i)) continue; const w = dweller(l, t, i); if (w.age >= 14 && w.job !== 'ruler' && w.job !== 'child' && !w.seat) all.push([i, humanAge(w.age, w.cul) < 53 && w.age > 15 && !NOT.has(w.job) && !firmBy(t, i), horns && soars(w.blood), few && w.job !== 'gatherer']); }
    for (let j = 0; j < n; j++) { let best = null, m = 1e9; for (const e of all) { const v = hash2(t.seed ^ 0x2c51, e[0] * 7 + j, 57) + (e[1] ? 0 : 2) + (horns && !e[2] ? 4 : 0) + (e[3] ? 1 : 0); if (v < m && !list.includes(e[0])) { m = v; best = e; } } if (best) { list.push(best[0]); air.push(!!best[2]); } } }
  K = { key, list, air }; posts.set(t, K); return K;
}
export const couriersOf = (l, t) => chosen(l, t).list;
// Which of them have to stay on the ground. Among humans that is everybody, among the Azhurans hardly anybody.
export const grounded = (l, t) => { const n = couriersIn(l, t), R = raceOf(t.cul), o = []; if (R.fly) return o; const A = R.wings ? chosen(l, t).air : null; for (let i = 0; i < n; i++) if (!A || !A[i]) o.push(i); return o; };
// How one of them travels: 'air', 'car', 'horse' or 'foot'.
export const mannerOf = (l, t, i = 0) => (raceOf(t.cul).fly || (raceOf(t.cul).wings && chosen(l, t).air[i]) ? 'air' : driven(l, t) ? 'car' : mounted(l, t) ? 'horse' : 'foot');
// How the next one who goes there would travel. The same, but whoever can fly may walk where it is not far.
export const goesBy = (l, t, b, i = 0) => { const how = mannerOf(l, t, i), w = b && b !== t ? wayOf(l, t, b, how === 'air') : null; return { w, how: how === 'air' && w && !w.air ? 'foot' : how }; };
export const driven = (l, t) => eraOf(l, t) >= MODERN && rails(t.cul);
// The house with their room: one of their own, the town hall, or the great hall of a town that has one.
export const houseOf = (t) => hallOf(t, 'depot') || hallOf(t, 'townhall') || (t && t.b ? t.b.find((b) => b.t === 'hall' && b.p >= 1) : null) || null;
// In words, for whoever asks the way.
export const roomOf = (t) => { const b = houseOf(t); return !b ? 'by the sign with the letter' : b.t === 'depot' ? 'in the delivery office' : b.t === 'hall' ? 'in the great hall' : 'in the town hall'; };
export const mounted = (l, t) => eraOf(l, t) >= 1 && !raceOf(t.cul).fly; // in the Stone Age they run
// ---- who is on the road
export const awayOf = (l, t) => l.riders.filter((r) => r.t === t.id && l.year < r.y2);
export function freeOf(l, t) { const n = couriersIn(l, t), A = new Set(awayOf(l, t).map((r) => r.i)), o = []; for (let i = 0; i < n; i++) if (!A.has(i)) o.push(i); return o; }
// Hours until the next one is back, or null when there are none.
export function backIn(l, t) { const A = awayOf(l, t).filter((r) => r.i < couriersIn(l, t)); return A.length ? Math.max(0, Math.min(...A.map((r) => r.y2)) - l.year) * HOURS_PER_YEAR : null; }
export const riderOf = (l, id) => (id === undefined ? null : l.riders.find((r) => r.id === id) || null);
// Somebody rides. o: { i: which of them, mine }. Returns the ride, or null when nobody is there or no way leads there.
export function ride(l, t, b, o = {}) {
  const F = freeOf(l, t), i = o.i !== undefined && F.includes(o.i) ? o.i : F[0], w = b && b !== t && i !== undefined ? wayOf(l, t, b, mannerOf(l, t, i) === 'air') : null; if (!w) return null; const h = hoursOf(l, t, w), y = l.year, r = { id: 2e7 + (seedFrom(`${t.id}.${i}.${b.id}.${r5(y)}`) >>> 0) % 9e6, t: t.id, i, to: b.id, y0: r5(y), y1: r5(y + h * HOUR), y2: r5(y + (h * 2 + STOP) * HOUR), ...(w.air ? { air: 1 } : {}), ...(o.mine ? { mine: 1 } : {}) };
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
  const a = l.town(r.t), b = l.town(r.to), w = a && b && routeOf(l, a, b, !!r.air); if (!w) return null; const s = standOf(r, l.year), d = s.k * w.len, C = w.cum, p = w.p; let i = 0; while (i < C.length - 2 && C[i + 1] < d) i++; const k = clamp((d - C[i]) / (C[i + 1] - C[i] || 1), 0, 1); return { x: p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, z: p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k, back: s.back, halt: s.halt };
}
// ---- letters of the townspeople. Every town looks once an hour whether somebody has written, each at a minute of its own.
const WRITES = 0.075; // how often in an hour of the day, for each courier
export function letters(l, dh) {
  const y = l.year, H = y * HOURS_PER_YEAR; if (l.riders.length && Math.floor(H) !== Math.floor(H - dh)) { l.riders = l.riders.filter((r) => y < r.y2 + (r.mine ? 1 : 0) /* what they carried is asked for later */ && l.town(r.t)); for (const r of l.riders) if (!l.town(r.to)) turnBack(l, r); }
  if (!(dh > 0) || dh > 1) return; /* seen from high above nobody asks who is on the road */ const hour = l.clock ? l.clock() : H % 24; if (hour < 6.5 || hour > 17) return; /* clock: the hour of the lamp, set by life/living.js */
  for (const t of l.towns) { const off = hash2(t.seed, 7, 41), now = Math.floor(H + off); if (Math.floor(H - dh + off) === now) continue; const n = couriersIn(l, t); for (let i = 0; i < n; i++) { if (hash2(t.seed ^ now, i, 43) > WRITES || awayOf(l, t).some((r) => r.i === i)) continue; const b = goal(l, t, now + i); if (b) ride(l, t, b, { i }); } }
}
// Whom they write to: towns of friends, near ones more often. Those who keep to themselves write to their own.
function goal(l, t, n) { const L = l.near(t.x, t.z, l.minDist * 4.5).filter((q) => q !== t && (raceOf(t.cul).apart ? !!raceOf(q.cul).apart : social(q.cul)) && q.pop >= 5 && !q.camp && !l.atWar(q.k, t.k)).slice(0, 7); if (!L.length) return null; const w = L.map((q, i) => 1 / (1.2 + i) * (q.k === t.k ? 1.4 : 1)); let r = hash2(t.seed ^ 0x3b1, n, 47) * w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) { r -= w[i]; if (r <= 0) return L[i]; } return L[0]; }
// ---- out of a saved world
export function mendRiders(l) { l.riders = (Array.isArray(l.riders) ? l.riders : []).filter((r) => r && [r.id, r.t, r.i, r.to, r.y0, r.y1, r.y2].every(fin) && r.y0 <= r.y1 && r.y1 <= r.y2 && r.y2 - r.y0 < 5).slice(-160).map((r) => ({ id: r.id, t: r.t, i: clamp(Math.floor(r.i), 0, MOST - 1), to: r.to, y0: r.y0, y1: r.y1, y2: r.y2, ...(r.air ? { air: 1 } : {}), ...(r.mine ? { mine: 1 } : {}), ...(fin(r.f) ? { f: clamp(r.f, 0, 1) } : {}), ...(r.halt ? { halt: 1 } : {}), ...(r.lost ? { lost: fin(r.lost) ? r.lost : r.y0 } : {}) })); }
