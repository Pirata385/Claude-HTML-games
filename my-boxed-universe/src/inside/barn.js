// The stable beside a house of the player: where it stands, how it grows, who stands where in it. It belongs to the page of
// the house (h.barn) and is lent to the town as t.barns, a list that nobody saves and that neither builders nor the dice of
// the world take notice of.
//   h.barn: { x, z, r: which way it is open, p: how far it is built, below 0: in ruins }
import { WIDE, BACK, FRONT } from '../build/stables.js';
import { solidsOf, doorOf, gapTo } from '../build/foot.js';
import { CULTURES } from '../life/names.js';
import { ringOf } from '../life/ring.js';
import { standing } from '../life/honour.js';
import { onRail } from '../life/rails.js';
import { SPECIES } from '../creatures/species.js';
export const STABLE = { n: 'Stable', need: { wood: 18, stone: 6, cloth: 1 }, coins: 110, hours: 4, t: 'Three stalls under one roof, with straw, hay and water, built against the house. Mounts and tame animals stay there while you are away.' };
const r2 = (v) => Math.round(v * 100) / 100, HALF = Math.PI / 2, SNUG = 0.14, STALL = 2.1; // STALL: the largest that fits under the roof
export const inside = (o, x, z, pad = 0) => { const c = Math.cos(o.r), s = Math.sin(o.r), X = x - o.x, Z = z - o.z, u = X * c + Z * s, v = -X * s + Z * c; return Math.abs(u) < WIDE + pad && v > BACK - pad && v < FRONT + pad; };
const at = (o, u, v) => { const c = Math.cos(o.r), s = Math.sin(o.r); return [o.x + u * c - v * s, o.z + u * s + v * c]; };
// Points all over the floor of it, and a step or two in front.
const GRID = []; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [BACK, 0, FRONT, FRONT + 1.5]) GRID.push([u * WIDE, v]);
// The best place for it beside the house b of town t: against a wall if there is room, else as close as possible, else null.
// had: where it stands already; it stays there as long as that is still possible.
export function placeFor(l, t, b, had = null) {
  const style = CULTURES[t.cul].style, w = l.w, P = t.plan || l.planOf(t), F = t.far, mine = solidsOf(b, t.seed, style), door = doorOf(b, t.seed, style), c = Math.cos(b.r), s = Math.sin(b.r), others = standing(t).filter((q) => q !== b && q.p > -1 && q.t !== 'stable' && Math.hypot(q.x - b.x, q.z - b.z) < 34), blocks = others.flatMap((q) => solidsOf(q, t.seed, style)), doors = [door, ...others.map((q) => doorOf(q, t.seed, style))].filter(Boolean), W = ringOf(l, t), lim = w.inner - 4;
  // Land that is meant for something stays free: a house may go up there one day.
  const lots = [...P.slots.map((q) => [q, 4]), ...P.big.map((q) => [q, 6.2]), ...(F ? [...F.slots.map((q) => [q, 4]), ...F.lots.map((q) => [q, 7])] : []), ...P.plots.slice(0, l.fields(t) + 1).map((q) => [q, 7])].map(([q, r]) => [t.x + q[0], t.z + q[1], r]).filter(([x, z]) => Math.hypot(x - b.x, z - b.z) > 1 && Math.hypot(x - b.x, z - b.z) < 34), roads = [...P.streets, ...(F ? F.r : [])];
  let hx = 0, hz = 0, bz = 0; for (const o of mine) { if (o.low > 1.4) continue; const X = o.x - b.x, Z = o.z - b.z, u = X * c + Z * s, v = -X * s + Z * c, e = o.r === undefined ? [o.hx, o.hz] : [o.r, o.r]; hx = Math.max(hx, Math.abs(u) + e[0]); hz = Math.max(hz, v + e[1]); bz = Math.max(bz, -v + e[1]); } if (!hx) hx = hz = bz = 3;
  const cost = (o) => {
    let lo = 1e9, hi = -1e9, v = 0; for (const [p, q] of GRID) { const [x, z] = at(o, p, q), front = q > FRONT; if (Math.abs(x) > lim || Math.abs(z) > lim) return 99; for (const e of blocks) if (!(e.low > 1.7) && gapTo(e, x, z).d < (front ? 0.2 : 0.5)) return 99; for (const e of mine) if (!(e.low > 1.7) && gapTo(e, x, z).d < 0.05) return 99; for (const [X, Z, r] of lots) if (Math.hypot(X - x, Z - z) < r) return 99; for (const D of doors) if (Math.hypot(D[0] - x, D[1] - z) < 1.7) return 99;
      if (!front) for (const e of roads) for (let i = 0; i < e.length; i += 2) if (Math.hypot(t.x + e[i] - x, t.z + e[i + 1] - z) < 1.7) return 99; if (W && Math.hypot(x - t.x, z - t.z) > W.radius(Math.atan2(z - t.z, x - t.x)) - 2) return 99; const g = w.sample(x, z, 1); if (g.h < g.water + 0.3 || w.open(x, z)) return 99; if (!front) { lo = Math.min(lo, g.h); hi = Math.max(hi, g.h); } } if (hi - lo > 1.9 || (l.rails.length && onRail(l, o.x, o.z, 6))) return 99; v += (hi - lo) * 1.2; /* it should not open onto the wall of the neighbour, or of the town */ for (const [q, k] of [[FRONT + 3, 1.6], [FRONT + 4.6, 0.8], [FRONT + 6.4, 0.4]]) for (const u of [-1.6, 0, 1.6]) { const [x, z] = at(o, u, q); if ((W && Math.hypot(x - t.x, z - t.z) > W.radius(Math.atan2(z - t.z, x - t.x)) - 1.2) || [...blocks, ...mine].some((e) => !(e.low > 1.7) && gapTo(e, x, z).d < 0.3)) v += k; } return v;
  };
  if (had && cost(had) < 90) return { x: had.x, z: had.z, r: had.r }; let best = null, m = 90; const look = (u, v, r, extra) => { const o = { x: b.x + u * c - v * s, z: b.z + u * s + v * c, r: b.r + r }, k = extra + cost(o); if (k < m) { m = k; best = o; } };
  // Its back to a side wall or to the back of the house, or beside it and open to the street like the house itself.
  for (const o of [0, -0.6, 0.6, -1.3, 1.3, -2.2, 2.2]) { const e = Math.abs(o) * 0.2, g = -BACK + SNUG; look(hx + g, o, -HALF, e); look(-hx - g, o, HALF, e); look(o, -bz - g, Math.PI, e + 0.3); look(hx + WIDE + SNUG, o, 0, e + 0.1); look(-hx - WIDE - SNUG, o, 0, e + 0.1); }
  for (let d = 6; !best && d < 24; d += 1.5) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, x = Math.cos(a) * d, z = Math.sin(a) * d; for (const r of [Math.atan2(x, -z) /* open towards the house */, 0, HALF, -HALF]) look(x, z, r, d * 0.3); }
  return best && { x: r2(best.x), z: r2(best.z), r: r2(best.r) };
}
// Which stables stand in which town. Returns whether anything is different from before.
export function lend(l, homes) {
  let news = false; for (const t of l.towns) { const o = homes.filter((h) => h.town === t.id && h.barn && t.b).map((h) => { const b = t.b.find((q) => q.own !== undefined && q.s === h.s); return { ref: h.barn, l: b ? b.l : 0, s: h.s }; }), key = o.map((q) => `${q.s}|${q.ref.x}|${q.ref.z}|${q.ref.r}|${q.l}|${q.ref.p < 0 ? -1 : q.ref.p < 1 ? 0 : 1}`).join(); if ((t.barnKey || '') === key) continue; news = true;
    const list = o.map((q) => { const e = Object.create(null, { t: { value: 'stable', enumerable: true }, l: { value: q.l, enumerable: true }, s: { value: q.s, enumerable: true }, ref: { value: q.ref }, hurt: { value: 0, writable: true } }); for (const k of ['x', 'z', 'r', 'p']) Object.defineProperty(e, k, { get: () => q.ref[k], set: (v) => { q.ref[k] = v; }, enumerable: true }); return e; });
    for (const [k, v] of [['barns', list.length ? list : undefined], ['barnKey', key]]) Object.defineProperty(t, k, { value: v, writable: true, configurable: true, enumerable: false }); t.v++; } return news;
}
// Work goes on by the hour.
export function grow(l, dh) { for (const t of l.towns) if (t.barns) for (const b of t.barns) if (b.p >= 0 && b.p < 1) { b.p = Math.min(1, b.p + dh / STABLE.hours); if (b.p >= 1) t.v++; } }
// Whatever strikes the houses strikes it as well.
export function flattened(l, t, x, z, r, power) { if (!t.barns || power < 0.3) return; for (const b of t.barns) if (b.p >= 0 && Math.hypot(b.x - x, b.z - z) < r + 0.8) { b.p = -0.5; t.v++; if (l.onBreak) l.onBreak(b, t); } }
// Where animal i of a stable stands: [x, z, yaw]. pets: those who live in it, in order. The large ones stand in front of it.
export function stalls(o, pets) {
  const big = (p) => (SPECIES[p.s] ? SPECIES[p.s].big : 1) * (p.size || 1), low = pets.filter((p) => big(p) <= STALL).slice(0, 3), rest = pets.filter((p) => !low.includes(p)).sort((a, b) => big(a) - big(b)), m = new Map(); low.forEach((p, i) => m.set(p, [...at(o, [0, -1.82, 1.82][i], 0.05), o.r])); let l = 0, r = 0; rest.forEach((p, i) => { const g = big(p), v = FRONT + 1.6 + g * 0.8; let u = 0; if (!i) { l = r = g * 0.6; } else if (i % 2) { u = r + 0.5 + g * 0.6; r = u + g * 0.6; } else { u = -(l + 0.5 + g * 0.6); l = -u + g * 0.6; } m.set(p, [...at(o, u, v), o.r]); }); return m;
}
export function cleanBarn(q) { const f = Number.isFinite; return q && [q.x, q.z, q.r, q.p].every(f) && q.p >= 0 ? { x: q.x, z: q.z, r: q.r, p: Math.min(1, q.p), ...(q.told ? { told: 1 } : {}) } : null; }
