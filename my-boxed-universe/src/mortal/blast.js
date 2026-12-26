// Calorisites that turn on each other in a furnace. First a fuse: the furnace shakes harder and harder, light swells in its
// mouth, and whoever stands there has a moment to run. Then they shatter: one flash, a wave of pressed air, splinters in
// their own colours, dust and a scorched place, and smoke that hangs about for a while. Nobody dies of it.
import * as THREE from 'three';
import { shockMaterial, U } from '../render/shaders.js';
import { model } from '../render/lodes.js';
import { ORES } from './ore.js';
import { clamp } from '../core/noise.js';
export const FUSE = 1.9, REACH = 7.5; // seconds from the first groan to the burst, metres it hurts
const R = Math.random;
// hot: { stone: how many }. k: how hard it is, from about 1 for as many as may shatter to 2; c: the colour of all of them together
export function forceOf(hot) { let n = 0, k = 0; const c = [0, 0, 0]; for (const [id, m] of Object.entries(hot)) { n += m; k += m * (1 + Object.keys(ORES).indexOf(id) * 0.02); ORES[id].c.forEach((v, i) => { c[i] += v * m; }); } return { n, k: clamp(0.85 + k / 45, 1, 2), c: c.map((v) => v / Math.max(1, n)) }; }
// What it does to somebody with hp of top at a distance: never the last of it.
export const harmOf = (k, d, hp, top) => (d >= REACH ? 0 : Math.max(0, Math.min(hp - Math.min(hp, top * 0.08), 34 * k * (1 - d / (REACH + 1.5)))));
export class Blast {
  constructor(living) { this.L = living; this.on = []; this.mesh = null; }
  clear() { this.on = []; if (this.mesh) this.mesh.visible = false; this.L.glare = null; }
  shift(dx, dz) { for (const q of this.on) { q.x += dx; q.z += dz; } }
  // quick: nobody is there to run.
  light(W, hot, key, quick) { const f = forceOf(hot), A = this.L.app; this.on.push({ x: W.x, y: W.y, z: W.z, hot, key, ...f, t: quick ? 0 : -FUSE, spit: 0, done: false }); if (!quick) A.sound.play('charge', this._near(W, 60)); }
  _near(q, far) { const c = this.L.app.gfx.cam.position; return clamp(1 - Math.hypot(c.x - q.x, c.y / U.uVex.value - q.y, c.z - q.z) / far, 0, 1); }
  // How far a furnace is off its place just now.
  shake(key) { const q = this.on.find((e) => e.key === key && e.t < 0); return q ? 0.015 + 0.075 * (1 + q.t / FUSE) ** 2 : 0; }
  tick(dt) {
    if (!this.on.length) { this.L.glare = null; return; } const fx = this.L.fx; let g = null; for (const q of this.on) {
      q.t += dt; const y = q.y + 0.6; if (q.t < 0) { const f = 1 + q.t / FUSE; if (dt > 0) { const n = dt * (12 + 90 * f * f); fx.emit('spark', q.x, y, q.z, Math.floor(n + R()), { spread: 0.5, speed: 2 + 5 * f, up: 1.5 + 2.5 * f, scale: 0.8 + 0.5 * f, col: this._one(q) }); if (R() < dt * 9) fx.emit('smoke', q.x, y + 0.8, q.z, 1, { spread: 0.3, up: 1 + f }); if (R() < dt * (3 + 9 * f)) fx.emit('rock', q.x, y + 0.6, q.z, 1, { spread: 0.4, speed: 2, up: 1.5, scale: 0.35 }); if ((q.spit -= dt) < 0) { q.spit = 0.42 - 0.3 * f; this.L.app.sound.play('sizzle', 0.7 * this._near(q, 30)); } } const G = this.L.app.god; G.shake = Math.max(G.shake || 0, 0.12 * f * f * this._near(q, 14)); g = { ...q, y, r: 5 + 7 * f, b: 0.5 + 2.4 * f * f }; }
      else { if (!q.done) { q.done = true; this._go(q); } const e = q.t; if (e < 1.5) g = { ...q, y: y + 0.6, r: 17 * q.k, b: 4.6 * (1 - e / 1.5) ** 2 }; if (dt > 0 && e < 4.5) { const f = 1 - e / 4.5; if (R() < dt * 16 * f) fx.emit('soot', q.x, q.y + 0.9, q.z, 1, { spread: 0.7, up: 1.6, scale: 0.6 + 0.5 * f }); if (R() < dt * 12 * f) fx.emit('light', q.x, q.y + 0.2, q.z, 1, { spread: 2.6, up: 0.5, scale: 0.8, col: this._one(q) }); if (e > 0.25 && R() < dt * 3 * f * f) this.L.app.sound.play('tap', 0.5 * this._near(q, 25)); } }
    } this._wave(); this.L.glare = g && { x: g.x, y: g.y, z: g.z, r: g.r, c: g.c.map((v) => (v / 255) ** 2 * g.b) }; this.on = this.on.filter((q) => q.t < 4.6);
  }
  _one(q) { const l = Object.keys(q.hot); return ORES[l[Math.floor(R() * l.length)]].c; }
  // The wall of pressed air.
  _wave() { const q = this.on.find((e) => e.t >= 0 && e.t < 0.5); if (!q) { if (this.mesh) this.mesh.visible = false; return; } if (!this.mesh) { const u = { uAt: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4(0, 1, 0, 1) }, uPow: { value: 0 } }; this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), shockMaterial(u)); this.mesh.u = u; this.mesh.frustumCulled = false; } if (!this.mesh.parent) this.L.fx.group.add(this.mesh); const f = q.t / 0.5; this.mesh.visible = true; this.mesh.u.uAt.value.set(q.x, (q.y + 0.6) * U.uVex.value, q.z, 0.6 + (9 + 4 * q.k) * (1 - (1 - f) ** 2.4)); this.mesh.u.uPow.value = (1 - f) ** 2 * 0.95; }
  _go(q) {
    const L = this.L, A = L.app, fx = L.fx, y = q.y + 0.8, near = this._near(q, 70), H = A.rider.on && A.rider.hands, m = H && H.m; A.sound.play('boom', Math.max(0.12, near)); A.sound.play('glass', 0.8 * near); A.sound.play('crash', 0.6 * near); U.uFlash.value = Math.max(U.uFlash.value, 0.85 * near * near); A.god.shake = Math.max(A.god.shake || 0, 0.75 * near * near);
    if (near > 0) {
      for (const [id, n] of Object.entries(q.hot)) { const c = ORES[id].c, s = n / q.n; fx.emit('spark', q.x, y, q.z, Math.round(16 + 34 * s), { speed: 15 * q.k, up: 4, scale: 1.5, col: c }); fx.emit('light', q.x, y, q.z, Math.round(8 + 18 * s), { spread: 0.8, speed: 8, up: 1.6, scale: 1.5, col: c }); fx.emit('magma', q.x, y, q.z, Math.round(6 + 12 * s), { speed: 9 * q.k, up: 6, scale: 0.75, col: c }); }
      fx.emit('flame', q.x, y, q.z, 34, { spread: 0.8, speed: 8, up: 3, scale: 3 }); fx.emit('dust', q.x, q.y + 0.2, q.z, 34, { ring: 1.3, speed: 12 * q.k, flat: true, scale: 1.2 }); fx.emit('soot', q.x, y, q.z, 16, { spread: 0.9, speed: 3, up: 3.4, scale: 0.8 }); fx.emit('rock', q.x, y, q.z, 22, { spread: 0.4, speed: 10, up: 6, scale: 0.8 }); L.remains.stain(q.x, q.z, 1.7 * q.k, [104, 84, 66], q.y); L.remains.stain(q.x + R() - 0.5, q.z + R() - 0.5, 0.9 * q.k, [58, 48, 44], q.y);
      // The stones themselves come apart, and their splinters lie about.
      if (H && H._shatter) Object.entries(q.hot).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([id], i) => { const a = R() * 6.28; H._shatter(model(id, 0), { x: q.x + Math.cos(a) * 0.3, y: q.y + 1 + i * 0.4, z: q.z + Math.sin(a) * 0.3, scale: 0.42, tint: ORES[id].c.map((v) => v / 255), flesh: ORES[id].c, heart: [q.x, q.y + 1, q.z], force: 1.5, life: 11 }, [Math.cos(a) * 3, 5.5, Math.sin(a) * 3], 6); });
    }
    if (m && near > 0) { const h = A.rider.hero, dx = h.x - q.x, dz = h.z - q.z, l = Math.hypot(dx, dz) || 1, d = Math.hypot(l, h.y - q.y), f = clamp(1 - d / (REACH + 2), 0, 1); H.say('The Calorisites have shattered!', true); if (!m.divine && f > 0) { if (!h.mount && !h.boat) { h.vx += dx / l * 11 * f; h.vz += dz / l * 11 * f; h.vy = Math.max(h.vy, 5.5 * f); h.ground = false; H.soft = Math.max(H.soft || 0, 1.5); } const hurt = H.evade > 0 ? 0 : harmOf(q.k * (1 - ((m.perks && m.perks.fire) || 0) * 0.6), d, m.hp, m.maxHp); if (hurt > 0) { m.hp -= hurt; H._pain({ dealt: hurt, seared: true }, hurt); if (d < 5) A.sound.play('ringing', 0.8); } } }
    const C = L.crowd, F = C.fight; for (const b of C.list) { const d = Math.hypot(b.x - q.x, b.z - q.z); if (b.dead || b.gone || b.hide || d > REACH || Math.abs(b.y - q.y) > 4) continue; if (b.hp === undefined) b.hp = F.health(b); if (!b.kid) b.hp = Math.max(1, b.hp - harmOf(q.k, d, b.hp, F.health(b))); if (!(b.hate > 0)) { b.fear = 8; b.fx = q.x; b.fz = q.z; b.act = ''; b.there = false; } } C.stagger(q.x, q.z, REACH * 0.8, 2.5, 4.5); C.stir(q.x, q.z, 45, 'fear', 6);
  }
}
