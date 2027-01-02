// A ship of one's own: what it costs, what it can become, who sails it and how it answers the helm. Only rules, nothing that is
// drawn; the deck one walks on is in mortal/aboard.js, the other ships in fleets.js.
//   a ship of the player's is one of life.ships with r: 'own' and mine: true, and besides: crew: hands that are hired,
//   load: [[cargo, crates]], up: { copper, ribs, hold, guns }, paint, flag: [r, g, b], sails: 0..1 how much is set (or how much
//   steam is given), go: metres a second, turns: radians a second, paid: the year up to which the crew has its wages,
//   net: 1 while a net is out
import { SHIPS, builtIn, shipName, halfAt, broadside } from './ships.js';
import { shipsOf, moor, place, touch } from './fleets.js';
import { port, berths } from './seaways.js';
import { CARGO, crates } from './cargo.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { DAY } from './calendar.js';
const fin = Number.isFinite, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const HIRE = 12, WAGE = 5; // coins for somebody new, and a day for each
export const UPS = {
  copper: { n: 'Copper on the bottom', share: 0.3, t: 'An eighth faster, and nothing grows on it.' },
  ribs: { n: 'Double ribs', share: 0.4, t: 'The hull stands two fifths more.' },
  hold: { n: 'A deeper hold', share: 0.3, t: 'A third more crates.' },
  guns: { n: 'Heavier guns', share: 0.45, t: 'Every shot does a third more harm.' },
};
export const PAINT = [['Oak', [120, 62, 44]], ['Green', [58, 84, 62]], ['Blue', [44, 62, 110]], ['Red', [140, 40, 38]], ['Black', [40, 38, 42]], ['White', [214, 210, 198]], ['Yellow', [176, 134, 58]], ['Teal', [40, 112, 112]], ['Grey', [126, 134, 142]], ['Plum', [96, 52, 92]]];
export const ownShips = (l) => shipsOf(l).filter((s) => s.r === 'own');
export const upOf = (s, k) => !!(s.up && s.up[k]);
export const hullOf = (s) => SHIPS[s.c].hull * (upOf(s, 'ribs') ? 1.4 : 1);
export const holdOf = (s) => Math.round(SHIPS[s.c].hold * (upOf(s, 'hold') ? 1.33 : 1));
export const roomIn = (s) => Math.max(0, holdOf(s) - crates(s.load || []));
export const gunsIn = (s) => broadside(SHIPS[s.c]) * (upOf(s, 'guns') ? 1.35 : 1);
export const crewMost = (s) => SHIPS[s.c].crew[1] - 1; // the captain is one of them
// What one gets for it, and what the yard takes for its work.
export const worthOfShip = (s) => Math.round(SHIPS[s.c].price * (0.5 + 0.3 * Object.keys(s.up || {}).reduce((a, k) => a + (UPS[k] ? UPS[k].share : 0), 0)) * (0.35 + 0.65 * s.hp));
export const mendCost = (s) => (s.hp > 0.995 ? 0 : Math.max(5, Math.round(SHIPS[s.c].price * 0.22 * (1 - s.hp))));
export const upCost = (s, k) => Math.round(SHIPS[s.c].price * UPS[k].share);
// Ships one may order in a town that has a yard: those of its age and the one before.
export const onOffer = (l, t) => { const k = l.realm(t.k), b = t.b && t.b.find((q) => q.t === 'shipyard' && q.p >= 1); return k && b ? builtIn(k.era).sort((a, b2) => SHIPS[a].price - SHIPS[b2].price) : []; };
export const hasYard = (t) => !!(t.b && t.b.some((q) => q.t === 'shipyard' && q.p >= 1));
// A new ship at the quay of a town, or null when there is no place for it.
export function launchOwn(l, t, c, name) {
  const b = port(l, t), S = SHIPS[c]; if (!b || !S) return null; const n = l.id(), s = { id: n, c, r: 'own', own: 1, mine: true, k: t.k, cul: t.cul, name: clean(name) || shipName(hash2(n, t.seed, 1), hash2(n, t.seed, 2), t.name), cap: '', hp: 1, x: b.x, z: b.z, yaw: b.r, from: t.id, to: 0, slot: -1, st: 'port', t: 0, path: null, gone: 0, nth: 0, y0: l.year, prev: 0, crew: 0, load: [], up: {}, sails: 0, go: 0, turns: 0, paid: l.year }; l.ships.push(s); if (!moor(l, s)) { l.ships.pop(); return null; } return s;
}
export const clean = (v) => String(v || '').replace(/[^\p{L}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 22);
// ---- the crew
// How well a ship is handled with these hands: 0.35 .. 1. One who stands at the helm counts as well.
export const handled = (s) => { const [least, all] = SHIPS[s.c].crew, need = least + (all - least) * 0.25; return clamp(0.3 + 0.7 * ((s.crew || 0) + 1) / need, 0.35, 1); };
export const wages = (s) => (s.crew || 0) * WAGE;
// Wages are due every day. pay(coins) says whether there are that many, and takes them. What comes back is how many left.
export function payday(l, s, pay) { if (!(s.crew > 0)) { s.paid = l.year; return 0; } if (!(s.paid <= l.year)) s.paid = l.year; let gone = 0; const days = Math.floor((l.year - s.paid) / DAY); if (days < 1) return 0; if (days > 8) { /* nobody came for more than a week: they went home */ gone = s.crew; s.crew = 0; s.paid = l.year; return gone; } for (let i = 0; i < days && s.crew > 0; i++) { s.paid += DAY; if (!pay(wages(s))) { const n = Math.max(1, Math.ceil(s.crew / 2)); s.crew -= n; gone += n; } } return gone; }
// ---- the hold
export function stow(s, id, n) { const L = s.load || (s.load = []), q = L.find((e) => e[0] === id), k = Math.min(n, roomIn(s)); if (k <= 0) return 0; if (q) q[1] += k; else L.push([id, k]); return k; }
export function unload(s, id, n) { const L = s.load || [], q = L.find((e) => e[0] === id); if (!q) return 0; const k = Math.min(n, q[1]); q[1] -= k; s.load = L.filter((e) => e[1] > 0); /* the honest crates go first */ if (s.hot && s.hot[id]) { const left = Math.min(s.hot[id], aboardOf(s, id)); if (left) s.hot[id] = left; else delete s.hot[id]; } return k; }
// How many of the crates on board once belonged to somebody who would like them back.
export const hotIn = (s, id) => Math.min(aboardOf(s, id), (s.hot && s.hot[id]) || 0);
export const aboardOf = (s, id) => { const q = (s.load || []).find((e) => e[0] === id); return q ? q[1] : 0; };
// ---- sailing
// How the wind stands to somebody who looks that way: 0.55 straight against it, 1.2 with it behind.
export function windFor(S, yaw, wind) { if (!S.sail || !wind) return 1; const v = Math.hypot(wind[0], wind[1]); if (v < 0.05) return 0.75; const d = (-Math.sin(yaw) * wind[0] + Math.cos(yaw) * wind[1]) / v; return 0.55 + 0.65 * clamp((d + 1) * 0.62, 0, 1); }
export const paceOwn = (s, wind = null, skill = 0) => { const S = SHIPS[s.c]; return S.v * 1.25 * (upOf(s, 'copper') ? 1.125 : 1) * (1 + Math.min(100, skill) * 0.0015) * windFor(S, s.yaw, wind) * handled(s) * (0.55 + 0.45 * clamp(s.hp * 1.6, 0, 1)) * (1 - 0.14 * crates(s.load || []) / Math.max(1, holdOf(s))) * (s.net ? 0.45 : 1) * (0.35 + 0.65 * (s.rig === undefined ? 1 : s.rig)); };
// Points along the hull: [x across, z along]
const edge = new Map();
const outline = (c) => { if (edge.has(c)) return edge.get(c); const S = SHIPS[c], o = [[0, S.L]]; for (const f of [0.82, 0.5, 0.1, -0.35, -0.75, -0.98]) { const w = halfAt(S, f * S.L) * 0.94; o.push([w, f * S.L], [-w, f * S.L]); } edge.set(c, o); return o; };
// How many of them have no water under them, or a pier over them.
export function aground(l, c, x, z, yaw) { const S = SHIPS[c], k = Math.cos(yaw), s = Math.sin(yaw), lim = l.w.wrap ? 1e9 : l.w.inner - 3; let n = 0; for (const [u, v] of outline(c)) { const X = x + k * u - s * v, Z = z + s * u + k * v, g = l.w.sample(X, Z, 1); if (Math.abs(X) > lim || Math.abs(Z) > lim || g.water - g.h < S.D * 0.85 || l.decks.at(X, Z) !== null) n++; } return n; }
// One step under sail or steam. c: { rud: -1..1 (right is positive), back: true to go astern }, o: { wind, skill, others: [{ x, z, yaw, S }] }
// Gives back null, or { hit: metres a second, on: 'ground' | 'ship', o } when it runs into something.
export function steer(l, s, dt, c, o = {}) {
  const S = SHIPS[s.c], set = clamp(s.sails || 0, 0, 1), top = paceOwn(s, o.wind, o.skill), want = c.back && set < 0.05 ? -0.22 * S.v : set * top, slow = want < (s.go || 0) ? (S.sail ? 0.34 : 0.42) : S.sail ? 0.24 : 0.2; s.go = (s.go || 0) + (want - (s.go || 0)) * (1 - Math.exp(-dt * slow * (S.L < 9 ? 1.5 : 1))); if (Math.abs(s.go) < 0.02 && !want) s.go = 0;
  const bite = clamp(Math.abs(s.go) / (0.3 * S.v), 0.22 /* oars and poles */, 1) * (s.go < -0.1 ? -1 : 1), T = (c.rud || 0) * S.turn * 1.15 * bite * (0.6 + 0.4 * handled(s)); s.turns = (s.turns || 0) + (T - (s.turns || 0)) * (1 - Math.exp(-dt * 1.6)); if (Math.abs(s.turns) < 1e-4) s.turns = 0; s.lean = (s.lean || 0) + (clamp(-s.turns * 0.18 * Math.abs(s.go) / S.v * 1.6 + (S.sail && set > 0.3 ? 0.03 : 0), -0.12, 0.12) - (s.lean || 0)) * Math.min(1, dt * 0.8);
  if (!s.go && !s.turns) return null; const yaw = wrap(s.yaw + s.turns * dt), x = s.x - Math.sin(yaw) * s.go * dt, z = s.z + Math.cos(yaw) * s.go * dt, was = aground(l, s.c, s.x, s.z, s.yaw), v = Math.abs(s.go); let hit = null;
  const ok = (X, Z, Y) => { const n = aground(l, s.c, X, Z, Y); return n === 0 || n < was || (was > 0 && n === was && v < 2); };
  if (ok(x, z, yaw)) { s.x = x; s.z = z; s.yaw = yaw; } else if (ok(s.x, s.z, yaw)) { s.yaw = yaw; if (v > 0.6) hit = { hit: v, on: 'ground' }; s.go *= -0.12; } else if (ok(x, z, s.yaw)) { s.x = x; s.z = z; s.turns = 0; } else { if (v > 0.6) hit = { hit: v, on: 'ground' }; s.go *= -0.12; s.turns *= -0.2; }
  for (const q of o.others || []) { const A = { x: s.x, z: s.z, yaw: s.yaw }; if (Math.hypot(q.x - s.x, q.z - s.z) > S.L + q.S.L + 2 || !touchHull(A, S, q, q.S)) continue; const dx = s.x - q.x, dz = s.z - q.z, d = Math.hypot(dx, dz) || 1, k = Math.min(0.5, dt * 5), X = s.x + dx / d * k, Z = s.z + dz / d * k; if (v > 1.6 && !hit) hit = { hit: v, on: 'ship', o: q }; if (!aground(l, s.c, X, Z, s.yaw)) { s.x = X; s.z = Z; } s.go *= 1 - Math.min(0.9, dt * 4); } return hit;
}
// Do two hulls touch? Three circles along each, as wide as the ship.
export function touchHull(a, A, b, B) { const P = (q, S) => [-0.8, -0.4, 0, 0.4, 0.8].map((k) => [q.x - Math.sin(q.yaw) * S.L * k, q.z + Math.cos(q.yaw) * S.L * k, halfAt(S, S.L * k)]), Q = P(b, B); return P(a, A).some((p) => Q.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < p[2] + q[2] + 0.2)); }
// What running into something costs: a share of the hull.
export const bump = (s, v) => (v < 2 ? 0 : clamp((v - 1.5) ** 2 * 0.0042, 0, 0.3) * (upOf(s, 'ribs') ? 0.7 : 1));
// A harbour near enough to moor in: { t, b }, or null.
export function harbourFor(l, s, reach = 62) { let best = null, d = reach; for (const t of l.towns) { const b = port(l, t); if (!b) continue; const L = berths(l, b); if (!L.length) continue; const e = Math.min(Math.hypot(b.x - Math.sin(b.r) * 20 - s.x, b.z + Math.cos(b.r) * 20 - s.z), ...L.map((q) => Math.hypot(q.x - s.x, q.z - s.z) + 12)); if (e < d) { d = e; best = { t, b }; } } return best; }
// Makes fast there. True when there was a free place.
export function makeFast(l, s, t) { const was = [s.from, s.slot, s.st, s.x, s.z, s.yaw]; s.from = t.id; s.slot = -1; s.st = 'port'; if (!moor(l, s)) { [s.from, s.slot, s.st, s.x, s.z, s.yaw] = was; return false; } s.k = s.k === undefined ? t.k : s.k; s.nth = (s.nth || 0) + 1; s.sails = s.go = s.turns = s.lean = 0; s.net = 0; s.t = 0; s.path = null; return true; }
export function castOff(s) { s.st = 'watch'; s.to = 0; s.aim = ''; s.slot = -1; s.path = null; }
// ---- the net of a ship. Gives back whole crates of fish once enough has run into it.
export function trawl(l, s, dt, x = 1) { if (!s.net) return 0; const S = SHIPS[s.c], g = l.w.sample(s.x, s.z, 4), deep = g.water - g.h, v = Math.abs(s.go || 0); if (!roomIn(s)) return 0; s.haul = (s.haul || 0) + dt / 60 * clamp(v / 1.6, 0, 1) * clamp((deep - 2) / 8, 0, 1) * (S.use === 'fish' ? 2.4 : 0.9) * x * (0.6 + 0.8 * hash2(Math.floor(s.x / 90), Math.floor(s.z / 90), Math.floor(l.year * 4) + 5)); if (s.haul < 1) return 0; s.haul -= 1; return stow(s, 'salt', 1); }
// ---- out of a saved world
export function mendOwn(l) {
  for (const s of shipsOf(l)) { if (s.r !== 'own') continue; s.mine = true; s.own = 1; s.crew = clamp(Math.round(fin(s.crew) ? s.crew : 0), 0, crewMost(s)); s.load = (Array.isArray(s.load) ? s.load : []).filter((q) => Array.isArray(q) && CARGO[q[0]] && fin(q[1]) && q[1] > 0).map(([id, n]) => [id, Math.round(n)]); const up = {}; for (const k of Object.keys(UPS)) if (s.up && s.up[k]) up[k] = 1; s.up = up; for (const k of ['paint', 'flag']) if (!(Array.isArray(s[k]) && s[k].length === 3 && s[k].every(fin))) delete s[k]; s.sails = s.go = s.turns = s.lean = 0; s.net = 0; if (!fin(s.paid) || s.paid > l.year) s.paid = l.year; s.name = clean(s.name) || 'Nameless'; if (s.st === 'fight' || s.st === 'sea') s.st = 'watch'; delete s.foe; if (s.st === 'port' && !l.town(s.from)) s.st = 'watch'; }
}
export { place, touch };
