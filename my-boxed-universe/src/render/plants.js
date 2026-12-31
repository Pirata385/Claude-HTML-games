// Every plant shape of a world lives in one pair of textures, and a plant is drawn by reading its triangles from there.
// So hundreds of shapes (species, variants, ages, near and far) need only one draw call per size class.
import * as THREE from 'three';
import { plantMaterial, plantDepth } from './shaders.js';
import { plantMesh, treeMesh, skeleton, stepOf, forgetTrees } from '../plants/mesh.js';
const WIDE = 2048, N = 12, SIZE = [36, 54, 78, 108, 150, 204, 270, 360, 480, 630, 840, 1152, 1536];
export class Plants {
  constructor() {
    this.group = new THREE.Group(); this.dark = new THREE.Group(); this.u = { uForm: { value: null }, uPaint: { value: null } }; this.mat = plantMaterial(this.u); this.depth = plantDepth(this.u); const make = (group, mat) => SIZE.map((size) => { const geo = new THREE.InstancedBufferGeometry(); geo.setDrawRange(0, size); const k = { size, geo, cap: 0, n: 0, data: null, buf: null }; k.mesh = new THREE.Mesh(geo, mat); k.mesh.frustumCulled = false; k.mesh.visible = false; group.add(k.mesh); this._grow(k, 32); return k; }); this.sets = make(this.group, this.mat); this.casts = make(this.dark, this.depth); this.shade = new Float32Array(N * 256); this.shades = 0; this.flora = null; this.forms = new Map(); this.at = 0; this.rows = 0; this.fresh = []; this.most = 700000;
  }
  _grow(k, n) { k.cap = Math.ceil(n * 1.5); const old = k.data; k.data = new Float32Array(k.cap * N); if (old) k.data.set(old.subarray(0, k.n * N)); if (k.buf) k.geo.dispose(); k.buf = new THREE.InstancedInterleavedBuffer(k.data, N, 1); k.buf.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 3; i++) k.geo.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(k.buf, 4, i * 4)); }
  setFlora(flora) { forgetTrees(); this.flora = flora; this.forms.clear(); this.at = 0; this.fresh = []; this._room(96); }
  _room(rows) { const old = this.rows ? [this.u.uForm.value, this.u.uPaint.value] : null, a = new Float32Array(WIDE * rows * 4), b = new Uint8Array(WIDE * rows * 4); if (old && this.at) { a.set(old[0].image.data.subarray(0, this.at * 4)); b.set(old[1].image.data.subarray(0, this.at * 4)); } if (old) old.forEach((t) => t.dispose()); const T = (d, type) => { const t = new THREE.DataTexture(d, WIDE, rows, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; t.whole = true; t.onUpdate = () => { t.whole = false; }; return t; }; this.u.uForm.value = T(a, THREE.FloatType); this.u.uPaint.value = T(b, THREE.UnsignedByteType); this.rows = rows; }
  // Copies a shape into the textures; returns where it starts and how many corners it has.
  _store(g) {
    const n = g.count; if (this.at + n > WIDE * this.rows) this._room(Math.ceil(Math.max(this.rows * 1.6, (this.at + n) / WIDE + 8))); const a = this.u.uForm.value.image.data, b = this.u.uPaint.value.image.data, s = this.at; for (let i = 0; i < n; i++) { const o = (s + i) * 4; a[o] = g.p[i * 3]; a[o + 1] = g.p[i * 3 + 1]; a[o + 2] = g.p[i * 3 + 2]; a[o + 3] = Math.round(g.n[i * 4] + 127) * 65536 + Math.round(g.n[i * 4 + 1] + 127) * 256 + Math.round(g.n[i * 4 + 2] + 127); b[o] = g.c[i * 4]; b[o + 1] = g.c[i * 4 + 1]; b[o + 2] = g.c[i * 4 + 2]; b[o + 3] = g.c[i * 4 + 3]; }
    this.at += n; this.fresh.push([s, n]); let set = 0; while (SIZE[set] < n) set++; return { start: s, count: n, set };
  }
  form(slot, variant, stage, lod) { const k = slot * 1000 + variant * 100 + stage * 10 + lod; let f = this.forms.get(k); if (!f) { f = this._store(plantMesh(this.flora[slot], variant, stage, lod)); this.forms.set(k, f); } return f; }
  // The shape of one tree that lost branches. cuts: [[node, step]]
  scarred(key, slot, variant, stage, cuts, lod) { const k = `${key}|${stage}|${lod}|${cuts.length}`; let f = this.forms.get(k); if (!f) { const d = this.flora[slot]; f = this._store(treeMesh(d, skeleton(d, variant, cuts, stepOf(stage)), stage, lod)); this.forms.set(k, f); } return f; }
  // Sends new shapes to the graphics chip, a few rows at a time instead of the whole texture.
  // They go when a plant is drawn the next time, and in a cave none is drawn for a long while. So whatever has not gone yet waits
  // (three.js empties the list once it has sent it), and a texture that is new goes as a whole however long that takes.
  flush() { if (!this.fresh.length) return; const list = this.fresh; this.fresh = []; const a = Math.floor(list[0][0] / WIDE), e = list[list.length - 1], b = Math.ceil((e[0] + e[1]) / WIDE); for (const t of [this.u.uForm.value, this.u.uPaint.value]) { if (!t.whole && t.updateRanges.length + b - a > this.rows) t.whole = true; if (t.whole) t.clearUpdateRanges(); else for (let r = a; r < b; r++) t.addUpdateRange(r * WIDE * 4, WIDE * 4); t.needsUpdate = true; } }
  // The graphics chip has forgotten everything (or the shapes start anew from the first row).
  again() { for (const t of this.rows ? [this.u.uForm.value, this.u.uPaint.value] : []) { t.whole = true; t.clearUpdateRanges(); t.needsUpdate = true; } }
  // Shapes of hurt trees pile up; past a limit everything is let go and what is in view is stored again.
  begin() { if (this.at > this.most) { this.forms.clear(); this.at = 0; this.fresh = []; this.again(); } for (const k of this.sets) k.n = 0; this.shades = 0; }
  // f: the shape. dark: the shape of its shadow, or null for small things that throw none worth drawing.
  put(f, x, y, z, scale, rot, rank, tint, q, fall, dark) {
    const k = this.sets[f.set]; if (k.n >= k.cap) this._grow(k, k.n + 8); this._fill(k.data, k.n++ * N, f, x, y, z, scale, rot, rank, tint, q, fall); if (!dark) return; if ((this.shades + 1) * N > this.shade.length) { const s = new Float32Array(this.shade.length * 2); s.set(this.shade); this.shade = s; } this._fill(this.shade, this.shades++ * N, dark, x, y, z, scale, rot, rank, tint, q, fall);
  }
  _fill(d, o, f, x, y, z, scale, rot, rank, tint, q, fall) { d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = scale; d[o + 4] = rot; d[o + 5] = rank; d[o + 6] = tint; d[o + 7] = q; d[o + 8] = f.start; d[o + 9] = f.count; d[o + 10] = fall; d[o + 11] = f.set; }
  _send(k) { k.geo.instanceCount = k.n; k.mesh.visible = k.n > 0; if (k.n) { k.buf.clearUpdateRanges(); k.buf.addUpdateRange(0, k.n * N); k.buf.needsUpdate = true; } }
  end() { this.flush(); for (const k of this.sets) this._send(k); }
  clear() { this.begin(); for (const k of this.sets) k.mesh.visible = false; }
  // Only what stands inside the lit square is drawn into the shadow map.
  shadow(r, cam, focus, extent) { for (const k of this.casts) k.n = 0; const S = this.shade, e = extent * 1.15 + 8; for (let i = 0; i < this.shades; i++) { const o = i * N; if (Math.abs(S[o] - focus.x) > e || Math.abs(S[o + 2] - focus.z) > e) continue; const k = this.casts[S[o + 11]]; if (k.n >= k.cap) this._grow(k, k.n + 8); k.data.set(S.subarray(o, o + N), k.n++ * N); } for (const k of this.casts) this._send(k); r.render(this.dark, cam); }
  render(r, cam) { r.render(this.group, cam); }
}
