// Land for a house or a workshop of the player, anywhere in a town and turned any way, instead of on one of the places the town
// has marked out for itself. Such a building has a number from FREE on; whatever the town had planned where it stands is given up.
import { look } from '../build/kinds.js';
import { FOOT, solidsOf, doorOf, gapTo } from '../build/foot.js';
import { CULTURES } from './names.js';
import { ringOf } from './ring.js';
import { standing } from './honour.js';
import { onRail } from './rails.js';
import { clamp } from '../core/noise.js';
export const FREE = 1000, TURN = Math.PI / 12; // the first number, and one step of turning
// Why somebody may not build there, for a line on the screen.
export const WHY = { far: 'That is too far from the town.', edge: 'The world ends there.', wet: 'The ground is under water, or nearly.', hole: 'There is a hole in the ground.', steep: 'The ground is too steep for a house.', house: 'Something stands there already.', street: 'The street has to stay free.', square: 'The square belongs to everybody.', field: 'That is farmland.', kept: 'The town keeps this ground for its temple and its halls.', rail: 'The railway needs this ground.', wall: 'The wall of the town runs there.', door: 'That would block the door of a neighbour.', shut: 'Nobody could get in: something is right before the door.' };
// The places of its own plan a town has to give up: [numbers]. P: the plan, F: what it grows into with factories.
export function blocked(t, P = t.plan, F = t.far) {
  const o = new Set(), M = t.b ? t.b.filter((b) => b.s >= FREE) : []; if (!M.length || !P) return o; const near = (q, d) => M.some((b) => Math.hypot(b.x - t.x - q[0], b.z - t.z - q[1]) < d); P.slots.forEach((q, i) => { if (near(q, 8)) o.add(i); }); P.big.forEach((q, i) => { if (near(q, 11)) o.add(-2 - i); }); if (F) { F.slots.forEach((q, i) => { if (near(q, 8)) o.add(100 + i); }); F.lots.forEach((q, i) => { if (near(q, 13)) o.add(-20 - i); }); } return o;
}
// The plan as somebody has to see it who lays out more of the town: what the player has built counts as a place of it.
export const planWith = (t, P) => { const M = t.b ? t.b.filter((b) => b.s >= FREE) : []; return M.length ? { ...P, slots: [...P.slots, ...M.map((b) => [b.x - t.x, b.z - t.z, b.r])] } : P; };
// How much ground a building takes in its own axes, door towards +z, at the largest it can become: { x0, z0, x1, z1, door: [x, z] }
const sizes = new Map();
export function plotOf(what, style) {
  const key = `${what}|${style}`; let o = sizes.get(key); if (o) return o; o = { x0: 0, z0: 0, x1: 0, z1: 0, door: [0, 0] }; const k = what === 'home' ? 1.02 : 1.07, kinds = new Set(); for (let l = what === 'home' ? 1 : 0; l <= 6; l++) kinds.add(look(what === 'home' ? { t: 'home', l, s: FREE, own: l } : { t: 'work', l: 3, e: l, s: FREE }, style, 0.5)[0]);
  const grow = (x0, z0, x1, z1) => { o.x0 = Math.min(o.x0, x0 * k); o.z0 = Math.min(o.z0, z0 * k); o.x1 = Math.max(o.x1, x1 * k); o.z1 = Math.max(o.z1, z1 * k); }; for (const q of kinds) { const f = FOOT[q]; if (!f) continue; for (const [x0, z0, x1, z1, , low = 0] of f.b || []) if (low < 1.7) grow(x0, z0, x1, z1); for (const [x, z, r] of f.r || []) grow(x - r, z - r, x + r, z + r); if (f.door && f.door[1] * k > o.door[1]) o.door = [f.door[0] * k, f.door[1] * k]; } sizes.set(key, o); return o;
}
// The four corners on the ground, and where one stands before the door.
export function cornersOf(S, x, z, r) { const c = Math.cos(r), s = Math.sin(r), at = (u, v) => [x + u * c - v * s, z + u * s + v * c]; return { ring: [at(S.x0, S.z0), at(S.x1, S.z0), at(S.x1, S.z1), at(S.x0, S.z1)], door: at(S.door[0], S.door[1] + 0.6), front: at(0, S.z1), at }; }
const SPARE = 0.3, GAP = 0.2, ROAD = 1.2, STEEP = 2.9, STEP = 1.3;
const toLine = (l, x, z, ox = 0, oz = 0) => { let m = 1e9; for (let i = 0; i < l.length - 2; i += 2) { const ax = l[i] + ox, az = l[i + 1] + oz, ex = l[i + 2] - l[i], ez = l[i + 3] - l[i + 1], k = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); m = Math.min(m, Math.hypot(x - ax - ex * k, z - az - ez * k)); } return m; };
// The ground of one town as a builder sees it. things: [{ x, z, r }], what else is in the way there.
export class Ground {
  constructor(l, t, things = []) {
    l.ensure(t); this.l = l; this.t = t; this.w = l.w; this.style = CULTURES[t.cul].style; const P = t.plan, F = t.far, all = standing(t).filter((b) => b.p > -1); this.solids = all.flatMap((b) => solidsOf(b, t.seed, this.style)).filter((o) => !(o.low > 1.7)); this.doors = all.map((b) => doorOf(b, t.seed, this.style)).filter(Boolean); this.things = things; this.ring = ringOf(l, t); this.memo = new Map();
    let far = 26; for (const b of all) if (b.s !== -9 && b.s > -60) far = Math.max(far, Math.hypot(b.x - t.x, b.z - t.z)); for (const q of P.slots) far = Math.max(far, Math.hypot(q[0], q[1]) - 9); this.reach = Math.min(far + 14, F ? 130 : 92); this.lines = [...P.streets, ...P.streets.map((s) => [0, 0, s[0], s[1]]), ...(F ? F.r : [])]; this.roads = l.roads.filter((r) => r.p && (r.a === t.id || r.b === t.id)).map((r) => r.p); const used = new Set(t.b.map((b) => b.s)), tilled = l.fields(t); this.fields = P.plots.filter((_, i) => inUse(t, tilled, i)); this.big = P.big.filter((_, i) => !used.has(-2 - i)); this.rail = F && F.rail && !used.has(-60) ? F.rail : null; this.nearRail = l.rails.some((r) => r.a === t.id || r.b === t.id);
  }
  // One point of it: [why not, or '', height]
  at(x, z) {
    const { t, w } = this, X = x - t.x, Z = z - t.z, d = Math.hypot(X, Z), lim = w.inner - 6; if (Math.abs(x) > lim || Math.abs(z) > lim) return ['edge', 0]; const s = w.sample(x, z, 1), h = s.h; if (s.water > h - 0.4) return ['wet', h]; if (w.open(x, z) || (w.deep && w.deep.gate(x, z, 14))) return ['hole', h]; if (d > this.reach + 6) return ['far', h]; if (d < 8.6) return ['square', h];
    for (const o of this.solids) if (Math.abs(o.x - x) < 16 && Math.abs(o.z - z) < 16 && gapTo(o, x, z).d < GAP) return ['house', h]; for (const o of this.things) if (Math.hypot(o.x - x, o.z - z) < o.r + 0.3) return ['house', h]; for (const o of this.doors) if (Math.hypot(o[0] - x, o[1] - z) < 1.3) return ['door', h]; for (const l of this.lines) if (toLine(l, X, Z) < ROAD) return ['street', h]; for (const l of this.roads) if (toLine(l, x, z) < ROAD) return ['street', h];
    for (const [px, pz, r] of this.fields) { const u = X - px, v = Z - pz; if (Math.abs(u) > 12 || Math.abs(v) > 12) continue; const c = Math.cos(r), q = Math.sin(r); if (Math.abs(u * c + v * q) < 8 && Math.abs(-u * q + v * c) < 6) return ['field', h]; } for (const q of this.big) if (Math.hypot(q[0] - X, q[1] - Z) < 6.4) return ['kept', h]; if ((this.rail && Math.hypot(this.rail[0] - X, this.rail[1] - Z) < 24) || (this.nearRail && onRail(this.l, x, z, 4))) return ['rail', h]; if (this.ring && Math.abs(d - this.ring.radius(Math.atan2(Z, X))) < 2.6) return ['wall', h]; return ['', h];
  }
  // The same, looked up again on a raster of a metre.
  near(x, z) { const i = Math.round(x), j = Math.round(z), k = i * 8192 + j; let q = this.memo.get(k); if (!q) this.memo.set(k, (q = this.at(i, j))); return q; }
  // May a building of this kind stand there? '' or a reason (WHY). rough: from the raster, for painting the whole town.
  fits(what, x, z, r, rough = false) {
    const S = plotOf(what, this.style), c = Math.cos(r), s = Math.sin(r), get = rough ? (a, b) => this.near(a, b) : (a, b) => this.at(a, b), x0 = S.x0 - SPARE, z0 = S.z0 - SPARE, W = S.x1 + SPARE - x0, D = S.z1 + SPARE - z0, n = Math.ceil(W / STEP), m = Math.ceil(D / STEP); if (Math.hypot(x - this.t.x, z - this.t.z) > this.reach) return 'far'; let lo = 1e9, hi = -1e9, why = '';
    const mid = get(x, z); if (mid[0]) return mid[0]; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = x0 + W * i / n, v = z0 + D * j / m, [q, h] = get(x + u * c - v * s, z + u * s + v * c); if (q) { if (q !== 'far') return q; why = q; } if (h < lo) lo = h; if (h > hi) hi = h; } if (why) return why; if (hi - lo > STEEP) return 'steep';
    if (!rough) for (const o of this.solids) { /* something small, a statue or a well, may slip through between two points */ const X = o.x - x, Z = o.z - z, u = X * c + Z * s, v = -X * s + Z * c; if (u > x0 && u < x0 + W && v > z0 && v < z0 + D) return 'house'; } const e = S.door[1] + 0.6, [q] = get(x + S.door[0] * c - e * s, z + S.door[0] * s + e * c); return ['house', 'wet', 'hole', 'edge', 'wall'].includes(q) ? 'shut' : '';
  }
}
// Fields that are sown, the pen behind them, and those of a farmer who plays.
const inUse = (t, n, i) => i <= n || !!(t.tilled && t.tilled.has(i));
// Somebody builds here: land that was only meant for fields one day is given up. Returns the numbers that are gone, the highest first.
export function giveUp(l, t, x, z) { const n = l.fields(t), gone = []; for (let i = t.plan.plots.length - 1; i >= 0; i--) { const [X, Z] = t.plan.plots[i]; if (!inUse(t, n, i) && Math.hypot(t.x + X - x, t.z + Z - z) < 13) { t.plan.plots.splice(i, 1); gone.push(i); } } return gone; }
// The next free number for a building in this town.
export function numberIn(t) { let n = FREE; const used = new Set(t.b.map((b) => b.s)); while (used.has(n)) n++; return n; }
