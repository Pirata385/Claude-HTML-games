// Thunderclap: two hands meet, and the air between them becomes a wall. A ring runs over the land and nobody keeps their
// feet; the thunder itself goes where the eyes look and digs its way through whatever mountain stands there.
import * as THREE from 'three';
import { shockMaterial, U } from '../render/shaders.js';
import { clamp, lerp } from '../core/noise.js';
import { SPECIES } from '../creatures/species.js';
import { clapCore, clapWay } from './crush.js';
const R = Math.random, SPEED = 430, MOST = 14;
// k: 0 for a quick clap, 1 for a gathered one.
export const force = (k) => ({ k, wide: lerp(48, 185, k), reach: lerp(130, 560, k), r: lerp(3.2, 7, k) });
export class Shock {
  constructor(from, dir, { reach, r, wide, edge = Infinity, k = 0 }) { this.from = from; this.d = dir; this.reach = reach; this.r = r; this.wide = wide; this.edge = edge; this.k = k; this.gone = 0; this.next = r; this.ring = 0; this.t = 0; this.stopped = false; this.trees = 0; this.houses = 0; }
  get done() { return (this.stopped || this.gone >= this.reach) && this.ring >= this.wide; }
  get head() { return this.from.map((v, i) => v + this.d[i] * this.gone); }
  step(dt) { this.t += dt; this.ring = Math.min(this.wide, this.ring + dt * SPEED * 0.42); const o = [], st = this.r * 0.95; if (this.stopped || this.gone >= this.reach) return o; const to = Math.min(this.reach, this.gone + Math.min(dt * SPEED, st * MOST)); while (this.next <= to) { const p = this.from.map((v, i) => v + this.d[i] * this.next); if (Math.abs(p[0]) > this.edge || Math.abs(p[2]) > this.edge) { this.stopped = true; break; } o.push(p); this.next += st; } this.gone = to; return o; }
}
export class Clap {
  constructor(powers) { this.p = powers; this.app = powers.app; this.list = []; this.no = 0; this.balls = null; }
  clear() { this.list = []; if (this.balls) for (const b of this.balls) b.visible = false; }
  shift(dx, dz) { for (const s of this.list) { s.from[0] += dx; s.from[2] += dz; } }
  // Two shells of pressed air: the dome that spreads and the lens that flies ahead.
  _make() { const g = new THREE.IcosahedronGeometry(1, 4), q = new THREE.BufferGeometry(); q.setAttribute('position', g.getAttribute('position')); this.balls = [0, 1].map(() => { const u = { uAt: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4(0, 1, 0, 1) }, uPow: { value: 0 } }, m = new THREE.Mesh(q, shockMaterial(u)); m.u = u; m.frustumCulled = false; m.visible = false; this.p.fx.group.add(m); return m; }); }
  go(k) {
    const p = this.p, h = p.h, L = p.L, f = force(k), d = p.aim().dir, w = p.w, y = h.y + f.r + 0.15; if (!this.balls) this._make(); const s = new Shock([h.x, y, h.z], d, { ...f, edge: w.edge - 2 }); s.tag = `clap${++this.no}`; s.eye = [h.x, h.y + 1.3, h.z]; p._crush(h.x + d[0] * 1.2, h.y + 1.1, h.z + d[2] * 1.2, clapCore(k), 0.55 + 0.45 * k); this.list.push(s); if (this.list.length > 3) this.list.shift(); p._sound('thunderclap', h.x, h.z, 0.5 + 0.5 * k); this.app.god.shake = Math.max(this.app.god.shake || 0, 0.4 + 0.55 * k); U.uFlash.value = Math.max(U.uFlash.value, 0.4 + 0.3 * k); L.slow = 0.12;
    for (const q of [1.2, 3, 6]) p.fx.emit('dust', h.x, h.y + 0.4, h.z, 12 + 14 * k, { ring: q, speed: 18 + 16 * k, flat: true, scale: 1.1 }); p.fx.emit('light', h.x + d[0] * 0.5, h.y + 1.3, h.z + d[2] * 0.5, 16, { spread: 0.1, speed: 16 }); const W = f.wide; for (const e of [...L.sky.fires.keys()]) { const q = L.sky.fires.get(e); if (Math.hypot(q.x - h.x, q.z - h.z) < W * 0.5) L.sky.fires.delete(e); }
    for (const u of L.life.units.slice()) if (u.kind === 'army' && u.state !== 'home' && Math.hypot(u.x - h.x, u.z - h.z) < W + 20) { L.life.tell('battle', `The army of ${u.name} loses its feet and its heart, and turns home.`, u.x, u.z, true); L.life._home(u); }
  }
  update(dt) {
    if (!this.list.length) return; const p = this.p, L = p.L, w = p.w, fx = p.fx, last = this.list[this.list.length - 1]; for (const s of this.list) {
      const was = s.ring, at = s.step(dt), [x, , z] = s.eye; if (s.ring > was) { L.crowd.stagger(x, z, s.ring, 5 + 6 * s.k, (7 + 14 * s.k) * (1 - 0.6 * s.ring / s.wide), was); if (s === last) for (let i = 0; i < 7; i++) { const a = R() * 6.283, X = x + Math.cos(a) * s.ring, Z = z + Math.sin(a) * s.ring; if (Math.abs(X) > w.edge || Math.abs(Z) > w.edge) continue; const g = w.sample(X, Z, 1), wet = g.water > g.h; fx.emit(wet ? 'splash' : 'dust', X, (wet ? g.water : g.h) + 0.3, Z, wet ? 3 : 2, { spread: 1.5, speed: 4, up: wet ? 5 : 1.5, scale: 1.6, push: [Math.cos(a) * 9, 1, Math.sin(a) * 9] }); } }
      if (at.length) L.wrath.together(() => { for (const q of at) this._bite(s, q); });
      if (s === last) { const f = s.ring / s.wide, [D, H] = this.balls, vex = U.uVex.value; D.visible = f < 1; D.u.uAt.value.set(x, s.eye[1] * vex, z, s.ring); D.u.uPow.value = (1 - f) * (1 - f) * (0.5 + 0.5 * s.k); const e = s.gone / s.reach, h = s.head; H.visible = e < 1 && !s.stopped; H.u.uAt.value.set(h[0], h[1] * vex, h[2], s.r * (1.5 + 2.2 * e)); H.u.uWay.value.set(...s.d, 0.32); H.u.uPow.value = (1 - e) * 1.1; }
    } this.list = this.list.filter((s) => !s.done); if (!this.list.length) for (const b of this.balls) b.visible = false;
  }
  // The front at one place of its way.
  _bite(s, [x, y, z]) {
    const p = this.p, L = p.L, w = p.w, fx = p.fx, r = s.r, d = s.d, fade = 1 - 0.55 * s.gone / s.reach, v = (24 + 34 * s.k) * fade, T = this.app.terrain; let rock = false; for (const e of [0, 0.75, -0.75]) if (w.density(x, y + e * r, z) > 0) rock = true;
    if (rock && w.edits.ops.length < 6000) { p._shape(s.tag, (q) => { q.dig(x, y, z, r); }); fx.emit('rock', x, y, z, 7, { spread: r, speed: 9, up: 3, scale: 2, push: [d[0] * 14, d[1] * 14, d[2] * 14] }); fx.emit('dust', x, y, z, 4, { spread: r, speed: 5, scale: 2.6 }); if ((s.bored = (s.bored || 0) + 1) % 4 === 1) p._sound('bore', x, z, 1); }
    const g = w.sample(x, z, 1), low = Math.max(g.h, g.water); if (y - r < low + 4 && y > low - r) { const wet = g.water > g.h, side = [-d[2], d[0]]; for (const e of [-1, 1]) fx.emit(wet ? 'splash' : 'dust', x + side[0] * e * r, low + 0.3, z + side[1] * e * r, wet ? 6 : 2, { spread: r * 0.4, speed: 4, up: wet ? 9 : 2, scale: wet ? 2.4 : 1.8, push: [side[0] * e * 9 + d[0] * 8, 2, side[1] * e * 9 + d[2] * 8] }); }
    for (const a of L.crowd.list) { if (a.dead || a.gone || a.hide || a.held || a.kid) continue; const big = a.type === 'b' ? SPECIES[a.spec].big : 1.7; if (Math.hypot(a.x - x, a.y + big * 0.4 - y, a.z - z) > r + 1.5 + big * 0.4 || a.swept === s.tag) continue; a.swept = s.tag; a.mine = true; if (s.gone < clapWay(s.k) && L.remains.pop(a, [d[0] * v, Math.max(0, d[1] * v) + 4, d[2] * v], 1.3 + 0.5 * s.k)) continue; const m = v / Math.max(1, big * 0.35); L.crowd.toss(a, [d[0] * m, Math.max(0, d[1] * m) + 6 + 5 * s.k, d[2] * m]); }
    if (Math.abs(g.h - y) < r + 5) for (const q of T.treesNear(x, z, r + 1).slice(0, 6)) { if (s.trees++ < 12) p._fell(q, [d[0] * v * 0.7 + (R() - 0.5) * 6, 6 + 6 * R(), d[2] * v * 0.7 + (R() - 0.5) * 6]); else { const t = T.propAt(q[0], q[1]); if (t) { L.woods.fell(t); fx.emit('leaf', t.x, t.y + 3, t.z, 12, { spread: 1.6, speed: 6, push: [d[0] * 12, 3, d[2] * 12] }); fx.emit('chip', t.x, t.y + 1, t.z, 6, { speed: 6, push: [d[0] * 12, 2, d[2] * 12] }); } } }
    if (s.houses < 14) s.houses += p._wreck(x, g.h + 2, z, r * clamp(0.6 + 0.4 * s.k, 0, 1), y - g.h < r + 6 ? 1 : 0, d) || 0;
  }
}
