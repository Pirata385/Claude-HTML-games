// A whole world in the grip of the mind. It shrinks and cracks; let go too early it breathes again, and only at full power
// does it fall in on itself and fly apart. The second half of the ring is that full power.
import * as THREE from 'three';
import { U, flareMaterial } from '../render/shaders.js';
import { smooth } from '../core/noise.js';
import { Rng } from '../core/rng.js';
export const MOST = 2; // the ring around the sight fills twice
const FALL = 0.55; // seconds in which it falls in on itself
export class Clench {
  // heavy: 1 for a world, less for a moon, more for a giant
  constructor(heavy = 1) { this.heavy = heavy; this.k = 0; this.t = 0; }
  hold(dt) { this.t += dt; this.k = Math.min(MOST, this.k + dt / ((this.k < 1 ? 2.6 : 4.4) * this.heavy)); return this.k >= MOST; }
  rest(dt) { this.t += dt; this.k = Math.max(0, this.k - dt * 0.55); }
  get over() { return this.k <= 0; }
  // How the light runs around it. own: the world is still seen in front of it; in the end it goes dark.
  well(fall) { const k = this.k / MOST, f = fall === undefined ? 0 : Math.min(1, fall / FALL); return { k: Math.min(1, 0.25 + 0.6 * k + f), hole: k < 0.1 ? 0 : 0.12 + 0.18 * k + 0.32 * f, swirl: 2.2 * k + 2 * f, wide: 2.5 + 0.7 * k, own: f < 0.45 ? 1 : 0 }; }
  get size() { return 1 - 0.09 * Math.min(1, this.k) - 0.21 * smooth(1, MOST, this.k); }
}
const WALKS = 19, STEPS = 34;
// Glowing lines on the skin, as places on a ball of radius one. Every walk goes on from where it was when the force grows.
export function cracks(seed, k) {
  const o = [], r = new Rng(seed * 31 + 5); if (k <= 0) return o; for (let i = 0; i < WALKS; i++) {
    const y = 1 - 2 * (i + 0.5) / WALKS, q = Math.sqrt(1 - y * y), a = i * 2.39996 + r.next(); let p = [Math.cos(a) * q, y, Math.sin(a) * q], h = r.next() * 6.283; const n = Math.round(STEPS * Math.min(1, Math.max(0, k / MOST * 1.3 - (i % 5) * 0.05)));
    for (let s = 0; s < STEPS; s++) { h += (r.next() - 0.5) * 1.5; const far = 0.05 + 0.035 * r.next(); if (s > n) continue; if (n) o.push(p); const u = Math.abs(p[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], e = [p[1] * u[2] - p[2] * u[1], p[2] * u[0] - p[0] * u[2], p[0] * u[1] - p[1] * u[0]], l = Math.hypot(...e), E = e.map((v) => v / l), N = [p[1] * E[2] - p[2] * E[1], p[2] * E[0] - p[0] * E[2], p[0] * E[1] - p[1] * E[0]], c = Math.cos(h) * far, d = Math.sin(h) * far, w = p.map((v, j) => v + E[j] * c + N[j] * d), m = Math.hypot(...w); p = w.map((v) => v / m); }
  }
  return o;
}
// All worlds that are in the grip at the moment, or that still fly apart.
const BLOOM = 2.4;
export class Clenches {
  constructor(cosmos) { this.c = cosmos; this.on = new Map(); this.shell = null; }
  clear() { for (const id of this.on.keys()) { const o = this.c.space.of(id); if (o) this._free(o); } this.on.clear(); }
  get busy() { return this.on.size > 0; }
  // Nobody lands on a world that is falling in on itself.
  broken(id) { const e = this.on.get(id); return !!e && e.fall !== undefined; }
  // The mind rests on a world for a moment. Returns how far the two rings are filled, 0..2.
  hold(id, dt) {
    const C = this.c, o = C.space.of(id); if (!o || o.gone || C.sunder.broken(id)) return 0; let e = this.on.get(id); if (!e) this.on.set(id, e = { c: new Clench(o.b.around ? 0.65 : o.b.kind === 'gas' ? 1.3 : 1), lit: 0, beat: 0, held: false, closing: false }); e.lit = 0.06; e.held = true; if (e.fall !== undefined) return MOST; const full = e.c.hold(dt), k = e.c.k; C.quake = Math.max(C.quake, 0.06 + 0.14 * k); if ((e.beat -= dt) < 0) { e.beat = 0.8 - 0.25 * k; C.app.sound.play(k > 1 ? 'crash' : 'rumble', 0.25 + 0.35 * k); } if (full) { e.fall = 0; C.app.sound.play('charge', 1); } return k;
  }
  // Space around a world in the grip, while the hand is closing. at: where it is drawn, r: how large it is there before it shrinks.
  bend(id, at, r) { const e = this.on.get(id); if (!e) return; if (e.bloom !== undefined || !e.closing) { this.c.app.gfx.wells.let(`world${id}`); return; } const w = e.c.well(e.fall); this.c.app.gfx.wells.hold(`world${id}`, { x: at.x, y: at.y, z: at.z, r: r * (w.wide - 0.4), k: w.k, hole: w.hole, swirl: w.swirl, flat: true }); }
  _free(o) { o.pinch = 1; if (o.u && o.u.uOwn) o.u.uOwn.value = 0; if (o.hu) o.hu.uSize.value = o.r; if (!o.gone && o.u) this.c.space.trace(o, null); if (o.flare) { o.flare.removeFromParent(); o.flare = null; } if (this.c.app.mode === 'space') this.c.space.size(o, o.r); }
  _burst(id, e) {
    const C = this.c, a = C.app, b = C.body(id), folk = b && b.folk !== 'none'; e.bloom = 0; a.gfx.wells.let(`world${id}`); a.sound.play('sunder', 1); a.sound.play('boom', 1); C.flash = 1.1; C.quake = 1; if (a.mode === 'play') { U.uFlash.value = 1; a.god.shake = Math.max(a.god.shake || 0, 0.8); } C.shatter(id, true); if (b) a.ui.toast(`${b.name} falls in on itself and flies apart.${folk ? ' Everybody who lived there is gone.' : ''}`, 5200);
  }
  _flare(o) { if (!this.shell) { const g = new THREE.IcosahedronGeometry(1, 3); this.shell = { g, u: { uPow: { value: 0 } } }; this.shell.m = flareMaterial(this.shell.u); } if (!o.flare) { o.flare = new THREE.Mesh(this.shell.g, this.shell.m); o.flare.frustumCulled = false; o.group.add(o.flare); } }
  tick(dt) {
    const sp = this.c.space, out = this.c.app.mode === 'space'; for (const [id, e] of [...this.on]) {
      e.closing = e.held; e.held = false; // by frames and not by seconds: a slow phone has long ones
      const o = sp.of(id); if (!o) { if (e.bloom === undefined) this.on.delete(id); else if ((e.bloom += dt) > BLOOM) this.on.delete(id); continue; }
      if (e.bloom !== undefined) { e.bloom += dt; const t = e.bloom / BLOOM; if (t >= 1) { this._free(o); this.on.delete(id); continue; } o.pinch = 0.06 + 0.94 * (1 - (1 - t) ** 3); this._flare(o); o.wide = 0.2 + (out ? 5.2 : 3.4) * (1 - (1 - t) ** 2); this.shell.u.uPow.value = 0.9 * (1 - t) ** 2.2; if (out) sp.size(o, o.r); continue; }
      if (o.gone) { this.on.delete(id); continue; } let s; if (e.fall !== undefined) { e.fall += dt; const t = Math.min(1, e.fall / FALL); s = e.c.size * (1 - 0.9 * t * t); if (t >= 1) { this._free(o); this._burst(id, e); continue; } } else { if (e.lit > 0) e.lit -= dt; else e.c.rest(dt); if (e.c.over) { this._free(o); this.on.delete(id); continue; } s = e.c.size * (1 + (Math.random() - 0.5) * 0.012 * e.c.k); }
      o.pinch = s; if (o.hu) o.hu.uSize.value = o.r * s; if (out) { sp.size(o, o.r); this.bend(id, o.pos, o.r); } if (o.u) o.u.uOwn.value = e.c.well(e.fall).own; if (o.u) sp.trace(o, cracks(Math.floor(o.b.phase * 1e4), e.c.k));
    }
  }
}
