// What one sees while the eye is under water: how the light goes with the depth, rays that come down through the waves, and
// the fine snow that drifts in every sea. Two draw calls, and only down there.
import * as THREE from 'three';
import { U, shaftMaterial, driftMaterial } from './shaders.js';
import { hash2 } from '../core/rng.js';
import { clamp, lerp, smooth } from '../core/noise.js';
// The sea takes red first and leaves blue; lakes and rivers are green and cloudy.
const SEA = { eat: [0.085, 0.052, 0.043], top: [0.035, 0.29, 0.4], low: [0.0015, 0.011, 0.03], far: [52, 30] }, LAKE = { eat: [0.16, 0.07, 0.12], top: [0.045, 0.2, 0.13], low: [0.003, 0.014, 0.012], far: [26, 17] };
// pool: { level, down, sea } or null above water. Sets the shared uniforms; o: the light of the day (render/sun.js).
export function murky(u, pool, o) {
  const s = u.uSunk.value; if (!pool) { s.y = 0; return; } const K = pool.sea ? SEA : LAKE, day = clamp(o.on, 0.07, 1), q = 1 - Math.exp(-pool.down * 0.062), c = u.uSea.value, fire = c.w > 0.5, tint = fire ? [3, 0.5, 0.12] : [c.x, c.y, c.z]; s.set(pool.level * u.uVex.value, 1, day, pool.down); u.uMurk.value.set(...K.eat); u.uFog.value.set(...K.top.map((v, i) => lerp(v, K.low[i], q) * (pool.sea ? 1 - 0.35 * smooth(0, 1, q) : 1) * tint[i] * day), 1 / lerp(K.far[0], K.far[1], q)); u.uFogMax.value = 1;
}
export class Depths {
  constructor() {
    const quad = (n, salt) => { const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = hash2(salt, i >> 2, i & 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('a0', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
    this.group = new THREE.Group(); this.rays = new THREE.Mesh(quad(34, 611), shaftMaterial()); this.snow = new THREE.Mesh(quad(360, 612), driftMaterial()); for (const m of [this.snow, this.rays]) { m.frustumCulled = false; this.group.add(m); }
  }
  render(r, cam) { const s = U.uSunk.value; if (s.y < 0.5) return; this.rays.visible = s.w < 30 && s.z > 0.2; r.render(this.group, cam); }
}
