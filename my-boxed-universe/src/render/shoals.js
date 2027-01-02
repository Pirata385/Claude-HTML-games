// Draws shoals (life/shoals.js): one call for all fish of a kind, near ones in full and far ones coarse. The bodies are those
// of creatures/body.js at rest; the shader bends them. Waves run down a fish, a jelly beats, a squid pulses, a crab fidgets.
import * as THREE from 'three';
import { buildBody } from '../creatures/body.js';
import { GENOMES } from '../creatures/genomes.js';
import { SPECIES } from '../creatures/species.js';
import { shoalMaterial } from './shaders.js';
import { coarse } from './coarse.js';
const N = 12;
export class ShoalView {
  constructor() { this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.mat = shoalMaterial(); this.kinds = new Map(); this.tris = 0; this.calls = 0; }
  _kind(id) {
    let k = this.kinds.get(id); if (k) return k; const g = GENOMES[id], t = SPECIES[id].teem || {}; k = [g, coarse(g)].map((G, far) => { const { skin, rig } = buildBody(G, far ? 0 : 1), geo = skin.build(new THREE.InstancedBufferGeometry()), e = { geo, tris: skin.count / 3, n: 0, cap: 0, data: null, buf: null, long: rig.long, tail: geo }; geo.deleteAttribute('aB'); let lo = 1e9; for (let i = 2; i < skin.p.length; i += 3) lo = Math.min(lo, skin.p[i]); e.lo = lo; this._grow(e, 24); e.mesh = new THREE.Mesh(geo, this.mat); e.mesh.frustumCulled = false; e.mesh.visible = false; this.group.add(e.mesh); return e; }); k.mode = t.mode || 0; this.kinds.set(id, k); return k;
  }
  _grow(e, n) { e.cap = n; const old = e.data; e.data = new Float32Array(n * N); if (old) { e.data.set(old.subarray(0, e.n * N)); e.geo.dispose(); } e.buf = new THREE.InstancedInterleavedBuffer(e.data, N, 1); e.buf.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 3; i++) e.geo.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(e.buf, 4, i * 4)); }
  forget() { for (const k of this.kinds.values()) for (const e of k) { e.geo.dispose(); e.mesh.removeFromParent(); } this.kinds.clear(); }
  // fine: metres up to which a fish is drawn in full. see(x, y, z, r): is it in the picture?
  update(list, eye, fine, see) {
    for (const k of this.kinds.values()) for (const e of k) e.n = 0; this.tris = this.calls = 0;
    for (const s of list) { const f = s.f; if (!see(s.x, s.y, s.z, s.r * 2.4 + 2)) continue; const k = this._kind(s.s.id), m = k.mode; for (let i = 0; i < s.n; i++) { const o = i * N0; if (f[o + 7] <= 0) continue; const x = f[o + 3], y = f[o + 4], z = f[o + 5], d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]), e = k[d < fine * (0.6 + 1.6 * k[0].long) ? 0 : 1]; if (e.n >= e.cap) this._grow(e, Math.ceil(e.cap * 1.7)); const q = e.data, j = e.n * N; q[j] = x; q[j + 1] = y; q[j + 2] = z; q[j + 3] = f[o + 7]; q[j + 4] = f[o + 6]; q[j + 5] = f[o + 8] * 50; q[j + 6] = f[o + 9]; q[j + 7] = m; q[j + 8] = e.lo; q[j + 9] = e.long; q[j + 10] = (i * 0.618) % 1; q[j + 11] = s.t.glow ? 1 : 0; e.n++; } }
    for (const k of this.kinds.values()) for (const e of k) { e.geo.instanceCount = e.n; e.mesh.visible = e.n > 0; if (e.n) { e.buf.clearUpdateRanges(); e.buf.addUpdateRange(0, e.n * N); e.buf.needsUpdate = true; this.tris += e.n * e.tris; this.calls++; } }
  }
  render(r, cam) { if (this.calls) r.render(this.group, cam); }
}
const N0 = 10;
