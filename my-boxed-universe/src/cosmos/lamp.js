// A star is a light bulb on a cord that hangs from somewhere far above. One unit is the radius of its glass.
import * as THREE from 'three';
import { Geo } from '../render/geo.js';
import { lathe } from '../basement/box.js';
import { bulbMaterial, capMaterial, glowMaterial } from '../render/shaders.js';
const K = 1 / 0.064;
let glass = null, cap = null; const parts = () => { if (!glass) { const g = new Geo(), s = new Geo(); lathe(g, [[0.0, -0.072], [0.03, -0.066], [0.052, -0.048], [0.064, -0.02], [0.064, 0.006], [0.054, 0.032], [0.038, 0.056], [0.03, 0.08]].map((p) => p.map((v) => v * K)), 18, [255, 255, 255]); lathe(s, [[0.03, 0.078], [0.036, 0.08], [0.036, 0.118], [0.03, 0.134], [0.012, 0.146], [0.007, 0.16]].map((p) => p.map((v) => v * K)), 12, [92, 92, 100]); s.tube([0, 2.3, 0], [0, 46, 0], 0.07, 0.05, 5, [58, 56, 60]); glass = g.build(); cap = s.build(); } return [glass, cap]; };
export class Lamp {
  constructor() { const [g, c] = parts(); this.u = { uCol: { value: new THREE.Vector3(1, 1, 1) }, uOn: { value: 1 } }; this.gu = { uCol: { value: new THREE.Vector3(1, 1, 1) }, uSize: { value: 5 } }; this.group = new THREE.Group(); this.glass = new THREE.Mesh(g, bulbMaterial(this.u)); this.cap = new THREE.Mesh(c, capMaterial({ uCol: this.u.uCol })); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.glow = new THREE.Mesh(q, glowMaterial(this.gu)); for (const m of [this.glass, this.cap, this.glow]) m.frustumCulled = false; this.group.add(this.glass, this.cap, this.glow); }
  // size: radius of the glass, on: 0..1, glow: how strongly the air or the eye shows its light, reach: how far that goes in radii
  set(size, col, on, glow = 1, reach = 5) { this.group.scale.setScalar(size); this.u.uCol.value.set(...col).multiplyScalar(on); this.u.uOn.value = on; this.gu.uCol.value.set(...col).multiplyScalar(on * glow); this.gu.uSize.value = size * reach; this.glow.visible = on * glow > 0.01; }
}
