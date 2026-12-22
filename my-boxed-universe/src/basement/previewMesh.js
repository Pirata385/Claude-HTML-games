// The small world shown inside a box on the table. While a world forms, the relief glides from one stage to the next.
import * as THREE from 'three';
import { Geo } from '../render/geo.js';
import { roomMaterial } from '../render/shaders.js';
import { shapes } from '../plants/shapes.js';
import { PN } from '../terrain/preview.js';
import { PROP_COUNT, P } from '../plants/types.js';
import { buildings } from '../build/models.js';
let models = null, houses = null; const SCALE = 0.0094;
export class PreviewMesh {
  constructor(roomU) {
    this.u = { ...roomU, uMorph: { value: 1 } }; this.mat = roomMaterial(this.u); this.mat.vertexShader = this.mat.vertexShader.replace('in vec4 aN,aC;', 'in vec4 aN,aC,aO; uniform float uMorph;').replace('vec4 w=modelMatrix*vec4(position,1.);', 'vec4 w=modelMatrix*vec4(position.x,mix(aO.w,position.y,uMorph),position.z,1.);').replace('vC=aC;', 'vC=vec4(mix(aO.rgb,aC.rgb,uMorph),1.);');
    this.group = new THREE.Group(); this.ground = null; this.trees = null; this.last = null; this.u.uMorph.value = 1; this.treeMat = roomMaterial(roomU);
  }
  show(p, morph) {
    const n = PN, tris = (n - 1) * (n - 1) * 2, pos = new Float32Array(tris * 9), nor = new Int8Array(tris * 12), col = new Uint8Array(tris * 12), old = new Float32Array(tris * 12), from = morph && this.last; let q = 0;
    const vert = (i, j) => { const k = j * n + i; pos[q * 3] = i / (n - 1) - 0.5; pos[q * 3 + 1] = p.h[k]; pos[q * 3 + 2] = j / (n - 1) - 0.5; for (let e = 0; e < 3; e++) { col[q * 4 + e] = p.c[k * 3 + e]; old[q * 4 + e] = (from ? this.last.c[k * 3 + e] : 128) / 255; } col[q * 4 + 3] = 255; old[q * 4 + 3] = from ? this.last.h[k] : -0.03; q++; };
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) for (const t of [[[i, j], [i, j + 1], [i + 1, j]], [[i + 1, j], [i, j + 1], [i + 1, j + 1]]]) { const s = q; for (const [a, b] of t) vert(a, b); const a = s * 3, b = a + 3, c = a + 6, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 127 / (Math.hypot(x, y, z) || 1); for (let e = 0; e < 3; e++) { nor[(s + e) * 4] = x * l; nor[(s + e) * 4 + 1] = y * l; nor[(s + e) * 4 + 2] = z * l; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aO', new THREE.BufferAttribute(old, 4)); this._swap('ground', new THREE.Mesh(g, this.mat)); this.last = p; this.u.uMorph.value = morph ? 0 : 1; this.morphing = !!morph; this._swap('trees', p.start ? this._trees(p) : null);
  }
  _swap(k, m) { if (this[k]) { this[k].geometry.dispose(); this[k].removeFromParent(); } this[k] = m; if (m) { m.frustumCulled = false; this.group.add(m); } }
  _trees(p) {
    models = models || shapes(); const g = new Geo(); for (let t = 0; t < PROP_COUNT; t++) { const m = models[t] && models[t][1]; if (!m || t === P.GRASS) continue; for (let i = p.start[t]; i < p.start[t + 1]; i++) { const o = i * 8, s = p.props[o + 3] * SCALE, c = Math.cos(p.props[o + 4]), k = Math.sin(p.props[o + 4]), T = p.props[o + 6], tint = [Math.floor(T / 65536), Math.floor(T / 256) % 256, T % 256]; for (let v = 0; v < m.count; v++) { const x = m.p[v * 3], y = m.p[v * 3 + 1], z = m.p[v * 3 + 2], nx = m.n[v * 4], nz = m.n[v * 4 + 2], leaf = m.c[v * 4 + 3] > 80; g.p.push(p.props[o] + (x * c - z * k) * s, p.props[o + 1] + y * s, p.props[o + 2] + (x * k + z * c) * s); g.n.push(nx * c - nz * k, m.n[v * 4 + 1], nx * k + nz * c, 0); for (let e = 0; e < 3; e++) g.c.push(leaf ? Math.min(255, tint[e] * m.c[v * 4 + e] / 255 * 1.12) : m.c[v * 4 + e]); g.c.push(255); } } }
    if (p.homes && p.homes.length) { houses = houses || buildings(); const rgb = (T) => [Math.floor(T / 65536), Math.floor(T / 256) % 256, T % 256], H = p.homes; for (let i = 0; i + 7 < H.length; i += 8) { const m = (houses[H[i + 5]] || [])[1]; if (!m) continue; const s = H[i + 3], c = Math.cos(H[i + 4]), k = Math.sin(H[i + 4]), roof = rgb(H[i + 6]), flag = rgb(H[i + 7]); for (let v = 0; v < m.count; v++) { const x = m.p[v * 3], y = m.p[v * 3 + 1], z = m.p[v * 3 + 2], nx = m.n[v * 4], nz = m.n[v * 4 + 2], a = m.c[v * 4 + 3], t = a > 40 && a < 70 ? roof : a > 90 && a < 120 ? flag : null; g.p.push(H[i] + (x * c - z * k) * s, H[i + 1] + y * s, H[i + 2] + (x * k + z * c) * s); g.n.push(nx * c - nz * k, m.n[v * 4 + 1], nx * k + nz * c, 0); for (let e = 0; e < 3; e++) g.c.push(t ? t[e] * m.c[v * 4 + e] / 255 : m.c[v * 4 + e]); g.c.push(255); } } } return new THREE.Mesh(g.build(), this.treeMat);
  }
  update(dt) { if (this.morphing) { this.u.uMorph.value = Math.min(1, this.u.uMorph.value + dt * 1.7); if (this.u.uMorph.value >= 1) this.morphing = false; } }
  dispose() { this._swap('ground', null); this._swap('trees', null); }
}
