// What stands between two ranks of the school of magic, held in its training hall: lights that will not keep still, and a minute
// among conjured forms. The same lights are there for whoever only wants to practise. What a rank asks and gives: academy.js.
import { TRIALS, promote } from './academy.js';
import { ORDER } from '../inside/arcane.js';
import { ELEMENTS } from './magic.js';
import { bits, pack, G } from '../creatures/human.js';
import { clamp } from '../core/noise.js';
const PALE = [206, 230, 255], R = Math.random, AT_ONCE = 3, FORMS = 3;
const form = () => { const w = R() < 0.5, [mask, hold] = bits(w ? G.WOMAN : G.MAN, G.ROBE, G.HOOD, R() < 0.5 ? G.SWORD : G.SPEAR); return { mask, hold, tints: [pack([244, 250, 255]), pack([172, 214, 255]), pack([232, 242, 255]), pack([244, 250, 255])], scale: w ? 0.96 : 1.02 }; };
// Where a light is at a time: s its number, t seconds, w and l: how much room there is.
export const drift = (s, t, w, l) => { const a = s * 2.399, v = 0.42 + 0.05 * (s % 5); return [Math.sin(t * v + a) * w, 1.5 + 0.75 * Math.sin(t * v * 1.7 + a * 1.3), Math.cos(t * v * 0.8 + a * 0.7) * l]; };
export class Trials {
  constructor(H) { this.H = H; this.on = null; this.lights = []; this.forms = []; }
  get V() { return this.H.r.visit; } get arts() { return this.H.L.arts; }
  get arena() { return this.V.on && this.V.name === 'academy' ? this.V.hall.plan.rooms.find((q) => q.kind === 'arena') : null; }
  // Magic goes past whoever only watches.
  sheltered(a) { const q = a.role === 'home' && !(a.hate > 0) && this.arena, H = q && this.V.hall; return !!q && a.x - H.x > q.x0 - 1 && a.x - H.x < q.x1 + 1 && a.z - H.z < q.z1 + 1 && a.z - H.z > q.z0 - 1; }
  within() { const q = this.arena, H = q && this.V.hall, h = this.H.h; return !!q && h.z - H.z < q.z1 + 0.2 && Math.abs(h.x - H.x) < q.x1 + 1; }
  // kind: 'targets', 'forms' or 'practice', who: the master who watches, or null
  start(kind, who = null) {
    if (!this.arena) return false; this.stop(); const T = TRIALS[kind] || { n: 'Practice', secs: 0, most: 10 }; this.on = { kind, n: T.n, t: 0, secs: T.secs, most: T.most || 0, done: 0, who, seen: false, next: 0, born: 0 }; if (kind === 'forms') this.on.wait = 2.2; else for (let i = 0; i < AT_ONCE; i++) this._light(); this.H.hud.trial(this.on); this.H.app.sound.play('horn', 0.35); return true;
  }
  _light() {
    const on = this.on, s = on.born++, k = ORDER[s % 6], q = { light: true, s, x: 0, y: -999, z: 0, tall: 0.9, wide: 0.46, t: R() * 9, c: ELEMENTS[k].c, hit: () => { if (q.out || this.on !== on) return; q.out = true; this.lights.splice(this.lights.indexOf(q), 1); this.arts.marks = this.arts.marks.filter((e) => e !== q); on.done++; this.H.fx.emit('light', q.x, q.y + 0.45, q.z, 26, { speed: 4, scale: 1.1, col: q.c }); this.H.app.sound.play('glass', 0.5); if (on.kind === 'practice') this._learn(); if (on.done >= on.most) this._end(true); else if (on.done + this.lights.length < on.most) this._light(); this.H.hud.trial(this.on); } };
    this.lights.push(q); this.arts.marks.push(q); this._place(q, 0);
  }
  // Practice teaches, a little less with each round of the same day.
  _learn() { const H = this.H, d = Math.floor(H.L.life.year * 4); if (this.day !== d) { this.day = d; this.drilled = 0; } this.drilled++; H.learn('magic', 3 / (1 + this.drilled / 14)); }
  _place(q, dt) { const A = this.arena, H = this.V.hall; q.t += dt * (1 + 0.05 * Math.min(8, this.on ? this.on.done : 0)); const [x, y, z] = drift(q.s, q.t, A.x1 - 2.2, (A.z1 - A.z0) * 0.2); q.x = H.x + x; q.y = H.y + y; q.z = H.z + A.z0 + (A.z1 - A.z0) * 0.36 + z; }
  // How they are drawn: life/living.js asks for it together with what the arts have made.
  items() { const t = this.H.h ? this.H.h.t : 0; return this.lights.map((q) => ({ k: 'MARK', x: q.x, y: q.y + 0.45, z: q.z, yaw: t * 1.1 + q.s, s: 1, c: q.c, out: 1 })); }
  _form() {
    const H = this.H, A = this.arena, V = this.V.hall, h = H.h; let x = 0, z = 0; for (let i = 0; i < 12; i++) { x = V.x + (R() * 2 - 1) * (A.x1 - 2); z = V.z + A.z0 + 2.4 + R() * (A.z1 - A.z0 - 5); if (Math.hypot(x - h.x, z - h.z) > 5) break; } const wolf = this.on.born++ % 3 === 2, a = H.host({ ...(wolf ? { type: 'b', spec: 'wolf', size: 1.05, tint: [0xaed8ff, 0xeef8ff, 0xffffff, 0xffffff] } : { type: 'p', job: 'soldier', look: 'form', wearing: form(), who: { name: 'Conjured form', sex: 0, age: 40, roll: R(), job: 'conjured' }, age: 40, fast: 3.4 }), role: 'foe', conjured: true, robbed: true, cave: true, x, y: V.y, z, hp: wolf ? 34 : 46, dmg: wolf ? 7 : 9, sight: 40, hate: 60, i: 1 }); a.y = V.y; this.forms.push(a); H.fx.emit('light', x, V.y + 1, z, 34, { spread: 0.5, speed: 2.5, up: 1.6, col: PALE }); H.app.sound.play('bless', 0.3);
  }
  _melt(a, quiet) { const H = this.H; H.fx.emit('light', a.x, a.y + 0.9, a.z, 30, { spread: 0.4, speed: 3, up: 1.5, col: PALE }); if (!quiet) H.app.sound.play('glass', 0.4); const i = H.hosts.indexOf(a); if (i >= 0) H.hosts.splice(i, 1); H.L.crowd.dismiss(a); a.dead = 0; a.hate = 0; a.doll = null; }
  update(dt) {
    const on = this.on, H = this.H, m = H.m; if (!on) return; if (!this.arena || !m) { this.stop(); return; } if (this.within()) on.seen = true; else if (on.seen) { this._end(false, 'You have left the hall.'); return; } if (!on.seen) return; on.t += dt; for (const q of this.lights) this._place(q, dt);
    if (on.kind === 'targets') m.mana = m.maxMana; else m.mana = Math.min(m.maxMana, m.mana + dt * 4.5); /* the hall lends one its strength */
    if (on.kind === 'forms') { m.floor = 1; for (const a of this.forms.slice()) if (a.dead || a.gone) { this.forms.splice(this.forms.indexOf(a), 1); this._melt(a); on.done++; on.wait = Math.min(on.wait, 0) + 2.6; } else a.hate = 60; if ((on.wait -= dt) <= 0 && this.forms.length < (on.t > 24 ? FORMS : FORMS - 1) && on.t < on.secs - 3) { this._form(); on.wait = 3.5; } if (m.hp < m.maxHp * 0.12) { this._end(false, ''); return; } }
    if ((on.tick = (on.tick || 0) - dt) < 0) { on.tick = 0.25; H.hud.trial(on); } if (on.secs && on.t >= on.secs) this._end(on.kind === 'forms');
  }
  _clear() { for (const a of this.forms) this._melt(a, true); this.forms = []; this.lights = []; this.arts.marks = []; if (this.H.m) this.H.m.floor = 0; }
  _end(won, why = 'The sand has run through.') {
    const on = this.on, H = this.H, m = H.m; if (!on) return; this.on = null; this._clear(); H.hud.trial(null); if (on.kind === 'practice') { if (won) H.say('Ten of ten. That was good practice.', true); return; } m.hp = Math.max(m.hp, m.maxHp * 0.7); m.mana = m.maxMana; if (won) { const r = promote(m); if (r) H.hud.school.risen(r, on.who); } else { H.app.sound.play('undo', 0.7); H.say(`${why || 'A hand goes up, and everything is gone.'} ${on.kind === 'targets' ? `${on.done} of ${on.most}.` : `${Math.floor(on.t)} of ${on.secs} seconds.`} Try it again whenever you like.`, true); }
  }
  // Somebody left, or something came in between.
  stop() { if (!this.on && !this.forms.length && !this.lights.length) return; this.on = null; this._clear(); if (this.H.hud.trial) this.H.hud.trial(null); }
  left() { const on = this.on; return on && on.secs ? clamp(1 - on.t / on.secs, 0, 1) : 1; }
}
