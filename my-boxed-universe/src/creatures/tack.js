// A saddle for any back: a cloth, a seat of leather with a horn in front and a rest behind, two flaps, a girth and stirrups.
// Everything is laid over the relief of the beast (seat.js) and hangs on the bones that move its skin just there, so the same
// saddle fits an ibex and an elephant and goes along with every step.
import { Skin } from './skin.js';
import { buildBody } from './body.js';
import { GENOMES } from './genomes.js';
import { seatOf, trunk } from './seat.js';
export const PAD = 0.05; // metres of leather between the beast and whoever sits on it
const LEATHER = [138, 84, 46], DARK = [92, 56, 32], CLOTH = [156, 48, 44], EDGE = [226, 200, 142], IRON = [150, 154, 164];
const kept = new WeakMap();
// The seat of a species, worked out once: see seatOf. Null for whoever has no body.
export function seatFor(id) { const G = GENOMES[id]; if (!G) return null; let o = kept.get(G); if (!o) { const { skin, rig } = buildBody(G, 1); o = { ...seatOf(G, skin, rig), skin, rig, on: trunk(skin, rig) }; kept.set(G, o); } return o; }
// A line from the middle of the back down one side: points [x, y] as far apart as the skin is long, arc: metres.
function side(R, z, arc, up) { const W = Math.max(0.06, R.wide(z)), out = [[0, R.crown(z) + up]]; let l = 0, x = 0, y = out[0][1]; while (l < arc && out.length < 60) { let X = x + 0.04, t = R.roof(X, z); if (X > W * 0.98 || t === undefined || y - t > 0.16) { X = Math.max(x, Math.min(W + up, x + 0.03)); t = y - 0.05 - up; } const Y = t + up; l += Math.hypot(X - x, Y - y); x = X; y = Y; out.push([x, y]); } return out; }
// The same line at a share of its length.
const along = (L, a) => { let l = 0; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (l + d >= a) { const t = (a - l) / (d || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t]; } l += d; } return L[L.length - 1]; };
export function buildTack(id, detail = 1) {
  const o = seatFor(id), s = new Skin(), { R, y: Y, z: Z } = o, V = (x, y, z) => [x, y, Z + z, ...o.on(x, y, Z + z)], both = (f) => { f(1); f(-1); };
  // A sheet over the back. rows: places along it, cols: metres down the side, up: how far off the skin.
  const sheet = (rows, cols, up, col) => { const L = rows.map((z) => side(R, Z + z, cols[cols.length - 1], up)), P = L.map((l, i) => cols.map((a) => { const [x, y] = along(l, a); return [x, y, rows[i]]; })); both((q) => { for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < cols.length - 1; j++) { const p = (a, b) => V(q * P[a][b][0], P[a][b][1], P[a][b][2]), A = p(i, j), B = p(i, j + 1), C = p(i + 1, j + 1), D = p(i + 1, j), c = col(i, j); if (q > 0) s.quad(A, D, C, B, c).quad(A, B, C, D, c.map((v) => v * 0.6)); else s.quad(A, B, C, D, c).quad(A, D, C, B, c.map((v) => v * 0.6)); } }); };
  const cz = detail ? [-0.34, -0.29, -0.12, 0.05, 0.2, 0.25] : [-0.34, 0, 0.25], cx = detail ? [0, 0.12, 0.26, 0.4, 0.45] : [0, 0.2, 0.45]; sheet(cz, cx, 0.016, (i, j) => (detail && (i === 0 || i === cz.length - 2 || j === cx.length - 2) ? EDGE : CLOTH));
  if (detail) sheet([-0.12, 0.02, 0.15], [0.08, 0.2, 0.34], 0.034, (i, j) => (j ? DARK : LEATHER));
  // The seat itself: [along, height over the back, half width].
  const S = detail ? [[-0.27, 0.13, 0.15], [-0.22, 0.13, 0.18], [-0.13, PAD + 0.015, 0.17], [0.02, PAD, 0.13], [0.12, PAD + 0.02, 0.11], [0.17, 0.12, 0.09], [0.21, 0.12, 0.06]] : [[-0.27, 0.13, 0.16], [-0.12, PAD, 0.17], [0.12, PAD, 0.11], [0.21, 0.13, 0.07]], top = S.map(([z, h, w]) => [[0, Y + h, z], [w * 0.7, Y + h - 0.012, z], [w, Math.max(Y + h - 0.06, (R.roof(w, Z + z) ?? Y - 0.1) + 0.02), z], [w * 0.96, (R.roof(w, Z + z) ?? Y - 0.12) + 0.012, z]]);
  both((q) => { const p = (i, j) => V(q * top[i][j][0], top[i][j][1], top[i][j][2]), face = (a, b, c, d, col) => (q > 0 ? s.quad(a, b, c, d, col) : s.quad(a, d, c, b, col)); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 3; j++) face(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), j === 2 ? DARK : LEATHER); for (const [i, f] of [[0, 1], [S.length - 1, -1]]) { const e = [p(i, 0), p(i, 1), p(i, 2), p(i, 3), V(0, Y - 0.02, S[i][0])]; for (let j = 0; j < 3; j++) (q * f > 0 ? s.tri(e[4], e[j], e[j + 1], DARK) : s.tri(e[4], e[j + 1], e[j], DARK)); } });
  if (detail) s.blob([0, Y + 0.155, Z + 0.2], [0.028, 0.045, 0.028], DARK, o.on(0, Y, Z + 0.2), 0);
  // The girth goes all the way round, where the body is roundest under the seat.
  { const z = 0.06, l = side(R, Z + z, 9, 0.014), W = Math.max(0.05, R.wide(Z + z)), low = R.floor(0, Z + z) ?? Y - 0.6, ring = []; for (const [x, y] of l) { const f = R.floor(Math.min(x, W * 0.96), Z + z); if (y < Math.max(low, f ?? low) - 0.014) break; ring.push([x, y]); } for (let i = 5; i >= 0; i--) { const x = W * 0.96 * i / 5, f = R.floor(x, Z + z) ?? R.floor(x * 0.9, Z + z); if (f !== undefined && f < ring[ring.length - 1][1] + 0.02) ring.push([Math.min(x, ring[ring.length - 1][0]), f - 0.014]); } const st = detail ? 1 : 3, pts = ring.filter((_, i) => i % st === 0 || i === ring.length - 1); both((q) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], A = V(q * a[0], a[1], z - 0.035), B = V(q * a[0], a[1], z + 0.035), C = V(q * b[0], b[1], z + 0.035), D = V(q * b[0], b[1], z - 0.035); if (q > 0) s.quad(A, B, C, D, DARK); else s.quad(A, D, C, B, DARK); } }); }
  // Stirrups, just where the feet of the rider come to rest.
  both((q) => { const [ax, ay, az] = o.ankle, top0 = along(side(R, Z + 0.06, 0.3, 0.04), 0.17), z1 = az - Z + 0.03, foot = ay - 0.085, n = detail ? 6 : 2, pts = []; for (let i = 0; i <= n; i++) { const t = i / n; let x = top0[0] + (ax - top0[0]) * t; const y = top0[1] + (foot + 0.13 - top0[1]) * t, z = 0.06 + (z1 - 0.06) * t; for (let g = 0; g < 40; g++) { const r = R.roof(x, Z + z); if (r === undefined || r < y - 0.02 || x > R.wide(Z + z) + 0.03) break; x += 0.02; } pts.push([x, y, z]); } const B = o.bones, P = pts.map(([x, y, z]) => [q * x, y, Z + z]); s.tube(P, 0.011, 3, DARK, B); if (!detail) return; const [x, , z] = pts[n], c = [q * x, 0, Z + z], w = 0.062; s.tube([[c[0], foot + 0.13, c[2]], [c[0] - w, foot + 0.07, c[2]], [c[0] - w, foot, c[2]], [c[0] + w, foot, c[2]], [c[0] + w, foot + 0.07, c[2]], [c[0], foot + 0.13, c[2]]], 0.009, 3, IRON, B); });
  return s;
}
