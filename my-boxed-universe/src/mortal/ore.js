// Where metal lies in the rock. Page and workers ask the same function, so what glitters in a cave wall is what a pick
// brings out. The ground is divided into large cells; some of them hold one vein, a crooked lens of ore.
import { hashInt } from '../core/rng.js';
// c: colour in the rock, from, to: depth in metres where it is common, w: how common, tier: weakest pick that breaks it
export const ORES = {
  coal: { n: 'Coal', c: [44, 42, 48], from: 1.5, to: 40, w: 3.2, tier: 0 }, copper_ore: { n: 'Copper', c: [206, 112, 62], from: 1.5, to: 26, w: 2.6, tier: 0 }, tin_ore: { n: 'Tin', c: [196, 200, 206], from: 2, to: 30, w: 1.9, tier: 0 }, iron_ore: { n: 'Iron', c: [168, 78, 52], from: 7, to: 70, w: 3, tier: 1 }, silver_ore: { n: 'Silver', c: [226, 232, 244], from: 14, to: 80, w: 1.1, tier: 1 }, gold_ore: { n: 'Gold', c: [250, 200, 70], from: 20, to: 120, w: 1, tier: 2 }, gem: { n: 'Gems', c: [92, 226, 190], from: 26, to: 160, w: 0.7, tier: 2 }, crystal: { n: 'Crystal', c: [178, 130, 250], from: 12, to: 120, w: 0.8, tier: 0 },
};
const CELL = 11, KEYS = Object.keys(ORES);
export const oreAt = (seed, x, y, z, dep) => { const v = veinAt(seed, x, y, z, dep); return v ? v.k : null; };
// The vein that runs through a point: { k: what, s: 1 in its heart to 0 at its rim, id }. Null in plain rock.
export function veinAt(seed, x, y, z, dep) {
  if (dep < 1.5) return null; const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = Math.floor(z / CELL), h = hashInt(seed ^ 0x51ab, i, j, k); if ((h & 255) > 104) return null; const u = (n) => ((hashInt(seed + n, i, j, k) & 0xffff) / 65536), r = 2 + u(1) * 1.5, m = r + 0.6, cx = (i * CELL) + m + u(2) * (CELL - 2 * m), cy = (j * CELL) + m + u(3) * (CELL - 2 * m), cz = (k * CELL) + m + u(4) * (CELL - 2 * m);
  // A lens: long one way, thin another, with a ragged rim.
  const a = u(5) * 3.1416, c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy, dz = z - cz, p = (dx * c + dz * s) / (r * 1.15), q = (-dx * s + dz * c) / (r * 0.72), v = (dy + dx * 0.3) / (r * 0.65), e = 0.2 * Math.sin(x * 2.3 + y * 1.7) * Math.sin(z * 2.1 - y * 1.3), f = (p * p + q * q + v * v) / (1 + e); if (f > 1) return null;
  const mid = Math.max(1.6, dep + (y - cy)); let sum = 0; const w = KEYS.map((n) => { const o = ORES[n], g = mid < o.from ? 0 : mid > o.to ? Math.max(0, 1 - (mid - o.to) / 40) : Math.min(1, 0.35 + (mid - o.from) / 12); sum += g * o.w; return g * o.w; }); if (sum <= 0) return null; let t = u(6) * sum; for (let n = 0; n < KEYS.length; n++) { t -= w[n]; if (t <= 0) return { k: KEYS[n], s: 1 - f, id: h }; } return null;
}
// What one bite of the pick brings. what: 'soil', 'stone' or an ore. tier: of the pick, -1 for bare hands.
export function yieldOf(what, tier, rnd = Math.random, luck = 0) {
  if (what === 'soil') return tier >= 0 && rnd() > 0.93 ? [['stone', 1]] : []; if (what === 'stone' || tier < 0) return tier < 0 ? [] : [['stone', 1]]; const o = ORES[what]; if (!o) return []; if (tier < o.tier) return [['stone', 1]]; return [[what, 1 + (rnd() < 0.35 + luck ? 1 : 0)]];
}
