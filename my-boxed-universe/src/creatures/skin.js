// Low-poly meshes that bend: every vertex follows one or two bones. A vertex is [x, y, z, boneA, boneB, weightA].
// slot says which of the instance's own colours tints the part (0 = none); group lets an instance hide parts.
import * as THREE from 'three';
export class Skin {
  constructor() { this.p = []; this.n = []; this.c = []; this.b = []; this.group = 0; }
  get count() { return this.p.length / 3; }
  tri(a, b, c, col, slot = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-9) return this; x /= l; y /= l; z /= l;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(x * 127, y * 127, z * 127, this.group); this.c.push(Math.max(0, Math.min(255, col[0])), Math.max(0, Math.min(255, col[1])), Math.max(0, Math.min(255, col[2])), slot); this.b.push(v[3], v[4], Math.round(v[5] * 255), 0); } return this;
  }
  quad(a, b, c, d, col, slot) { this.tri(a, b, c, col, slot); return this.tri(a, c, d, col, slot); }
  both(a, b, c, col, slot) { this.tri(a, b, c, col, slot); return this.tri(a, c, b, col.map((v) => v * 0.86), slot); }
  // Skin stretched over rings. ring: { o: centre, u, v: half axes as vectors, b: [boneA, boneB, weight] }. col(i, j, a) picks the colour of a facet.
  loft(rings, sides, col, slot = 0, caps = 3, turn = 0) {
    const at = (r, j) => { const t = (j / sides) * Math.PI * 2 + turn, c = Math.cos(t), s = Math.sin(t); return [r.o[0] + r.u[0] * c + r.v[0] * s, r.o[1] + r.u[1] * c + r.v[1] * s, r.o[2] + r.u[2] * c + r.v[2] * s, r.b[0], r.b[1], r.b[2]]; }, mid = (r) => [...r.o, ...r.b];
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) { const a = ((j + 0.5) / sides) * Math.PI * 2 + turn; this.quad(at(rings[i], j), at(rings[i], j + 1), at(rings[i + 1], j + 1), at(rings[i + 1], j), col(i, j, a), slot); }
    if (caps & 1) for (let j = 0; j < sides; j++) this.tri(at(rings[0], j + 1), at(rings[0], j), mid(rings[0]), col(0, j, 0), slot); if (caps & 2) { const e = rings[rings.length - 1]; for (let j = 0; j < sides; j++) this.tri(at(e, j), at(e, j + 1), mid(e), col(rings.length - 2, j, 0), slot); } return this;
  }
  // Tube through points; r may be a number per point. bones: one [a, b, w] or one per point.
  tube(pts, r, sides, col, bones, slot = 0, caps = 3) {
    const n = pts.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let u = null; const rings = pts.map((p, i) => { const t = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (!u) u = unit(cross(Math.abs(t[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], t)); else { const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = unit([u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]); } const v = cross(t, u), R = Array.isArray(r) ? r[i] : r; return { o: p, u: u.map((q) => q * R), v: v.map((q) => q * R), b: Array.isArray(bones[0]) ? bones[i] : bones }; });
    return this.loft(rings, sides, typeof col === 'function' ? col : () => col, slot, caps);
  }
  // Ellipsoid. detail 0 = 20 facets, 1 = 80.
  blob(o, r, col, bone, detail = 0, slot = 0, bump = 0, keep = null) {
    const t = 1.618, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, mid = (a, b) => unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
    let f = F.map((q) => q.map((i) => unit(V[i]))); for (let i = 0; i < detail; i++) f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; });
    const R = Array.isArray(r) ? r : [r, r, r], B = Array.isArray(bone) ? bone : [bone, bone, 1], at = (v) => { const k = 1 + bump * Math.sin(v[0] * 7 + v[1] * 11 + v[2] * 5); return [o[0] + v[0] * R[0] * k, o[1] + v[1] * R[1] * k, o[2] + v[2] * R[2] * k, ...B]; }; for (const q of f) { if (keep && !keep([(q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3, (q[0][2] + q[1][2] + q[2][2]) / 3])) continue; this.tri(at(q[0]), at(q[1]), at(q[2]), typeof col === 'function' ? col(q[0]) : col, slot); } return this;
  }
  build(g = new THREE.BufferGeometry()) { g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(this.p), 3)); g.setAttribute('aN', new THREE.BufferAttribute(Int8Array.from(this.n), 4, false)); g.setAttribute('aC', new THREE.BufferAttribute(Uint8Array.from(this.c), 4, false)); g.setAttribute('aB', new THREE.BufferAttribute(Uint8Array.from(this.b), 4, false)); return g; }
}
