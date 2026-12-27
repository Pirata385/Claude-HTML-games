// The player and the arts of its blood: what a call costs, where the hand is, and what stone skin, a veil, a charge or a
// likeness mean for this body. What an art does to the world stands in life/arts.js.
import { ARTS, learn, pureOf, opens, artCost, mightOf, practise, openArts } from './elements.js';
import { AFFINITY } from '../life/elements.js';
import { SPECIES } from '../creatures/species.js';
import { wearsBlood } from '../creatures/azhuran.js';
import { mouthOf } from '../life/breath.js';
import { pack } from '../creatures/human.js';
import { clamp } from '../core/noise.js';
const OPEN = new Set(['updraft', 'healingrain', 'rockwall', 'regrowth', 'flamedash', 'plasmaorb', 'roots', 'cyclone', 'whirlpool', 'greatwave', 'livingforest', 'fissure', 'mountain', 'firewall', 'eruption', 'sunfall']); // not under a roof
const STONE = pack([148, 142, 134]), NIGHT = pack([44, 34, 62]), WHY = { horns: 'Your horns are too few for that.', skill: 'You have to practise more before you can do that.', later: 'That one still sleeps.' };
export class Adept {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.wait = new Map(); this.t = { stone: 0, veil: 0, charge: 0, mirror: 0, safe: 0, eclipse: 0 }; this.twins = []; this.many = 1; this.shown = ''; this.hint = this.able ? 3 : 0; }
  get able() { const m = this.H.m; return !!(m && m.blood && !m.divine); }
  // The hand, or the mouth of the dragon.
  _hand(d) { const H = this.H, h = H.h; if (H.dragon.on) return mouthOf(H.dragon.q.a); const e = H.r.head, y = H.r.yaw, s = H.r.first ? 0.22 : 0.3; return [e[0] + d[0] * 0.55 + Math.cos(y) * s, h.y + 1.32 + d[1] * 0.5, e[2] + d[2] * 0.55 - Math.sin(y) * s]; }
  caller(id) {
    const H = this.H, m = H.m, el = ARTS[id].el, t = H.aim(), far = t.sky || !(t.t < 400), mark = far ? null : { x: t.x, y: t.y, z: t.z, b: t.body && !t.body.dead ? t.body : null }; let n = 0, last = null; return {
      me: true, pure: pureOf(m), id, el, k: mightOf(m, id), big: H.dragon.on ? 1.8 * H.dragon.q.size : 1, a: H.dragon.on ? H.dragon.q.a : null, mark, spare: (b) => !!(b.pet || b.self || b.role === 'friend' || b.role === 'pet'), gone: () => H.m !== m || H.dying > 0,
      // Whatever goes on for a while follows the eyes.
      at: () => { if (last && H.m !== m) return last.r; /* whoever left the body: the spell runs out where it was */ const d0 = H._look(), h = H.h, o = this._hand(d0); if (last && last.t === h.t) return last.r; const q = H.target, to = q && !q.sky && q.t < 60 ? [q.x - o[0], q.y - o[1], q.z - o[2]] : null, l = to ? Math.hypot(...to) : 0, d = to && l > 2.5 && (to[0] * d0[0] + to[1] * d0[1] + to[2] * d0[2]) / l > 0.6 ? to.map((v) => v / l) : d0; const r = { o, d, feet: [h.x, h.y, h.z] }; last = { t: h.t, r }; return r; },
      hit: (b, d, o) => { if (n++ < 4) H.grown(el, { level: learn(m, el, 1.1), news: this._news(m) }); return H._hit(b, d, { ...o, w: null, art: el }); }, heal: (v) => { m.hp = Math.min(m.maxHp, m.hp + v * (m.formed ? 2 : 1)); m.ill = 0; }, lift: (v) => { const h = H.h; h.vy = Math.max(h.vy, 0) + v; h.ground = false; if (h.mode === 'swim') h.mode = 'walk'; H.soft = 7; },
      dash: (d, v, secs) => { const h = H.h; h.vx = d[0] * v; h.vz = d[2] * v; if (d[1] > 0.1 || h.mode === 'fly') { h.vy = d[1] * v; h.ground = false; } h.dashT = secs; H.evade = secs + 0.12; H.soft = 3; }, jump: (x, y, z) => { const h = H.h; h.x = x; h.y = y; h.z = z; h.vx = h.vz = 0; h.vy = Math.min(0, h.vy); h.ground = false; H.soft = 2; H.r.eye = y; H.r.near.x = undefined; if (mark && mark.b) H.r.yaw = Math.atan2(-(mark.b.x - x), -(mark.b.z - z)); }, state: (k, secs) => this._state(k, secs),
    };
  }
  _news(m) { const now = openArts(m), was = this.had || now, l = now.filter((k) => !was.includes(k)); this.had = now; return l; }
  // Returns true when it happened.
  cast(id = this.H.m && this.H.m.art) {
    const H = this.H, m = H.m, h = H.h, A = ARTS[id]; if (!this.able || !A || H.dying || H.asleep || H.dragon.turning || H.app.ui.modal || h.boat || H.mount) return false; const st = opens(m, id); if (st !== 'open') { H.say(WHY[st] || `${AFFINITY[A.el].n} is not in your blood.`, true); return false; } if (H.cool > 0 || (this.wait.get(id) || 0) > h.t) return false; if (H.r.visit.on && OPEN.has(id)) { H.say('Not under a roof.', true); return false; } const c = artCost(m, id); if (m.mana < c) { H.app.sound.play('undo', 0.4); H.hud.puff('mana'); return false; }
    if (H.r.powers === H.r.gods) H.r.gift(null); this.had = openArts(m); const r = H.L.arts.cast(id, this.caller(id)); if (!r.ok) { if (r.why) H.say(r.why, true); return false; } if (this.t.veil > 0 && A.dmg && id !== 'veil') this._end('veil'); m.mana -= c; m.art = id; m.hot = 'art'; H.cool = Math.max(H.cool, 0.32); this.wait.set(id, h.t + (A.cool || 1)); H.act = { id: 'spell', a: 0 }; H.r.near.x = undefined; if (H.dragon.on) { const a = H.dragon.q.a; if (!H.dragon.q.act) { a.a = 0; H.dragon.q.act = 'attack'; H.dragon.q.long = 0.5; } } H.grown(A.el, practise(m, id, 0)); this.had = openArts(m); H.errand({ k: 'art', id }); H.hud.fresh(); return true;
  }
  // How much of the wait is still to come, 0..1.
  left(id) { const w = (this.wait.get(id) || 0) - this.H.h.t; return clamp(w / (ARTS[id].cool || 1), 0, 1); }
  _state(k, secs) { const H = this.H; if (k === 'mirrors') { this.many = secs; return; } this.t[k] = secs; if (k === 'safe') { H.m.safe = secs; return; } if (k === 'eclipse') H.hide = Math.max(H.hide, secs); if (k === 'veil') { H.hide = secs; for (const a of H.L.crowd.list) if (a.hate > 0 && !a.dead && a.role !== 'friend') a.hate = Math.min(a.hate, 0.4); } else if (k === 'mirror') this._mirror(secs); this._show(); }
  _end(k) { const H = this.H; if (!(this.t[k] > 0)) return; this.t[k] = 0; if (k === 'safe') return; if (k === 'eclipse') { H.say('The light comes back.'); return; } if (k === 'veil') { H.hide = Math.max(0, this.t.eclipse); if (!H.hide) H.say('You can be seen again.'); } else if (k === 'mirror') this._unmirror(); else if (k === 'stone') { H.fx.emit('rock', H.h.x, H.h.y + 1, H.h.z, 14, { ring: 0.5, speed: 2 }); H.app.sound.play('earth', 0.4); } this._show(); }
  // What others see of it.
  _show() { const H = this.H, s = this.t.stone > 0 ? 'stone' : this.t.veil > 0 ? 'veil' : ''; H.m.stone = this.t.stone; if (s === this.shown) return; this.shown = s; H.r.redress(); if (H.dragon.on) this.tint(H.dragon.q.a); }
  tint(a) { a.tint = this.shown ? [this.shown === 'stone' ? STONE : NIGHT, 0xffffff, 0xffffff, 0xffffff] : undefined; }
  paint(d) { if (!this.shown) return d; const c = this.shown === 'stone' ? STONE : NIGHT; return { ...d, tints: d.tints.map(() => c) }; }
  // A likeness that fights, and nobody who looks for the one it was made of.
  _mirror(secs) {
    this._unmirror(true); const H = this.H, h = H.h, m = H.m, D = H.r.body.dress, n = this.many, L = this.twins; for (let i = 0; i < n; i++) { const u = i * 2.094 + 0.6, l = n > 1 ? 1.6 : 0, a = H.host({ type: 'p', role: 'friend', job: 'guard', decoy: true, robbed: true, wearing: { ...D, mask: D.mask | wearsBlood(m.blood) }, who: { name: m.name, sex: m.sex, age: Math.floor(m.age), roll: m.roll, job: 'guard', blood: m.blood }, az: m.blood, age: m.age, x: h.x + Math.cos(u) * l, z: h.z + Math.sin(u) * l, hp: 80 * mightOf(m, 'mirrorself'), dmg: 6, i: 0 }); a.y = h.y; a.yaw = H.r.body.yaw; a.fade = 1; L.push(a); }
    H.hide = Math.max(H.hide, secs); let e = 0; for (const b of H.L.crowd.list) if (b.hate > 0 && !b.dead && !L.includes(b) && b.role !== 'friend' && Math.hypot(b.x - h.x, b.z - h.z) < 45) { b.foe = L[e++ % n]; b.hate = Math.max(b.hate, secs); }
  }
  _gone(a) { const H = this.H; H.fx.emit('light', a.x, a.y + 1, a.z, 30, { spread: 0.4, speed: 3, up: 1 }); const i = H.hosts.indexOf(a); if (i >= 0) H.hosts.splice(i, 1); for (const b of H.L.crowd.list) if (b.foe === a) b.foe = this.twins[0] || null; H.L.crowd.dismiss(a); a.dead = 0; }
  _unmirror(quiet) { if (!this.twins.length) return; const l = this.twins; this.twins = []; if (!quiet) this.H.hide = 0; for (const a of l) this._gone(a); }
  // Somebody struck this body in close fight.
  struck(a) { const H = this.H, m = H.m; if (!(this.t.charge > 0) || !a || a.dead || a.kid || Math.hypot(a.x - H.h.x, a.z - H.h.z) > 5 + (SPECIES[a.spec] ? SPECIES[a.spec].front || 0 : 0)) return; const W = H.L.arts, h = H.h; W._zap([h.x, h.y + 1.1, h.z], W._mid(a), 0.05, 0.18); H._hit(a, ARTS.chargedbody.dmg * mightOf(m, 'chargedbody'), { stun: 0.8, w: null, art: 'plasma' }); H.app.sound.play('zap', 0.6); }
  update(dt) {
    const H = this.H, h = H.h, m = H.m; if (!this.able) return; if (this.hint > 0 && (this.hint -= dt) <= 0) H.say(H.r.pad.touch ? 'The dragon on the belt is your other form. The round signs above it are the arts of your blood.' : 'T is your other form. F calls the art that is marked, 6 to 9 the others, and M shows the trees.', true); for (const k of Object.keys(this.t)) if (this.t[k] > 0 && (this.t[k] -= dt) <= 0) { this.t[k] = 0.001; this._end(k); } m.stone = this.t.stone; for (const a of this.twins.slice()) if (a.dead || a.gone) { this.twins.splice(this.twins.indexOf(a), 1); this._gone(a); if (!this.twins.length) { this.t.mirror = 0; this.H.hide = Math.max(0, this.t.veil, this.t.eclipse); } } m.safe = this.t.safe; if (this.t.charge > 0) { if (!H.star.load) h.laden = 1.35; if (Math.random() < dt * 26) H.fx.emit('spark', h.x, h.y + 0.9, h.z, 2, { spread: 0.45, speed: 3, col: [214, 150, 255] }); } else if (h.laden > 1) h.laden = 1; if (this.t.stone > 0 && h.speed > 2 && Math.random() < dt * 5) H.fx.emit('dust', h.x, h.y + 0.1, h.z, 1, { spread: 0.2, scale: 0.5 });
  }
  stop() { const m = this.H.m; this._unmirror(true); if (m) m.stone = m.safe = 0; if (this.H.h && this.H.h.laden > 1) this.H.h.laden = 1; this.begin(); }
}
