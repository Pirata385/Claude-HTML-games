// Two rays from the eyes to one point: ribbons that always face the camera. Each has a wide edge, a hot core and, when
// it is strong, a glow around both.
import * as THREE from 'three';
import { beamMaterial } from './shaders.js';
const LAYERS = [[2.6, -1], [1, 0], [0.4, 1]], N = 2 * LAYERS.length * 6, CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
export class Beam {
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 6) * 3), 3)); g.setAttribute('aH', new THREE.BufferAttribute(Float32Array.from([...[0, 1].flatMap(() => LAYERS.flatMap(([, h]) => [0, 1, 2, 3, 4, 5].flatMap(() => [h, 0, 0]))), ...CORNERS.flatMap(([x, y]) => [2, x, y])]), 3)); this.u = { uEdge: { value: new THREE.Vector3(1, 0.13, 0.05) }, uCore: { value: new THREE.Vector3(1, 0.8, 0.55) }, uHalo: { value: 0 } }; this.mesh = new THREE.Mesh(g, beamMaterial(this.u)); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  hide() { this.mesh.visible = false; }
  // k: { wide, edge, core, halo }. thin: width at the eyes.
  show(from, to, cam, k, thin = 0.035) {
    this.u.uEdge.value.set(...k.edge); this.u.uCore.value.set(...k.core); this.u.uHalo.value = k.halo || 0; const c = cam.position, a = this.mesh.geometry.attributes.position, v = a.array, near = Math.hypot(c.x - to[0], c.y - to[1], c.z - to[2]), W = Math.max(0.06, near * 0.0045) * k.wide * (0.85 + Math.random() * 0.3), w = thin * Math.sqrt(k.wide); let i = 0;
    for (const f of from) for (const [wide] of LAYERS) { const d = [to[0] - f[0], to[1] - f[1], to[2] - f[2]], side = (p, m) => { const e = [c.x - p[0], c.y - p[1], c.z - p[2]], s = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...s) || 1; return s.map((q) => q / l * m * wide); }, A = side(f, w), B = side(to, W), q = [[f[0] - A[0], f[1] - A[1], f[2] - A[2]], [f[0] + A[0], f[1] + A[1], f[2] + A[2]], [to[0] + B[0], to[1] + B[1], to[2] + B[2]], [to[0] - B[0], to[1] - B[1], to[2] - B[2]]]; for (const j of [0, 1, 2, 0, 2, 3]) { v[i++] = q[j][0]; v[i++] = q[j][1]; v[i++] = q[j][2]; } }
    // A blaze where it ends.
    const M = cam.matrixWorld.elements, S = W * 3.4; for (const [x, y] of CORNERS) for (const e of [0, 1, 2]) v[i++] = to[e] + (M[e] * x + M[4 + e] * y) * S + M[8 + e] * W; a.needsUpdate = true; this.mesh.visible = true;
  }
}
