// The god's eye: orbits a point on the ground, from the whole box down to eye height.
import * as THREE from 'three';
import { clamp, smooth, lerp } from '../core/noise.js';
import { U } from '../render/shaders.js';
import { previewVex } from '../terrain/preview.js';
import { airOf, bendTo, flat } from '../render/bend.js';
export const zoomScale = (D) => Math.max(1, D / 270);
// Distance, in box widths, from which the box and its bulb fit the screen.
export const homeD = (cam, fw = 1, fh = 1) => { const t = Math.tan(cam.fov * Math.PI / 360); return clamp(Math.max(0.72 / (t * fh), 0.78 / (t * cam.aspect * fw)) * 1.1, 1.55, 4.4); };
export class GodCamera {
  constructor(cam) { this.cam = cam; this.goal = { x: 0, z: 0, D: 100, yaw: 0.785, pitch: 0.7 }; this.cur = { ...this.goal }; this.ground = 0; this.dir = new THREE.Vector3(); this.target = new THREE.Vector3(); this.inside = 0; this.alt = 100; this.shake = 0; }
  setWorld(world) { this.world = world; this.S = world.m.side; this.vexMax = world.wrap ? 1 : previewVex(this.S, world.m.relief); world.bend = world.wrap ? flat : null; }
  shift(dx, dz) { for (const c of [this.goal, this.cur]) { c.x += dx; c.z += dz; } this.target.x += dx; this.target.z += dz; this.place(); }
  // On a planet the view goes up to the edge of its air; beyond that it is seen from space.
  home() { return this.world.wrap ? airOf(this.S) * 0.86 : homeD(this.cam) * this.S; }
  get maxD() { return this.world.wrap ? airOf(this.S) * 1.12 : this.home() * 1.25; }
  set(c, snap) { Object.assign(this.goal, c); this._limit(); if (snap) { Object.assign(this.cur, this.goal); this.ground = this._height(this.cur.x, this.cur.z); } }
  _limit() { const g = this.goal, h = this.world.wrap ? 1e9 : this.S / 2; g.x = clamp(g.x, -h, h); g.z = clamp(g.z, -h, h); g.D = clamp(g.D, 3.2, this.maxD); const lo = lerp(0.03, 0.42, smooth(0.08, 0.7, g.D / this.S)); g.pitch = clamp(g.pitch, lo, 1.5); }
  vex(D = this.cur.D) { const t = smooth(0, 1, (Math.log2(D / this.S) + 4.2) / 4.2); return lerp(1, this.vexMax, t); }
  vexNow() { return U.uVex.value; }
  _height(x, z) { const s = this.world.sample(x, z, Math.max(1, this.cur.D * 0.012)); return Math.max(s.h, s.water); }
  // Slide the ground under the cursor by a screen distance, in low-res-independent CSS pixels.
  pan(dx, dy, viewH) { const g = this.goal, k = 2 * Math.tan(this.cam.fov * Math.PI / 360) * g.D / viewH, s = Math.sin(g.yaw), c = Math.cos(g.yaw), f = Math.min(3, 1 / Math.max(0.3, Math.sin(g.pitch))); g.x += (-dx * c - dy * s * f) * k; g.z += (dx * s - dy * c * f) * k; this._limit(); }
  // Glides to the view from straight above (1) or along the ground to the horizon (0).
  tip(up) { this.goal.pitch = up ? 1.5 : 0; this._limit(); }
  turn(dyaw, dpitch) { this.goal.yaw += dyaw; this.goal.pitch += dpitch; this._limit(); }
  // Zoom by a factor; `at` (a ground point) stays where it is on screen.
  zoom(f, at) { const g = this.goal, was = g.D; if (f > 1 && this.world.wrap && g.D >= this.maxD * 0.985) { if (this.onTop) this.onTop(); return; } g.D = clamp(g.D * f, 3.2, this.maxD); const k = 1 - g.D / was; if (at && k > 0) { g.x += (at.x - g.x) * k; g.z += (at.z - g.z) * k; } else if (k < 0 && !this.world.wrap) { const t = smooth(0.5, 1.1, g.D / this.S) * Math.min(1, -k * 2); g.x *= 1 - t; g.z *= 1 - t; } const nat = lerp(0.42, 0.72, smooth(0.02, 0.6, g.D / this.S)); g.pitch += (nat - g.pitch) * Math.min(0.35, Math.abs(k) * 0.5); this._limit(); }
  update(dt) {
    const c = this.cur, g = this.goal, k = 1 - Math.exp(-dt * 11); c.x += (g.x - c.x) * k; c.z += (g.z - c.z) * k; c.D *= Math.pow(g.D / c.D, k); c.yaw += (g.yaw - c.yaw) * k; c.pitch += (g.pitch - c.pitch) * k; this.place(); if (this.shake > 0.004) { this.shake *= Math.exp(-dt * 2.6); const a = this.shake * Math.min(3 + c.D * 0.02, c.D * 0.06), p = this.cam.position; p.x += (Math.random() - 0.5) * a; p.y += (Math.random() - 0.5) * a; p.z += (Math.random() - 0.5) * a; this.cam.updateMatrixWorld(); } else this.shake = 0;
  }
  place() {
    const c = this.cur, S = this.S, R = this.world.wrap, vex = this.vex(), Z = zoomScale(c.D); U.uVex.value = vex; U.uZoom.value = Z; const far = R ? 0 : smooth(0.5, 1.2, c.D / S), gh = this._height(c.x, c.z) * (1 - far) + 0.05 * S / vex * far; this.ground += (gh - this.ground) * 0.25;
    const eye = lerp(1.7, 0, smooth(4, 40, c.D)), ty = this.ground * vex + eye; this.up = (this.up || 0) + ((this.lift || 0) - (this.up || 0)) * 0.12; this.target.set(c.x, ty + this.up, c.z); const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); this.dir.set(Math.sin(c.yaw) * cp, sp, Math.cos(c.yaw) * cp); const p = this.cam.position.copy(this.target).addScaledVector(this.dir, c.D), h = R ? 1e9 : S / 2; bendTo(this.world, c.x, c.z, this.ground + c.D * Math.sin(c.pitch));
    if (Math.abs(p.x) < h && Math.abs(p.z) < h) { const s = this.world.sample(p.x, p.z, 1), low = Math.max(s.h, s.water) * vex + Math.min(1.5 + c.D * 0.02, 12); if (p.y < low) p.y = low; p.y += this._over(p, vex); this.alt = p.y - Math.max(s.h, s.water) * vex; } else { this.alt = p.y; const e = h * 1.0; if (c.D < S * 0.5) { p.x = clamp(p.x, -e + 1, e - 1); p.z = clamp(p.z, -e + 1, e - 1); const s = this.world.sample(p.x, p.z, 1); p.y = Math.max(p.y, Math.max(s.h, s.water) * vex + 1.6); this.alt = p.y - Math.max(s.h, s.water) * vex; } }
    this.cam.lookAt(this.target); this.inside = R ? 1 : 1 - smooth(0.2, 0.62, c.D / S); const near = clamp(this.alt * 0.12, 0.12, c.D * 0.08 + 0.05); this.cam.near = near; this.cam.far = Math.max(S * 5, c.D * 4); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  // A hill between the eye and what it looks at: how much higher the eye has to be to see over it.
  _over(p, vex) { const c = this.cur, t = this.target; let need = 0; if (c.D < 320) for (let i = 1; i < 7; i++) { const k = i / 7, s = this.world.sample(t.x + (p.x - t.x) * k, t.z + (p.z - t.z) * k, 2), g = Math.max(s.h, s.water) * vex + Math.min(1.2, c.D * 0.03); need = Math.max(need, t.y + (g - t.y) / k - p.y); } need = Math.min(need, c.D * 1.1); this.lift = this.lift === undefined || Math.abs(need - this.lift) > c.D ? need : this.lift + (need - this.lift) * 0.16; return this.lift; }
  // Ray from a screen point (-1..1). Returns the ground point in world metres, or null.
  pick(nx, ny) { const v = new THREE.Vector3(nx, ny, 0.5).unproject(this.cam).sub(this.cam.position).normalize(), p = this.cam.position, c = this.cur; let t0 = 0; const top = Math.max(this.world.m.relief * 2.2, 60) * U.uVex.value; if (p.y > top && v.y < 0 && !this.world.wrap) t0 = (top - p.y) / v.y; const h = this.world.pick(p.x + v.x * t0, p.y + v.y * t0, p.z + v.z * t0, v.x, v.y, v.z, this.S * 4 + c.D * 2, U.uVex.value, c.D < 140); return h; }
}
