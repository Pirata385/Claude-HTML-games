// The sonic boom. Just below the speed of sound the air around the body turns to mist; when the barrier breaks, the mist
// flares into a cone, three rings of pressed air stay where it happened and open, and the crack runs over the land.
// After that a faint cone trails behind for as long as the body outruns its own noise.
import * as THREE from 'three';
import { vapourMaterial, shockMaterial, U } from '../render/shaders.js';
import { clamp, smooth } from '../core/noise.js';
import { MACH } from './hero.js';
const R = Math.random, RINGS = [[0, 1], [0.07, 0.72], [0.16, 0.5]], WIDE = 90; // when each ring starts and how strong it is; how far the crack runs
// How white the air is at a speed.
export const haze = (v) => 0.75 * smooth(0.86, 0.99, v / MACH) * (1 - 0.8 * smooth(1.05, 1.5, v / MACH));
// The cone that trails a body faster than sound: its rim lies where the noise of a moment ago has got to.
export const cone = (v) => { const m = v / MACH; if (m <= 1) return { r: 5, len: 1.7, pow: 0 }; const r = 5 + 2.5 * Math.min(1, m - 1); return { r, len: Math.max(1.7, r * Math.sqrt(m * m - 1)), pow: 0.24 - 0.13 * smooth(1.05, 1.4, m) }; };
export const ring = (t) => ({ r: 2.2 + 62 * (1 - Math.exp(-t * 2.1)), pow: t >= 1.5 ? 0 : (1 - t / 1.5) ** 2 });
const shell = (n, m) => { const q = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, c = j / m, d = (j + 1) / m; q.push(a, c, b, c, b, d, a, c, b, d, a, d); } const g = new THREE.BufferGeometry(); g.setAttribute('aQ', new THREE.BufferAttribute(Float32Array.from(q), 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.length / 2 * 3), 3)); return g; };
export class Boom {
  constructor(powers) { this.p = powers; this.app = powers.app; this.parts = null; this.list = []; this.white = 0; this.flare = 0; this.side = 0; }
  _make() {
    const g = shell(40, 8), one = () => { const u = { uAt: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4(0, 0, 1, 1) }, uForm: { value: new THREE.Vector4(0.1, 0, 0, 0) } }, m = new THREE.Mesh(g, vapourMaterial(u)); m.u = u; m.frustumCulled = false; m.visible = false; this.p.fx.group.add(m); return m; }; this.parts = { cone: one(), wake: one(), rings: RINGS.map(one) };
    const u = { uAt: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4(0, 1, 0, 1) }, uPow: { value: 0 } }, b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), shockMaterial(u)); b.u = u; b.frustumCulled = false; b.visible = false; this.p.fx.group.add(b); this.parts.ball = b;
  }
  clear() { this.list = []; this.white = this.flare = 0; if (this.parts) for (const m of [this.parts.cone, this.parts.wake, this.parts.ball, ...this.parts.rings]) m.visible = false; }
  shift(dx, dz) { for (const s of this.list) { s.x += dx; s.z += dz; } }
  // On worlds without air there is nothing that could crack.
  get airless() { const o = this.app.world && this.app.world.m.params.planet; return !!o && !o.air; }
  // The barrier breaks.
  go() {
    if (this.airless) return; const p = this.p, h = p.h, L = p.L, w = p.w, fx = p.fx, v = h.speed || 1, d = [h.vx / v, h.vy / v, h.vz / v], g = w.sample(h.x, h.z, 1), top = Math.max(g.h, g.water), low = clamp(1 - (h.y - top) / 60, 0, 1), god = this.app.god; this.list = [{ x: h.x, y: h.y + 1, z: h.z, d, t: 0, run: 0, low, top }]; this.flare = 1; god.shake = Math.max(god.shake || 0, 0.75); if (p.r.fov) p.r.fov += 12; L.slow = Math.min(L.slow, 0.25); U.uFlash.value = Math.max(U.uFlash.value, 0.28); this.app.sound.play('mach', 1);
    // Mist torn off the shoulders, all around the way.
    const u = [d[2], 0, -d[0]], l = Math.hypot(u[0], u[2]) || 1; u[0] /= l; u[2] /= l; const o = [d[1] * u[2], d[2] * u[0] - d[0] * u[2], -d[1] * u[0]]; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, c = Math.cos(a), s = Math.sin(a), n = [0, 1, 2].map((e) => u[e] * c + o[e] * s), k = 22 + R() * 14; fx.emit('vapour', h.x + n[0] * 1.8, h.y + 1 + n[1] * 1.8, h.z + n[2] * 1.8, 1, { push: [n[0] * k + h.vx * 0.1, n[1] * k + h.vy * 0.1, n[2] * k + h.vz * 0.1], scale: 1.8 + R() * 1.6 }); }
    /* On the ground it opens a little ahead: the eyes are past the place itself before anything can rise there. */ if (low > 0) { const X = h.x + h.vx * 0.13, Z = h.z + h.vz * 0.13, H = Math.abs(X) < w.edge && Math.abs(Z) < w.edge ? w.sample(X, Z, 1) : g, wet = H.water > H.h, y = Math.max(H.h, H.water); for (const q of [2, 7, 14]) fx.emit(wet ? 'splash' : 'dust', X, y + 0.3, Z, 18 * low + 6, { ring: q, speed: 16 + 14 * low, flat: !wet, up: wet ? 9 : 1, scale: wet ? 3 : 2, life: 0.5 }); if (!wet && h.y - top < 4) fx.emit('rock', X, y + 0.2, Z, 26, { ring: 5, speed: 9, up: 8, scale: 1.8 }); }
  }
  update(dt) {
    const p = this.p, h = p.h, v = h.speed, way = (h.mode === 'fly' || h.rushing) && !this.airless, vex = U.uVex.value; this.white += ((way ? haze(v) : 0) - this.white) * (1 - Math.exp(-dt * 9)); this.flare = Math.max(0, this.flare - dt * 1.15); if (!this.parts) { if (this.white < 0.03 && !this.list.length) return; this._make(); } const q = this.parts, d = v > 1 ? [h.vx / v, h.vy / v, h.vz / v] : [0, 0, 1], T = h.t;
    const put = (m, x, y, z, D, r, len, hollow, pow, seed) => { m.visible = pow > 0.02; if (!m.visible) return; m.u.uAt.value.set(x, y * vex, z, r); m.u.uWay.value.set(D[0], D[1], D[2], len); m.u.uForm.value.set(hollow, pow, seed, T); };
    const f = this.flare, big = 1 - f * f, r = 2.4 + 5.6 * (f > 0 ? big : 0), slip = f > 0 ? big * 3.2 : 0; put(q.cone, h.x - d[0] * (slip - 1.1), h.y + 1 - d[1] * (slip - 1.1), h.z - d[2] * (slip - 1.1), d, r, r * 0.62, 0.16, Math.max(this.white, f * 1.15), 1); const c = cone(way && h.sonic ? v : 0); this.trail = (this.trail || 0) + (c.pow - (this.trail || 0)) * (1 - Math.exp(-dt * 4)); put(q.wake, h.x + d[0] * 0.8, h.y + 1 + d[1] * 0.8, h.z + d[2] * 0.8, d, c.r, c.len, 0.1, this.trail, 2); this._furrow(dt, d);
    const s = this.list[0]; if (!s) { q.ball.visible = false; for (const m of q.rings) m.visible = false; return; } const was = s.run; s.t += dt; s.run = Math.min(WIDE, s.run + dt * 200); RINGS.forEach(([t0, k], i) => { const a = ring(Math.max(0, s.t - t0)); put(q.rings[i], s.x + s.d[0] * (4 - i * 5), s.y + s.d[1] * (4 - i * 5), s.z + s.d[2] * (4 - i * 5), s.d, a.r * (1 - i * 0.2), 1.6 + a.r * 0.12, 0.8, s.t < t0 ? 0 : a.pow * k * 1.1, 3 + i); });
    const e = s.run / WIDE; q.ball.visible = e < 1; q.ball.u.uAt.value.set(s.x, s.y * vex, s.z, s.run); q.ball.u.uPow.value = (1 - e) * (1 - e) * 0.8; if (s.low > 0 && s.run > was) this._crack(s, was); if (s.t > 1.8 && e >= 1) this.list = [];
  }
  // The crack on the ground: dust, spray and leaves in a widening ring; people and beasts lose their feet.
  _crack(s, was) {
    const p = this.p, L = p.L, w = p.w, k = s.low * (1 - s.run / WIDE); L.crowd.stagger(s.x, s.z, s.run * (0.4 + 0.6 * s.low), 4, 5 * s.low + 3 * k, was * (0.4 + 0.6 * s.low)); if (!s.told) { s.told = true; L.crowd.stir(s.x, s.z, 190, 'fear', 7); } for (let i = 0; i < 8; i++) { const a = R() * 6.283, X = s.x + Math.cos(a) * s.run, Z = s.z + Math.sin(a) * s.run; if (Math.abs(X) > w.edge || Math.abs(Z) > w.edge) continue; const g = w.sample(X, Z, 1), wet = g.water > g.h; p.fx.emit(wet ? 'splash' : i % 4 ? 'dust' : 'leaf', X, (wet ? g.water : g.h) + 0.3, Z, wet ? 3 : 2, { spread: 1.6, speed: 3, up: wet ? 5 : 1.6, scale: 1.5 + k, push: [Math.cos(a) * 10, 1, Math.sin(a) * 10] }); }
  }
  // Low over land or water the trailing cone ploughs a furrow: a wall of spray or dust on either side.
  _furrow(dt, d) {
    const p = this.p, h = p.h, w = p.w; if (!h.sonic || this.airless || (this.side -= dt) > 0) return; this.side = 0.035; const g = w.sample(h.x, h.z, 1), top = Math.max(g.h, g.water), up = h.y - top; if (up > 26 || up < -2) return; const wet = g.water > g.h, l = Math.hypot(d[0], d[2]) || 1, n = [-d[2] / l, d[0] / l], k = 1 - Math.max(0, up) / 26; for (const e of [-1, 1]) for (const q of [2.2, 4.4]) { const back = q * 1.2 - h.speed * 0.022, x = h.x + n[0] * e * q - d[0] * back, z = h.z + n[1] * e * q - d[2] * back; if (Math.abs(x) > w.edge || Math.abs(z) > w.edge) continue; const s = w.sample(x, z, 1); if (!wet) p.fx.emit(R() < 0.6 ? 'rock' : 'leaf', x, Math.max(s.h, s.water) + 0.2, z, 2, { spread: 0.6, speed: 3, up: 7 * k, scale: 1 + k, push: [n[0] * e * 6 * k + d[0] * 60, 0, n[1] * e * 6 * k + d[2] * 60] }); p.fx.emit(wet ? 'splash' : 'dust', x, Math.max(s.h, s.water) + 0.3, z, wet ? 5 : 4, { life: wet ? 1 : 0.32, spread: 0.8, speed: 3, up: (wet ? 13 : 5) * k, scale: (wet ? 3 : 2) * (0.6 + 0.6 * k), push: [n[0] * e * 9 * k + d[0] * 60, 0, n[1] * e * 9 * k + d[2] * 60] }); }
  }
}
