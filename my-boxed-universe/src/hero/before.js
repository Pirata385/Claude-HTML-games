// The camera steps before the player and looks at them, where there is room for it, while the world goes on behind their back.
// The body turns to face it, and can be turned round by whoever looks (ui/wardrobe.js).
import * as THREE from 'three';
import { clamp } from '../core/noise.js';
import { reach } from './arm.js';
import { KIT } from '../inside/kit.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), FAR = 3.4, NEAR = 1.75 /* closer than that nobody is seen whole */, HIGH = 1.92, WAYS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, 3.14], P = new THREE.Vector3();
export class Before {
  constructor(rider) { this.r = rider; this.turn = 0; this.body = 0; this.k = 0; this.free = [0, 0, 0.4, 1]; /* the part of the screen where the body is seen */ this.eye = new THREE.PerspectiveCamera(); this.lamp = null; this.from = null; this.room = this._pick(); }
  // Which way there is most room, the side one looks to first.
  _pick() {
    const r = this.r, h = r.hero, w = r.app.world, s = (r.body.dress && r.body.dress.scale) || 1, a = [h.x, h.y + 1.25 * s, h.z], solid = (x, y, z) => w.density(x, y, z), L = r.near.l.slice(), H = r.visit.on && r.visit.hall; if (H) for (const p of H.plan.props) if (KIT[p.k].light && KIT[p.k].h < 1) { const [x, y, z] = H.world(p); L.push({ x, z, r: 0.62, top: y + 1.5, low: y - 1 }); /* over an open fire hangs a pot, and there are flames */ } this.s = s; if (r.bulk || h.boat || r.body.gone || h.mode === 'swim' || h.mode === 'fly' || r.body.st.whole === 'dead') return false; let best = 0; const low = [h.x, h.y + 0.5 * s, h.z];
    for (const d of WAYS) { const y = r.body.yaw + d, X = h.x - Math.sin(y) * FAR, Z = h.z + Math.cos(y) * FAR, k = h.inRock > 0 ? 1 : reach(a, [X, h.y + 1.35 * s, Z], solid, L), g = k * FAR < NEAR ? 0 : reach(low, [X, h.y + 0.75 * s, Z], solid, L) /* a table or a hearth before the knees */, near = Math.min(k, g), D = near * FAR >= NEAR ? near : k, q = (near * FAR >= NEAR ? near : k * 0.45) * (1 - 0.03 * Math.abs(d)); if (q > best + 0.02) { best = q; this.dir = y; this.D = FAR * D - (D < 1 ? 0.12 : 0); } if (best > 0.97) break; }
    return this.D >= NEAR;
  }
  // The body stands as it did, only the picture of it is turned (hero/rider.js).
  get spin() { return this.room ? this.body + this.turn : 0; }
  get yaw() { return this.r.body.yaw + this.spin; }
  look(cam, dt) {
    if (!this.room) return false; const r = this.r, a = r.app, h = r.hero, s = this.s; if (!this.from) { const c = cam.position, x = c.x - h.x, z = c.z - h.z, l = Math.hypot(x, z); this.from = { a: l > 0.6 ? Math.atan2(-x, z) : this.dir, r: Math.max(0.6, l), y: clamp(c.y - h.y, 0.4, 5), fov: cam.fov }; } this.k = Math.min(1, this.k + dt / 0.62); const u = this.k * this.k * (3 - 2 * this.k), F = this.from, y = F.a + wrap(this.dir - F.a) * u, D = F.r + (this.D - F.r) * u; this.body = wrap(this.dir - r.body.yaw) * u; const X = h.x - Math.sin(y) * D, Z = h.z + Math.cos(y) * D; let Y = h.y + F.y + (1.18 * s - F.y) * u; if (!r.visit.on) Y = Math.max(Y, a.world.sample(X, Z, 1).h + 0.3);
    const [fx, fy, fw, fh] = this.free, want = 2 * Math.atan(HIGH * s / Math.max(0.3, fh) / 0.87 / 2 / this.D) * 180 / Math.PI, fov = F.fov + (clamp(want, 20, 78) - F.fov) * u; a.gfx.lens(fov); cam.position.set(X, Y, Z); cam.lookAt(P.set(h.x, h.y + 0.93 * s, h.z)); cam.near = 0.1; cam.updateProjectionMatrix(); const m = cam.projectionMatrix.elements; m[8] -= ((fx + fw / 2) * 2 - 1) * u; m[9] -= (1 - (fy + fh / 2) * 2) * u; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(); const e = this.eye; for (const n of ['matrixWorld', 'matrixWorldInverse', 'projectionMatrix', 'projectionMatrixInverse']) e[n].copy(cam[n]);
    const dark = a.living.murk ? a.living.murk() : 0; this.lamp = dark > 0.04 ? [h.x - Math.sin(this.dir) * 1.3 + Math.cos(this.dir) * 0.8, h.y + 2.25, h.z + Math.cos(this.dir) * 1.3 + Math.sin(this.dir) * 0.8, 6.5 * dark * u + 0.02] : null; r.body.show = true; a.living.grip.hide(); r.dist = r.zoom; a.living.figures.clear = this.D + 0.6; return true;
  }
  // Where a spot of the body is on the screen, in the pixels of the page. p: metres in its own axes, z towards the face
  at(p) { const h = this.r.hero, s = this.s, c = Math.cos(this.yaw), k = Math.sin(this.yaw); P.set(h.x + (p[0] * c - p[2] * k) * s, h.y + p[1] * s, h.z + (p[0] * k + p[2] * c) * s).project(this.eye); return [(P.x * 0.5 + 0.5) * window.innerWidth, (0.5 - P.y * 0.5) * window.innerHeight]; }
}
