// The ground under the water. Boxes of the second generation have a real sea: a shelf along the coast, a slope that falls
// away from it, a dark plain with trenches, and mountains that nearly reach the surface. It is cut after the land is
// finished and touches nothing but the sea, so the coast is the same in both generations.
import { noise2, fbm2, ridge2, clamp, smooth } from '../core/noise.js';
// How deep the sea gets at most, in metres, for each size of box; `floor` lies as far again below it as caves need.
const DEEPEST = { small: 40, medium: 55, large: 70, massive: 90, immense: 110, titanic: 130, colossal: 150 }, UNDER = 24;
export const deepestOf = (size) => DEEPEST[size] || DEEPEST.medium;
export const SUNLIT = 12, DUSKY = 30; // metres: below the first the light grows dim, below the second there is next to none
// How far each cell of the sea is from the land, in cells. Two sweeps over the map; on a round world twice, over the seam.
export function offshore(H, N, round) {
  const d = new Float32Array(N * N), R = N - 1, q = Math.SQRT2; for (let i = 0; i < d.length; i++) d[i] = H[i] > 0 ? 0 : 1e6;
  const at = round ? (x, y) => d[((y + R) % R) * N + ((x + R) % R)] : (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 1e6 : d[y * N + x]);
  for (let lap = 0; lap < (round ? 2 : 1); lap++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + q, at(x + 1, y - 1) + q); }
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + q, at(x - 1, y + 1) + q); }
  } return d;
}
// Lowers the sea in H. per: makes a noise meet itself on a round world. Returns the new floor of the world, or null without a sea.
export function sink(H, { N, side, size, freq, seed, floor, round, per }) {
  const m = side / (N - 1), d = offshore(H, N, round), far = []; for (let i = 0; i < d.length; i += 3) if (d[i] > 0 && d[i] < 1e6) far.push(d[i] * m); if (far.length < 8) return null; far.sort((a, b) => a - b);
  const share = (q) => far[Math.floor((far.length - 1) * q)], most = deepestOf(size), edge = Math.max(3 * m, Math.min(side * 0.032, share(0.42))), foot = Math.max(edge + 4 * m, Math.min(side * 0.115, share(0.86)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (!(d[i] > 0) || d[i] >= 1e6) continue; const u = x / (N - 1) * freq, v = y / (N - 1) * freq, off = d[i] * m * (1 + 0.32 * per((p, q) => noise2(seed + 91, p * 3.4, q * 3.4), u, v)), k = smooth(edge, foot, off); if (k <= 0) continue;
    const roll = clamp(0.5 + 0.9 * per((p, q) => fbm2(seed + 92, p * 2.6, q * 2.6, 3), u, v), 0, 1), rift = smooth(0.66, 0.9, per((p, q) => ridge2(seed + 93, p * 1.5, q * 1.5, 2), u, v)) * smooth(0.55, 1, k); let deep = most * lerp(0.52 + 0.3 * roll, 1, rift);
    const peak = smooth(0.34, 0.62, per((p, q) => noise2(seed + 94, p * 4.3, q * 4.3), u, v)) * smooth(0.3, 0.8, k) * (1 - rift); deep = lerp(deep, 6 + 5 * roll, peak); H[i] = Math.min(H[i], lerp(H[i], -deep, k));
  }
  if (round) { const R = N - 1; for (let y = 0; y < N; y++) H[y * N + R] = H[y * N]; for (let x = 0; x < N; x++) H[R * N + x] = H[x]; } return Math.min(floor, -(most + UNDER));
}
const lerp = (a, b, t) => a + (b - a) * t;
