// The wells that nobody dug are for humans. Whoever drinks from one without being human learns nothing and has to bear it:
// thunder goes through the bones, fire down the throat, frost and roots hold on, the stars turn. It hurts and never kills.
// The well of the tide is only water.
import { raceOf } from '../life/races.js';
import { U } from '../render/shaders.js';
import { clamp } from '../core/noise.js';
export const SHARE = 0.25, LEAST = 0.05, BLINK = 0.38; // share of all health it costs, what is always left, seconds from one blink of the bones to the next: never three a second
// T: how long it takes, feet, hands: what one cannot use, pose: what the body does, say: what one feels
export const KINDS = {
  storm: { T: 2.3, feet: 1, hands: 1, pose: 'shock', say: 'The thunder goes through every bone!' }, ember: { T: 2.8, pose: 'choke', hands: 1, say: 'It burns all the way down!' }, frost: { T: 2.7, feet: 1, hands: 1, pose: 'frozen', say: 'Your blood turns to ice!' }, root: { T: 3, feet: 1, pose: 'stuck', say: 'Something takes root in you!' }, star: { T: 5.5, say: 'The sky turns inside your head.' }, tide: null,
};
// Whom the wells teach. A god in a body may drink from anything.
export const welcome = (m) => !!m.divine || raceOf(m.cul).id === 'human';
// Do the bones show, t seconds after it began?
export const bonesAt = (t) => t < KINDS.storm.T && t % BLINK < BLINK * 0.55;
// How much it may still cost somebody.
export const toll = (hp, top) => Math.max(0, Math.min(top * SHARE, hp - top * LEAST));
const R = Math.random, ICY = [190, 232, 255];
export class Recoil {
  constructor(H) { this.H = H; this.el = ''; this.t = 0; }
  get K() { return KINDS[this.el] || null; }
  get feet() { return !!(this.K && this.K.feet); } get hands() { return !!(this.K && this.K.hands); } get pose() { return (this.K && this.K.pose) || ''; }
  get bones() { return this.el === 'storm' && bonesAt(this.t); }
  // How far the view leans over, in radians.
  get roll() { if (this.el !== 'star' || !this.H.app.settings.shake) return 0; const k = Math.min(1, this.t, (KINDS.star.T - this.t) * 0.7); return 0.16 * k * Math.sin(this.t * 1.7); }
  clear() { if (!this.el) return; const was = this.el; this.el = ''; this.H.r.body.skel = false; if (this.H.hud.haze) this.H.hud.haze(0); if (was === 'frost') this.H.r.redress(); this._look(false); }
  // Seen from outside, whatever happens to the body.
  _look(on) { const r = this.H.r; if (on) { this.inside = r.first; if (r.first) { r.first = false; this.zoom = r.zoom; r.zoom = 3.4; } } else if (this.inside) { this.inside = false; if (!r.first) { r.first = true; r.zoom = this.zoom; } } }
  // Somebody drinks. Returns false when the well has something to teach.
  drink(el) {
    const H = this.H, m = H.m; if (welcome(m)) return false; const K = KINDS[el], h = H.h; if (!K) { H.app.sound.play('water', 0.7); H.fx.emit('splash', h.x, h.y + 0.9, h.z, 8, { speed: 1.5, up: 1.5 }); H.say('It’s only water.', true); return true; }
    this.clear(); this.el = el; this.t = 0; this.next = 0; this.shown = false; this.cost = toll(m.hp, m.maxHp); H.use(false); H.alt(false); H.swing = null; H.charge = 0; if (K.pose) this._look(true); H.say(K.say, true); if (!H.told2.wells) { H.told2.wells = 1; H.say('These wells were never meant for your kind.'); } H.hud.pain(0.2); const s = H.app.sound; s.play({ storm: 'thunder', ember: 'fire', frost: 'glass', root: 'earth', star: 'ringing' }[el], 0.8); if (el === 'frost') { H.r.redress(); H.fx.emit('spark', h.x, h.y + 0.9, h.z, 40, { spread: 0.6, speed: 4, col: ICY }); } if (el === 'frost' || el === 'root') this._grow(el, K.T); return true;
  }
  // Ice or roots around the feet, for as long as it lasts.
  _grow(el, T) { const h = this.H.h, me = this, q = { t: 0, step: () => me.el === el && q.t < T, items: () => { const up = clamp(Math.min(q.t * 5, (T - q.t) * 3), 0, 1), l = []; if (el === 'frost') for (const [a, s] of [[0.4, 1.35], [2.5, 1.12]]) l.push({ k: 'ICE', x: h.x, y: h.y - 1.2 * (1 - up), z: h.z, yaw: a, s, c: ICY, out: 1 }); else for (let i = 0; i < 4; i++) l.push({ k: 'ROOT', x: h.x, y: h.y - 1.1 * (1 - up), z: h.z, yaw: i * 1.57 + 0.3, s: 0.72 + 0.12 * (i & 1), out: 1 }); return l; } }; this.H.L.arts._add(q); }
  // Colours of the body while it lasts.
  paint(d) { return this.el === 'frost' ? { ...d, tints: d.tints.map((c, i) => (i > 4 ? c : 0xa8d8f4)), metal: 0 } : d; }
  tick(dt) {
    const K = this.K; if (!K || !(dt > 0)) return; const H = this.H, m = H.m, h = H.h, fx = H.fx, s = H.app.sound; this.t += dt; if (K.pose) H.r.body.st.wa = this.t; const low = m.maxHp * LEAST, step = Math.min(this.cost, this.cost * dt / Math.max(dt, K.T - this.t + dt)); if (step > 0 && m.hp > low) { m.hp = Math.max(low, m.hp - step); this.cost -= step; } if (K.hands) H.cool = Math.max(H.cool, 0.12);
    if (this.el === 'storm') {
      const on = this.bones; H.r.body.skel = on; if (on && !this.shown) { U.uFlash.value = Math.max(U.uFlash.value, 0.4); s.play('zap', 0.8); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.12); } this.shown = on;
      if ((this.next -= dt) <= 0) { this.next = 0.07; const a = R() * 6.28, y = h.y + 0.2 + 1.6 * R(), p = [[h.x + Math.cos(a) * 0.25, y, h.z + Math.sin(a) * 0.25]]; for (let i = 1; i < 5; i++) p.push([h.x + Math.cos(a) * (0.25 + i * 0.22) + (R() - 0.5) * 0.35, y + (R() - 0.6) * 0.5 * i, h.z + Math.sin(a) * (0.25 + i * 0.22) + (R() - 0.5) * 0.35]); fx.ray(p, 0.022, [190, 190, 255], 0.09); fx.emit('spark', h.x, h.y + 1, h.z, 3, { spread: 0.4, speed: 3, col: [206, 196, 255] }); }
    } else if (this.el === 'ember') { if (H.L.tongues && H.L.tongues.length < 60) for (let i = 0; i < 3; i++) { const a = i * 2.1 + this.t * 2, k = clamp(Math.min(this.t * 4, (K.T - this.t) * 2), 0, 1); H.L.tongues.push([h.x + Math.cos(a) * 0.22, h.y + 0.1 + i * 0.3, h.z + Math.sin(a) * 0.22, 1.3 * k + 0.1, 0.55 * k + 0.05, k, 41 + i]); } if (R() < dt * 14) fx.emit('ember', h.x, h.y + 1.3, h.z, 1, { spread: 0.25, up: 1.6 }); if (R() < dt * 6) fx.emit('smoke', h.x, h.y + 1.6, h.z, 1, { spread: 0.1, up: 1 }); if (h.mode === 'swim') this.t = K.T; }
    else if (this.el === 'frost') { if (R() < dt * 16) fx.emit('light', h.x, h.y + 0.9, h.z, 1, { spread: 0.7, speed: 0.4, scale: 0.7, col: ICY }); }
    else if (this.el === 'root') { if (R() < dt * 9) fx.emit('leaf', h.x, h.y + 0.9, h.z, 1, { spread: 0.5, speed: 1 }); if ((this.next -= dt) <= 0) { this.next = 0.8; s.play('earth', 0.4); } }
    else if (this.el === 'star') { const k = clamp(Math.min(this.t, (K.T - this.t) * 0.8), 0, 1); H.hud.haze(0.55 * k); const c = H.r.head, d = H._look(), y = H.r.yaw, a = this.t * 3.1; for (let i = 0; i < 3; i++) { const u = a + i * 2.094, x = Math.cos(u) * 0.75, z = Math.sin(u) * 0.75; if (H.r.first) fx.emit('light', c[0] + d[0] * 1.7 + Math.cos(y) * x, c[1] + d[1] * 1.7 + 0.32 + z * 0.16, c[2] + d[2] * 1.7 - Math.sin(y) * x, 1, { life: 0.25, scale: 0.5, col: [255, 226, 250] }); else fx.emit('light', h.x + x * 0.55, h.y + 1.95, h.z + z * 0.55, 1, { life: 0.3, scale: 1, col: [255, 226, 250] }); } }
    if (this.t >= K.T) { const el = this.el; this.clear(); if (el === 'frost') { s.play('glass', 0.9); fx.emit('spark', h.x, h.y + 0.9, h.z, 34, { spread: 0.5, speed: 6, up: 2, col: ICY }); fx.emit('rock', h.x, h.y + 0.6, h.z, 14, { spread: 0.4, speed: 4, up: 2, scale: 0.7, col: ICY }); } else if (el === 'storm') fx.emit('smoke', h.x, h.y + 1.7, h.z, 8, { spread: 0.2, up: 0.9 }); H.app.changed(); }
  }
}
