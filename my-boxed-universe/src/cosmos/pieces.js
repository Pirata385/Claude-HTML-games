// A world that was cut, as a picture: two to eight pieces with their insides laid open, a little apart, and the glowing
// line while the cut is still being drawn. All pieces are the same ball; each one only shows its own part of it.
import * as THREE from 'three';
import { globeMaterial, coreMaterial, seamMaterial } from '../render/shaders.js';
import { sideMap, walls, drift, SIDE, MOST } from './seam.js';
const V3 = (a = [0, 0, 0]) => new THREE.Vector3(...a), three = (f) => ({ value: Array.from({ length: MOST }, (_, i) => f(i)) });
// What a globe needs to know so that it can hide what does not belong to it. want: which side of every cut; 0 does not care.
export const whole = () => ({ uHalves: { value: null }, uE: three(() => V3()), uX: three(() => V3()), uY: three(() => V3()), uZ: three(() => V3([0, 0, 1])), uWant: { value: V3() }, uHeat: { value: V3() }, uSpan: { value: new THREE.Vector2(SIDE.span, SIDE.deep) } });
export class Pieces {
  // u: the uniforms of the whole world, shell: colour of its crust, rubble: a mesh of crumbs
  constructor(u, geometry, shell, cuts, rubble) {
    this.group = new THREE.Group(); this.cuts = cuts; const m = sideMap(cuts), t = this.map = new THREE.DataTexture(m.d, m.n, m.n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const own = this.own = whole(); own.uHalves.value = t; this.ways = cuts.map(drift); cuts.forEach((c, i) => { const q = c.lens; own.uE.value[i].set(...q.e); own.uX.value[i].set(...q.U).divideScalar(q.t); own.uY.value[i].set(...q.V).divideScalar(q.t); own.uZ.value[i].set(...q.W); });
    this.lids = cuts.map((c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(walls(c), 3)); return g; }); this.sides = []; for (let n = 0; n < 1 << cuts.length; n++) {
      const want = [0, 1, 2].map((i) => (i >= cuts.length ? 0 : n & (1 << i) ? -1 : 1)), g = new THREE.Group(), skin = new THREE.Mesh(geometry, globeMaterial({ ...u, ...own, uWant: { value: V3(want) } })); skin.frustumCulled = false; g.add(skin); this.lids.forEach((lid, k) => { const w = want.slice(); w[k] = 0; const c = new THREE.Mesh(lid, coreMaterial({ ...own, uShell: { value: shell }, uWant: { value: V3(w) } })); c.frustumCulled = false; g.add(c); }); this.group.add(g); this.sides.push({ g, skin, want });
    }
    this.rubble = rubble; if (rubble) this.group.add(rubble);
  }
  // gaps: how far each cut stands open; heat: how much its edges still glow, 0..1
  set(gaps, heat, r) { const q = new THREE.Quaternion(), a = V3(); for (const e of this.sides) { e.g.position.set(0, 0, 0); e.g.quaternion.identity(); this.ways.forEach((w, i) => { const k = e.want[i]; e.g.position.addScaledVector(a.set(...w), k * gaps[i]); e.g.quaternion.premultiply(q.setFromAxisAngle(a.set(...this.cuts[i].lens.W), k * gaps[i] * 0.42)); }); } this.own.uHeat.value.set(heat[0] || 0, heat[1] || 0, heat[2] || 0); if (this.rubble) { const s = gaps[gaps.length - 1]; this.rubble.visible = s > 0.02; this.rubble.scale.setScalar(Math.min(1, s / 0.12) * 0.62 / r); } }
  shape(geometry) { for (const e of this.sides) e.skin.geometry = geometry; }
  dispose() { this.map.dispose(); for (const l of this.lids) l.dispose(); for (const e of this.sides) for (const m of e.g.children) m.material.dispose(); if (this.rubble) { this.rubble.geometry.dispose(); this.rubble.material.dispose(); } this.group.removeFromParent(); }
}
// The glowing line: a ribbon on the skin.
const LONG = 700;
export class Trace {
  constructor() { this.pos = new Float32Array(LONG * 6 * 3); this.mid = new Float32Array(LONG * 6); this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('aM', new THREE.BufferAttribute(this.mid, 1)); this.mesh = new THREE.Mesh(this.geo, seamMaterial({})); this.mesh.frustumCulled = false; }
  show(l, wide) { let n = 0; const P = this.pos, put = (p, m) => { P[n * 3] = p[0]; P[n * 3 + 1] = p[1]; P[n * 3 + 2] = p[2]; this.mid[n++] = m; }, edge = l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), s = [p[1] * d[2] - p[2] * d[1], p[2] * d[0] - p[0] * d[2], p[0] * d[1] - p[1] * d[0]], q = Math.hypot(...s) || 1; return [1, -1].map((k) => p.map((v, e) => v * 1.012 + s[e] / q * wide * k)); }); for (let i = 1; i < l.length && i < LONG; i++) { const [a, b] = edge[i - 1], [c, d] = edge[i]; put(a, 1); put(b, -1); put(c, 1); put(b, -1); put(d, -1); put(c, 1); } this.geo.setDrawRange(0, n); for (const k of ['position', 'aM']) this.geo.getAttribute(k).needsUpdate = true; this.mesh.visible = n > 0; }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
