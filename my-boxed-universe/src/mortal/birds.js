// Small tame flyers, those that nobody can sit on. On the ground they ride on the shoulder of whoever they belong to, two at
// the most, and fly alongside when that one flies. And they carry: one thing with a letter, to a friend in another town, to
// somebody who has ordered it from a workshop, or to a ruler for whom a diplomat has a gift. No road, no bandit and no fee.
// Those who want to make friends or peace with a ruler still have to go themselves. The page for it is ui/birds.js.
//   pet.fly: { to: town, k: 'gift' | 'order' | 'mission', item, n, who: { key, name, job }, id: of the order,
//     y0, y1: there, y2: back, got: handed over, back: brings it home again, pay: coins it brings }
import { SPECIES } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { ITEMS } from './items.js';
import { ridable } from './saddle.js';
import { giftOf } from './talk.js';
import { present, alive } from './envoy.js';
import { leap } from '../life/alight.js';
import { HOUR, HOURS } from '../life/calendar.js';
import { clamp } from '../core/noise.js';
export const PACE = 620, STOP = 0.3, MOST = 3; // metres in an hour of the day, hours at a window, how many of a thing
const TALL = 0.42, KINDS = new Set(['mat', 'food', 'potion', 'ammo', 'band', 'aide', 'wear', 'misc', 'charm', 'book']), fin = Number.isFinite, r5 = (v) => Math.round(v * 1e5) / 1e5, low = (id) => ITEMS[id].n.toLowerCase();
export const carries = (id) => { const s = SPECIES[id]; return !!s && s.realm === 'air' && !s.dragon && !ridable(id) && !!GENOMES[id]; };
export const light = (id) => !!ITEMS[id] && KINDS.has(ITEMS[id].k) && id !== 'saddle' && id !== 'saddlebag' && !ITEMS[id].issued;
export const hoursFor = (h, t) => Math.max(0.3, Math.hypot(t.x - h.x, t.z - h.z) / PACE);
// Does an errand need the diplomat in person? Whatever a ruler has asked for, and every word that is meant to win one over.
export const inPerson = (o) => o.k === 'mission' && (o.m !== 'gift' || !!o.ruler);
// Where a bird on the wing is just now: on a straight line to the town, there for a moment, and back to wherever its owner is.
export function onWing(l, w, f, me) { const t = l.town(f.to), y = l.year, way = w.way ? (a, b) => w.way(a, b) : (a, b) => b - a; if (!t) return me; const out = y < f.y1, k = out ? (y - f.y0) / (f.y1 - f.y0 || 1) : (y - f.y1 - STOP * HOUR) / (f.y2 - f.y1 - STOP * HOUR || 1), from = out ? (fin(f.x) ? f : me) : t, to = out ? t : me, q = clamp(k, 0, 1); return { x: from.x + way(from.x, to.x) * q, z: from.z + way(from.z, to.z) * q, back: !out }; }
export function cleanFly(f) { if (!f || typeof f !== 'object' || !['gift', 'order', 'mission'].includes(f.k) || !ITEMS[f.item] || ![f.to, f.y0, f.y1, f.y2].every(fin) || (f.k === 'gift' && !(f.who && typeof f.who.key === 'string'))) return null; return { to: f.to, k: f.k, item: f.item, n: clamp(Math.floor(f.n) || 1, 1, MOST), y0: f.y0, y1: f.y1, y2: f.y2, ...(fin(f.x) && fin(f.z) ? { x: f.x, z: f.z } : {}), ...(f.who ? { who: { key: String(f.who.key).slice(0, 40), name: String(f.who.name || '').slice(0, 40), job: String(f.who.job || '').slice(0, 20) } } : {}), ...(typeof f.id === 'string' ? { id: f.id.slice(0, 60) } : {}), ...(f.got ? { got: 1 } : {}), ...(f.back ? { back: 1 } : {}), ...(fin(f.pay) ? { pay: f.pay } : {}) }; }
export class Birds {
  constructor(H) { this.H = H; this.reset(); }
  reset() { this.on = [null, null]; this.off = []; }
  get l() { return this.H.L.life; }
  // Those that could take something along just now.
  ready() { const K = this.H.keep; return this.H.m ? this.H.m.pets.filter((p) => carries(p.s) && !p.fly && p.home === undefined && K.hears(p)) : []; }
  order(id) { for (const q of this.H.S.shops.list) { const o = q.orders.find((e) => e.id === id); if (o) return { q, o }; } return null; }
  // Everything that a bird could be asked for: people one knows, and what workshops owe to other towns
  errands() {
    const l = this.l, m = this.H.m, X = this.H.S, away = m.pets.filter((p) => p.fly && p.fly.k === 'gift' && !p.fly.got).map((p) => p.fly.who.key), o = []; for (const q of X.shops.list) for (const e of q.orders) { if (e.sent || e.ready || e.far === undefined || !l.town(e.far)) continue; const T = l.town(e.far); if (e.k === 'mission') { if (alive(l, e)) o.push({ k: 'mission', to: e.far, q, o: e, no: inPerson(e), name: `${e.m === 'gift' ? 'A gift for' : 'Words for'} the ${(l.realm(e.b) || { name: 'neighbours' }).name}` }); } else if (!e.k && !e.big && e.n <= MOST && light(e.item)) o.push({ k: 'order', to: e.far, q, o: e, name: `${e.n > 1 ? `${e.n} × ` : ''}${ITEMS[e.item].n} for ${e.who.name} in ${T.name}` }); }
    for (const a of X.parcels.addresses(m, -1)) if (a.for === 'gift' && !away.includes(a.who.key)) o.push({ k: 'gift', to: a.to, who: a.who, name: a.name }); return o;
  }
  // Off it goes. e: one of the errands, item: what it takes along, already out of the bag
  send(p, e, item) {
    const l = this.l, h = this.H.h, t = l.town(e.to); if (!t || p.fly || !carries(p.s) || !light(item) || (e.k === 'mission' && (inPerson(e.o) || ITEMS[item].v < (e.o.worth || 0)))) return null; const d = hoursFor(h, t), y = l.year; delete p.wait; delete p.barn;
    p.fly = { to: t.id, k: e.k, item, n: e.k === 'order' ? e.o.n : 1, y0: r5(y), y1: r5(y + d * HOUR), y2: r5(y + (d * 2 + STOP) * HOUR), x: Math.round(h.x), z: Math.round(h.z), ...(e.who ? { who: { key: e.who.key, name: e.who.name, job: e.who.job || '' } } : {}), ...(e.o ? { id: e.o.id } : {}) }; if (e.o) e.o.sent = { by: 'bird', y0: p.fly.y0, y1: p.fly.y1, y2: p.fly.y2, fee: 0 };
    const a = this.H.keep.body(p); if (a) { this._drop(a, false); if (a.post) this.H.keep.post(p, a, null); a.held = true; a.hide = false; const x = t.x - a.x, z = t.z - a.z, n = Math.hypot(x, z) || 1; this.off.push({ a, t: 0, f: [x / n, z / n] }); } this.H.L.fx.emit('leaf', h.x, h.y + 1.5, h.z, 4, { spread: 0.3, speed: 1, col: [240, 236, 226] }); this.H.app.sound.call(this.H.L._voice(SPECIES[p.s]), 0.12); this.H.app.changed(); return p.fly;
  }
  // Once a second: who has arrived, and who is back?
  second() {
    const H = this.H, l = this.l, m = H.m, y = l.year; for (const p of m.pets) {
      const f = p.fly; if (!f) continue; const t = l.town(f.to), n = t ? t.name : 'a town that is no more'; if (!f.got && !f.back && y >= f.y1) { this._hand(p, f, t); H.app.changed(); }
      if (y < f.y2) continue; delete p.fly; if (f.back) m.add(f.item, f.n); if (f.pay) m.gold += f.pay; if (!H.r.visit.on) { const a = H._bring(p); if (a) { const s = Math.atan2((t || H.h).x - H.h.x, (t || H.h).z - H.h.z) || 0; Object.assign(a, { x: H.h.x + Math.sin(s) * 22, z: H.h.z + Math.cos(s) * 22, wing: 'fly', air: 1, vy: 0, alt: 10, hx: 1e9 }); a.y = Math.max(H.h.y, H.w.sample(a.x, a.z, 1).h) + 9; } }
      H.app.sound.play('leaf', 0.6); const v = f.k === 'gift' ? giftOf({ job: f.who.job }, f.item) : 0; H.say(f.back ? `${p.n} is back, and still has the ${low(f.item)}. Nobody in ${n} could take it.` : f.k === 'gift' ? `${p.n} is back. ${v > 18 ? `${f.who.name} in ${n} did not know what to say, and wrote exactly that.` : v > 7 ? `${f.who.name} in ${n} asks how you knew.` : `${f.who.name} in ${n} thanks you for thinking of them.`}` : f.k === 'mission' ? `${p.n} is back from ${n}, with a seal on the letter and ${f.pay} coins.` : `${p.n} is back from ${n}, with ${f.pay} coins.`, true); H.hud.fresh(); H.app.changed();
    }
  }
  _hand(p, f, t) {
    const H = this.H, l = this.l, m = H.m, w = f.id && this.order(f.id), no = () => { f.back = 1; if (w) delete w.o.sent; }; if (!t) { no(); return; }
    if (f.k === 'gift') { if (H.S.parcels._hand({ to: f.to, for: 'gift', who: f.who, goods: [[f.item, 1]], by: m.uid }, m)) f.got = 1; else no(); return; } if (!w) { f.back = 1; return; } const { q, o } = w;
    if (f.k === 'mission') { if (!alive(l, o)) { no(); return; } present(l, o, f.item); f.pay = o.pay; if (m.deeds) m.deeds[o.a] = (m.deeds[o.a] || 0) + 6; const k = l.realm(o.b); if (k && k.rule) m.bond(`t${t.id}.0`, 6); H.learn('speech', 6); } else { const own = l.town(q.town); if (own && l.atWar(t.k, own.k)) { no(); return; } f.pay = Math.max(1, Math.round(o.pay * (f.y1 > o.due ? 0.75 : 1))); m.bond(o.who.key, 4); } H.S.shops.done(q, o, false, f.y1); q.sum = (q.sum || 0) + f.pay; f.got = 1;
  }
  // ---- on the shoulder
  _may() { const H = this.H, h = H.h, V = H.r.visit; return !!h && !V.on && !V.next && !H.mount && !h.boat && !H.dragon.on && !H.arms.on && !H.dying && !H.asleep && h.mode === 'walk'; }
  _drop(a, up = true) { const i = this.on.findIndex((q) => q && q.a === a); if (i >= 0) this.on[i] = null; if (!a.onto) return; a.onto = false; a.held = false; a.hide = false; a.size = a.full || 1; a.vy = 0; a.slot = null; a.hx = 1e9; if (this.H.h && this.H.h.mode === 'fly') { a.wing = 'fly'; a.air = 1; a.vy = 2; } else if (up) leap(this.H.L.crowd, a, SPECIES[a.spec]); else { a.wing = 'fly'; a.air = 1; } }
  _fit(a) { const p = a.pet; return !!p && carries(a.spec) && !p.fly && !this.H.keep.staying(p) && !a.dead && !a.gone && !a.foe && !(a.hate > 0) && !(a.fear > 0) && !a.game && !a.lies && !a.cave; }
  update(dt) {
    const H = this.H, r = H.r, h = H.h; if (!h) return; for (const o of this.off.slice()) { /* on its way: up, and off over the roofs */ const { a } = o; o.t += dt; if (a.gone || o.t > 7) { H.L.crowd.dismiss(a); H.hosts = H.hosts.filter((q) => q !== a); this.off.splice(this.off.indexOf(o), 1); continue; } const v = Math.min(12, 2 + o.t * 4), Y = Math.atan2(-o.f[0], o.f[1]); a.x += o.f[0] * v * dt; a.z += o.f[1] * v * dt; a.y += Math.min(4.5, 1.2 + o.t * 2) * dt; a.yaw += Math.atan2(Math.sin(Y - a.yaw), Math.cos(Y - a.yaw)) * Math.min(1, dt * 5); a.wing = 'fly'; a.air = 1; a.flap = 1; a.feet = 0; a.sp = v; a.pitch = -0.3; a.hy = a.y; a.fade = 1; a.a += dt; }
    const may = this._may(); for (const q of this.on) if (q && (!may || !this._fit(q.a) || !H.hosts.includes(q.a))) this._drop(q.a);
    if (may) for (let i = 0; i < 2; i++) { if (this.on[i]) continue; const a = H.hosts.find((e) => this._fit(e) && !e.onto && (e.wing === 'sit' || e.wing === 'fly') && !(e.shy > 0) && Math.hypot(e.x - h.x, e.z - h.z) < 12 && Math.abs(e.y - h.y) < 14); if (!a) break; a.full = a.full && a.onto ? a.full : a.size || 1; a.onto = true; a.held = true; a.slot = null; this.on[i] = { a, k: 0 }; }
    const y = r.body.yaw, f = [-Math.sin(y), Math.cos(y)], s = [Math.cos(y), Math.sin(y)], B = (r.body.dress && r.body.dress.size) || 1, run = clamp((h.speed - 2) / 5, 0, 1); this.on.forEach((q, i) => {
      if (!q) return; const { a } = q, S = SPECIES[a.spec], e = i ? -1 : 1, bob = 0.035 * run * Math.abs(Math.sin(h.t * 11)), X = h.x + (s[0] * e * 0.2 + f[0] * (0.02 + 0.16 * run)) * B, Z = h.z + (s[1] * e * 0.2 + f[1] * (0.02 + 0.16 * run)) * B, Y = h.y + (1.49 - 0.07 * run + bob) * B, d = Math.hypot(X - a.x, Y - a.y, Z - a.z); a.a += dt; a.fade = 1; a.run = 0; a.act = ''; const small = Math.min(1, TALL / (S.big * (a.full || 1)));
      if (!q.sat) { const v = Math.max(5, h.speed * 1.3 + 3) * dt, g = Math.min(1, v / Math.max(d, 1e-3)); a.x += (X - a.x) * g; a.y += (Y - a.y) * g; a.z += (Z - a.z) * g; if (d > 0.3) a.yaw = Math.atan2(-(X - a.x), Z - a.z) || a.yaw; a.wing = 'fly'; a.air = 1; a.flap = 1; a.feet = clamp(1.6 - d, 0, 1); a.sp = 3; a.size = (a.full || 1) * (small + (1 - small) * clamp(d / 5, 0, 1)); if (d < 0.12) { q.sat = true; H.app.sound.play('leaf', 0.25); } } else { a.x = X; a.y = Y; a.z = Z; a.wing = 'sit'; a.air = 0; a.flap = run > 0.6 && Math.sin(h.t * 1.7 + a.seed * 9) > 0.93 ? 0.7 : 0; a.spread = a.flap; a.feet = 0; a.sp = 0; a.pitch = 0; a.roll = 0; a.tuck = 0; a.yaw = y; a.gaze = 0.9 * Math.sin(h.t * 0.6 + a.seed * 7) * (Math.sin(h.t * 0.23 + a.seed) > 0 ? 1 : 0.2); a.size = (a.full || 1) * small; }
      a.hy = a.y; a.hide = r.first && !!q.sat;
    });
  }
  // In words, for the list of animals.
  words(p) { const f = p.fly; if (!f) return ''; const t = this.l.town(f.to), n = Math.max(1, Math.round((f.y2 - this.l.year) * HOURS)); return `${this.l.year < f.y1 ? `On the wing to ${t ? t.name : 'nowhere'}` : 'On the way home'} with ${f.got ? 'an answer' : `a letter and ${f.n > 1 ? `${f.n} × ` : ''}${low(f.item)}`}, back in ${n} ${n === 1 ? 'hour' : 'hours'}`; }
}
