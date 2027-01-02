// Captains without a king. Where a sea has merchants there are those who live off them: they lie in a cove that no road leads
// to, go out to the ways between the harbours, take what they can, and come back to sell it. Rules only: their ships are
// like all the others (fleets.js), with r: 'pirate', k: 0, cove: where they belong, loot: coins on board, st: 'lair' at home.
import { SHIPS, builtIn } from './ships.js';
import { shipsOf, lengthOf, SAILS } from './fleets.js';
import { seaOf, ports, gateOf, offing } from './seaways.js';
import { personName } from './names.js';
import { hash2, Rng } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const NEST = ['Widow’s Pocket', 'Rat Hole', 'Nobody’s Bay', 'The Gullet', 'Dead Man’s Porch', 'Smuggler’s Rest', 'The Quiet Hole', 'Gallows View', 'Bottle Creek', 'Last Light', 'The Crooked Bay', 'Lost Anchor'];
const SHIP = ['Black Jane', 'Mother’s Ruin', 'Merry Hangman', 'Crow’s Share', 'Rotten Luck', 'Seven Sins', 'Sorry Mistress', 'Long Goodbye', 'Grey Widow', 'Empty Promise', 'Last Laugh', 'Thirsty Dog', 'Broken Oath', 'Bad Penny', 'Salt Devil', 'Good Riddance'];
const NICK = ['One-Eye', 'the Patient', 'Half-Ear', 'the Bookkeeper', 'Redhand', 'the Polite', 'No-Teeth', 'the Younger', 'Saltbeard', 'the Sober', 'Three Fingers', 'the Widowmaker', 'Ropeburn', 'the Saint'];
const TAU = Math.PI * 2, kept = new WeakMap();
// The coves of a world: [{ id, name, x, z: the camp on the shore, y, yaw: looking out to sea, sx, sz, syaw: where a ship lies }]
export function covesOf(l) {
  const P = ports(l).filter((q) => (l.realm(q.t.k) || { era: 0 }).era >= SAILS), key = `${l.land.v || 0}/${l.towns.length}/${P.length}`, was = kept.get(l.land); if (was && was.key === key) return was.list; const list = []; kept.set(l.land, { key, list }); if (P.length < 2) return list;
  const S = seaOf(l), w = l.w, seas = new Map(); for (const q of P) { const g = gateOf(l, q.b); if (g >= 0) seas.set(S.of[g], (seas.get(S.of[g]) || 0) + 1); } const seed = (w.m && w.m.seed) || 1, far = (x, z) => { let m = 1e9; for (const t of l.towns) m = Math.min(m, Math.hypot(t.x - x, t.z - z)); for (const q of ports(l)) m = Math.min(m, Math.hypot(q.b.x - x, q.b.z - z)); return m; }, C = [];
  for (let k = 0; k < S.of.length; k++) { if (S.near[k] > 2 || !(seas.get(S.of[k]) >= 2) || S.deep[k] < 2.3 || hash2(k, seed, 61) > 0.3) continue; const [x, z] = S.at(k), m = far(x, z); if (m < 130) continue; { const g = w.sample(x, z, 1); if (g.water - g.h < 2.6) continue; } C.push([Math.min(m, 340) + 90 * hash2(k, seed, 62), x, z, k]); } C.sort((a, b) => b[0] - a[0]);
  for (const [, x, z, k] of C.slice(0, 400)) { if (list.length >= 2) break; if (list.some((c) => Math.hypot(c.x - x, c.z - z) < 260)) continue; let at = null; for (let i = 0; i < 12 && !at; i++) { const a = i / 12 * TAU, dx = Math.cos(a), dz = Math.sin(a); for (let d = 12; d < 44; d += 4) { const X = x + dx * d, Z = z + dz * d, g = w.sample(X, Z, 1); if (g.h < 0.9 || g.water > g.h) continue; if (g.h > 4.5 || w.open(X, Z)) break; const ok = [[5, 0], [-5, 0], [0, 5], [0, -5], [6, 6], [-6, 6]].every(([p, q]) => { const e = w.sample(X + p, Z + q, 1); return e.h > 0.4 && e.water <= e.h && Math.abs(e.h - g.h) < 1.7; }); if (ok && far(X, Z) > 125) { at = [X + dx * 2, Z + dz * 2, a]; } break; } } if (!at) continue; const g = w.sample(at[0], at[1], 1); list.push({ id: k, name: NEST[(Math.floor(hash2(k, seed, 63) * NEST.length) + (list.length && NEST[Math.floor(hash2(k, seed, 63) * NEST.length)] === list[0].name ? 1 : 0)) % NEST.length], x: at[0], z: at[1], y: g.h, yaw: Math.atan2(-(x - at[0]), z - at[1]), sx: x, sz: z, syaw: hash2(k, 4, 4) * TAU }); }
  return list;
}
export const coveOf = (l, s) => { const L = covesOf(l); return L.find((c) => c.id === s.cove) || L[s.id % Math.max(1, L.length)] || null; };
export const coveNear = (l, x, z, r = 70) => covesOf(l).find((c) => Math.min(Math.hypot(l.w.way(x, c.x), l.w.way(z, c.z)), Math.hypot(l.w.way(x, c.sx), l.w.way(z, c.sz))) < r) || null;
export const piratesOf = (l) => shipsOf(l).filter((s) => s.r === 'pirate');
// Where it lies in its cove: a few lengths from the others.
export function berthIn(l, s) { const c = coveOf(l, s); if (!c) return false; const n = piratesOf(l).filter((q) => q.id < s.id && q.st === 'lair' && coveOf(l, q) === c).length, w = l.w; let x = c.sx, z = c.sz; if (n) for (let i = 0; i < 10; i++) { const a = c.syaw + i * 0.9 + n, X = c.sx + Math.cos(a) * 26 * n, Z = c.sz + Math.sin(a) * 26 * n, g = w.sample(X, Z, 1); if (g.water - g.h > 2) { x = X; z = Z; break; } } s.x = x; s.z = z; s.yaw = c.syaw; return true; }
// One more of them. Nobody signs a paper for it.
export function rise(l, era = 4) { const L = covesOf(l); if (!L.length) return null; const n = l.id(), h = (i) => hash2(n, 77, i), c = era > 5 ? 'patrol' : era > 4 ? 'steamer' : h(1) < 0.5 ? 'sloop' : h(1) < 0.92 ? 'brig' : 'galleon', t = l.towns[Math.floor(h(2) * l.towns.length)], cul = t ? t.cul : 0, used = new Set(piratesOf(l).map((s) => s.name)), names = SHIP.filter((q) => !used.has(q)), s = { id: n, c: SHIPS[c] ? c : builtIn(4)[0], r: 'pirate', k: 0, cul, name: names[Math.floor(h(3) * names.length)] || 'Nameless', cap: `${personName(cul, new Rng(n * 131 + 5)).split(' ')[0]} ${NICK[Math.floor(h(4) * NICK.length)]}`, hp: 1, x: 0, z: 0, yaw: 0, from: 0, to: 0, slot: -1, st: 'lair', t: 0, path: null, gone: 0, nth: 0, y0: l.year, cove: L[Math.floor(h(5) * L.length)].id, loot: 0 }; l.ships.push(s); berthIn(l, s); return s; }
// Once a month: as many of them as the merchants can feed.
export function brood(l) { const P = piratesOf(l), L = covesOf(l), n = shipsOf(l).filter((s) => s.r === 'trade').length, want = L.length && n > 2 ? Math.min(3, 1 + Math.floor(n / 7)) : 0; for (const s of P.slice(want + 1)) if (s.st === 'lair') l.ships.splice(l.ships.indexOf(s), 1); if (P.length >= want || hash2(l.months, 41, 7) > 0.22) return null; return rise(l, Math.max(...l.realms.map((k) => k.era), 4)); }
// Out to where the merchants pass, and back: the way, or null.
export function prowl(l, s) { const c = coveOf(l, s); if (!c) return null; const S = seaOf(l), g = S.gate(c.sx, c.sz, 60), h = (i) => hash2(s.id, s.nth || 0, i + 200), P = ports(l).filter((q) => S.of[gateOf(l, q.b)] === S.of[g]); if (g < 0 || P.length < 2) return null; const a = P[Math.floor(h(1) * P.length)], b = P.filter((q) => q !== a)[Math.floor(h(2) * (P.length - 1))], e = offing(l, a.b, 130 + 70 * h(3), s.id * 7 + (s.nth || 0)), f = offing(l, b.b, 130 + 70 * h(4), s.id * 11 + (s.nth || 0)); if (!e || !f) return null; const A = S.cellOf(...e), B = S.cellOf(...f), p = S.way(g, A), q = S.way(A, B), r = S.way(B, g); if (!p || !q || !r) return null; const o = [s.x, s.z]; for (const L of [p, q, r]) for (let i = 2; i < L.length; i += 2) o.push(L[i], L[i + 1]); o.push(c.sx, c.sz); return lengthOf(o) > 60 ? o : null; }
// Home from wherever it is.
export function slink(l, s) { const c = coveOf(l, s); if (!c) return null; const S = seaOf(l), a = S.gate(s.x, s.z, 60), b = S.gate(c.sx, c.sz, 60), w = a < 0 || b < 0 ? null : S.way(a, b); return w ? [s.x, s.z, ...w.slice(2), c.sx, c.sz] : null; }
export const restOf = (s) => 9 + 14 * hash2(s.id, s.nth || 0, 210); // hours in the cove between two voyages
// What a captain's head is worth to those who were robbed.
export const bountyOf = (s) => Math.round((SHIPS[s.c].price * 0.22 + 140 + Math.min(600, (s.robbed || 0) * 60)) / 10) * 10;
export { clamp };
