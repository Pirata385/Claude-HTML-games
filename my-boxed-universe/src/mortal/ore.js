// What the ground holds: soil down to a certain depth, then rock, and in both of them veins of ore. A vein is a handful of
// boulders with the ore in them. Page and workers ask the same functions, so what one sees is what a pick brings out.
// Where those boulders come to light is worked out in lodes.js. Pure numbers.
import { hashInt } from '../core/rng.js';
import { smooth } from '../core/noise.js';
// c: its colour, from, to: depth in metres where it is common, w: how common, tier: weakest pick that breaks it. geode: a
// closed stone that gives nothing until it is broken open.
export const ORES = {
  coal: { n: 'Coal', c: [44, 42, 48], from: 1.5, to: 40, w: 3.2, tier: 0 }, copper_ore: { n: 'Copper', c: [206, 112, 62], from: 1.5, to: 26, w: 2.6, tier: 0 }, tin_ore: { n: 'Tin', c: [196, 200, 206], from: 2, to: 30, w: 1.9, tier: 0 }, iron_ore: { n: 'Iron', c: [168, 78, 52], from: 7, to: 70, w: 3, tier: 1 }, silver_ore: { n: 'Silver', c: [226, 232, 244], from: 14, to: 80, w: 1.1, tier: 1 }, gold_ore: { n: 'Gold', c: [250, 200, 70], from: 20, to: 120, w: 1, tier: 2 }, gem: { n: 'Gems', c: [92, 226, 190], from: 26, to: 160, w: 0.7, tier: 2 }, crystal: { n: 'Crystal', c: [178, 130, 250], from: 12, to: 120, w: 0.8, tier: 0, geode: 1 },
};
export const PICKS = ['stone', 'bronze', 'iron', 'steel'];
// ---- soil and rock
export const SOIL = 11; // metres of brown earth under the grass; below it is grey rock
// 0: soil, 1: rock, between: where one turns into the other. dep: metres below the grass.
export const rocky = (w, x, z, dep) => (dep < SOIL - 0.9 ? 0 : dep > SOIL + 0.9 ? 1 : smooth(-0.5, 0.5, dep - SOIL + 0.4 * w.n2(w.s2 + 61, w.at(x), w.at(z), 9)));

// ---- veins. The ground is divided into large cells; some of them hold one, a crooked lens: long one way, thin another.
export const CELL = 11; const KEYS = Object.keys(ORES);
export function veinOf(seed, i, j, k) {
  const h = hashInt(seed ^ 0x51ab, i, j, k); if ((h & 255) > 104) return null; const u = (n) => ((hashInt(seed + n, i, j, k) & 0xffff) / 65536), r = 2 + u(1) * 1.5, m = r + 0.6, a = u(5) * 3.1416;
  return { id: h, key: `${i}.${j}.${k}`, u, r, x: (i * CELL) + m + u(2) * (CELL - 2 * m), y: (j * CELL) + m + u(3) * (CELL - 2 * m), z: (k * CELL) + m + u(4) * (CELL - 2 * m), c: Math.cos(a), s: Math.sin(a) };
}
// What it holds, by the depth of its middle. Null where it is too near the grass for anything.
export function kindOf(v, depth) {
  const mid = Math.max(1.6, depth); let sum = 0; const w = KEYS.map((n) => { const o = ORES[n], g = mid < o.from ? 0 : mid > o.to ? Math.max(0, 1 - (mid - o.to) / 40) : Math.min(1, 0.35 + (mid - o.from) / 12); sum += g * o.w; return g * o.w; }); if (sum <= 0) return null; let t = v.u(6) * sum; for (let n = 0; n < KEYS.length; n++) { t -= w[n]; if (t <= 0) return KEYS[n]; } return null;
}
// The boulders of a vein, as they lie in the untouched ground: { id, x, y, z, r: radius, full: how much is in it, turn }.
export function bouldersOf(v) {
  const o = [], n = 4 + Math.floor(v.u(7) * 3.6) + (v.r > 2.8 ? 1 : 0); for (let t = 0; t < 50 && o.length < n; t++) {
    const e = (m) => v.u(100 + t * 5 + m), a = e(0) * 6.2832, h = e(1) * 2 - 1, f = Math.cbrt(e(2)) * 0.85, q = Math.sqrt(1 - h * h) * f, p = Math.cos(a) * q * v.r * 1.15, w = Math.sin(a) * q * v.r * 0.72, dx = p * v.c - w * v.s, dz = p * v.s + w * v.c, x = v.x + dx, y = v.y + h * f * v.r * 0.65 - dx * 0.3, z = v.z + dz; if (o.some((b) => Math.hypot(b.x - x, b.y - y, b.z - z) < 1.4)) continue; const big = e(3); o.push({ id: `${v.key}.${o.length}`, x, y, z, r: 0.5 + 0.35 * big, full: Math.round(4 + 5 * big), turn: e(4) * 6.2832 });
  } return o;
}

// ---- what a pick does. Holes grow with it: 1.1 m wide with a stone pick, 1.7 m with one of steel, nearly as large as a person.
export const BITE = [0.66, 0.74, 0.84, 0.94]; // radius in metres
// The middle of the hole for a blow at p in the direction d. The rock is drawn from points one metre apart, and a small hole
// between them would not be seen; so it leans towards the nearest one that is still rock, but never leaves p behind.
export function biteAt(p, d, tier, solid) {
  const r = BITE[tier], c = p.map((v, e) => v + d[e] * r * 0.45), f = c.map(Math.floor); let best = null, m = 1e9; for (let i = 0; i < 8; i++) { const q = [f[0] + (i & 1), f[1] + (i >> 1 & 1), f[2] + (i >> 2)], l = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]); if (l < m && solid(...q)) { m = l; best = q; } }
  if (best && m > r - 0.25) for (let e = 0; e < 3; e++) c[e] += (best[e] - c[e]) / m * (m - r + 0.25); const l = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]), k = Math.min(1, r * 0.92 / (l || 1)); return { x: p[0] + (c[0] - p[0]) * k, y: p[1] + (c[1] - p[1]) * k, z: p[2] + (c[2] - p[2]) * k, r };
}
// One bite out of the ground. what: 'soil' or 'stone'. tier: of the pick, -1 for bare hands. Soil hardly ever holds a stone.
export function yieldOf(what, tier, rnd = Math.random) { if (tier < 0) return []; if (what === 'soil') return rnd() > 0.97 ? [['stone', 1]] : []; return [['stone', 1 + (rnd() < tier * 0.2 ? 1 : 0)]]; }
// One blow at a boulder: how much ore comes loose, 0 when the pick is too soft for it.
export const takeOf = (k, tier, rnd = Math.random, luck = 0) => (tier < ORES[k].tier ? 0 : 1 + (rnd() < 0.15 + 0.2 * tier + luck ? 1 : 0) + (tier > 2 && rnd() < 0.4 ? 1 : 0));
// What lies about when it falls apart.
export const wreckOf = (k, rnd = Math.random) => (ORES[k].geode ? [[k, 3 + Math.floor(rnd() * 4)], ['stone', 1 + Math.floor(rnd() * 2)]] : [[k, 1 + Math.floor(rnd() * 3)], ['stone', 2 + Math.floor(rnd() * 3)]]);
