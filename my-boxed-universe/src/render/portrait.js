// A creature on its own, drawn into a small picture for the pages of the chronicle. Uses the game's renderer between
// two frames, with its own light, and puts everything back afterwards.
import * as THREE from 'three';
import { Actors } from './actors.js';
import { U } from './shaders.js';
import { GENOMES } from '../creatures/genomes.js';
import { SPECIES, skinId } from '../creatures/species.js';
import { buildBody } from '../creatures/body.js';
import { poseBody } from '../creatures/pose.js';
import { buildHuman, poseHuman, humanRig } from '../creatures/human.js';
import { buildAzhuran } from '../creatures/azhuran.js';
import { rigOf } from '../creatures/folk.js';
import { buildKit } from '../creatures/regalia.js';
import { heroBody } from './heroes.js';
import { closeUp, trim } from '../creatures/closeup.js';
import { platesOf } from './figures.js';
const CLEAR = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); CLEAR.needsUpdate = true;
const FAR_UP = 9000, KEEP = ['uSun', 'uSky', 'uGnd', 'uGlow', 'uCam', 'uBulb', 'uFog', 'uShadowInfo', 'uSense', 'uZoom', 'uVex', 'uFocal', 'uFogMax'], WHITE = [0xffffff, 0xffffff, 0xffffff, 0xffffff], PAPER = [244, 234, 211];
export class Portraits {
  constructor(gfx) { this.gfx = gfx; this.actors = null; this.rigs = new Map(); this.kept = new Map(); this.cam = new THREE.PerspectiveCamera(20, 1, 0.05, 900); this.rt = null; }
  forget() { this.kept.clear(); if (this.actors) for (const id of this.rigs.keys()) this.actors.drop(id); this.rigs.clear(); }
  _rig(id) { let r = this.rigs.get(id); if (!r) { const b = buildBody(GENOMES[id], 1); this.actors.kind(id, () => [b.skin, null]); r = b.rig; const wing = (GENOMES[id].parts || []).find((p) => p.k === 'wings'); r.wide = wing ? (wing.span + wing.at[2]) * 1.35 : 0; r.span = wing ? (wing.span + wing.at[2]) * 2 : 0; this.rigs.set(id, r); } return r; }
  // Metres from tip to tip, from nose to tail and from the ground up.
  measure(id) { this.actors = this.actors || new Actors(1); const r = this._rig(id); return { span: r.span, long: r.long, high: r.high }; }
  // A person, head and shoulders, as a painter would have them. dress: what they wear (human.js), blood: of the horned ones,
  // ground: [r, g, b] behind them. Small canvases give large strokes.
  person(canvas, dress, blood = null, ground = [86, 66, 54], seed = 1, turn = 0, close = 1) {
    this.actors = this.actors || new Actors(1); const w = canvas.width, h = canvas.height, A = this.actors, id = blood ? `sitter~${JSON.stringify(blood)}` : 'sitter', k = A.kind(id, () => [blood ? buildAzhuran(1, blood) : buildHuman(1), null]), rig = rigOf(blood, dress.folk); this._shoot(w, h, (c) => { const s = dress.scale || 1, y = FAR_UP + (blood ? 1.64 : close < 1 ? 1.655 : 1.59) * s, d = (blood ? 3.2 : 2.55) * close; c.aspect = w / h; c.near = 0.4; c.far = 20; c.updateProjectionMatrix(); c.position.set(d * 0.34 * (seed & 1 ? 1 : -1), y + 0.1, d * 0.94); c.lookAt(0, y, 0); c.updateMatrixWorld(); U.uBulb.value.set(-2.5, y + 3.2, 4); }, () => { const at = A.room(rig.bones.length); poseHuman({ ph: 0, sp: 0, run: 0, t: 1 + seed * 0.7, seed: seed % 7, look: 0, hold: 0, arms: false, act: '', a: 0 }, A.bones, at * 4, rig); const c = closeUp(dress, 0), P = [0, 0, FAR_UP, 0, dress.scale || 1, turn, at]; A.put(k, ...P, 1.5, c.tints, c.mask, 0); trim(A, dress, (kind, tints, mask, hold) => A.put(kind, ...P, 1.5, tints, mask, hold), '', c); });
    const px = this.px, g = canvas.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, on = px[a + 3] > 127, u = x / w - 0.5, v = y / h - 0.45, f = (blood ? 1.9 : 1.5) - Math.hypot(u, v) * 1.5 + (((x * 7 + y * 13 + seed * 3) % 11) / 11 - 0.5) * 0.12; for (let e = 0; e < 3; e++) im.data[o + e] = Math.min(255, on ? px[a + e] * 0.92 + 14 : ground[e] * f); im.data[o + 3] = 255; } g.putImageData(im, 0, 0); if (this.sat && this.sat !== id) A.drop(this.sat); this.sat = blood ? id : null; /* whoever comes again at once is not made twice */ return true;
  }
  // One picture with the game's own renderer, which is put back as it was. aim(cam), put(): what stands before it. Leaves this.px.
  _shoot(w, h, aim, put) {
    const fate = U.uFate.value; U.uFate.value = CLEAR; /* no snow of the land lies on whoever sits here */
    const r = this.gfx.r, A = this.actors, c = this.cam, was = KEEP.map((k) => { const v = U[k].value; return typeof v === 'number' ? v : v.clone(); }); if (!this.rt || this.rt.width < w || this.rt.height < h) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); }
    U.uSun.value.set(1.6, 1.5, 1.25); U.uSky.value.set(0.3, 0.36, 0.46); U.uGnd.value.set(0.24, 0.19, 0.15); U.uGlow.value.set(0, 0, 0); U.uFog.value.set(0, 0, 0, 0); U.uFogMax.value = 0; U.uShadowInfo.value.w = 0; U.uSense.value = 0; U.uZoom.value = 1; U.uVex.value = 1; aim(c); U.uCam.value.copy(c.position); U.uFocal.value = h / (2 * Math.tan(c.fov * Math.PI / 360)); A.begin(); put(); A.end();
    const px = this.px = new Uint8Array(w * h * 4), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); this.rt.viewport.set(0, 0, w, h); r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(A.group, c); r.readRenderTargetPixels(this.rt, 0, 0, w, h, px); r.setRenderTarget(null); r.setClearColor(clear, alpha); KEEP.forEach((k, i) => { if (typeof was[i] === 'number') U[k].value = was[i]; else U[k].value.copy(was[i]); }); U.uFate.value = fate;
  }
  // Somebody from head to foot with everything they wear, for when there is no room to step before them. b: the player's body (hero/rider.js)
  figure(canvas, b, turn = 0) {
    this.actors = this.actors || new Actors(1); const w = canvas.width, h = canvas.height, A = this.actors, B = heroBody(A, b.blood, b.dress.folk), D = b.dress, s = D.scale || 1, y = FAR_UP + 0.99 * s, d = 2.3 * s / (2 * Math.tan(Math.PI / 18)); this._shoot(w, h, (c) => { c.aspect = w / h; c.near = 0.5; c.far = 40; c.updateProjectionMatrix(); c.position.set(0, y + 0.35, d); c.lookAt(0, y, 0); c.updateMatrixWorld(); U.uBulb.value.set(-2.5, y + 3.2, 4); }, () => { const at = A.room(B.rig.bones.length), P = [0, 0, FAR_UP, 0, s, turn, at]; poseHuman({ ph: 0, sp: 0, run: 0, t: 1.4, seed: 1, look: 0, hold: D.like || D.hold, a: 0, act: '' }, A.bones, at * 4, B.rig); A.put(B.kind, ...P, 1.5 + 8 * (D.metal || 0), D.tints, closeUp(D).mask, D.hold); if (D.kit) A.put(A.kind(`kit~${D.kit}`, () => [buildKit(D.kit, 1), null]), ...P, ...platesOf(D)); trim(A, D, (kind, tints, mask, hold) => A.put(kind, ...P, 1.5, tints, mask, hold), 'hero~'); });
    const px = this.px, g = canvas.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4; if (px[a + 3] < 128) continue; for (let e = 0; e < 3; e++) im.data[o + e] = Math.min(255, px[a + e] * 0.96 + 8); im.data[o + 3] = 255; } g.putImageData(im, 0, 0); return true;
  }
  // Draws into a canvas. st: what it is doing (see poseBody), t: seconds, turn: where we look from, close: less than 1 for a nearer look.
  draw(id, canvas, st = {}, t = 1.2, turn = 0.6, close = 1) {
    if (!GENOMES[id] && id.includes('~')) { const [spec, coat] = id.split('~'); id = skinId({ spec, coat }); /* the usual coat has no name of its own */ } if (!GENOMES[id]) return false; this.actors = this.actors || new Actors(1); const w = canvas.width, h = canvas.height, r = this.gfx.r, A = this.actors, rig = this._rig(id), was = KEEP.map((k) => { const v = U[k].value; return typeof v === 'number' ? v : v.clone(); }); if (!this.rt || this.rt.width < w || this.rt.height < h) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); }
    U.uSun.value.set(1.6, 1.5, 1.25); U.uSky.value.set(0.3, 0.36, 0.46); U.uGnd.value.set(0.24, 0.19, 0.15); U.uGlow.value.set(0, 0, 0); U.uFog.value.set(0, 0, 0, 0); U.uFogMax.value = 0; U.uShadowInfo.value.w = 0; U.uSense.value = 0; U.uZoom.value = 1; U.uVex.value = 1;
    const L = Math.max(rig.long, rig.high * 1.12 * w / h * 0.72, rig.wide), cy = FAR_UP + (rig.high + rig.low) / 2, cz = rig.wide ? 0 : rig.mouth[1] - rig.long / 2, d = L * 2.55 * close * Math.max(1, 1.5 / (w / h)), c = this.cam; c.aspect = w / h; c.near = d * 0.2; c.far = d * 4; c.updateProjectionMatrix(); c.position.set(Math.cos(turn) * d, cy + d * 0.2, cz + Math.sin(turn) * d); c.lookAt(0, cy, cz); c.updateMatrixWorld(); U.uCam.value.copy(c.position); U.uBulb.value.set(c.position.x + L * 3, cy + L * 6, c.position.z + L * 2); U.uFocal.value = h / (2 * Math.tan(c.fov * Math.PI / 360));
    A.begin(); const at = A.room(rig.bones.length); poseBody(rig, { ph: 0.1, sp: 0, run: 0, seed: 1, flap: 1, wave: GENOMES[id].wave, ...st, t }, A.bones, at * 4); A.put(A.kinds.get(id), 0, 0, FAR_UP, 0, 1, 0, at, 1.6 / Math.max(0.5, SPECIES[id] ? SPECIES[id].big : 1), WHITE, 0); A.end();
    const px = new Uint8Array(w * h * 4), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); this.rt.viewport.set(0, 0, w, h); r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(A.group, c); r.readRenderTargetPixels(this.rt, 0, 0, w, h, px); r.setRenderTarget(null); r.setClearColor(clear, alpha); KEEP.forEach((k, i) => { if (typeof was[i] === 'number') U[k].value = was[i]; else U[k].value.copy(was[i]); });
    const g = canvas.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, on = px[a + 3] > 127; for (let e = 0; e < 3; e++) im.data[o + e] = on ? px[a + e] : PAPER[e]; im.data[o + 3] = on ? 255 : 0; } g.putImageData(im, 0, 0); return true;
  }
  // A small still of a species, drawn once and kept until the box closes.
  small(id) { let c = this.kept.get(id); if (!c) { c = document.createElement('canvas'); c.width = 84; c.height = 52; if (!this.draw(id, c, { sp: 0 })) return null; this.kept.set(id, c); } const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; }
}
