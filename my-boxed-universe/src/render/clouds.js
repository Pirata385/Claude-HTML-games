// Cardboard-white clouds. They drift inside the box and grow with the view, like the plants do.
import * as THREE from 'three';
import { cloudShape } from '../plants/shapes.js';
import { propMaterial, U } from './shaders.js';
import { hash2 } from '../core/rng.js';
import { smooth } from '../core/noise.js';
const MAX = 90;
export class Clouds {
  constructor() { const g = cloudShape().build(new THREE.InstancedBufferGeometry()); this.data = new Float32Array(MAX * 8); this.buf = new THREE.InstancedInterleavedBuffer(this.data, 8, 1); this.buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a0', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('a1', new THREE.InterleavedBufferAttribute(this.buf, 4, 4)); this.geo = g; const m = propMaterial(false); m.uniforms = { ...m.uniforms, uZoom: { value: 1 }, uVex: { value: 1 }, uWind: { value: 0 }, uDetail: { value: 0 }, uSky: this.sky = { value: new THREE.Vector3() }, uGnd: this.gnd = { value: new THREE.Vector3() }, uSun: this.sun = { value: new THREE.Vector3() }, uShadowInfo: { value: new THREE.Vector4(1, 1, 1, 0) } }; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.t = 0; }
  setWorld(w) { this.S = w.m.side; this.relief = w.m.relief; this.seed = w.m.seed; }
  update(dt, god, sun, q) {
    this.t += dt; const c = god.cur, S = this.S, h = S / 2, Z = Math.max(2.2, c.D / 260), base = 52, k = Math.max(0, Math.log2(Z)), r = Math.floor(k), f = k - r, sp = base * 2 ** r, reach = Math.min(S * 0.75, Math.max(c.D * 1.6, 560)), alt = (this.relief * 1.02 + 30) * U.uVex.value; let n = 0; const drift = this.t * 1.6 * Z, i0 = Math.ceil((c.x - reach - drift) / sp), i1 = Math.floor((c.x + reach - drift) / sp), j0 = Math.ceil((c.z - reach) / sp), j1 = Math.floor((c.z + reach) / sp), D = this.data, lim = q.dense ? MAX : 50;
    for (let j = j0; j <= j1 && n < lim; j++) for (let i = i0; i <= i1 && n < lim; i++) { const a = hash2(this.seed + 5 + r * 13, i, j); if (a > 0.6) continue; const odd = (i | j) & 1 ? 1 - smooth(0.5, 1, f) : 1, x = i * sp + drift + (hash2(this.seed + 6, i, j) - 0.5) * sp * 0.8, z = j * sp + (hash2(this.seed + 7, i, j) - 0.5) * sp * 0.8, e = Math.max(Math.abs(x), Math.abs(z)); if (e > h * 0.97) continue; const s = 2 ** k * (0.5 + a * 0.8) * smooth(0, 0.12, (h - e) / h) * smooth(0, 0.15, 1 - Math.hypot(x - c.x, z - c.z) / (reach * 1.1)) * odd; if (s < 0.3 * 2 ** k) continue; const o = n * 8; D[o] = x; D[o + 1] = alt * (0.9 + 0.25 * hash2(this.seed + 8, i, j)); D[o + 2] = z; D[o + 3] = s; D[o + 4] = (hash2(this.seed + 9, i, j) - 0.5) * 0.8; D[o + 5] = 20; D[o + 6] = 16777215; D[o + 7] = 0; n++; }
    this.geo.instanceCount = n; this.mesh.visible = n > 0 && !(god.alt < alt * 0.2 && c.pitch > 1.2); this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * 8); this.buf.needsUpdate = true; this.sky.value.copy(U.uSky.value).multiplyScalar(1.5); this.gnd.value.copy(U.uSky.value).multiplyScalar(0.95); this.sun.value.copy(U.uSun.value).multiplyScalar(0.62);
  }
}
