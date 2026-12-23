// Worlds that the avatar cuts, from space, from the ground of a neighbour or from their own. A cut goes where the eyes went.
// The pieces drift a little apart and stay so for as long as the box exists; after the fourth cut nothing holds them any more.
import * as THREE from 'three';
import { Seam, MOST, APART, pack, unpack } from './seam.js';
import { U } from '../render/shaders.js';
const Q = new THREE.Quaternion(), A = new THREE.Vector3();
export class Sunder {
  constructor(cosmos) { this.c = cosmos; this.on = new Map(); }
  clear() { this.on.clear(); }
  of(id) { const e = this.on.get(id); return e ? e.seam : null; }
  // The cuts a world has already, ready to be drawn.
  cuts(id) { return (this.c.S.cuts[id] || []).map(unpack).filter(Boolean); }
  sliced(id) { return !!(this.c.S.cuts[id] && this.c.S.cuts[id].length); }
  // Nobody lands on a world whose pieces are still moving.
  broken(id) { const s = this.of(id); return !!s && s.through; }
  // The beam rests on a world. eye: seen from its middle, in its own radii; dir and up as in the picture. Returns 0..1.
  strike(id, eye, dir, up, dt, slack = 0) {
    const o = this.c.space.of(id); if (!o || o.gone) return 0; let e = this.on.get(id); if (!e) this.on.set(id, e = { seam: new Seam(), lit: 0 }); if (e.seam.through) return 1; Q.setFromEuler(o.group.rotation).invert(); const own = (v) => A.set(...v).applyQuaternion(Q).toArray(); if (e.seam.hit(own(eye), own(dir), own(up), dt, slack)) e.lit = 0.12; if (e.seam.through) this._through(id, e); return e.seam.grown;
  }
  // Cut from its own ground, along places on its skin; the ground has the gap already.
  ground(id, pts) { const e = { seam: Seam.ground(pts), lit: 0 }; e.seam.cut.dug = true; this.on.set(id, e); this._through(id, e); }
  _through(id, e) {
    if (e.told) return; e.told = true; const s = e.seam, C = this.c, a = C.app, b = C.body(id), l = C.S.cuts[id] || (C.S.cuts[id] = []); a.sound.play('sunder', 1); C.flash = 0.9; if (a.mode === 'play') { U.uFlash.value = 1; a.god.shake = Math.max(a.god.shake || 0, 0.7); } C.quake = 1; if (l.length >= MOST) { this.on.delete(id); delete C.S.cuts[id]; if (b) a.ui.toast(`Nothing holds ${b.name} together any more.`, 4500); C.shatter(id, true); return; }
    l.push(pack(s.cut)); if (b) a.ui.toast(l.length > 1 ? `${b.name} is cut once more.` : `${b.name} is cut in two.`, 4500); C.space.slice(id, this.cuts(id)); C.save().catch(() => {});
  }
  tick(dt) {
    for (const [id, e] of [...this.on]) { const s = e.seam, o = this.c.space.of(id); if (e.lit > 0) e.lit -= dt; else s.rest(dt); if (s.through) this._through(id, e); if (!this.on.has(id)) continue; if (o && !o.gone && o.u) { this.c.space.trace(o, s.through ? null : s.trace()); if (s.through && o.split) { const n = o.split.cuts.length; o.split.set(Array.from({ length: n }, (_, i) => (i === n - 1 ? s.gap : APART)), Array.from({ length: n }, (_, i) => (i === n - 1 ? 0.25 + 0.75 * Math.exp(-s.age * 0.35) : 0.25)), o.r); } } if (s.healed || s.settled) { if (o && o.u) this.c.space.trace(o, null); this.on.delete(id); } }
  }
  // The box is closed: whatever still moves is taken to be at rest.
  flush() { this.on.clear(); }
}
