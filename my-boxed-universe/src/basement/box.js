// One cardboard box in units of its own width. The rim leans towards the viewer (low in front, high behind) so that
// the world inside is never hidden by the near walls.
import * as THREE from 'three';
import { Geo } from '../render/geo.js';
import { roomMaterial, bulbMaterial, glowMaterial, coneMaterial } from '../render/shaders.js';
import { lerp } from '../core/noise.js';
export const FLOOR = -0.42, RIM = 0.085, LEAN = 0.05, CEIL = 3.1, HANG = 0.68, HALF = 0.5, TH = 0.011, FLAP = 0.47;
// The bulb swings from corner to corner, left to right in the first view.
const R2 = Math.SQRT1_2;
const OUT = [206, 158, 100], IN = [186, 134, 84], EDGE = [232, 194, 138], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
export class Box {
  constructor(roomU) {
    this.group = new THREE.Group(); this.mat = roomMaterial(roomU); this.shell = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.shell.frustumCulled = false; this.group.add(this.shell); this.open = 0; this.yaw = 0; this.key = ''; this.cord = null;
    this.bulbU = { uCol: { value: new THREE.Vector3() }, uOn: { value: 0 } }; const g = new Geo(); lathe(g, [[0.0, -0.072], [0.03, -0.066], [0.052, -0.048], [0.064, -0.02], [0.064, 0.006], [0.054, 0.032], [0.038, 0.056], [0.03, 0.08]], 14, [255, 255, 255]); this.glass = new THREE.Mesh(g.build(), bulbMaterial(this.bulbU)); this.glass.frustumCulled = false;
    const s = new Geo(); lathe(s, [[0.03, 0.078], [0.036, 0.08], [0.036, 0.118], [0.03, 0.134], [0.012, 0.146], [0.007, 0.16]], 10, [34, 34, 38]); s.box(-0.004, 0.15, -0.004, 0.004, 1, 0.004, [26, 26, 30]); this.cordAt = s.p.length - 108; this.cap = new THREE.Mesh(s.build(), this.mat); this.cap.frustumCulled = false;
    this.lamp = new THREE.Group(); this.lamp.add(this.glass, this.cap); this.group.add(this.lamp);
    this.glowU = { uCol: { value: new THREE.Vector3() }, uSize: { value: 0.5 } }; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.glow = new THREE.Mesh(q, glowMaterial(this.glowU)); this.glow.frustumCulled = false; this.lamp.add(this.glow);
    this.coneU = { uCol: { value: new THREE.Vector3() } }; this.cone = new THREE.Mesh(coneGeo(), coneMaterial(this.coneU)); this.cone.frustumCulled = false; this.group.add(this.cone); this.bulbPos = new THREE.Vector3(0, HANG, 0); this.shape(0, 0, 0.0001);
  }
  // open 0..1 folds the flaps out, yaw is the camera's direction, lean 0..1 tilts the rim.
  shape(open, yaw, lean = 1) {
    const key = `${open.toFixed(3)},${(yaw).toFixed(2)},${lean.toFixed(2)}`; if (key === this.key) return; this.key = key; const g = new Geo(), sx = Math.sin(yaw), sz = Math.cos(yaw), h = C.map(([x, z]) => RIM - (x * sx + z * sz) * LEAN * lean * Math.min(1, open * 3)), F = FLOOR;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a = C[i], b = C[j], pt = (c, r, y) => [c[0] * r, y, c[1] * r], ro = HALF + TH; const shade = i % 2 ? 0.9 : 1, o = OUT.map((v) => v * shade), n = IN.map((v) => v * shade), n2 = IN.map((v) => v * shade * 0.62);
      g.quad(pt(a, ro, F), pt(a, ro, h[i]), pt(b, ro, h[j]), pt(b, ro, F), o, 1); // outside
      const m = 0.6; g.quad(pt(a, HALF, h[i]), pt(a, HALF, lerp(F, h[i], m)), pt(b, HALF, lerp(F, h[j], m)), pt(b, HALF, h[j]), n, 1); g.quad(pt(a, HALF, lerp(F, h[i], m)), pt(a, HALF, F), pt(b, HALF, F), pt(b, HALF, lerp(F, h[j], m)), n2, 1);
      g.quad(pt(a, HALF, h[i]), pt(b, HALF, h[j]), pt(b, ro, h[j]), pt(a, ro, h[i]), EDGE, 1);
      // flap
      const pair = i % 2, t = Math.min(1, Math.max(0, open * 1.7 - (pair ? 0 : 0.55))), e = t * t * (3 - 2 * t), ang = lerp(Math.PI * 0.997 - (pair ? 0.004 : 0), -0.13, e), nx = (a[0] + b[0]) / 2, nz = (a[1] + b[1]) / 2, dx = Math.cos(ang), dy = Math.sin(ang), k = FLAP + (pair ? 0.03 : 0.028), up = [-dy * nx, dx, -dy * nz], inset = lerp(0.004, 0.07, e);
      const base = [pt(a, ro, h[i]), pt(b, ro, h[j])], along = [b[0] - a[0], b[1] - a[1]].map((v) => v / 2), far = base.map((p, q) => [p[0] + nx * dx * k + along[0] * inset * (q ? -1 : 1), p[1] + dy * k, p[2] + nz * dx * k + along[1] * inset * (q ? -1 : 1)]), T = TH * 0.8, lift = (p) => [p[0] + up[0] * T, p[1] + up[1] * T, p[2] + up[2] * T];
      const top = OUT.map((v) => Math.min(255, v * 1.08)), A = lift(base[0]), Bq = lift(base[1]), Cq = lift(far[1]), D = lift(far[0]); g.quad(A, D, Cq, Bq, top, 1); g.quad(base[0], base[1], far[1], far[0], o, 1); g.quad(far[0], far[1], Cq, D, EDGE, 1); g.quad(base[0], far[0], D, A, EDGE, 1); g.quad(far[1], base[1], Bq, Cq, EDGE, 1);
    }
    g.quad([-HALF, F + 0.004, -HALF], [-HALF, F + 0.004, HALF], [HALF, F + 0.004, HALF], [HALF, F + 0.004, -HALF], IN.map((v) => v * 0.55), 1);
    if (open < 0.02) { const y = RIM + TH * 1.9; g.box(-0.052, y, -HALF - TH * 1.4, 0.052, y + 0.002, HALF + TH * 1.4, [226, 200, 150], 0.7); g.box(-0.052, y - 0.12, HALF + TH, 0.052, y + 0.002, HALF + TH * 1.5, [226, 200, 150], 0.7); }
    this.shell.geometry.dispose(); g.build(this.shell.geometry = new THREE.BufferGeometry());
  }
  // sun: result of bulbAt(). cone: strength of the visible beam.
  light(sun, cone = 1, glow = 1) {
    const [s, c] = sun.dir, piv = CEIL, r = HANG, x = s * r * 1.25, y = Math.max(0.34, c * r + 0.02); this.bulbPos.set(x * R2, y, -x * R2); this.lamp.position.copy(this.bulbPos); const len = Math.hypot(x, piv - y), tilt = Math.atan2(x, piv - y); this.lamp.rotation.set(0, Math.PI / 4, tilt); this.cap.scale.set(1, 1, 1); const p = this.cap.geometry.getAttribute('position'); const L = len; if (Math.abs((this.cord || 0) - L) > 1e-3) { this.cord = L; for (let i = this.cordAt / 3; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, L); p.needsUpdate = true; }
    this.bulbU.uCol.value.set(...sun.glass); this.bulbU.uOn.value = Math.max(sun.on, sun.ember * 0.8); this.glowU.uCol.value.set(...sun.glow).multiplyScalar(glow); this.glowU.uSize.value = 0.62; this.glow.visible = sun.ember > 0.01 && glow > 0.01;
    this.coneU.uCol.value.set(...sun.glow).multiplyScalar(cone * 0.9); this.cone.visible = cone > 0.02 && sun.on > 0.02; const pos = this.cone.geometry.getAttribute('position'); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, q = i * 3; pos.setXYZ(q, x * R2, y, -x * R2); pos.setXYZ(q + 1, C[i][0] * HALF, 0, C[i][1] * HALF); pos.setXYZ(q + 2, C[j][0] * HALF, 0, C[j][1] * HALF); } pos.needsUpdate = true;
  }
}
function coneGeo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3).setUsage(THREE.DynamicDrawUsage)); return g; }
export function lathe(g, prof, n, col) { // smooth normals so that the glass shades like a ball
  for (let i = 0; i < n; i++) for (let k = 0; k < prof.length - 1; k++) {
    const at = (q, i2) => { const t = i2 / n * Math.PI * 2; return [Math.cos(t) * prof[q][0], prof[q][1], Math.sin(t) * prof[q][0]]; }, nor = (q, i2) => { const t = i2 / n * Math.PI * 2, a = prof[Math.max(0, q - 1)], b = prof[Math.min(prof.length - 1, q + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [Math.cos(t) * dy / l, -dr / l, Math.sin(t) * dy / l]; };
    const v = [[k, i], [k + 1, i], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k, i + 1]]; for (const [q, j] of v) { const p = at(q, j), m = nor(q, j); g.p.push(...p); g.n.push(m[0] * 127, m[1] * 127, m[2] * 127, 0); g.c.push(...col, 0); }
  }
}
