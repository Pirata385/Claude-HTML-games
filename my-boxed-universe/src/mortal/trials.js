// What stands between two ranks of the school of magic, held in its training hall: lights that will not keep still, a minute among
// conjured forms, and a guardian of stone that only magic can wear down. The same lights are there for whoever only wants to practise. What a rank asks and gives: academy.js.
import { TRIALS, promote } from './academy.js';
import { ORDER } from '../inside/arcane.js';
import { ELEMENTS } from './magic.js';
import { step, elOf, colourOf, answers, HP } from './temple.js';
import { bits, pack, G } from '../creatures/human.js';
import { wearsBlood } from '../creatures/azhuran.js';
import { clamp } from '../core/noise.js';
import { dayIn } from '../life/calendar.js';
const PALE = [206, 230, 255], R = Math.random, AT_ONCE = 3, FORMS = 3, STONE_HP = 620, GREY = [150, 150, 154];
const pale = (c = [148, 204, 255], k) => c.map((v) => Math.round(v + (255 - v) * k)); // k: how far towards white
const LOOK_STONE = () => { const [mask, hold] = bits(G.MAN, G.ROBE, G.HELM, G.ARMOUR, G.STAFF); return { mask, hold, tints: [pack(GREY), pack([98, 100, 118]), pack([186, 150, 70]), pack(GREY)], scale: 2.1 }; };
const form = (col) => { const w = R() < 0.5, [mask, hold] = bits(w ? G.WOMAN : G.MAN, G.ROBE, G.HOOD, R() < 0.5 ? G.SWORD : G.SPEAR); return { mask, hold, tints: [pack(pale(col, 0.85)), pack(pale(col, 0.2)), pack(pale(col, 0.65)), pack(pale(col, 0.85))], scale: w ? 0.96 : 1.02 }; };
// Where a light is at a time: s its number, t seconds, w and l: how much room there is.
export const drift = (s, t, w, l) => { const a = s * 2.399, v = 0.42 + 0.05 * (s % 5); return [Math.sin(t * v + a) * w, 1.5 + 0.75 * Math.sin(t * v * 1.7 + a * 1.3), Math.cos(t * v * 0.8 + a * 0.7) * l]; };
export class Trials {
  constructor(H) { this.H = H; this.on = null; this.lights = []; this.forms = []; }
  get V() { return this.H.r.visit; } get arts() { return this.H.L.arts; }
  // The training hall of a school, or the space before the altar of a temple of the elements.
  get arena() { return !this.V.on ? null : this.V.name === 'sanctum' ? this.V.hall.plan.rooms.find((q) => q.kind === 'sanctum') : this.V.name === 'academy' ? this.V.hall.plan.rooms.find((q) => q.kind === 'arena') : null; }
  get col() { return this.on && this.on.el ? colourOf(this.on.el) : undefined; }
  // Magic goes past whoever only watches.
  sheltered(a) { const q = a.role === 'home' && !(a.hate > 0) && this.arena, H = q && this.V.hall; return !!q && a.x - H.x > q.x0 - 1 && a.x - H.x < q.x1 + 1 && a.z - H.z < q.z1 + 1 && a.z - H.z > q.z0 - 1; }
  within() { const q = this.arena, H = q && this.V.hall, h = this.H.h; return !!q && h.z - H.z < q.z1 + 0.2 && Math.abs(h.x - H.x) < q.x1 + 1; }
  // kind: 'targets', 'forms', 'golem', 'keeper' or 'practice', who: the master who watches, or null, S: a step of the temple
  start(kind, who = null, S = null) {
    if (!this.arena) return false; this.stop(); const T = S || TRIALS[kind] || { n: 'Practice', secs: 0, most: 10 }; this.on = { kind, n: T.n, t: 0, secs: T.secs, most: T.most || 0, done: 0, who, seen: false, next: 0, born: 0, ...(S ? { step: S, el: elOf(this.H.m) } : {}) }; if (kind === 'forms') this.on.wait = 2.2; else if (kind === 'golem' || kind === 'keeper') this.on.wait = 1.6; else for (let i = 0; i < AT_ONCE; i++) this._light(); this.H.hud.trial(this.on); this.H.app.sound.play('horn', 0.35); return true;
  }
  _light() {
    const on = this.on, s = on.born++, k = ORDER[s % 6], q = { light: true, s, x: 0, y: -999, z: 0, tall: 0.9, wide: 0.46, t: R() * 9, c: this.col || ELEMENTS[k].c, hit: () => { if (q.out || this.on !== on) return; q.out = true; this.lights.splice(this.lights.indexOf(q), 1); this.arts.marks = this.arts.marks.filter((e) => e !== q); on.done++; this.H.fx.emit('light', q.x, q.y + 0.45, q.z, 26, { speed: 4, scale: 1.1, col: q.c }); this.H.app.sound.play('glass', 0.5); if (on.kind === 'practice') this._learn(); if (on.done >= on.most) this._end(true); else if (on.done + this.lights.length < on.most) this._light(); this.H.hud.trial(this.on); } };
    this.lights.push(q); this.arts.marks.push(q); this._place(q, 0);
  }
  // Practice teaches, a little less with each round of the same day.
  _learn() { const H = this.H, d = dayIn(H.L.life.year); if (this.day !== d) { this.day = d; this.drilled = 0; } this.drilled++; H.learn('magic', 3 / (1 + this.drilled / 14)); }
  _place(q, dt) { const A = this.arena, H = this.V.hall; q.t += dt * ((this.on && this.on.step && this.on.step.quick) || 1) * (1 + 0.05 * Math.min(8, this.on ? this.on.done : 0)); const [x, y, z] = drift(q.s, q.t, A.x1 - 2.2, (A.z1 - A.z0) * 0.2); q.x = H.x + x; q.y = H.y + y; q.z = H.z + A.z0 + (A.z1 - A.z0) * 0.36 + z; }
  // How they are drawn: life/living.js asks for it together with what the arts have made.
  items() { const t = this.H.h ? this.H.h.t : 0; return this.lights.map((q) => ({ k: 'MARK', x: q.x, y: q.y + 0.45, z: q.z, yaw: t * 1.1 + q.s, s: 1, c: q.c, out: 1 })); }
  _form() {
    const H = this.H, A = this.arena, V = this.V.hall, h = H.h; let x = 0, z = 0; for (let i = 0; i < 12; i++) { x = V.x + (R() * 2 - 1) * (A.x1 - 2); z = V.z + A.z0 + 2.4 + R() * (A.z1 - A.z0 - 5); if (Math.hypot(x - h.x, z - h.z) > 5) break; } const wolf = this.on.born++ % 3 === 2, a = H.host({ ...(wolf ? { type: 'b', spec: 'wolf', size: 1.05, tint: this.col ? [0.3, 0.6, 0.85, 0.85].map((k) => { const c = pale(this.col, k); return (c[0] << 16) | (c[1] << 8) | c[2]; }) : [0xaed8ff, 0xeef8ff, 0xffffff, 0xffffff] } : { type: 'p', job: 'soldier', look: 'form', wearing: form(this.col), who: { name: 'Conjured form', sex: 0, age: 40, roll: R(), job: 'conjured' }, age: 40, fast: 3.4 }), role: 'foe', conjured: true, robbed: true, cave: true, x, y: V.y, z, hp: wolf ? 34 : 46, dmg: wolf ? 7 : 9, sight: 40, hate: 60, i: 1 }); a.y = V.y; this.forms.push(a); H.fx.emit('light', x, V.y + 1, z, 34, { spread: 0.5, speed: 2.5, up: 1.6, col: this.col || PALE }); H.app.sound.play('bless', 0.3);
  }
  // Whoever kept the element first. It has one horn as well, and it answers with the same arts.
  _elder() {
    const H = this.H, m = H.m, A = this.arena, V = this.V.hall, x = V.x, z = V.z + A.z0 + 4.8, el = this.on.el, c = this.col, [mask0, hold] = bits(G.MAN, G.ROBE, G.LONG), blood = { ...m.blood }, mask = mask0 | wearsBlood(blood); const a = H.host({ type: 'p', job: 'chosen', az: blood, look: 'elder', wearing: { mask, hold, tints: [pack(pale(c, 0.55)), pack(pale(c, 0.1)), pack(pale(c, 0.8)), pack(pale(c, 0.9)), pack(pale(c, 0.3))], scale: 1.35 }, who: { name: 'The first keeper', sex: 0, age: 60, roll: 0.5, job: 'chosen', cul: m.cul, blood }, age: 60, role: 'foe', conjured: true, keeps: el, arts: answers(el), robbed: true, cave: true, long: true, x, y: V.y, z, hp: HP, dmg: 17, fast: 3, sight: 60, hate: 60, i: 1 }); a.y = V.y; a.yaw = 0; this.forms.push(a); this.on.golem = a; for (let i = 0; i < 3; i++) H.fx.emit('light', x, V.y + 0.5 + i * 0.7, z, 40, { ring: 1.3 - i * 0.3, speed: 3, up: 2.4, scale: 1.4, col: c }); H.app.sound.play('bless', 1); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.35);
  }
  // As old as the house. It throws what lies about at whoever stays away.
  _stone() {
    const H = this.H, A = this.arena, V = this.V.hall, x = V.x, z = V.z + A.z0 + 4.5, a = H.host({ type: 'p', job: 'soldier', look: 'colossus', wearing: LOOK_STONE(), who: { name: 'The guardian', sex: 0, age: 40, roll: 0.5, job: 'guardian' }, age: 40, role: 'foe', conjured: true, stony: true, robbed: true, cave: true, long: true, x, y: V.y, z, hp: STONE_HP, dmg: 21, fast: 2.6, sight: 60, hate: 60, i: 1 }); a.y = V.y; a.yaw = 0; this.forms.push(a); this.on.golem = a; this.on.throw = 4; H.fx.emit('rock', x, V.y + 1, z, 40, { spread: 1, speed: 5, up: 5, scale: 1.4 }); H.fx.emit('dust', x, V.y + 0.4, z, 24, { ring: 1.2, speed: 5, flat: true, scale: 1.4 }); H.app.sound.play('earth', 1); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.5);
  }
  _hurl(a, dt) {
    const on = this.on, H = this.H, h = H.h, angry = a.hp < STONE_HP * 0.5; if (angry && !on.angry) { on.angry = true; a.fast = 3.7; H.app.sound.play('rumble', 0.8); H.fx.emit('rock', a.x, a.y + 2, a.z, 30, { spread: 0.8, speed: 5, up: 3 }); H.say('It remembers what it is made of. Now it is angry.', true); } if (a.flinch > 0 || a.stun > 0 || a.up || (on.throw -= dt * (angry ? 1.6 : 1)) > 0) return; const X = h.x - a.x, Z = h.z - a.z, l = Math.hypot(X, Z) || 1; if (l < 5) { on.throw = 1; return; } on.throw = 4.6; const C = { me: false, a, pure: false, id: 'stonethrow', el: 'earth', k: 1, big: 1, mark: { x: h.x, y: h.y + 1, z: h.z, b: null }, spare: (b) => !b.hero, gone: () => a.dead || a.gone, state: () => {}, heal: () => {}, hit: () => ({ dealt: 0 }), at: () => ({ o: [a.x + X / l * 1.2, a.y + 2.9, a.z + Z / l * 1.2], d: [X / l, 0, Z / l], feet: [a.x, a.y, a.z] }) }; this.arts._stonethrow(C, { dmg: 19 }, C.at());
  }
  _melt(a, quiet) { const H = this.H; if (a.stony) { H.fx.emit('rock', a.x, a.y + 1.6, a.z, 60, { spread: 0.8, speed: 6, up: 4, scale: 1.8 }); H.fx.emit('dust', a.x, a.y + 0.5, a.z, 30, { ring: 1, speed: 6, scale: 1.6 }); H.app.sound.play('earth', 1); } else H.fx.emit('light', a.x, a.y + 0.9, a.z, 30, { spread: 0.4, speed: 3, up: 1.5, col: PALE }); if (!quiet) H.app.sound.play('glass', 0.4); const i = H.hosts.indexOf(a); if (i >= 0) H.hosts.splice(i, 1); H.L.crowd.dismiss(a); a.dead = 0; a.hate = 0; a.doll = null; }
  update(dt) {
    const on = this.on, H = this.H, m = H.m; if (!on) return; if (!this.arena || !m) { this.stop(); return; } if (this.within()) on.seen = true; else if (on.seen) { this._end(false, 'You have left the hall.'); return; } if (!on.seen) return; on.t += dt; for (const q of this.lights) this._place(q, dt);
    if (on.kind === 'targets') { m.mana = m.maxMana; if (on.el === 'shadow') { /* a shadow puts out a light by going through it, on foot or from one shadow into the next */ const h = H.h, w = on.was || h, X = h.x - w.x, Z = h.z - w.z, L = X * X + Z * Z; for (const q of this.lights.slice()) { const u = L ? clamp(((q.x - w.x) * X + (q.z - w.z) * Z) / L, 0, 1) : 0; if (Math.hypot(q.x - w.x - X * u, q.z - w.z - Z * u) < 1.15) q.hit(1); } on.was = { x: h.x, z: h.z }; } } else m.mana = Math.min(m.maxMana, m.mana + dt * 4.5); /* the hall lends one its strength */
    if (on.kind === 'forms') { m.floor = 1; for (const a of this.forms.slice()) if (a.dead || a.gone) { this.forms.splice(this.forms.indexOf(a), 1); this._melt(a); on.done++; on.wait = Math.min(on.wait, 0) + 2.6; } else a.hate = 60; if ((on.wait -= dt) <= 0 && this.forms.length < (on.t > 24 ? FORMS : FORMS - 1) && on.t < on.secs - 3) { this._form(); on.wait = 3.5; } if (m.hp < m.maxHp * 0.12) { this._end(false, ''); return; } }
    if (on.kind === 'golem' || on.kind === 'keeper') { m.floor = 1; const a = on.golem, full = on.step ? HP : STONE_HP; if (!a) { if ((on.wait -= dt) <= 0) on.step ? this._elder() : this._stone(); } else { on.part = Math.max(0, (a.hp === undefined ? full : a.hp) / full); if (a.dead || a.gone || a.hp <= 0) { this._end(true); return; } a.hate = 60; if (!on.step) this._hurl(a, dt); } if (m.hp < m.maxHp * 0.12) { this._end(false, ''); return; } }
    if ((on.tick = (on.tick || 0) - dt) < 0) { on.tick = 0.25; H.hud.trial(on); } if (on.secs && on.t >= on.secs) this._end(on.kind === 'forms');
  }
  _clear() { for (const a of this.forms) this._melt(a, true); this.forms = []; this.lights = []; this.arts.marks = []; if (this.H.m) this.H.m.floor = 0; }
  _end(won, why = 'The sand has run through.') {
    const on = this.on, H = this.H, m = H.m; if (!on) return; this.on = null; this._clear(); H.hud.trial(null); if (on.kind === 'practice') { if (won) H.say('Ten of ten. That was good practice.', true); return; } m.hp = Math.max(m.hp, m.maxHp * 0.7); m.mana = m.maxMana; if (on.step && won) { const n = step(m, H.L.life.year); H.fx.emit('light', H.h.x, H.h.y + 1, H.h.z, 60, { spread: 0.9, up: 2.2, speed: 2, scale: 1.4, col: colourOf(on.el) }); H.app.sound.play('bless', 1); H.say(n > 4 ? 'The fifth step. There is no sixth. The element has stopped asking who you are.' : `${on.n} is taken. Your element answers louder than yesterday.`, true); H.app.changed(); } else if (won) { const r = promote(m); if (r) H.hud.school.risen(r, on.who); } else { H.app.sound.play('undo', 0.7); H.say(`${why || 'A hand goes up, and everything is gone.'} ${on.kind === 'targets' ? `${on.done} of ${on.most}.` : on.kind === 'golem' || on.kind === 'keeper' ? `${Math.round((on.part === undefined ? 1 : on.part) * 100)} in a hundred of it was still standing.` : `${Math.floor(on.t)} of ${on.secs} seconds.`} Try it again whenever you like.`, true); }
  }
  // Somebody left, or something came in between.
  stop() { if (!this.on && !this.forms.length && !this.lights.length) return; this.on = null; this._clear(); if (this.H.hud.trial) this.H.hud.trial(null); }
  left() { const on = this.on; return on && on.secs ? clamp(1 - on.t / on.secs, 0, 1) : 1; }
}
