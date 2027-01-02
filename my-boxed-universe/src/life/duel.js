// A fight at sea with the player in it: guns, where a ball strikes, what it breaks, and what goes on in the head of the captain
// over there. Rules only. Ships of the world sail by their own rules (fleets.js) until the player comes near them in anger:
// then they are "live" (life.live, a set of ids, never saved) and answer the helm like a ship of the player's (captain.js).
//   besides what a ship has: crew: hands left, rig: 0..1 what is left of sails or funnels, guns: { 1: s, -1: s, t: s } seconds
//   until the side can fire again, struck: 1 when the flag is down, load: [[cargo, crates]], purse: coins in the cabin
import { SHIPS, gunsOf, halfAt, deckAt, floorAt, RAIL } from './ships.js';
import { shipsOf, mightOf, homeward, scrap } from './fleets.js';
import { loadOf } from './cargo.js';
import { aground, gunsIn, hullOf, handled } from './captain.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const REACH = 92, BALL = 46, FALL = 9.8, RELOAD = 6.5, ARC = 0.62, LOST = 270; // how far cannons carry, metres a second, the pull on a ball, seconds to load, how far off the beam a gun can be turned, metres after which two have lost each other
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), TAU = Math.PI * 2;
export const sizeOf = (s) => SHIPS[s.c].crew[1];
// ---- from the rules of the world into the hands of this module, and back
export function rouse(l, s) {
  if (!l.live) l.live = new Set(); if (l.live.has(s.id) || s.mine) return s; l.live.add(s.id); const S = SHIPS[s.c], h = (i) => hash2(s.id, s.nth || 0, i); if (s.st === 'fight') { delete s.foe; } s.sea0 = { st: s.st === 'fight' ? s.was || 'sea' : s.st, to: s.to, path: s.path, gone: s.gone, aim: s.aim || '' }; s.st = 'watch';
  if (!(s.crew >= 0)) s.crew = Math.max(2, Math.round(S.crew[1] * (s.r === 'trade' ? 0.35 + 0.2 * h(31) : 0.75 + 0.25 * h(31)))); if (!(s.rig >= 0)) s.rig = 1; if (!s.load) s.load = s.r === 'war' ? [] : loadOf(l, s).map((q) => q.slice()); if (s.purse === undefined) s.purse = Math.round(SHIPS[s.c].price * (s.r === 'trade' ? 0.09 : s.r === 'pirate' ? 0.12 : 0.05) * (0.6 + 0.8 * h(32))) + (s.loot || 0);
  if (!(s.go >= 0)) s.go = S.v * 0.6; s.sails = 0.7; s.turns = 0; s.lean = 0; s.guns = { 1: 2, '-1': 2, t: 2 }; return s;
}
// Done with it: it goes home, or on its way, with what it still has.
export function calm(l, s) { if (!l.live || !l.live.delete(s.id)) return; const o = s.sea0 || {}; for (const k of ['sea0', 'go', 'sails', 'turns', 'lean', 'guns', 'struck', 'plan', 'mood', 'aimed']) delete s[k]; s.calm = l.year + 0.1; if (!shipsOf(l).includes(s)) return; if (s.loan) { scrap(l, s); return; } if (o.st === 'port') { s.st = 'port'; return; } s.st = 'sea'; if (!homeward(l, s)) scrap(l, s); }
// ---- guns
// Somewhere seen from a ship: [metres to its side, metres ahead, how far, how far off the beam (radians), which side]
export function seen(s, x, z) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), X = x - s.x, Z = z - s.z, u = c * X + n * Z, w = -n * X + c * Z; return [u, w, Math.hypot(u, w), Math.atan2(w, Math.abs(u)), u >= 0 ? 1 : -1]; }
export const hasGuns = (s) => !!(SHIPS[s.c].guns.length || (SHIPS[s.c].turrets || []).length);
export const turreted = (s) => !!(SHIPS[s.c].turrets || []).length;
// How many of the guns have hands to serve them.
export const served = (s, n) => Math.max(1, Math.round(n * clamp(((s.crew || 0) + 1) / (SHIPS[s.c].crew[1] * 0.55), 0.25, 1)));
// Which guns can fire in a direction (the angle it looks from above, as dx, dz): { side: 1 | -1 | 't' } or null
export function bears(s, dx, dz) { if (turreted(s)) return 't'; if (!SHIPS[s.c].guns.length) return null; const [, , , off, e] = seen(s, s.x + dx, s.z + dz); return Math.abs(off) < ARC ? e : null; }
export const ready = (s, side) => !!side && !((s.guns || {})[side] > 0);
export function load(s, dt) { const G = s.guns; if (!G) return; const k = dt * (0.45 + 0.55 * handled(s)); for (const e of [1, -1, 't']) if (G[e] > 0) G[e] = Math.max(0, G[e] - k); }
// Fires everything that bears: gives back the balls, [{ x, y, z, vx, vy, vz, dmg, wait }], in metres of the world.
// at: [x, y, z] what is aimed at, keen: 0..1 how well, y: the height of the water, rnd: a die.
export function volley(s, side, at, keen, y, rnd, one = null) {
  const S = SHIPS[s.c], G = s.guns || (s.guns = { 1: 0, '-1': 0, t: 0 }), c = Math.cos(s.yaw), n = Math.sin(s.yaw), all = gunsIn(s), out = []; let L;
  if (side === 't') L = S.turrets.map(([z, k]) => [0, z, (floorAt(S, 0, z) || S.decks[0][2]) + 0.9 * k, k * k]); else L = gunsOf(S).filter((g) => g[2] === side).map(([x, z]) => [x + side * 1.1, z, deckAt(S, z) + 0.62, 1]); const sum = L.reduce((a, q) => a + q[3], 0) || 1; if (one !== null) L = [L[one]]; else if (side !== 't') L = L.slice(0, served(s, L.length));
  for (const [u, w, h, share] of L) { const X = s.x + c * u - n * w, Z = s.z + n * u + c * w, Y = y + h, dx = at[0] - X, dz = at[2] - Z, d = Math.max(4, Math.hypot(dx, dz)), v = side === 't' ? BALL * 1.9 : BALL, t = d / v, wild = (1 - keen) * 0.15 + 0.014, a = (rnd() + rnd() - 1) * wild, r = (rnd() + rnd() - 1) * wild * 0.75, C = Math.cos(a), N = Math.sin(a), ux = dx / d, uz = dz / d; out.push({ x: X, y: Y, z: Z, vx: (ux * C - uz * N) * v, vz: (ux * N + uz * C) * v, vy: FALL * t / 2 + (at[1] - Y) / t + r * v, dmg: all * share / sum * (side === 't' ? 0.5 : 0.8), wait: side === 't' ? 0.35 * out.length : 0.07 * out.length + 0.05 * rnd(), big: side === 't' ? Math.sqrt(share) : 1 }); }
  if (one === null) { G[side] = RELOAD * (side === 't' ? 1.1 : 1) * (0.9 + 0.2 * rnd()); } return out;
}
// What a ball meets at a place in the metres of a ship (u across, w along, y above the water): 'hull', 'rig' or null.
export function struckAt(S, u, w, y) { if (Math.abs(w) > S.L + 0.2) return null; const h = halfAt(S, clamp(w, -S.L, S.L)), top = deckAt(S, w) + RAIL; if (y > -0.7 && y < top && Math.abs(u) < h + 0.25) return 'hull'; for (const [x0, z0, x1, z1, Y] of [...(S.isles || []), ...(S.boxes || []).map((b) => [b[0], b[1], b[2], b[3], b[5]])]) if (u > x0 - 0.2 && u < x1 + 0.2 && w > z0 - 0.2 && w < z1 + 0.2 && y < Y + 0.9) return 'hull'; const M = S.masts.find(([z, H]) => Math.abs(w - z) < (S.sail ? 2 : 0.5) && y < deckAt(S, z) + H * 0.92); return M && y > top + 0.6 && Math.abs(u) < (S.sail ? S.W * 1.1 : 0.5) ? 'rig' : null; }
// What it does there. Gives back { hull, rig, man }: what was lost.
export function harm(s, part, dmg, rnd) { const o = { hull: 0, rig: 0, man: 0 }, k = dmg / hullOf(s); if (part === 'rig') { o.rig = Math.min(s.rig === undefined ? 1 : s.rig, 0.55 * k + 0.04); s.rig = clamp((s.rig === undefined ? 1 : s.rig) - o.rig, 0.15, 1); o.hull = 0.2 * k; } else o.hull = k; s.hp = Math.max(0, s.hp - o.hull); if (s.crew > 0 && rnd() < (part === 'rig' ? 0.08 : 0.2)) { s.crew--; o.man = 1; } return o; }
// Does a captain give up? by: who is at them
export function yields(l, s, by, rnd) { if (s.struck || s.hp <= 0) return false; const more = mightOf(by) / Math.max(1, mightOf(s)), k = s.r === 'trade' ? (s.hp < 0.5 ? 0.4 : s.hp < 0.8 ? 0.12 : 0) + (more > 2.5 ? 0.16 : 0) : s.r === 'pirate' ? (s.hp < 0.2 ? 0.12 : 0) : s.hp < 0.28 && more > 0.8 ? 0.16 : 0; if (!(rnd() < k)) return false; s.struck = 1; return true; }
// ---- the captain over there
// Which way is free: the heading nearest to the one wanted that has water under it for a while. Radians.
export function course(l, s, want, far = 64) { const S = SHIPS[s.c], w = l.w, lim = w.wrap ? 1e9 : w.inner - 8; let best = want, m = -1e9; for (let i = 0; i < 17; i++) { const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, x = -Math.sin(a), z = Math.cos(a); let clear = far; for (const d of [S.L * 0.9, S.L * 1.5, S.L * 2.4, far * 0.75, far]) { const X = s.x + x * d, Z = s.z + z * d, g = w.sample(X, Z, 1); if (Math.abs(X) > lim || Math.abs(Z) > lim || g.water - g.h < S.D + 0.5) { clear = d; break; } } const k = -Math.abs(wrap(a - want)) - Math.abs(wrap(a - s.yaw)) * 0.12 - (1 - clear / far) * 2.6; if (k > m) { m = k; best = a; } } return best; }
// What it does now: { rud, back } for steer, with s.sails set, and side when it fires. foe: the ship it has to do with.
export function think(l, s, foe, dt) {
  const S = SHIPS[s.c], w = l.w, X = s.x + w.way(s.x, foe.x), Z = s.z + w.way(s.z, foe.z), [, , d] = seen(s, X, Z), P = s.plan || (s.plan = { t: 0, a: s.yaw, e: hash2(s.id, 5, 5) > 0.5 ? 1 : -1 }); if (s.struck) { s.sails = 0; return { rud: 0, d }; }
  const meek = s.r === 'trade' || !hasGuns(s) || (s.hp < 0.3 && mightOf(s) < mightOf(foe)) || s.crew < S.crew[0]; s.mood = meek ? 'flee' : 'fight'; if ((P.t -= dt) <= 0) {
    P.t = 0.45; const to = Math.atan2(-(X - s.x), Z - s.z); let want; if (meek) { want = to + Math.PI; s.sails = 1; } else { const T = turreted(s), near = T ? 42 : 22, far = T ? 74 : 46; if (d > far) { want = to; s.sails = 1; } else { /* to show a side, the nearer one, and edge in or out */ const A = wrap(to + Math.PI / 2 - s.yaw), B = wrap(to - Math.PI / 2 - s.yaw), e = Math.abs(A) + (P.e < 0 ? 0.5 : 0) < Math.abs(B) + (P.e > 0 ? 0.5 : 0) ? 1 : -1; P.e = e; want = to + e * (Math.PI / 2 - 0.5 * clamp((d - (near + far) / 2) / (far - near), -1, 1)); s.sails = d < near ? 0.9 : 0.62; } } P.a = course(l, s, want);
  }
  const k = wrap(P.a - s.yaw), side = hasGuns(s) && d < REACH * (turreted(s) ? 1.35 : 0.8) ? bears(s, X - s.x, Z - s.z) : null; return { rud: clamp(k * 1.9, -1, 1), d, side: side && ready(s, side) ? side : null, at: [X, 1.1, Z] };
}
// Where to aim so that a ball and a ship arrive together.
export function lead(s, q, v = BALL) { const d = Math.hypot(q.x - s.x, q.z - s.z), t = d / v, go = q.go || 0; return [q.x - Math.sin(q.yaw) * go * t, 1.1, q.z + Math.cos(q.yaw) * go * t]; }
export { TAU, aground };
