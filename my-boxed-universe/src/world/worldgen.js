// Macro map of a world: plates, uplift, erosion, lakes, rivers, climate and biomes on an N x N grid.
import { seedFrom, hash2, Rng } from '../core/rng.js';
import { noise2, fbm2, ridge2, clamp, smooth } from '../core/noise.js';
import { B, BIOMES, climateBiome } from './biomes.js';
import { sink } from './seabed.js';

// 2: the sea has a shelf, a slope and a deep (seabed.js). A box keeps the generation it was made with, or its sea would
// change under what stands in it; params.gen says which one is wanted, and without a word it is the first.
export const GEN_VERSION = 2;
export const NOWATER = -1e4;
export const SIZES = [
  { id: 'small', name: 'Small', side: 512, N: 192, relief: 78, freq: 2.1, plates: 5, lakes: 2, vents: 1, note: 'A pocket valley. Loads fastest.' },
  { id: 'medium', name: 'Medium', side: 1024, N: 256, relief: 105, freq: 2.5, plates: 7, lakes: 3, vents: 1, note: 'A small country.' },
  { id: 'large', name: 'Large', side: 2048, N: 320, relief: 140, freq: 3, plates: 9, lakes: 5, vents: 2, note: 'Several regions to rule.' },
  { id: 'massive', name: 'Massive', side: 4096, N: 384, relief: 185, freq: 3.8, plates: 12, lakes: 7, vents: 3, note: 'Continents start to show.' },
  { id: 'immense', name: 'Immense', side: 8192, N: 448, relief: 240, freq: 4.6, plates: 16, lakes: 9, vents: 4, note: 'Half an hour to walk across.' },
  { id: 'titanic', name: 'Titanic', side: 16384, N: 512, relief: 310, freq: 5.6, plates: 21, lakes: 12, vents: 5, note: 'Oceans, ranges and long rivers.' },
  { id: 'colossal', name: 'Colossal', side: 32768, N: 640, relief: 400, freq: 7, plates: 28, lakes: 16, vents: 7, note: 'Two hours to walk across. Slowest to form.' },
];
// Not a map but a whole universe of them; see src/cosmos.
export const INFINITE = { id: 'infinite', name: 'Infinite', side: Infinity, note: 'Galaxies, stars and planets without end. Fly between them, land anywhere.' };
export const sizeOf = (id) => (id === 'infinite' ? INFINITE : SIZES.find((s) => s.id === id) || SIZES[0]);
export const defaultParams = () => ({ seed: 'cardboard', size: 'medium', land: 0.68, mountains: 0.5, heat: 0, rain: 0, strange: 0.25 });

const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], DD = [1, 1.4142136, 1, 1.4142136, 1, 1.4142136, 1, 1.4142136];

// Priority flood from the sea. Fills F (strictly rising inland), L (flat spill level), order (ascending) and rcv (steepest way down).
function flood(H, N, F, L, order, rcv, round) { // round: the last row and column are copies of the first and stay out of it
  const n = N * N, done = new Uint8Array(n), heapK = new Float32Array(n + 1), heapI = new Int32Array(n + 1); let size = 0, cnt = 0;
  const push = (k, i) => { let c = ++size; while (c > 1) { const p = c >> 1; if (heapK[p] <= k) break; heapK[c] = heapK[p]; heapI[c] = heapI[p]; c = p; } heapK[c] = k; heapI[c] = i; };
  const pop = () => { const top = heapI[1], k = heapK[size], i = heapI[size--]; let c = 1; for (;;) { let d = c << 1; if (d > size) break; if (d < size && heapK[d + 1] < heapK[d]) d++; if (heapK[d] >= k) break; heapK[c] = heapK[d]; heapI[c] = heapI[d]; c = d; } heapK[c] = k; heapI[c] = i; return top; };
  let any = false, low = 0; const R = N - 1, bad = round ? () => false : (X, Y) => X < 0 || Y < 0 || X >= N || Y >= N, wx = round ? (v) => (v < 0 ? v + R : v >= R ? v - R : v) : (v) => v; if (round) for (let i = 0; i < N; i++) done[i * N + R] = done[R * N + i] = 1;
  for (let i = 0; i < n; i++) { if (H[i] < H[low] && !done[i]) low = i; if (H[i] <= 0 && !done[i]) { any = true; done[i] = 1; F[i] = H[i]; L[i] = 0; rcv[i] = i; order[cnt++] = i; } }
  if (!any) { done[low] = 1; F[low] = H[low]; L[low] = H[low]; rcv[low] = low; push(F[low], low); }
  else for (let i = 0; i < n; i++) if (H[i] <= 0) {
    const x = i % N, y = (i / N) | 0; let edge = false; if (round && (x === R || y === R)) continue;
    for (let d = 0; d < 8; d += 2) { const X = wx(x + DX[d]), Y = wx(y + DY[d]); if (!bad(X, Y) && H[Y * N + X] > 0) { edge = true; break; } }
    if (edge) push(0, i);
  }
  while (size > 0) {
    const i = pop(), x = i % N, y = (i / N) | 0, base = H[i] <= 0 ? 0 : F[i]; if (H[i] > 0 || !any) order[cnt++] = i;
    for (let d = 0; d < 8; d++) {
      const X = wx(x + DX[d]), Y = wx(y + DY[d]); if (bad(X, Y)) continue; const j = Y * N + X; if (done[j]) continue;
      done[j] = 1; F[j] = Math.max(H[j], base + 0.0015 * DD[d]); L[j] = Math.max(H[j], L[i]); push(F[j], j);
    }
  }
  for (let q = 0; q < cnt; q++) {
    const i = order[q]; if (rcv[i] === i && (H[i] <= 0 || i === low)) continue; const x = i % N, y = (i / N) | 0; let best = i, bs = 0;
    for (let d = 0; d < 8; d++) { const X = wx(x + DX[d]), Y = wx(y + DY[d]); if (bad(X, Y)) continue; const j = Y * N + X, f = H[j] <= 0 ? Math.min(0, F[j]) : F[j], s = (F[i] - f) / DD[d]; if (s > bs) { bs = s; best = j; } }
    rcv[i] = best;
  }
  return cnt;
}
function quantile(a, q, step = 1) { const s = []; for (let i = 0; i < a.length; i += step) s.push(a[i]); const t = Float32Array.from(s).sort(); return t[clamp(Math.floor(q * (t.length - 1)), 0, t.length - 1)]; }
function blur(a, N, passes, round) {
  const t = new Float32Array(a.length); if (round) { const R = N - 1, w = (v) => (v + R) % R; for (let p = 0; p < passes; p++) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N; t[i + x] = (a[i + w(x - 1)] + 2 * a[i + x] + a[i + w(x + 1)]) / 4; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = (t[w(y - 1) * N + x] + 2 * t[y * N + x] + t[w(y + 1) * N + x]) / 4; } return; }
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; t[i] = (a[y * N + Math.max(0, x - 1)] + 2 * a[i] + a[y * N + Math.min(N - 1, x + 1)]) / 4; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = (t[Math.max(0, y - 1) * N + x] + 2 * t[y * N + x] + t[Math.min(N - 1, y + 1) * N + x]) / 4;
  }
}

// A world that goes round keeps its first row and column again as the last ones.
function seal(a, N) { const R = N - 1; for (let y = 0; y < N; y++) a[y * N + R] = a[y * N]; for (let x = 0; x < N; x++) a[R * N + x] = a[x]; }
// Any noise made to meet itself: near an edge it is mixed with what lies one round further.
const goRound = (freq) => { const half = (t) => { const b = 0.11, d = t < 0.5 ? t : 1 - t; return d >= b ? 0 : (t < 0.5 ? 1 : -1) * 0.5 * (1 - smooth(0, b, d)); }; return (fn, u, v, a = u, b = v) => { const p = half(u / freq), q = half(v / freq), A = p > 0 ? p : -p, C = q > 0 ? q : -q, x2 = p > 0 ? a + freq : a - freq, y2 = q > 0 ? b + freq : b - freq; let s = (1 - A) * (1 - C) * fn(a, b); if (A) s += A * (1 - C) * fn(x2, b); if (C) s += (1 - A) * C * fn(a, y2); if (A && C) s += A * C * fn(x2, y2); return s; }; };
// Soil creep: evens out steps between neighbours on dry land and leaves the coast where it is.
function settle(H, N, passes, round) {
  if (round) { const t = new Float32Array(H.length), R = N - 1; for (let p = 0; p < passes; p++) { t.set(H); for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) { const i = y * N + x; if (t[i] <= 0) continue; const l = y * N + (x + R - 1) % R, q = y * N + (x + 1) % R, u = ((y + R - 1) % R) * N, d = ((y + 1) % R) * N, X = x, Y = (x + R - 1) % R, Z = (x + 1) % R, avg = (2 * (t[l] + t[q] + t[u + X] + t[d + X]) + t[u + Y] + t[u + Z] + t[d + Y] + t[d + Z]) / 12; H[i] = Math.max(0.05, t[i] + (avg - t[i]) * 0.55); } seal(H, N); } return; }
  const t = new Float32Array(H.length);
  for (let p = 0; p < passes; p++) {
    t.set(H);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (t[i] <= 0) continue; const avg = (2 * (t[i - 1] + t[i + 1] + t[i - N] + t[i + N]) + t[i - N - 1] + t[i - N + 1] + t[i + N - 1] + t[i + N + 1]) / 12; H[i] = Math.max(0.05, t[i] + (avg - t[i]) * 0.55); }
  }
}

// The bare land before any water has run over it. Its shape does not depend on how fine the grid is.
function raise(P, Z, N, craters) {
  const { side: S, relief: R, freq } = Z, n = N * N, W = !!P.wrap, per = W ? goRound(freq) : (fn, u, v, a = u, b = v) => fn(a, b), near = W ? (d) => d - freq * Math.round(d / freq) : (d) => d;
  const s = seedFrom(P.seed), rng = new Rng(s ^ 0x51f15e), H = new Float32Array(n), U = new Float32Array(n), C = new Float32Array(n);

  // Plates: drifting Voronoi cells. Where two approach each other the ground is pushed up.
  const pl = []; for (let i = 0; i < Z.plates; i++) { let dx, dy, d; do { dx = rng.range(-1, 1); dy = rng.range(-1, 1); d = dx * dx + dy * dy; } while (d > 1 || d < 0.1); pl.push([rng.next() * freq, rng.next() * freq, dx, dy]); }
  const width = 0.16 + P.mountains * 0.2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / (N - 1) * freq, v = y / (N - 1) * freq;
    const wx = u + 0.3 * per((p, q) => fbm2(s + 11, p * 1.3, q * 1.3, 3), u, v), wy = v + 0.3 * per((p, q) => fbm2(s + 12, p * 1.3, q * 1.3, 3), u, v);
    let a = null, b = null, da = 1e9, db = 1e9; for (const q of pl) { const X = near(q[0] - wx), Y = near(q[1] - wy), d = X * X + Y * Y; if (d < da) { db = da; b = a; da = d; a = q; } else if (d < db) { db = d; b = q; } }
    const ex = W ? near(b[0] - wx) - near(a[0] - wx) : b[0] - a[0], ey = W ? near(b[1] - wy) - near(a[1] - wy) : b[1] - a[1], len = Math.sqrt(ex * ex + ey * ey) || 1, edge = (db - da) / (2 * len), conv = ((a[2] - b[2]) * ex + (a[3] - b[3]) * ey) / len, q = edge / width;
    U[i] = Math.max(0, conv + 0.15) / ((1 + q * q) * (1 + q * q));
    C[i] = per((p, w) => fbm2(s + 21, p * 0.8, w * 0.8, 5), u, v, wx, wy);
  }
  const top = Math.max(quantile(U, 0.985, 3), 0.05); for (let i = 0; i < n; i++) U[i] = Math.min(1.15, U[i] / top);
  for (let i = 0; i < n; i++) C[i] += 0.4 * U[i];
  const dry = W && P.land > 0.95, cut = quantile(C, dry ? 0 : 1 - clamp(P.land, 0.1, W ? 0.95 : 0.92)); let hi = 1e-3, lo = 1e-3; for (let i = 0; i < n; i++) { const e = C[i] - cut; if (e > hi) hi = e; if (-e > lo) lo = -e; }
  const peak = 0.35 + 0.75 * P.mountains;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / (N - 1) * freq, v = y / (N - 1) * freq, e = C[i] - cut;
    if (e > 0 || dry) {
      const t = Math.max(0, e) / hi, shore = smooth(0, 0.3, t), rd = per((p, q) => ridge2(s + 31, p * 2.6, q * 2.6, 5), u, v);
      H[i] = R * (0.02 * smooth(0, 0.05, t) + 0.12 * t + 0.07 * shore * (0.5 + per((p, q) => fbm2(s + 32, p * 3, q * 3, 4), u, v)) + peak * shore * U[i] * (0.28 + 0.85 * rd)) + (dry ? R * 0.05 + 2 : 0);
    } else { const t = -e / lo; H[i] = -R * (0.03 * smooth(0, 0.08, t) + 0.2 * t) - 0.3; }
  }
  // Stones from the sky, where no air stops them: a bowl, a raised rim and what was thrown out of it. Old ones first.
  if (craters) { const r = new Rng(s ^ 0x2c7a), m = S / (N - 1), all = []; for (let k = 0; k < 150; k++) all.push([r.range(-0.5, 0.5) * S, r.range(-0.5, 0.5) * S, S * 0.012 * Math.pow(1 / (r.next() + 0.004), 0.42)]); all.sort((a, b) => b[2] - a[2]); const list = all.slice(0, Math.round(150 * craters)); for (const [cx, cz, q] of list) { const i0 = Math.floor((cx + S / 2 - q * 2.2) / m), i1 = Math.ceil((cx + S / 2 + q * 2.2) / m), j0 = Math.floor((cz + S / 2 - q * 2.2) / m), j1 = Math.ceil((cz + S / 2 + q * 2.2) / m), M = N - 1, at = (i, j) => ((j % M) + M) % M * N + ((i % M) + M) % M, dep = Math.min(q * 0.3, R * 0.22); let sum = 0, cnt = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i * m - S / 2 - cx, j * m - S / 2 - cz) / q; if (d < 1) { sum += H[at(i, j)]; cnt++; } } const flat = cnt ? sum / cnt : 0; const did = new Set(); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i * m - S / 2 - cx, j * m - S / 2 - cz) / q, k = at(i, j); if (d >= 2.2 || did.has(k)) continue; did.add(k); if (d < 1) { const bowl = flat - dep * (1 - d * d) + dep * 0.42 * d ** 6; H[k] = H[k] * 0.12 + bowl * 0.88; } else { const f = 1 - smooth(1, 2.2, d); H[k] += (flat + dep * 0.42 - H[k]) * f * f * 0.75; } H[k] = Math.max(1.2, H[k]); } seal(H, N); } return { H, U, C, s, rng, per, dry, craters: list }; }
  return { H, U, C, s, rng, per, dry, craters: null };
}

// How warm a round world is from pole (0) to pole (1).
const polar = (P, y) => { const lat = Math.abs(y - 0.5) * 2; return P.heat * 0.9 + 0.32 - 1.3 * Math.pow(lat, 1.7) * (1 - 0.35 * Math.max(0, P.heat)); };
// Land that only some planets have: bare dust without air, ash and lava on volcanic ones, stone where nothing lives.
function foreign(b, own, t, w, odd, hr, vent) {
  if (b === B.OCEAN) return b; if (own.air === false) return B.DUST; if (own.kind === 'lava') return vent > 0.45 + 0.3 * odd || (odd > 0.36 && hr < 0.3) ? B.LAVA : odd < -0.2 ? B.BADLANDS : hr > 0.62 ? B.ALPINE : B.ASH;
  if (own.kind === 'desert' && !own.dead && [B.GRASS, B.FOREST, B.AUTUMN, B.SWAMP, B.JUNGLE, B.TAIGA, B.SAVANNA].includes(b)) return w > -0.25 && odd < 0.1 ? B.SAVANNA : odd > 0.14 ? B.BADLANDS : B.DESERT;
  if (own.kind === 'strange' && odd > -0.1 && b !== B.SNOW && b !== B.ALPINE && b !== B.BEACH) return t > 0.22 ? B.GLASS : B.GLOAM;
  if (!own.dead || b === B.SNOW || b === B.ALPINE || b === B.ASH || b === B.BEACH || b === B.DESERT || b === B.BADLANDS) return b; return t > 0.25 ? (odd > 0.1 ? B.BADLANDS : B.DESERT) : t < -0.4 ? B.SNOW : odd > 0.22 ? B.ALPINE : B.DUST;
}
// A small, quick picture of a planet for when it is far away: the same coasts, no rivers. n x n heights and colours.
export function sketchOf(params, n = 48) {
  const P = { ...defaultParams(), ...params }, Z = sizeOf(P.size), own = P.planet || {}, N = n + 1, { H, s, per } = raise(P, Z, N, own.craters || 0), h = new Float32Array(n * n), c = new Uint8Array(n * n * 3), b = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = H[y * N + x], i = y * n + x, u = x / n * Z.freq, q = y / n * Z.freq, hr = Math.max(0, v) / Z.relief, t = clamp(polar(P, y / n) + 0.5 * per((a, d) => fbm2(s + 52, a * 1.2, d * 1.2, 3), u, q) - hr * 0.85, -1, 1), w = clamp(0.85 * per((a, d) => fbm2(s + 51, a * 1.6, d * 1.6, 4), u, q) + P.rain * 0.9 + 0.05, -1, 1), odd = per((a, d) => fbm2(s + 71, a * 1.7, d * 1.7, 3), u, q); let k; if (v <= 0) k = B.OCEAN; else if (hr > 0.6 + 0.1 * t) k = t < 0.02 ? B.SNOW : B.ALPINE; else if (odd > 0.62 - 0.6 * P.strange && P.strange > 0) k = t > 0.3 ? B.GLASS : B.GLOAM; else k = climateBiome(t, w); k = own.kind ? foreign(k, own, t, w, odd, hr, 0) : k; h[i] = v; b[i] = k; const o = BIOMES[k].tones[0]; c[i * 3] = o[0]; c[i * 3 + 1] = o[1]; c[i * 3 + 2] = o[2]; }
  return { n, h, c, b, relief: Z.relief };
}

export function generateMacro(params, onStage = () => {}) {
  const P = { ...defaultParams(), ...params }, Z = sizeOf(P.size), { N, side: S, relief: R, freq } = Z, n = N * N, m = S / (N - 1), round = !!P.wrap, own = P.planet || {}, M1 = N - 1, wr = round ? (v) => (v + M1) % M1 : (v) => v, out = round ? () => false : (X, Y) => X < 0 || Y < 0 || X >= N || Y >= N;
  const { H, U, s, rng, per, dry, craters } = raise(P, Z, N, own.craters || 0), vent = new Float32Array(n), still = own.air === false;
  onStage('land', H, null);

  // Volcanoes
  const vents = []; const e0 = round ? 0.2 : 0.1, wantV = still ? 0 : own.molten ? Z.vents * 4 + 2 : Z.vents; for (let k = 0, tries = 0; k < wantV && tries < 400; tries++) { const x = Math.floor(rng.range(e0, 1 - e0) * N), y = Math.floor(rng.range(e0, 1 - e0) * N), h = H[y * N + x]; if (h < R * 0.03 || h > R * 0.5) continue; vents.push([x, y, N / freq * rng.range(0.16, 0.24), R * rng.range(0.4, 0.62)]); k++; }
  for (const [vx, vy, r, h] of vents) for (let y = Math.max(0, Math.floor(vy - r * 1.5)); y < Math.min(N, vy + r * 1.5); y++) for (let x = Math.max(0, Math.floor(vx - r * 1.5)); x < Math.min(N, vx + r * 1.5); x++) {
    const d = Math.sqrt((x - vx) * (x - vx) + (y - vy) * (y - vy)) / r * (1 + 0.55 * fbm2(s + 35, x / r * 1.6, y / r * 1.6, 3)); if (d >= 1) continue; const i = y * N + x, cone = (1 - d) * (1 - d) * (0.55 + 0.45 * (1 - d));
    if (H[i] > -R * 0.02) H[i] = Math.max(H[i], H[i] * d + h * (d < 0.13 ? 0.62 : cone / 0.71)); vent[i] = Math.max(vent[i], 1 - d);
  }

  // Erosion: rivers cut the land for several rounds (implicit stream power law), slopes are limited by talus.
  const F = new Float32Array(n), L = new Float32Array(n), order = new Int32Array(n), rcv = new Int32Array(n), A = new Float32Array(n); let cnt = 0;
  const rounds = still ? 0 : 9, k = 0.03, talus = clamp(R / S * 9, 0.75, 1.5);
  for (let it = 0; it < rounds; it++) {
    cnt = flood(H, N, F, L, order, rcv, round); A.fill(1); for (let q = cnt - 1; q >= 0; q--) { const i = order[q]; if (rcv[i] !== i) A[rcv[i]] += A[i]; }
    for (let q = 0; q < cnt; q++) {
      const i = order[q], j = rcv[i]; if (i === j || H[i] <= 0) continue; const f = k * Math.sqrt(A[i]), hj = Math.max(H[j], 0.02);
      let h = (Math.max(H[i], F[i] - 0.4) + U[i] * R * 0.012 + f * hj) / (1 + f); const dx = (i % N) !== (j % N) && ((i / N) | 0) !== ((j / N) | 0) ? 1.4142136 : 1, maxH = hj + talus * m * dx * 1.1; if (h > maxH) h = maxH; H[i] = Math.max(h, 0.05);
    }
    if (round) seal(H, N); settle(H, N, it === rounds - 1 ? 3 : 1, round);
    if (it === 3) onStage('erode', H, null);
  }
  if (still) settle(H, N, 1, round);
  // Lake basins on gentle ground
  for (let kk = 0, tries = 0; kk < (dry && !own.molten ? 0 : Z.lakes) && tries < 900; tries++) {
    const b0 = round ? 0.16 : 0.08, x = Math.floor(rng.range(b0, 1 - b0) * N), y = Math.floor(rng.range(b0, 1 - b0) * N), c = y * N + x; if (H[c] < R * 0.03 || H[c] > R * 0.35 || U[c] > 0.5) continue;
    const r = N / freq * rng.range(0.06, 0.13), dep = Math.min(R * 0.09, 3 + r * m * 0.05); kk++;
    for (let Y = Math.max(0, Math.floor(y - r)); Y < Math.min(N, y + r); Y++) for (let X = Math.max(0, Math.floor(x - r)); X < Math.min(N, x + r); X++) {
      const d = Math.sqrt((X - x) * (X - x) + (Y - y) * (Y - y)) / r + 0.25 * noise2(s + 41, X / r * 1.5, Y / r * 1.5); if (d >= 1) continue; const i = Y * N + X, g = (1 - d * d); if (H[i] > 0) H[i] = Math.max(0.3, Math.min(H[i], H[c] + dep) - dep * g * g * 1.6);
    }
  }
  cnt = flood(H, N, F, L, order, rcv, round); A.fill(1);
  const W = new Float32Array(n).fill(NOWATER);
  if (round) seal(L, N); if (!dry || own.molten) for (let i = 0; i < n; i++) if (H[i] > 0) { const d = L[i] - H[i]; if (d > 0.45) W[i] = L[i]; else if (d > 0) H[i] = L[i]; }
  const isLake = (i) => W[i] > NOWATER;

  // Climate: wind from the west carries sea air inland and drops it on rising ground.
  const T = new Float32Array(n), M = new Float32Array(n);
  for (let y = 0; y < N; y++) { let wet = 0.6; for (let lap = round ? 0 : 1; lap < 2; lap++) for (let x = 0; x < N; x++) { const i = y * N + x, h = Math.max(0, H[i]), up = x || round ? Math.max(0, h - Math.max(0, H[x ? i - 1 : i + M1 - 1])) / R : 0; if (H[i] <= 0 || isLake(i)) wet += (1 - wet) * 6 / N; const drop = wet * (1.4 / N + up * 2.2); wet = Math.max(0, wet - drop); M[i] = wet * 0.6 + drop * 9; } }
  if (round) seal(M, N); blur(M, N, 4 + (N >> 6), round); const ms = quantile(M, 0.5, 2), sp = Math.max(1e-3, quantile(M, 0.9, 2) - quantile(M, 0.1, 2));
  const hotSouth = hash2(s, 5, 5) < 0.5 ? 1 : -1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / (N - 1) * freq, v = y / (N - 1) * freq;
    M[i] = clamp((M[i] - ms) / sp * 0.7 + 0.85 * per((p, q) => fbm2(s + 51, p * 1.6, q * 1.6, 4), u, v) + P.rain * 0.9 + 0.05, -1, 1);
    T[i] = clamp((round ? polar(P, y / (N - 1)) : P.heat * 0.9 + 0.12 + hotSouth * (y / (N - 1) - 0.5) * 1.35) + 0.5 * per((p, q) => fbm2(s + 52, p * 1.2, q * 1.2, 3), u, v) - Math.max(0, H[i]) / R * 0.85, -1, 1);
  }

  // Rivers: water gathers downhill, weighted by rain.
  for (let i = 0; i < n; i++) A[i] = 0.35 + 0.65 * (M[i] + 1);
  for (let q = cnt - 1; q >= 0; q--) { const i = order[q]; if (rcv[i] !== i) A[rcv[i]] += A[i]; }
  const qMin = dry && !own.molten ? 1e12 : (own.kind === 'desert' ? 7 : 1) * 130 * Math.sqrt(N / 192) * (1 - 0.35 * P.rain), lev = new Float32Array(n), Q = new Float32Array(n);
  const wide = (i) => 0.8 * Math.sqrt(Math.sqrt(A[i] * m * m)) + 0.8;
  for (let q = 0; q < cnt; q++) {
    const i = order[q]; if (H[i] <= 0) { lev[i] = 0; continue; } if (isLake(i)) { lev[i] = L[i]; continue; }
    lev[i] = Math.max(H[i] - 0.35 - 0.05 * wide(i), lev[rcv[i]]); if (A[i] >= qMin) Q[i] = A[i];
  }
  // Smooth the path of each river, keeping joints shared.
  const px = new Float32Array(n), py = new Float32Array(n), main = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) { px[i] = i % N + (hash2(s + 61, i, 0) - 0.5) * 0.7; py[i] = ((i / N) | 0) + (hash2(s + 62, i, 0) - 0.5) * 0.7; if (Q[i] && rcv[i] !== i) { const j = rcv[i]; if (main[j] < 0 || A[main[j]] < A[i]) main[j] = i; } }
  const by = round ? (a, i, j) => a[j] + M1 * Math.round((a[i] - a[j]) / M1) : (a, i, j) => a[j];
  for (let p = 0; p < 3; p++) for (let q = 0; q < cnt; q++) { const i = order[q]; if (!Q[i]) continue; const j = rcv[i], k2 = main[i]; if (k2 >= 0) { px[i] = 0.5 * px[i] + 0.25 * (by(px, i, j) + by(px, i, k2)); py[i] = 0.5 * py[i] + 0.25 * (by(py, i, j) + by(py, i, k2)); } }
  const seg = [], from = [], to = [], half = S / 2;
  for (let q = 0; q < cnt; q++) { const i = order[q]; if (!Q[i]) continue; const j = rcv[i]; if (j === i) continue; seg.push(px[i] * m - half, py[i] * m - half, lev[i], by(px, i, j) * m - half, by(py, i, j) * m - half, lev[j], wide(i) / 2, wide(j) / 2); from.push(i); to.push(j); }
  const riv = { n: from.length, data: Float32Array.from(seg), from: Int32Array.from(from), to: Int32Array.from(to), qMin };

  // Biomes
  const Bm = new Uint8Array(n), rug = new Uint8Array(n);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, h = H[i], u = x / (N - 1) * freq, v = y / (N - 1) * freq, sx = round ? H[y * N + wr(x + 1)] - H[y * N + wr(x - 1)] : H[y * N + Math.min(N - 1, x + 1)] - H[y * N + Math.max(0, x - 1)], sy = round ? H[wr(y + 1) * N + x] - H[wr(y - 1) * N + x] : H[Math.min(N - 1, y + 1) * N + x] - H[Math.max(0, y - 1) * N + x], slope = Math.sqrt(sx * sx + sy * sy) / (2 * m);
    rug[i] = clamp(Math.round((0.75 * U[i] * smooth(0.12, 0.5, h / R) + 0.5 * smooth(0.25, 0.9, slope)) * 255), 0, 255);
    let b, odd = 0; const t = T[i], w = M[i], hr = h / R;
    if (h <= 0) b = B.OCEAN;
    else {
      let sea = false; if (h < 1.4 + R * 0.012) for (let d = 0; d < 8 && !sea; d++) { const X = wr(x + DX[d] * 2), Y = wr(y + DY[d] * 2); if (!out(X, Y) && H[Y * N + X] <= 0) sea = true; }
      odd = per((p, q) => fbm2(s + 71, p * 1.7, q * 1.7, 3), u, v);
      if (vent[i] > 0.4 + 0.5 * odd) b = B.ASH;
      else if (hr > 0.6 + 0.1 * t || (slope > 0.85 && hr > 0.2)) b = t < 0.02 && hr > 0.42 ? B.SNOW : B.ALPINE;
      else if (sea && t > -0.45) b = B.BEACH;
      else if (odd > 0.62 - 0.6 * P.strange && P.strange > 0) b = t > 0.3 ? B.GLASS : B.GLOAM;
      else if (t < -0.5) b = B.SNOW;
      else if (t < -0.22) b = w > -0.12 ? B.TAIGA : B.TUNDRA;
      else if (t < 0.36) b = w > 0.5 && slope < 0.12 && hr < 0.16 ? B.SWAMP : w > 0.02 ? (per((p, q) => fbm2(s + 72, p * 2.1, q * 2.1, 2), u, v) > 0.16 && t < 0.24 ? B.AUTUMN : B.FOREST) : B.GRASS;
      else b = w < -0.2 ? (per((p, q) => fbm2(s + 73, p * 2, q * 2, 2), u, v) > 0.12 ? B.BADLANDS : B.DESERT) : w < 0.18 ? B.SAVANNA : B.JUNGLE;
    }
    Bm[i] = own.kind ? foreign(b, own, t, w, odd, hr, vent[i]) : b;
  }
  // The deep comes last: nothing above has asked how far down the sea goes, so the land is the same in every generation.
  const gen = P.gen > 1 ? 2 : 1, shallow = -(24 + 0.3 * R), down = gen > 1 && !dry && !own.molten && own.kind !== 'lava' ? sink(H, { N, side: S, size: P.size, freq, seed: s, floor: shallow, round, per }) : null;
  if (down) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (H[i] <= 0) rug[i] = clamp(Math.round(0.42 * smooth(0.3, 1, Math.hypot(H[i + 1] - H[i - 1], H[i + N] - H[i - N]) / (2 * m)) * 255), 0, 255); }
  // Drop single-cell specks, then spread lake levels one cell outwards so shores meet the water.
  const old = Bm.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; let same = 0; for (let d = 0; d < 8; d++) if (old[i + DY[d] * N + DX[d]] === old[i]) same++; if (same < 2 && old[i] !== B.OCEAN && old[i + 1] !== B.OCEAN) Bm[i] = old[i + 1]; }
  const Wd = W.slice(); for (let r = 0; r < 2; r++) { const cp = Wd.slice(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (cp[i] > NOWATER || H[i] <= 0) continue; for (let d = 0; d < 8; d++) { const X = wr(x + DX[d]), Y = wr(y + DY[d]); if (out(X, Y)) continue; const l = cp[Y * N + X]; if (l > NOWATER && l > Wd[i]) Wd[i] = l; } } }
  if (round) for (const a of [Bm, rug, Wd, T, M, H, lev, Q]) seal(a, N);
  const Ti = new Int8Array(n), Mi = new Int8Array(n); for (let i = 0; i < n; i++) { Ti[i] = T[i] * 127; Mi[i] = M[i] * 127; }
  const macro = { version: gen, params: P, N, side: S, relief: R, cell: m, seed: s, floor: down || shallow, H, B: Bm, W: Wd, rug, T: Ti, M: Mi, riv, Q, lev, ...(round ? { wrap: true, dry, craters } : {}) };
  onStage('done', H, Bm);
  return macro;
}
