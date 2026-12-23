// The hand of the mind, closing. Whatever hangs in its grip is pressed for as long as one holds on: rock into a spike, a
// tree into a stake, a house into a block. Let go of the pressure and it keeps its new shape; hold on to the end and it
// bursts. With nothing in the grip and a world in view, the world is pressed (cosmos/clench.js).
import * as THREE from 'three';
import { SPECIES } from '../creatures/species.js';
import { Squeeze, pierceOf, HEIR } from './squeeze.js';
import { clamp } from '../core/noise.js';
const R = Math.random, FLESH = { rock: [120, 96, 78], tree: [206, 164, 104], house: [116, 84, 60] }, POWER = { rock: 1, tree: 0.6, house: 1.6, body: 0.45 };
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
  update(dt) {
    const p = this.p, g = p.grip; this.world = null; if (this.on && !g) { const d = p.target && p.target.dir, s = d && !p.r.mortal && this._sky(d); if (s) { const k = p.app.cosmos.clench.hold(s.id, dt); this.world = { id: s.id, k }; p.app.god.shake = Math.max(p.app.god.shake || 0, 0.05 + 0.12 * k); if (R() < dt * 20) p.fx.emit('note', p.h.x, p.h.y + 1.4, p.h.z, 1, { spread: 0.9, up: 0.7, scale: 0.6, col: [150, 220, 255] }); } return; }
    if (!g) { this.on = false; return; } if (g.thing && p.target) { /* the point leans in from the side, so that its whole length is seen */ const d = p.target.dir, c = Math.cos(p.r.yaw), s = Math.sin(p.r.yaw); g.thing.ahead = [d[0] * 0.72 - c * 0.62, d[1] * 0.72 + 0.26, d[2] * 0.72 + s * 0.62]; } const q = g.body || g.thing; if (!this.on) { if (g.body && g.sq && g.sq.k > 0) { g.sq.k = Math.max(0, g.sq.k - dt); q.pinch = 1 - 0.34 * g.sq.k; } return; }
    const kind = this.kind, sq = g.sq || (g.sq = new Squeeze(kind, p.r.mortal ? HEIR : 1)), done = sq.hold(dt), k = sq.k, mid = g.thing ? g.thing.low * g.thing.scale : (q.type === 'b' ? SPECIES[q.spec].big : 1.75) * 0.5; if (g.thing) { if (done || Math.abs(k - (g.thing.packed || 0)) > 0.018) p.loose.squeeze(g.thing, k); } else q.pinch = 1 - 0.34 * k; const s = 0.05 * k; q.x += (R() - 0.5) * s; q.y += (R() - 0.5) * s; q.z += (R() - 0.5) * s;
    if (R() < dt * (10 + 34 * k)) p.fx.emit(kind === 'body' ? 'note' : kind === 'tree' ? 'leaf' : kind === 'house' ? 'chip' : 'rock', q.x, q.y + mid, q.z, 1, { spread: g.r * 0.7, speed: 1 + 2 * k, up: 0.6, scale: 0.7, ...(kind === 'body' ? { col: [150, 220, 255] } : {}) }); if ((this.beat -= dt) < 0) { this.beat = 0.42 - 0.2 * k; p._sound(kind === 'body' ? 'thud' : k > 0.6 ? 'crash' : 'crack', q.x, q.z, 0.25 + 0.45 * k); } if (k > 0.45) p.app.god.shake = Math.max(p.app.god.shake || 0, 0.3 * (k - 0.4)); if (done) this.burst();
  }
  // Thrown. A point goes straight and through things; how far depends on how hard it was pressed.
  loosed(b, sq, hard) {
    if (!sq || !b.packed) return; b.r *= 1 - 0.3 * sq.k; b.dense = 1 + sq.k; if (!hard) return; const far = pierceOf(b.kind, sq.k); b.vx *= 1 + 0.5 * sq.k; b.vy *= 1 + 0.5 * sq.k; b.vz *= 1 + 0.5 * sq.k; if (!far) return; const L = this.p.loose; Object.assign(b, { spike: far, fall: 5, sx: 0, sz: 0, last: null, no: ++this.n }); this.last = null; L.pierce = (q, house) => this._pierce(q, house); L.pass = (q) => this._pass(q); L.flush = () => this._flush();
  }
  _pass(b) { const p = this.p, v = Math.hypot(b.vx, b.vy, b.vz); if (v < 18) return; const y = b.y + b.low * b.scale; p._crush(b.x, y, b.z, 0.9, 0.9, [b.vx * 0.14, 1, b.vz * 0.14]); const q = p.app.terrain.treesNear(b.x, b.z, 0.9)[0]; if (q) { const t = p.app.terrain.propAt(q[0], q[1]); if (t && y > t.y - 0.5 && y < t.y + 6) p._splinter(t, [b.vx * 0.12, 3, b.vz * 0.12]); } }
  _pierce(b, house) {
    const p = this.p, v = Math.hypot(b.vx, b.vy, b.vz) || 1, d = [b.vx / v, b.vy / v, b.vz / v]; if (house) { p._wreck(b.x, b.y, b.z, 0.6, 1, d); return; } const l = this.last, r = 1.35; if (l && l[4] === b.no && Math.hypot(l[0] - b.x, l[1] - b.y, l[2] - b.z) < r * 0.85) return; this.last = [b.x, b.y, b.z, r, b.no]; this.holes.push(this.last); if (!l || l[4] !== b.no) { p._sound('boom', b.x, b.z, 0.5); p.app.god.shake = Math.max(p.app.god.shake || 0, 0.3); } p.fx.emit('rock', b.x - d[0], b.y - d[1], b.z - d[2], 5, { spread: 0.8, speed: 9, up: 3, scale: 1.3, push: d.map((q) => -q * 7) }); p.fx.emit('dust', b.x - d[0], b.y - d[1], b.z - d[2], 2, { spread: 0.8, speed: 3, scale: 1.6 });
  }
  _flush() { if (!this.holes.length) return; const l = this.holes; this.holes = []; if (this.p.w.edits.ops.length < 6000) this.p._shape(`spike${l[0][4]}`, (s) => { for (const h of l) s.dig(h[0], h[1], h[2], h[3]); }); }
  // The end of the pressure.
  burst() {
    const p = this.p, g = p.grip, kind = this.kind, w = POWER[kind], q = g.body || g.thing; this.on = false; p.grip = null; p.act = { id: '', a: 0 }; p.charge = 0; p.tag = `burst${++this.n}`; let x = q.x, y = q.y, z = q.z;
    if (g.body) { y += 0.9; q.held = false; q.pinch = 1; p.L.remains.pop(q, [0, 5, 0], 1.6); } else { y += q.low * q.scale; const at = new THREE.Vector3(), t = new THREE.Quaternion(), s = new THREE.Vector3(), u = q.mesh.material.uniforms; q.mesh.matrix.decompose(at, t, s); p._shatter(q.mesh.geometry, { x: at.x, y: at.y, z: at.z, q: [t.x, t.y, t.z, t.w], scale: q.scale, kind: kind === 'house' ? 1 : 0, tint: u.uTint.value.toArray(), flag: u.uFlag.value.toArray(), flesh: FLESH[kind], heart: [x, y, z] }, [0, 5, 0], kind === 'house' ? 8 : 5); p.loose._drop(q); p.fx.emit(kind === 'tree' ? 'chip' : 'rock', x, y, z, 34, { spread: 0.5, speed: 15 + 5 * w, up: 5, scale: 1.4 }); }
    p.fx.emit('light', x, y, z, 26, { spread: 0.4, speed: 9, scale: 1.2 }); p.fx.emit('dust', x, y, z, 26, { ring: 1, speed: 9 + 5 * w, scale: 1.5 + w * 0.5 }); p._sound('boom', x, z, 0.5 + 0.4 * w); if (kind === 'house') p._sound('crash', x, z, 1); p.app.god.shake = Math.max(p.app.god.shake || 0, 0.35 + 0.3 * w); p._crush(x, y, z, 1 + 2.2 * w, 1); p._hurl(x, z, 5 + 6 * w, 12 + 8 * w); if (kind !== 'body') { p._wreck(x, y, z, 1 + 2 * w, clamp(w, 0.5, 1), null); const h = p.w.sample(x, z, 1).h; if (y - h < 3.4 * w) p._shape(p.tag, (s) => { s.dig(x, h + 0.6, z, 1.2 + 1.6 * w); }); }
    p.L.crowd.stagger(x, z, 10 + 12 * w, 3, 3); p.L.crowd.stir(x, z, 30 + 25 * w, 'fear', 6); p.app.ui.hud.sync();
  }
}
