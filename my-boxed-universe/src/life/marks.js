// What people do to the ground: streets, yards, fields, roads. The page sends these to the workers, which paint the
// earth and leave the trees out. Six numbers each: [0 town, x, z, radius, 0, 0], [1 path, x0, z0, x1, z1, width],
// [2 field, x, z, turn, half width, half depth], [3 yard, x, z, radius, 0, 0], [4 burnt, x, z, radius, 0, 0].
import { noise2, smooth } from '../core/noise.js';
import { planWith } from './lots.js';
import { ringOf } from './ring.js';
import { STEAM, MODERN } from './eras.js';
import { rails } from './races.js';
import { standing } from './honour.js';
import { STRIP, PORT } from './district.js';
const G = 32, key = (i, j) => (i + 32768) * 65536 + (j + 32768);
export class Marks {
  constructor() { this.items = new Map(); this.grid = new Map(); this.towns = []; }
  set(id, list) { if (list && list.length) this.items.set(id, list); else this.items.delete(id); this._index(); }
  setAll(list) { for (const [id, l] of list) if (l && l.length) this.items.set(id, l); else this.items.delete(id); this._index(); }
  _index() {
    this.grid.clear(); this.towns = []; for (const l of this.items.values()) for (let q = 0; q < l.length; q += 6) {
      const m = [l[q], l[q + 1], l[q + 2], l[q + 3], l[q + 4], l[q + 5]]; if (m[0] === 1 && m[5] >= 100) { m.top = Math.floor(m[5] / 100); m[5] %= 100; } if (m[0] === 0) { this.towns.push(m); continue; } const e = m[0] === 1 ? m[5] + 2 : m[0] === 2 ? Math.hypot(m[4], m[5]) + 2 : m[3] + 3, x0 = m[0] === 1 ? Math.min(m[1], m[3]) - e : m[1] - e, x1 = m[0] === 1 ? Math.max(m[1], m[3]) + e : m[1] + e, z0 = m[0] === 1 ? Math.min(m[2], m[4]) - e : m[2] - e, z1 = m[0] === 1 ? Math.max(m[2], m[4]) + e : m[2] + e; if (m[0] === 2) { m.c = Math.cos(m[3]); m.s = Math.sin(m[3]); }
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
    const b = this.grid.get(key(Math.floor(x / G), Math.floor(z / G))); if (!b) return null; let best = null; const w = noise2(77, x / 5, z / 5) * 0.7; for (const m of b) { const d = Marks.dist(m, x, z) + (m[0] === 2 ? 0 : w); if (m[0] === 2) { if (d < 0.3) return [2, 1]; continue; } if (m[0] === 4) { const v = smooth(2.5, -2.5, d) * 0.9; if (!best || v > best[1]) best = [3, v]; continue; } const v = m[0] === 1 ? smooth(1, -0.5, d) : smooth(1.6, -2.6, d) * 0.8; if (m[0] === 3 && m[4]) { if (d - w < 0.2 && !(best && best[0] > 4)) best = [4, 0.9]; continue; } /* pavement around the houses of the new ages */ if (m.top) { if (d - w < 0.35 && (!best || best[0] < 3 + m.top)) best = [3 + m.top, 1]; continue; } /* paving has a clean edge */ if (v > 0.02 && !(best && best[0] > 3) && (!best || v > best[1])) best = [1, v]; } return best;
  }
}
export const YARD = { home: 4.4, fire: 7, shrine: 7.5, keep: 9.5, hall: 8, market: 5.5, shipyard: 7, store: 4.6, forge: 4.8, mill: 5, well: 3, idol: 3.2, factory: 10.5, station: 9, school: 9.5, office: 9.5, hospital: 9.5, power: 10.5, airport: 12, library: 6.6, academy: 7, statue: 1.6, stable: 3.4, box: 2.3 };
export function townMarks(life, t) {
  const o = [], f = (v) => Math.round(v * 8) / 8, era = life.realm ? (life.realm(t.k) || { era: 0 }).era : 0, S = era >= MODERN && rails(t.cul) ? 200 : era >= STEAM ? 100 : 0, F = era >= STEAM ? t.far : null; let far = 12; for (const b of standing(t)) { if (b.p <= -1 || b.t === 'dock') continue; o.push(3, f(b.x), f(b.z), YARD[b.t] || 4, S && b.t !== 'airport' ? 1 : 0, 0); if (b.t === 'box') o.push(3, f(b.x - Math.sin(b.r) * 3.6), f(b.z + Math.cos(b.r) * 3.6), 2.6, 0, 0); /* nothing may grow where the horses come out */ far = Math.max(far, Math.hypot(b.x - t.x, b.z - t.z)); }
  for (const l of t.plan.streets) for (let i = 0; i < l.length - 2; i += 2) { if (Math.hypot(l[i], l[i + 1]) > far + 2) break; o.push(1, t.x + l[i], t.z + l[i + 1], t.x + l[i + 2], t.z + l[i + 3], 3 + S); } for (const l of t.plan.streets) o.push(1, t.x, t.z, t.x + l[0], t.z + l[1], 3.4 + S); if (F && far > 40) for (const l of F.r) for (let i = 0; i < l.length - 2; i += 2) { const a = Math.hypot(l[i], l[i + 1]); if (a > far + 14) continue; o.push(1, f(t.x + l[i]), f(t.z + l[i + 1]), f(t.x + l[i + 2]), f(t.z + l[i + 3]), 4.4 + S); } if (F && F.strip && t.b.some((b) => b.t === 'airport' && b.p > 0)) { const [x, z, r] = F.strip, c = Math.cos(r) * STRIP[0], s = Math.sin(r) * STRIP[0]; o.push(1, f(t.x + x - c), f(t.z + z - s), f(t.x + x + c), f(t.z + z + s), 212); o.push(1, f(t.x + x), f(t.z + z), f(t.x + x - Math.sin(r) * 17), f(t.z + z + Math.cos(r) * 17), 216); } if (F && F.quay && t.b.some((b) => b.s === PORT && b.p > 0)) { const l = [F.port[0], F.port[1], ...F.quay]; for (let i = 0; i < l.length - 2; i += 2) o.push(1, f(t.x + l[i]), f(t.z + l[i + 1]), f(t.x + l[i + 2]), f(t.z + l[i + 3]), 3.4 + S); } else if (t.haven && t.haven.q && t.b.some((b) => b.s === PORT && b.p > 0)) { const l = [t.haven.p[0], t.haven.p[1], ...t.haven.q]; for (let i = 0; i < l.length - 2; i += 2) o.push(1, f(t.x + l[i]), f(t.z + l[i + 1]), f(t.x + l[i + 2]), f(t.z + l[i + 3]), 3.2 + S); } const n = life.fields(t); for (let i = 0; i < n; i++) { const p = t.plan.plots[i]; o.push(2, t.x + p[0], t.z + p[1], p[2], 7.5, 5.5); far = Math.max(far, Math.hypot(p[0], p[1]) * 0.8); } const W = ringOf(life, t); if (W) for (const q of W.pieces) o.push(1, f(q.a[0]), f(q.a[1]), f(q.b[0]), f(q.b[1]), 1.2); o.push(0, t.x, t.z, Math.round(Math.min(far + 6, F ? 96 : 64)), 0, 0); return o;
}
// The line of a road, point by point. It leaves a town by one of its streets instead of through its houses.
export function roadLine(life, r) {
  if (r.line) return r.line; const ends = [r.a, r.b].map((id) => life.towns.find((t) => t.id === id)); let l = wind(life, r); if (ends[0]) l = joined(life, ends[0], l); if (ends[1]) l = joined(life, ends[1], l.slice().reverse()).reverse(); Object.defineProperty(r, 'line', { value: l, enumerable: false, configurable: true, writable: true }); return l;
}
// The same from the middle of one town to the middle of the other, along the streets.
export function wholeLine(life, r) {
  const l = roadLine(life, r), leg = (id, e) => { const t = life.towns.find((q) => q.id === id), P = t && life.planOf(t); if (!P) return []; const s = P.streets.find((q) => Math.hypot(t.x + q[q.length - 2] - e[0], t.z + q[q.length - 1] - e[1]) < 0.1); if (!s) return []; const o = [[t.x + s[0], t.z + s[1]]]; for (let i = 2; i < s.length - 2; i += 2) o.push([t.x + s[i], t.z + s[i + 1]]); return o; }; return [...leg(r.a, l[0]), ...l, ...leg(r.b, l[l.length - 1]).reverse()];
}
function joined(life, t, l) {
  const P = planWith(t, life.planOf(t)); if (!P || !P.streets.length) return l; const rim = 20 + Math.max(20, ...P.slots.map((s) => Math.hypot(s[0], s[1]))); let best = null, m = 1e9, i = 0; l.forEach((p, k) => { if (k < l.length - 1 && Math.hypot(p[0] - t.x, p[1] - t.z) < rim) i = k + 1; }); const q = l[i]; for (const s of P.streets) { const e = [t.x + s[s.length - 2], t.z + s[s.length - 1]], d = Math.hypot(q[0] - e[0], q[1] - e[1]), out = Math.hypot(e[0] - t.x, e[1] - t.z) || 1; let v = d * (1.6 - 0.6 * ((q[0] - e[0]) * (e[0] - t.x) + (q[1] - e[1]) * (e[1] - t.z)) / (d * out || 1)); const n = Math.ceil(d / 3); for (let k = 0; k <= n; k++) { const x = e[0] + (q[0] - e[0]) * k / n, z = e[1] + (q[1] - e[1]) * k / n; if (P.slots.some((o) => Math.hypot(t.x + o[0] - x, t.z + o[1] - z) < 6) || P.big.some((o) => Math.hypot(t.x + o[0] - x, t.z + o[1] - z) < 10)) v += 40; if (hollow(life.w, x, z)) v += 8; } if (v < m) { m = v; best = [e, d]; } }
  const [e, d] = best, n = Math.max(1, Math.ceil(d / 9)), o = []; for (let k = 0; k < n; k++) o.push([e[0] + (q[0] - e[0]) * k / n, e[1] + (q[1] - e[1]) * k / n]); return o.concat(l.slice(i));
}
// Water, or the mouth of a cave.
const hollow = (w, x, z) => { const s = w.sample(x, z, 1); return s.water > s.h + 0.3 || w.open(x, z); };
function wind(life, r) {
  const p = r.p, seed = r.a * 31 + r.b, big = Math.min(5, 1.5 + life.land.cell * 0.02), pts = []; let s = 0; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(l / 9)), nx = -(p[i + 3] - p[i + 1]) / (l || 1), nz = (p[i + 2] - p[i]) / (l || 1); for (let k = 0; k < n; k++) { const t = k / n, off = noise2(seed, (s + l * t) / 42, 0.5) * big * (i || k ? 1 : 0); pts.push([p[i] + (p[i + 2] - p[i]) * t + nx * off, p[i + 1] + (p[i + 3] - p[i + 1]) * t + nz * off]); } s += l; } pts.push([p[p.length - 2], p[p.length - 1]]); return pts;
}
// A road is trodden earth where the ground holds, and a bridge from bank to bank where it does not.
function parts(life, r) {
  const w = life.w, l = roadLine(life, r), at = [], earth = [], spans = []; for (let i = 0; i < l.length - 1; i++) { const [x, z] = l[i], [X, Z] = l[i + 1], n = Math.max(1, Math.round(Math.hypot(X - x, Z - z) / 1.2)); for (let k = 0; k < n; k++) at.push([x + (X - x) * k / n, z + (Z - z) * k / n]); } at.push(l[l.length - 1]); const gone = at.map((q) => hollow(w, ...q)); let last = -9; gone.forEach((g, i) => { if (!g) return; if (i - last > 1 && i - last <= 4) for (let k = last + 1; k < i; k++) gone[k] = true; last = i; });
  for (let i = 0; i < at.length;) { let j = i; while (j < at.length && gone[j] === gone[i]) j++; if (!gone[i]) { for (let k = i; k < j - 1; k += 6) earth.push([at[k], at[Math.min(j - 1, k + 6)]]); } else if (i > 0 && j < at.length) { const a = at[Math.max(0, i - 2)], b = at[Math.min(at.length - 1, j + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 64) spans.push([a, b, len]); } i = j; } return { earth, spans };
}
// A road is as good as the poorer of its two towns can make it.
export const roadEra = (life, r) => Math.min(...[r.a, r.b].map((id) => { const t = life.towns.find((q) => q.id === id), k = t && life.realm && life.realm(t.k); return k ? (rails(t.cul) ? k.era : Math.min(k.era, STEAM)) : 0; }));
// No tree grows on a railway line.
export function railMarks(line) { const f = (v) => Math.round(v * 8) / 8, o = [], p = line.p; for (let i = 0; i < p.length - 1; i += 4) { const a = p[i], b = p[Math.min(p.length - 1, i + 4)]; if (a[1] - a[3] < 7) o.push(1, f(a[0]), f(a[2]), f(b[0]), f(b[2]), 3.6); } return o; }
export function roadMarks(life, r) { const f = (v) => Math.round(v * 8) / 8, o = [], era = roadEra(life, r), W = era >= MODERN ? 204.6 : era >= STEAM ? 103.4 : 2.4; for (const [a, b] of parts(life, r).earth) o.push(1, f(a[0]), f(a[1]), f(b[0]), f(b[1]), W); return o; }
// A bridge goes up over the last steps of the bank and is gently arched between them.
const RAMP = 2.3, arch = (b, f) => Math.min(1, f * b.len / RAMP, (1 - f) * b.len / RAMP) * (0.8 + 0.2 * (1 - (2 * f - 1) ** 2));
// Where a road crosses water or a hole. a, b: its ends on firm ground, ha, hb: the ground there, up: how far the middle rises.
export function bridges(life, r) {
  const w = life.w; return parts(life, r).spans.map(([a, b, len]) => { const ha = w.footing(...a), hb = w.footing(...b), o = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rot: Math.atan2(-(b[0] - a[0]), b[1] - a[1]), a, b, len, ha, hb, up: 0.45 }; for (let i = 0; i <= 12; i++) { const f = (RAMP + (len - 2 * RAMP) * i / 12) / len, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, s = w.sample(x, z, 1), low = ha + (hb - ha) * f, wet = s.water + 0.75, dry = s.h + 0.1, need = Math.max(wet, w.open(x, z) ? -1e9 : dry), k = arch(o, f); if (need > low + 0.06) o.up = Math.max(o.up, Math.min(3, (need - low - 0.06) / k)); } return o; });
}
// Height of the boards at a share of the way across.
export const boards = (b, f) => b.ha + (b.hb - b.ha) * f + 0.06 + b.up * arch(b, f);

// Is a point on a street, a road or an airfield?
export function onRoad(life, x, z) {
  const seg = (ax, az, bx, bz, w) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-6))); return Math.hypot(x - ax - ex * t, z - az - ez * t) < w; };
  for (const t of life.towns) { const X = x - t.x, Z = z - t.z, d = Math.hypot(X, Z), P = t.plan; if (!P || d > 400) continue; if (t.far && t.far.strip) { const [a, b, r] = t.far.strip, c = Math.cos(r), s = Math.sin(r), u = (X - a) * c + (Z - b) * s, v = -(X - a) * s + (Z - b) * c; if (Math.abs(u) < STRIP[0] + 5 && Math.abs(v) < STRIP[1]) return true; } if (d > 130) continue; for (const l of [...P.streets, ...(t.far ? t.far.r : [])]) for (let i = 0; i < l.length - 2; i += 2) if (seg(t.x + l[i], t.z + l[i + 1], t.x + l[i + 2], t.z + l[i + 3], 3)) return true; for (const l of P.streets) if (seg(t.x, t.z, t.x + l[0], t.z + l[1], 3)) return true; }
  for (const r of life.roads) { const l = r.line; if (!l) continue; for (let i = 0; i < l.length - 1; i++) if (Math.abs(l[i][0] - x) < 14 && Math.abs(l[i][1] - z) < 14 && seg(...l[i], ...l[i + 1], 3)) return true; } return false;
}
