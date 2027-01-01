// A caravan where one can see it: the mule before the cart, the camp in the town with its fire and its tent, and those who
// stand round a broken wheel. Where everything is follows from where the caravan is (caravans.js); the people are those of
// the crowd (crowd.js), cart and tent are set down by mortal/stead.js.
import { face } from './layout.js';
import { clamp } from '../core/noise.js';
import { hash2 } from '../core/rng.js';
import { trekOf } from './nomads.js';
import { badness } from './trail.js';
export const MULE = 40, DRAUGHT = 'horse'; // its number among those who walk with a caravan
export const camps = (u) => !!u && u.kind === 'caravan' && !u.post && u.state !== 'march';
// The place that lies so far behind the first of a column, along the way it came.
export function behind(u, back) { const p = u.path; let k = Math.min(u.leg * 2, p.length - 4), x = u.x, z = u.z; while (k >= 0) { const dx = x - p[k], dz = z - p[k + 1], l = Math.hypot(dx, dz); if (l >= back) return [x - dx / l * back, z - dz / l * back]; back -= l; x = p[k]; z = p[k + 1]; k -= 2; } const l = Math.hypot(p[2] - p[0], p[3] - p[1]) || 1; return [x - (p[2] - p[0]) / l * back, z - (p[3] - p[1]) / l * back]; }
// The middle of the camp and what is ahead: the street for one that rests, the road for one with a broken wheel.
function frame(u) { if (u.state === 'rest') { const c = u.camp || [u.x, u.z, 0]; return { x: c[0], z: c[1], f: [-Math.sin(c[2]), Math.cos(c[2])] }; } const [x, z] = behind(u, 3.1), l = Math.hypot(u.x - x, u.z - z) || 1; return { x, z, f: [(u.x - x) / l, (u.z - z) / l] }; }
const put = (F, x, z) => [F.x + F.f[1] * x + F.f[0] * z, F.z - F.f[0] * x + F.f[1] * z]; // x to the side, z ahead
// What stands there: [[what, x, z, the direction it looks in]]
export function gear(u) {
  const F = frame(u), [a, b] = F.f; if (u.state === 'broken') return [['CARTDOWN', F.x, F.z, [a, b]]]; if (!u.camp) return []; const side = [b, -a];
  return [['CART', ...put(F, -0.6, -1.3), side], ['TENT', ...put(F, 2.5, -1.2), [a, b]], ['CAMPFIRE', ...put(F, 1.3, 1.9), [a, b]]];
}
// Who is where: [x, z, what they do, for how long, what they look at]. i: number in the caravan, h: hour, r: dice
function place(F, u, i, h, r) {
  const fire = [1.3, 1.9]; if (u.state === 'broken') return [[1.25, 0.1, 'hammer', 9, [0.6, 0]], [-1.3, -0.9, r < 0.5 ? 'hammer' : 'talk', 7, [0, 0]], [2.6, 2.2, 'sit', 20, [0, 1]], [0.5, 3.4, r < 0.4 ? 'point' : 'talk', 8, [0, 0]]][i % 4];
  if (h > 21.8 || h < 5) return i % 4 === 1 ? [2.2, 2.7, 'sit', 30, fire] : [2.5, 0.3, 'inside', 30, fire]; const eat = h > 18 || (h > 11.7 && h < 13);
  if (i % 4 === 0) return r < 0.75 ? [-0.6, 0.5, 'talk', 14, [-0.6, 4]] : [0.4, 0.2, 'gather', 5, [-0.6, -1.3]]; if (i % 4 === 1) return eat || r < 0.5 ? [2.3, 2.6, 'sit', 22, fire] : [-2.6, -1.6, 'gather', 8, [-1, -1.3]]; if (i % 4 === 2) return eat ? [0.3, 2.6, 'sit', 22, fire] : r < 0.6 ? [-1.7, 0.4, 'talk', 12, [-1.7, 4]] : [1.2, -1.5, 'gather', 7, [2.5, -1.2]]; return eat ? [1.4, 3.2, 'sit', 20, fire] : r < 0.55 ? [-3.4, 0.6, '', 9, [-3, 4]] : [0.7, 3.1, 'talk', 9, fire];
}
// What somebody of a caravan that does not move does next.
export function rests(c, a) { const u = a.unit, F = frame(u), r = c.rnd(), [x, z, act, stay, at] = place(F, u, a.i, c.hour, r), [X, Z] = put(F, x + (r - 0.5) * 0.2, z), [lx, lz] = put(F, ...at); a.carry = a.hurry = a.fighting = false; c._go(a, X, Z, act, stay * (0.7 + c.rnd() * 0.6), face(lx - X, lz - Z)); }
// By day the cart draws people. Returns true when a went to have a look.
export function curious(c, a) {
  const t = a.town, h = c.hour; if (h < 7 || h > 19) return false; const u = c.life.units.find((v) => v.kind === 'caravan' && v.state === 'rest' && v.from === t.id && v.camp); if (!u || c.rnd() > 0.13 || c.life.units.some((v) => v.state === 'siege' && v.to === t.id)) return false;
  const F = frame(u), r = c.rnd(), [x, z] = put(F, -2.2 + r * 3, 2 + c.rnd() * 1.3), [lx, lz] = put(F, -0.6, -0.8); a.carry = a.fighting = false; a.perch = 0; a.form = null; c._go(a, x, z, a.kid ? (r < 0.5 ? 'cheer' : '') : r < 0.55 ? 'talk' : 'gather', 7 + c.rnd() * 9, face(lx - x, lz - z)); return true;
}
// ---- a clan on the road (nomads.js): one ahead, the carts in the middle, everybody else on both sides of them.
export const WAINS = [6.5, 15.5, 24.5]; // metres from the first of them to its carts
const LANES = [-2.5, 2.5, -3.9, 3.9, -5.2, 5.2];
// Where number i of the clan walks: [x, z, the way ahead]. near: 1 in the lane of their own, 0 in the tracks of the carts
export function file(c, u, i, near = 1) {
  const n = i > 0 ? i - 1 : 0, back = i === 0 ? -1.4 : 0.8 + Math.floor(n / 6) * 2.6 + hash2(u.id, i, 5) * 1.9, [x, z] = behind(u, Math.max(0, back)), [X, Z] = behind(u, Math.max(0, back) + 1.2), l = Math.hypot(x - X, z - Z) || 1, f = [(x - X) / l, (z - Z) / l]; if (i === 0) return [x + f[0] * 1.4, z + f[1] * 1.4, f];
  const D = c.life.decks, tight = D.at(x, z) !== null || D.at(x + f[0] * 3, z + f[1] * 3) !== null, s = (tight ? Math.sign(LANES[n % 6]) * (1.05 + (n % 3) * 0.12) : LANES[n % 6] + (hash2(u.id, i, 6) - 0.5) * 0.8) * near; return [x - f[1] * s, z + f[0] * s, f];
}
// Out on deep water there are boats under them, and nobody is seen.
export const atSea = (l, x, z) => { if (l.land.wet[l.land.cellOf(x, z)] !== 2 || l.decks.at(x, z) !== null) return false; const S = l.w.sample(x, z, 1); return S.water > S.h + 0.9; };
// Whoever has to catch up does not run through a lake or over a hole either.
function round(c, a, x, z, dt) { if ((a.feel = (a.feel || 0) - dt) < 0) { a.feel = 0.3; c._bearing(a, face(x - a.x, z - a.z), 3.5, (X, Z) => Math.min(20, badness(c.life, X, Z))); } return a.block && a.steer !== null ? [a.x - Math.sin(a.steer) * 3, a.z + Math.cos(a.steer) * 3] : [x, z]; }
// Somebody of a town that walks. Returns true while it does.
export function walkOn(c, a, dt) {
  const t = a.town, u = t.trek ? trekOf(c.life, t) : null; if (!u) { if (a.trek) { a.trek = 0; a.carry = a.hurry = false; a.route = null; a.there = false; c.renest(a); c._plan(a); } return false; }
  if (!a.trek) { a.trek = u.id; a.pal = null; a.perch = 0; a.form = null; a.carry = !a.kid && a.i % 5 === 2; } a.fighting = false; if ((a.peek = (a.peek || 0) - dt) < 0) { a.peek = 0.3 + (a.i % 5) * 0.02; a.lane = [1, 0.45, 0].find((k) => { const [X, Z, F] = file(c, u, a.i % 60, k); return badness(c.life, X + F[0] * 1.5, Z + F[1] * 1.5) < 0.5; }) ?? 0; a.boat = atSea(c.life, a.x, a.z); } if (a.boat) a.hide = true; else a.hide = false; let [x, z, f] = file(c, u, a.i % 60, a.lane); const d = Math.hypot(x - a.x, z - a.z); if (d > 60) { a.x = x; a.z = z; a.hx = 1e9; } a.act = a.carry ? 'carry' : ''; a.want = d > 0.4 ? clamp(d * 1.5, 0.9, 5) : 0; if (d > 5 && !a.boat) [x, z] = round(c, a, x, z, dt); if (a.want) c._walk(a, x, z, a.want, dt); else { c._stand(a, dt); a.turnTo = face(...f); } return true;
}
// Carts go over on a raft where a ford is too deep, and so do those who pull them.
export const afloat = (l, x, z) => { if (l.decks.at(x, z) !== null) return false; const S = l.w.sample(x, z, 1); return S.water > S.h + 0.9; };
// The mule: before the cart on the road, beside it in the camp.
export function mule(c, a, dt) {
  const u = a.unit; if ((!c.life.units.includes(u) && !(u.post && !u.lost && (c.life.post || []).includes(u))) || u.lame) { if (!a.gone) a.gone = 0.001; return; } a.a += dt; if (u.sea) { a.hide = true; a.x = u.x; a.z = u.z; return; } a.hide = u.kind === 'clan' && afloat(c.life, a.x, a.z); let x, z, yaw, act = ''; if (u.state === 'march') { const k = u.kind === 'clan' ? WAINS[a.i - MULE] - 2.35 : 0.75; [x, z] = behind(u, k); const [X, Z] = behind(u, k + 0.85); yaw = face(x - X, z - Z); } else { const F = frame(u), g = u.state === 'rest' ? [-3.1, -1.9] : [-2.4, 2.4]; [x, z] = put(F, ...g); yaw = face(...F.f) + 0.7; act = (c.t * 0.03 + a.seed) % 1 < 0.7 ? 'graze' : ''; }
  const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d > 25) { a.x = x; a.z = z; a.yaw = yaw; a.hx = 1e9; a.sp = 0; } else if (d > 0.05) { const v = clamp(d * 1.8, 0, 5), m = Math.min(d, v * dt); a.x += dx / d * m; a.z += dz / d * m; a.sp = v; if (d > 0.6) yaw = face(dx / d, dz / d); } else a.sp = 0; if (u.state === 'march' && d < 3) a.sp = Math.max(a.sp, 1.1); a.run = 0; let q = (yaw - a.yaw) % 6.28319; if (q > Math.PI) q -= 6.28319; if (q < -Math.PI) q += 6.28319; a.yaw += q * Math.min(1, dt * 3); const was = a.act; a.act = d > 0.4 ? '' : act; if (was !== a.act) a.a = 0; c._floor(a, dt);
}
