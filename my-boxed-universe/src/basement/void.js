// An infinite box on the table: no ground inside, only a small galaxy of lamps over the dark.
import * as THREE from 'three';
import { bulbsMaterial, galaxyMaterial } from '../render/shaders.js';
import { STARS, galaxyOf } from '../cosmos/universe.js';
const quad = () => new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3);
const mesh = (rows, k, mat) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad()); const b = new THREE.InstancedInterleavedBuffer(Float32Array.from(rows.flat()), 4 * k, 1); for (let i = 0; i < k; i++) g.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(b, 4, i * 4)); g.instanceCount = rows.length; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; };
export class Void {
  constructor() { this.group = new THREE.Group(); this.group.position.y = -0.06; this.spin = new THREE.Group(); this.group.add(this.spin); this.on = false; this.gain = { value: 0 }; this.seed = null; }
  show(seed) { if (this.seed === seed) { this.on = true; return; } this.clear(); this.seed = seed; const g = galaxyOf(seed, '0.0'), K = 0.0038, stars = g.stars.map((s) => { const c = STARS[s.cls].glow; return [s.x * K, s.y * K * 1.4, s.z * K, 0.018 + s.r * 0.0012, c[0], c[1], c[2], 0]; }); this.spin.add(mesh([[0, 0, 0, 0.45, 0, 0, -g.turn, (g.kind === 'barred' ? 1 : 0) + 10 * g.arms, ...g.core, -g.wind, ...g.arm, 0.3]], 4, galaxyMaterial({ uGain: this.gain })), mesh(stars, 2, bulbsMaterial({}))); this.on = true; }
  clear() { for (const c of [...this.spin.children]) { c.geometry.dispose(); c.material.dispose(); c.removeFromParent(); } this.on = false; this.seed = null; }
  update(dt, open) { this.group.visible = this.on && open > 0.35; this.spin.rotation.y += dt * 0.06; this.gain.value = 0.55 * Math.max(0, (open - 0.35) / 0.65); }
}
