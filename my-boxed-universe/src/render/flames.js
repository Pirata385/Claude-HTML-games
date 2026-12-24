// Flames one can stand beside: upright sheets that face the eye, each a tongue of fire worked out on the graphics chip.
// They stand on whatever burns; from far away the motes of effects.js do.
import * as THREE from 'three';
import { fireMaterial } from './shaders.js';
const N = 12, MAX = 220;
export const NEAR = 62, FADE = 16; // metres in which they are drawn, and in which they come up
// Where the flame of a thing stands: x, y, z on it, height, width.
export const FIRES = { TORCH: [[0.02, 2.05, 0.02, 0.78, 0.42]], BRAZIER: [[0, 0.92, 0, 1.25, 0.95]], CAMPFIRE: [[0, 0.16, 0, 1.55, 1.15], [0.1, 0.16, 0.12, 1.1, 0.9]], STAKE: [[0, 1.06, 0, 0.8, 0.42]], SCONCE: [[0, 0.33, 0.26, 0.74, 0.4]], HEARTH: [[0, 0.2, 0.02, 0.95, 0.95], [-0.14, 0.2, 0.06, 0.7, 0.6]], FIREPIT: [[0, 0.12, 0, 1.3, 1]] };
export class Flames {
  constructor() {
    this.data = new Float32Array(MAX * N); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); this.buf = new THREE.InstancedInterleavedBuffer(this.data, N, 1); this.buf.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 3; i++) g.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)); g.instanceCount = 0; this.mesh = new THREE.Mesh(g, fireMaterial()); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false; this.n = 0; this.most = MAX; this.l = []; this.x = this.y = this.z = 0;
  }
  begin(x, y, z) { this.x = x; this.y = y; this.z = z; this.l.length = 0; }
  // Drawn space. h, w: metres, heat 0..1, tint: [r, g, b] 0..255 for fire of another kind
  put(x, y, z, h, w, heat, seed = 0, tint = null, own = 0) { if (heat < 0.03) return; const d = Math.hypot(x - this.x, y + h * 0.4 - this.y, z - this.z); if (d > NEAR) return; const k = Math.min(1, (NEAR - d) / FADE); this.l.push([d, x, y, z, h, w, heat * k, seed, tint, own]); }
  // The flames of things that stand somewhere. l: [{ k, x, y, z, yaw, s, big }]
  things(l, vex = 1) { for (const p of l) { const F = FIRES[p.k]; if (!F) continue; const c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0), S = p.s || 1; F.forEach(([x, y, z, h, w], i) => this.put(p.x + (x * c + z * s) * S, (p.y + y * S) * vex, p.z + (-x * s + z * c) * S, h * S, w * S, 1, ((p.x * 7.3 + p.z * 3.1 + i * 11) % 40 + 40) % 40)); } }
  end() {
    const l = this.l; l.sort((a, b) => a[0] - b[0]); this.n = Math.min(l.length, this.most, MAX); const D = this.data; for (let i = 0; i < this.n; i++) { const q = l[this.n - 1 - i], o = i * N, t = q[8]; D[o] = q[1]; D[o + 1] = q[2]; D[o + 2] = q[3]; D[o + 3] = q[4]; D[o + 4] = q[5]; D[o + 5] = q[7]; D[o + 6] = q[6]; D[o + 7] = t ? 1 : q[9] ? 2 : 0; /* 2: held before the eyes */ if (t) { D[o + 8] = t[0] / 255; D[o + 9] = t[1] / 255; D[o + 10] = t[2] / 255; } }
    this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * N); this.buf.needsUpdate = true; }
  }
  render(r, cam) { if (this.n) r.render(this.mesh, cam); }
}
