// The plan of a town laid over the town itself, while somebody chooses a place for a house: where one may build, the outline of
// what is to be built, and an arrow at its door. Everything follows the ground.
import * as THREE from 'three';
import { rayMaterial } from './shaders.js';
import { K, look } from '../build/kinds.js';
const FREE = [0.66, 1, 0.32], SHUT = [0.05, 0.04, 0.06], GOOD = [0.72, 1, 0.62], BAD = [1, 0.3, 0.22], WHITE = [1, 0.97, 0.88], UP = 0.16;
class Sheet {
  constructor(n) { this.max = n; this.n = 0; this.p = new Float32Array(n * 9); this.c = new Float32Array(n * 12); this.g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(this.p, 3); this.ca = new THREE.BufferAttribute(this.c, 4); this.g.setAttribute('position', this.pa); this.g.setAttribute('aCol', this.ca); const m = rayMaterial(); m.depthTest = false; /* from up there the ground is drawn coarsely */ this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; }
  clear() { this.n = 0; }
  tri(a, b, c, col, k) { if (this.n >= this.max) return; const i = this.n++; this.p.set(a, i * 9); this.p.set(b, i * 9 + 3); this.p.set(c, i * 9 + 6); for (let q = 0; q < 3; q++) { this.c[i * 12 + q * 4] = col[0] * k; this.c[i * 12 + q * 4 + 1] = col[1] * k; this.c[i * 12 + q * 4 + 2] = col[2] * k; this.c[i * 12 + q * 4 + 3] = k; } }
  quad(a, b, c, d, col, k) { this.tri(a, b, c, col, k); this.tri(a, c, d, col, k); }
  send() { this.g.setDrawRange(0, this.n * 3); this.pa.needsUpdate = this.ca.needsUpdate = true; this.mesh.visible = this.n > 0; }
}
export class Plat {
  constructor(w) { this.w = w; this.area = new Sheet(34000); this.mark = new Sheet(900); this.group = new THREE.Group(); this.group.add(this.area.mesh, this.mark.mesh); this.area.mesh.visible = this.mark.mesh.visible = false; }
  on(x, z, up = UP) { const s = this.w.sample(x, z, 1); return [x, Math.max(s.h, s.water) + up, z]; }
  // Squares of e metres, [[x, z, may one build there]], middle points: bright where one may, in the shade where not.
  paint(l, e) { const S = this.area, r = e / 2; for (const [x, z, ok] of l) S.quad(this.on(x - r, z - r), this.on(x + r, z - r), this.on(x + r, z + r), this.on(x - r, z + r), ok ? FREE : SHUT, ok ? 0.42 : 0.46); S.send(); }
  wipe() { this.area.clear(); this.area.send(); }
  // A line along the ground from a to b.
  _line(a, b, wide, col, k) { const S = this.mark, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.ceil(l / 1.2)), X = -dz / l * wide / 2, Z = dx / l * wide / 2; for (let i = 0; i < n; i++) { const p = [a[0] + dx * i / n, a[1] + dz * i / n], q = [a[0] + dx * (i + 1) / n, a[1] + dz * (i + 1) / n], u = UP + 0.1; S.quad(this.on(p[0] + X, p[1] + Z, u), this.on(q[0] + X, q[1] + Z, u), this.on(q[0] - X, q[1] - Z, u), this.on(p[0] - X, p[1] - Z, u), col, k); } }
  // The outline. o: what cornersOf (life/lots.js) says, S: its size, ok: may it stand there
  outline(o, S, ok) {
    const M = this.mark, col = ok ? GOOD : BAD, n = 6; M.clear(); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const at = (a, b) => this.on(...o.at(S.x0 + (S.x1 - S.x0) * a / n, S.z0 + (S.z1 - S.z0) * b / n), UP + 0.05); M.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), col, ok ? 0.42 : 0.55); }
    for (let i = 0; i < 4; i++) this._line(o.ring[i], o.ring[(i + 1) % 4], 0.34, ok ? WHITE : BAD, 0.95); const [u, v] = [S.door[0], S.z1 + 0.5], p = (a, b) => this.on(...o.at(u + a, v + b), UP + 0.12); M.tri(p(-1.1, 0), p(1.1, 0), p(0, 1.7), WHITE, 0.95); M.send();
  }
  render(r, cam) { r.render(this.group, cam); }
  dispose() { for (const s of [this.area, this.mark]) { s.g.dispose(); s.mesh.material.dispose(); } }
}
// The building itself, as it will stand there at first.
export const ghostOf = (b, style) => { const [kind, roof] = look(b, style, 0.4); return { kind: kind === undefined ? K.SITE : kind, roof }; };
