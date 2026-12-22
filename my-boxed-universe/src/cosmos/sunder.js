// Worlds that the avatar cuts in two, from space or from the ground of a neighbour. Keeps one seam for each of them.
import * as THREE from 'three';
import { Seam } from './seam.js';
import { U } from '../render/shaders.js';
const Q = new THREE.Quaternion(), A = new THREE.Vector3();
export class Sunder {
  constructor(cosmos) { this.c = cosmos; this.on = new Map(); }
  clear() { this.on.clear(); }
  of(id) { const e = this.on.get(id); return e ? e.seam : null; }
  // Nobody lands on a world that is coming apart.
  broken(id) { const s = this.of(id); return !!s && s.through; }
  // The beam rests on a world. eye: seen from its middle, in its own radii; dir and up as in the picture. Returns 0..1.
  strike(id, eye, dir, up, dt, slack = 0) {
    const o = this.c.space.of(id); if (!o || o.gone) return 0; let e = this.on.get(id); if (!e) this.on.set(id, e = { seam: new Seam(), lit: 0 }); if (e.seam.through) return 1; Q.setFromEuler(o.group.rotation).invert(); const own = (v) => A.set(...v).applyQuaternion(Q).toArray(); if (e.seam.hit(own(eye), own(dir), own(up), dt, slack)) e.lit = 0.12; if (e.seam.through) this._through(id); return e.seam.grown / Math.PI;
  }
  // Cut from its own ground: the ring is already closed.
  split(id, n, c, from) { const e = { seam: new Seam(), lit: 0 }; e.seam.split(n, c, from); this.on.set(id, e); this._through(id); }
  _through(id) { const a = this.c.app, b = this.c.body(id); a.sound.play('sunder', 1); this.c.flash = 0.9; if (a.mode === 'play') { U.uFlash.value = 1; a.god.shake = Math.max(a.god.shake || 0, 0.7); } this.c.quake = 1; if (b) a.ui.toast(`${b.name} comes apart.`, 4500); }
  tick(dt) {
    for (const [id, e] of [...this.on]) { const o = this.c.space.of(id); if (o && !o.gone && o.u) { if (e.lit > 0) e.lit -= dt; else e.seam.rest(dt); this.c.space.seam(o, e.seam); } else if (e.seam.through) e.seam.rest(dt); else { this.on.delete(id); continue; } if (e.seam.healed && !e.seam.first) this.on.delete(id); else if (e.seam.done) { this.on.delete(id); this.c.shatter(id, true); } }
  }
  // The box is closed while something still falls apart.
  flush() { for (const [id, e] of this.on) if (e.seam.through) this.c.over.gone.add(id); this.on.clear(); }
}
