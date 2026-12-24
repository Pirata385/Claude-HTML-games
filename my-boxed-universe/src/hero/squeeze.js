// The mind closes its hand around what it carries. A lump of rock is drawn out into a spike, a tree is pressed into a
// stake, a house crumples into a block, and whoever holds on until the end sees it burst. Shapes and numbers only.
import { clamp, lerp, smooth } from '../core/noise.js';
import { hash3 } from '../core/rng.js';
// Seconds from whole to bursting.
export const TIMES = { rock: 3.4, tree: 2.8, house: 4.4, body: 2.2 };
export const HEIR = 0.7; // how far a child of the avatar can close its hand
export class Squeeze {
  constructor(kind, most = 1) { this.kind = kind; this.most = most; this.k = 0; }
  // Returns true at the moment when nothing is left to press.
  hold(dt) { this.k = Math.min(this.most, this.k + dt / TIMES[this.kind]); return this.k >= 1; }
}
// point: how much of a spike it is, pack: how far it is crumpled, small: its size, hot: how much it glows from the pressure
export const shapeAt = (kind, k) => ({ point: kind === 'house' ? 0 : smooth(0.06, 0.4, k), pack: smooth(0.05, 0.75, k), small: 1 - 0.38 * smooth(0.4, 1, k), hot: smooth(0.62, 1, k) });
// Metres of rock that it goes through when it is thrown.
export const pierceOf = (kind, k) => (kind === 'house' || shapeAt(kind, k).point < 0.6 ? 0 : (kind === 'tree' ? 0.3 : 1) * lerp(12, 95, clamp((k - 0.28) / 0.67, 0, 1)));
const bounds = (p) => { let lo = 1e9, hi = -1e9, r = 0; for (let i = 0; i < p.length; i += 3) { lo = Math.min(lo, p[i + 1]); hi = Math.max(hi, p[i + 1]); r = Math.max(r, Math.hypot(p[i], p[i + 2])); } return { lo, hi, r, mid: (lo + hi) / 2, half: Math.max((hi - lo) / 2, 1e-3) }; };
// The corners of a shape after it was pressed that far. p: x, y, z of every corner; its length is along y, and so is the point.
export function press(kind, p, k, out = new Float32Array(p.length)) {
  if (k <= 0) { out.set(p); return out; } const B = bounds(p), S = shapeAt(kind, k);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; let X, Y, Z; if (kind === 'house') { const dx = x, dy = y - B.mid, dz = z, l = Math.hypot(dx, dy, dz) || 1, n = 0.84 + 0.32 * hash3(5, Math.round(x * 20), Math.round(y * 20), Math.round(z * 20)), R = Math.min(B.r, B.half * 1.6) * 0.42 * n; X = lerp(x, dx / l * R, S.pack); Y = lerp(y, B.mid + dy / l * R, S.pack); Z = lerp(z, dz / l * R, S.pack); }
    else { const t = (y - B.lo) / (B.hi - B.lo || 1), r = Math.hypot(x, z) || 1e-6; if (kind === 'tree') { /* the crown is folded onto the trunk, which keeps its own strength */ const q = lerp(1, Math.min(1, B.r * 0.34 * (1 - 0.86 * t) / r), S.point); X = x * q; Z = z * q; Y = y; } else { const own = Math.max(0.2, Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))) * B.r, q = Math.min(1.25, r / own), w = q * 0.27 * B.r * Math.pow(1 - t, 1.05) * Math.min(1, 0.5 + t * 3.5), m = lerp(r, w, S.point) / r; X = x * m; Z = z * m; Y = lerp(y, B.mid + (t * 2 - 0.9) * 2.35 * B.r, S.point); } const thin = 1 - 0.3 * smooth(0.4, 1, k); X *= thin; Z *= thin; }
    out[i] = X * S.small; out[i + 1] = B.mid + (Y - B.mid) * S.small; out[i + 2] = Z * S.small;
  }
  return out;
}
// One normal for every corner of every triangle, in bytes.
export function faces(p, out = new Int8Array(p.length / 3 * 4)) {
  for (let i = 0, o = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-12) { x = 0; y = 1; z = 0; } else { x /= l; y /= l; z /= l; } for (let c = 0; c < 3; c++) { out[o++] = Math.round(x * 127); out[o++] = Math.round(y * 127); out[o++] = Math.round(z * 127); out[o++] = 0; } }
  return out;
}
