// Small lights that shine through everything: what somebody with inner sight knows to be there. One draw call.
import * as THREE from 'three';
const MOST = 80;
export class Glints {
  constructor() { const g = this.geo = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3); this.c = new THREE.BufferAttribute(new Float32Array(MOST * 4), 4); for (const a of [this.p, this.c]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('aCol', this.c); this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aCol; varying vec4 vC; void main() { vC = aCol; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(260.0 / -p.z, 5.0, 26.0); }', fragmentShader: 'varying vec4 vC; void main() { vec2 q = abs(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - q.x - q.y) + 0.6 * max(0.0, 1.0 - length(q) * 1.6); a = floor(a * 5.0 + 0.5) / 5.0; if (a <= 0.0) discard; gl_FragColor = vec4(vC.rgb * a * vC.a, 1.0); }' })); this.mesh.frustumCulled = false; this.group = new THREE.Group(); this.group.add(this.mesh); this.n = 0; }
  // l: [[x, y, z, colour 0..255, how bright]]
  show(l) { this.n = Math.min(MOST, l.length); for (let i = 0; i < this.n; i++) { const [x, y, z, c, a] = l[i]; this.p.setXYZ(i, x, y, z); this.c.setXYZW(i, c[0] / 255, c[1] / 255, c[2] / 255, a); } this.p.needsUpdate = this.c.needsUpdate = true; this.geo.setDrawRange(0, this.n); }
  render(r, cam) { if (this.n) r.render(this.group, cam); }
}
