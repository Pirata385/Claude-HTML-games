// Under arms, out in the world: follows the order that somebody carries (career.js), counts the posts, the seconds on watch
// and those who fall, blows the horn for the roll call, and leads the men who walk with a sergeant. Also what happens when
// a town bows, and when one is set free.
import { report, late, fail, wages, missed, answer, calledOn, dayOf, rankOf, goalOf, CALL, UNIFORM, orderFor, finish } from './career.js';
import { subdue, send, targets } from '../life/conquest.js';
import { ringOf } from '../life/ring.js';
import { raceOf } from '../life/races.js';
import { peopled } from '../life/people.js';
import { personName } from '../life/names.js';
import { leave } from './citizen.js';
import { leftOf } from './foes.js';
import { ITEMS } from './items.js';
import { Rng } from '../core/rng.js';
const ARMED = new Set(['guard', 'soldier', 'archer', 'captain']), R = Math.random;
export class Service {
  constructor(H) { this.H = H; this.t = 0; this.squad = []; this.bell = 0; /* 1: the horn was heard, 2: they are calling the names */ }
  get m() { return this.H.m; } get c() { return this.m && this.m.career; } get l() { return this.H.L.life; } get h() { return this.H.h; } get app() { return this.H.app; } get crowd() { return this.H.L.crowd; }
  get town() { return this.c ? this.l.town(this.c.t) : null; }
  get era() { const k = this.c && this.l.realm(this.c.k); return k ? k.era : 0; }
  // The town knows whose name to put into the chronicle.
  begin() { const l = this.l; if (!l) return; l.hero = this.m ? this.m.name : ''; l.onFree = (t, mine) => this._freed(t, mine); this.squad = []; this.bell = 0; this.chief = null; this.mute = this.walk = 0; }
  end() { if (this.l) { this.l.hero = ''; this.l.onFree = null; } this.squad = []; }
  get uniformed() { return this.m.gear && this.m.gear.body === UNIFORM; }
  // The ring of stones of a village, or its fire.
  ring() { const t = this.town; if (!t) return null; const b = (t.b || []).find((q) => q.t === 'shrine' && q.p >= 1); return b ? { x: b.x, z: b.z } : { x: t.x, z: t.z }; }
  _ctx() { const l = this.l, w = l.w; return { camps: this.H.S.camps, deep: w.deep ? w.deep.list : [], ring: (t) => { const q = ringOf(l, t); let far = 30; if (q) for (let i = 0; i < 8; i++) far = Math.max(far, q.radius(i * 0.785)); else for (const b of t.b || []) far = Math.max(far, Math.hypot(b.x - t.x, b.z - t.z) + 5); return Math.min(far, 120); }, dry: (x, z) => { const s = w.sample(x, z, 1), H = w.inner - 6; return s.h > s.water + 0.2 && Math.abs(x) < H && Math.abs(z) < H && !(w.open && w.open(x, z)); } }; }
  // ---- what the talk and the pages do
  next() { const o = orderFor(this.l, this.c, this._ctx(), R); if (o) { this._spoken(o); this.H.hud.track = o.id; this.H.hud.goalT = 0; this.app.changed(); } return o; }
  // Somebody has to be left who can speak for a town, or fight for it: two grown people at least. If they are not, two come.
  _spoken(o) { const t = o && (o.k === 'tribute' || o.k === 'subdue') && this.l.town(o.to); if (!t) return 0; const lost = new Set(); for (const a of this.crowd.list) if (a.town === t && (a.dead || a.gone)) lost.add(a.i); const n = peopled(this.l, t, 2, (i) => !lost.has(i)); if (n) this.app.changed(); return n; }
  // Back in the garrison. Returns { pay, done, whip }
  report() { const c = this.c, m = this.m; wages(c, this.l.year, this.era); const pay = c.owed; c.owed = 0; const whip = c.whip; if (whip) { c.whip = 0; m.hp = Math.max(1, Math.min(m.hp, m.maxHp * 0.3)); } const done = c.order && c.order.done ? finish(c, this.era) : null; m.gold += pay + (done ? done.coins : 0); if (done) { m.done++; m.deeds[c.k] = (m.deeds[c.k] || 0) + 2; } this.app.changed(); return { pay, done, whip }; }
  discharge(driven) { const m = this.m, c = this.c; if (!c) return; if (driven && c.a === 'legion') leave(m, this.l, c.k, true); m.career = null; this.dismiss(); /* what was handed out goes back, or is paid for */ for (const id of c.kit || []) if (m.has(id)) m.take(id, 1); else m.gold = Math.max(0, m.gold - ITEMS[id].v); this.H.r.redress(); this.H.hud.fresh(); this.H.hud.goalT = 0; this.app.changed(); }
  // ---- the order in the field
  hear(e) { const c = this.c; if (!c || !c.order || !report(c.order, e)) return; const o = c.order; this.H.hud.goalT = 0; if (o.done) { this.H.say(`${o.title}: done. Report in ${(this.town || { name: 'the garrison' }).name}.`, true); this.app.sound.play('horn', 0.4); } else if (this.beaten) { const t = this.beaten, a = this.leader(t); this.walk = 0; this.H.hud.track = o.id; this.crowd.stir(t.x, t.z, 60, 'awe', 6); this.H.say(`Nobody in ${t.name} lifts a weapon any more. ${a ? `${a.who.name} speaks for them: make them surrender.` : 'Make them surrender.'}`, true); this.app.sound.play('horn', 0.6); } else if (!['watch', 'patrol'].includes(o.k)) this.H.hud.work && this.H.hud.work(o.got / o.n); this.app.changed(); }
  // Somebody has been struck down by the player or by those who follow them.
  slain(a) { if (a.type === 'b' && !a.az) { this.hear({ k: 'kill', s: a.spec }); return; } const o = a.town || a.unit, c = this.c, u = c && c.a === 'legion' && a.town && ARMED.has(a.job) && this.l.units.find((q) => q.kind === 'legion' && q.k === c.k && q.state === 'siege' && q.to === a.town.id); if (u) u.help = (u.help || 0) + 1; /* one less who stands against them */ if (o) this.hear({ k: 'slay', realm: o.k, town: a.town ? a.town.id : (a.unit || {}).to, armed: ARMED.has(a.job) || a.fought }); }
  // Is it part of the work to strike this one? Then nobody puts a price on it. Wardens and legions are nobody's neighbours.
  may(a) { const c = this.c, u = a.unit, o = c && c.order; if (u && (u.kind === 'wardens' || u.kind === 'legion')) return !(c && c.k === u.k); if (!o || o.done) return false; if (o.k === 'subdue' && a.town && a.town.id === o.to) return ARMED.has(a.job) || a.hate > 0; if ((o.k === 'defend' || o.k === 'march') && (u || a.town || {}).k === o.foe) return !!u || ARMED.has(a.job); return false; }
  // Whoever carries the word for a town: its ruler, an elder where none is about, and in the smallest places anybody who is grown up.
  _word(a) { return a.role === 'foe' || a.kid || a.job === 'child' ? 0 : a.job === 'ruler' ? 3 : ['elder', 'noble'].includes(a.job) ? 2 : a.age >= 16 ? 1 : 0; }
  speaks(a) { const v = a.town ? this._word(a) : 0; return v > 0 && (a === this.chief || !this.crowd.list.some((b) => b !== a && b.town === a.town && !b.dead && !b.gone && !b.hide && this._word(b) > v)); }
  // The town of the order has nobody left who fights, and waits to be told what happens now.
  get beaten() { const o = this.c && this.c.order; return o && !o.done && o.k === 'subdue' && o.got >= o.n ? this.l.town(o.to) || null : null; }
  // The one to speak to in a town, the same one until something happens to them.
  leader(t) { const ok = (a) => a.town === t && a.type === 'p' && !a.dead && !a.gone && !a.role && !a.held && this._word(a) > 0, L = this.crowd.list.filter(ok); if (this.chief && L.includes(this.chief)) return this.chief; return (this.chief = L.sort((a, b) => this._word(b) - this._word(a) || (a.hide ? 1 : 0) - (b.hide ? 1 : 0) || b.age - a.age)[0] || null); }
  // They come out of the house and up to whoever has won. Nobody else lifts a hand, not even against somebody with a price on their head.
  _yields(t, d) {
    const h = this.h, C = this.crowd; if (Math.hypot(t.x - h.x, t.z - h.z) > 110) { this.mute = 0; return; } this.H.F.wanted.delete(t.k); for (const a of C.list) if (a.town === t && !a.role) { a.hate = 0; a.fear = Math.min(a.fear || 0, 0.5); } const a = this.leader(t); if (!a) { if ((this.mute = (this.mute || 0) + d) > 15) { this.mute = 0; this.bow(t); this.H.say(`There is nobody left in ${t.name} who could say it. The town is yours.`, true); } return; }
    this.mute = 0; a.fear = 0; if (a.stun > 0 || a.v) return; if (a.hide) { a.hide = false; a.act = ''; } const X = a.x - h.x, Z = a.z - h.z, far = Math.hypot(X, Z) || 1, yaw = Math.atan2(X, -Z); if ((this.walk = (this.walk || 0) - d) > 0 || this.app.ui.modal) return; this.walk = 2; const up = h.mode === 'fly' && h.y - a.y > 4; a.hurry = !up && far > 5; if (up || far < 3.4) C._go(a, a.x, a.z, '', 4, yaw); else C._go(a, h.x + X / far * 2.2, h.z + Z / far * 2.2, '', 4, yaw);
  }
  // The town of the order bows: a new one for the legion, or what one owes already.
  bow(t) {
    const c = this.c, o = c.order, v = this.town; if (!o || !v) return null; if (o.k === 'subdue') { if (o.got < o.n) return null; if (!t.under) subdue(this.l, v, t, undefined, this.m.name); this.m.law[t.k] = 0; delete this.m.law[t.k]; this.H.law(); for (const a of this.crowd.list) if (a.town === t) { a.hate = 0; a.fear = 0; } this.crowd.stir(t.x, t.z, 60, 'awe', 9); } else if (o.k === 'tribute') { v.wealth += o.gold / 20; if (t.under) t.under.paid += o.gold; t.fear = Math.min(1, t.fear + 0.08); } this.hear({ k: 'bow', town: t.id }); return o;
  }
  // The highest rank names the next town. Returns the unit or null.
  strike(t) { const c = this.c, v = this.town, d = dayOf(this.l.year); if (!v || c.sent === d) return null; const u = send(this.l, v, t); if (u) { c.sent = d; this.app.changed(); } return u; }
  get marks() { const v = this.town; return v ? targets(this.l, v) : []; }
  _freed(t, mine) {
    const m = this.m; if (!m || !mine) return; const c = this.c; if (c && c.a === 'legion') { this.H.say('You have raised your hand against the legion. Never show your face there again.', true); this.discharge(true); } const g = Math.round(40 + t.pop * 0.8); m.gold += g; m.deeds[t.k] = (m.deeds[t.k] || 0) + 6; for (const a of this.crowd.list) if (a.town === t && a.type === 'p') m.bond(this.H._key(a), 25); this.crowd.stir(t.x, t.z, 90, 'love', 14); this.app.sound.play('bless', 1); this.H.say(`${t.name} is free, and it was you. They press ${g} coins into your hands and will not take them back.`, true); this.H.hud.fresh(); this.app.changed();
  }
  // ---- men who walk with a sergeant, or fly with a tribune
  get most() { return this.c ? rankOf(this.c).men : 0; }
  get here() { this.squad = this.squad.filter((a) => !a.dead && !a.gone && this.crowd.list.includes(a)); return this.squad; }
  muster() {
    const c = this.c, h = this.h, k = this.l.realm(c.k), t = this.town; if (!t || !k || this.H.r.visit.on) return 0; let n = 0; for (let i = this.here.length; i < this.most; i++) { const roll = R(), sex = R() < 0.4 ? 1 : 0, a = i * 1.57 + R(), cul = t.cul; const b = this.H.host({ type: 'p', role: 'friend', squad: true, job: 'soldier', i: i + 1, unit: { k: c.k, cul, kind: 'squad' }, who: { name: personName(cul, new Rng(Math.floor(R() * 1e9))), sex, age: 24 + Math.floor(R() * 14), roll, job: 'soldier', cul }, age: 28, x: h.x + Math.cos(a) * 2.4, z: h.z + Math.sin(a) * 2.4 }); const R0 = raceOf(cul); if (R0.fly) { b.star = R0; b.aloft = 0; } this.squad.push(b); n++; } return n;
  }
  dismiss() { for (const a of this.here) { const i = this.H.hosts.indexOf(a); if (i >= 0) this.H.hosts.splice(i, 1); this.crowd.dismiss(a); } this.squad = []; }
  // ---- twice a second
  update(dt) {
    const c = this.c, h = this.h; if (!c || !h || !this.l) return; if ((this.t -= dt) > 0) return; const d = 0.5 - this.t; this.t = 0.5; const l = this.l, V = this.H.r.visit, o = c.order, k = l.realm(c.k), t = this.town; if (!k || !t || t.k !== c.k) { this.H.say(k && t ? `${t.name} flies another flag now. Your service there is over.` : 'There is nobody left whom you could serve.', true); this.discharge(false); return; }
    if (o && !o.done && !V.on) {
      if (o.k === 'patrol') { const p = o.at[o.got]; if (Math.hypot(p[0] - h.x, p[1] - h.z) < 5 && h.mode !== 'fly') { this.hear({ k: 'post', i: o.got }); if (!o.done) this.H.say(`Post ${o.got} of ${o.n}.`); this.app.sound.play('tap', 0.6); } }
      else if (o.k === 'watch') { const p = o.at[0]; if (Math.hypot(p[0] - h.x, p[1] - h.z) < 6 && h.mode !== 'fly') { this.hear({ k: 'stand', s: d }); this.H.hud.work(o.got / o.n); } }
      else if (o.k === 'swift') { const q = l.town(o.to); if (q && Math.hypot(q.x - h.x, q.z - h.z) < 60) this.hear({ k: 'over', town: q.id }); }
      else if ((o.k === 'subdue' || o.k === 'tribute') && !l.town(o.to)) { c.order = null; this.H.say('There is nobody left to speak to. The order has settled itself.', true); }
      else if ((o.k === 'subdue' || o.k === 'tribute') && !(this.sawT > h.t) && Math.hypot(l.town(o.to).x - h.x, l.town(o.to).z - h.z) < 170) { this.sawT = h.t + 3; if (this._spoken(o)) this.H.say(`Some who had fled come back to ${l.town(o.to).name}.`); }
      else if ((o.k === 'defend' || o.k === 'march') && !l.units.some((u) => u.k === (o.k === 'defend' ? o.foe : c.k) && u.state !== 'home' && (o.k === 'march' || u.to === o.to)) && this.done0 !== o.id) { this.done0 = o.id; this.H.hud.goalT = 0; if (o.got > 0) { o.done = 1; this.H.say(`It is over at ${(l.town(o.to) || { name: 'the gates' }).name}, and you were there. Report in ${t.name}.`, true); } else { c.order = null; this.H.say(`It is over at ${(l.town(o.to) || { name: 'the gates' }).name}, without you. Ask for another order.`, true); } this.app.changed(); }
    }
    if (this.beaten) this._yields(this.beaten, d); else if (!c.order || c.order.k !== 'tribute') this.chief = null;
    if (late(o, l.year) && !(this.beaten && Math.hypot(this.beaten.x - h.x, this.beaten.z - h.z) < 110) /* only the last words are missing */) this._failed('The hour has passed.'); this._call(c, l);
  }
  _failed(why) {
    const c = this.c, o = c.order, e = fail(c, this.l.year); this.app.sound.play('undo', 0.8); this.H.hud.goalT = 0; if (e.out) { this.H.say(`${why} ${c.a === 'legion' ? 'The legion has no use for you, and the village has none either.' : 'You are sent home. The spear stays here.'}`, true); this.discharge(true); return; } this.H.say(`${why} ${o ? `${o.title}: failed.` : ''} ${e.down ? `You are ${/^[AEIOU]/.test(rankOf(c).n) ? 'an' : 'a'} ${rankOf(c).n.toLowerCase()} again.` : c.a === 'legion' ? 'They will not forget it.' : 'The sergeant says nothing, which is worse.'}`, true); this.app.changed();
  }
  giveUp() { if (this.c.order) this._failed('You give the order back.'); }
  // A horn before seven; whoever stands in the ring in uniform by nine has been there.
  _call(c, l) {
    const H = this.app.time, y = l.year; if (!calledOn(c, y)) { this.bell = 0; return; } if (H > CALL[0] - 1 && H < CALL[0] && !this.bell) { this.bell = 1; this.app.sound.play('horn', 0.6); this.H.say(`Roll call at seven, at the ring of stones in ${this.town.name}.${this.uniformed ? '' : ' In uniform.'}`, true); this.H.hud.goalT = 0; }
    if (H >= CALL[0] && H < CALL[1]) { if (this.bell !== 2) { if (!this.bell) { this.app.sound.play('horn', 0.6); this.H.say(`Roll call. The ring of stones in ${this.town.name}, until nine.`, true); } this.bell = 2; } const p = this.ring(); if (p && Math.hypot(p.x - this.h.x, p.z - this.h.z) < 13 && !this.H.r.visit.on) { if (!this.uniformed) { if (!this.bare) { this.bare = true; this.H.say('Nobody answers a roll call in these clothes. Put the uniform on.', true); } return; } answer(c, y); this.bell = 0; this.bare = false; this.app.sound.play('bless', 0.4); this.H.say(`“${this.m.name}.” “Here.” That is all, and it is enough.`, true); this.app.changed(); } return; }
    // Only a morning that somebody has lived through counts.
    if (this.bell === 2) { this.bell = 0; this.bare = false; const e = missed(c, y); if (!e) return; this.app.sound.play('undo', 0.7); this.H.say(e.down ? `They called your name for the third time and nobody was there. You are ${/^[AEIOU]/.test(rankOf(c).n) ? 'an' : 'a'} ${rankOf(c).n.toLowerCase()} now.` : `They called your name and nobody was there. ${c.strikes} of 3.`, true); this.app.changed(); }
  }
  // Where to go: on the compass and on the map
  places() { const c = this.c, o = []; if (!c) return o; const q = c.order, g = q && goalOf(q, this.l, c), t = q && !q.done && (this.beaten || (q.k === 'tribute' && this.l.town(q.to))), a = t && Math.hypot(t.x - this.h.x, t.z - this.h.z) < 110 ? this.leader(t) : null; if (a) o.push({ x: a.x, z: a.z, n: `${a.who.name}, who speaks for ${t.name}`, order: q.id, tell: q.k === 'subdue' ? 'Nobody fights any more. Make them surrender.' : '' }); else if (g) o.push({ x: g.x, z: g.z, n: q.done ? `Report in ${g.name}` : g.name, order: q.id, left: leftOf(q) }); const H = this.app.time; if (calledOn(c, this.l.year) && H > CALL[0] - 1 && H < CALL[1]) { const p = this.ring(); if (p) o.push({ ...p, n: 'Roll call', order: 'call', call: true }); } return o; }
  // Pennants on the posts of a patrol and of a watch.
  signs(out) { const c = this.c, q = c && c.order; if (!q || q.done || !q.at || this.H.r.visit.on) return; q.at.forEach((p, i) => { if (Math.hypot(p[0] - this.h.x, p[1] - this.h.z) > 160) return; const s = this.H.w.sample(p[0], p[1], 1); out.push({ k: i < q.got && q.k === 'patrol' ? 'POSTDOWN' : 'POST', x: p[0], y: s.h, z: p[1], yaw: i * 1.3 + 0.15 * Math.sin(this.h.t * 2 + i), c: i === q.got || q.k === 'watch' ? [214, 60, 44] : [232, 222, 200], out: 1 }); }); }
}
