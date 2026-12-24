// A creature on its own, drawn into a small picture for the pages of the chronicle. Uses the game's renderer between
// two frames, with its own light, and puts everything back afterwards.
import * as THREE from 'three';
import { Actors } from './actors.js';
import { U } from './shaders.js';
import { GENOMES } from '../creatures/genomes.js';
import { SPECIES, skinId } from '../creatures/species.js';
import { buildBody } from '../creatures/body.js';
import { poseBody } from '../creatures/pose.js';
const FAR_UP = 9000, KEEP = ['uSun', 'uSky', 'uGnd', 'uGlow', 'uCam', 'uBulb', 'uFog', 'uShadowInfo', 'uSense', 'uZoom', 'uVex', 'uFocal', 'uFogMax'], WHITE = [0xffffff, 0xffffff, 0xffffff, 0xffffff], PAPER = [244, 234, 211];
export class Portraits {
  constructor(gfx) { this.gfx = gfx; this.actors = null; this.rigs = new Map(); this.kept = new Map(); this.cam = new THREE.PerspectiveCamera(20, 1, 0.05, 900); this.rt = null; }
  forget() { this.kept.clear(); if (this.actors) for (const id of this.rigs.keys()) this.actors.drop(id); this.rigs.clear(); }
  _rig(id) { let r = this.rigs.get(id); if (!r) { const b = buildBody(GENOMES[id], 1); this.actors.kind(id, () => [b.skin, null]); r = b.rig; const wing = (GENOMES[id].parts || []).find((p) => p.k === 'wings'); r.wide = wing ? (wing.span + wing.at[2]) * 1.35 : 0; r.span = wing ? (wing.span + wing.at[2]) * 2 : 0; this.rigs.set(id, r); } return r; }
  // Metres from tip to tip, from nose to tail and from the ground up.
  measure(id) { this.actors = this.actors || new Actors(1); const r = this._rig(id); return { span: r.span, long: r.long, high: r.high }; }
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
