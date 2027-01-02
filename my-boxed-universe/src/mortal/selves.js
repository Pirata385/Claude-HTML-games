// The lives of the player in which nobody is just now: out in the world like everybody else, with the face, the clothes, the arms and
// the animals they were left with. In a town they live among its people, far from all towns they camp. They can be talked to, and they
// die of whatever kills others: near the eye by what strikes the body, far from it by chance (lives.js). Those that were put away (away: 1)
// are not out there at all, nor are their animals: nothing reaches them, and the place they had in a town stays empty. Belongs to stead.js.
import { others, fate, struck, prowled, BY } from './lives.js';
import { lived } from './book.js';
import { Mortal } from './self.js';
import { guardOf } from './suits.js';
import { KIN, numberOf } from './kin.js';
import { raise } from '../life/litter.js';
import { stalls } from '../inside/barn.js';
import { SPECIES } from '../creatures/species.js';
import { among } from '../life/district.js';
import { cityAt } from '../life/burrow.js';
import { campAt } from '../life/camper.js';
import { dweller } from '../life/people.js';
export const SELF = 8900, MANY = 90; // the numbers such a person has among the people of a town where somebody else has their own
const NEAR = 165, FAR = 205, BODY = 0.5, JUST = 0.004; // metres; seconds between two looks; years after which one is no longer where one was left
// Beasts that would come for somebody who sits at a fire alone.
const fierce = (s) => s.realm === 'land' && !s.dragon && ((s.diet === 'meat' && s.fang >= 2) || (s.diet === 'both' && s.fang >= 3)) && s.big > 0.7;
// How well somebody is armed and covered, from the page alone: { guard, dmg, long, shot, top, m }
export function able(q) { const m = new Mortal(q), w = m.weapon(), g = Math.min(0.85, guardOf(m.gear) + (m.perks.guard || 0)); return { m, guard: g, dmg: Math.round(Math.max(6, w.dmg || 6)), long: (w.reach || 0) > 2, shot: w.gun ? 'gun' : w.bow ? 'bow' : '', armed: !!m.held || !!m.blood || !!m.cls, top: m.maxHp }; }
export class Selves {
  constructor(stead) { this.S = stead; this.rnd = Math.random; this.no = new Map(); this.list = []; this.byKey = new Map(); this.clear(); }
  clear() { this.list = []; this.away = []; this.byKey.clear(); this.t = 0; this.month = null; this.met = new Set(); }
  get L() { return this.S.L; } get life() { return this.S.life; } get R() { return this.L.app && this.L.app.rider; } get crowd() { return this.L.crowd; }
  // Whoever is being played, and whoever will be in a moment.
  get played() { const R = this.R; return R && R.on ? R.mortal : null; }
  coming(uid) { const C = this.R && this.R.coming; return !!(C && C.mortal && C.mortal.uid === uid); }
  get(uid) { return this.list.find((e) => e.uid === uid) || null; }
  // ---- who waits, and where
  _num(uid) { if (!this.no.has(uid)) { const used = new Set(this.no.values()); let n = 0; while (used.has(n)) n++; this.no.set(uid, n % MANY); } return this.no.get(uid); }
  // Once one has stood somewhere, that is where one lives: among people, or in a camp.
  _entry(q, old) {
    const l = this.life, w = this.S.world, deep = q.y < w.sample(q.x, q.z, 1).h - 3, t0 = l.towns.filter((t) => among(t, q.x, q.z, 60)).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0] || null, t = t0 && (!deep || (cityAt(w.deep, q.x, q.z) || { d: {} }).d.town === t0.id) ? t0 : null, at = numberOf(q.key), home = !!(t && at && at.town === t.id), i = t ? (home ? at.i : SELF + this._num(q.uid)) : -1;
    return { ...(old && old.q === q ? old : {}), q, uid: q.uid, t, i, deep, key: t ? `t${t.id}.${i}` : `self${q.uid}`, was: at && !home ? q.key : '' };
  }
  refresh() {
    if (!this.life) { this.list = []; this.away = []; this.byKey.clear(); return; } const old = new Map(this.list.map((e) => [e.uid, e])), all = others(this.S.book, this.played); this.away = all.filter((q) => q.away && numberOf(q.key)).map((q) => q.key); this.list = all.filter((q) => !q.away).map((q) => this._entry(q, old.get(q.uid))); this.byKey = new Map(this.list.map((e) => [e.key, e])); const C = this.crowd;
    /* a body that somebody has gone into, or that now lives in another way, is there no longer */ for (let i = C.list.length - 1; i >= 0; i--) { const a = C.list[i], uid = a.soul || a.ward; if (!uid || a.dead) continue; const e = this.get(uid), me = this.played; if (me && me.uid === uid) { C.list.splice(i, 1); if (C.byKey.get(a.key) === a) C.byKey.delete(a.key); } else if (!e || (a.soul && a.role !== 'home' && a.key !== e.key)) C.dismiss(a); }
  }
  // For the crowd (life/crowd.js): the numbers of those who live in a town, the places there that stand empty because somebody is elsewhere,
  // and who has a number.
  in(town) { return this.list.filter((e) => e.t && e.t.id === town).map((e) => e.i); }
  out(town) { return [...this.list.filter((e) => e.was).map((e) => e.was), ...this.away].filter((k) => numberOf(k).town === town); }
  who(t, i) { const e = this.byKey.get(`t${t.id}.${i}`); return e ? this.record(e) : null; }
  record(e) { const q = e.q, h = e.t && this.S.homes && this.S.homes.of(e.t), lord = q.blood && e.t && e.i >= 0 && e.i < SELF ? dweller(this.life, e.t, e.i) : null /* who sits on a throne of the Azhurans goes on doing so */, at = e.i >= KIN && e.i >= 0 ? this.S.kin.who(e.i) : null; return { cul: q.cul, name: q.name, sex: q.sex, age: Math.floor(q.age + Math.max(0, this.life.year - (q.left || this.life.year))), job: q.job === 'child' ? 'gatherer' : q.job, roll: q.roll, house: h && h.l > 0 ? h.s : null, ...(lord && lord.seat && lord.roll === q.roll ? { seat: lord.seat, job: lord.job, ...(lord.house ? { house: lord.house } : {}) } : {}), gifts: q.gifts || [], ...(at ? { kin: at.kin } : {}), ...(q.blood ? { blood: q.blood } : {}), soul: q.uid }; }
  // ---- bodies
  // Somebody of them has just been put into the world: the looks, the arms and what they can bear.
  dress(a) {
    const e = this.get(a.who.soul); if (!e) return; const R = this.R; a.soul = e.uid; try { const L = R.likeness(e.q); a.wearing = L.dress; } catch (x) { console.error(x); } const A = e.able = able(lived(e.q, this.life.year).me); a.top = A.top; a.hp = Math.min(A.top, A.m.hp); a.hard = A.guard; a.dmg = A.dmg * 0.8; a.long = A.long; a.shot = A.shot; a.armed = A.armed; if (a.star) a.fast = a.star.run;
  }
  // Right after one has left a body it stands where it was left. Later it goes about its day.
  place(a) { const e = this.get(a.soul); if (!e || this.met.has(e.q) || this.life.year - (e.q.left || 0) > JUST) return false; this.met.add(e.q); a.x = a.tx = e.q.x; a.z = a.tz = e.q.z; if (e.deep) a.y = e.q.y; a.yaw = e.q.yaw || 0; a.hx = 1e9; a.there = true; a.act = a.next = ''; a.wait = 2.5; a.fade = 1; a.hide = false; return true; }
  _camp(e) { if (e.camp === undefined) { const q = e.q; e.camp = e.deep ? { x: q.x, y: q.y, z: q.z, cave: true } : campAt(this.S.world, q.x, q.z, q.yaw || 0); } return e.camp; }
  tick(dt) {
    if (!this.life || !this.S.world || !this.S.book.lives.length) { if (this.list.length) this.refresh(); return; } if ((this.t -= dt) > 0) return; this.t = BODY; this.refresh(); const C = this.crowd, c = [C.cx || 0, C.cz || 0], w = this.S.world, way = (x, z) => Math.hypot(w.way ? w.way(c[0], x) : x - c[0], w.way ? w.way(c[1], z) : z - c[1]), up = !!C.live;
    for (const e of this.list) {
      const a = C.list.find((b) => b.soul === e.uid && !b.gone && !b.dead) || null; if (!e.t) { const K = this._near(this._camp(e), c), d = K ? way(K.x, K.z) : 1e9; if (a && (d > FAR || !up)) C.dismiss(a); else if (!a && K && up && d < NEAR && !C.within && (!K.cave || C.below || (this.R && this.R.depth > 2))) this._settle(e, K); }
      if (a) { if (!(a.hate > 0) && !(a.bout > 0) && a.hp < a.top) a.hp = Math.min(a.top, a.hp + BODY * 0.8); e.q.hp = Math.max(1, a.hp); if (this.coming(e.uid)) { a.wait = Math.max(a.wait || 0, 4); a.tx = a.x; a.tz = a.z; } this._prey(a); } this._beasts(e, a, way);
    }
    const m = Math.floor(this.life.year * 12); if (this.month !== null && m > this.month) for (let i = Math.min(24, m - this.month); i > 0; i--) this._month(); this.month = m;
  }
  // On a round world everything has a place on this side of it, too: the one that is nearer to the eye.
  _near(K, c) { const w = this.S.world; if (!w.way || !K) return K; const dx = c[0] + w.way(c[0], K.x) - K.x, dz = c[1] + w.way(c[1], K.z) - K.z; if (Math.abs(dx) + Math.abs(dz) < 1) return K; K.x += dx; K.z += dz; for (const q of [K.fire, K.tent]) if (q) { q[0] += dx; q[1] += dz; } return K; }
  _settle(e, K) { const C = this.crowd, who = this.record(e), a = C.host({ key: e.key, type: 'p', role: 'waits', who, job: who.job, age: who.age, x: K.x, z: K.z, ...(K.cave ? { y: K.y, cave: true } : {}), camp: K, i: 1 }); if (!K.cave) { if (!this.place(a)) { const p = K.fire; a.x = p[0] + 1.3; a.z = p[1] + 0.5; } a.y = C._tread(a.x, a.z, a.y).h; } return a; }
  // Beasts of prey come for them as they would for the player. Whoever is armed stands and fights.
  _prey(a) {
    if (a.hide || a.stun > 0 || a.v || a.held || a.role === 'home' || a.type !== 'p') return; if (a.foe && (a.foe.dead || a.foe.gone)) a.foe = null; const dark = this.crowd.hour > 20.5 || this.crowd.hour < 5.4; for (const b of this.crowd.list) { if (b.type !== 'b' || b.dead || b.gone || b.role || b.pen || b.pet || b.az) continue; const s = SPECIES[b.spec]; if (!fierce(s)) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > (dark ? 20 : 11) || Math.abs(b.y - a.y) > 5 || (b.hate > 0 && !b.foe)) continue; if (b.foe !== a && this.rnd() > (dark ? 0.12 : 0.04)) continue; this.meet(a, b); return; }
  }
  meet(a, b) { b.hate = Math.max(b.hate || 0, 14); b.foe = a; b.prey = null; b.fear = 0; if (a.armed) { a.bout = 14; a.foe = b; a.fear = 0; a.hide = false; } else { a.fear = 5; a.fx = b.x; a.fz = b.z; } }
  // ---- their animals, close to them or where they were told to be
  _beasts(e, a, way) {
    const C = this.crowd, w = this.S.world, P = e.q.pets || []; P.forEach((p, n) => {
      const key = `ward${e.uid}.${n}`, b = C.byKey.get(key), at = this._near(this._post(e, p, a), [C.cx || 0, C.cz || 0]); if (!at || !C.live || way(at.x, at.z) > FAR || (at.cave && !(C.below || (this.R && this.R.depth > 2)))) { if (b && !b.dead) C.dismiss(b); return; } if (b || C.within || way(at.x, at.z) > NEAR - 20 || !C.live) { if (b && !b.dead) b.post = at; return; }
      const s = SPECIES[p.s]; if (!s) return; const q = C.host({ key, type: 'b', spec: p.s, role: 'waits', ward: e.uid, beast: p, x: at.x, z: at.z, size: raise(p, this.life.year), meal: 1e9, tack: !!p.saddle, stay: true, post: at, ...(p.coat ? { coat: p.coat, el: p.el } : {}) }); q.cave = at.cave; q.y = at.cave ? at.y : w.sample(at.x, at.z, 1).h; q.yaw = at.yaw || 0; if (s.realm === 'air') Object.assign(q, { wing: 'sit', air: 0, alt: 0, wait: 1 });
    });
  }
  _post(e, p, a) {
    const S = this.S, w = S.world; if (p.fly || p.home !== undefined || !SPECIES[p.s]) return null; if (p.wait) return { x: p.wait.x, y: p.wait.y, z: p.wait.z, yaw: p.wait.yaw || 0, cave: !!p.wait.c, kind: 'wait' }; if (p.barn !== undefined) { const h = S.homes.list.find((q) => q.town === p.barn); if (!h || !h.barn || !(h.barn.p >= 1)) return null; const q = stalls(h.barn, e.q.pets.filter((o) => o.barn === p.barn)).get(p); return q ? { x: q[0], z: q[1], y: w.sample(q[0], q[1], 1).h, yaw: q[2], cave: false, kind: 'barn' } : null; }
    if (!e.spots) e.spots = new Map(); let q = e.spots.get(p); if (!q) { const K = e.t ? null : this._camp(e), o = K || e.q, n = (e.q.pets || []).indexOf(p), g = SPECIES[p.s].big, r = 2.6 + g * 1.1 + (K ? 2.4 : 0); q = null; for (let i = 0; i < 10 && !q; i++) { const u = (o.yaw || 0) + 0.9 + n * 1.3 + i * 0.63, x = o.x + Math.cos(u) * r, z = o.z + Math.sin(u) * r, s = w.sample(x, z, 1); if (e.deep || (s.h > s.water + 0.1 && !w.open(x, z))) q = { x, z, y: e.deep ? e.q.y : s.h, yaw: u, cave: e.deep, kind: 'wait' }; } if (!q) return null; e.spots.set(p, q); } void a; return q;
  }
  // The tents and fires of those who camp. near(q, r): is it close to the eye, l: what stead.js draws, fx: smoke and sparks
  things(near, l, dt, fx, lights) {
    const w = this.S.world; for (const e of this.list) { const K = e.camp; if (e.t || !K || K.cave || !near(K, 170)) continue; const y = (x, z) => w.sample(x, z, 1).h, F = K.fire, T = K.tent, fy = y(F[0], F[1]); l.push({ k: 'CAMPFIRE', x: F[0], y: fy, z: F[1], out: 1 }, { k: 'TENT', x: T[0], y: y(T[0], T[1]), z: T[1], yaw: T[2], out: 1 }); lights.push([F[0], fy + 0.9, F[1], 12]); if (dt > 0 && fx && near(K, 70)) { if (Math.random() < dt * 3) fx.emit('ember', F[0], fy + 0.7, F[1], 1, { spread: 0.2, up: 1.4 }); if (Math.random() < dt * 1.4) fx.emit('smoke', F[0], fy + 1.2, F[1], 1, { spread: 0.15, up: 0.9, scale: 0.8 }); } }
  }
  // ---- death
  // Whether there is a body out there that whatever happens can strike by itself.
  body(uid) { return this.crowd.list.find((a) => a.soul === uid && !a.dead && !a.gone) || null; }
  _able(e) { return e.able || (e.able = able(e.q)); }
  // A town has lost some of its people. share: how many of them, by: to what, war: a blade helps against it
  toll(t, share, by, war = false) { for (const e of this.list.slice()) if (e.t === t && !this.body(e.uid) && this.rnd() < fate(share, this._able(e), war)) this.end(e, by); }
  // Something has come down on the land.
  blow(x, z, r, power, cause) { for (const e of this.list.slice()) { if (e.deep || this.body(e.uid)) continue; const q = e.camp || e.q, d = Math.hypot(q.x - x, q.z - z); if (d < r && this.rnd() < struck(d, r, power)) this.end(e, BY[cause] || 'the anger of the sky'); } }
  // Those who camp have neighbours with teeth.
  _month() { const l = this.life; for (const e of this.list.slice()) { if (e.t || e.deep || this.body(e.uid)) continue; const q = e.camp || e.q, H = l.herds.filter((h) => { const s = SPECIES[h.s]; return fierce(s) && Math.hypot(h.x - q.x, h.z - q.z) < 240; }); if (H.length && this.rnd() < prowled(H.map((h) => [SPECIES[h.s].fang, h.n]), this._able(e))) this.end(e, SPECIES[H[0].s].plural.toLowerCase()); } }
  // e: who, by: of what, at: where the body lies, if there is one
  end(e, by, at = null) {
    if (this.coming(e.uid) || !this.S.book.lives.includes(e.q)) return false; const b = at || this.body(e.uid), q = lived(e.q, this.life.year).me; const street = b && b.role === 'home' && this.R && this.R.visit && this.R.visit.street; if (street) { /* whoever dies under a roof is buried before the door */ q.x = street.x; q.z = street.z; q.y = this.S.world.sample(street.x, street.z, 1).h; } else if (b && b.role !== 'home') { q.x = b.x; q.y = b.y; q.z = b.z; q.yaw = b.yaw; } else if (!b && e.camp) { q.x = e.camp.x; q.y = e.camp.y; q.z = e.camp.z; } const ui = this.L.app.ui; if (b && !at) this.crowd.dismiss(b); this.list = this.list.filter((o) => o !== e); this.byKey.delete(e.key); this.S.lay(q, by); if (ui && ui.mortal && ui.mortal.lives) ui.mortal.lives.over(q, by, this.S.book.graves[this.S.book.graves.length - 1]); return true;
  }
  // A body of theirs, or one of their animals, has died before everybody's eyes.
  died(a) {
    if (a.ward) { const e = this.get(a.ward); if (e && a.beast) e.q.pets = e.q.pets.filter((p) => p !== a.beast); return; } const e = this.get(a.soul); if (e) this.end(e, this.killer(a), a);
  }
  killer(a) {
    const b = a.last, me = this.played; if (a.ablaze > 0 && !(b && b !== 'me' && b.type)) return 'fire'; if (a.war && a.warT === this.crowd.t) return a.war; if (b === 'me') return me && !me.divine ? me.name : 'the anger of the sky'; if (b && b.type === 'p' && b.who) return b.who.name; if (b && b.type === 'b') return b.who ? b.who.name : `${/^[aeiou]/i.test(SPECIES[b.spec].name) ? 'an' : 'a'} ${SPECIES[b.spec].name.toLowerCase()}`; return 'the anger of the sky';
  }
}
