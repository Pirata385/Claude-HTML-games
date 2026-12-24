// Street lamps: along the streets and avenues of towns with gas or electric light, now on one side, now on the other.
import { STEAM } from './eras.js';
import { rails } from './races.js';
import { roomAt } from './traffic.js';
const kept = new WeakMap(), GAP = 21;
export function lampsOf(life, t) {
  const k = life.realm(t.k); if (!t.b || !t.plan || !k || k.era < STEAM || !rails(t.cul)) return []; const was = kept.get(t); if (was && was.v === t.v) return was.l; const w = life.w, o = []; let far = 14; for (const b of t.b) if (b.p > 0 && b.t !== 'airport' && b.t !== 'dock') far = Math.max(far, Math.hypot(b.x - t.x, b.z - t.z));
  const put = (x, z, nx, nz, e, wide) => { for (const s of [e, -e]) { const X = t.x + x + nx * s * wide, Z = t.z + z + nz * s * wide; if (o.some((q) => Math.hypot(q[0] - X, q[1] - Z) < 11) || !roomAt(life, t, X, Z, 0.45)) continue; const g = w.sample(X, Z, 1); if (g.water > g.h || w.open(X, Z)) continue; o.push([Math.round(X * 10) / 10, Math.round(Z * 10) / 10, Math.atan2(-(-nx * s), -nz * s)]); return; } };
  const lines = [...t.plan.streets.map((l) => [l, 2.2]), ...(t.far ? t.far.r.map((l) => [l, 2.9]) : [])]; for (const [l, wide] of lines) { let s = GAP * 0.4, e = 1; for (let i = 0; i < l.length - 2 && o.length < 64; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], d = Math.hypot(dx, dz) || 1; while (s < d) { const x = l[i] + dx * s / d, z = l[i + 1] + dz * s / d; s += GAP; if (Math.hypot(x, z) > far + 4) continue; put(x, z, -dz / d, dx / d, (e = -e), wide); } s -= d; } } kept.set(t, { v: t.v, l: o }); return o;
}
