// Draws railway lines, sixty metres at a time: the bed on the ground, viaducts where the ground falls away, sleepers and
// rails close by.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { U } from './shaders.js';
import { bent } from './bend.js';
const N = 12, STONE = [150, 142, 134], GRAVEL = [128, 120, 112], RAIL = [168, 164, 166], WOOD = [92, 70, 56], PIECES = 20;
const k = (c, f) => c.map((v) => v * f);
const frame = (line, from) => { const p = line.p, o = p[from]; return (i, u, y) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; return [p[i][0] - o[0] - dz / l * u, y - o[1], p[i][2] - o[2] + dx / l * u]; }; };
// The bed of a whole line, and its viaducts after everything that lies on the ground: q.flat is where they begin.
export function bed(line) {
  const q = new Geo(), p = line.p, P = frame(line, 0), quad = (a, b, c, d, col) => q.quad(d, c, b, a, col), strip = (i, a, ya, b, yb, c) => quad(P(i, a, ya(i)), P(i + 1, a, ya(i + 1)), P(i + 1, b, yb(i + 1)), P(i, b, yb(i)), c), top = (i) => p[i][1] - 0.16, on = (i) => p[i][1] - p[i][3] < 1.5, foot = (i) => p[i][3] - 0.4;
  for (const high of [false, true]) for (let i = 0; i < p.length - 1; i++) { if (high && !i) q.flat = q.count; if ((on(i) && on(i + 1)) === high) continue; if (!high) { const w = (j) => 2.2 + (top(j) - p[j][3]) * 0.9, side = (e, c) => { const A = P(i, 1.45 * e, top(i)), B = P(i, w(i) * e, foot(i)), C = P(i + 1, w(i + 1) * e, foot(i + 1)), D = P(i + 1, 1.45 * e, top(i + 1)); if (e > 0) quad(A, D, C, B, c); else quad(B, C, D, A, c); }; strip(i, -1.45, top, 1.45, top, GRAVEL); side(1, k(GRAVEL, 0.86)); side(-1, k(GRAVEL, 0.86)); continue; }
    const lo = (j) => top(j) - 0.7, hi = (j) => top(j) + 0.35; strip(i, -1.7, top, 1.7, top, GRAVEL); strip(i, 1.9, lo, -1.9, lo, k(STONE, 0.5)); strip(i, 1.9, hi, 1.9, lo, STONE); strip(i, -1.9, lo, -1.9, hi, STONE); strip(i, 1.7, top, 1.7, hi, k(STONE, 0.8)); strip(i, -1.7, hi, -1.7, top, k(STONE, 0.8)); strip(i, 1.7, hi, 1.9, hi, k(STONE, 1.1)); strip(i, -1.9, hi, -1.7, hi, k(STONE, 1.1));
    if (i % 4 === 1) { const y0 = p[i][3] - 1.5, y1 = lo(i), C = (u, v, y) => { const a = P(i, u, y), b = P(i + 1, u, y), f = 0.5 + v / 3; return [a[0] + (b[0] - a[0]) * f, a[1], a[2] + (b[2] - a[2]) * f]; }, W = 1.35, D = 0.55, wall = (a, b, c) => quad(C(...b, y0), C(...a, y0), C(...a, y1), C(...b, y1), c); wall([W, D], [-W, D], STONE); wall([-W, -D], [W, -D], STONE); wall([W, -D], [W, D], k(STONE, 0.9)); wall([-W, D], [-W, -D], k(STONE, 0.9)); } } return q;
}
// Rails and sleepers of a stretch.
export function track(line, from, to) {
  const q = new Geo(), p = line.p, P = frame(line, from), quad = (a, b, c, d, col) => q.quad(d, c, b, a, col), strip = (i, a, ya, b, yb, c) => quad(P(i, a, ya(i)), P(i + 1, a, ya(i + 1)), P(i + 1, b, yb(i + 1)), P(i, b, yb(i)), c); for (let i = from; i < to; i++) { for (const u of [-0.72, 0.72]) { const h = (j) => p[j][1], l = (j) => p[j][1] - 0.14; strip(i, u - 0.05, h, u + 0.05, h, RAIL); strip(i, u + 0.05, h, u + 0.05, l, k(RAIL, 0.7)); strip(i, u - 0.05, l, u - 0.05, h, k(RAIL, 0.7)); }
    for (let j = 0; j < 3; j++) { const at = (u, f, y) => { const a = P(i, u, p[i][1]), b = P(i + 1, u, p[i + 1][1]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + y, a[2] + (b[2] - a[2]) * f]; }, f = (j + 0.3) / 3, g = f + 0.09, c = k(WOOD, 0.9 + (i * 3 + j) % 4 * 0.06); quad(at(-1.1, f, -0.11), at(-1.1, g, -0.11), at(1.1, g, -0.11), at(1.1, f, -0.11), c); quad(at(1.1, f, -0.11), at(1.1, f, -0.2), at(-1.1, f, -0.2), at(-1.1, f, -0.11), k(c, 0.7)); quad(at(-1.1, g, -0.11), at(-1.1, g, -0.2), at(1.1, g, -0.2), at(1.1, g, -0.11), k(c, 0.7)); } } return q;
}
export class RailView {
  constructor(mat, depth) { this.mat = mat; this.depth = depth; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.parts = new Map(); this.s = new THREE.Sphere(); }
  clear() { for (const e of this.parts.values()) this._drop(e); this.parts.clear(); }
  _drop(e) { this.group.remove(e.mesh); e.mesh.geometry.dispose(); }
  _mesh(q, p, long) { const geo = q.build(new THREE.InstancedBufferGeometry()), b = new THREE.InstancedInterleavedBuffer(new Float32Array([p[0], p[1], p[2], 1, 0, 12, 0xffffff, 0.5, 0xffffff, 99, 2, 0]), N, 1); for (let a = 0; a < 3; a++) geo.setAttribute(`a${a}`, new THREE.InterleavedBufferAttribute(b, 4, a * 4)); geo.instanceCount = 1; const m = new THREE.Mesh(geo, this.mat); m.frustumCulled = false; m.long = long; m.flat = q.flat || 0; m.all = q.count; this.group.add(m); return m; }
  // lines: [id, line] of the railways that are known. near: how far sleepers are drawn.
  update(lines, c, frustum, near) {
    for (const e of this.parts.values()) { e.mesh.visible = false; e.used = false; } let make = 1; const want = (key, line, q, p) => { let e = this.parts.get(key); if (e && e.line !== line) { this._drop(e); this.parts.delete(key); e = null; } if (!e) { if (make-- <= 0) return; e = { line, mesh: this._mesh(q(), p, !key.includes('/')) }; this.parts.set(key, e); } e.used = true; e.mesh.visible = true; }, seen = (x, y, z, r) => { bent(this.s.center.set(x, y * U.uVex.value, z)); this.s.radius = r; return !frustum || frustum.intersectsSphere(this.s); };
    for (const [id, line] of lines) { const p = line.p, n = p.length - 1; if (!line.ball) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y = 0; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); y += q[1] / (n + 1); } line.ball = [(x0 + x1) / 2, y, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 30]; } if (!seen(...line.ball)) continue; want(`${id}`, line, () => bed(line), p[0]); if (near <= 0) continue; for (let i = 0; i < n; i += PIECES) { const m = p[Math.min(n, i + PIECES / 2)]; if (Math.hypot(m[0] - c.x, m[1] - c.y, m[2] - c.z) < near + 30 && seen(m[0], m[1], m[2], 34)) want(`${id}/${i}`, line, () => track(line, i, Math.min(n, i + PIECES)), p[i]); } }
    if (this.parts.size > 40) for (const [key, e] of this.parts) if (!e.used) { this._drop(e); this.parts.delete(key); }
  }
  // lean (Low): what lies on the ground casts nothing that anybody would see, and only the viaducts are drawn again.
  shadow(r, cam) { const was = this.group.children.map((m) => m.visible), lean = this.lean; for (const m of this.group.children) { m.material = this.depth; if (!m.long || (lean && m.flat >= m.all)) m.visible = false; else if (lean) m.geometry.setDrawRange(m.flat, m.all - m.flat); } r.render(this.group, cam); this.group.children.forEach((m, i) => { m.material = this.mat; m.visible = was[i]; if (lean) m.geometry.setDrawRange(0, Infinity); }); }
  render(r, cam) { r.render(this.group, cam); }
}
