// Chooses which squares to show, asks the workers for them and keeps their meshes. Also gathers all visible plants
// into one instanced mesh per kind, so the number of draw calls stays flat however many trees there are.
import * as THREE from 'three';
import { groundMaterial, groundDepth, waterMaterial, propMaterial, propDepth, U } from '../render/shaders.js';
import { shapes } from '../plants/shapes.js';
import { Plants } from '../render/plants.js';
import { ageOf, stageAt, variantOf, luckOf } from '../plants/age.js';
import { Grove } from '../plants/grove.js';
import { makeFlora } from '../plants/flora.js';
import { P, PROP_COUNT } from '../plants/types.js';
import { leafLevel, RES } from './tile.js';
import { BIOMES } from '../world/biomes.js';
import { bent, horizon } from '../render/bend.js';
import { tinter } from '../cosmos/tint.js';
const id = (l, x, z) => `${l}/${x}/${z}`;
const COARSE = (() => { const n = RES + 1, q = []; for (let j = 0; j < RES; j += 2) for (let i = 0; i < RES; i += 2) { const a = j * n + i, b = a + 2, c = a + 2 * n, d = c + 2; q.push(a, c, b, b, c, d); } return new THREE.BufferAttribute(new Uint16Array(q), 1); })();
const SHEET = (() => { const n = RES / 2 + 1, q = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; q.push(a, c, b, b, c, d); } return new THREE.BufferAttribute(new Uint16Array(q), 1); })();
const LOW = new Set([P.REED, P.FERN, P.FLOWER, P.CREEPER, P.LOG]); // too small to throw a shadow worth drawing
export class Terrain {
  constructor(pool, q) {
    this.pool = pool; this.q = q; this.group = new THREE.Group(); this.waterGroup = new THREE.Group(); this.propGroup = new THREE.Group(); this.castGroup = new THREE.Group(); this.nodes = new Map(); this.epoch = 0; this.count = 0; this.asked = new Map(); this.marks = new Map(); this.frame = 0; this.stamp = 0; this.world = null; this.draw = []; this.prev = new Set(); this.sig = 0; this.frustum = new THREE.Frustum(); this.box = new THREE.Box3(); this.ball = new THREE.Sphere(); this.m4 = new THREE.Matrix4();
    this.fadeG = { value: 1 }; this.fadeW = { value: 1 }; this.mats = { ground: groundMaterial(null), arriving: groundMaterial(this.fadeG), gdepth: groundDepth(), water: waterMaterial(this.fadeW), prop: propMaterial(false), grass: propMaterial(true), pdepth: propDepth() };
    this.plants = new Plants(); this.extra = []; this.year = 0; this.grove = null; this.kinds = shapes().map((pair, t) => pair.map((geo) => { if (!geo || t !== P.GRASS) return null; const g = geo.build(new THREE.InstancedBufferGeometry()), k = { geo: g, cap: 0, n: 0, data: null, buf: null, tris: geo.count / 3 }; this._grow(k, 64); k.mesh = new THREE.Mesh(g, t === P.GRASS ? this.mats.grass : this.mats.prop); k.mesh.frustumCulled = false; k.mesh.visible = false; k.grass = t === P.GRASS; this.propGroup.add(k.mesh); return k; }));
    for (const g of [this.group, this.waterGroup, this.propGroup, this.castGroup]) g.matrixAutoUpdate = false;
  }
  _grow(k, n) { k.cap = Math.ceil(n * 1.5); const old = k.data; k.data = new Float32Array(k.cap * 8); if (old) k.data.set(old); if (k.buf) k.geo.dispose(); k.buf = new THREE.InstancedInterleavedBuffer(k.data, 8, 1); k.buf.setUsage(THREE.DynamicDrawUsage); k.geo.setAttribute('a0', new THREE.InterleavedBufferAttribute(k.buf, 4, 0)); k.geo.setAttribute('a1', new THREE.InterleavedBufferAttribute(k.buf, 4, 4)); }
  setWorld(world) { this.clear(); this.marks.clear(); this.world = world; world.flora = world.flora || makeFlora(world.m.params); this.plants.setFlora(world.flora); this.ageSig = 0; this.epoch++; this.leaf = leafLevel(world.m.side); this.tall = world.m.relief - world.floor > 170; this.under = false; this.pool.all({ t: 'world', macro: world.m, patch: world.edits.full(), deep: world.deep && world.deep.list, epoch: this.epoch }); }
  resend() { if (!this.world) return; this.epoch++; for (const n of this.nodes.values()) n.pending = false; this.asked.clear(); this.pool.all({ t: 'world', macro: this.world.m, patch: this.world.edits.full(), deep: this.world.deep && this.world.deep.list, marks: [...this.marks], epoch: this.epoch }); }
  clear() { for (const n of this.nodes.values()) this._free(n); this.nodes.clear(); this.asked.clear(); this.draw = []; this.prev.clear(); this.sig = 0; this.world = null; this.plants.clear(); for (const pair of this.kinds) for (const k of pair) if (k) { k.mesh.visible = false; k.n = 0; } }
  _free(n) { if (n.cast && n.cast.geometry !== n.mesh.geometry) n.cast.geometry.dispose(); if (n.cast) n.cast.removeFromParent(); n.cast = null; for (const m of [n.mesh, n.water]) if (m) { m.geometry.dispose(); m.removeFromParent(); } n.mesh = n.water = null; n.tile = null; }
  node(l, x, z) { const k = id(l, x, z); let n = this.nodes.get(k); if (!n) { const T = this.world.m.side / 2 ** l; n = { key: k, no: ++this.count, l, x, z, T, x0: x * T - this.world.half, z0: z * T - this.world.half, tile: null, mesh: null, water: null, fade: 1, leave: 0, used: 0, pending: false, dirty: 0, opt: { air: 0, lev: 0, grass: 0 } }; this.nodes.set(k, n); } return n; }
  // On a round world squares beyond the edge are the ones from the other side again. This is where in the map a square lies.
  _home(n) { const m = 2 ** n.l, w = (v) => ((v % m) + m) % m; return this.world.wrap ? [w(n.x), w(n.z)] : [n.x, n.z]; }
  lookup(no) { return this.asked.get(no); }
  // Whoever looks has walked over the seam and is put back into the map; every square goes along, so nothing changes on screen.
  shift(dx, dz) { const old = [...this.nodes.values()]; this.nodes.clear(); for (const n of old) { n.x += Math.round(dx / n.T); n.z += Math.round(dz / n.T); n.x0 += dx; n.z0 += dz; n.key = id(n.l, n.x, n.z); this.nodes.set(n.key, n); for (const m of [n.mesh, n.water, n.cast]) if (m) { m.matrix.elements[12] += dx; m.matrix.elements[14] += dz; m.matrixWorld.copy(m.matrix); } if (n.tile) { const p = n.tile.props; for (let i = 0; i < p.length; i += 8) { p[i] += dx; p[i + 2] += dz; } } } this.sig = -1; }
  // The player changed something inside this rectangle.
  touch(b) { const w = this.world, p = w.edits.drain(); this.stamp++; this.pool.all({ t: 'patch', patch: p }); const S = w.m.side, O = w.wrap ? [-2 * S, -S, 0, S, 2 * S] : [0]; for (const n of this.nodes.values()) { const e = n.T / RES * 2 + 1; for (const X of O) for (const Z of O) if (n.x0 - e < b.x1 + X && n.x0 + n.T + e > b.x0 + X && n.z0 - e < b.z1 + Z && n.z0 + n.T + e > b.z0 + Z) n.dirty = this.stamp; } }
  // Streets, yards and fields. box: what to draw again; null when the squares have not been asked for yet.
  setMarks(list, box) { for (const [k, m] of list) if (m) this.marks.set(k, m); else this.marks.delete(k); this.pool.all({ t: 'marks', list }); if (box) this.touch(box); }
  touchAll() { const h = this.world.half; this.touch({ x0: -h, z0: -h, x1: h, z1: h }); }
  receive(m) {
    if (m.epoch !== this.epoch || !this.world) return; const n = this.asked.get(m.key); if (!n) return; this.asked.delete(m.key); if (this.nodes.get(n.key) !== n) return; n.pending = false; const t = m.tile; if (!t) return; const had = !!n.mesh, fade = n.fade; this._free(n); n.tile = t; { const X = n.x0 - t.x0, Z = n.z0 - t.z0; if (X || Z) for (let i = 0; i < t.props.length; i += 8) { t.props[i] += X; t.props[i + 2] += Z; } } n.stamp = t.stamp; if (n.dirty <= t.stamp) n.dirty = 0; n.opt = n.asked;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(t.nrm, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(t.col, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(t.mat, 4, true)); g.setIndex(new THREE.BufferAttribute(t.idx, 1));
    n.mesh = this._mesh(g, this.mats.arriving, n, this.fadeG, this.group);
    // Plain squares cast their shadow from every second vertex, sunk a little so that they never shade themselves.
    let sg = g; if (t.plain) { sg = new THREE.BufferGeometry(); sg.setAttribute('position', g.getAttribute('position')); sg.setIndex(COARSE); } else if (t.cast) { sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(t.cast, 3)); sg.setIndex(SHEET); t.cast = null; } else if (t.hidden < t.idx.length) { sg = new THREE.BufferGeometry(); sg.setAttribute('position', g.getAttribute('position')); sg.setIndex(g.index); sg.setDrawRange(0, t.hidden); } n.cast = this._mesh(sg, this.mats.gdepth, n, null, this.castGroup); if (t.plain) { n.cast.matrix.makeTranslation(n.x0, -0.3 * n.T / RES, n.z0); n.cast.matrixWorld.copy(n.cast.matrix); } if (t.water) { const w = new THREE.BufferGeometry(); w.setAttribute('aP', new THREE.BufferAttribute(t.water.pos, 4)); w.setAttribute('position', new THREE.BufferAttribute(t.water.pos, 4)); w.setIndex(new THREE.BufferAttribute(t.water.idx, 1)); n.water = this._mesh(w, this.mats.water, n, this.fadeW, this.waterGroup); }
    n.fade = had ? fade : 0; n.tris = t.idx.length / 3 + (t.water ? t.water.idx.length / 3 : 0); t.pos = t.nrm = t.col = t.mat = t.idx = null; t.water = null; this.sig = -1; this.fresh = true;
  }
  _mesh(g, mat, n, fade, group) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrix.makeTranslation(n.x0, 0, n.z0); m.matrixWorld.copy(m.matrix); m.matrixWorldAutoUpdate = false; m.visible = false; if (fade) m.onBeforeRender = (a, b, c, d, now) => { if (now.uniforms.uFade) { fade.value = n.fade; now.uniformsNeedUpdate = true; } }; group.add(m); return m; }
  _dist(n, c, vex) { const t = n.tile, lo = (t ? t.min : 0) * vex, hi = (t ? t.max : 0) * vex, dx = Math.max(n.x0 - c.x, 0, c.x - n.x0 - n.T), dz = Math.max(n.z0 - c.z, 0, c.z - n.z0 - n.T), dy = this.under ? 0 : Math.max(lo - c.y, 0, c.y - hi); return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  _seen(n, vex, zoom) { const t = n.tile; this.box.min.set(n.x0 - 6 * zoom, (t ? t.min : -50) * vex - 1, n.z0 - 6 * zoom); this.box.max.set(n.x0 + n.T + 6 * zoom, (t ? t.max : 100) * vex + 11 * zoom, n.z0 + n.T + 6 * zoom); if (U.uBend.value.z) { if (n.T * U.uBend.value.z > 1.6) return true; const b = this.box, s = this.ball, c = s.center; b.getCenter(c); s.radius = b.max.distanceTo(c) * 1.12; bent(c); return this.frustum.intersectsSphere(s); } return this.frustum.intersectsBox(this.box); }
  // Under the ground (this.under) the rock is asked for down to the floor of the world, closed caves included, and
  // squares are chosen by their distance on the map: how far up the surface is must not matter.
  update(cam, focal, dt, near) { // near: metres of real volume around the camera, 0 when far above
    if (!this.world) return; this.frame++; const c = cam.position, vex = U.uVex.value, zoom = U.uZoom.value, q = this.q; this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.m4); const want = [], list = [], W = this.world, far = W.wrap ? horizon(W, c.y) : 1e9;
    const ask = (n, d, seen) => {
      const leaf = n.l === this.leaf, mid = Math.hypot(n.x0 + n.T / 2 - c.x, n.z0 + n.T / 2 - c.z), vol = leaf && mid < (n.tile && n.tile.vol ? near + 24 : near), full = vol && this.under && mid < q.deep + 23, inside = vol && (full || mid < q.encl || this._holes(n) || (this.under && this._rooms(n))), grass = leaf && q.grass && zoom < 1.5 && mid < q.grassFar + 32 ? q.grass : 0, lev = full && this.tall ? Math.floor(c.y / 24) : 0, ore = !!inside && mid < q.oreFar, sig = { air: full ? 2 : inside ? 1 : 0, lev, grass, ore };
      const o = n.opt, stale = !n.tile || n.dirty || (leaf && (vol !== n.tile.vol || (inside && !o.air) || (full && (o.air < 2 || o.lev !== lev)) || (grass && !o.grass) || (ore && !o.ore))); if (!stale || n.pending) return; want.push([n, (n.tile ? (n.dirty ? 60 : 3) : 10) * (seen ? 1 : 0.15) * n.T / (d + n.T * 0.2), { vol, enclosed: inside, deep: full ? (this.tall ? [lev * 24 - 32, lev * 24 + 56] : [-1e9, 1e9]) : null, grass, ore, dense: q.dense }, sig]);
    };
    const visit = (n) => {
      if (far < 1e9 && Math.hypot(Math.max(n.x0 - c.x, 0, c.x - n.x0 - n.T), Math.max(n.z0 - c.z, 0, c.z - n.z0 - n.T)) > far) return;
      n.used = this.frame; const d = this._dist(n, c, vex), seen = this._seen(n, vex, zoom), px = n.T / RES * focal / Math.max(d, 0.01); ask(n, d, seen);
      if (n.l < this.leaf && (px > (seen ? q.px : q.px * 2.6) || (this.under && d < q.deep))) { const ch = [0, 1, 2, 3].map((i) => this.node(n.l + 1, n.x * 2 + (i & 1), n.z * 2 + (i >> 1))); let ok = true; for (const k of ch) { k.used = this.frame; if (!k.mesh) { ok = false; ask(k, this._dist(k, c, vex), seen); } } if (ok) { for (const k of ch) visit(k); return; } }
      if (n.mesh) { n.dist = d; n.seen = seen; list.push(n); }
    };
    if (W.wrap) { for (const x of [0, -1, 1]) for (const z of [0, -1, 1]) visit(this.node(0, x, z)); } else visit(this.node(0, 0, 0)); want.sort((a, b) => b[1] - a[1]);
    for (const [n, , opt, sig] of want) { const u = this.pool.free(q.queue); if (!u) break; u.busy++; n.pending = true; n.asked = sig; const [ix, iz] = this._home(n); this.asked.set(n.no, n); u.send({ t: 'tile', key: n.no, lvl: n.l, ix, iz, opt, stamp: this.stamp, epoch: this.epoch }); } this.waiting = want.length;
    // Cross-fade: arrivals dissolve in while the squares they replace stay underneath for a moment.
    const now = new Set(list); for (const n of this.prev) if (!now.has(n) && n.mesh && !(n.leave > 0)) n.leave = 0.26; for (const n of list) if (!this.prev.has(n) && n.leave <= 0) n.fade = Math.min(n.fade, this.prev.size ? 0 : 1); this.prev = now;
    const drawn = []; for (const n of list) { n.fade = Math.min(1, n.fade + dt * 4.5); n.leave = 0; drawn.push(n); } for (const n of this.nodes.values()) if (n.leave > 0 && n.mesh) { n.leave -= dt; if (n.leave > 0) { n.fade = 1; n.used = this.frame; drawn.push(n); } }
    for (const m of this.group.children) m.visible = false; for (const m of this.waterGroup.children) m.visible = false; for (const n of drawn) { const s = this._seen(n, vex, zoom) && !(this.buried && (n.dist > q.deep || !n.tile.vol)); n.mesh.visible = s; n.mesh.material = n.fade < 1 ? this.mats.arriving : this.mats.ground; if (n.water) n.water.visible = s && !this.buried; } this.draw = list; this._props(list, zoom);
    if (this.nodes.size > q.keep && this.frame % 20 === 0) { const old = [...this.nodes.values()].filter((n) => n.used < this.frame - 30 && !n.pending).sort((a, b) => a.used - b.used); for (const n of old.slice(0, this.nodes.size - q.keep)) { this._free(n); this.nodes.delete(n.key); this.asked.delete(n.no); } }
  }
  _holes(n) { const w = this.world, X = n.x0 - w.at(n.x0), Z = n.z0 - w.at(n.z0); return w.edits.opsIn(n.x0 - X, n.z0 - Z, n.x0 + n.T - X, n.z0 + n.T - Z).length > 0; }
  _rooms(n) { const w = this.world; if (!w.deep) return false; const X = n.x0 - w.at(n.x0), Z = n.z0 - w.at(n.z0); return w.deep.partsIn(n.x0 - X, n.z0 - Z, n.x0 + n.T - X, n.z0 + n.T - Z).length > 0; }
  _props(list, zoom) {
    const step = Math.floor(this.year * (this.quick ? 1 : 4)); const pick = []; let sig = (7 + step * 1013 + (zoom > 1.6 ? 5 : 0)) | 0; for (const n of list) if (n.seen && n.tile.start[PROP_COUNT]) { const lod = n.dist / zoom < this.q.treeNear ? 0 : 1; pick.push([n, lod]); sig = (Math.imul(sig, 31) + n.l * 7 + n.x * 131 + n.z * 1777 + lod + n.stamp * 17) | 0; } if (sig === this.sig) return; this.sig = sig;
    for (const [t, lod] of [[P.GRASS, 0]]) { const k = this.kinds[t][lod]; let need = 0; for (const [n, l] of pick) if (l === lod) need += n.tile.start[t + 1] - n.tile.start[t]; if (need > k.cap) this._grow(k, need); let at = 0; for (const [n, l] of pick) if (l === lod) { const a = n.tile.start[t], b = n.tile.start[t + 1]; if (b > a) { k.data.set(n.tile.props.subarray(a * 8, b * 8), at * 8); at += b - a; } } k.n = at; k.geo.instanceCount = at; k.mesh.visible = at > 0; if (at) { k.buf.clearUpdateRanges(); k.buf.addUpdateRange(0, at * 8); k.buf.needsUpdate = true; } }
    // Everything else: its age picks the shape. From afar one tree stands for a wood, so it is always a grown one.
    const L = this.plants, F = this.world.flora, g = this.grove && zoom < 1.6 ? this.grove : null, year = this.year, thrift = this.q.treeNear < 60; L.begin(); for (const [n, lod] of pick) { const T = n.tile, D = T.props; for (let t = 0; t < PROP_COUNT; t++) { if (t === P.GRASS) continue; const d = F[t]; for (let i = T.start[t]; i < T.start[t + 1]; i++) { const o = i * 8, q = D[o + 7], sc = D[o + 3]; if (!sc) continue; const u = luckOf(sc), rot = D[o + 4]; let [stage, grow] = ageOf(d, year, q, u), form = null; const v = variantOf(d, rot, u); if (g) { const w = g.at(D[o], D[o + 2]); if (w) { if (w.fell !== undefined) { const a = (year - w.fell) / d.life; if (a < 0.012) continue; [stage, grow] = stageAt(Math.min(0.99, a)); } else if (w.cuts.length && d.kind === 'tree') form = L.scarred(w.key, t, v, stage, w.cuts, lod); } } if (zoom > 1.6 && (stage < 2 || stage > 3)) { stage = 2; grow = 1; } const f = form || L.form(t, v, stage, lod); L.put(f, D[o], D[o + 1], D[o + 2], sc * grow, rot, D[o + 5], D[o + 6], q, stage === 4 ? 0 : d.fall, LOW.has(t) ? null : lod || !thrift ? f : L.form(t, v, stage, 1)); } } } if (zoom < 1.6) for (const e of this.extra) L.put(L.form(e[0], e[5] & 1, 2, 0), e[1], e[2], e[3], e[4], e[5], 2, e[6], 0.4, 0, null); L.end();
  }
  // Something happened to a tree: draw the woods again.
  woods() { this.sig = -1; }
  // Trees now drawn around a point, for those who want to cut one.
  treesNear(x, z, r) { const o = []; for (const n of this.nodes.values()) { const t = n.tile; if (!t || n.l !== this.leaf || !t.start || n.x0 > x + r || n.x0 + n.T < x - r || n.z0 > z + r || n.z0 + n.T < z - r) continue; for (let i = 0; i < t.start[P.BUSH]; i++) { const X = t.props[i * 8], Z = t.props[i * 8 + 2]; if (t.props[i * 8 + 3] && (X - x) ** 2 + (Z - z) ** 2 < r * r && !(this.grove && this._gap(t.props, i * 8, X, Z))) o.push([X, Z]); } } return o.sort((a, b) => (a[0] - x) ** 2 + (a[1] - z) ** 2 - (b[0] - x) ** 2 - (b[1] - z) ** 2); }
  // The plant that stands on a spot, as numbers, and its removal from what is drawn until the worker catches up.
  // A tree belongs to the square its lattice point lies in, and may stand a good way outside of it.
  _leafAt(x, z, fn) { for (const n of this.nodes.values()) { const t = n.tile; if (!t || n.l !== this.leaf || !t.start || x < n.x0 - 120 || x > n.x0 + n.T + 120 || z < n.z0 - 120 || z > n.z0 + n.T + 120) continue; for (let k = 0; k < PROP_COUNT; k++) if (k !== P.GRASS) for (let i = t.start[k]; i < t.start[k + 1]; i++) { const o = i * 8; if (Math.abs(t.props[o] - x) < 0.02 && Math.abs(t.props[o + 2] - z) < 0.02) { const r = fn(t.props, o, k); if (r) return r; } } } return null; }
  _gap(p, o, x, z) { const w = this.grove.at(x, z); return !!w && w.fell !== undefined && (this.year - w.fell) / this.world.flora[w.type].life < 0.03; }
  propAt(x, z) { return this._leafAt(x, z, (p, o, type) => (p[o + 3] > 0 ? { x: p[o], z: p[o + 2], type, scale: p[o + 3], rot: p[o + 4], tint: p[o + 6], q: p[o + 7], y: p[o + 1] } : null)); }
  unplant(x, z) { this._leafAt(x, z, (p, o) => { p[o + 3] = 0; return null; }); this.sig = -1; }
  toneAt(x, z) { const w = this.world; w.sample(x, z, 1); const b = BIOMES[w.landBiome(x, z, 1)]; return tinter(w.m.params && w.m.params.planet)(b.tones[0], b.tex[0]); }
  shadowPass(r, cam, focus, extent) {
    for (const m of this.castGroup.children) m.visible = false; const e = extent * 1.25; for (const n of this.draw) n.cast.visible = n.x0 < focus.x + e && n.x0 + n.T > focus.x - e && n.z0 < focus.z + e && n.z0 + n.T > focus.z - e; r.render(this.castGroup, cam);
    for (const pair of this.kinds) for (const k of pair) if (k) { k.vis = k.mesh.visible; if (k.grass) k.mesh.visible = false; k.mesh.material = this.mats.pdepth; } this.plants.shadow(r, cam, focus, extent); for (const pair of this.kinds) for (const k of pair) if (k) { k.mesh.visible = k.vis; k.mesh.material = k.grass ? this.mats.grass : this.mats.prop; }
  }
  // Near things first: the ground behind them is then never shaded.
  render(r, cam) { if (!this.buried) { this.plants.render(r, cam); r.render(this.propGroup, cam); } r.render(this.group, cam); }
  water(r, cam) { if (!this.buried) r.render(this.waterGroup, cam); }
  get ready() { return !!(this.world && this.waiting === 0 && this.draw.length); }
}
