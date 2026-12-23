// A mortal of the Astranthropus: wings without feathers, arms that lift a trunk, and the lungs that pay for it. Works for the
// hands (hands.js), which ask it what the body may do and what lies within its strength.
import { raceOf } from '../life/races.js';
import { airOf } from '../hero/air.js';
import { clamp } from '../core/noise.js';
import { P } from '../plants/types.js';
const R = Math.random;
export const WAKE = 14; // breath it takes to rise again
// Breath a second. e.fly: 1 hanging in the air, 2 cruising, 3 at full speed; e.load: something heavy overhead
export const tireOf = (e) => [0, 0.45, 1.05, 3][e.fly || 0] + (e.load ? 2 : 0);
export const hungerOf = (e) => [0, 0.075, 0.1, 0.17][e.fly || 0] + (e.load ? 0.05 : 0);
// What is left of the wish to fly: { fall, jump, run }
export function breathe(m, h, i) { const air = h.mode === 'fly'; return { fall: air && m.breath <= 0, jump: !!i.jump && (air || h.ground || m.breath >= WAKE), run: !!i.run && (!air || m.breath > 4) }; }
export class Star {
  constructor(H) { this.H = H; this.load = null; this.told = false; this.k = 0; }
  get on() { const m = this.H.m; return !!(m && !m.divine && raceOf(m.cul).fly); } get L() { return this.H.L; } get h() { return this.H.h; }
  begin() { this.load = null; this.warned = 0; this.told = false; this.h.laden = 1; this.hint = this.on ? 2.5 : 0; }
  stop() { if (this.load) this.put([0, 0, 0]); if (this.h) this.h.laden = 1; }
  // Before the body moves.
  steer(i) {
    if (!this.on || this.h.boat || this.h.mount) return; const m = this.H.m, h = this.h, q = breathe(m, h, i); if (q.fall) { h.fly(false); this.H.r.pad.boost = false; this.H.hud.puff(); this.H.say('You are out of breath, and the air lets go of you.', true); } if (i.jump && !q.jump) { i.jump = false; this.H.hud.puff(); } i.run = q.run;
    if (h.mode === 'fly' && m.breath < 22 && !(this.warned > h.t)) { this.warned = h.t + 12; this.H.say('Your breath runs short. Come down.', true); } this.up = h.mode === 'fly' ? (i.run && (i.mx || i.mz || i.up) ? 3 : i.mx || i.mz || i.up ? 2 : 1) : 0;
  }
  feel() { return this.on ? { fly: this.h.mode === 'fly' ? this.up || 1 : 0, load: !!this.load } : null; }
  // Into a wall, or out of the sky.
  felt(e) { if (e.k !== 'bump' && e.k !== 'wall') return; const v = e.v - 22; this.H.app.sound.play('thud', clamp(e.v / 40, 0.2, 1)); this.H.app.god.shake = Math.max(this.H.app.god.shake || 0, clamp(e.v / 90, 0.05, 0.6)); this.H.fx.emit('dust', this.h.x, this.h.y + 1, this.h.z, 8, { spread: 0.5, speed: 3 }); if (v > 0) { const d = Math.pow(v, 1.1) * 4; this.H._pain(this.H.m.hurt(d, 'a fall', { raw: true }), d); } }
  // What the act button would do for the strong. t: what is in front
  offer(t) {
    if (!this.on || this.h.boat || this.h.mount || this.H.r.visit.on) return null; const h = this.h, w = this.H.w; if (this.load) return { t: 'Put it down', go: () => this.put([0, 0, 0]) }; if (h.mode === 'fly' && w.wrap && h.y > airOf(w.m.side) * 0.5) return { t: 'Leave this world', go: () => this.H.app.ui.mortal.ways(null) };
    const own = this.L.loose.list.find((b) => !b.gone && !b.held && b.rest > 0 && b.kind !== 'house' && b.topple === undefined && Math.hypot(b.x - h.x, b.y + b.low * b.scale - h.y, b.z - h.z) < 3 + b.r * 0.5); if (own) return { t: own.kind === 'tree' ? 'Lift the trunk' : 'Lift the rock', go: () => this.lift(own) }; if (!t || !t.near || t.body || !this.empty) return null; if (t.tree) return { t: 'Pull out the tree', go: () => this.pull(t.tree) }; if (t.rock && t.rock.type === P.ROCK) return { t: 'Lift the rock', go: () => this.dig(t.rock) }; return null;
  }
  get empty() { const g = this.H.m.gear.hand; return !g; } // tools are for those who work; empty hands lift
  _pay(n) { if (this.H.m.tired(n)) return true; this.H.hud.puff(); return false; }
  pull(q) { if (!this._pay(14)) return; const b = this.H._uproot(q); if (b) this.lift(b, true); }
  dig(q) { if (!this._pay(12)) return; const H = this.H, x = q.x, z = q.z, y = this.H.w.sample(x, z, 1).h, s = clamp(q.scale * 1.1, 0.75, 1.25); H.tag = `star${++H.n}`; H._shape(H.tag, (o) => { o.dig(x, y - 0.1, z, 1.3); }); H.fx.emit('dust', x, y + 0.2, z, 10, { ring: 1.2, speed: 3 }); H.fx.emit('rock', x, y + 0.2, z, 8, { spread: 0.8, speed: 3, up: 2 }); this.lift(this.L.loose.add('rock', 0, x, y, z, { tint: H._turf(x, z), r: s, scale: s, low: 0 }), true); }
  lift(b, paid) { if (!paid && !this._pay(10)) return; b.held = true; b.rest = 0; b.vx = b.vy = b.vz = b.sx = b.sz = 0; this.load = b; this.k = 0; this.h.laden = 0.5; this.H.app.sound.play('lift', 0.8); this.H.act = { id: 'bear', a: 0 }; if (!this.told) { this.told = true; this.H.say(this.H.r.pad.touch ? 'Hold the fist and let go to throw it.' : 'Hold the left button and let go to throw it.', true); } this.H.hud.sync(); }
  put(v) { const b = this.load; this.load = null; if (this.h) this.h.laden = 1; if (!b) return; const hard = Math.hypot(...v) > 6; b.held = false; b.vx = v[0]; b.vy = v[1]; b.vz = v[2]; b.rest = 0; const tree = b.kind === 'tree', spin = tree ? 0.5 : 4; /* a trunk lies on its side: its foot, by which it is known, may be below the ground */ b.sag = tree ? Math.max(0, b.low * b.scale - 0.45) : 0; if (hard) { b.thrown = true; b.sx = (R() - 0.5) * spin; b.sz = (R() - 0.5) * spin; } else if (this.h) { const f = this.H.r.yaw; b.x = this.h.x - Math.sin(f) * (1 + b.r); b.z = this.h.z - Math.cos(f) * (1 + b.r); } if (this.H.act.id === 'bear') this.H.act = { id: '', a: 0 }; this.H.hud.sync(); }
  // charge 0..1
  hurl(charge) { if (!this.load || !this._pay(8 + 8 * charge)) return; const d = this.H.aim().dir || this.H.r.dir, v = 15 + 24 * charge; this.H.tag = `star${++this.H.n}`; this.put([d[0] * v, d[1] * v + 3.5, d[2] * v]); this.H.act = { id: 'throw', a: 0 }; this.H.app.sound.play('throw', 0.5 + charge * 0.4); }
  update(dt) {
    if (this.hint > 0 && (this.hint -= dt) <= 0) this.H.say(this.H.r.pad.touch ? 'Jump, and jump again in the air to fly. With empty hands you lift trees and rocks. Both cost breath.' : 'Space twice to fly, C to go down, Shift to hurry. With empty hands you lift trees and rocks. Both cost breath.', true); const b = this.load; if (!b) return; const h = this.h; if (b.gone || h.mode === 'swim' || h.boat || this.H.r.visit.on) { this.put([0, 0, 0]); return; } if (this.H.m.breath <= 0) { this.H.say('Your arms give way.', true); this.put([0, 0, 0]); return; }
    this.k = Math.min(1, this.k + dt * 3); const k = 1 - Math.exp(-dt * (8 + 30 * this.k)), tree = b.kind === 'tree', top = h.y + 2.12 + (tree ? 0.25 : b.scale * 0.72) - (tree ? b.low * b.scale : 0), yaw = this.H.r.body.yaw + (tree ? Math.PI / 2 : 0); b.x += (h.x - b.x) * k; b.z += (h.z - b.z) * k; b.y += (top - b.y) * k; b.yaw += Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * k; b.rx += ((tree ? 1.52 : 0) - b.rx) * k; b.rz += (0 - b.rz) * k; if (!this.H.act.id) this.H.act = { id: 'bear', a: 0 };
  }
}
