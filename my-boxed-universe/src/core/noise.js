// Gradient noise on integer hashes. Only + - * / are used, so results match across engines.
import { hashInt } from './rng.js';
const G2 = [1, 0, 0.9238795, 0.3826834, 0.7071068, 0.7071068, 0.3826834, 0.9238795, 0, 1, -0.3826834, 0.9238795, -0.7071068, 0.7071068, -0.9238795, 0.3826834,
  -1, 0, -0.9238795, -0.3826834, -0.7071068, -0.7071068, -0.3826834, -0.9238795, 0, -1, 0.3826834, -0.9238795, 0.7071068, -0.7071068, 0.9238795, -0.3826834];
const G3 = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 1, 1, 0, 0, -1, 1, -1, 1, 0, 0, -1, -1];

function h2(s, x, y) { // short hash for the lattice
  let h = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ s;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0;
}
export function noise2(s, x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  let g = (h2(s, X, Y) & 15) << 1; const a = G2[g] * fx + G2[g + 1] * fy;
  g = (h2(s, X + 1, Y) & 15) << 1; const b = G2[g] * (fx - 1) + G2[g + 1] * fy;
  g = (h2(s, X, Y + 1) & 15) << 1; const c = G2[g] * fx + G2[g + 1] * (fy - 1);
  g = (h2(s, X + 1, Y + 1) & 15) << 1; const d = G2[g] * (fx - 1) + G2[g + 1] * (fy - 1);
  return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 1.45;
}
export function noise3(s, x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  let r0 = 0, r1 = 0;
  for (let k = 0; k < 2; k++) {
    const sz = h2(s, Z + k, 0x3779), dz = fz - k;
    let g = (h2(sz, X, Y) & 15) * 3; const a = G3[g] * fx + G3[g + 1] * fy + G3[g + 2] * dz;
    g = (h2(sz, X + 1, Y) & 15) * 3; const b = G3[g] * (fx - 1) + G3[g + 1] * fy + G3[g + 2] * dz;
    g = (h2(sz, X, Y + 1) & 15) * 3; const c = G3[g] * fx + G3[g + 1] * (fy - 1) + G3[g + 2] * dz;
    g = (h2(sz, X + 1, Y + 1) & 15) * 3; const d = G3[g] * (fx - 1) + G3[g + 1] * (fy - 1) + G3[g + 2] * dz;
    const e = a + (b - a) * u, f = c + (d - c) * u, r = e + (f - e) * v; if (k) r1 = r; else r0 = r;
  }
  return r0 + (r1 - r0) * w;
}
export function fbm2(s, x, y, oct, gain = 0.5) {
  let a = 1, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * noise2((s + Math.imul(i, 7919)) | 0, x, y); n += a; a *= gain; x = x * 2 + 17.3; y = y * 2 - 9.7; } return sum / n;
}
export function ridge2(s, x, y, oct) {
  let a = 1, sum = 0, n = 0, prev = 1;
  for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(noise2((s + Math.imul(i, 6151)) | 0, x, y)) * 1.5; if (v < 0) v = 0; v *= v; sum += a * v * prev; n += a; prev = v; a *= 0.5; x = x * 2 + 5.1; y = y * 2 + 11.9; } return sum / n;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
