// Draws everything people build. Each town keeps a short list of instances; the lists of the towns in view are gathered
// into one instanced mesh per kind, near and far. From afar only the most important houses stay, grown larger.
import * as THREE from 'three';
import { buildings } from '../build/models.js';
import { K, look } from '../build/kinds.js';
import { idOf, scaleOf } from '../build/foot.js';
import { buildMaterial, buildDepth, U } from './shaders.js';
import { CULTURES, BANNERS } from '../life/names.js';
import { boards } from '../life/marks.js';
import { ringOf } from '../life/ring.js';
import { bent } from './bend.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const N = 12, pack = (c, f = 1) => (clamp(c[0] * f, 0, 255) & 255) * 65536 + (clamp(c[1] * f, 0, 255) & 255) * 256 + (clamp(c[2] * f, 0, 255) & 255), MOVING = new Set([K.BANNER, K.CART, K.BOAT, K.SHIP, K.CAMP]), SMALL = new Set([K.WHEAT, K.GREENS, K.HAY, K.PEN, K.FIRE]);
export class Builds {
  constructor() {
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.mat = buildMaterial(); this.depth = buildDepth(); this.cut = [buildMaterial(true), buildDepth(true)]; this.cache = new Map(); this.life = null; this.age = 9; this.box = new THREE.Sphere(); this.stat = 0; this.smoke = []; this.fires = [];
    this.kinds = buildings().map((pair, t) => pair.map((geo) => { if (!geo) return null; return this._kind(t, geo, this.mat, this.depth, 24); }));
  }
  wallOf(t) { return ringOf(this.life, t); }
  // How tall a shape is, and how large the scaffold around it.
  _size(t) { const S = this.sizes || (this.sizes = []); if (S[t]) return S[t]; const p = this.kinds[t][0].from.p; let x = 0, y = 0, z = 0; for (let i = 0; i < p.length; i += 3) { x = Math.max(x, Math.abs(p[i])); y = Math.max(y, p[i + 1]); z = Math.max(z, Math.abs(p[i + 2])); } return (S[t] = { tall: y, wide: Math.max(x / 3.6, z / 3.2) }); }
  _kind(t, geo, mat, depth, n) { const g = geo.build(new THREE.InstancedBufferGeometry()), k = { t, geo: g, from: geo, mat, depth, cap: 0, n: 0, still: 0, data: null, buf: null, tris: geo.count / 3 }; this._grow(k, n); k.mesh = new THREE.Mesh(g, mat); k.mesh.frustumCulled = false; k.mesh.visible = false; this.group.add(k.mesh); return k; }
  _grow(k, n) { k.cap = Math.ceil(n * 1.5); const old = k.data; k.data = new Float32Array(k.cap * N); if (old) k.data.set(old.subarray(0, k.n * N)); if (k.buf) k.geo.dispose(); k.buf = new THREE.InstancedInterleavedBuffer(k.data, N, 1); k.buf.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 3; i++) k.geo.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(k.buf, 4, i * 4)); }
  shift() { this.force = true; }
  setLife(life) { this.life = life; this.cache.clear(); this.age = 9; this.ranks = null; for (const p of this.kinds) for (const k of p) if (k) { k.n = k.still = 0; k.mesh.visible = false; } }
  // A third version of a kind, made when first needed, is for houses that are being built.
  _put(kind, far, a, ox = 0, oz = 0) { const p = this.kinds[kind]; if (a[9] < 98 && !SMALL.has(kind)) { far = 2; if (!p[2]) p[2] = this._kind(kind, p[0].from, this.cut[0], this.cut[1], 4); } let k = p[far]; if (!k) return; if (k.n >= k.cap) this._grow(k, k.n + 8); k.data.set(a, k.n * N); if (ox || oz) { k.data[k.n * N] += ox; k.data[k.n * N + 2] += oz; } k.n++; }
  // How far a town can be zoomed out before a more important one takes its place.
  _rank() {
    const l = this.life, list = l.towns.map((t) => ({ t, v: t.pop * (l.realm(t.k).capital === t.id ? 2.2 : 1) })).sort((a, b) => b.v - a.v); this.ranks = new Map(); this.rankOf = list.length; if (this.cache.size > list.length) { const live = new Set(l.towns.map((t) => t.id)); for (const id of [...this.cache.keys()]) if (!live.has(id)) this.cache.delete(id); } list.forEach((a, i) => { let d = l.side * 1.6; for (let j = 0; j < i; j++) d = Math.min(d, Math.hypot(a.t.x - list[j].t.x, a.t.z - list[j].t.z)); this.ranks.set(a.t.id, Math.log2(d / 19) / 0.84); });
  }
  _entry(kind, x, z, rot, rank, roof, ph, flag, clip = 99, soot = 0, scale = 1, y = null) { const w = this.life.w; if (y === null) { const c = w.sample(x, z, 1).h, a = w.height(x + 2, z, 1), b = w.height(x, z + 2, 1); y = Math.min(c, (c + a + b) / 3); } return { k: kind, a: Float32Array.of(x, y, z, scale, rot, rank, roof, ph, flag, clip, 0.1 + ph * 0.8, soot) }; }
  _town(t) {
    const l = this.life, realm = l.realm(t.k), rank = this.ranks.get(t.id) || 0, style = CULTURES[t.cul].style, flag = pack(BANNERS[realm.color]), key = `${t.v}|${rank.toFixed(1)}|${flag}|${t.b ? 1 : 0}|${t.wall}|${l.fields(t)}`; let c = this.cache.get(t.id); if (c && c.key === key && !(c.busy && this.tick - c.tick > 2)) return c; c = { key, list: [], tick: this.tick, busy: false, r: 60, fire: null, chim: [] };
    const h = (i, s) => hash2(t.seed, i, s), src = t.b || this._sketch(t, realm), done = []; src.forEach((b, i) => {
      const id = idOf(b, i), ph = h(id, 1), main = i === 0 ? null : done; let d = 1e9; if (main) for (const q of main) d = Math.min(d, Math.hypot(b.x - q[0], b.z - q[1])); const big = b.t === 'keep' || b.t === 'shrine' || b.t === 'hall'; let r = i === 0 ? -9 : Math.min(rank, Math.log2(d / (big ? 14 : 17)) / 0.84); if (b.t === 'fire') r = -1; else if (!done.length) r = rank; if (b.t !== 'fire') done.push([b.x, b.z]); if (b.p < 0) { c.list.push(this._entry(K.RUIN, b.x, b.z, b.r, r, 0, ph, flag, 99, 0.6)); return; }
      const [kind, roof] = look(b, style, h(id + (b.l || 0) * 7, 2)), tint = pack(roof, 0.92 + 0.16 * h(id, 3)), size = scaleOf(b, t.seed); if (b.p < 1) { c.busy = true; if (b.p < 0.35) c.list.push(this._entry(K.SITE, b.x, b.z, b.r, r, tint, ph, flag)); else { const S = this._size(kind), up = Math.max(0.6, (b.p - 0.3) / 0.7 * S.tall), q = S.wide * size; c.list.push(this._entry(kind, b.x, b.z, b.r, r, tint, ph, flag, up, 0, size), this._entry(K.SCAFFOLD, b.x, b.z, b.r, Math.min(r, 1), 0, ph, flag, Math.min(12, (up * size + 1.1) / q), 0, q)); } return; }
      const e = this._entry(kind, b.x, b.z, b.r, r, tint, ph, flag, 99, 0, size); c.list.push(e); if (kind === K.DOCK) { const w = l.w.sample(b.x - Math.sin(b.r) * 6, b.z + Math.cos(b.r) * 6, 1); e.a[1] = Math.max(w.water, 0) + 0.1; const n = 1 + (h(4, 4) > 0.5 ? 1 : 0); for (let q = 0; q < n; q++) { const o = q ? -3.2 : 3.2, f = 7 + q * 2; c.list.push(this._entry(K.BOAT, b.x - Math.sin(b.r) * f + Math.cos(b.r) * o, b.z + Math.cos(b.r) * f + Math.sin(b.r) * o, b.r + 0.1 * q, r - 0.5, 0, ph, flag, 99, 0, 1, Math.max(w.water, 0) - 0.05)); } } if (b.t === 'fire') c.fire = [b.x, e.a[1], b.z]; else if (b.t === 'forge' || (b.t === 'home' && h(id, 6) > 0.55 && b.l > 0)) c.chim.push([b.x, e.a[1] + (b.l > 2 ? 8.3 : b.l > 1 ? 4.6 : 4.2), b.z, b.t === 'forge' ? 1 : 0.5]);
    });
    if (t.b) {
      const W = ringOf(l, t); if (W) {
        const strong = W.lv > 1; for (const q of W.pieces) { c.list.push(this._entry(strong ? K.RAMPART : K.PALISADE, q.x, q.z, q.rot, 0.6, 0, 0.5, flag)); c.r = Math.max(c.r, Math.hypot(q.x - t.x, q.z - t.z) + 8); } for (const q of W.gates) if (q.whole) c.list.push(this._entry(strong ? K.ARCH : K.PALEGATE, q.x, q.z, q.rot, 1.1, 0, 0.5, flag, 99, 0, q.w / (strong ? 9 : 5.5)));
        for (const q of W.towers) c.list.push(this._entry(K.TOWER, q.x, q.z, q.rot, 1.1, pack(look({ t: 'home', l: realm.era }, style, 0.3)[1]), 0.5, flag));
      }
      const f = l.fields(t); c.crops = []; for (let i = 0; i < f; i++) { const [x, z, r] = t.plan.plots[i], g = h(i, 7) > 0.62 ? K.GREENS : K.WHEAT, co = Math.cos(r), si = Math.sin(r); for (let a = 0; a < 7; a++) for (let b = 0; b < 2; b++) { const u = -3.75 + b * 7.5, v = -4.5 + a * 1.5; if (W && W.pieces.some((q) => Math.abs(q.x - t.x - x - u * co + v * si) < 1.7 && Math.abs(q.z - t.z - z - u * si - v * co) < 1.7)) continue; c.crops.push({ ...this._entry(g, t.x + x + u * co - v * si, t.z + z + u * si + v * co, r, -9, 0, h(a, b), 0), wide: 1 }); } if (i % 3 === 1) c.list.push(this._entry(K.HAY, t.x + x + 8.4 * co, t.z + z + 8.4 * si, 0, -1, 0, 0.5, 0)); }
      if (realm.era >= 1 && t.plan.plots.length > f) { const [x, z, r] = t.plan.plots[f]; c.pen = [t.x + x, t.z + z]; c.list.push(this._entry(K.PEN, t.x + x, t.z + z, r, -1, 0, 0.5, 0)); }
    }
    this.cache.set(t.id, c); return c;
  }
  // A town nobody has looked at yet: a few houses are enough from far away.
  _sketch(t, realm) { const o = [{ t: realm.capital === t.id && realm.era > 1 ? 'keep' : 'shrine', l: realm.era, x: t.x, z: t.z, r: 0, p: 1 }], n = clamp(Math.round(t.pop / 14), 2, 12); for (let i = 0; i < n; i++) { const a = i * 2.4 + (t.seed % 7), d = 15 + Math.sqrt(i) * 11; o.push({ t: 'home', l: realm.era, x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, r: a, p: 1 }); } return o; }
  update(dt, cam, frustum, D, q) {
    const l = this.life; if (!l) return; l.decks.sync(); this.tick = (this.tick || 0) + dt * 5; const vex = U.uVex.value, Z = U.uZoom.value, c = cam.position; this.age += dt; this.rankAge = (this.rankAge || 0) + dt; if (!this.ranks || this.rankOf !== l.towns.length || this.rankAge > 6) { this._rank(); this.rankAge = 0; }
    if (this.age > 0.2 || this.force) {
      this.age = 0; this.force = false; for (const p of this.kinds) for (const k of p) if (k) k.n = 0; this.shown = []; this.fires = []; this.smoke = []; let made = 0; const season = l.year % 1, grown = season < 0.12 ? 0.12 + season * 2 : season < 0.62 ? 0.36 + (season - 0.12) * 1.35 : season < 0.75 ? 0.16 : 0.05, gold = clamp((season - 0.36) / 0.16, 0, 1), wheat = pack([128 + 100 * gold, 172 + 14 * gold, 66 + 16 * gold]), need = Math.log2(Math.max(Z, 1)) - 1.7;
      const W = l.w, seen = l.towns.map((t) => { return [Math.hypot(W.way(c.x, t.x), W.way(c.z, t.z)), t]; }).sort((a, b) => a[0] - b[0]);
      for (const [d, t] of seen) { const ox = W.wrap ? Math.round((c.x + W.way(c.x, t.x) - t.x) / l.side) * l.side : 0, oz = W.wrap ? Math.round((c.z + W.way(c.z, t.z) - t.z) / l.side) * l.side : 0; bent(this.box.center.set(t.x + ox, 20 * vex, t.z + oz)); this.box.radius = 80 + 30 * Z + l.w.m.relief * vex * 0.7; if (!frustum.intersectsSphere(this.box) && d > 120) continue; if (this.ranks.get(t.id) < need) continue; if (!t.b && d < 900 && D < 1500 && made < 1) { l.ensure(t); made++; } const e = this._town(t); this.shown.push([t, e, d]); for (const b of e.list) { const a = b.a; if (a[5] + 0.3 < need) continue; const dd = Math.hypot(a[0] + ox - c.x, a[1] * vex - c.y, a[2] + oz - c.z); if (SMALL.has(b.k) && (Z > 1.8 || dd > 170)) continue; this._put(b.k, dd / Z > q.houseNear ? 1 : 0, a, ox, oz); }
        if (Z < 1.6 && e.crops) for (const b of e.crops) { const a = b.a, dd = Math.hypot(a[0] - c.x, a[1] * vex - c.y, a[2] - c.z); if (dd > q.cropFar) continue; a[6] = b.k === K.WHEAT ? wheat : 0x5f9a3c; a[9] = grown * 1.3 + 0.02; this._put(b.k, 0, a); } if (d < 420 && Z < 2.5) { if (e.fire) this.fires.push([...e.fire, t]); for (const s of e.chim) this.smoke.push(s); } }
      for (const r of l.ruins) { if (Math.hypot(r.x - c.x, r.z - c.z) > 260 * Z) continue; if (!r.e) Object.defineProperty(r, 'e', { value: r.b.map((b, i) => this._entry(K.RUIN, b[0], b[1], b[2], i ? 0 : 2, 0, 0.5, 0, 99, clamp(0.8 - (l.year - r.y) * 0.01, 0.1, 0.8))), enumerable: false }); for (const b of r.e) this._put(b.k, 0, b.a); }
      let few = 3; if (Z < 3) for (const r of l.roads) { if (!r.br) { if (few-- <= 0) continue; Object.defineProperty(r, 'br', { value: l.spansOf(r).map((b) => { const n = Math.round(b.len), o = []; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; o.push(this._entry(K.BRIDGE, b.a[0] + (b.b[0] - b.a[0]) * f, b.a[1] + (b.b[1] - b.a[1]) * f, b.rot, 0, 0, 0.5, 0, 99, 0, 1, boards(b, f) - 0.75)); } return { x: b.x, z: b.z, list: o }; }), enumerable: false, writable: true, configurable: true }); } for (const b of r.br) if (Math.hypot(b.x - c.x, b.z - c.z) < 330) { const far = Math.hypot(b.x - c.x, b.z - c.z) > 90 ? 1 : 0; for (const e of b.list) this._put(K.BRIDGE, far, e.a); } }
      for (const p of this.kinds) for (const k of p) if (k) { k.still = k.n; if (!MOVING.has(k.t)) this._send(k); }
    }
    // Banners, carts and boats move every frame.
    for (const t of MOVING) for (const k of this.kinds[t]) if (k) k.n = k.still; for (const u of l.units) { const far = Math.hypot(u.x - c.x, u.z - c.z), r = l.realm(u.k); if (!r || far > 60 * D + 900) continue; const flag = pack(BANNERS[r.color]), p = u.path, i = Math.min(u.leg * 2, p.length - 4), dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], rot = Math.atan2(-dx, dz), s = l.w.sample(u.x, u.z, 1), dk = l.decks.at(u.x, u.z), sea = dk === null && s.water > s.h + 0.7, y = dk !== null ? dk : sea ? s.water : s.h, near = far / Z < q.houseNear ? 0 : 1, scale = 1 + clamp(Math.log2(Z), 0, 6) * 0.18; u.sea = sea; if (sea) this._put(u.kind === 'army' || r.era > 2 ? K.SHIP : K.BOAT, near, this._entry(0, u.x, u.z, rot, 12, 0, 0.5, flag, 99, 0, scale, y - 0.1).a); else if (u.kind === 'caravan' && r.era) this._put(K.CART, near, this._entry(0, u.x, u.z, rot, 12, 0, 0.5, flag, 99, 0, 1, y).a); else if (u.kind !== 'caravan') this._put(K.BANNER, near, this._entry(0, u.x, u.z, cam.rotation.y || rot, 12, 0, 0.5, flag, 99, 0, (u.kind === 'army' ? 1 : 0.7) * scale, y).a); if (u.state === 'siege' && !sea && Z < 4) for (let q = 0; q < 4; q++) { const a = q * 0.7 + rot + 2.1, x = u.x + Math.cos(a) * 60, z = u.z + Math.sin(a) * 60, e = l.w.sample(x, z, 1); if (e.h > e.water) this._put(K.CAMP, near, this._entry(0, x, z, a, 0.5, 0, 0.5, flag, 99, 0, 1, e.h).a); } }
    for (const t of MOVING) for (const k of this.kinds[t]) if (k) this._send(k);
  }
  _send(k) { k.geo.instanceCount = k.n; k.mesh.visible = k.n > 0; if (k.n) { k.buf.clearUpdateRanges(); k.buf.addUpdateRange(0, k.n * N); k.buf.needsUpdate = true; } }
  // ext: half width of the shadow map. Houses drawn in their far shape stand outside it when it is small; crops cast nothing.
  shadow(r, cam, ext, near) { if (!this.life) return; const all = ext * 1.2 > near; this.kinds.forEach((p, t) => p.forEach((k, far) => { if (!k) return; k.vis = k.mesh.visible; if ((far === 1 && !all) || t === K.WHEAT || t === K.GREENS) k.mesh.visible = false; k.mesh.material = k.depth; })); r.render(this.group, cam); for (const p of this.kinds) for (const k of p) if (k) { k.mesh.material = k.mat; k.mesh.visible = k.vis; } }
  render(r, cam) { if (this.life) r.render(this.group, cam); }
}
