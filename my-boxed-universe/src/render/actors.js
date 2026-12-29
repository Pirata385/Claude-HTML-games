// One instanced mesh per kind of body, near and far. Everybody's bones share one float texture, refilled every frame.
import * as THREE from 'three';
import { layered, COATS } from './layers.js';
import { actorMaterial, actorDepth, senseMaterial } from './shaders.js';
const N = 16, WIDE = 1024;
export class Actors {
  constructor(rows = 24) {
    this.rows = rows; this.bones = new Float32Array(WIDE * rows * 4); this.tex = new THREE.DataTexture(this.bones, WIDE, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true; this.u = { uBones: { value: this.tex } }; this.mat = actorMaterial(this.u); this.depth = actorDepth(this.u); this.warm = senseMaterial(this.u); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.kinds = new Map(); this.at = 0; this.cx = this.cz = 0; this.cr = 1e18;
  }
  // make: function that returns [near skin, far skin]; called once, when the kind is first seen.
  // paint: a material of its own, for bodies that are not made of flesh
  kind(id, make, paint = null) {
    let k = this.kinds.get(id); if (k) return k; k = make().map((skin) => { if (!skin) return null; const g = layered(skin, 0.014, COATS).build(new THREE.InstancedBufferGeometry()), e = { geo: g, own: paint, tris: skin.count / 3, cap: 0, n: 0, m: 0, data: null, buf: null }; this._grow(e, 8); e.mesh = new THREE.Mesh(g, paint || this.mat); e.mesh.frustumCulled = false; e.mesh.visible = false; this.group.add(e.mesh); return e; }); this.kinds.set(id, k); return k;
  }
  drop(id) { const k = this.kinds.get(id); if (!k) return; this.kinds.delete(id); for (const e of k) if (e) { e.geo.dispose(); e.mesh.removeFromParent(); } }
  _grow(e, n) { e.cap = Math.ceil(n * 1.5); const old = e.data; e.data = new Float32Array(e.cap * N); if (old) e.data.set(old.subarray(0, e.n * N)); if (e.buf) e.geo.dispose(); e.buf = new THREE.InstancedInterleavedBuffer(e.data, N, 1); e.buf.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 4; i++) e.geo.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(e.buf, 4, i * 4)); }
  begin() { this.at = 0; this.mine = null; /* the kind of the player's own dragon */ for (const k of this.kinds.values()) for (const e of k) if (e) e.n = e.m = 0; }
  // Whoever is farther than r from here casts no shadow. To be said before anybody is put.
  shade(x, z, r) { this.cx = x; this.cz = z; this.cr = r * r; }
  // Room for some bones: where to write the matrices, or -1 when the texture is full.
  room(bones) { const at = this.at; if (at + bones * 3 > WIDE * this.rows) return -1; this.at += bones * 3; return at; }
  put(k, far, x, y, z, scale, yaw, base, size, tints, mask, hold = 0, own = 0, sear = 0, cast = true) { const e = k[far] || k[0]; if (e.n >= e.cap) this._grow(e, e.n + 4); const d = e.data; let o = e.n * N; /* those with a shadow come first: e.m of them */ if (cast && (x - this.cx) ** 2 + (z - this.cz) ** 2 < this.cr) { const f = e.m++ * N; if (f !== o) { d.copyWithin(o, f, f + N); o = f; } } d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = scale; d[o + 4] = yaw; d[o + 5] = base; d[o + 6] = size; d[o + 7] = tints[4] || 0; d[o + 8] = tints[0]; d[o + 9] = tints[1]; d[o + 10] = tints[2]; d[o + 11] = tints[3]; d[o + 12] = mask; d[o + 13] = hold; d[o + 14] = own; d[o + 15] = sear; e.n++; }
  end() { if (this.at) this.tex.needsUpdate = true; for (const k of this.kinds.values()) for (const e of k) if (e) { e.geo.instanceCount = e.n; e.mesh.visible = e.n > 0; if (e.n) { e.buf.clearUpdateRanges(); e.buf.addUpdateRange(0, e.n * N); e.buf.needsUpdate = true; } } }
  shadow(r, cam) { for (const k of this.kinds.values()) for (const e of k) if (e) { e.mesh.material = this.depth; e.geo.instanceCount = e.m; e.mesh.visible = e.m > 0; } r.render(this.group, cam); for (const k of this.kinds.values()) for (const e of k) if (e) { e.mesh.material = e.own || this.mat; e.geo.instanceCount = e.n; e.mesh.visible = e.n > 0; } }
  render(r, cam) { r.render(this.group, cam); }
  sense(r, cam) { const me = [...this.kinds].filter(([k, q]) => k === 'hero' || k.startsWith('hero~') || k.startsWith('kit~') || q === this.mine).map(([, k]) => [k[0].mesh, k[0].mesh.visible]); for (const [m] of me) m.visible = false; for (const k of this.kinds.values()) for (const e of k) if (e) e.mesh.material = this.warm; r.render(this.group, cam); for (const [m, was] of me) m.visible = was; for (const k of this.kinds.values()) for (const e of k) if (e) e.mesh.material = e.own || this.mat; }
}
