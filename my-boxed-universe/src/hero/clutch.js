// The hand of the mind, closing. Whatever hangs in its grip is pressed for as long as one holds on: rock into a spike, a
// tree into a stake, a house into a block. Let go of the pressure and it keeps its new shape; hold on to the end and it
// bursts. With nothing in the grip and a world in view, the world is pressed (cosmos/clench.js).
import * as THREE from 'three';
import { SPECIES } from '../creatures/species.js';
import { beads } from '../life/beads.js';
import { Squeeze, pierceOf, HEIR } from './squeeze.js';
import { lead, Spears } from './spear.js';
import { bloodOf } from '../life/remains.js';
import { clamp, smooth } from '../core/noise.js';
import { U } from '../render/shaders.js';
const FALLS = 5, R = Math.random, FLESH = { rock: [120, 96, 78], tree: [206, 164, 104], house: [116, 84, 60] }, POWER = { rock: 1, tree: 0.6, house: 1.6, body: 0.45 };
export class Clutch {
  constructor(powers) { this.p = powers; this.on = false; this.n = 0; this.beat = 0; this.holes = []; this.last = null; this.world = null; }
  // How far the ring around the sight is filled: 0..1, for a world up to 2.
  get meter() { const g = this.p.grip; return g && g.sq ? g.sq.k : this.world ? this.world.k : 0; }
  get kind() { const g = this.p.grip; return !g ? null : g.body ? 'body' : g.thing.kind === 'branch' ? 'tree' : g.thing.kind; }
  // Is there anything to press? For the button on the glass.
  get able() { return this.p.id === 'mind' && (!!this.p.grip || (!this.p.r.mortal && !!this.p.app.planet)); }
  _tell(key, text) { const p = this.p; if (p.told.has(key)) return; p.told.add(key); p.app.ui.toast(text, 4500); }
  press(on) {
    const p = this.p; if (on === this.on) return; this.on = false; if (!on || p.id !== 'mind') return; p.app.sound.start(); if (!p.grip) { if (!p.r.mortal && this._sky(p.aim().dir)) { this.on = true; p.act = { id: 'mind', a: 0 }; this._tell('clench', 'A world only breaks at full power. Keep holding until both rings are full.'); return; } if (p.r.mortal) return; p._grab(); if (!p.grip) return; p.fresh = false; }
    if (p.grip.body && p.grip.body.kid) { p.app.sound.play('undo', 0.4); p.app.ui.toast('Your hand will not close on a child.', 2600); return; } this.on = true; this.beat = 0;
  }
  // The world along a look, if this box has worlds.
  _sky(d) { const a = this.p.app; return a.planet && a.cosmos.on ? a.heavens.pick(d) : null; }
  // Space bends around whatever the mind holds, a little for carrying it, and like around a black hole when it is pressed.
  well() {
    const p = this.p, g = p.grip; if (!g) return; const q = g.body || g.thing, k = g.sq ? g.sq.k : 0, on = this.on ? 1 : 0.15, mid = g.thing ? g.thing.low * g.thing.scale : (q.type === 'b' ? SPECIES[q.spec].big : 1.75) * 0.5 * (q.pinch || 1), long = g.thing && g.thing.point ? 1 + 0.35 * g.thing.point : 1;
    p.app.gfx.wells.hold('mind', { x: q.x, y: (q.y + mid) * U.uVex.value, z: q.z, r: (g.r * 1.5 + 0.6) * long * (1 + 0.35 * smooth(0, 0.5, k)), k: Math.min(1, 0.13 + (k > 0 ? 0.25 + 0.6 * k : 0) * on), hole: k > 0.2 ? (0.04 + 0.26 * smooth(0.3, 1, k)) * on : 0, swirl: k > 0 ? (0.4 + 1.6 * k) * on : 0 });
  }
  update(dt) {
    const p = this.p, g = p.grip; this.world = null; if (this.on && !g) { const d = p.target && p.target.dir, s = d && !p.r.mortal && this._sky(d); if (s) { const k = p.app.cosmos.clench.hold(s.id, dt); this.world = { id: s.id, k }; p.app.god.shake = Math.max(p.app.god.shake || 0, 0.05 + 0.12 * k); } return; }
    if (!g) { this.on = false; return; } if (g.thing && p.target) { /* its point looks where it will go */ const t = this._mark(), b = g.thing, y = b.y + b.low * b.scale, v = [t[0] - b.x, t[1] - y, t[2] - b.z], l = Math.hypot(...v) || 1, k = 1 - Math.exp(-dt * 12), o = b.ahead || p.target.dir; b.ahead = o.map((q, i) => q + (v[i] / l - q) * k); } const q = g.body || g.thing; if (!this.on) { if (g.body && g.sq && g.sq.k > 0) { g.sq.k = Math.max(0, g.sq.k - dt); q.pinch = 1 - 0.34 * g.sq.k; } return; }
    const kind = this.kind, sq = g.sq || (g.sq = new Squeeze(kind, p.r.mortal ? HEIR : 1)), done = sq.hold(dt), k = sq.k, mid = g.thing ? g.thing.low * g.thing.scale : (q.type === 'b' ? SPECIES[q.spec].big : 1.75) * 0.5; if (g.thing) { if (done || Math.abs(k - (g.thing.packed || 0)) > 0.018) p.loose.squeeze(g.thing, k); } else q.pinch = 1 - 0.34 * k; const s = 0.05 * k; q.x += (R() - 0.5) * s; q.y += (R() - 0.5) * s; q.z += (R() - 0.5) * s;
    if (R() < dt * (12 + 40 * k)) { /* crumbs and dust fall into it from all around */ const a = R() * 6.283, e = R() * 2 - 1, c = Math.sqrt(1 - e * e), far = g.r * 1.6 + 1, d = [Math.cos(a) * c, e, Math.sin(a) * c], v = 3 + 7 * k; p.fx.emit(kind === 'tree' ? 'leaf' : kind === 'house' ? 'chip' : kind === 'rock' && R() < 0.5 ? 'rock' : 'dust', q.x + d[0] * far, q.y + mid + d[1] * far, q.z + d[2] * far, 1, { push: [-d[0] * v - d[2] * v * 0.6, -d[1] * v, -d[2] * v + d[0] * v * 0.6], scale: 0.5, life: Math.min(1, far / v / 1.1) }); } if ((this.beat -= dt) < 0) { this.beat = 0.42 - 0.2 * k; p._sound(kind === 'body' ? 'thud' : k > 0.6 ? 'crash' : 'crack', q.x, q.z, 0.25 + 0.45 * k); } if (k > 0.45) p.app.god.shake = Math.max(p.app.god.shake || 0, 0.3 * (k - 0.4)); if (done) this.burst();
  }
  // The place the eyes rest on, for somebody's body its middle; into the empty sky just far away.
  _mark() { const o = this.p.target, c = this.p.r.head; if (o.body && !o.body.dead) { const a = o.body, B = beads(a), m = B[B.length >> 1]; return [m.x, (m.y0 + m.y1) / 2, m.z]; } if (!o.sky && o.t > 3) return [o.x, o.y, o.z]; return [c[0] + o.dir[0] * 300, c[1] + o.dir[1] * 300, c[2] + o.dir[2] * 300]; }
  // The speed with which a spike comes down exactly there, or null for things without a point.
  course(v) { const p = this.p, g = p.grip, b = g && g.thing; if (!b || !(b.point > 0.6)) return null; p.target = p.aim(); g.mark = p.target.body && !p.target.body.kid ? p.target.body : null; const t = g.to = this._mark(), y = b.y + b.low * b.scale; return lead([b.x, y, b.z], t, v * (1.1 + 0.5 * (g.sq ? g.sq.k : 0)), FALLS); }
  // The mind goes along for a while: whoever was looked at does not get out of the way by walking on.
  _guide(b) { const a = b.mark; if (!a) return; if (a.dead || a.gone || a.hide || (b.spare && b.spare.has(a)) || b.t > 4) { b.mark = null; return; } const B = beads(a), m = B[B.length >> 1], T = [m.x, (m.y0 + m.y1) / 2, m.z], y = b.y + b.low * b.scale, d = [T[0] - b.x, T[1] - y, T[2] - b.z], v = Math.hypot(b.vx, b.vy, b.vz); if (d[0] * b.vx + d[1] * b.vy + d[2] * b.vz < 0) { b.mark = null; return; } [b.vx, b.vy, b.vz] = lead([b.x, y, b.z], T, v, b.fall); }
  _spears() { const p = this.p, vex = () => U.uVex.value; if (this.spears && this.spears.o.crowd === p.L.crowd) return this.spears; return (this.spears = new Spears({ crowd: p.L.crowd, sound: (x, z) => { p._sound('slice', x, z, 0.7); }, blood: (at, a, much) => { const R0 = p.L.remains, s = a.type === 'b' ? SPECIES[a.spec] : null, col = bloodOf(s); if (much) { p.app.god.shake = Math.max(p.app.god.shake || 0, 0.12); if (a.town || a.unit) p.slew(a); } if (!R0.gory) { if (much) p.fx.emit('dust', at[0], at[1] * vex(), at[2], 6, { spread: 0.3, speed: 2, scale: 0.6 }); return; } p.fx.emit('blood', at[0], at[1] * vex(), at[2], much ? 26 : 1, { spread: 0.12, speed: much ? 5 : 0.6, up: much ? 1.5 : 0, col }); if (much) R0.stain(at[0], at[2], 0.7, col, at[1]); } })); }
  // Thrown. A point goes through what has another side; how much of it depends on how hard it was pressed.
  loosed(b, sq, hard, mark, to) {
    if (!sq || !b.packed) return; b.r *= 1 - 0.3 * sq.k; b.dense = 1 + sq.k; if (!hard) return; const far = pierceOf(b.kind, sq.k); if (!far) { b.vx *= 1 + 0.5 * sq.k; b.vy *= 1 + 0.5 * sq.k; b.vz *= 1 + 0.5 * sq.k; return; } const L = this.p.loose; const S = this._spears(); Object.assign(b, { spike: far, fall: FALLS, sx: 0, sz: 0, last: null, tip0: null, bore: 0, wet: false, mark: mark || null, to: to || null, might: this.p.r.mortal ? 0.6 : 1, no: ++this.n }); this.last = null; L.pierce = (q, house, at) => this._pierce(q, house, at); L.pass = (q) => { this._pass(q); S.pass(q); }; L.after = (dt) => S.update(dt); L.guide = (q) => this._guide(q); L.graze = (at) => { if (R() < 0.4) this.p.fx.emit('dust', at[0], at[1] + 0.8, at[2], 1, { spread: 0.4, speed: 3, scale: 1 }); }; L.dive = (at) => { this.p.fx.emit('splash', at[0], at[1] * U.uVex.value + 0.3, at[2], 24, { spread: 0.8, speed: 5, up: 7, scale: 2 }); this.p._sound('water', at[0], at[2], 0.6); }; L.flush = () => this._flush();
  }
  _pass(b) { const p = this.p, v = Math.hypot(b.vx, b.vy, b.vz); if (v < 18) return; const y = b.y + b.low * b.scale; const q = p.app.terrain.treesNear(b.x, b.z, 0.9)[0]; if (q) { const t = p.app.terrain.propAt(q[0], q[1]); if (t && y > t.y - 0.5 && y < t.y + 6) p._splinter(t, [b.vx * 0.12, 3, b.vz * 0.12]); } }
  _pierce(b, house, at) {
    const p = this.p, v = Math.hypot(b.vx, b.vy, b.vz) || 1, d = [b.vx / v, b.vy / v, b.vz / v]; const [X, Y, Z] = at; if (house) { p._wreck(X, Y, Z, 0.6, 1, d); return; } const l = this.last, r = 1.35; if (l && l[4] === b.no && Math.hypot(l[0] - X, l[1] - Y, l[2] - Z) < r * 0.85) return; this.last = [X, Y, Z, r, b.no]; this.holes.push(this.last); if (!l || l[4] !== b.no) { p._sound('boom', b.x, b.z, 0.5); p.app.god.shake = Math.max(p.app.god.shake || 0, 0.3); } p.fx.emit('rock', X - d[0], Y - d[1], Z - d[2], 5, { spread: 0.8, speed: 9, up: 3, scale: 1.3, push: d.map((q) => -q * 7) }); p.fx.emit('dust', X - d[0], Y - d[1], Z - d[2], 2, { spread: 0.8, speed: 3, scale: 1.6 });
  }
  _flush() { if (!this.holes.length) return; const l = this.holes; this.holes = []; if (this.p.w.edits.ops.length < 6000) this.p._shape(`spike${l[0][4]}`, (s) => { for (const h of l) s.dig(h[0], h[1], h[2], h[3]); }); }
  // The end of the pressure.
  burst() {
    const p = this.p, g = p.grip, kind = this.kind, w = POWER[kind], q = g.body || g.thing; this.on = false; p.grip = null; p.act = { id: '', a: 0 }; p.charge = 0; p.tag = `burst${++this.n}`; let x = q.x, y = q.y, z = q.z;
    if (g.body) { y += 0.9; q.held = false; q.pinch = 1; p.L.remains.pop(q, [0, 5, 0], 1.6); } else { y += q.low * q.scale; const at = new THREE.Vector3(), t = new THREE.Quaternion(), s = new THREE.Vector3(), u = q.mesh.material.uniforms; q.mesh.matrix.decompose(at, t, s); p._shatter(q.mesh.geometry, { x: at.x, y: at.y, z: at.z, q: [t.x, t.y, t.z, t.w], scale: q.scale, kind: kind === 'house' ? 1 : 0, tint: u.uTint.value.toArray(), flag: u.uFlag.value.toArray(), flesh: FLESH[kind], heart: [x, y, z] }, [0, 5, 0], kind === 'house' ? 8 : 5); p.loose._drop(q); p.fx.emit(kind === 'tree' ? 'chip' : 'rock', x, y, z, 34, { spread: 0.5, speed: 15 + 5 * w, up: 5, scale: 1.4 }); }
    p.app.gfx.wells.drop('mind'); p.app.gfx.wells.burst(x, y * U.uVex.value, z, 7 + 9 * w, 0.7 + 0.3 * w); p.fx.emit('dust', x, y, z, 26, { ring: 1, speed: 9 + 5 * w, scale: 1.5 + w * 0.5 }); p._sound('boom', x, z, 0.5 + 0.4 * w); if (kind === 'house') p._sound('crash', x, z, 1); p.app.god.shake = Math.max(p.app.god.shake || 0, 0.35 + 0.3 * w); p._crush(x, y, z, 1 + 2.2 * w, 1); p._hurl(x, z, 5 + 6 * w, 12 + 8 * w); if (kind !== 'body') { p._wreck(x, y, z, 1 + 2 * w, clamp(w, 0.5, 1), null); const h = p.w.sample(x, z, 1).h; if (y - h < 3.4 * w) p._shape(p.tag, (s) => { s.dig(x, h + 0.6, z, 1.2 + 1.6 * w); }); }
    p.L.crowd.stagger(x, z, 10 + 12 * w, 3, 3); p.L.crowd.stir(x, z, 30 + 25 * w, 'fear', 6); p.app.ui.hud.sync();
  }
}
