// How ore looks: grey boulders with the metal showing all over them, less of it the more has been struck off, and geodes, a
// dull shell with crystals inside. Radius 1; each is drawn as large as it is. One instanced mesh for each kind and stage.
import { Geo } from './geo.js';
import { Deeps } from './deeps.js';
import { ORES } from '../mortal/ore.js';
import { stageOf } from '../mortal/lodes.js';
import { hash2 } from '../core/rng.js';
const k = (c, f) => c.map((v) => v * f), SHINE = 0.5, STONY = 0.12, W = [255, 255, 255], ROCK = [136, 140, 150], SHELL = [138, 126, 118], KEPT = [15, 8, 3], GOLDEN = 2.39996; // SHINE: takes the colour of the boulder and glimmers a little. STONY: stays grey by the light of a fire
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// How far the skin of a shape is from its middle in some direction.
function skinAt(q, d) { let m = 0; for (let i = 0; i < q.p.length; i += 9) { const a = q.p.slice(i, i + 3), e = [0, 1, 2].map((o) => q.p[i + 3 + o] - a[o]), f = [0, 1, 2].map((o) => q.p[i + 6 + o] - a[o]), h = cross(d, f), g = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(g) < 1e-9) continue; const s = a.map((v) => -v), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / g; if (u < -1e-6 || u > 1 + 1e-6) continue; const o = cross(s, e), v = (d[0] * o[0] + d[1] * o[1] + d[2] * o[2]) / g; if (v < -1e-6 || u + v > 1 + 1e-6) continue; m = Math.max(m, (f[0] * o[0] + f[1] * o[1] + f[2] * o[2]) / g); } return m || 1; }
// A stud on the skin: rings of [radius, height] over the point, closed by a point (tip) or a lid.
function stud(q, at, n, turn, sides, rings, tip, paint, code) {
  const u0 = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v0 = cross(n, u0), c = Math.cos(turn), s = Math.sin(turn), u = u0.map((e, i) => e * c + v0[i] * s), v = u0.map((e, i) => -e * s + v0[i] * c), P = (r, h, i) => { const a = i / sides * 6.2832; return [0, 1, 2].map((e) => at[e] + u[e] * Math.cos(a) * r + v[e] * Math.sin(a) * r + n[e] * h); }, top = at.map((e, i) => e + n[i] * tip); for (let i = 0; i < sides; i++) { for (let j = 0; j + 1 < rings.length; j++) q.quad(P(...rings[j], i), P(...rings[j], i + 1), P(...rings[j + 1], i + 1), P(...rings[j + 1], i), paint(i, j), code); const l = rings[rings.length - 1]; q.tri(P(...l, i), P(...l, i + 1), top, paint(i, rings.length), code); } return q;
}
// A raised thread that runs over the skin, thin at both ends.
function thread(q, base, d, way, long, w, h, col, code) { const N = 4, side = unit(cross(d, way)), pt = (t) => { const e = unit(d.map((v, i) => v + way[i] * t + side[i] * 0.09 * Math.sin(t * 9))); return [e, skinAt(base, e)]; }; for (let i = 0; i < N; i++) { const A = pt((i / N - 0.5) * long), B = pt(((i + 1) / N - 0.5) * long), f = (t) => Math.max(0.12, Math.sin(Math.PI * t)), R = ([e, r], o, y, t) => e.map((v, j) => v * (r + y * f(t)) + side[j] * o * w * f(t)), a = i / N, b = (i + 1) / N; q.quad(R(A, -1, -0.03, a), R(B, -1, -0.03, b), R(B, 0, h, b), R(A, 0, h, a), k(col, 0.8), code).quad(R(A, 0, h, a), R(B, 0, h, b), R(B, 1, -0.03, b), R(A, 1, -0.03, a), col, code); } return q; }
const boulder = (seed, col = ROCK) => new Geo().blob([0, 0, 0], 1, col, STONY, 1, 0.94, 0.13, seed);
// Places spread evenly over a ball, in an order that keeps the ones that stay to the last apart from each other.
const spots = (n, seed) => Array.from({ length: n }, (_, i) => { const e = (i * 7) % n, y = 1 - (e + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = e * GOLDEN + seed; return unit([Math.cos(a) * r, y, Math.sin(a) * r]); });
const PIECES = {
  coal: (q, p, n, h) => stud(q, p, n, h(1) * 6, 4, [[0.3 + 0.1 * h(2), -0.1], [0.26 + 0.1 * h(2), 0.09 + 0.07 * h(3)]], 0.1 + 0.07 * h(3), (i, j) => (j ? [50, 50, 62] : [[30, 30, 38], [16, 16, 21], [25, 25, 32], [13, 13, 17]][i % 4]), 0),
  copper_ore: (q, p, n, h) => stud(q, p, n, h(1) * 6, 5, [[0.2 + 0.09 * h(2), -0.1], [0.19 + 0.09 * h(2), 0.07]], 0.15 + 0.05 * h(3), (i, j) => (h(4) > 0.62 && i % 2 ? [86, 164, 136] : k([222, 120, 66], j ? 1.06 : 0.76 + 0.06 * i)), SHINE),
  tin_ore: (q, p, n, h) => { const s = 0.13 + 0.06 * h(2), t = unit(n.map((v, i) => v + (h(5 + i) - 0.5) * 0.9)); stud(q, p, t, h(1) * 6, 4, [[s * 1.35, -0.1], [s * 1.35, s * 1.5]], s * 1.52, (i, j) => (j ? [220, 226, 230] : k([166, 172, 178], 0.8 + 0.1 * i)), SHINE); },
  iron_ore: (q, p, n, h) => stud(q, p, n, h(1) * 6, 6, [[0.24 + 0.1 * h(2), -0.1], [0.2 + 0.08 * h(2), 0.08 + 0.05 * h(3)]], 0.15 + 0.06 * h(3), (i, j) => k(h(4) > 0.5 ? [186, 88, 54] : [150, 70, 50], j ? 1.08 : 0.72 + 0.07 * i), SHINE),
  silver_ore: (q, p, n, h, d, base) => { const way = unit(cross(d, [h(1) - 0.5, h(2) - 0.5, h(3) - 0.5])); thread(q, base, d, way, 0.75 + 0.35 * h(4), 0.05, 0.075, [228, 238, 252], SHINE); if (h(5) > 0.45) stud(q, p, n, h(1) * 6, 5, [[0.11, -0.06], [0.1, 0.06]], 0.11, (i) => k([236, 242, 252], 0.84 + 0.04 * i), SHINE); },
  gold_ore: (q, p, n, h, d, base) => { const way = unit(cross(d, [h(1) - 0.5, h(2) - 0.5, h(3) - 0.5])); thread(q, base, d, way, 0.7 + 0.4 * h(4), 0.085, 0.1, [255, 204, 62], SHINE); if (h(5) > 0.3) stud(q, p, n, h(1) * 6, 5, [[0.16 + 0.05 * h(6), -0.08], [0.15 + 0.05 * h(6), 0.09]], 0.17, (i, j) => k([255, 208, 70], j ? 1 : 0.76 + 0.06 * i), SHINE); },
  gem: (q, p, n, h) => { const s = 0.12 + 0.05 * h(2), t = unit(n.map((v, i) => v + (h(5 + i) - 0.5) * 0.5)); stud(q, p, t, h(1) * 6, 6, [[s, -0.12], [s * 1.25, s * 1.3]], s * 2.7, (i, j) => k(W, j ? 0.98 - 0.12 * (i & 1) : 0.62 + 0.08 * (i % 3)), SHINE); },
};
function ore(kind, stage) { const seed = 3 + Object.keys(ORES).indexOf(kind) * 5, base = boulder(seed), q = boulder(seed), n = KEPT[stage]; spots(KEPT[0], seed).slice(0, n).forEach((d, i) => { const h = (e) => hash2(seed, i, e), r = skinAt(base, d); PIECES[kind](q, d.map((v) => v * r), d, h, d, base); }); return q; }
// Leans a shape forward, so that its top looks along +z.
function lean(q, t) { const c = Math.cos(t), s = Math.sin(t); for (const [a, n] of [[q.p, 3], [q.n, 4]]) for (let i = 0; i < a.length; i += n) { const y = a[i + 1], z = a[i + 2]; a[i + 1] = y * c - z * s; a[i + 2] = y * s + z * c; } return q; }
// Stage 0: closed, with a crack that lets the light out. 1: its cap is gone. 2: half a bowl full of crystals. It opens towards +z.
function geode(stage) {
  const q = new Geo(), n = 11, rim = [0.98, 0.42, 0.06][stage], deep = [0, 0.32, 0.2][stage], P = (a, y, f = 1) => { const e = Math.round(a) % n, r = Math.sqrt(Math.max(0, 1 - y * y)) * f * (1 + 0.1 * (hash2(5, e, Math.round(y * 5)) - 0.5)), t = e / n * 6.2832; return [Math.cos(t) * r, y * f * 0.94, Math.sin(t) * r]; }, L = [-0.96, -0.7, -0.35, 0.06, 0.42, 0.78, 0.98].filter((y) => y <= rim); for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < n; i++) q.quad(P(i + 1, L[j]), P(i, L[j]), P(i, L[j + 1]), P(i + 1, L[j + 1]), k(SHELL, (L[j] < -0.4 ? 0.78 : 0.92) + 0.16 * hash2(6, i, j)), STONY); for (let i = 0; i < n; i++) q.tri([0, -0.93, 0], P(i, L[0]), P(i + 1, L[0]), k(SHELL, 0.7), STONY);
  if (!stage) { for (let i = 0; i < n; i++) q.tri(P(i + 1, 0.98), P(i, 0.98), [0, 0.95, 0], SHELL, STONY); const c = [[1.55, 0.86], [1.47, 0.6], [1.68, 0.32], [1.54, 0.05], [1.74, -0.25]].map(([a, y]) => { const r = Math.sqrt(1 - y * y); return unit([Math.cos(a) * r, y, Math.sin(a) * r]); }); for (let i = 0; i + 1 < c.length; i++) { const R = (d, o) => { const r = skinAt(q0(), d) + 0.015; return [d[0] * r - d[2] * o, d[1] * r, d[2] * r + d[0] * o]; }, w = [0.015, 0.05, 0.06, 0.05, 0.015]; q.quad(R(c[i], -w[i]), R(c[i], w[i]), R(c[i + 1], w[i + 1]), R(c[i + 1], -w[i + 1]), W, SHINE); } return q; }
  for (let i = 0; i < n; i++) { const a = P(i, rim), b = P(i + 1, rim), c = P(i + 1, rim, 0.8), d = P(i, rim, 0.8); q.quad(b, a, d, c, [222, 214, 212], STONY); q.quad(c, d, [d[0] * 0.6, rim - deep, d[2] * 0.6], [c[0] * 0.6, rim - deep, c[2] * 0.6], k(W, 0.42), SHINE); q.tri([c[0] * 0.6, rim - deep, c[2] * 0.6], [d[0] * 0.6, rim - deep, d[2] * 0.6], [0, rim - deep - 0.04, 0], k(W, 0.36), SHINE); }
  const m = stage > 1 ? 7 : 11; for (let i = 0; i < m; i++) { const a = i * GOLDEN, r = 0.62 * Math.sqrt((i + 0.3) / m), t = unit([Math.cos(a) * r * 0.8, 1, Math.sin(a) * r * 0.8]), s = 0.09 + 0.045 * hash2(8, i, 1), l = 0.62 - 0.32 * r + 0.25 * hash2(8, i, 2); stud(q, [Math.cos(a) * r, rim - deep, Math.sin(a) * r], t, a, 6, [[s, -0.05], [s * 1.1, l * 0.72]], l, (e, j) => k(W, j ? 1 : 0.68 + 0.09 * (e % 3)), SHINE); } return lean(q, 1.1);
}
let closed = null; const q0 = () => closed || (closed = new Geo().blob([0, 0, 0], 1.02, SHELL, 0, 2, 0.95, 0, 1));
export const model = (kind, stage) => (ORES[kind].geode ? geode(stage) : ore(kind, stage));
const TABLE = {}; for (const id of Object.keys(ORES)) for (const s of [0, 1, 2]) TABLE[id + s] = () => model(id, s);
export const LODES = TABLE;
const GEMS = [[236, 66, 102], [56, 216, 144], [84, 144, 255], [255, 186, 72]], VIOLET = [[196, 146, 255], [166, 134, 250], [226, 176, 255]];
// The colour of what glitters in a boulder.
export const tintOf = (q) => { const n = Math.floor(q.r * 997); return q.k === 'gem' ? GEMS[n % 4] : q.k === 'crystal' ? VIOLET[n % 3] : W; };
export class LodeView extends Deeps {
  constructor() { super(TABLE); this.deep = true; this.seen = -1; }
  // lodes: the list of what is near (mortal/lodes.js). hurt: the one that was struck a moment ago shakes.
  show(lodes, hurt = null) {
    if (lodes.v === this.seen && !hurt && !this.shook) return; this.seen = lodes.v; this.shook = !!hurt; const by = new Map(); for (const q of lodes.list) { const n = lodes.left(q); if (n <= 0) continue; const id = q.k + stageOf(q, n); let l = by.get(id); if (!l) by.set(id, (l = [])); const s = hurt && hurt.q === q ? hurt.t : 0; l.push({ x: q.X + Math.sin(s * 90) * s * 0.12, y: q.y, z: q.Z + Math.cos(s * 77) * s * 0.12, s: q.r, yaw: q.turn, c: tintOf(q), sky: Math.max(0.1, q.sky) }); } for (const [id, e] of this.kinds) if (!by.has(id)) e.mesh.visible = false; this._fill(by);
  }
}
