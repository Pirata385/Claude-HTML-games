// Where a town puts its streets, houses and fields. Everything is relative to the town's centre and rounded, so that it
// can be stored. A slot is [dx, dz, turn]; turn makes the door (local +z) look at the street.
import { Rng } from '../core/rng.js';
export const face = (dx, dz) => Math.atan2(-dx, dz);
const q = (v) => Math.round(v * 8) / 8, turn = (a) => Math.round(a * 100) / 100;
// posts: they build on posts, which stand on uneven ground as well, so the search for places goes on for longer.
export function planTown(world, cx, cz, seed, posts = false) {
  const r = new Rng(seed), lim = world.inner - 6, dry = (x, z) => { if (Math.abs(x) > lim || Math.abs(z) > lim) return null; const s = world.sample(x, z, 1), h = s.h; return h < s.water + 0.45 || world.open(x, z) || (world.deep && world.deep.gate(x, z, 16)) ? null : h; };
  // Height difference over a square footprint, or null when any of it is wet.
  const spread = (x, z, e) => { let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0.6], [0.6, 0], [0, -0.6], [-0.6, 0]]) { const h = dry(cx + x + a * e, cz + z + b * e); if (h === null) return 99; if (h < lo) lo = h; if (h > hi) hi = h; } return hi - lo; };
  const base = r.next() * 6.283, n = 3 + r.int(3), streets = [], slots = [], big = [], plots = [];
  for (let s = 0; s < n; s++) {
    let a = base + s / n * 6.283 + r.range(-0.3, 0.3), x = Math.cos(a) * 6, z = Math.sin(a) * 6, h = dry(cx + x, cz + z), bend = r.range(-0.07, 0.07); const line = [q(x), q(z)], len = r.range(44, 78); if (h === null) continue;
    for (let d = 6; d < len; d += 5) { let best = null, cost = 1e9; for (const t of [0, 0.3, -0.3, 0.65, -0.65]) { const A = a + bend + t, X = x + Math.cos(A) * 5, Z = z + Math.sin(A) * 5, H = dry(cx + X, cz + Z); if (H === null) continue; const c = Math.abs(H - h) / 5 * 3 + Math.abs(t) * 0.5; if (Math.abs(H - h) < 2.6 && c < cost) { cost = c; best = [X, Z, A, H]; } } if (!best) break; [x, z, a, h] = best; line.push(q(x), q(z)); }
    if (line.length >= 6) streets.push(line);
  }
  const onStreet = (x, z, d) => streets.some((l) => { for (let i = 0; i < l.length; i += 2) if ((l[i] - x) ** 2 + (l[i + 1] - z) ** 2 < d * d) return true; return false; }), far = (list, x, z, d) => list.every((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 >= d * d);
  for (let i = 0; i < 40 && big.length < 3; i++) { const a = base + 0.5 + i * 2.4, d = 17 + (i % 9) * 1.6, x = q(Math.cos(a) * d), z = q(Math.sin(a) * d); if (spread(x, z, 6.5) < 2.4 + i * 0.03 && far(big, x, z, 17) && !onStreet(x, z, 8.2)) big.push([x, z, turn(face(-x, -z))]); }
  const tryHouse = (x, z, a, slack) => { x = q(x); z = q(z); if (x * x + z * z < 81 || spread(x, z, 3.2) > slack || !far(slots, x, z, 7.7) || !far(big, x, z, 12) || onStreet(x, z, 5)) return false; slots.push([x, z, turn(a)]); return true; };
  for (const row of [7.3, 15.8]) for (const l of streets) for (let i = 2; i < l.length - 2; i += 2) for (const side of [1, -1]) { const tx = l[i + 2] - l[i - 2], tz = l[i + 3] - l[i - 1], k = 1 / (Math.hypot(tx, tz) || 1), nx = -tz * k * side, nz = tx * k * side, o = row + r.range(-0.5, 2.6); if (r.next() < (row > 8 ? 0.45 : 0.16)) continue; tryHouse(l[i] + nx * o, l[i + 1] + nz * o, face(-nx, -nz) + r.range(-0.26, 0.26), 1.9); }
  for (let i = 0; i < 260 && slots.length < (posts ? 30 : 10); i++) { const a = i * 2.39996, d = 10 + Math.sqrt(i) * 4.2, x = Math.cos(a) * d, z = Math.sin(a) * d; tryHouse(x, z, face(-x, -z) + r.range(-0.3, 0.3), posts && slots.length >= 10 ? 2.9 : 2.2 + i * 0.008); }
  slots.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]); if (slots.length > 56) slots.length = 56;
  for (let i = 0; i < 240 && plots.length < 10; i++) { const a = i * 2.39996 + base, d = 26 + Math.sqrt(i) * 4.6, x = q(Math.cos(a) * d), z = q(Math.sin(a) * d), t = turn(base + (r.next() < 0.5 ? 0 : 1.571) + r.range(-0.08, 0.08)); if (spread(x, z, 6) < 1.7 && far(plots, x, z, 17) && far(slots, x, z, 13) && far(big, x, z, 18) && !onStreet(x, z, 9)) plots.push([x, z, t]); }
  // Nearest shore with real water beyond it.
  let dock = null, near = 82; for (let k = 0; k < 28; k++) { const a = base + k / 28 * 6.283, c = Math.cos(a), s = Math.sin(a); for (let d = 14; d < near; d += 2) { if (dry(cx + c * d, cz + s * d) !== null) continue; const deep = (e) => { const S = world.sample(cx + c * (d + e), cz + s * (d + e), 1); return S.water > S.h + 0.7; }; if (Math.abs(cx + c * (d + 18)) < world.inner && Math.abs(cz + s * (d + 18)) < world.inner && deep(5) && deep(10) && deep(17)) { near = d; dock = [q(c * (d - 1)), q(s * (d - 1)), turn(face(c, s))]; } break; } }
  return { streets, slots, big, plots, dock };
}
// The most level place left for something of radius e around a town whose ground is steep, or null.
export function ledge(world, t, e, gap) {
  const lim = world.inner - 8; let best = null, m = 4.6; for (let i = 0; i < 90; i++) { const a = i * 2.39996 + (t.seed % 7), d = 13 + (i % 15) * 2, X = Math.cos(a) * d, Z = Math.sin(a) * d; if (Math.abs(t.x + X) > lim || Math.abs(t.z + Z) > lim || t.b.some((b) => Math.hypot(b.x - t.x - X, b.z - t.z - Z) < gap)) continue; let lo = 1e9, hi = -1e9; for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const x = t.x + X + p * e, z = t.z + Z + q * e, s = world.sample(x, z, 1); if (s.h < s.water + 0.45 || world.open(x, z)) { lo = -1e9; break; } lo = Math.min(lo, s.h); hi = Math.max(hi, s.h); } const c = hi - lo + d * 0.02; if (c < m) { m = c; best = [q(X), q(Z), turn(face(-X, -Z))]; } } return best;
}
// How level and dry the ground is around a point: 0 (useless) to 1.
export function flatness(world, x, z, r = 30) { let ok = 0, n = 0; const c = world.sample(x, z, 1), h0 = c.h; if (c.h < c.water + 0.6) return 0; for (const [d, k] of [[0.35, 6], [0.7, 8], [1, 10]]) for (let i = 0; i < k; i++) { const a = i / k * 6.283 + d * 3, X = x + Math.cos(a) * r * d, Z = z + Math.sin(a) * r * d, s = world.sample(X, Z, 1); n++; if (s.h > s.water + 0.5 && Math.abs(s.h - h0) < 1.2 + r * d * 0.16 && !world.open(X, Z) && Math.abs(X) < world.inner - 8 && Math.abs(Z) < world.inner - 8) ok++; } return ok / n; }
