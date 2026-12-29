// The small stable that leans on a house: three stalls under one roof, open in front (+z), with its back to the wall. The
// peoples build it each in their own way. Same rules as models.js.
import { K } from './kinds.js';
import { put } from './modern.js';
import { ROOF, W, PLANK, BEAM, ADOBE, REED, BRICK, STONE, IRON, k, g, slab, post, round } from './parts.js';
const STRAW = [222, 188, 104], HAY = [232, 198, 104], WATER = [92, 146, 172], NIGHT = [96, 90, 106], BASALT = [116, 109, 124], ASH = [142, 134, 146], BAMBOO = [184, 168, 96], EMBER = [255, 158, 92];
// Half its width, its back and its front: read by the rules that look for a place (inside/barn.js). BOX: how wide one box of the mews is (life/mews.js).
export const WIDE = 2.75, BACK = -1.6, FRONT = 1.6, BOX = 1.84;
const box = (q, x0, y0, z0, x1, y1, z1, c, s = 0) => q.box(x0, y0, z0, x1, y1, z1, c, s);
// A board that slopes from the back (height a) to the front (height b), t thick.
const tilt = (q, x0, x1, z0, z1, a, b, t, c, s) => { const A = [x0, a, z0], B = [x1, a, z0], C = [x1, b, z1], D = [x0, b, z1], u = (p) => [p[0], p[1] - t, p[2]], e = k(c, 0.72); q.quad(D, C, B, A, c, s); q.quad(u(A), u(B), u(C), u(D), k(c, 0.5), s); q.quad(u(D), u(C), C, D, e, s); q.quad(u(B), u(A), A, B, e, s); q.quad(u(C), u(B), B, C, e, s); return q.quad(u(A), u(D), D, A, e, s); };
// What lies in every one of them: straw, hay in the rack and on a heap, a trough, and what divides the stalls.
function fill(q, rail, r = 0.05) {
  slab(q, -WIDE + 0.16, BACK + 0.16, WIDE - 0.16, 1.25, -0.6, 0.05, STRAW); for (const x of [-0.92, 0.92]) { post(q, x, 1.1, -0.4, 1.25, 0.07, rail); for (const y of [0.55, 1.02]) q.tube([x, y, BACK + 0.12], [x, y, 1.1], r, r, 4, rail); }
  round(q, 2.1, -0.95, 0.52, 0.22, 0, 0.62, 7, HAY); /* the rack on the wall */ box(q, -2.4, 1.2, BACK + 0.12, 1.4, 1.5, BACK + 0.42, HAY); for (const y of [1.12, 1.52]) q.tube([-2.5, y, BACK + 0.46], [1.5, y, BACK + 0.46], 0.04, 0.04, 4, rail);
  /* the trough outside, by the corner post */ slab(q, -WIDE - 0.02, 1.68, -1.35, 2.14, -0.5, 0.46, k(rail, 0.86)); return q.quad([-WIDE + 0.06, 0.478, 2.06], [-1.43, 0.478, 2.06], [-1.43, 0.478, 1.76], [-WIDE + 0.06, 0.478, 1.76], WATER);
}
// Three walls of boards, and the posts in front.
const walls = (q, c, d, y) => { slab(q, -WIDE, BACK, WIDE, BACK + 0.12, -1.2, y, c); for (const s of [-1, 1]) slab(q, s < 0 ? -WIDE : WIDE - d, BACK + 0.12, s < 0 ? -WIDE + d : WIDE, 0.75, -1.2, y - 0.42, k(c, 0.94)); return q; };
const far = (c, a, b) => () => tilt(slab(g(), -WIDE, BACK, WIDE, 0.75, -1, b - 0.1, c), -WIDE - 0.2, WIDE + 0.2, BACK - 0.02, FRONT + 0.4, a, b, 0.14, W, ROOF);
put(K.STABLE, () => { const q = walls(g(), PLANK, 0.12, 2.62); for (const x of [-WIDE + 0.12, 0, WIDE - 0.12]) post(q, x, FRONT - 0.12, -0.9, 2.2, 0.1, BEAM); box(q, -WIDE, 2.1, FRONT - 0.25, WIDE, 2.26, FRONT + 0.01, BEAM); for (const s of [-1, 1]) q.tube([s * (WIDE - 0.12), 1.5, FRONT - 0.12], [s * (WIDE - 0.72), 2.12, FRONT - 0.12], 0.06, 0.06, 4, BEAM); tilt(q, -WIDE - 0.25, WIDE + 0.25, BACK - 0.02, FRONT + 0.42, 3, 2.3, 0.13, W, ROOF); return fill(q, k(BEAM, 1.15)); }, far(PLANK, 3, 2.3));
put(K.STABLEMUD, () => { const q = walls(g(), ADOBE, 0.3, 2.5); for (const x of [-WIDE + 0.2, 0, WIDE - 0.2]) post(q, x, FRONT - 0.2, -0.9, 2.24, 0.12, BEAM); for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) q.tube([x, 2.42, BACK + 0.1], [x, 2.3, FRONT + 0.32], 0.07, 0.07, 5, BEAM, 0, true); tilt(q, -WIDE - 0.05, WIDE + 0.05, BACK - 0.02, FRONT + 0.2, 2.68, 2.5, 0.16, W, ROOF); return fill(q, BEAM); }, far(ADOBE, 2.68, 2.5));
put(K.STABLEREED, () => { const q = walls(g(), REED, 0.1, 2.5); for (const x of [-2.2, -1.1, 0.02, 1.1, 2.2]) q.tube([x, -0.2, BACK + 0.25], [x, 2.45, BACK + 0.25], 0.05, 0.05, 5, BAMBOO); for (const x of [-WIDE + 0.12, 0, WIDE - 0.12]) post(q, x, FRONT - 0.12, -0.9, 2.12, 0.09, BAMBOO); q.tube([-WIDE - 0.3, 2.08, FRONT - 0.12], [WIDE + 0.3, 2.08, FRONT - 0.12], 0.07, 0.07, 5, BAMBOO, 0, true); tilt(q, -WIDE - 0.42, WIDE + 0.42, BACK - 0.02, FRONT + 0.62, 3.05, 2.12, 0.24, W, ROOF); return fill(q, BAMBOO); }, far(REED, 3.05, 2.12));
put(K.ZSTABLE, () => {
  const q = walls(g(), NIGHT, 0.26, 2.66); for (const x of [-WIDE + 0.16, 0, WIDE - 0.16]) { q.tube([x, -0.9, FRONT - 0.16], [x, 2.26, FRONT - 0.16], 0.19, 0.12, 5, BASALT); } box(q, -WIDE, 2.14, FRONT - 0.37, WIDE, 2.34, FRONT + 0.02, ASH); tilt(q, -WIDE - 0.25, WIDE + 0.25, BACK - 0.02, FRONT + 0.36, 3.04, 2.4, 0.15, W, ROOF);
  for (const s of [-1, 1]) { q.tube([s * (WIDE + 0.05), 2.3, FRONT + 0.1], [s * (WIDE + 0.4), 2.95, FRONT + 0.34], 0.13, 0.09, 5, ASH); q.tube([s * (WIDE + 0.4), 2.95, FRONT + 0.34], [s * (WIDE + 0.12), 3.7, FRONT + 0.44], 0.09, 0.012, 5, k(ASH, 1.2)); } q.tube([0, 2.62, FRONT + 0.06], [0, 2.85, FRONT + 0.06], 0.07, 0.1, 5, k(EMBER, 0.82), 0.8); q.tube([0, 2.85, FRONT + 0.06], [0, 3.15, FRONT + 0.06], 0.1, 0.01, 5, EMBER, 0.8); return fill(q, k(BASALT, 0.9));
}, far(NIGHT, 3.04, 2.4));
// ---- one box of the mews. Any number of them stand side by side, so every wall between two is drawn by halves. The gate is
// not part of it: it opens and shuts (render/things.js).
//   c: the walls, d: how thick, p: posts and beams, r: how thick a post, lo and hi: the roof in front and behind, u: how thick it is
function stall(c, d, p, r, hi, lo, u, brim = 0.45, base = null) {
  const q = g(), h = BOX / 2, e = d / 2; slab(q, -h, BACK, h, BACK + d, -1.2, hi - 0.16, c); if (base) slab(q, -h, BACK - 0.03, h, BACK, -1.2, 0.55, base); for (const s of [-1, 1]) { const a = s < 0 ? -h : h - e, b = s < 0 ? -h + e : h; slab(q, a, BACK + d, b, FRONT - 0.2, -1.2, 1.42, k(c, 0.95)); slab(q, s < 0 ? -h : h - r, FRONT - 0.2, s < 0 ? -h + r : h, FRONT, -0.9, lo - 0.04, p); }
  slab(q, -h, FRONT - 0.2, h, FRONT - 0.02, lo - 0.22, lo - 0.06, p); /* half a wall under the roof keeps the wind out */ slab(q, -h + e, BACK + d, h - e, FRONT - 0.24, -0.6, 0.05, STRAW); box(q, -h + 0.2, 1.1, BACK + d, h - 0.2, 1.42, BACK + d + 0.3, HAY); for (const y of [1.02, 1.44]) q.tube([-h + e, y, BACK + d + 0.33], [h - e, y, BACK + d + 0.33], 0.035, 0.035, 4, p); /* what it drinks */ round(q, h - 0.36, BACK + d + 0.62, 0.17, 0.21, 0.05, 0.42, 7, k(p, 1.2), 0, false); q.quad([h - 0.51, 0.36, BACK + d + 0.77], [h - 0.21, 0.36, BACK + d + 0.77], [h - 0.21, 0.36, BACK + d + 0.47], [h - 0.51, 0.36, BACK + d + 0.47], WATER);
  /* a hook, and what is put on a horse before it goes */ q.tube([-h + e, 1.62, 0.5], [-h + e + 0.2, 1.66, 0.5], 0.02, 0.02, 4, IRON); return tilt(q, -h - 0.16, h + 0.16, BACK - 0.12, FRONT + brim, hi, lo, u, W, ROOF);
}
const shed = (c, hi, lo) => () => tilt(slab(g(), -BOX / 2, BACK, BOX / 2, FRONT - 0.3, -1, 1.42, c), -BOX / 2 - 0.16, BOX / 2 + 0.16, BACK - 0.12, FRONT + 0.45, hi, lo, 0.14, W, ROOF);
put(K.BOXTIMBER, () => stall(PLANK, 0.12, BEAM, 0.09, 2.95, 2.4, 0.13), shed(PLANK, 2.95, 2.4));
put(K.BOXADOBE, () => { const q = stall(ADOBE, 0.24, BEAM, 0.1, 2.78, 2.52, 0.18, 0.25); for (const x of [-0.46, 0.46]) q.tube([x, 2.52, FRONT - 0.1], [x, 2.42, FRONT + 0.45], 0.055, 0.055, 5, BEAM, 0, true); return q; }, shed(ADOBE, 2.78, 2.52));
put(K.BOXREED, () => { const q = stall(REED, 0.1, BAMBOO, 0.08, 3.05, 2.32, 0.24, 0.6); for (const x of [-0.46, 0, 0.46]) q.tube([x, -0.2, BACK + 0.12], [x, 2.6, BACK + 0.12], 0.045, 0.045, 5, BAMBOO); return q; }, shed(REED, 3.05, 2.32));
put(K.BOXNEW, () => stall(BRICK, 0.2, k(IRON, 0.8), 0.07, 2.95, 2.45, 0.12, 0.45, STONE), shed(BRICK, 2.95, 2.45));
put(K.ZBOX, () => { const q = stall(NIGHT, 0.24, BASALT, 0.13, 2.96, 2.46, 0.15); for (const s of [-1, 1]) q.tube([s * BOX / 2, 2.4, FRONT + 0.2], [s * BOX / 2, 3.15, FRONT + 0.55], 0.085, 0.012, 5, k(ASH, 1.15)); return q; }, shed(NIGHT, 2.96, 2.46));
