// Small helper to assemble flat-shaded low-poly shapes with vertex colours. leaf (0..1) marks parts tinted per plant.
import * as THREE from 'three';
import { hash3 } from '../core/rng.js';
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, col, leaf = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(x * 127, y * 127, z * 127, 0); this.c.push(Math.min(255, col[0]), Math.min(255, col[1]), Math.min(255, col[2]), leaf * 255); } return this;
  }
  // A leaf with two sides.
  both(a, b, c, col, leaf = 0) { this.tri(a, b, c, col, leaf); return this.tri(a, c, b, col.map((v) => v * 0.86), leaf); }
  quad(a, b, c, d, col, leaf) { this.tri(a, b, c, col, leaf); return this.tri(a, c, d, col, leaf); }
  // Tapered tube between two points. cap: closed at b; 2: at both ends, in the colour of cut wood when it is given
  tube(a, b, ra, rb, sides, col, leaf = 0, cap = false, cut = null) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map((v) => v / l), up = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let u = [up[1] * w[2] - up[2] * w[1], up[2] * w[0] - up[0] * w[2], up[0] * w[1] - up[1] * w[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const ring = (o, r, i) => { const t = i / sides * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return [o[0] + u[0] * c + v[0] * s, o[1] + u[1] * c + v[1] * s, o[2] + u[2] * c + v[2] * s]; };
    for (let i = 0; i < sides; i++) { const p = ring(a, ra, i), q = ring(a, ra, i + 1), r = ring(b, rb, i + 1), s = ring(b, rb, i); if (rb < 1e-3) this.tri(p, q, b, col, leaf); else this.quad(p, q, r, s, col, leaf); if (cap) this.tri(s, r, b, cut || col, leaf); if (cap === 2) this.tri(q, p, a, cut || col, leaf); } return this;
  }
  // Rough ball; detail 0 = 20 faces, 1 = 80. squash flattens it, bump roughens it.
  blob(o, r, col, leaf = 1, detail = 0, squash = 0.85, bump = 0.12, seed = 1) {
    const t = 1.618, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, mid = (a, b) => unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); let f = F.map((q) => q.map((i) => unit(V[i]))); for (let i = 0; i < detail; i++) f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; });
    const place = (v) => { const k = r * (1 + (hash3(seed, Math.round(v[0] * 50), Math.round(v[1] * 50), Math.round(v[2] * 50)) - 0.5) * 2 * bump); return [o[0] + v[0] * k, o[1] + v[1] * k * squash, o[2] + v[2] * k]; };
    for (const q of f) { const [a, b, c] = q.map(place), low = (a[1] + b[1] + c[1]) / 3 < o[1] - r * squash * 0.25; this.tri(a, b, c, low ? col.map((v) => v * 0.78) : col, leaf); } return this;
  }
  cone(o, r, h, sides, col, leaf = 1, turn = 0) { const at = (i) => { const t = (i / sides) * Math.PI * 2 + turn; return [o[0] + Math.cos(t) * r, o[1], o[2] + Math.sin(t) * r]; }, top = [o[0], o[1] + h, o[2]]; for (let i = 0; i < sides; i++) { this.tri(at(i + 1), at(i), top, col, leaf); this.tri(at(i), at(i + 1), o, col.map((v) => v * 0.6), leaf); } return this; }
  box(x0, y0, z0, x1, y1, z1, col, leaf = 0) {
    const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z0], d = [x0, y1, z0], e = [x0, y0, z1], f = [x1, y0, z1], g = [x1, y1, z1], h = [x0, y1, z1];
    this.quad(b, a, d, c, col, leaf); this.quad(e, f, g, h, col, leaf); this.quad(a, e, h, d, col, leaf); this.quad(f, b, c, g, col, leaf); this.quad(d, h, g, c, col, leaf); this.quad(a, b, f, e, col, leaf); return this;
  }
  get count() { return this.p.length / 3; }
  build(g = new THREE.BufferGeometry()) { g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(this.p), 3)); g.setAttribute('aN', new THREE.BufferAttribute(Int8Array.from(this.n), 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(Uint8Array.from(this.c), 4, true)); return g; }
}
