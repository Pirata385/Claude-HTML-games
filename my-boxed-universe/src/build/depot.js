// The delivery office of the Modern Age, where the couriers have moved from the town hall: a counter behind glass, gates for
// what goes out, and a letter on the roof that one sees from the other end of the street. The one of the Azhurans has a ledge
// to land on instead. Before the door the bays and the cars that stand in them. Same rules as models.js.
import { K } from './kinds.js';
import { put, hullOf, wheel } from './modern.js';
import { ROOF, FLAG, LIT, GEM, W, BRICK, IRON, STONE, DOOR, k, g, wall, slab, pane, post, flag } from './parts.js';
const PALE = [232, 226, 212], STEEL = [150, 156, 164], CONC = [196, 192, 184], ASPH = [96, 96, 102], GLOW = [255, 214, 140], PAPER = [246, 240, 224], INK = [92, 74, 66], NIGHT = [96, 90, 106], BASALT = [116, 109, 124], ASH = [142, 134, 146], HORN = [170, 162, 172], VIOLET = [206, 156, 255], HOLE = [34, 28, 36], PANE = [70, 84, 98];
const tall = (q, side, at, u, v, w, h, c = GLOW, rim = CONC) => { pane(q, side, at, u, v - 0.12, w + 0.26, h + 0.24, rim); return pane(q, side, at + (side % 2 ? -0.02 : 0.02), u, v, w, h, c, LIT); };
// A letter on a wall: paper, the two folds that meet in the middle, and the seal. side as in pane.
function letter(q, side, at, u, v, w, h, seal = [186, 62, 48], s = 0) {
  pane(q, side, at, u, v, w, h, PAPER, s); const o = 0.055, d = h * 0.09, P = (a, b) => (side === 0 ? [u + a * w, v + b * h, at + o] : side === 2 ? [at + o, v + b * h, u - a * w] : [at - o, v + b * h, u + a * w]), m = [0, 0.42]; for (const e of [-1, 1]) { const A = P(e * 0.49, 0.97), B = P(...m), lo = (p) => [p[0], p[1] - d, p[2]]; if (e < 0) q.quad(lo(A), lo(B), B, A, INK, s); else q.quad(lo(B), lo(A), A, B, INK, s); }
  const r = h * 0.13, n = 7, c = (i) => { const a = i / n * 6.2832; return [Math.cos(a) * r / w, 0.4 + Math.sin(a) * r / h]; }, up = (p) => (side === 0 ? [p[0], p[1], p[2] + 0.02] : side === 2 ? [p[0] + 0.02, p[1], p[2]] : [p[0] - 0.02, p[1], p[2]]); for (let i = 0; i < n; i++) q.tri(up(P(0, 0.4)), up(P(...c(i))), up(P(...c(i + 1))), seal, s); return q;
}
put(K.DEPOT, () => {
  const M = PALE, q = slab(g(), -4.8, -3, 4.8, 2, -1.5, 4.1, BRICK); slab(q, -4.95, -3.15, 4.95, 2.15, 4.1, 4.5, M); pane(q, 0, 2, 0, 3.3, 9.6, 0.5, W, FLAG);
  // the tower with the letter: the colour of the realm behind it, and lit at night
  slab(q, -4.6, -2.2, -1.5, 1.7, 4.5, 6.9, k(BRICK, 1.06)); slab(q, -4.75, -2.35, -1.35, 1.85, 6.9, 7.2, M); pane(q, 0, 1.7, -3.05, 4.72, 2.7, 1.96, W, FLAG); letter(q, 0, 1.72, -3.05, 5, 2.1, 1.4, undefined, LIT); flag(q, -4.2, -1.9, 7.2, 2, 1.1);
  // the door and the window beside it
  pane(q, 0, 2, -3.7, 0, 1.6, 2.75, M); pane(q, 0, 2.02, -3.7, 0, 1.25, 2.55, DOOR); pane(q, 0, 2.05, -3.7, 1.05, 0.85, 1.3, GLOW, LIT); tall(q, 0, 2, -1.75, 0.6, 1.5, 2.1, GLOW, M); pane(q, 0, 2.05, -1.75, 0.6, 0.07, 2.1, IRON);
  // two gates, half as wide again as a car, under a roof that keeps the parcels dry
  for (const x of [0.75, 3.35]) { pane(q, 0, 2, x, 0, 2.4, 3, IRON); pane(q, 0, 2.02, x, 0, 2.1, 2.8, STEEL); for (let i = 1; i < 6; i++) pane(q, 0, 2.05, x, i * 0.46, 2.1, 0.06, k(STEEL, 0.72)); } for (const x of [-0.42, 2.05, 4.62]) q.box(x - 0.07, 0, 2.05, x + 0.07, 0.95, 2.35, [230, 180, 60]);
  slab(q, -0.7, 2.16, 4.8, 3.4, 3.86, 4.04, STEEL); q.quad([-0.7, 3.86, 2.16], [4.8, 3.86, 2.16], [4.8, 3.86, 3.4], [-0.7, 3.86, 3.4], k(STEEL, 0.55));
  for (const s of [2, 3]) for (const z of [-2.1, -0.5, 1.1]) tall(q, s, s === 2 ? 4.8 : -4.8, z, 1.2, 0.8, 1.7, GLOW, M); for (const x of [-3.4, -1.2, 1.2, 3.4]) tall(q, 1, -3, x, 1.2, 0.9, 1.7, GLOW, M); for (const s of [2, 3]) tall(q, s, s === 2 ? -1.5 : -4.6, -0.3, 5.1, 1.4, 1.1, GLOW, M);
  /* what blows the dust out of the store */ q.box(1.4, 4.5, -2, 2.9, 5.15, -0.8, STEEL); return q.tube([3.7, 4.4, -1.6], [3.7, 5.5, -1.6], 0.2, 0.2, 7, STEEL, 0, true);
}, () => { const q = slab(slab(g(), -4.8, -3, 4.8, 2, -1, 4.5, BRICK), -4.6, -2.2, -1.5, 1.7, 4.5, 7.2, BRICK); pane(q, 0, 1.7, -3.05, 4.72, 2.7, 1.96, W, FLAG); pane(q, 0, 1.75, -3.05, 5, 2.1, 1.4, PAPER, LIT); pane(q, 0, 2, 0, 3.3, 9.6, 0.5, W, FLAG); for (const x of [0.75, 3.35]) pane(q, 0, 2, x, 0, 2.2, 2.9, STEEL); return q; });
put(K.ZDEPOT, () => {
  const q = slab(g(), -4.5, -3.1, 4.5, 2.1, -1.6, 0.45, NIGHT); slab(q, -4.1, -2.7, 4.1, 1.7, 0.45, 4.2, BASALT);
  // the ledge, wide enough for anybody, with a horn at every corner so that nobody misses it in the dark
  slab(q, -3.7, -2.3, 3.7, 3.1, 4.2, 4.62, ASH); q.quad([-3.7, 4.2, 1.7], [3.7, 4.2, 1.7], [3.7, 4.2, 3.1], [-3.7, 4.2, 3.1], k(ASH, 0.5)); for (const x of [-3.35, 3.35]) for (const z of [-1.95, 2.75]) { const e = Math.sign(x) * 0.42, f = Math.sign(z) * 0.3; q.tube([x, 4.6, z], [x + e, 5.5, z + f], 0.17, 0.12, 5, HORN); q.tube([x + e, 5.5, z + f], [x + e * 0.6, 6.4, z + f * 0.5], 0.12, 0.012, 5, k(HORN, 1.14)); q.tube([x * 0.9, 4.6, z * 0.86], [x * 0.9, 4.86, z * 0.86], 0.13, 0.08, 5, VIOLET, GEM, true); }
  // where they shake the snow off before they come down the stairs
  slab(q, -1.5, -2.25, 1.5, -0.6, 4.62, 6.7, k(BASALT, 1.05)); slab(q, -1.7, -2.45, 1.7, -0.4, 6.7, 7, ASH); pane(q, 0, -0.6, 0, 4.62, 1.3, 1.8, HOLE); for (const s of [-1, 1]) { q.tube([s * 1.5, 7, -1.4], [s * 1.75, 7.6, -1.4], 0.14, 0.1, 5, HORN); q.tube([s * 1.75, 7.6, -1.4], [s * 1.45, 8.2, -1.4], 0.1, 0.012, 5, k(HORN, 1.14)); }
  // the cloth with the letter hangs from the ledge, the door is beside it
  q.box(-3.3, 1.35, 2.98, -0.9, 4.2, 3.05, W, FLAG); letter(q, 0, 3.05, -2.1, 2.1, 1.7, 1.15); pane(q, 0, 1.7, 1.2, 0.45, 1.9, 2.9, VIOLET, LIT); pane(q, 0, 1.73, 1.2, 0.45, 1.5, 2.7, HOLE); tall(q, 0, 1.7, 3.05, 1.5, 0.5, 1.9, VIOLET, HORN); tall(q, 0, 1.7, -2.1, 1.6, 1.8, 1.4, VIOLET, HORN);
  for (const s of [2, 3]) for (const z of [-1.7, 0.5]) tall(q, s, s === 2 ? 4.1 : -4.1, z, 1.4, 0.42, 2.1, VIOLET, HORN); for (const x of [-2.6, 0, 2.6]) tall(q, 1, -2.7, x, 1.4, 0.42, 2.1, VIOLET, HORN); for (const [e, y] of [[0.4, 0.3], [0.8, 0.15]]) slab(q, 0, 2.1 + e - 0.4, 2.4, 2.1 + e, -1.4, y, k(NIGHT, 1.1)); return q;
}, () => { const q = slab(slab(slab(slab(g(), -4.5, -3.1, 4.5, 2.1, -1, 0.45, NIGHT), -4.1, -2.7, 4.1, 1.7, 0.45, 4.2, BASALT), -3.7, -2.3, 3.7, 3.1, 4.2, 4.62, ASH), -1.5, -2.25, 1.5, -0.6, 4.62, 7, BASALT); q.quad([-3.7, 4.2, 1.7], [3.7, 4.2, 1.7], [3.7, 4.2, 3.1], [-3.7, 4.2, 3.1], k(ASH, 0.5)); q.box(-3.3, 1.35, 2.98, -0.9, 4.2, 3.05, W, FLAG); return pane(q, 0, 3.05, -2.1, 2.1, 1.7, 1.15, PAPER); });
// ---- before the door
const line = (q, x0, z0, x1, z1) => q.box(x0, 0.1, z0, x1, 0.125, z1, [240, 238, 228]);
put(K.BAY, () => { const q = slab(g(), -1.35, -2.7, 1.35, 2.7, -1.1, 0.1, ASPH); line(q, -1.35, -2.7, -1.27, 2.7); line(q, 1.27, -2.7, 1.35, 2.7); line(q, -1.27, -2.7, 1.27, -2.6); return q.box(-0.85, 0.1, -2.44, 0.85, 0.24, -2.22, CONC); }, () => slab(g(), -1.35, -2.7, 1.35, 2.7, -0.8, 0.1, ASPH));
put(K.VAN, () => {
  const q = hullOf(g(), [[-2.45, 0.97, 0.42, 2.26], [-2.3, 1, 0.4, 2.34], [0.8, 1, 0.4, 2.36], [1.62, 0.97, 0.4, 1.38], [2.3, 0.9, 0.42, 1.1], [2.42, 0.84, 0.46, 0.92]], W, ROOF); /* the windscreen */ q.quad([-0.86, 1.47, 1.6], [0.86, 1.47, 1.6], [0.88, 2.27, 0.93], [-0.88, 2.27, 0.93], PANE, LIT); q.box(-0.9, 0.42, 2.4, 0.9, 0.66, 2.5, IRON);
  for (const s of [2, 3]) { const x = s === 2 ? 1 : -1; pane(q, s, x, 0.42, 1.42, 0.72, 0.62, PANE, LIT); pane(q, s, x, -1.2, 0.72, 2.2, 0.24, W, FLAG); letter(q, s, x, -1.2, 1.2, 1.15, 0.76); pane(q, s, x, -0.04, 0.55, 0.05, 1.6, k(IRON, 0.9)); q.box(x * 1.2 - 0.1, 1.42, 0.86, x * 1.2 + 0.1, 1.74, 0.94, IRON); }
  pane(q, 1, -2.45, 0, 0.55, 0.05, 1.6, IRON); for (const x of [-0.42, 0.42]) pane(q, 1, -2.45, x, 1.45, 0.62, 0.56, PANE, LIT); for (const x of [-0.8, 0.8]) pane(q, 1, -2.45, x, 0.85, 0.16, 0.36, [220, 50, 40], LIT); for (const x of [-0.64, 0.64]) pane(q, 0, 2.42, x, 0.7, 0.3, 0.18, [255, 244, 210], LIT); for (const x of [-0.92, 0.92]) for (const z of [-1.62, 1.6]) wheel(q, x, z, 0.36, 0.2); return q;
}, () => { const q = hullOf(g(), [[-2.45, 1, 0.2, 2.34], [0.8, 1, 0.2, 2.36], [1.62, 0.97, 0.2, 1.38], [2.42, 0.86, 0.2, 1]], W, ROOF); q.quad([-0.86, 1.47, 1.6], [0.86, 1.47, 1.6], [0.88, 2.27, 0.93], [-0.88, 2.27, 0.93], PANE, LIT); for (const s of [2, 3]) pane(q, s, s === 2 ? 1 : -1, -1.2, 1.2, 1.15, 0.76, PAPER); return q; });
