// The four sizes of the infinite as pictures: a planet, its system, its galaxy, and the other galaxies. All of them use the
// same measure, so that whoever flies feels at home in each: neighbours are some thousands of metres apart.
import * as THREE from 'three';
import { globeMaterial, haloMaterial, ringMaterial, galaxyMaterial, bulbsMaterial, lineMaterial, shardMaterial, U } from '../render/shaders.js';
import { Geo } from '../render/geo.js';
import { heroBody } from '../render/heroes.js';
import { closeUp, trim } from '../creatures/closeup.js';
import { Actors } from '../render/actors.js';
import { poseHero } from '../creatures/human.js';
import { Rng, hashInt } from '../core/rng.js';
import { Lamp } from './lamp.js';
import { globe, overGlobe } from './globe.js';
import { STARS, bodies, galaxyAt } from './universe.js';
import { Pieces, Trace, whole } from './pieces.js';
import { APART } from './seam.js';
export const SYS = 60, GAL = 400, UNI = 6000; // metres per unit of the data at each size
const KIND_NO = { spiral: 0, barred: 1, ball: 2, ring: 3, cloud: 4 }, BLANK = { garden: [96, 134, 92], ocean: [58, 116, 178], jungle: [62, 120, 70], desert: [206, 162, 100], ice: [206, 220, 230], lava: [92, 56, 52], strange: [140, 92, 150], rock: [140, 134, 130], gas: [200, 170, 140] };
const quad = () => new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), many = (n, k) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad()); const d = new Float32Array(n * 4 * k), b = new THREE.InstancedInterleavedBuffer(d, 4 * k, 1); b.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < k; i++) g.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(b, 4, i * 4)); g.instanceCount = 0; return { g, d, b }; };
const ball = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(o.col, 4, true)); g.setIndex(new THREE.BufferAttribute(o.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.1); return g; };
const plain = (rgb, W, H) => globe({ n: 1, h: Float32Array.of(0.001), c: Uint8Array.from(rgb), b: Uint8Array.of(18), relief: 100 }, W, H, {});
const V = new THREE.Vector3(), Q = new THREE.Quaternion();

export class Space {
  constructor(app) {
    this.app = app; this.group = new THREE.Group(); this.lamp = new Lamp(); this.sys = new THREE.Group(); this.gal = new THREE.Group(); this.uni = new THREE.Group(); this.group.add(this.sys, this.gal, this.uni); this.list = []; this.sys.add(this.lamp.group);
    this.lineU = { uCol: { value: new THREE.Vector3(0.05, 0.055, 0.075) } }; this.orbits = null; this.stars = many(260, 2); this.starMesh = new THREE.Mesh(this.stars.g, bulbsMaterial({})); this.dust = many(1, 4); this.dustU = { uGain: { value: 0.3 } }; this.dustMesh = new THREE.Mesh(this.dust.g, galaxyMaterial(this.dustU)); this.far = many(260, 4); this.farMesh = new THREE.Mesh(this.far.g, galaxyMaterial({ uGain: { value: 1 } })); for (const m of [this.starMesh, this.dustMesh, this.farMesh]) m.frustumCulled = false; this.gal.add(this.dustMesh, this.starMesh); this.uni.add(this.farMesh);
    this.actors = new Actors(1); this.streaks = this._streaks(); this.group.add(this.streaks.mesh); this.sketches = new Map(); this.halo = null; this.disc = (() => { const g = new THREE.RingGeometry(1.38, 2.42, 72, 1); g.rotateX(-Math.PI / 2); return g; })();
  }
  // Specks that rush by: without them nobody could tell that they move.
  _streaks() { const n = 110, d = new Float32Array(n * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d, 3)); const at = Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random()]), mesh = new THREE.LineSegments(g, lineMaterial({ uCol: { value: new THREE.Vector3(0.30, 0.32, 0.40) } })); mesh.frustumCulled = false; mesh.visible = false; return { mesh, d, at, g }; }
  // ---- a star and its planets. over: what the god changed there
  system(s, over) {
    this.leave(); this.s = s; const hot = STARS[s.star.cls]; this.star = hot; const pts = []; for (const b of bodies(s)) this._body(b, over); for (const p of s.planets) for (let i = 0; i < 96; i++) for (const k of [i, i + 1]) { const a = k / 96 * Math.PI * 2; pts.push(Math.cos(a) * p.orbit * SYS, 0, Math.sin(a) * p.orbit * SYS); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pts), 3)); this.orbits = new THREE.LineSegments(g, lineMaterial(this.lineU)); this.orbits.frustumCulled = false; this.sys.add(this.orbits);
  }
  _body(b, over) {
    const o = { b, group: new THREE.Group(), r: b.r * SYS, pos: new THREE.Vector3(), was: new THREE.Vector3(), exact: false }; o.group.rotation.order = 'ZYX'; this.list.push(o); this.sys.add(o.group); if (over.gone.has(b.id)) { o.gone = true; this._shards(o); return; }
    const live = b.life > 0 || over.given.has(b.id), gas = b.kind === 'gas', A = new Rng(hashInt(b.id.length, Math.floor(b.bands * 1e6))), tone = (q) => q.map((v) => 0.35 + 0.6 * v), ca = tone([A.next(), A.next() * 0.8, A.next() * 0.7]), cb = tone([0.5 + A.next() * 0.5, 0.4 + A.next() * 0.5, A.next() * 0.8]); const cover = gas || !b.air ? 0 : { ocean: 0.95, jungle: 1, garden: 0.85, strange: 0.7, ice: 0.75, desert: 0.35, lava: 0.6 }[b.kind] || 0.5, air = b.air ? b.sky.map((v, i) => v * [0.35, 0.62, 1][i]) : gas ? cb.map((v) => v * 0.6) : [0, 0, 0];
    o.u = { uOwn: { value: 0 }, uAir: { value: new THREE.Vector3(...air) }, uA: { value: new THREE.Vector3(...ca) }, uB: { value: new THREE.Vector3(...cb) }, uLook: { value: new THREE.Vector4(live || cover < 0.5 ? cover : cover * 0.6, b.folk === 'many' ? 1 : b.folk === 'few' ? 0.45 : 0, gas ? 1 : 0, 0) }, ...whole() }; o.mat = globeMaterial(o.u);
    o.low = ball(plain(BLANK[b.kind], 24, 12)); o.mesh = new THREE.Mesh(o.low, o.mat); o.mesh.scale.setScalar(o.r); o.group.add(o.mesh); if (gas) { o.high = ball(plain(BLANK.gas, 48, 24)); }
    if (b.air || gas) { o.hu = { uAir: o.u.uAir, uSize: { value: o.r }, uMid: { value: o.pos } }; o.halo = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', quad()), haloMaterial(o.hu)); o.halo.frustumCulled = false; this.sys.add(o.halo); }
    if (b.ring) { o.ring = new THREE.Mesh(this.disc, ringMaterial({ uA: o.u.uA, uB: o.u.uB, uSize: { value: o.r }, uMid: { value: o.pos } })); o.ring.scale.setScalar(o.r); o.ring.frustumCulled = false; o.group.add(o.ring); }
    const k = this.sketches.get(b.id); if (k) this.shape(b.id, k); else if (!gas) this.app.cosmos.wantSketch(b); const cuts = this.app.cosmos.sunder.cuts(b.id); if (cuts.length) this._slice(o, cuts);
  }
  // The real coasts arrive: a sketch first, the exact map later.
  shape(id, map, exact = false) { this.sketches.set(id, map); if (this.sketches.size > 90) this.sketches.delete(this.sketches.keys().next().value); const o = this.list.find((q) => q.b.id === id); if (!o || o.gone || (o.exact && !exact)) return; const P = this.app.cosmos.paramsOf(o.b), fine = this.app.q.dense, n = exact ? (fine ? [112, 56] : [72, 36]) : fine ? [64, 32] : [44, 22]; o.low.dispose(); if (o.high) o.high.dispose(); o.low = ball(globe(map, 24, 12, P)); o.high = ball(globe(map, n[0], n[1], P)); if (o.split) o.split.shape(o.high); o.exact = exact || !!map.exact; if (exact) map.exact = true; o.mesh.geometry = o.low; }
  _shards(o) { o.mesh = this._rubble(o); o.group.add(o.mesh); }
  // crumbs: only what trickles out of a cut
  _rubble(o, crumbs) { const n = crumbs ? 34 : 46, r = new Rng(hashInt(o.b.id.length * 31, Math.floor(o.b.phase * 1e5))), d = new Float32Array(n * 8), g = new Geo().blob([0, 0, 0], 1, [150, 132, 118], 0, 0, 0.8, 0.5, 3).build(new THREE.InstancedBufferGeometry()); for (let i = 0; i < n; i++) { const a = r.next() * 6.283, q = o.r * (0.3 + 1.9 * Math.sqrt(r.next())), s = crumbs ? o.r * (0.012 + 0.05 * r.next() ** 3) : o.r * (i < 4 ? 0.3 + 0.2 * r.next() : 0.04 + 0.14 * r.next() ** 2); d.set([Math.cos(a) * q, (r.next() - 0.5) * o.r * 0.7, Math.sin(a) * q, s, r.next() - 0.5, r.next() - 0.5, r.next() - 0.5, r.next() * 6], i * 8); } const b = new THREE.InstancedInterleavedBuffer(d, 8, 1); g.setAttribute('a0', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('a1', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = n; const hot = o.b.kind === 'lava' ? [1.4, 0.7, 0.5] : [1, 1, 1]; const m = new THREE.Mesh(g, shardMaterial({ uA: { value: new THREE.Vector3(...hot) } })); m.frustumCulled = false; return m; }
  // ---- a world that is cut. The glowing line, then the pieces with their insides.
  trace(o, l) { if (!l || !l.length) { if (o.line) { o.line.dispose(); o.line = null; } return; } if (!o.line) { o.line = new Trace(); o.group.add(o.line.mesh); } o.line.mesh.scale.setScalar(o.mesh.scale.x); o.line.show(l, 0.045); }
  slice(id, cuts) { const o = this.of(id); if (o && !o.gone && o.u && cuts.length) this._slice(o, cuts); }
  _slice(o, cuts) { if (o.split) o.split.dispose(); const shell = o.b.kind === 'gas' ? o.u.uB.value.clone() : new THREE.Vector3(...BLANK[o.b.kind].map((v) => v / 255)); o.split = new Pieces(o.u, o.high || o.low, shell, cuts, this._rubble(o, true)); o.split.set(cuts.map(() => APART), cuts.map(() => 0.25), o.r); o.group.add(o.split.group); this.size(o, o.mesh.scale.x); }
  // How large a world is drawn: its own size out here, another one in the sky of its neighbours.
  size(o, r) { if (o.flare) o.flare.scale.setScalar(r * (o.wide || 1)); if (o.pinch) r *= o.pinch; /* pressed by the mind, or flying apart */ if (o.gone) { o.mesh.scale.setScalar(r / o.r); return; } o.mesh.scale.setScalar(r); if (o.ring) o.ring.scale.setScalar(r); if (o.line) o.line.mesh.scale.setScalar(r); if (o.split) o.split.group.scale.setScalar(r); o.mesh.visible = !o.split; }
  // ---- a galaxy
  galaxy(g, over) { this.g = g; const d = this.stars.d; g.stars.forEach((s, i) => { const c = STARS[s.cls].glow; d.set([s.x * GAL, s.y * GAL, s.z * GAL, (260 + s.r * 26) * 2.6, c[0], c[1], c[2], over.off.has(s.id) ? 1 : 0], i * 8); }); this.stars.g.instanceCount = g.n; this.stars.b.needsUpdate = true; this._disc(this.dust.d, 0, g, 0, 0, 0, GAL * 118); this.dust.d.set([0, 0], 4); this.dust.g.instanceCount = 1; this.dust.b.needsUpdate = true; }
  _disc(d, i, g, x, y, z, r) { d.set([x, y, z, r, g.lean[0], g.lean[1], -g.turn, KIND_NO[g.kind] + 10 * g.arms, ...g.core, -g.wind, ...g.arm, (g.seed % 997) / 997], i * 16); }
  // ---- everything else: the galaxies around a cell of the endless grid
  universe(seed, cx, cz, R = 7) { const key = `${seed}|${cx}|${cz}|${R}`; if (key === this.uniKey) return this.near; this.uniKey = key; let n = 0; this.near = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (i * i + j * j > R * R + 1) continue; const g = galaxyAt(seed, cx + i, cz + j); if (!g) continue; this.near.push(g); this._disc(this.far.d, n++, g, g.x * UNI, g.y * UNI, g.z * UNI, g.r * UNI * 1.18); } this.far.g.instanceCount = n; this.far.b.needsUpdate = true; return this.near; }
  leave() { for (const o of this.list) { o.group.removeFromParent(); if (o.halo) o.halo.removeFromParent(); for (const g of [o.low, o.high, o.gone && o.mesh.geometry, o.halo && o.halo.geometry]) if (g) g.dispose(); if (o.split) o.split.dispose(); if (o.line) o.line.dispose(); for (const m of [o.mat, o.gone && o.mesh.material, o.halo && o.halo.material, o.ring && o.ring.material]) if (m) m.dispose(); } this.list = []; if (this.orbits) { this.orbits.geometry.dispose(); this.orbits.removeFromParent(); this.orbits = null; } this.s = null; }
  // ---- where things are at a moment
  place(t) {
    for (const o of this.list) { o.was.copy(o.pos); const b = o.b; if (b.around) continue; const a = b.phase + t * 0.011 * Math.pow(30 / b.orbit, 1.5); o.pos.set(Math.cos(a) * b.orbit * SYS, 0, Math.sin(a) * b.orbit * SYS); }
    for (const o of this.list) { const b = o.b; if (b.around) { const p = this.list.find((q) => q.b.id === b.around), a = b.phase + t * 0.05 * Math.pow(4 / b.orbit, 1.2); o.pos.set(p.pos.x + Math.cos(a) * b.orbit * SYS, Math.sin(a) * b.orbit * SYS * Math.sin(b.tilt) * 0.5, p.pos.z + Math.sin(a) * b.orbit * SYS); } o.group.position.copy(o.pos); o.group.rotation.set(0, b.phase * 3 + t * 0.022 * b.spin, b.tilt); if (o.halo) o.halo.position.copy(o.pos); }
  }
  of(id) { return this.list.find((o) => o.b.id === id) || null; }
  // Direction from the middle of a body, as longitude and latitude of its map; and back.
  toLonLat(o, d) { Q.setFromEuler(o.group.rotation).invert(); V.copy(d).normalize().applyQuaternion(Q); return [Math.atan2(V.x, V.z), Math.asin(Math.max(-1, Math.min(1, V.y)))]; }
  outOf(o, lon, lat) { return new THREE.Vector3(...overGlobe(lon, lat)).applyQuaternion(Q.setFromEuler(o.group.rotation)); }
  // Longitude over which the bulb stands.
  noon(o) { return this.toLonLat(o, V.copy(o.pos).negate().clone())[0]; }
  // ---- picture. level: which of the sizes. lit: 0..1, is the bulb of this system on
  draw(level, lit, hero, speed) {
    const g = this.app.gfx, cam = g.cam, r = g.r, sys = level === 'system', L = sys ? this.star.light : [1, 1, 1], c = cam.position; U.uBend.value.set(0, 0, 0, 1); U.uVex.value = 1; U.uZoom.value = 1; U.uFogMax.value = 0; U.uShadowInfo.value.w = 0; U.uDetail.value = 0.6; U.uGlow.value.set(0, 0, 0); U.uUnder.value = 0; U.uSense.value = 0; U.uFlash.value = 0; for (const f of U.uFires.value) f.set(0, -1e5, 0, 1); U.uBulb.value.set(0, 0, 0); U.uSun.value.set(...L).multiplyScalar(1.75 * lit); U.uSky.value.set(0.07, 0.085, 0.14).multiplyScalar(0.45 + 0.55 * lit); U.uGnd.value.set(0.03, 0.03, 0.05);
    const su = g.skyU; su.uZen.value.set(0.0016, 0.002, 0.0045); su.uHor.value.set(0.0016, 0.002, 0.0045); su.uInside.value = 1; su.uNight.value = level === 'universe' ? 0.25 : 0.85; su.uVoid.value = 1; su.uMilky.value = level === 'universe' ? 0 : 1;
    this.sys.visible = sys; this.gal.visible = level === 'galaxy'; this.uni.visible = level === 'universe'; if (sys) { this.lamp.set(this.s.star.r * SYS, this.star.glow, lit, 1, 5.5); for (const o of this.list) if (!o.gone) { const d = c.distanceTo(o.pos), px = o.r * g.focal / d; o.mesh.geometry = px > 34 && o.high ? o.high : o.low; o.mesh.visible = px > 0.5 && !o.split; if (o.halo) o.halo.visible = px > 9 && !o.split; if (o.ring) o.ring.visible = px > 1; } }
    this._rush(hero, speed); const A = this.actors; if (hero) { A.begin(); const own = heroBody(A, hero.blood, hero.dress.folk), at = A.room(own.rig.bones.length); poseHero(hero.st, A.bones, at * 4, own.rig); const P = [0, hero.x, hero.y, hero.z, hero.dress.scale, hero.yaw, at]; A.put(own.kind, ...P, 1.5, hero.dress.tints, closeUp(hero.dress).mask, hero.dress.hold, 1); trim(A, hero.dress, (kind, tints, mask, hold) => A.put(kind, ...P, 1.5, tints, mask, hold, 1), 'hero~'); A.end(); }
    r.info.reset(); g.postU.uVig.value = 0.45; g.frame((q, sky) => { sky(); r.render(this.group, q); if (hero && hero.show) { const s = U.uSun.value.clone(), k = U.uSky.value.clone(); U.uSky.value.set(0.34, 0.36, 0.44); if (!sys) { U.uBulb.value.set(c.x + 400, c.y + 700, c.z + 300); U.uSun.value.set(0.9, 0.9, 1); } A.render(r, q); U.uSun.value.copy(s); U.uSky.value.copy(k); } }); this.app.calls = r.info.render.calls; this.app.tris = r.info.render.triangles;
  }
  _rush(hero, v) { const s = this.streaks, m = s.mesh; if (!hero || !v || Math.hypot(...v) < 40) { m.visible = false; return; } m.visible = true; const c = this.app.gfx.cam.position, R = 340, l = Math.hypot(...v), k = Math.min(60, l * 0.03) / l; s.at.forEach((p, i) => { const q = [0, 1, 2].map((e) => { const o = [c.x, c.y, c.z][e]; return o + (((p[e] * R - o) % R) + R) % R - R / 2; }); s.d.set([q[0], q[1], q[2], q[0] - v[0] * k, q[1] - v[1] * k, q[2] - v[2] * k], i * 6); }); s.g.getAttribute('position').needsUpdate = true; }
}
