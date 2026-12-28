// The mews: a row of boxes beside the town hall, one for the horse of each courier, all under one roof and with a gate to
// every box. Where a town has no hall yet there is a single box near the middle, and in the Stone Age only a sign with a
// letter on it. Nobody saves any of this and the builders of the town take no notice: when they need the ground the mews makes
// way, so that a world goes the same way with it. Those who ride are in couriers.js and posting.js.
//   { x, z: the middle of the row, r: turned like a house, f: the way it is open, s: along the row, n: how many boxes, row: is there more than a sign }
//   t.mews: the boxes as things that stand (lend), for whoever walks, draws or finds a way
import { BOX, BACK, FRONT } from '../build/stables.js';
import { solidsOf, doorOf, gapTo } from '../build/foot.js';
import { CULTURES } from './names.js';
import { standing } from './honour.js';
import { ringOf } from './ring.js';
import { onRail } from './rails.js';
import { spot } from './halls.js';
import { couriersIn, houseOf, mounted, eraOf } from './couriers.js';
export const YARD = FRONT + 2.8; // metres from the middle of a box to where the horse is outside and may turn
const HALF = Math.PI / 2, DOWN = 0.25 /* years until it is put up again */, kept = new WeakMap();
const made = (x, z, r, n, row) => ({ x, z, r, f: [-Math.sin(r), Math.cos(r)], s: [Math.cos(r), Math.sin(r)], n, row });
// How well a row of n boxes would stand there: the less the better, 99 for not at all.
function ground(l, t, b) {
  const w = l.w, style = CULTURES[t.cul].style, P = t.plan || l.planOf(t), F = t.far, R = 48, by = standing(t).filter((q) => q.p > -1 && q.t !== 'box' && Math.hypot(q.x - b.x, q.z - b.z) < R + 14), blocks = by.flatMap((q) => solidsOf(q, t.seed, style)).filter((e) => !(e.low > 1.7)), doors = by.map((q) => doorOf(q, t.seed, style)).filter(Boolean), W = ringOf(l, t), lim = w.inner - 4, taken = new Set(t.b.map((q) => q.s)), rel = ([x, z]) => [t.x + x, t.z + z], close = ([x, z]) => Math.hypot(x - b.x, z - b.z) < R + 10;
  const lots = [...P.slots.filter((q, i) => !taken.has(i)), ...(F ? F.slots.filter((q, i) => !taken.has(100 + i)) : [])].map(rel).filter(close), plots = P.plots.slice(0, l.fields(t) + 1).map(rel).filter(close), streets = [...P.streets, ...(F ? F.r : [])].flatMap((q) => { const o = []; for (let i = 0; i < q.length; i += 2) o.push(rel([q[i], q[i + 1]])); return o; }).filter(close);
  return (x, z, r, n) => {
    const c = Math.cos(r), s = Math.sin(r), e = n * BOX / 2, m = Math.ceil(n * 1.6); if (blocks.some((q) => gapTo(q, x, z).d < 1.2)) return 99; let lo = 1e9, hi = -1e9, v = 0, lot = false; for (const q of [0, BACK, FRONT, FRONT + 1.6, FRONT + 3.2]) for (let i = 0; i <= m; i++) {
      const u = e * (2 * i / m - 1), X = x + u * c - q * s, Z = z + u * s + q * c, front = q > FRONT; if (Math.abs(X) > lim || Math.abs(Z) > lim || blocks.some((k) => gapTo(k, X, Z).d < (front ? 0.5 : 0.6)) || (W && Math.hypot(X - t.x, Z - t.z) > W.radius(Math.atan2(Z - t.z, X - t.x)) - 2)) return 99;
      if (!front && (streets.some((k) => Math.hypot(k[0] - X, k[1] - Z) < 2) || doors.some((k) => Math.hypot(k[0] - X, k[1] - Z) < 2) || plots.some((k) => Math.hypot(k[0] - X, k[1] - Z) < 7.2))) return 99; lot = lot || lots.some((k) => Math.hypot(k[0] - X, k[1] - Z) < 4); const g = w.sample(X, Z, 1); if (g.h < g.water + 0.3 || w.open(X, Z)) return 99; lo = Math.min(lo, g.h); hi = Math.max(hi, g.h);
    } if (hi - lo > 1.7 || (l.rails.length && onRail(l, x, z, e + 2)) || (w.deep && w.deep.gate(x, z, 10))) return 99; v += (hi - lo) * 1.6 + (lot ? 5 : 0); return v;
  };
}
// The best place for it beside the house b.
function place(l, t, b, n, had) {
  const cost = ground(l, t, b); if (had && had.row && cost(had.x, had.z, had.r, had.n) < 90) return had; const c = Math.cos(b.r || 0), s = Math.sin(b.r || 0); let hx = 3, hz = 3, bz = 3; for (const o of solidsOf(b, t.seed, CULTURES[t.cul].style)) { if (o.low > 1.4) continue; const X = o.x - b.x, Z = o.z - b.z, u = X * c + Z * s, v = -X * s + Z * c, e = o.r === undefined ? [o.hx, o.hz] : [o.r, o.r]; hx = Math.max(hx, Math.abs(u) + e[0]); hz = Math.max(hz, v + e[1]); bz = Math.max(bz, -v + e[1]); }
  for (let k = n; k > 0; k--) {
    const W = k * BOX / 2; let best = null, m = 90; const look = (u, v, r, extra) => { if (extra >= m) return; const x = b.x + u * c - v * s, z = b.z + u * s + v * c, q = extra + cost(x, z, (b.r || 0) + r, k); if (q < m) { m = q; best = [x, z, (b.r || 0) + r]; } };
    // Beside the house and open to the street like the house itself, or with its back to a side wall or to the back of it.
    for (const o of [0, 1.5, -1.5, 3, -3, 4.5]) { const e = Math.abs(o) * 0.12; for (const q of [1, -1]) { look(q * (hx + W + 0.9), hz - FRONT - 1 + o, 0, e); look(q * (hx - BACK + 0.8), o, -q * HALF, e + 0.4); } look(o, -bz + BACK - 0.8, Math.PI, e + 1.4); }
    for (let d = 9; d < 44 && d * 0.3 < m; d += 2.5) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, x = Math.cos(a) * d, z = Math.sin(a) * d; for (const r of [Math.atan2(x, -z) /* open towards the house */, 0, HALF, -HALF]) look(x, z, r, d * 0.3); }
    if (best) return made(best[0], best[1], best[2], k, true);
  } return null;
}
// Where the mews of a town is, or null when there is no room for one, or nobody who rides.
export function mewsOf(l, t) {
  if (!t || !t.b) return null; const b = houseOf(t), row = mounted(l, t), K = kept.get(t), had = K && K.row === row && K.of === (b && b.s) ? K.at : null, n = couriersIn(l, t), key = `${t.v}|${n}|${row}|${b ? `${b.x}|${b.z}` : ''}`; if (K && K.key === key) return K.at; let at = null; if (n) {
    if (b && row) at = place(l, t, b, Math.max(n, had ? had.n : 0) /* a box stays when a courier less is needed */, had && had.n >= n ? had : null); else { const q = spot(l, t, row ? 2.6 : 1.9, 0, 1, 1.6)[0]; if (q) { at = made(t.x + q[0], t.z + q[1], q[2], 1, row); if (had && had.x === at.x && had.z === at.z) at = had; } }
  } kept.set(t, { key, at, row, of: b && b.s }); return at;
}
// Where the horse of courier i stands, or where the one waits who has none: [x, z, the way it looks]
export function stallOf(l, t, i) { const q = mewsOf(l, t); if (!q || i >= q.n) return null; const u = q.row ? (i - (q.n - 1) / 2) * BOX : 0.95; return [q.x + q.s[0] * u, q.z + q.s[1] * u, q.f]; }
// The gate of box i: [x, z, r], at its hinge.
export function gateOf(q, i) { const u = (i - q.n / 2) * BOX + 0.13, v = FRONT - 0.08; return [q.x + q.s[0] * u + q.f[0] * v, q.z + q.s[1] * u + q.f[1] * v, q.r]; }
// Before the free end of the row, where somebody from another town gets off the horse.
export function stopOf(l, t) { const q = mewsOf(l, t); if (!q) return null; const u = q.row ? q.n * BOX / 2 + 1 : -1.6, v = q.row ? FRONT + 1.4 : 0.6; return [q.x + q.s[0] * u + q.f[0] * v, q.z + q.s[1] * u + q.f[1] * v]; }
// Puts the boxes among what stands in a town, for as long as somebody is near enough to see them.
export function lend(l, t) {
  const q = mewsOf(l, t), y = l.year, down = t.felled !== undefined && y >= t.felled && y < t.felled + DOWN, e = eraOf(l, t), key = q && q.row ? `${q.x.toFixed(2)}|${q.z.toFixed(2)}|${q.r.toFixed(2)}|${q.n}|${e}|${down}` : ''; if ((t.mewsKey || '') === key) return false;
  const list = key ? Array.from({ length: q.n }, (_, i) => { const u = (i - (q.n - 1) / 2) * BOX; return { t: 'box', s: -90 - i, l: e, x: q.x + q.s[0] * u, z: q.z + q.s[1] * u, r: q.r, p: down ? -0.5 : 1 }; }) : undefined; for (const [k, v] of [['mews', list], ['mewsKey', key]]) Object.defineProperty(t, k, { value: v, writable: true, configurable: true, enumerable: false }); t.v++; return true;
}
// Whatever strikes the houses strikes it as well. It is put up again soon: letters do not wait.
export function knocked(l, t, x, z, r, power) { if (!t.mews || power < 0.3) return; let hit = false; for (const b of t.mews) if (b.p >= 0 && Math.hypot(b.x - x, b.z - z) < r + 0.8) { hit = true; if (l.onBreak) l.onBreak(b, t); } if (hit) { Object.defineProperty(t, 'felled', { value: l.year, writable: true, configurable: true, enumerable: false }); lend(l, t); } }
