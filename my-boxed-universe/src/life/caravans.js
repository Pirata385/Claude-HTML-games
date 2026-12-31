// Caravans: traders who go from town to town all year round. They walk the roads, stay in a town for one whole day and buy
// and sell there, and then go on to the next. Whoever has something for a town that lies on a road can give it to them. Now
// and then a wheel breaks, and they are late. Rules only: people and cart are drawn by life/crowd.js and mortal/stead.js,
// what they have on the cart is in mortal/vans.js.
//   a unit of the world (life.js): { id, kind: 'caravan', k, cul, n, from, to, x, z, path, state: 'march' | 'rest' | 'broken',
//     t: hours it has rested or mended, gone: metres on this way, y0: since when it goes round, nth: how many ways so far,
//     prev: the town before the last, next: where it means to go, way: how it gets there, camp: [x, z, yaw] where it stands in the town,
//     snag: [metres, hours] where a wheel breaks and for how long, route: [town] that somebody waits in, load: [{ id, to }] }
//   life.brought: [[id of a parcel, year]] what has been handed over, until its workshop hears of it (inside/post.js)
// They have dice of their own, so that the rest of the world does not notice how often they are thrown.
import { ERAS, STEAM, MODERN } from './eras.js';
import { social } from './races.js';
import { pathLength } from './path.js';
import { byRoad } from './decks.js';
import { spot } from './halls.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { stays } from './nomads.js';
import { HOUR } from './calendar.js';
export const REST = 24, SPEED = 68, SNAG = 1 / 8, HANDS = 4, WAIT = 40, CAMP = 3.7, LOOK = 5; // hours in a town, metres in an hour, how often a wheel breaks, people, hours after which a town with a workshop sees to it that one comes, room for the camp, seconds that it can be seen there at the least
const fin = Number.isFinite, sorted = (t) => t && social(t.cul) && t.pop >= 5 && !t.under;
export const speedOf = (l, u) => { const k = l.realm(u.k); return SPEED * (k && k.era >= MODERN ? 2.6 : k && k.era >= STEAM ? 1.6 : 1); };
export const vans = (l) => l.units.filter((u) => u.kind === 'caravan');
// How many a world has: one for every two towns, six at the most.
export const wantOf = (l) => { const n = l.towns.filter(sorted).length; return n < 2 ? 0 : clamp(Math.round(n / 2), 1, 6); };
// The camp lies off the road, a little nearer or further. That does not count, so that it is the same how a town has built around it:
// road: metres of the way without it.
const paceOf = (l, u) => speedOf(l, u) * (u.road > 0 ? clamp(lenOf(u) / u.road, 0.6, 1.7) : 1);
const lenOf = (u) => u.len || (u.len = pathLength(u.path) || 1), age = (u) => 10 + hash2(u.id, 3, 19) * 12;
const may = (l, u, t) => sorted(t) && stays(l, t) && !(l.realm(u.k) && l.atWar(u.k, t.k));
// The way from one town to another: by road where there is one.
export const wayOf = (l, u, a, b) => byRoad(l, a, b) || l.way(a, b, ERAS[(l.realm(u.k) || { era: 0 }).era].boats);
// ---- where to go next: one or two towns down the road, sooner to those that have not seen traders for long, not straight
// back, and now and then over the hills or the sea, where no road leads. Keeps the way it has found for the day it leaves.
// The towns that a way leads through, the first one first. A caravan does not walk past a market: it stops in every one of them.
const PASS = 30;
export function through(l, u, a, b, p) {
  const o = []; if (!p) return o; for (const q of l.towns) { if (q === a || q === b || !may(l, u, q) || Math.hypot(q.x - a.x, q.z - a.z) < PASS || Math.hypot(q.x - b.x, q.z - b.z) < PASS) continue; let at = 0, best = PASS, w = -1; for (let i = 0; i < p.length - 2; i += 2) { const x = p[i + 2] - p[i], z = p[i + 3] - p[i + 1], n = x * x + z * z, k = n ? clamp(((q.x - p[i]) * x + (q.z - p[i + 1]) * z) / n, 0, 1) : 0, d = Math.hypot(q.x - p[i] - x * k, q.z - p[i + 1] - z * k), s = Math.sqrt(n); if (d < best) { best = d; w = at + s * k; } at += s; } if (w >= 0) o.push([w, q]); }
  return o.sort((c, d) => c[0] - d[0]).map((c) => c[1]);
}
// The next stop on the way to b, and the way there: [town, path], or null.
function leg(l, u, a, b, p = wayOf(l, u, a, b)) { if (!p) return null; for (const q of through(l, u, a, b, p)) { const w = wayOf(l, u, a, q); if (w && !through(l, u, a, q, w).length) return [q, w]; } return [b, p]; }
function pick(l, u, t) {
  const all = new Set([t.id]), beyond = () => { for (const id of [...all]) for (const r of l.roads) { if (r.a === id) all.add(r.b); else if (r.b === id) all.add(r.a); } }; beyond(); beyond(); const V = vans(l).filter((v) => v !== u), due = (q) => (l.year - (fin(q.calls) ? q.calls : l.year - 1.5)) / HOUR, apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) / l.minDist;
  const C = [...all].map((id) => l.town(id)).filter((q) => q && q !== t && may(l, u, q)), far = l.near(t.x, t.z, l.minDist * 7).filter((q) => !all.has(q.id) && may(l, u, q)); const called = l.awaits ? l.awaits().filter((q) => q !== t && may(l, u, q) && due(q) > WAIT && !V.some((v) => v.to === q.id || v.next === q.id)) : [], S = []; C.push(...(C.length ? far.filter((q) => due(q) > 90).slice(0, 2) : far.slice(0, 4))); for (const q of called) if (!C.includes(q)) C.push(q);
  for (const q of C) { let v = hash2(u.id + (u.nth || 0) * 131, q.id, 5) * 0.8 + Math.min(2.4, due(q) / 40) - (q.id === u.prev ? 0.7 : 0) - (V.some((e) => (e.state === 'rest' ? e.next === q.id || e.from === q.id : e.to === q.id)) ? 1.8 : 0) - apart(q, t) * 0.12; for (const w of called) v += w === q ? 2.4 + Math.min(4, (due(q) - WAIT) / 25) + apart(q, t) * 0.12 : clamp(apart(w, t) - apart(w, q), -1, 1) * 1.2; S.push([v, q]); }
  S.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id); for (const [, q] of S.slice(0, 4)) { const g = leg(l, u, t, q); if (g) { u.way = g[1]; return g[0].id; } } u.way = null; return 0;
}
// Where along its way it is.
function place(l, u) { const p = u.path; let d = u.gone, i = 0; for (; i < p.length / 2 - 2; i++) { const s = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); if (d <= s) break; d -= s; } const s = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]) || 1, k = clamp(d / s, 0, 1); u.leg = i; u.d = k * s; u.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k; u.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k; u.sea = l.land.wet[l.land.cellOf(u.x, u.z)] === 2 && !(l.decks && l.decks.at(u.x, u.z) !== null); }
// Where it stands while it rests: a free place near the middle, or beside the road when the town is too crowded.
export function pitch(l, u) {
  const t = l.town(u.from); if (u.camp || !t || !t.b) return u.camp || null; const o = vans(l).filter((v) => v !== u && v.state === 'rest' && v.camp), s = spot(l, t, CAMP, 10, 4, 1.6).map((q) => [t.x + q[0], t.z + q[1], q[2]]).find((q) => o.every((v) => Math.hypot(v.camp[0] - q[0], v.camp[1] - q[1]) > CAMP * 2)); if (s) { u.camp = s.map((v) => Math.round(v * 100) / 100); u.x = u.camp[0]; u.z = u.camp[1]; } else u.camp = [Math.round(u.x * 100) / 100, Math.round(u.z * 100) / 100, 0]; return u.camp;
}
// ---- arriving. now: the year it is at that moment
function arrive(l, u, now) {
  const t = l.town(u.to); /* a town that has fallen meanwhile gives them a place for the night all the same */ if (!t || Math.hypot(t.x - u.x, t.z - u.z) > 60) { u.route = (u.route || []).filter((id) => id !== u.to); const q = l.near(u.x, u.z, 1e9).find((e) => e.id !== u.to && may(l, u, e)); if (!q) { l._drop(u); return; } const p = l.way({ id: 0, x: u.x, z: u.z }, q, ERAS[(l.realm(u.k) || { era: 0 }).era].boats); if (!p) { l._drop(u); return; } start(l, u, q.id, p); return; }
  const f = l.town(u.from), hours = lenOf(u) / paceOf(l, u) + REST; for (const e of u.load || []) if (e.to === t.id) { l.brought.push([e.id, now]); if (l.brought.length > 60) l.brought.shift(); } if (u.load) u.load = u.load.filter((e) => e.to !== t.id); if (u.route) u.route = u.route.filter((id) => id !== t.id);
  if (f && f !== t && sorted(t)) trade(l, u, f, t, hours); if (!l.realm(u.k)) u.k = t.k; u.prev = f ? f.id : 0; u.from = t.id; u.state = 'rest'; u.t = 0; u.camp = null; u.snag = null; t.calls = now; u.next = pick(l, u, t); u.sea = false; pitch(l, u);
}
// What a visit does for both towns. There are many caravans, so each does little: all of them together bring in a year what
// the few of former times did.
function trade(l, u, f, t, hours) {
  const n = l.towns.length, w = (l.realms.some((k) => k.era >= STEAM) ? 0.6 : 0.24) * Math.min(1, n / 8) * hours * HOUR / Math.max(1, vans(l).length), k = l.realm(f.k), q = l.realm(t.k); t.wealth += 2 * w; f.wealth += 3 * w;
  if (k && q && q !== k) { const e = l._tie(k.id, q.id); e.v = Math.min(100, e.v + 4 * w); const lag = q.tech > k.tech ? k : q; lag.tech += 1.5 * w; } if ((f.sick || t.sick) && !(f.sick && t.sick) && hash2(u.id, u.nth || 0, 37) < 0.5 * w) { const o = f.sick ? t : f; l.plague(o, `Traders carry the sickness to ${o.name}.`); }
}
function start(l, u, to, p, road = 0) { u.to = to; u.path = p; u.len = 0; u.road = road; u.gone = 0; u.leg = 0; u.d = 0; u.state = 'march'; u.t = 0; u.camp = null; u.next = 0; u.way = null; delete u.lame; u.nth = (u.nth || 0) + 1; const L = lenOf(u), h = (s) => hash2(u.id, u.nth, s); u.snag = (road || L) > 60 && h(91) < SNAG ? [L * (0.2 + 0.6 * h(92)), Math.round((3 + 5 * h(93)) * 10) / 10] : null; place(l, u); }
// Off to the next town. Those that somebody waits in come first.
function leave(l, u) {
  const t = l.town(u.from); if (!t) { u.to = 0; arrive(l, u, l.year); return; } if (!(u.load || []).length && l.year - (fin(u.y0) ? u.y0 : l.year) > age(u) && vans(l).length > 1) { l._drop(u); return; } // home, after all these years
  for (const f of [...(u.route || []).map((id) => () => id), () => u.next, () => (u.next = pick(l, u, t))]) { const id = f(); const q = id && id !== t.id && l.town(id); if (!q || !may(l, u, q)) continue; const g = leg(l, u, t, q, id === u.next && u.way ? u.way : undefined); if (!g) continue; start(l, u, g[0].id, u.camp ? join(g[1], u.camp) : g[1], pathLength(g[1])); return; } u.t = 0; if (!(u.load || []).length) l._drop(u);
}
// From the camp to the nearest bend of the road, and on from there.
function join(p, c) { let k = 0, m = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const d = Math.hypot(p[i] - c[0], p[i + 1] - c[1]) - i * 0.01; if (d < m && d < 90) { m = d; k = i; } } return [c[0], c[1], ...p.slice(k)]; }
// ---- what goes on in dh hours. real: seconds the player waits meanwhile, 0 when nobody is watching
export function rove(l, u, dh, real = 0) {
  if (!fin(u.gone)) mend(l, u); let left = dh; for (let i = 0; i < 60 && left > 1e-9 && l.units.includes(u); i++) {
    if (u.state === 'rest') { if (!u.camp) pitch(l, u); u.rt = i ? 0 : (u.rt || 0) + real; if (left < REST - u.t) { u.t += left; return; } /* however fast the days go by, one sees it standing there */ if (real && u.rt < LOOK && !(u.load || []).length) { u.t = REST - 1e-6; return; } left -= REST - u.t; u.rt = 0; leave(l, u); continue; }
    if (u.state === 'broken') { const h = u.snag ? u.snag[1] : 0; if (left < h - u.t) { u.t += left; return; } left -= Math.max(0, h - u.t); u.snag = null; u.t = 0; delete u.lame; u.state = 'march'; continue; }
    // Seen from high above the years fly, and a caravan without a parcel does not have to be on the minute.
    const v = paceOf(l, u), L = lenOf(u), stop = u.snag ? Math.min(L, u.snag[0]) : L, go = Math.min(v * left, real && !(u.load || []).length ? Math.max(L / 5, 1.6) * real : 1e9); if (u.gone + go < stop) { u.gone += go; place(l, u); return; }
    left -= Math.max(0, stop - u.gone) / v; u.gone = stop; place(l, u); if (u.snag && stop < L) { u.state = 'broken'; u.t = 0; } else arrive(l, u, l.year - left * HOUR);
  }
}
// Once a month: a new one sets out where one is missing.
export function outfit(l) {
  const V = vans(l); if (V.length >= wantOf(l)) return null; const T = l.towns.filter((t) => sorted(t) && !t.camp && !V.some((v) => v.from === t.id && v.state === 'rest')), t = T.sort((a, b) => hash2(l.months, a.id, 61) - hash2(l.months, b.id, 61))[0]; if (!t) return null;
  const u = { id: l.id(), kind: 'caravan', k: t.k, cul: t.cul, n: HANDS, from: t.id, to: t.id, goal: null, x: t.x, z: t.z, path: [t.x, t.z, t.x, t.z], leg: 0, d: 0, state: 'rest', t: 0, rt: 0, gone: 0, y0: l.year, nth: 0, prev: 0, camp: null, snag: null, route: [], load: [] }; u.next = pick(l, u, t); if (!u.next) return null; if (!V.length) u.t = 16; l.units.push(u); pitch(l, u); return u;
}
// Without its mule a cart does not go anywhere until somebody has found another one.
export function halted(u) { u.lame = 1; if (u.state !== 'march') return; u.state = 'broken'; u.t = 0; u.snag = [u.gone || 0, 5]; }
// ---- parcels
// How long until it is in that town, and how much of it is waiting: null when it does not go there. The towns that others
// wait in come first, and it stays a day in each of them.
export function hoursTo(l, u, to) {
  const v = speedOf(l, u); let h = 0, a = null, L = []; if (u.state === 'rest') { a = l.town(u.from); h = REST - u.t; L = [...(u.route || [])]; } else { h = (lenOf(u) - (u.gone || 0)) / paceOf(l, u) + (u.state === 'broken' && u.snag ? u.snag[1] - u.t : 0); if (u.to === to) return h; a = l.town(u.to); h += REST; L = (u.route || []).filter((id) => id !== u.to); } if (!L.includes(to)) L.push(to);
  for (const id of L) { const b = l.town(id), p = a && b && a !== b && may(l, u, b) && wayOf(l, u, a, b); if (!p) { if (id === to) return null; continue; } h += pathLength(p) / v + through(l, u, a, b, p).length * REST; if (id === to) return h; h += REST; a = b; } return null;
}
// Gives it a parcel. Returns the hours it will take, or null when it does not take it.
export function entrust(l, u, id, to) { if (u.state !== 'rest' || u.from === to || (u.load || []).length > 11) return null; const h = hoursTo(l, u, to); if (h === null) return null; u.load = [...(u.load || []), { id, to }]; if (!(u.route = u.route || []).includes(to)) u.route.push(to); return h; }
// Where a parcel is: { u } on the cart, { y } handed over in that year, or null when it is lost.
export function find(l, id) { const e = l.brought.find((q) => q[0] === id); if (e) return { y: e[1] }; const u = l.units.find((q) => q.load && q.load.some((p) => p.id === id)); return u ? { u } : null; }
export function forget(l, id) { l.brought = l.brought.filter((q) => q[0] !== id); for (const u of l.units) if (u.load) u.load = u.load.filter((p) => p.id !== id); }
// The town where the traders will be next, and when: for those who ask, and for the map.
export const bound = (l, u) => (u.state === 'rest' ? l.town((u.route || []).find((id) => l.town(id)) || u.next) : l.town(u.to));
// ---- out of a saved world: the caravans of former times go round from now on, too
export function mend(l, u) {
  const n = (v, d) => (fin(v) ? v : d); u.leg = clamp(Math.floor(n(u.leg, 0)), 0, Math.max(0, u.path.length / 2 - 2)); if (!fin(u.gone)) { let s = n(u.d, 0); for (let i = 0; i < u.leg; i++) s += Math.hypot(u.path[i * 2 + 2] - u.path[i * 2], u.path[i * 2 + 3] - u.path[i * 2 + 1]); u.gone = s; } if (!['march', 'rest', 'broken'].includes(u.state)) u.state = 'march'; u.t = Math.max(0, n(u.t, 0)); u.y0 = n(u.y0, l.year); u.nth = n(u.nth, 0); u.road = Math.max(0, n(u.road, 0)); u.prev = n(u.prev, 0); u.next = n(u.next, 0); u.n = clamp(n(u.n, HANDS), 1, 12);
  if (!(Array.isArray(u.way) && u.way.length >= 4 && u.way.every(fin))) u.way = null; if (!(Array.isArray(u.camp) && u.camp.length === 3 && u.camp.every(fin))) u.camp = null; if (!(Array.isArray(u.snag) && u.snag.length === 2 && u.snag.every(fin))) u.snag = null; u.route = (Array.isArray(u.route) ? u.route : []).filter(fin).slice(0, 12); u.load = (Array.isArray(u.load) ? u.load : []).filter((e) => e && typeof e.id === 'string' && fin(e.to)).slice(0, 12).map((e) => ({ id: e.id.slice(0, 40), to: e.to }));
}
export function mendVans(l) { l.brought = (Array.isArray(l.brought) ? l.brought : []).filter((e) => Array.isArray(e) && typeof e[0] === 'string' && fin(e[1])).slice(-60); for (const u of vans(l)) mend(l, u); }
