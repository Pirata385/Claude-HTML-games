// Puts bodies on the crowd. Close by everybody is drawn as they are; from afar one large figure stands for a herd or an
// army, in the same way that one large tree stands for a wood.
import { Doll, anatomy, girth } from '../life/doll.js';
import { Dolls } from '../life/dolls.js';
import * as THREE from 'three';
import { Actors } from './actors.js';
import { U } from './shaders.js';
import { bent } from './bend.js';
import { SPECIES } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { buildBody } from '../creatures/body.js';
import { poseBody } from '../creatures/pose.js';
import { buildHuman, ageOf, poseHuman, poseHero, dress, only, G, HB, humanRig, HUMAN_FLESH } from '../creatures/human.js';
import { BANNERS } from '../life/names.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const IDLE_HANDS = new Set(['talk', 'sit', 'seat', 'pray', 'cheer', 'dance', 'panic', 'carry', 'gather', 'sleep', 'dead', 'fall', 'point']), KEEP = only(G.SPEAR, G.SHIELD, G.STAFF, G.SWORD, G.MUSKET, G.BOW, G.RIFLE, G.CASE), LOAD = only(G.BUNDLE), STONE = only(G.BOULDER), TRUNK = only(G.LOG), WHITE = [0xffffff, 0xffffff, 0xffffff, 0xffffff];
const FAR_ACT = { graze: 1, eat: 1 };
// What a falling body or one that is getting up does to the pose just worked out.
const limp = (a, out, at, n) => { if (a.doll) { out.set(a.doll.matrices(a.x, a.y, a.z, a.yaw), at); if (a.doll.kid) grown(out, at); } else if (a.rise) Dolls.rise(a, out, at, n); };
const grown = (out, at) => { const o = at + HB.HEAD * 12, b = humanRig.bones[HB.HEAD], f = 1.32; for (let e = 0; e < 3; e++) { const m = o + e * 4, x = out[m], y = out[m + 1], z = out[m + 2]; out[m + 3] += (x * b.x + y * b.y + z * b.z) * (1 - f); out[m] = x * f; out[m + 1] = y * f; out[m + 2] = z * f; } };
export class Figures {
  constructor() { this.actors = new Actors(16); this.rigs = new Map(); this.sphere = new THREE.Sphere(); this.v = new THREE.Vector3(); this.t = 0; this.drawn = 0; this.hero = null; this.clear = 0; }
  _body(id) { let r = this.rigs.get(id); if (r) return r; const b = [buildBody(GENOMES[id], 1), buildBody(GENOMES[id], 0)]; b.forEach((q) => { q.rig.flesh = girth(q.skin, q.rig); }); r = { rig: b.map((q) => q.rig), kind: this.actors.kind(id, () => b.map((q) => q.skin)), wave: GENOMES[id].wave }; this.rigs.set(id, r); return r; }
  // Bodies of natives go when their world closes.
  forget() { for (const [id] of this.rigs) if (SPECIES[id] === undefined || SPECIES[id].era === 'Native' || SPECIES[id].era === 'Made') { this.rigs.delete(id); this.actors.drop(id); } }
  // Three bodies: for the old ages, for the new ones, and one that can wear anything.
  _people(mask = 0, hold = 0) { const g = ageOf(mask, hold); return this.actors.kind(['human', 'recent', 'anyone'][g], () => [buildHuman(1, g), buildHuman(0, g)]); }
  update(dt, crowd, life, cam, frustum, D, q, focal) {
    const A = this.actors, c = cam.position, vex = U.uVex.value, Z = U.uZoom.value; A.begin(); this.t += dt; this.drawn = 0; if (!life) { A.end(); return; }
    const see = (x, y, z, r) => { bent(this.sphere.center.set(x, y * vex, z)); this.sphere.radius = r; return frustum.intersectsSphere(this.sphere); };
    for (const a of crowd.list) {
      a.unseen = true; if (a.hide || (crowd.within && !a.cave)) continue; const s = a.fade * (1 - a.gone), beast = a.type === 'b', big = beast ? SPECIES[a.spec].big : 1.8; if (s < 0.05 || !see(a.x, a.y + big * 0.5, a.z, big * 1.6)) continue; const d = Math.hypot(a.x - c.x, a.y * vex - c.y, a.z - c.z); if (d < this.clear) continue; const px = big * focal / d; if (px < q.speck) continue; this.drawn++; a.unseen = false;
      if (beast) this._drawBeast(a, d, big, s, q); else this._drawPerson(a, d, s, q, life);
    }
    const h = this.hero; if (h && h.show) { const at = A.room(16); if (at >= 0) { poseHero(h.st, A.bones, at * 4); if (h.st.whole === 'dead' && dt >= 0 && this.floor) { if (!h.doll) { h.doll = new Doll(anatomy(humanRig, HUMAN_FLESH), A.bones.subarray(at * 4, at * 4 + 192), { x: h.x, y: h.y, z: h.z, yaw: h.yaw, scale: h.dress.scale }, { floor: this.floor }, { push: [Math.sin(h.yaw), 0, -Math.cos(h.yaw), 2.4] }); } h.doll.update(dt); A.bones.set(h.doll.matrices(h.x, h.y, h.z, h.yaw), at * 4); } else h.doll = null; A.put(this.actors.kind('hero', () => [buildHuman(1), null]), 0, h.x, h.y, h.z, h.dress.scale, h.yaw, at, 1.5, h.dress.tints, h.dress.mask, h.dress.hold); } }
    if (this.remains) this.remains.draw(A); if (Z > 1.25) this._icons(life, crowd, see, Z, c, focal, q); A.end();
  }
  _beastPose(a, b, rig, out, at) { poseBody(rig, { ph: a.ph, sp: a.sp, run: a.run, t: this.t, seed: a.seed, g: a.g, up: a.u, lie: a.l, dead: a.dead ? Math.min(1, a.a * 2.2) : 0, atk: a.act === 'attack' ? Math.min(1, a.a / 0.7) : 0, jaw: a.act === 'roar' ? Math.max(0, Math.sin(a.a * 2.2)) : 0, look: a.sp < 0.1 && !FAR_ACT[a.act] ? 0.5 * Math.sin(this.t * 0.4 + a.seed) : 0, turn: a.turn || 0, pitch: a.dead ? 0 : a.pi, roll: a.roll || 0, flap: a.fl, wave: b.wave }, out, at); const d = a.doll || a.rise; if (d && b.rig[d.far] === rig) limp(a, out, at, rig.bones.length); }
  _personPose(a, hold, out, at) { poseHuman({ ph: a.ph, sp: a.sp, run: a.run, t: this.t, a: a.a, act: a.act, seed: a.seed, kid: a.kid, high: a.aloft > 0.5, hold, look: a.sp < 0.1 ? 0.35 * Math.sin(this.t * 0.5 + a.seed * 3) : 0 }, out, at); if (a.doll || a.rise) limp(a, out, at, 16); }
  _dress(a, life) { if (a.wearing) return [a.wearing, IDLE_HANDS.has(a.act) ? a.wearing.hold & KEEP : a.wearing.hold]; const o = a.town || a.unit, k = life.realm(o.k), era = k ? k.era : 0, key = `${a.job}${era}${o.k}`; if (a.dk !== key) { a.dk = key; a.d = dress({ roll: a.who.roll, cul: a.who.cul === undefined ? o.cul : a.who.cul, era, job: a.job, sex: a.who.sex, old: clamp((a.age - 40) / 30, 0, 1), banner: k ? BANNERS[k.color] : undefined }); } const w = a.d; let hold = w.hold; if (a.role === 'home' && a.job !== 'guard' && !(a.hate > 0) && a.act !== 'hammer') hold = 0; /* tools stay by the door */ if (IDLE_HANDS.has(a.act)) hold &= a.act === 'talk' || a.act === 'point' ? KEEP : 0; if (a.act === 'carry') hold = LOAD; if (a.star && a.load && a.act === 'heave') return [w, a.i & 1 ? STONE : TRUNK]; if (a.fighting) hold = era > 4 ? only(a.job === 'guard' ? (era > 5 ? G.PISTOL : G.REVOLVER) : G.RIFLE) : only(era > 1 && a.i % 2 ? G.SWORD : G.SPEAR); return [w, hold]; }
  // One body as it stands now, for whoever has to take it apart: bones, size, colours, clothes.
  bodyOf(a, life, far) { if (a.type === 'b') { const b = this._body(a.spec), rig = b.rig[far], M = new Float32Array(rig.bones.length * 12); this._beastPose(a, b, rig, M, 0); return { rig, M, scale: a.size, yaw: a.yaw, tints: a.tint || WHITE, mask: 0, hold: 0 }; } const [w, hold] = this._dress(a, life), M = new Float32Array(16 * 12); this._personPose(a, hold, M, 0); return { rig: null, M, scale: w.scale, yaw: a.yaw, tints: w.tints, mask: w.mask, hold }; }
  _drawBeast(a, d, big, s, q) {
    const b = this._body(a.spec), D = a.doll || a.rise, far = D ? D.far : d > q.actNear * (0.7 + big * 0.55) ? 1 : 0, rig = b.rig[far], at = this.actors.room(rig.bones.length); if (at < 0) return; const k = Math.min(1, 0.12), g = FAR_ACT[a.act] ? 1 : 0, l = a.act === 'lie' ? 1 : 0; a.g = (a.g || 0) + (g - (a.g || 0)) * k; a.l = (a.l || 0) + (l - (a.l || 0)) * k * 0.7; a.u = (a.u || 0) + ((a.act === 'browse' ? 1 : 0) - (a.u || 0)) * k * 0.6; a.pi = (a.pi || 0) + ((a.pitch === undefined ? a.slope || 0 : a.pitch) - (a.pi || 0)) * k * 1.6; a.fl = (a.fl === undefined ? 1 : a.fl) + ((a.flap === undefined ? 1 : a.flap) - (a.fl === undefined ? 1 : a.fl)) * k * 0.6;
    if (a.tint === undefined) { const v = 226 + Math.floor(hash2(7, Math.round(a.seed * 1e4), 1) * 29); a.tint = [(v << 16) + (v << 8) + Math.max(0, v - 6), 0xffffff, 0xffffff, 0xffffff]; } this._beastPose(a, b, rig, this.actors.bones, at * 4);
    this.actors.put(b.kind, far, a.x, a.y, a.z, a.size * s, a.yaw, at, 1.6 / Math.max(0.5, big), a.tint, 0);
  }
  _drawPerson(a, d, s, q, life) {
    const far = d > q.actNear ? 1 : 0, at = this.actors.room(16); if (at < 0) return; const [w, hold] = this._dress(a, life); this._personPose(a, hold, this.actors.bones, at * 4); this.actors.put(this._people(w.mask, hold), far, a.x, a.y, a.z, w.scale * s * (a.pinch || 1), a.yaw, at, 1.5, w.tints, w.mask, hold);
  }
  _icons(life, crowd, see, Z, c, focal, q) {
    const w = life.w, sc = Math.pow(Z, 0.84), taken = [], fit = Math.min(1, (Z - 1.25) * 3); let n = 0; const near = crowd.list.length ? crowd.near * 0.8 : 0; const list = life.herds.map((h) => [SPECIES[h.s].big * (1 + Math.min(h.n, 8) * 0.03), h]).sort((a, b) => b[0] - a[0]);
    for (const [, h] of list) { if (n >= q.icons) break; const s = SPECIES[h.s], r = (s.big * 1.1 + 3.5) * sc; if (near && Math.hypot(h.x - crowd.cx, h.z - crowd.cz) < near) continue; const d = Math.hypot(h.x - c.x, h.z - c.z, c.y), px = s.big * sc * focal / d; if (px < 3.2 || !see(h.x, 0, h.z, r + w.m.relief * 0.4)) continue; if (taken.some((t) => (t[0] - h.x) ** 2 + (t[1] - h.z) ** 2 < (r + t[2]) ** 2)) continue; taken.push([h.x, h.z, r]); const b = this._body(h.s), rig = b.rig[px > 60 ? 0 : 1], many = h.n >= 3 && px < 90 ? 2 + (h.n > 6 ? 1 : 0) : 1;
      for (let i = 0; i < many; i++) { const at = this.actors.room(rig.bones.length); if (at < 0) return; const a = i * 2.4 + h.id, off = i ? s.big * 1.1 * sc : 0, x = h.x + Math.cos(a) * off, z = h.z + Math.sin(a) * off, g = w.sample(x, z, Math.max(1, Z)), move = Math.hypot(h.tx - h.x, h.tz - h.z) > 4, yaw = move || s.realm === 'air' ? Math.atan2(-(h.tx - h.x), h.tz - h.z) + (i - 1) * 0.15 : a * 2, sp = move ? s.walk * 0.8 : 0, y = s.realm === 'air' ? Math.max(g.h, g.water) + 14 : s.realm === 'sea' ? g.water - s.big * 0.12 : g.h; if (s.realm === 'land' && g.water > g.h && i) continue; const leg = s.stride || Math.max(0.2, s.big * 0.5); poseBody(rig, { ph: (this.t * sp / (leg * 1.2) + i * 0.37) % 1, sp, run: 0, t: this.t + i, seed: h.id + i, g: !move && s.diet === 'plant' && Math.sin(this.t * 0.2 + h.id + i * 2) > -0.2 ? 1 : 0, flap: 1, wave: b.wave }, this.actors.bones, at * 4); this.actors.put(b.kind, px > 60 ? 0 : 1, x, y, z, sc * fit * (i ? 0.82 : 1), yaw, at, 1.6 / Math.max(0.5, s.big), WHITE, 0); n++; } }
    for (const u of life.units) { if (u.kind !== 'army' || u.sea || n >= q.icons + 12) continue; if (near && Math.hypot(u.x - crowd.cx, u.z - crowd.cz) < near) continue; const k = life.realm(u.k); if (!k || !see(u.x, 0, u.z, 20 * sc + w.m.relief)) continue; const d = Math.hypot(u.x - c.x, u.z - c.z, c.y); if (1.8 * sc * focal / d < 3) continue; const p = u.path, i = Math.min(u.leg * 2, p.length - 4), yaw = Math.atan2(-(p[i + 2] - p[i]), p[i + 3] - p[i + 1]); for (let j = 0; j < 4; j++) { const at = this.actors.room(16); if (at < 0) return; const a = yaw + 1.57 + (j - 1.5) * 0.9, x = u.x + Math.cos(a) * 2.4 * sc, z = u.z + Math.sin(a) * 2.4 * sc, dd = dress({ roll: hash2(u.id, j, 1), cul: u.cul, era: k.era, job: j ? 'soldier' : 'captain', sex: j & 1, banner: BANNERS[k.color] }), siege = u.state === 'siege'; poseHuman({ ph: (this.t * 0.9 + j * 0.13) % 1, sp: siege ? 0 : 1.2, run: 0, t: this.t, a: this.t + j, act: siege ? (k.era > 4 ? 'fire' : j & 1 ? 'sword' : 'stab') : '', seed: j, hold: dd.hold }, this.actors.bones, at * 4); this.actors.put(this._people(dd.mask, dd.hold), 1, x, w.sample(x, z, Math.max(1, Z)).h, z, sc * 1.25, yaw, at, 1.5, dd.tints, dd.mask, dd.hold); n++; } }
  }
  shadow(r, cam) { this.actors.shadow(r, cam); }
  render(r, cam) { this.actors.render(r, cam); }
}
