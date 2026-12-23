// Thunderclap: two hands meet, and the air between them becomes a wall. A ring runs over the land and nobody keeps their
// feet. A click only bursts the heads of those beside it. Gathered, the thunder goes where the eyes look and digs: a
// scoop at first, then a hole that opens like a cone, and at full strength a cone hundreds of metres long.
import * as THREE from 'three';
import { shockMaterial, U } from '../render/shaders.js';
import { clamp, lerp } from '../core/noise.js';
import { SPECIES } from '../creatures/species.js';
import { TAP } from './crush.js';
const R = Math.random, SPEED = 430, MOST = 14;
// k: 0 for a click, 1 for a full ring of charge, 2 for the second. deaf: how far off people still lose their hearing. wide: how far people fall, reach: how far the thunder digs, r0 and r1: radius of
// the hole at its beginning and end, core: how near is too near, part: what bursts of whoever is too near or in the way.
export const force = (k) => {
  if (k < TAP) return { k, stage: 0, part: 'head', wide: lerp(20, 26, k / TAP), reach: 0, r0: 0, r1: 0, core: 4.2 }; if (k < 0.55) { const t = (k - TAP) / (0.55 - TAP); return { k, stage: 1, part: 'top', wide: lerp(34, 58, t), reach: lerp(13, 26, t), r0: 1.05, r1: lerp(2.3, 3.4, t), core: lerp(5, 6.5, t) }; }
  if (k < 0.97) { const t = (k - 0.55) / 0.42; return { k, stage: 2, part: 'top', wide: lerp(62, 130, t), reach: lerp(52, 118, t), r0: 1.15, r1: lerp(5, 10.5, t), core: lerp(7, 10, t) }; }
  const t = clamp(k - 1, 0, 1); return { k, stage: k > 1.96 ? 4 : 3, part: 'all', wide: lerp(185, 240, t), reach: lerp(420, 860, t), r0: lerp(2.6, 3.6, t), r1: lerp(36, 58, t), core: lerp(16, 30, t), ...(k > 1.96 ? { deaf: 900 } : {}) };
};
export class Shock {
  constructor(from, dir, { reach, r = 1, r0 = r, r1 = r, wide, edge = Infinity, k = 0, stage = 3, part = 'all' }) { this.from = from; this.d = dir; this.reach = reach; this.r0 = r0; this.r1 = r1; this.wide = wide; this.edge = edge; this.k = k; this.stage = stage; this.part = part; this.gone = 0; this.next = r0 * 1.25 + 0.35; this.ring = 0; this.t = 0; this.stopped = false; this.trees = 0; this.houses = 0; }
  rad(q) { return this.r0 + (this.r1 - this.r0) * Math.min(1, q / this.reach); }
  get done() { return (this.stopped || this.gone >= this.reach) && this.ring >= this.wide; }
  get head() { return this.from.map((v, i) => v + this.d[i] * this.gone); }
  step(dt) { this.t += dt; this.ring = Math.min(this.wide, this.ring + dt * SPEED * 0.42); const o = []; if (this.stopped || this.gone >= this.reach) return o; const to = Math.min(this.reach, this.gone + Math.min(dt * SPEED, this.rad(this.gone) * 0.9 * MOST)); while (this.next <= to) { const p = this.from.map((v, i) => v + this.d[i] * this.next); if (Math.abs(p[0]) > this.edge || Math.abs(p[2]) > this.edge) { this.stopped = true; break; } o.push([...p, this.rad(this.next)]); this.next += this.rad(this.next) * 0.9; } this.gone = to; return o; }
}
export class Clap {
  constructor(powers) { this.p = powers; this.app = powers.app; this.list = []; this.no = 0; this.balls = null; }
  clear() { this.list = []; if (this.balls) for (const b of this.balls) b.visible = false; }
  shift(dx, dz) { for (const s of this.list) { s.from[0] += dx; s.from[2] += dz; } }
  // Two shells of pressed air: the dome that spreads and the lens that flies ahead.
  _make() { const g = new THREE.IcosahedronGeometry(1, 4), q = new THREE.BufferGeometry(); q.setAttribute('position', g.getAttribute('position')); this.balls = [0, 1].map(() => { const u = { uAt: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4(0, 1, 0, 1) }, uPow: { value: 0 } }, m = new THREE.Mesh(q, shockMaterial(u)); m.u = u; m.frustumCulled = false; m.visible = false; this.p.fx.group.add(m); return m; }); }
  go(k) {
    const p = this.p, h = p.h, L = p.L, f = force(k), d = p.aim().dir, w = p.w, y = h.y + (f.stage > 2 ? 1.35 : 0.75); if (!this.balls) this._make(); const s = new Shock([h.x, y, h.z], d, { ...f, edge: w.edge - 2 }); s.tag = `clap${++this.no}`; s.eye = [h.x, h.y + 1.3, h.z]; p._crush(h.x + d[0] * 1.2, h.y + 1.1, h.z + d[2] * 1.2, f.core, 0.55 + 0.45 * Math.min(1, k), [0, 0, 0], f.part); this.list.push(s); if (this.list.length > 3) this.list.shift(); p._sound('thunderclap', h.x, h.z, 0.3 + 0.7 * k); this.app.god.shake = Math.max(this.app.god.shake || 0, 0.18 + 0.77 * Math.min(1.6, k)); U.uFlash.value = Math.max(U.uFlash.value, 0.2 + 0.5 * k); if (f.stage > 1) L.slow = 0.12;
    for (const q of [1.2, 3, 6]) p.fx.emit('dust', h.x, h.y + 0.4, h.z, 12 + 14 * k, { ring: q, speed: 11 + 23 * k, flat: true, scale: 1.1 }); p.fx.emit('light', h.x + d[0] * 0.5, h.y + 1.3, h.z + d[2] * 0.5, 16, { spread: 0.1, speed: 16 }); const W = f.wide; for (const e of [...L.sky.fires.keys()]) { const q = L.sky.fires.get(e); if (Math.hypot(q.x - h.x, q.z - h.z) < W * 0.5) L.sky.fires.delete(e); }
    for (const u of L.life.units.slice()) if (u.kind === 'army' && u.state !== 'home' && Math.hypot(u.x - h.x, u.z - h.z) < W + 20) { L.life.tell('battle', `The army of ${u.name} loses its feet and its heart, and turns home.`, u.x, u.z, true); L.life._home(u); }
    if (f.stage > 3) { this.app.clouds.part(h.x, h.z, d[0], d[2]); L.crowd.deafen(h.x, h.z, W, f.deaf); L.slow = 0.05; U.uFlash.value = 1.1; p._sound('ringing', h.x, h.z, 1); for (const t of L.life.towns) if (Math.hypot(t.x - h.x, t.z - h.z) < f.deaf) { L.life.tell('battle', `A thunder tears the sky in two. In ${t.name} nobody hears a word all day.`, t.x, t.z, true); break; } }
  }
  update(dt) {
    if (!this.list.length) return; const p = this.p, L = p.L, w = p.w, fx = p.fx, last = this.list[this.list.length - 1]; for (const s of this.list) {
      const was = s.ring, at = s.step(dt), [x, , z] = s.eye; if (s.ring > was) { L.crowd.stagger(x, z, s.ring, 5 + 6 * s.k, (4 + 17 * Math.min(1.4, s.k)) * (1 - 0.6 * s.ring / s.wide), was); if (s === last) for (let i = 0; i < 7; i++) { const a = R() * 6.283, X = x + Math.cos(a) * s.ring, Z = z + Math.sin(a) * s.ring; if (Math.abs(X) > w.edge || Math.abs(Z) > w.edge) continue; const g = w.sample(X, Z, 1), wet = g.water > g.h; fx.emit(wet ? 'splash' : 'dust', X, (wet ? g.water : g.h) + 0.3, Z, wet ? 3 : 2, { spread: 1.5, speed: 4, up: wet ? 5 : 1.5, scale: 1.6, push: [Math.cos(a) * 9, 1, Math.sin(a) * 9] }); } }
      if (at.length) L.wrath.together(() => { for (const q of at) this._bite(s, q); });
      if (s === last) { const f = s.ring / s.wide, [D, H] = this.balls, vex = U.uVex.value; D.visible = f < 1; D.u.uAt.value.set(x, s.eye[1] * vex, z, s.ring); D.u.uPow.value = (1 - f) * (1 - f) * (0.5 + 0.5 * s.k); const e = s.reach ? s.gone / s.reach : 1, h = s.head; H.visible = e < 1 && !s.stopped; H.u.uAt.value.set(h[0], h[1] * vex, h[2], s.rad(s.gone) * 1.25); H.u.uWay.value.set(...s.d, 0.32); H.u.uPow.value = (1 - e) * 1.1; }
    } this.list = this.list.filter((s) => !s.done); if (!this.list.length) for (const b of this.balls) b.visible = false;
  }
  // The front at one place of its way.
  _bite(s, [x, y, z, r]) {
    const p = this.p, L = p.L, w = p.w, fx = p.fx, d = s.d, fade = 1 - 0.55 * s.gone / s.reach, v = (24 + 34 * s.k) * fade, T = this.app.terrain; let rock = false; for (const e of [0, 0.75, -0.75, -0.96]) if (w.density(x, y + e * r, z) > 0) rock = true;
    if (rock && w.edits.ops.length < 6000) { p._shape(s.tag, (q) => { q.dig(x, y, z, r); }); fx.emit('rock', x, y, z, 5 + Math.min(14, r), { spread: r * 0.8, speed: 9, up: 3, scale: Math.min(4.5, 0.7 + r * 0.22), push: [d[0] * 14, d[1] * 14, d[2] * 14] }); fx.emit('dust', x, y, z, 3 + Math.min(9, r * 0.6), { spread: r * 0.9, speed: 5, scale: Math.min(6, 1 + r * 0.32) }); if ((s.bored = (s.bored || 0) + 1) % 4 === 1) p._sound('bore', x, z, 1); }
    const g = w.sample(x, z, 1), low = Math.max(g.h, g.water); if (y - r < low + 4 && y > low - r) { const wet = g.water > g.h, side = [-d[2], d[0]]; for (const e of [-1, 1]) fx.emit(wet ? 'splash' : 'dust', x + side[0] * e * r, low + 0.3, z + side[1] * e * r, wet ? 6 : 2, { spread: r * 0.4, speed: 4, up: wet ? 9 : 2, scale: wet ? 2.4 : 1.8, push: [side[0] * e * 9 + d[0] * 8, 2, side[1] * e * 9 + d[2] * 8] }); }
    for (const a of L.crowd.list) { if (a.dead || a.gone || a.hide || a.held || a.kid) continue; const big = a.type === 'b' ? SPECIES[a.spec].big : 1.7; if (Math.hypot(a.x - x, a.y + big * 0.4 - y, a.z - z) > r + 1.5 + big * 0.4 || a.swept === s.tag) continue; a.swept = s.tag; a.mine = true; if ((big < 4 || s.stage > 2) && L.remains.pop(a, [d[0] * v, Math.max(0, d[1] * v) + 4, d[2] * v], 0.9 + 0.9 * s.k, s.part)) continue; const m = v / Math.max(1, big * 0.35); L.crowd.toss(a, [d[0] * m, Math.max(0, d[1] * m) + 6 + 5 * s.k, d[2] * m]); }
    if (Math.abs(g.h - y) < r + 5) for (const q of T.treesNear(x, z, r + 1).slice(0, 6 + Math.round(r / 2))) { if (s.trees++ < 12) p._fell(q, [d[0] * v * 0.7 + (R() - 0.5) * 6, 6 + 6 * R(), d[2] * v * 0.7 + (R() - 0.5) * 6]); else { const t = T.propAt(q[0], q[1]); if (t) { L.woods.fell(t); fx.emit('leaf', t.x, t.y + 3, t.z, 12, { spread: 1.6, speed: 6, push: [d[0] * 12, 3, d[2] * 12] }); fx.emit('chip', t.x, t.y + 1, t.z, 6, { speed: 6, push: [d[0] * 12, 2, d[2] * 12] }); } } }
    if (s.houses < 14 + 50 * (s.stage > 2) + 60 * (s.stage > 3)) s.houses += p._wreck(x, g.h + 2, z, r * clamp(0.6 + 0.4 * s.k, 0, 1), y - g.h < r + 6 ? 1 : 0, d) || 0;
  }
}
