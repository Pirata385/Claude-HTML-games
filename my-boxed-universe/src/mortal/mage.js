// The player and the magic of a school: what a call costs, where the hand is, and what a ward, bark, wind, a bubble or a
// likeness mean for this body. What a spell does to the world stands in life/sorcery.js.
import { SPELLS, ELEMENTS, DEEPER } from './magic.js';
import { levelIn, taken } from './academy.js';
import { pack } from '../creatures/human.js';
import { U } from '../render/shaders.js';
import { ORES } from './ore.js';
import { inTown } from '../life/district.js';
import { clamp } from '../core/noise.js';
const BARK = pack([116, 86, 56]), LEAF = pack([96, 128, 62]), SKY = 'It needs the open sky.';
export class Mage {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.wait = new Map(); this.t = { ward: 0, bark: 0, wind: 0, bubble: 0, mirror: 0 }; this.twins = []; this.shown = false; this.after = []; this.back = null; this.stung = 0; this.shoals = false; const m = this.H.m; if (m) { m.boon = null; m.bark = 0; m.shell = 0; m._pk = ''; } }
  third(k) { return levelIn(this.H.m, k) > 2; }
  // Something that happens a moment later, as long as the caller is still there.
  later(secs, f) { this.after.push({ t: secs, f }); }
  // How strong a spell is in these hands: by degree. The rest, land and practice, is weighed by hands.js.
  deep(k) { return DEEPER[levelIn(this.H.m, k)] || 1; }
  left(k) { const S = SPELLS[k], w = (this.wait.get(k) || 0) - this.H.h.t; return S && S.cool ? clamp(w / S.cool, 0, 1) : 0; }
  caller(k, might) {
    const H = this.H, m = H.m, S = SPELLS[k], t = H.aim(), far = t.sky || !(t.t < 400), mark = far ? null : { x: t.x, y: t.y, z: t.z, b: t.body && !t.body.dead ? t.body : null }; let n = 0, last = null; return {
      me: true, pure: false, id: k, el: S.el, k: might, long: levelIn(m, k) > 1 ? 1.25 : 1, third: this.third(k), big: 1, a: null, mark, spare: (b) => !!(b.pet || b.self || b.role === 'friend' || b.role === 'pet'), gone: () => H.m !== m || H.dying > 0, still: (s) => this.t[s] > 0,
      at: () => { if (last && H.m !== m) return last.r; /* whoever left the body: the spell runs out where it was */ const d0 = H._look(), h = H.h, o = H.adept._hand(d0); if (last && last.tt === h.t) return last.r; const q = H.target, to = q && !q.sky && q.t < 60 ? [q.x - o[0], q.y - o[1], q.z - o[2]] : null, l = to ? Math.hypot(...to) : 0, d = to && l > 2.5 && (to[0] * d0[0] + to[1] * d0[1] + to[2] * d0[2]) / l > 0.6 ? to.map((v) => v / l) : d0; const r = { o, d, feet: [h.x, h.y, h.z] }; last = { tt: h.t, r }; return r; },
      hit: (b, d, o) => { if (n++ < 4) H.learn('magic', 0.7); return H._hit(b, d, { ...o, w: null, spell: 1 }); }, heal: (v) => { m.hp = Math.min(m.maxHp, m.hp + v); m.ill = 0; }, lift: (v) => { const h = H.h; h.vy = Math.max(h.vy, 0) + v; h.ground = false; H.soft = 7; },
      dash: (d, v, secs) => { const h = H.h; h.vx = d[0] * v; h.vz = d[2] * v; if (d[1] > 0.1) { h.vy = d[1] * v; h.ground = false; } h.dashT = secs; H.evade = secs + 0.12; H.soft = 3; }, state: (s, secs, v) => this._state(s, secs, v), look: () => { const q = H.aim(); return q.sky || !(q.t < 400) ? null : { x: q.x, y: q.y, z: q.z }; }, refresh: () => { m.breath = Math.min(m.maxBreath, m.breath + 9); m.mana = Math.min(m.maxMana, m.mana + 1.6); m.weary = 0; }, recall: () => this._recall(),
    };
  }
  // Returns true when it happened. price: what it costs here, might: what land, world and practice make of it
  cast(k, price, might) {
    const H = this.H, m = H.m, h = H.h, S = SPELLS[k]; if (!S || !S.school || S.kind === 'passive' || h.boat || (H.mount && k === 'cinder')) return false; if (H.cool > 0 || (this.wait.get(k) || 0) > h.t) return false; if (S.kind === 'great' && (H.r.visit.on || H.r.depth > 3)) { H.say(SKY, true); return false; } if (H.r.visit.on && k === 'recall' && !m.recall) { H.say('Not under a roof.', true); return false; } if (m.mana < price) { H.app.sound.play('undo', 0.4); H.hud.puff('mana'); return false; }
    if (H.r.powers === H.r.gods) H.r.gift(null); const r = H.L.arts.work(k, this.caller(k, might * this.deep(k)), S); if (!r.ok) { if (r.why) H.say(r.why, true); return false; } if (k === 'meteor') this._blame(); if (H.hide > 0 && S.dmg && !(this.t.mirror > 0)) H.hide = 0; m.mana -= price; H.cool = Math.max(H.cool, 0.32); this.wait.set(k, h.t + (k === 'recall' && this.back ? 1.5 : (S.cool || 0.5) * H.skills.haste)); H.act = { id: 'spell', a: 0 }; H.r.near.x = undefined; return true;
  }
  // Fire from the sky over a town is remembered by those who live there, whomever it was meant for.
  _blame() { const q = this.H.aim(); if (q.sky || !(q.t < 400)) return; const t = this.H.L.life.towns.find((e) => inTown(e, q.x, q.z, 6)); if (t) this.H.wrong(t, 1.5); }
  _state(k, secs, v) { const H = this.H, m = H.m; this.t[k] = secs; if (k === 'bark') { m.bark = secs; this._boon(); } else if (k === 'wind') this._boon(); else if (k === 'bubble') m.shell = v; else if (k === 'mirror') this._twin(secs, this.deep('mirrored'), this.third('mirrored') ? 3 : 1); this._show(); }
  _end(k) { const H = this.H, m = H.m; if (!(this.t[k] > 0)) return; this.t[k] = 0; if (k === 'bark') { m.bark = 0; this._boon(); H.fx.emit('chip', H.h.x, H.h.y + 1, H.h.z, 14, { ring: 0.5, speed: 2 }); H.app.sound.play('crack', 0.3); } else if (k === 'wind') this._boon(); else if (k === 'bubble') m.shell = 0; else if (k === 'mirror') this._untwin(); this._show(); }
  // What the wards that are up do for this body, in the words of metals.js.
  _boon() { const m = this.H.m, o = {}; if (this.t.wind > 0) o.deflect = 1; if (this.t.bark > 0 && this.third('bark')) o.mirror = 0.5; if (this.H.shoal > 0 && this.third('shoal')) o.gills = 1; m.boon = Object.keys(o).length ? o : null; m._pk = ''; }
  _show() { const on = this.t.bark > 0; if (on === this.shown) return; this.shown = on; this.H.r.redress(); }
  paint(d) { return this.shown ? { ...d, tints: d.tints.map((c, i) => (i > 3 ? c : i === 3 ? LEAF : BARK)) } : d; }
  // A likeness that fights, while nobody looks at the one it was made of.
  _twin(secs, k, many = 1) {
    this._untwin(true); const H = this.H, h = H.h, m = H.m, D = H.r.body.dress; for (let i = 0; i < many; i++) { const u = i * 2.094 + 0.8, a = H.host({ type: 'p', role: 'friend', job: 'guard', decoy: true, robbed: true, wearing: { ...D }, who: { name: m.name, sex: m.sex, age: Math.floor(m.age), roll: m.roll, job: 'guard', cul: m.cul }, age: m.age, x: h.x + Math.cos(u) * (many > 1 ? 1.3 : 0.6), z: h.z + Math.sin(u) * (many > 1 ? 1.3 : 0.6), y: h.y, cave: H.r.visit.on || undefined, hp: 70 * k, dmg: 6, i }); a.y = h.y; a.yaw = H.r.body.yaw; a.fade = 1; this.twins.push(a); } H.hide = Math.max(H.hide, secs); let n = 0; for (const b of H.L.crowd.list) if (b.hate > 0 && !b.dead && !this.twins.includes(b) && b.role !== 'friend' && Math.hypot(b.x - h.x, b.z - h.z) < 45) { b.foe = this.twins[n++ % many]; b.hate = Math.max(b.hate, secs); }
  }
  _untwin(quiet) { const H = this.H; if (!this.twins.length) return; if (!quiet) H.hide = 0; for (const a of this.twins.splice(0)) this._fade(a); }
  _fade(a) { const H = this.H; H.fx.emit('light', a.x, a.y + 1, a.z, 30, { spread: 0.4, speed: 3, up: 1, col: ELEMENTS.star.c }); const i = H.hosts.indexOf(a); if (i >= 0) H.hosts.splice(i, 1); for (const b of H.L.crowd.list) if (b.foe === a) b.foe = null; H.L.crowd.dismiss(a); a.dead = 0; }
  // The small light has a temper of its own.
  _sting(dt, h) { const H = this.H; if ((this.stung -= dt) > 0) return; this.stung = 0.3; let b = null, d = 13; for (const a of H.L.crowd.list) { if (!(a.hate > 0) || a.dead || a.gone || a.hide || a.role === 'friend' || a.role === 'pet' || a.foe) continue; const e = Math.hypot(a.x - h.x, a.z - h.z); if (e < d && Math.abs(a.y - h.y) < 5) { d = e; b = a; } } if (!b) return; this.stung = 1.3; const from = [h.x, h.y + 2.1, h.z], to = [b.x, b.y + 1.1, b.z]; H.L.arts.e.fx.ray([from, to], 0.03, ELEMENTS.star.c, 0.14); H.fx.emit('light', ...to, 8, { speed: 3, col: ELEMENTS.star.c }); H._hit(b, 13 * this.deep('wisp'), { spell: 1, stun: 0.3 }); H.app.sound.play('zap', 0.2); }
  // Back to the marked place, or, without one, this becomes it.
  _recall() {
    const H = this.H, m = H.m, h = H.h, S = H.app.sound; if (!m.recall) { if (H.r.depth > 3) return 'Mark a place under the open sky.'; this.mark(); return undefined; } const back = this.third('recall') && this.back, q = back || m.recall, here = H.r.visit.on ? { x: H.r.visit.street.x, y: H.r.visit.street.y, z: H.r.visit.street.z } : { x: h.x, y: h.y, z: h.z }; if (H.r.visit.on) H.r.visit.leave(true); if (Math.hypot(q.x - h.x, q.z - h.z) < 6 && Math.abs(q.y - h.y) < 6) return 'You are there already.'; this.back = back ? null : { ...here, t: 60 }; S.play('bless', 0.8); const w = H.w, Y = Math.max(q.y, w.sample(q.x, q.z, 1).h); h.place(q.x, q.z); h.y = Y + 0.05; h.vx = h.vy = h.vz = 0; h.ground = false; H.soft = 2; H.r.near.x = undefined; H.r.eye = h.y; for (const a of H.hosts) if ((a.role === 'friend' || a.role === 'pet') && !a.stay && !a.dead) { a.x = q.x + Math.random() * 3 - 1.5; a.z = q.z + Math.random() * 3 - 1.5; a.hx = 1e9; } H.fx.emit('light', q.x, h.y + 1, q.z, 40, { spread: 0.5, speed: 3, up: 2, col: ELEMENTS.star.c }); H.L.crowd.jump = true; H.app.changed(); return undefined;
  }
  mark() { const H = this.H, h = H.h; H.m.recall = { x: Math.round(h.x * 10) / 10, y: Math.round(h.y * 10) / 10, z: Math.round(h.z * 10) / 10 }; H.fx.emit('light', h.x, h.y + 0.2, h.z, 26, { ring: 0.9, up: 1.6, col: ELEMENTS.star.c }); H.app.sound.play('bless', 0.4); H.say('This place is marked. Recall brings you back here from anywhere in this world.', true); H.app.changed(); }
  update(dt) {
    const H = this.H, h = H.h, m = H.m; if (!m || !taken(m)) return; for (const k of Object.keys(this.t)) if (this.t[k] > 0 && (this.t[k] -= dt) <= 0) { this.t[k] = 0.001; this._end(k); } if (m.bark > 0) m.bark = this.t.bark; if (this.t.bubble > 0 && !(m.shell > 0)) this._end('bubble'); for (const a of this.twins.slice()) if (a.dead || a.gone) { this.twins.splice(this.twins.indexOf(a), 1); this._fade(a); if (!this.twins.length) { this.t.mirror = 0.001; this._end('mirror'); H.hide = 0; } } for (const q of this.after.slice()) if ((q.t -= dt) <= 0) { this.after.splice(this.after.indexOf(q), 1); q.f(); if (H.m !== m) return; } if (this.back && (this.back.t -= dt) <= 0) this.back = null; const sh = H.shoal > 0; if (sh !== this.shoals) { this.shoals = sh; this._boon(); } if (H.wisp > 0 && this.third('wisp')) this._sting(dt, h); this._inner(dt, h, m);
  }
  // What lies and lives behind the walls, for whoever has inner sight.
  _inner(dt, h, m) {
    const on = m.perks.inner ? 1 : 0, u = U.uInner, G = this.H.L.glints; u.value += (on - u.value) * Math.min(1, dt * 3); if (!on && u.value < 0.02) { u.value = 0; if (G.n) G.show([]); return; } if ((this.seekT = (this.seekT || 0) - dt) > 0) return; this.seekT = 0.12; const V = U.uVex.value, now = h.t; if (!on || this.H.r.visit.on) { G.show([]); return; } G.show(this.H.L.lodes.hidden(h.x, h.y + 1, h.z, 24).map(([x, y, z, q]) => [x, y * V, z, (ORES[q.k] || ORES.stone || { c: [200, 200, 200] }).c, (q.k === 'stone' ? 0.25 : 0.9) * (1 - Math.hypot(x - h.x, y - h.y, z - h.z) / 26) * (0.75 + 0.25 * Math.sin(now * 3 + x))]).sort((a, b) => b[4] - a[4]));
  }
  stop() { const m = this.H.m; this._untwin(true); U.uInner.value = 0; if (this.H.L.glints) this.H.L.glints.show([]); if (m) { m.boon = null; m.bark = m.shell = 0; m._pk = ''; } for (const k of Object.keys(this.t)) this.t[k] = 0; if (m) this._show(); this.begin(); }
}
