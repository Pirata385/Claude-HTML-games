// A cut through a whole world, as numbers. Everything is told in the space of that world: its middle is the origin and its
// skin is one away. Whoever cuts sees a disc; the line drawn on that disc, however it winds, is the edge of a blade that
// lies in the line of sight and goes right through. So a zigzag leaves two pieces with teeth that fit into each other.
import { clamp } from '../core/noise.js';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); }, less = (a, b) => a.map((v, i) => v - b[i]), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const APART = 0.17, MOST = 3; // how far the pieces drift, and how many cuts a world bears before it falls to rubble
const OUT = 1.35, GRID = 96, SPAN = 1.3, DEEP = 0.25; // the line ends this far outside the disc; the map of sides: corners, half its width, the largest distance it knows
// Where a ray from o along d meets a ball. slack: how many radians beside it still count. p: that point seen from the middle.
export function rayBall(o, d, c, r, slack = 0) {
  const m = less(c, o), t = dot(m, d); if (t <= 0) return null; const q = less(o.map((v, i) => v + d[i] * t), c), miss = len(q); if (miss <= r) { const s = t - Math.sqrt(r * r - miss * miss); return { t: s, p: less(o.map((v, i) => v + d[i] * s), c).map((v) => v / r) }; }
  return miss <= r + slack * t ? { t, p: unit(q) } : null;
}
// ---- how the world looks from an eye e. The disc has the radius one.
const made = (e, U) => { const W = unit(e.map((v) => -v)); U = unit(less(U, W.map((v) => v * dot(U, W)))); return { e, U, V: cross(U, W), W, t: Math.tan(Math.asin(Math.min(0.995, 1 / len(e)))) }; };
export function lens(eye, up) { let e = eye; const l = len(e); if (l < 1.06) e = unit(l ? e : [0, 0, 1]).map((v) => v * 1.06); const W = unit(e.map((v) => -v)); let U = cross(W, up); if (len(U) < 1e-3) U = cross(W, [up[2], up[0], up[1]]); return made(e, U); }
export const flat = (q, p) => { const d = less(p, q.e), z = Math.max(1e-6, dot(d, q.W)) * q.t; return [dot(d, q.U) / z, dot(d, q.V) / z]; };
// The two places where the line of sight through a point of the disc goes into the world and out again; the same one twice at the rim.
export function pierce(q, [x, y]) { const d = unit(q.W.map((v, i) => v + (q.U[i] * x + q.V[i] * y) * q.t)), b = -dot(q.e, d), h = b * b - dot(q.e, q.e) + 1, s = h > 0 ? Math.sqrt(h) : 0, at = (t) => q.e.map((v, i) => v + d[i] * t); return h > 0 ? [at(b - s), at(b + s)] : [unit(at(b)), unit(at(b))]; }
// ---- lines on the disc
const length = (l) => { let s = 0; for (let i = 1; i < l.length; i++) s += far(l[i], l[i - 1]); return s; };
const back = (l, s) => { for (let i = l.length - 1; i > 0; i--) { const d = far(l[i], l[i - 1]); if (d >= s) { const k = s / d; return [l[i][0] + (l[i - 1][0] - l[i][0]) * k, l[i][1] + (l[i - 1][1] - l[i][1]) * k]; } s -= d; } return l[0]; };
// From p along d to a circle around the disc.
const reach = (p, d, r) => { const b = p[0] * d[0] + p[1] * d[1], h = b * b - (p[0] * p[0] + p[1] * p[1]) + r * r; return h > 0 ? Math.max(0, -b + Math.sqrt(h)) : 0; };
// Leaves out what a straight line says as well.
const thin = (l, e) => { if (l.length < 3) return l; let at = 0, m = 0; const a = l[0], b = l[l.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1e-9; for (let i = 1; i < l.length - 1; i++) { const t = clamp(((l[i][0] - a[0]) * dx + (l[i][1] - a[1]) * dy) / q, 0, 1), d = Math.hypot(l[i][0] - a[0] - dx * t, l[i][1] - a[1] - dy * t); if (d > m) { m = d; at = i; } } return m < e ? [a, b] : [...thin(l.slice(0, at + 1), e).slice(0, -1), ...thin(l.slice(at), e)]; };
export class Seam {
  constructor() { this.q = null; this.line = []; this.a = 0; this.b = 0; this.still = 0; this.idle = 0; this.age = 0; this.gap = 0; this.through = false; this.healed = false; this.settled = false; this.cut = null; }
  // Which way the two ends run on by themselves.
  _ways() { const l = this.line, L = length(l); if (L < 0.06) return [[0, 1], [0, -1]]; const s = Math.min(L, 0.16), d = (p, o) => { const v = [p[0] - o[0], p[1] - o[1]], n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n]; }, r = l.slice().reverse(); return [d(l[0], back(r, s)), d(l[l.length - 1], back(l, s))]; }
  _left() { const l = this.line, w = this._ways(); return [Math.max(0, reach(l[0], w[0], 1) - this.a), Math.max(0, reach(l[l.length - 1], w[1], 1) - this.b)]; }
  // How far the cut has got, 0..1.
  get grown() { if (this.through) return 1; if (!this.line.length) return 0; const [x, y] = this._left(), L = length(this.line) + this.a + this.b; return L / (L + x + y || 1); }
  // The beam rests on this world for a moment. e: the eye, d: where it looks, up: the way the head is held.
  hit(e, d, up, dt, slack = 0) {
    if (this.through) return true; const h = rayBall(e, d, [0, 0, 0], 1, slack); if (!h) return false; this.idle = 0; this.healed = false; if (!this.q) this.q = lens(e, up); let p = flat(this.q, h.p); const r = Math.hypot(...p); if (r > 1) p = p.map((v) => v / r); const l = this.line, was = l[l.length - 1], moved = was ? far(p, was) : 1; if (moved > 0.014) { l.push(p); if (l.length > 420) this.line = l.filter((_, i) => !i || i === l.length - 1 || i % 2); }
    this.still = moved < 0.02 + dt * 0.1 && was ? this.still + dt : 0; const pace = dt * (0.34 + 1.1 * Math.min(1.6, length(this.line))); this.a += pace; this.b = this.still > 0.2 ? this.b + pace : Math.max(0, this.b - dt * 6); this._try(); return true;
  }
  _try() { const [x, y] = this._left(); if (x > 0 || y > 0) return; this._close(); }
  _close() {
    let l = this.line.slice(); const near = Math.min(...l.map((p) => Math.hypot(...p))), w = this._ways(); if (near > 0.85) { const p = l.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), k = (near - 0.8) / Math.hypot(...p); l = l.map((q) => [q[0] - p[0] * k, q[1] - p[1] * k]); }
    const z = l[l.length - 1], s = reach(l[0], w[0], OUT), t = reach(z, w[1], OUT); l = [[l[0][0] + w[0][0] * s, l[0][1] + w[0][1] * s], ...l, [z[0] + w[1][0] * t, z[1] + w[1][1] * t]]; let e = 0.007, m = thin(l, e); while (m.length > 46) m = thin(l, (e *= 1.4)); this.cut = { lens: this.q, line: m }; this.through = true; this.age = 0;
  }
  // A cut that was drawn over the ground of the world itself. pts: places on the skin. It is seen from high above them.
  static ground(pts) { const s = new Seam(), m = unit(pts.reduce((a, p) => a.map((v, i) => v + p[i]), [0, 0, 0])), d = less(pts[pts.length - 1], pts[0]); s.q = lens(m.map((v) => v * 2.6), len(d) > 1e-3 ? cross(m, d) : [0, 1, 0]); s.line = pts.map((p) => flat(s.q, p)); s._close(); return s; }
  // Time goes by without the beam: a scratch closes again, a long cut runs on, and the pieces of a world drift apart.
  rest(dt) {
    if (this.through) { this.age += dt; this.gap = APART * (1 - Math.exp(-this.age * 0.8)); this.settled = this.age > 5.5; return; } if (!this.line.length) { this.healed = true; return; }
    this.idle += dt; if (length(this.line) > 1.05) { this.a += dt * 1.8; this.b += dt * 1.8; this._try(); return; } if (this.idle < 0.5) return; this.a = Math.max(0, this.a - dt * 0.9); this.b = Math.max(0, this.b - dt * 0.9); if (!this.a && !this.b) { this.line.pop(); if (this.line.length < 2) { this.healed = true; this.line = []; this.q = null; } }
  }
  // What glows while it is being cut: the drawn line with its running ends, on the skin that one sees.
  trace() { const l = this.line; if (!l.length) return []; const w = this._ways(), z = l[l.length - 1], a = Math.min(this.a, reach(l[0], w[0], 1)), b = Math.min(this.b, reach(z, w[1], 1)), o = [], all = [[l[0][0] + w[0][0] * a, l[0][1] + w[0][1] * a], ...l, [z[0] + w[1][0] * b, z[1] + w[1][1] * b]]; for (let i = 0; i < all.length; i++) { const p = all[i], q = all[i - 1], n = q ? Math.max(1, Math.ceil(far(p, q) / 0.05)) : 1; for (let k = q ? 1 : 0; k <= (q ? n : 0); k++) o.push(pierce(this.q, q ? [q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n] : p)[0]); } return o; }
}
// ---- which side of a cut something lies on
// The line, closed by a wide bow around the disc: whatever is inside that shape belongs to the first piece.
const ringOf = (c) => { const l = c.line, a = Math.atan2(l[l.length - 1][1], l[l.length - 1][0]), b = Math.atan2(l[0][1], l[0][0]), d = ((b - a) % 6.2832 + 6.2832) % 6.2832, n = Math.max(2, Math.ceil(d / 0.3)), o = l.slice(); for (let i = 0; i <= n; i++) { const t = a + d * i / n; o.push([Math.cos(t) * 2.4, Math.sin(t) * 2.4]); } return o; };
const inside = (R, x, y) => { let k = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [a, b] = R[i], [c, d] = R[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) k = !k; } return k; };
const away = (l, x, y) => { let m = 9; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], dx = l[i][0] - a, dy = l[i][1] - b, t = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1); m = Math.min(m, Math.hypot(x - a - dx * t, y - b - dy * t)); } return m; };
// A picture of all cuts of a world: each colour tells how far a point of the disc is from one of the lines, and on which side.
export function sideMap(cuts) { const n = GRID, d = new Uint8Array(n * n * 4).fill(128); cuts.slice(0, MOST).forEach((c, k) => { const R = ringOf(c); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * SPAN, y = ((j + 0.5) / n * 2 - 1) * SPAN; d[(j * n + i) * 4 + k] = Math.round(127.5 + 127.5 * clamp(away(c.line, x, y) / DEEP, 0, 1) * (inside(R, x, y) ? 1 : -1)); } }); return { n, d }; }
export const SIDE = { span: SPAN, deep: DEEP };
// The same as the picture on the graphics card: distance from cut k, above zero for the first piece.
export function sideAt(m, c, k, p) { const [x, y] = flat(c.lens, p), n = m.n, u = clamp((x / SPAN * 0.5 + 0.5) * n - 0.5, 0, n - 1), v = clamp((y / SPAN * 0.5 + 0.5) * n - 0.5, 0, n - 1), i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), a = u - i, b = v - j, g = (X, Y) => m.d[(Y * n + X) * 4 + k] / 127.5 - 1; return ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b) * DEEP; }
// Which way the first piece drifts, seen from the middle.
export function drift(c) { const l = c.line, a = l[0], b = l[l.length - 1], x = -(b[1] - a[1]), y = b[0] - a[0], n = Math.hypot(x, y) || 1, R = ringOf(c); let s = 0; for (let i = 0; i < 40; i++) { const u = Math.cos(i * 2.4) * Math.sqrt(i / 40), v = Math.sin(i * 2.4) * Math.sqrt(i / 40); s += (inside(R, u, v) ? 1 : -1) * (u * x + v * y); } const k = (s < 0 ? -1 : 1) / n; return c.lens.U.map((v, i) => (v * x + c.lens.V[i] * y) * k); }
// The line in small steps, as far as it lies on the disc.
const fine = (c, step) => { const o = [], l = c.line; for (let i = 1; i < l.length; i++) { const n = Math.max(1, Math.ceil(far(l[i], l[i - 1]) / step)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const p = [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / n, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / n]; if (Math.hypot(...p) < 1 + step) o.push(p); else if (o.length && o[o.length - 1]) o.push(null); } } return o; };
// The inside that the cut lays open: triangles between the near and the far skin.
export function walls(c) { const o = [], l = fine(c, 0.045); let was = null; for (const p of l) { const q = p && pierce(c.lens, p); if (was && q) o.push(...was[0], ...was[1], ...q[1], ...was[0], ...q[1], ...q[0]); was = q; } return Float32Array.from(o); }
// The places on the skin that the cut runs through, first those one saw, then those behind.
export function along(c, step) { const l = fine(c, step).filter(Boolean).map((p) => pierce(c.lens, p)), o = []; for (const s of [l.map((q) => q[0]), l.map((q) => q[1]).reverse()]) for (const p of s) { const w = o[o.length - 1], d = w ? Math.hypot(...less(p, w)) : 0, n = w && d < 1 ? Math.max(1, Math.ceil(d / step)) : 1; for (let k = 1; k <= n; k++) o.push(n > 1 ? unit(w.map((v, i) => v + (p[i] - v) * k / n)) : p); } return o; }
// ---- few numbers for the save
const r3 = (v) => Math.round(v * 1000) / 1000;
export const pack = (c) => ({ e: c.lens.e.map(r3), u: c.lens.U.map(r3), l: c.line.flat().map(r3), ...(c.dug ? { d: 1 } : {}) });
export function unpack(p) { const ok = (a, n) => Array.isArray(a) && a.length >= n && a.every(Number.isFinite); if (!p || typeof p !== 'object' || !ok(p.e, 3) || !ok(p.u, 3) || !ok(p.l, 4) || p.l.length % 2 || p.l.length > 200) return null; const e = p.e.slice(0, 3); if (len(e) < 1.02 || len(cross(e, p.u)) < 1e-3) return null; const line = []; for (let i = 0; i < p.l.length; i += 2) line.push([clamp(p.l[i], -3, 3), clamp(p.l[i + 1], -3, 3)]); return { lens: made(e, p.u.slice(0, 3)), line, dug: !!p.d }; }
