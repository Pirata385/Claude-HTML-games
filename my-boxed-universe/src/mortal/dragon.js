// The player as a dragon. The body is a figure of the crowd that stands where the hero stands and nobody else moves; what
// it can do stands in form.js, how it flies and breathes is what tamer.js does with any dragon under its rider.
import { SPECIES } from '../creatures/species.js';
import { AFFINITY } from '../life/elements.js';
import { nameOf } from '../creatures/dragons.js';
import { LAST } from '../life/breath.js';
import { raceOf } from '../life/races.js';
import { TREES, practise, mightOf, pureOf } from './elements.js';
import { sizeOf, formOf, fits } from './form.js';
import { specOf } from './star.js';
import { clamp, smooth } from '../core/noise.js';
const ITSELF = { air: 'wind', water: 'water', plant: 'forest', earth: 'rock', fire: 'fire', light: 'light', shadow: 'darkness', plasma: 'lightning' };
const COME = 3.2, GO = 2.1, FALL = 1.1, BREATH = 13, AGAIN = 2.6; // seconds the change takes, there, back, and back when beaten; what a breath costs, seconds between two
export class Dragon {
  constructor(H) { this.H = H; this.q = null; this.turnN = 0; this.age = 0; }
  // turning: 1 on the way into the dragon, -1 on the way back, 0 when nothing changes. Meanwhile the body stands still.
  get on() { return !!this.q; } get turning() { return this.q ? this.q.turn : 0; } get able() { const m = this.H.m; return !!(m && m.blood && !m.divine); }
  begin() { this.q = null; this.turnN = 0; const m = this.H.m; if (m && m.formed) m.change(false); /* nobody arrives anywhere as one */ }
  // The chosen, once they know their element well enough, are the element itself.
  _rise() { const H = this.H, m = H.m, a = this.q.a, el = m.blood.els[0]; a.pure = 1; this._shine(AFFINITY[el].c, this.full * 1.3); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.5); H.app.sound.play({ fire: 'fire', water: 'wave', air: 'gust', plant: 'leaf', earth: 'rumble', light: 'bless', shadow: 'wind', plasma: 'zap' }[el], 1); if (H.told2.pure) return; H.told2.pure = 1; H.say(`You are ${ITSELF[el]} itself. In this form every art of yours turns into something greater.`, true); }
  // What stands in the way of changing now, in words, or ''.
  hindered(on) {
    const H = this.H, h = H.h, m = H.m; if (H.dying || H.asleep) return ' '; if (!on) return h.mode === 'fly' && !m.blood.wings && this._up() > 4 ? 'Come down first. You have no wings of your own.' : ''; if (H.r.visit.on) return 'The walls would not hold. Go outside.'; if (h.boat) return 'Not in here.'; if (H.mount) return 'Get off first.'; if (H.star.load) return 'Put it down first.'; if (m.weary > 0) return `The dragon in you is beaten. It needs ${Math.ceil(m.weary)} more seconds.`; return fits(m.blood, h.x, h.y, h.z, (x, y, z) => H.w.density(x, y, z), H.r._near(h.x, h.z)) ? '' : 'There is no room for a dragon here.';
  }
  _up() { const h = this.H.h, s = this.H.w.sample(h.x, h.z, 1); return h.y - Math.max(s.h, s.water); }
  toggle() { if (!this.able || this.turning) return false; const on = !this.on, no = this.hindered(on); if (no) { if (no !== ' ') this.H.say(no, true); this.H.app.sound.play('undo', 0.4); return false; } if (!this.H.m.change(on)) return false; if (on) this._come(); else this._go(); return true; }
  _come() {
    const H = this.H, h = H.h, m = H.m, b = m.blood, s = SPECIES[b.body], k = sizeOf(b), c = AFFINITY[b.els[0]].c; H.line3 = null; H.guns.stop(); H.aiming = H.held = false; H.charge = 0; if (H.r.powers === H.r.gods) H.r.gift(null); const a = H.host({ type: 'b', spec: b.body, coat: b.coat, el: b.els[0], role: 'pet', pet: { n: m.name, s: b.body }, self: true, x: h.x, z: h.z, size: k, meal: 1e9 }); Object.assign(a, { held: true, v: null, act: '', y: h.y, yaw: H.r.body.yaw, air: h.mode === 'fly' ? 1 : 0, up: false, blow: 0, gasp: 0, cool: 0.6, seed: b.hue, fade: 1 }); a.pure = 0; a.shift = 0; this.age = 0; this.full = k; this.q = { a, p: a.pet, s, self: true, act: '', tall: Math.max(0, s.head * k * 0.86 - 1.1), seat: 0, size: k, grown: 0, turn: 1, secs: COME };
    this._seen(); this._fright(); this._kin(); H.use(false); H.guardT = -1; H.swing = null; H.act = { id: '', a: 0 }; H.app.sound.play('rumble', 0.35); H.app.sound.play('wind', 0.4); H.r.redress(); if (!H.told2.form) { H.told2.form = 1; const t = H.r.pad.touch; H.say(`${s.wings ? (t ? 'Jump twice to fly. ' : 'Space twice to fly. ') : ''}${t ? 'The big button bites, held it sweeps the tail; the flame is your breath.' : 'Left button bites, held it sweeps the tail; right button breathes.'}`, true); } H.hud.sync(); H.hud.fresh();
  }
  // Children who see it squeal.
  _seen() { const H = this.H, h = H.h, n = new Map(); for (const a of H.L.crowd.list) { if (!a.kid || !a.town || a.hide || a.gone || a.fear > 0 || Math.hypot(a.x - h.x, a.z - h.z) > 28) continue; n.set(a.town.id, (n.get(a.town.id) || 0) + 1); } for (const [town, kids] of n) H.errand({ k: 'turned', town, kids }); if (n.size && !H.L.crowd.list.some((a) => a.hate > 0)) for (const a of H.L.crowd.list) if (a.kid && a.az && a.type === 'p' && Math.hypot(a.x - h.x, a.z - h.z) < 28) H.L.crowd.stir(a.x, a.z, 0.5, 'love', 5); }
  // Back into the body one was born with. broke: it did not go by itself
  _go(broke) {
    const H = this.H, q = this.q; if (!q || q.turn < 0) return; q.turn = -1; q.secs = broke ? FALL : GO; q.act = ''; q.a.blow = q.a.gasp = 0; q.a.aim = null; q.a.shift = q.grown; q.a.pure = 0; H.use(false); H.swing = null; H.act = { id: '', a: 0 }; H.app.sound.play('gust', 0.5); if (broke) { H.app.sound.play('cry', 0.5); H.say('The dragon in you gives way. You are human again, and can hardly stand.', true); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.5); } H.r.redress(); H.hud.sync(); H.hud.fresh();
  }
  // The change is over, and only the person is left.
  _end() {
    const H = this.H, q = this.q, h = H.h; if (!q) return; this.q = null; q.a.shift = undefined; const i = H.hosts.indexOf(q.a); if (i >= 0) H.hosts.splice(i, 1); H.L.crowd.dismiss(q.a); if (!h) return; this._kin(); if (h.mode === 'fly' && !h.wings) { h.mode = 'walk'; h.ground = false; H.soft = 8; } H.soft = Math.max(H.soft || 0, q.secs === FALL ? 8 : 3); H.swing = null; H.act = { id: '', a: 0 }; H.r.body.yaw = q.a.yaw; H.r.body.gone = false; H.r.body.shift = null; H.fx.emit('dust', h.x, h.y + 0.1, h.z, 8, { ring: 0.7, speed: 1.6, flat: true, scale: 0.8 }); H.r.redress(); H.hud.sync(); H.hud.fresh();
  }
  stop() { const H = this.H; if (!this.q) return; if (H.m && H.m.formed) H.m.change(false); this._end(); }
  _kin() { const H = this.H; H.h.kin = specOf(H.m); if (H.star.on) H.star.tops(); else H.h.tops = null; }
  _shine(c, k) { const H = this.H, h = H.h, y = h.y + 1.2 * k; H.fx.emit('light', h.x, y, h.z, 34, { spread: 1.6 * k, speed: 5 * k, up: 2, scale: 0.8, col: c }); H.fx.emit('smoke', h.x, h.y + 0.5, h.z, 16, { ring: 1.8 * k, speed: 4 * k, scale: 1.8, up: 0.5 }); }
  // ---- what it does
  breath() {
    const H = this.H, q = this.q, a = q && q.a; if (!q || q.turn || a.blow > 0 || a.cool > 0) return false; if (!H.m.tired(BREATH)) { H.hud.puff(); return false; } const el = a.el, art = TREES[el][0]; a.dmg = 34 * mightOf(H.m, art); a.blow = LAST; a.gasp = 0; a.puff = 0; a.tick = 0; a.cool = LAST + AGAIN; a.a = 0; a.aim = H._look(); H.app.sound.call(H.L._voice(q.s), 0.24); const r = practise(H.m, art, 1); H.grown(el, r); return true;
  }
  // A blow began: which one, and the side it comes from.
  strike(w) { const q = this.q; q.act = w.act; q.a.a = 0; q.a.act = w.act; q.long = w.rate; this.turnN++; q.side = this.turnN % 4 < 2 ? 1 : -1; if (this.turnN % 3 === 1) this.H.app.sound.call(this.H.L._voice(q.s), 0.12); }
  update(dt) {
    const H = this.H, q = this.q; if (!q) return; if (!H.m.formed && q.turn >= 0) this._go(true); const a = q.a, h = H.h; this.age += dt; a.held = true; a.eyes = H.r.first; if (q.turn) { this._turn(dt); return; } if (!a.pure && pureOf(H.m)) this._rise(); if (q.act && a.a > (q.long || 0.6)) { q.act = ''; } a.spin = q.act === 'sweep' ? -6.2832 * q.side * smooth(0.1, 0.9, a.a / q.long) : 0; a.turn = q.act === 'sweep' ? q.side * Math.sin(Math.min(1, a.a / q.long) * Math.PI) * 1.4 : 0; a.side = q.side; H._ride(dt, q);
    if (q.act && q.act !== 'sweep') { const f = H._look(), to = Math.atan2(-f[0], f[2]); a.yaw += Math.atan2(Math.sin(to - a.yaw), Math.cos(to - a.yaw)) * Math.min(1, dt * 10); } if (h.mode === 'walk' && h.ground && h.speed > 2 && q.s.big * q.size > 1.8) { this.pace = (this.pace || 0) + h.speed * dt; if (this.pace > 2.6 * q.size) { this.pace = 0; H.app.sound.play('thud', clamp(0.1 + q.size * 0.14, 0, 0.3)); H.fx.emit('dust', h.x, h.y + 0.1, h.z, 3, { ring: 0.8, speed: 1.4, flat: true, scale: 0.8 }); } }
  }
  // On the way from one body to the other. It stands where it stood, or hangs in the air on the wings it has.
  _turn(dt) {
    const H = this.H, q = this.q, a = q.a, h = H.h, was = q.grown, k = q.size, c = AFFINITY[H.m.blood.els[0]].c, R = Math.random; q.grown = clamp(was + q.turn * dt / q.secs, 0, 1); a.shift = q.grown; q.seat = q.tall * smooth(0.15, 0.95, q.grown); h.vx = h.vz = 0; if (h.mode === 'fly') h.vy = 0; H._ride(dt, q); a.sp = 0; a.run = 0; a.pitch = 0;
    const at = (v) => (was < v && q.grown >= v) || (was >= v && q.grown < v); if (q.turn > 0) { if (R() < dt * 14 * (1 - q.grown)) H.fx.emit('dust', h.x, h.y + 0.1, h.z, 1, { ring: 0.5 + 1.4 * q.grown * k, speed: 1, flat: true, scale: 0.7 }); if (q.grown > 0.25 && q.grown < 0.75 && R() < dt * 26) H.fx.emit('chip', h.x + (R() - 0.5) * k, h.y + 0.6 + R() * (0.8 + q.grown * k), h.z + (R() - 0.5) * k, 1, { speed: 1.4, up: 0.8, scale: 0.7, col: c.map((v) => v * 0.6 + 30) }); if (at(0.3)) H.app.sound.play('thud', 0.35); if (at(0.52)) { H.app.sound.play('thud', 0.6); H.fx.emit('dust', h.x, h.y + 0.1, h.z, 12, { ring: 1.2 * k, speed: 2.4, flat: true, scale: 1 }); } if (at(0.66)) { H.app.sound.play('gust', 0.5); } }
    if (q.turn > 0 && q.grown >= 1) { q.turn = 0; q.grown = 1; q.seat = q.tall; a.shift = undefined; H.app.sound.call(H.L._voice(q.s), 0.34); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.2); H.fx.emit('dust', h.x, h.y + 0.1, h.z, 22, { ring: 1.6 * k, speed: 4, flat: true, scale: 1.2 }); a.act = 'roar'; q.act = 'roar'; q.long = 0.9; a.a = 0; H.r.redress(); H.hud.sync(); } else if (q.turn < 0 && q.grown <= 0) this._end();
  }
  // Whoever is of another people and sees it happen runs for a few seconds. Azhurans do this themselves, and a dragon who
  // walks about afterwards frightens nobody.
  _fright() { const H = this.H, h = H.h; for (const a of H.L.crowd.list) { if (a.type !== 'p' || a.dead || a.gone || a.hide || a.held || a.v || a.az || a.role || a.pet || a.hate > 0) continue; if (raceOf((a.who && a.who.cul) || 0).id === 'azhuran' || Math.hypot(a.x - h.x, a.z - h.z) > 24 || Math.abs(a.y - h.y) > 25) continue; a.fear = 4 + Math.random() * 3; a.fx = h.x; a.fz = h.z; a.act = ''; a.there = false; } }
  get name() { const b = this.H.m.blood; return nameOf(b.body, b.coat, SPECIES[b.body].name); }
}
export { formOf };
