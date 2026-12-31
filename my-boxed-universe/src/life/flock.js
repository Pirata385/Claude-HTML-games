// How the Harpins spend their day: never alone. Whoever goes out for food, for wood or to build goes with four or five others, who
// leave together, come down at the same place and are back at the same hour. They come home through the air, to a door on posts
// (lofts.js), and sit on the edge of their boards in the evening. Those among them who have no wings take the ladder.
import { hash2 } from '../core/rng.js';
import { YARD } from './marks.js';
import { loftBy, loftsOf, lofty, boardsAt } from './lofts.js';
import { soar } from './starfolk.js';
import { SPECIES } from '../creatures/species.js';
const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), face = (dx, dz) => Math.atan2(-dx, dz), BAND = 5, OUT = new Set(['gatherer', 'woodcutter', 'fisher', 'trader', 'farmer', 'smith', 'worker', 'clerk']);
// Somebody of such a town goes to a place: is it a door up there?
export function fledge(c, a, act) {
  a.lift = 0; a.rope = null; if (!a.town || !lofty(a.town.cul)) return; const q = loftBy(c.life, a.town, a.tx, a.tz, act === 'inside' ? 1.6 : 0.7); if (!q) return; if (a.star && a.star.soar) a.lift = Math.max(0, q.y - c.env.ground(a.tx, a.tz).h); else if (act === 'inside') { a.rope = q; [a.tx, a.tz] = q.foot; }
}
// They come out of a door up there in the morning.
export function wake(c, a) { const q = a.town && lofty(a.town.cul) && a.star && a.star.soar && a.home ? loftBy(c.life, a.town, a.home[0], a.home[1], 1.6) : null; if (q) { a.lift = Math.max(0, q.y - c.env.ground(a.x, a.z).h); if (Math.hypot(a.x - a.home[0], a.z - a.home[1]) < 1) a.aloft = a.lift; } }
// Hand over hand up the ladder. Returns true while it lasts.
export function rungs(c, a, dt) { const q = a.rope, g = c.env.ground(a.x, a.z).h; a.rise = (a.rise || 0) + dt * 1.25; a.act = 'climb'; a.a = a.rise; a.sp = 0; a.yaw += wrap(face(q.x - a.x, q.z - a.z) - a.yaw) * Math.min(1, dt * 6); a.y = Math.min(q.y - 0.7, g + a.rise); a.hx = 1e9; if (g + a.rise < q.y - 0.7) return true; a.rope = null; a.rise = 0; a.hy = g; return false; }
// What a band hunts: beasts of the land that a few spears are enough for.
const fair = (s) => s.realm === 'land' && !s.dragon && s.fang < 3 && s.big > 0.5 && s.big < 2.4;
// Does one of the two stand on a platform while the other is below? Then a companion comes after by the ladder, out of sight.
export const onBoards = (l, me, a) => { const f = (q) => { const y = boardsAt(l, q.x, q.z, q.y + 0.6); return y !== null && Math.abs(y - q.y) < 0.8; }; return f(me) || f(a); };
// A Harpin who walks with somebody flies with them too: at their side, a little behind. Returns false when both are on the ground.
export function wingman(c, a, me, d, dt) {
  if (!a.star || !a.star.glides || a.type !== 'p' || me.cave) { return false; } const up = me.y - c._tread(me.x, me.z, me.y).h, g = c.env.ground(a.x, a.z).h; if (up < 2.4 && !(a.aloft > 0.6)) { a.lift = 0; a.keen = 1; return false; }
  if (d > 170) { a.x = me.x + 3; a.z = me.z + 3; a.hx = 1e9; a.fade = 0; a.aloft = Math.max(0, me.y - c.env.ground(a.x, a.z).h); return true; } const s = a.i & 1 ? 1 : -1, vx = me.x - (a.mx === undefined ? me.x : a.mx), vz = me.z - (a.mz === undefined ? me.z : a.mz), v = Math.hypot(vx, vz) || 1; a.mx = me.x; a.mz = me.z; const fx = v > 0.02 ? vx / v : -Math.sin(a.yaw), fz = v > 0.02 ? vz / v : Math.cos(a.yaw), x = me.x - fx * 1.6 + fz * 2.8 * s, z = me.z - fz * 1.6 - fx * 2.8 * s, e = Math.hypot(x - a.x, z - a.z);
  a.lift = Math.max(0, me.y - g); a.keen = Math.max(1, Math.min(4.5, e / 6)); a.stuck = 0; if (e > 1.2) { a.there = false; if (soar(c, a, x, z, 4, dt)) return true; } a.there = true; a.act = a.aloft > 0.5 ? 'hover' : ''; a.turnTo = face(me.x - a.x, me.z - a.z); c._stand(a, dt); return true;
}
// A band shares one errand for a while: { x, z, act, until, prey }.
function errand(c, t, band) {
  const m = c.bands || (c.bands = new Map()), key = `${t.id}.${band}`, had = m.get(key); if (had && had.until > c.t) return had; const r = c.rnd, out = !(had && had.out); let q = null; if (m.size > 200) m.clear();
  if (out) { const site = t.b.find((b) => b.p >= 0 && b.p < 1 && b.own !== 0 && b.t !== 'dock'); const game = !site && r() < 0.3 ? c.list.find((b) => b.type === 'b' && b.herd && !b.dead && !b.gone && !b.pen && !b.role && !b.hide && fair(SPECIES[b.spec]) && Math.hypot(b.x - t.x, b.z - t.z) < 150 && Math.hypot(b.x - t.x, b.z - t.z) > 24) : null; if (game) q = { x: game.x, z: game.z, r: 1.5, act: 'stab', prey: game }; else if (site && r() < 0.6) q = { x: site.x, z: site.z, r: (YARD[site.t] || 4) + 0.6, act: 'hammer' }; else { const p = c._drySpot(t, 34, 120); if (p) q = { x: p[0], z: p[1], r: 2.2, act: 'gather' }; } } if (!q) { const s = c._near(t, 'store') || c._near(t, 'market') || { x: t.x, z: t.z }; q = { x: s.x, z: s.z, r: 4.6, act: 'gather' }; }
  q.out = out; q.until = c.t + (out ? 26 : 12) + r() * 10; m.set(key, q); return q;
}
export const bandOf = (t, i) => Math.floor(i / BAND) + (t.seed % 7) * 100;
// What next? Returns true when a plan was made; the rest of the day is that of any villager.
export function flockPlan(c, a) {
  const t = a.town, r = c.rnd, h = c.hour, late = (hash2(t.seed, a.i, 7) - 0.5) * 1.4, night = h + late > 21.2 || h + late < 5.3; a.perch = 0; a.load = false; if (night || !a.star || !a.star.soar) return false;
  if (a.job === 'guard') { const q = r() * TAU, d = 20 + r() * 26; a.perch = 7 + r() * 8; c._go(a, t.x + Math.cos(q) * d, t.z + Math.sin(q) * d, 'hover', 6 + r() * 9, face(Math.cos(q), Math.sin(q))); return true; }
  const L = loftsOf(c.life, t).list; if (L.length && r() < (h > 17.8 ? 0.45 : 0.1)) { /* on the edge of the boards, own ones or those of a friend */ const q = r() < 0.5 ? loftBy(c.life, t, a.home[0], a.home[1], 1.6) || L[Math.floor(r() * L.length)] : L[Math.floor(r() * L.length)], u = (r() - 0.7) * q.u * 1.1, v = q.v1 - 0.42, x = q.x + u * q.c - v * q.s, z = q.z + u * q.s + v * q.c; c._go(a, x, z, r() < 0.75 ? 'sit' : 'talk', 10 + r() * 16, face(-q.s, q.c)); a.tx = x; a.tz = z; a.route = null; a.lift = Math.max(0, q.y - c.env.ground(x, z).h); return true; }
  if (a.kid || !OUT.has(a.job)) return false; const G = a.hunts; a.hunts = null; if (G && !G.gone) { /* they were at it: the first blow that counts ends it, and the others help to carry */ if (!G.dead && Math.hypot(G.x - a.x, G.z - a.z) < 9) { c._die(G); if (G.herd) G.herd.n = Math.max(0.4, G.herd.n - 1); } if (G.dead && Math.hypot(G.x - a.x, G.z - a.z) < 40) { const q = r() * TAU; c._go(a, G.x + Math.cos(q) * 1.3, G.z + Math.sin(q) * 1.3, 'gather', 4 + r() * 5, face(-Math.cos(q), -Math.sin(q))); a.hurry = true; return true; } }
  if (h > 18 || r() > 0.72) return false; const e = errand(c, t, bandOf(t, a.i)), k = hash2(a.i, t.seed, 5) * TAU; if (e.prey) { if (e.prey.dead || e.prey.gone) { e.until = 0; return false; } e.x = e.prey.x; e.z = e.prey.z; a.hunts = e.prey; } a.carry = false; a.fighting = false; c._go(a, e.x + Math.cos(k) * e.r, e.z + Math.sin(k) * e.r, e.act, Math.max(2, Math.min(14, e.until - c.t)) * (0.6 + r() * 0.4), face(-Math.cos(k), -Math.sin(k))); a.hurry = true; return true;
}
