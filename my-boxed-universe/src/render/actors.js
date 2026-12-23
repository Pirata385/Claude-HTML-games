// One instanced mesh per kind of body, near and far. Everybody's bones share one float texture, refilled every frame.
import * as THREE from 'three';
import { actorMaterial, actorDepth, senseMaterial } from './shaders.js';
const N = 16, WIDE = 1024;
export class Actors {
  constructor(rows = 24) {
    this.rows = rows; this.bones = new Float32Array(WIDE * rows * 4); this.tex = new THREE.DataTexture(this.bones, WIDE, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true; this.u = { uBones: { value: this.tex } }; this.mat = actorMaterial(this.u); this.depth = actorDepth(this.u); this.warm = senseMaterial(this.u); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.kinds = new Map(); this.at = 0;
  }
  // make: function that returns [near skin, far skin]; called once, when the kind is first seen.
  kind(id, make) {
    let k = this.kinds.get(id); if (k) return k; k = make().map((skin) => { if (!skin) return null; const g = skin.build(new THREE.InstancedBufferGeometry()), e = { geo: g, tris: skin.count / 3, cap: 0, n: 0, data: null, buf: null }; this._grow(e, 8); e.mesh = new THREE.Mesh(g, this.mat); e.mesh.frustumCulled = false; e.mesh.visible = false; this.group.add(e.mesh); return e; }); this.kinds.set(id, k); return k;
  }
  drop(id) { const k = this.kinds.get(id); if (!k) return; this.kinds.delete(id); for (const e of k) if (e) { e.geo.dispose(); e.mesh.removeFromParent(); } }
  _grow(e, n) { e.cap = Math.ceil(n * 1.5); const old = e.data; e.data = new Float32Array(e.cap * N); if (old) e.data.set(old.subarray(0, e.n * N)); if (e.buf) e.geo.dispose(); e.buf = new THREE.InstancedInterleavedBuffer(e.data, N, 1); e.buf.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 4; i++) e.geo.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(e.buf, 4, i * 4)); }
  begin() { this.at = 0; for (const k of this.kinds.values()) for (const e of k) if (e) e.n = 0; }
  // Room for some bones: where to write the matrices, or -1 when the texture is full.
  room(bones) { const at = this.at; if (at + bones * 3 > WIDE * this.rows) return -1; this.at += bones * 3; return at; }
  put(k, far, x, y, z, scale, yaw, base, size, tints, mask, hold = 0) { const e = k[far] || k[0]; if (e.n >= e.cap) this._grow(e, e.n + 4); const o = e.n * N, d = e.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = scale; d[o + 4] = yaw; d[o + 5] = base; d[o + 6] = size; d[o + 7] = 0; d[o + 8] = tints[0]; d[o + 9] = tints[1]; d[o + 10] = tints[2]; d[o + 11] = tints[3]; d[o + 12] = mask; d[o + 13] = hold; e.n++; }
  end() { if (this.at) this.tex.needsUpdate = true; for (const k of this.kinds.values()) for (const e of k) if (e) { e.geo.instanceCount = e.n; e.mesh.visible = e.n > 0; if (e.n) { e.buf.clearUpdateRanges(); e.buf.addUpdateRange(0, e.n * N); e.buf.needsUpdate = true; } } }
  shadow(r, cam) { for (const k of this.kinds.values()) for (const e of k) if (e) e.mesh.material = this.depth; r.render(this.group, cam); for (const k of this.kinds.values()) for (const e of k) if (e) e.mesh.material = this.mat; }
  render(r, cam) { r.render(this.group, cam); }
  sense(r, cam) { const me = this.kinds.get('hero'), was = me && me[0].mesh.visible; if (me) me[0].mesh.visible = false; for (const k of this.kinds.values()) for (const e of k) if (e) e.mesh.material = this.warm; r.render(this.group, cam); if (me) me[0].mesh.visible = was; for (const k of this.kinds.values()) for (const e of k) if (e) e.mesh.material = this.mat; }
}
