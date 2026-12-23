// What people do to the ground: streets, yards, fields, roads. The page sends these to the workers, which paint the
// earth and leave the trees out. Six numbers each: [0 town, x, z, radius, 0, 0], [1 path, x0, z0, x1, z1, width],
// [2 field, x, z, turn, half width, half depth], [3 yard, x, z, radius, 0, 0], [4 burnt, x, z, radius, 0, 0].
import { noise2, smooth } from '../core/noise.js';
const G = 32, key = (i, j) => (i + 32768) * 65536 + (j + 32768);
export class Marks {
  constructor() { this.items = new Map(); this.grid = new Map(); this.towns = []; }
  set(id, list) { if (list && list.length) this.items.set(id, list); else this.items.delete(id); this._index(); }
  setAll(list) { for (const [id, l] of list) if (l && l.length) this.items.set(id, l); else this.items.delete(id); this._index(); }
  _index() {
    this.grid.clear(); this.towns = []; for (const l of this.items.values()) for (let q = 0; q < l.length; q += 6) {
      const m = [l[q], l[q + 1], l[q + 2], l[q + 3], l[q + 4], l[q + 5]]; if (m[0] === 0) { this.towns.push(m); continue; } const e = m[0] === 1 ? m[5] + 2 : m[0] === 2 ? Math.hypot(m[4], m[5]) + 2 : m[3] + 3, x0 = m[0] === 1 ? Math.min(m[1], m[3]) - e : m[1] - e, x1 = m[0] === 1 ? Math.max(m[1], m[3]) + e : m[1] + e, z0 = m[0] === 1 ? Math.min(m[2], m[4]) - e : m[2] - e, z1 = m[0] === 1 ? Math.max(m[2], m[4]) + e : m[2] + e; if (m[0] === 2) { m.c = Math.cos(m[3]); m.s = Math.sin(m[3]); }
      for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) { const k = key(i, j); let b = this.grid.get(k); if (!b) this.grid.set(k, (b = [])); b.push(m); }
    }
  }
  // Signed distance to the edge of a mark: negative inside.
  static dist(m, x, z) {
    if (m[0] >= 3) return Math.hypot(x - m[1], z - m[2]) - m[3]; if (m[0] === 1) { const ex = m[3] - m[1], ez = m[4] - m[2], t = Math.max(0, Math.min(1, ((x - m[1]) * ex + (z - m[2]) * ez) / (ex * ex + ez * ez + 1e-6))); return Math.hypot(x - m[1] - ex * t, z - m[2] - ez * t) - m[5] / 2; } const dx = x - m[1], dz = z - m[2]; return Math.max(Math.abs(dx * m.c + dz * m.s) - m[4], Math.abs(-dx * m.s + dz * m.c) - m[5]);
  }
  // Must a plant of this rank stay away? Higher ranks are drawn larger from afar and need more room.
  blocks(x, z, rank = 0, gap = 1.3) { if (rank >= 2) for (const t of this.towns) if (Math.hypot(x - t[1], z - t[2]) < t[3] * 0.8 + 3.2 * 2 ** rank) return true; const b = this.grid.get(key(Math.floor(x / G), Math.floor(z / G))); if (b) for (const m of b) if (m[0] !== 4 && Marks.dist(m, x, z) < gap) return true; return false; }
  // Kind and strength of the paint at a point: [kind, 0..1] or null.
  paint(x, z, c) {
    if (c > 5) { for (const t of this.towns) { const d = Math.hypot(x - t[1], z - t[2]); if (d < t[3]) return [1, 0.4 * smooth(t[3], t[3] * 0.5, d)]; } return null; }
    const b = this.grid.get(key(Math.floor(x / G), Math.floor(z / G))); if (!b) return null; let best = null; const w = noise2(77, x / 5, z / 5) * 0.7; for (const m of b) { const d = Marks.dist(m, x, z) + (m[0] === 2 ? 0 : w); if (m[0] === 2) { if (d < 0.3) return [2, 1]; continue; } if (m[0] === 4) { const v = smooth(2.5, -2.5, d) * 0.9; if (!best || v > best[1]) best = [3, v]; continue; } const v = m[0] === 1 ? smooth(1, -0.5, d) : smooth(1.6, -2.6, d) * 0.8; if (v > 0.02 && (!best || v > best[1])) best = [1, v]; } return best;
  }
}
export const YARD = { home: 4.4, fire: 7, shrine: 7.5, keep: 9.5, hall: 8, market: 5.5, store: 4.6, forge: 4.8, mill: 5, well: 3, idol: 3.2 };
export function townMarks(life, t) {
  const o = [], f = (v) => Math.round(v * 8) / 8; let far = 12; for (const b of t.b) { if (b.p <= -1 || b.t === 'dock') continue; o.push(3, f(b.x), f(b.z), YARD[b.t] || 4, 0, 0); far = Math.max(far, Math.hypot(b.x - t.x, b.z - t.z)); }
  for (const l of t.plan.streets) for (let i = 0; i < l.length - 2; i += 2) { if (Math.hypot(l[i], l[i + 1]) > far + 2) break; o.push(1, t.x + l[i], t.z + l[i + 1], t.x + l[i + 2], t.z + l[i + 3], 3); } for (const l of t.plan.streets) o.push(1, t.x, t.z, t.x + l[0], t.z + l[1], 3.4); const n = life.fields(t); for (let i = 0; i < n; i++) { const p = t.plan.plots[i]; o.push(2, t.x + p[0], t.z + p[1], p[2], 7.5, 5.5); far = Math.max(far, Math.hypot(p[0], p[1]) * 0.8); } o.push(0, t.x, t.z, Math.round(Math.min(far + 6, 64)), 0, 0); return o;
}
export function roadMarks(life, r) {
  const o = [], w = life.w, p = r.p, seed = r.a * 31 + r.b, big = Math.min(5, 1.5 + life.land.cell * 0.02), pts = []; let s = 0; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(l / 9)), nx = -(p[i + 3] - p[i + 1]) / (l || 1), nz = (p[i + 2] - p[i]) / (l || 1); for (let k = 0; k < n; k++) { const t = k / n, off = noise2(seed, (s + l * t) / 42, 0.5) * big * (i || k ? 1 : 0); pts.push([p[i] + (p[i + 2] - p[i]) * t + nx * off, p[i + 1] + (p[i + 3] - p[i + 1]) * t + nz * off]); } s += l; } pts.push([p[p.length - 2], p[p.length - 1]]);
  const wet = pts.map(([x, z]) => { const q = w.sample(x, z, 1); return q.water > q.h + 0.3; }), f = (v) => Math.round(v * 8) / 8; for (let i = 0; i < pts.length - 1; i++) if (!wet[i] && !wet[i + 1]) o.push(1, f(pts[i][0]), f(pts[i][1]), f(pts[i + 1][0]), f(pts[i + 1][1]), 2.4); return o;
}
// Where a road crosses water: [x, z, turn, length] of each bridge.
export function bridges(life, r) { const m = roadMarks(life, r), o = [], w = life.w; for (let i = 0; i < m.length - 6; i += 6) { const x = m[i + 3], z = m[i + 4], X = m[i + 7], Z = m[i + 8], l = Math.hypot(X - x, Z - z); if (l > 2 && l < 60) { const a = w.sample(x, z, 1).h, b = w.sample(X, Z, 1).h; o.push([(x + X) / 2, (z + Z) / 2, Math.atan2(-(X - x), Z - z), l + 3, Math.max(a, b)]); } } return o; }
