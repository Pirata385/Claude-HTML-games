// A mortal of the Archaen: wings without feathers, arms that lift a trunk, and the lungs that pay for it. Works for the
// hands (hands.js), which ask it what the body may do and what lies within its strength.
import { raceOf } from '../life/races.js';
import { airOf } from '../hero/air.js';
import { clamp } from '../core/noise.js';
import { Quaternion, Vector3 } from 'three';
import { logsOf, scatter } from './drops.js';
import { bodyOf } from './kin.js';
import { ITEMS } from './items.js';
import { formOf } from './form.js';
import { P } from '../plants/types.js';
import { SPECIES } from '../creatures/species.js';
import { eyes } from './gaze.js';
const R = Math.random;
export const WAKE = 14, GALLOP = 140 / 3.6; // breath it takes to rise again, and how fast a thoroughbred is for a few seconds
// How fast somebody of race R with this much training gets, metres a second: every level is worth the same step.
export const topsOf = (level, R) => { const k = clamp(level / 50, 0, 1); return { fly: R.fly ? R.fly * Math.pow((R.flyMost || R.fly) / R.fly, k) : 0, run: R.run * Math.pow((R.runMost || R.run) / R.run, k) }; };
// Breath a second. e.fly: 1 hanging in the air, 2 cruising, 3 at full speed, 4 on wings that are only held out; e.v: how fast; e.load: something heavy overhead
export const tireOf = (e) => [0, 0.45, 1.05, 3 * Math.pow(Math.max(1, (e.v || 0) / 58), 0.7), 0.1][e.fly || 0] + (e.load ? 2 : 0);
export const hungerOf = (e) => [0, 0.075, 0.1, 0.17, 0.06][e.fly || 0] + (e.load ? 0.05 : 0);
// What is left of the wish to fly: { fall, jump, run }
export function breathe(m, h, i) { const air = h.mode === 'fly'; return { fall: air && m.breath <= 0, jump: !!i.jump && (air || h.ground || m.breath >= WAKE), run: !!i.run && (!air || m.breath > 4) }; }
const EASY = 16, STROLL = 6; // the least the regulator lets through, in the air and on foot
// What a mortal's body can do beyond a human's: that of its race, or what an heir of the avatar has. Null for the rest.
// An Azhuran in the human form: strong and quick, and in the air only with wings of its own.
const HORNED = { heir: true, soar: 0, hp: 2.2, dmg: 1.8, fly: 0, flyMost: 0, run: 8, runMost: 15, fall: 17, lift: false }, WINGS = { ...HORNED, fly: 26, flyMost: 96, fall: 30 };
// Quick legs, and what a child of the avatar has besides.
const legs = (R, G) => (G ? { ...G, kicks: true, run: Math.max(G.run, R.run), runMost: Math.max(G.runMost, R.runMost), fall: Math.max(G.fall, R.fall) } : R);
export const specOf = (m) => (!m || m.divine ? null : m.formed ? formOf(m.blood) : m.blood ? (m.blood.wings ? WINGS : HORNED) : raceOf(m.cul).fly ? raceOf(m.cul) : raceOf(m.cul).runMost ? legs(raceOf(m.cul), bodyOf(m.gifts)) : bodyOf(m.gifts));
// Has it speeds that need a regulator?
export const swiftOf = (m) => { const R = specOf(m); return !!R && (R.fly > 0 || R.runMost > 20 || !!m.blood /* the dragon in them */); };
// What a dive does to whoever is below, by its speed: a scratch at first, and at the end of a long one hardly anything stands it.
export const stoopOf = (v) => 0.0165 * v * v;
// How high the feet have to be to hit it in the middle, but never so low that they hit the grass first.
export const heartOf = (a) => Math.max(0.55, (a.type === 'b' ? SPECIES[a.spec].big : 1.75) * 0.45 - 0.9);
// How near a point comes to the way from a to b.
export const nearestOn = (a, b, p) => { const d = b.map((v, i) => v - a[i]), q = p.map((v, i) => v - a[i]), dd = d.reduce((s, v) => s + v * v, 0), t = dd > 1e-6 ? clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / dd, 0, 1) : 0; return Math.hypot(...q.map((v, i) => v - d[i] * t)); };
// Whoever a dive is meant for: the nearest that lies on the way down. Those who mean no harm only if they are looked at (body).
export function preyOf(list, h, body = null) {
  const v = Math.hypot(h.vx, h.vy, h.vz) || 1, d = [h.vx / v, h.vy / v, h.vz / v]; let best = null, m = 160; for (const a of list) { if (a.hide || a.gone || a.dead || a.held || a.v || a.pet || a.kid || a.role === 'friend' || a.role === 'home') continue; if (a !== body && a.type === 'p' && !(a.hate > 0) && a.role !== 'foe') continue; const big = a.type === 'b' ? SPECIES[a.spec].big : 1.75, q = [a.x - h.x, a.y + heartOf(a) - h.y, a.z - h.z], l = Math.hypot(...q), k = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (k > 0 && l < m && Math.sqrt(Math.max(0, l * l - k * k)) < 1.5 + big * 0.5 + l * 0.05) { m = l; best = a; } } return best;
}
export class Star {
  constructor(H) { this.H = H; this.load = null; this.told = false; this.k = 0; }
  get spec() { return specOf(this.H.m); } get on() { return !!this.spec; } get lifts() { const R = this.spec; return !!R && (!R.heir || R.lift); } get L() { return this.H.L; } get h() { return this.H.h; }
  begin() { this.was = null; this.sore = 0; this.load = null; this.warned = 0; this.told = false; this.h.laden = 1; this.hint = this.on && (!this.spec.heir || this.spec.glides) ? 2.5 : 0; }
  stop() { this.quarry = null; if (this.load) this.put([0, 0, 0]); if (this.h) this.h.laden = 1; }
  // Before the body moves.
  steer(i) {
    if (!this.on || this.h.boat || this.h.mount) return; const m = this.H.m, h = this.h, q = breathe(m, h, i), held = !!this.spec.glides && h.mode === 'fly'; h.spent = held && (m.breath <= 0 || (h.spent && m.breath < 5)); if (held && m.breath <= 0) { q.fall = false; if (!(this.warned > h.t)) { this.warned = h.t + 12; this.H.say('Your wings will not beat any more. They still carry you down.', true); } } if (q.fall) { h.fly(false); this.H.r.pad.boost = false; this.H.hud.puff(); this.H.say('You are out of breath, and the air lets go of you.', true); } if (i.jump && !q.jump) { i.jump = false; this.H.hud.puff(); } i.run = q.run;
    this.tops(); if (!held && h.mode === 'fly' && m.breath < m.maxBreath * 0.18 && !(this.warned > h.t)) { this.warned = h.t + 12; this.H.say('Your breath runs short. Come down.', true); } this.up = h.mode === 'fly' ? (i.run && (i.mx || i.mz || i.up) ? 3 : i.mx || i.mz || i.up ? 2 : 1) : 0; if (held && this.up) this.up = h.how === 'glide' || h.how === 'dive' ? 4 : this.up; this.quarry = this.H.skills.sky ? null : held && h.how === 'dive' && h.vy < -5 && h.speed > 16 ? preyOf(this.L.crowd.list, h, (this.H.target || {}).body) : h.t - (h.opened || -9) < 0.5 || h.how === 'dive' ? this.quarry : null; const Q = this.quarry; h.prey = Q && !Q.dead && !Q.gone && h.how === 'dive' ? [Q.x, Q.y + heartOf(Q), Q.z] : null;
  }
  // What the training allows and the regulator lets through. most: what the training alone allows. Nothing one wears or learns takes any of it away.
  get most() { return topsOf(this.H.m.skill('breath'), this.spec); }
  tops() { const S = this.H.app.settings, T = this.most; this.h.tops = { fly: T.fly ? EASY * Math.pow(T.fly / EASY, S.wings) * (1 + (this.H.m.perks.soar || 0)) : 0, run: swiftOf(this.H.m) && !this.spec.glides ? STROLL * Math.pow(T.run / STROLL, S.feet) : this.spec.kicks ? this.legs(T.run) : T.run }; return this.h.tops; }
  // Those who live on their legs: what they have learnt and what is on their feet counts here, and a full gallop most of all.
  legs(v) { const m = this.H.m; return m.gallop > 0 ? GALLOP : v * (1 + (m.perks.fast || 0)); }
  feel() { return this.on ? { v: this.h.speed, fly: this.h.mode === 'fly' ? this.up || 1 : 0, load: !!this.load } : null; }
  // Into a wall, or out of the sky.
  felt(e) { if (e.k !== 'bump' && e.k !== 'wall') return; const glide = !!(this.on && this.spec.glides), v = e.v - (glide ? 34 : 22); this.H.app.sound.play('thud', clamp(e.v / 40, 0.2, 1)); this.H.app.god.shake = Math.max(this.H.app.god.shake || 0, clamp(e.v / 90, 0.05, 0.6)); this.H.fx.emit('dust', this.h.x, this.h.y + 1, this.h.z, 8, { spread: 0.5, speed: 3 }); if (v > 0 && !(this.H.m.gallop > 0) && !(this.sore > this.h.t)) { this.sore = this.h.t + 1.5; /* one blow, not one for every frame */ const d = Math.min(glide ? 34 : e.k === 'wall' ? 80 : 210 /* cardboard gives way a little, rock does not */, Math.pow(v, 1.1) * (glide ? 1.4 /* they fold up and tumble */ : 4)); this.H._pain(this.H.m.hurt(d, 'a fall', { raw: true }), d); } }
  // What the act button would do for the strong. t: what is in front
  offer(t) {
    if (!this.on || this.h.boat || this.h.mount || this.H.r.visit.on) return null; const h = this.h, w = this.H.w; if (this.load) return { t: 'Put it down', go: () => this.put([0, 0, 0]) }; if (h.mode === 'fly' && this.spec.fly && w.wrap && h.y > airOf(w.m.side) * 0.5) return { t: 'Leave this world', go: () => this.H.app.ui.mortal.ways(null) };
    if (!this.lifts) return null; const own = this.L.loose.list.find((b) => !b.gone && !b.held && b.rest > 0 && b.kind !== 'house' && b.topple === undefined && Math.hypot(b.x - h.x, b.y + b.low * b.scale - h.y, b.z - h.z) < 3 + b.r * 0.5 && eyes(this.H, b.x, b.y - b.r, b.z, Math.max(0.5, b.r), b.r * 2 + 0.6)); if (own) return { t: own.kind === 'tree' ? 'Lift the trunk' : 'Lift the rock', go: () => this.lift(own) }; if (!t || !t.near || t.body || !this.empty) return null; if (t.tree) return { t: 'Pull out the tree', go: () => this.pull(t.tree) }; if (t.rock && t.rock.type === P.ROCK) return { t: 'Lift the rock', go: () => this.dig(t.rock) }; return null;
  }
  get empty() { const g = this.H.m.gear.hand; return !g || !!ITEMS[g].glove; } // tools are for those who work; empty hands lift, gloved or not
  _pay(n) { if (this.H.m.tired(n)) return true; this.H.hud.puff(); return false; }
  pull(q) { if (!this._pay(14)) return; const p = this.H.app.terrain.propAt(q[0], q[1]), F = p && this.L.woods.flora[p.type], b = this.H._uproot(q); if (!b) return; if (F) b.logs = logsOf(F.tall * p.scale, p.type === P.DEAD || p.type === P.CACTUS, this.H.m.skill('wood')); this.lift(b, true); }
  dig(q) { if (!this._pay(12)) return; const H = this.H, x = q.x, z = q.z, y = this.H.w.sample(x, z, 1).h, s = clamp(q.scale * 1.1, 0.75, 1.25); H.tag = `star${++H.n}`; H._shape(H.tag, (o) => { o.dig(x, y - 0.1, z, 1.3); }); H.fx.emit('dust', x, y + 0.2, z, 10, { ring: 1.2, speed: 3 }); H.fx.emit('rock', x, y + 0.2, z, 8, { spread: 0.8, speed: 3, up: 2 }); this.lift(this.L.loose.add('rock', 0, x, y, z, { tint: H._turf(x, z), r: s, scale: s, low: 0 }), true); }
  lift(b, paid) { if (!paid && !this._pay(10)) return; b.held = true; b.rest = 0; b.vx = b.vy = b.vz = b.sx = b.sz = 0; this.load = b; this.k = 0; this.h.laden = 0.5; this.H.app.sound.play('lift', 0.8); this.H.act = { id: 'bear', a: 0 }; if (!this.told) { this.told = true; this.H.say(this.H.r.pad.touch ? 'Hold the fist and let go to throw it.' : 'Hold the left button and let go to throw it.', true); } this.H.hud.sync(); }
  put(v) { const b = this.load; this.load = null; if (this.h) this.h.laden = 1; if (!b) return; const hard = Math.hypot(...v) > 6; b.held = false; b.vx = v[0]; b.vy = v[1]; b.vz = v[2]; b.rest = 0; const tree = b.kind === 'tree', spin = tree ? 0.5 : 4; /* a trunk lies on its side: its foot, by which it is known, may be below the ground */ b.sag = tree ? Math.max(0, b.low * b.scale - 0.45) : 0; b.starry = tree; if (hard) { b.thrown = true; b.sx = (R() - 0.5) * spin; b.sz = (R() - 0.5) * spin; } else if (this.h) { const f = this.H.r.yaw; b.x = this.h.x - Math.sin(f) * (1 + b.r); b.z = this.h.z - Math.cos(f) * (1 + b.r); } if (this.H.act.id === 'bear') this.H.act = { id: '', a: 0 }; this.H.hud.sync(); }
  // A trunk that was overhead comes down, thrown or let go: it breaks, and wood and sticks lie about.
  split(b, v, wet) {
    const H = this.H, M = b.mesh.matrix, at = new Vector3(), q = new Quaternion(), s = new Vector3(); M.decompose(at, q, s); const long = b.low * b.scale * 2, heart = [b.x, b.y + b.low * b.scale, b.z], hard = clamp(v / 24, 0.35, 1.3), f = [b.vx || 0, 0, b.vz || 0]; if (!b.make || !H._shatter(b.make(), { x: at.x, y: at.y, z: at.z, q: [q.x, q.y, q.z, q.w], scale: b.scale, tint: H.tone(b.tint || 0xffffff), flesh: [196, 152, 100], heart }, [f[0] * 0.3, 2.5 * hard, f[2] * 0.3], 5)) H.fx.emit('chip', heart[0], heart[1], heart[2], 10, { spread: 1, speed: 4, up: 2 });
    H.fx.emit('leaf', heart[0], heart[1] + 0.6, heart[2], 14, { spread: long * 0.3, speed: 3 + 3 * hard, up: 2 }); H.fx.emit('chip', heart[0], heart[1], heart[2], Math.round(14 * hard), { spread: long * 0.2, speed: 6 * hard, up: 3, scale: 1.6 }); H._sound(wet ? 'water' : 'crack', b.x, b.z, 0.9); H.S.drop(scatter(b.x, b.z, b.yaw, long, b.logs || logsOf(5, false))); this.L.loose._drop(b); H.learn('wood', 3); H.app.changed();
  }
  // charge 0..1
  hurl(charge) { if (!this.load || !this._pay(8 + 8 * charge)) return; const d = this.H.aim().dir || this.H.r.dir, v = 15 + 24 * charge; this.H.tag = `star${++this.H.n}`; this.put([d[0] * v, d[1] * v + 3.5, d[2] * v]); this.H.act = { id: 'throw', a: 0 }; this.H.app.sound.play('throw', 0.5 + charge * 0.4); }
  // Whoever is in the way of somebody this fast is thrown aside; children are only pushed.
  _sweep() {
    const h = this.h, was = this.was || [h.x, h.y, h.z]; this.was = [h.x, h.y, h.z]; if (!(Math.max(h.speed, this.fell || 0) >= 24) || h.boat || h.mount || this.spec.kicks /* the class sees to that itself (skills.js) */) return; if (this.spec.glides) { this._stoop(was); return; } const d = [h.x - was[0], h.y - was[1], h.z - was[2]], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; if (dd > 1e4) return; for (const a of this.L.crowd.list) { if (a.hide || a.gone || a.dead || a.held || a.v || a.pet || a.role === 'friend') continue; const big = a.type === 'b' ? SPECIES[a.spec].big : 1.75, x = a.x - was[0], y = a.y + big * 0.45 - was[1] - 0.9, z = a.z - was[2], t = dd > 1e-6 ? clamp((x * d[0] + y * d[1] + z * d[2]) / dd, 0, 1) : 0; if (Math.hypot(x - d[0] * t, Math.max(0, Math.abs(y - d[1] * t) - big * 0.45), z - d[2] * t) > 0.6 + big * 0.28) continue; const l = Math.hypot(h.vx, h.vz) || 1; if (a.kid) { const s = R() < 0.5 ? 1 : -1; a.x += h.vz / l * 1.8 * s; a.z -= h.vx / l * 1.8 * s; a.fear = 6; a.fx = h.x; a.fz = h.z; continue; } if (big > 3.2) { const v = h.speed; h.vx *= 0.15; h.vy *= 0.15; h.vz *= 0.15; this.felt({ k: 'bump', v }); continue; } const v = Math.min(h.speed, 60); this.H._hit(a, v * 0.55, { push: 3, stun: 1.6, w: null }); if (!a.dead) this.L.crowd.toss(a, [h.vx / l * v * 0.4, 4 + v * 0.08, h.vz / l * v * 0.4]); }
  }
  // A Harpin comes down on what it has looked out for, and only on that. The blow grows with the square of the speed, and what is in
  // the hand adds to it; then the wings open, and it is up and away.
  _stoop(was) {
    const h = this.h, a = this.quarry; if (!a || a.dead || a.gone || a.hide) return; const big = a.type === 'b' ? SPECIES[a.spec].big : 1.75, p = nearestOn(was, [h.x, h.y, h.z], [a.x, a.y + heartOf(a), a.z]); if (p > 1.1 + big * 0.42) return; const H = this.H, v = Math.max(h.speed, this.fell || 0), w = H.m.weapon(), l = Math.hypot(h.vx, h.vz) || 1, heavy = big > 3.2; this.quarry = null; H._hit(a, (stoopOf(v) + (w.dmg || 0) * (H.m.cls && H.m.cls.id === 'reaver' && w.hold === 'SPEAR' ? 1 : 0.5)) * (1 + (H.m.perks.dive || 0)), { push: 3, stun: 1.6, w: null, dive: 1 });
    if (!a.dead && !heavy && !a.kid) this.L.crowd.toss(a, [h.vx / l * Math.min(v, 60) * 0.3, 3 + Math.min(v, 60) * 0.05, h.vz / l * Math.min(v, 60) * 0.3]); H.fx.emit('leaf', h.x, h.y + 0.8, h.z, 8, { spread: 0.7, speed: 3, up: 2, col: [226, 218, 202] }); H.fx.emit('dust', a.x, a.y + 0.4, a.z, 10, { spread: 0.6, speed: 5 }); this.H.app.sound.play('thud', clamp(v / 60, 0.4, 1)); this.H.app.god.shake = Math.max(this.H.app.god.shake || 0, clamp(v / 200, 0.1, 0.45)); H.m.breath = Math.max(0, H.m.breath - 5); H.m.rest = 0; H.learn('breath', 1);
    const on = Math.min(v * (heavy ? 0.2 : 0.45), 34); h.vx = h.vx / l * on; h.vz = h.vz / l * on; h.vy = Math.min(14, 5 + v * 0.1); h.opened = h.t; this.H.r.pad.calm(); /* it has hit: from here on one glides */
  }
  update(dt) {
    if (this.on) this._sweep();
    if (this.hint > 0 && (this.hint -= dt) <= 0) this.H.say(this.spec && this.spec.glides ? (this.H.r.pad.touch ? 'Jump, and jump again in the air to fly. Ahead you glide, and that costs next to nothing. The double arrow beats your wings. Look down and go: that is a dive.' : 'Space twice to fly. Ahead you glide, and that costs next to nothing. Shift beats your wings, Space takes you up. Look down and go: that is a dive.') : this.H.r.pad.touch ? 'Jump, and jump again in the air to fly. With empty hands you lift trees and rocks. Both cost breath.' : 'Space twice to fly, C to go down, Shift to hurry. With empty hands you lift trees and rocks. Both cost breath.', true); const b = this.load; if (!b) return; const h = this.h; if (b.gone || h.mode === 'swim' || h.boat || this.H.r.visit.on) { this.put([0, 0, 0]); return; } if (this.H.m.breath <= 0) { this.H.say('Your arms give way.', true); this.put([0, 0, 0]); return; }
    this.k = Math.min(1, this.k + dt * 3); const k = 1 - Math.exp(-dt * (8 + 30 * this.k)), tree = b.kind === 'tree', top = h.y + 2.12 + (tree ? 0.25 : b.scale * 0.72) - (tree ? b.low * b.scale : 0), yaw = this.H.r.body.yaw + (tree ? Math.PI / 2 : 0); b.x += (h.x - b.x) * k; b.z += (h.z - b.z) * k; b.y += (top - b.y) * k; b.yaw += Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * k; b.rx += ((tree ? 1.52 : 0) - b.rx) * k; b.rz += (0 - b.rz) * k; if (!this.H.act.id) this.H.act = { id: 'bear', a: 0 };
  }
}
