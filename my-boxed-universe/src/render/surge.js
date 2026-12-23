// The body of the great wave: a sheet that is fine near the crest and coarse over the flood behind it.
import * as THREE from 'three';
import { surgeMaterial } from './shaders.js';
const X = 52, Y = 34;
export class Surge {
  constructor() {
    const q = [], at = (j) => { const k = j / Y; return k < 0.4 ? k / 0.4 * 0.62 : k < 0.7 ? 0.62 + (k - 0.4) / 0.3 * 0.24 : 0.86 + (k - 0.7) / 0.3 * 0.14; }; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = (i / X) * 2 - 1, b = ((i + 1) / X) * 2 - 1, c = at(j), d = at(j + 1); q.push(a, c, b, c, b, d, a, c, b, d, a, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('aQ', new THREE.BufferAttribute(Float32Array.from(q), 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.length / 2 * 3), 3)); this.u = { uFrom: { value: new THREE.Vector4(0, 0, 1, 0) }, uRun: { value: new THREE.Vector4(0, 1, 0, 1) }, uLook: { value: new THREE.Vector3(1, 1, 0) } }; this.mesh = new THREE.Mesh(g, surgeMaterial(this.u)); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  show(a, k) { this.mesh.visible = k > 0.01; this.u.uFrom.value.set(a.x, a.z, a.d[0], a.d[1]); this.u.uRun.value.set(a.run, a.half, a.base, a.H); this.u.uLook.value.set(k, a.reach, a.shore); }
  hide() { this.mesh.visible = false; }
}
