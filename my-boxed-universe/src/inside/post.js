// Letters and parcels of a workshop. Whoever has a name gets letters from towns further and further away. They travel: a
// courier of the town they come from (life/couriers.js) rides the road with every one of them, and what is ordered goes back
// in the hands of the player, of a courier who is asked for it in the town hall, or on one of the caravans that go round
// (life/caravans.js) and are given it while they rest in a town. The pay comes back in a letter. Rules only; the box at the door and the paper are drawn elsewhere (render/things.js,
// ui/letters.js), and those on the road are people of the crowd (life/crowd.js).
//   q.mail: [{ id, k: 'order' | 'paid', from: town, who: { key, name }, s: sent, y: when it is in the box, in: it is there,
//     read, item, n, pay, h, ruler, late, ride: who brings it, job: walls or words that are asked for, see _special in shops.js }]
//   an order from afar: { ...order, far: town, sent: { by, y0, y1, y2, fee, rob, van: the caravan that has it,
//     ride: the courier who has it, from: the town where it was given to them } }
import { ITEMS } from '../mortal/items.js';
import { MISSIONS } from '../mortal/envoy.js';
import { HOURS_PER_YEAR, ERAS } from '../life/eras.js';
import { social, raceOf } from '../life/races.js';
import { personName } from '../life/names.js';
import { PACE, WINGS, quick, measured, priceOf, routeOf, hoursOf, couriersIn, freeOf, backIn, ride, riderOf, turnBack } from '../life/couriers.js';
import { vans, hoursTo, entrust, find, forget, wayOf, bound, REST } from '../life/caravans.js';
import { Rng, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const BOX = 7, REACH = [1.5, 2.4, 3.8, 6, 99]; // letters in one box; how far away one is heard of, by grade, in distances between towns
export { PACE, WINGS };
const LEAVE = 12, WARY = 72, NEAR = 45, r4 = (v) => Math.round(v * 1e4) / 1e4, fin = Number.isFinite, HOUR = 1 / HOURS_PER_YEAR;
const idOf = (s) => 1e7 + ((seedFrom(s) >>> 0) % 9e6);
// Letters in a day, by renown. Nobody writes to somebody they have never heard of.
export const lettersOf = (fame) => (fame < 8 ? 0 : 0.35 + fame / 24);
export class Post {
  constructor(shops) { this.S = shops; this.ways = new Map(); this.out = []; this.kept = new Map(); this.camps = null; }
  get l() { return this.S.life; }
  // ---- the way to another town: { p: path, len, cum } or null when nobody can get there
  way(q, id) {
    const key = `${q.town}|${id}`; let w = this.ways.get(key); if (w !== undefined) return w; const l = this.l, a = l.town(q.town), b = l.town(id); if (!a || !b) return null; const air = !!raceOf(a.cul).fly, p = air ? [a.x, a.z, b.x, b.z] : l.way(a, b, ERAS[this.S.era(q)].boats); w = p && p.length >= 4 ? { ...measured(p), ...(air ? { air } : {}) } : null; if (this.ways.size > 60) this.ways.clear(); this.ways.set(key, w); return w;
  }
  hours(q, id, by) { const w = this.way(q, id); return w ? Math.max(0.5, w.len / (w.air ? WINGS[by] : PACE[by] * quick(this.S.era(q)))) : Infinity; }
  fee(q, id, by) { const w = this.way(q, id); return priceOf(w ? w.len : 0, by); }
  // Bandits who sit by that road, or null.
  danger(q, id, w = this.way(q, id)) { if (!w || w.air || !this.camps) return null; for (const c of this.camps()) for (let i = 0; i < w.p.length - 2; i += 2) { const ax = w.p[i], az = w.p[i + 1], dx = w.p[i + 2] - ax, dz = w.p[i + 3] - az, k = clamp(((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(ax + dx * k - c.x, az + dz * k - c.z) < NEAR) return { camp: c, at: (w.cum[i / 2] + Math.hypot(dx, dz) * k) / w.len }; } return null; }
  // ---- caravans. Those that rest in a town just now, and the one that will come next: { u, h: hours until it is here }
  resting(id) { return vans(this.l).filter((u) => u.state === 'rest' && u.from === id); }
  coming(id) { let best = null; for (const u of vans(this.l)) { const b = bound(this.l, u); if (!b || b.id !== id) continue; const h = hoursTo(this.l, u, id); if (h !== null && (!best || h < best.h)) best = { u, h }; } return best; }
  // What a caravan that rests says about a parcel for a town: { by, fee, h, van, camp, no }
  offer(u, id) {
    const l = this.l, t = l.town(id), a = l.town(u.from), war = !!(t && l.realm(u.k) && l.atWar(u.k, t.k)), h = t && !war && u.state === 'rest' && a !== t ? hoursTo(l, u, id) : null; if (h === null) return { by: 'caravan', van: u.id, no: !t ? 'gone' : war ? 'war' : 'way' }; const p = wayOf(l, u, a, t), w = p && measured(p), d = w && this.danger(null, id, w), fee = priceOf(w ? w.len : 0, 'caravan'); return { by: 'caravan', van: u.id, fee: (u.route || []).includes(id) ? Math.max(1, Math.round(fee / 2)) : fee, h, no: '', camp: d ? d.camp : null, at: d ? d.at : 0 };
  }
  // ---- couriers of a town. What they say about a parcel for another one: { by, fee, h, back: hours until one of them is here again, camp, at, no }
  quote(t, id) {
    const l = this.l, b = l.town(id), war = !!(b && l.atWar(b.k, t.k)), w = b && b !== t && !war ? routeOf(l, t, b) : null, n = couriersIn(l, t), F = n ? freeOf(l, t) : [], d = w && this.danger(null, id, w); return { by: 'courier', fee: w ? priceOf(w.len, 'courier') : 0, h: hoursOf(l, t, w), back: n && !F.length ? backIn(l, t) : 0, no: !b ? 'gone' : b === t ? 'here' : war ? 'war' : !w ? 'way' : !n ? 'nobody' : !F.length ? 'away' : '', camp: d ? d.camp : null, at: d ? d.at : 0 };
  }
  // One of them gets on the horse. Returns what is written on the parcel, or null.
  ride(t, id) { const l = this.l, c = this.quote(t, id), r = c.no ? null : ride(l, t, l.town(id), { mine: true }); return r ? { by: 'courier', ride: r.id, from: t.id, y0: r.y0, y1: r.y1, y2: r.y2, fee: c.fee, ...(c.camp && this.S.rnd() < 0.3 ? { rob: r4(clamp(c.at, 0.05, 0.95)) } : {}) } : null; }
  // What can be done with a parcel for a town: [{ by, fee, h: hours until it is there, no: why not }]. A village whose people
  // fly has carriers of its own; everywhere else it takes a caravan that rests in the town of the workshop.
  choices(q, id) {
    const l = this.l, t = l.town(id), own = l.town(q.town), war = !!(t && own && l.atWar(t.k, own.k)), way = t && this.way(q, id), d = way && !war ? this.danger(q, id) : null, y = l.year; return ['courier', 'caravan'].map((by) => { if (by === 'courier' && own && !raceOf(own.cul).fly) return this.quote(own, id); if (by === 'caravan' && !(way && way.air)) return this.resting(q.town).map((u) => this.offer(u, id)).filter((c) => !c.no).sort((a, b) => a.h - b.h)[0] || { by, no: !t ? 'gone' : war ? 'war' : 'none' }; const wait = by === 'caravan' ? (this.next(y) - y) * HOURS_PER_YEAR : 0, mates = by === 'caravan' && q.orders.some((o) => o.far === id && o.sent && o.sent.by === 'caravan' && o.sent.y0 > y); return { by, fee: mates ? Math.max(1, Math.round(this.fee(q, id, by) / 2)) : this.fee(q, id, by), h: way ? wait + this.hours(q, id, by) : Infinity, no: !t ? 'gone' : war ? 'war' : !way ? 'way' : '', camp: d ? d.camp : null }; });
  }
  // The carriers of those who fly leave every eight hours, and take along whatever goes to the same town.
  next(y) { const n = Math.ceil(y * LEAVE + 0.04) / LEAVE; return n; }
  // u: the caravan that is asked, or the town whose couriers are, when it is not the one of the workshop
  send(q, o, by, u = null) {
    const own = by === 'courier' ? u || this.l.town(q.town) : null; if (own && !raceOf(own.cul).fly) { const s = o.sent ? null : this.ride(own, o.far); if (s) o.sent = s; return s; } const c = u ? this.offer(u, o.far) : this.choices(q, o.far).find((e) => e.by === by); if (!c || c.no || o.sent) return null; const y = this.l.year; if (c.van !== undefined) { const van = u || vans(this.l).find((e) => e.id === c.van), h = entrust(this.l, van, o.id, o.far); if (h === null) return null; const go = (REST - van.t) / h; o.sent = { by, van: van.id, y0: r4(y), y1: r4(y + h * HOUR), y2: r4(y + h * HOUR * 1.5), fee: c.fee, ...(c.camp && this.S.rnd() < 0.16 ? { rob: r4(clamp(go + (1 - go) * c.at, go + 0.02, 0.97)) } : {}) }; return o.sent; } const y0 = by === 'caravan' ? this.next(y) : y, y1 = y0 + this.hours(q, o.far, by) * HOUR, d = this.danger(q, o.far); o.sent = { by, y0: r4(y0), y1: r4(y1), y2: r4(y1 + (y1 - y0)), fee: c.fee, ...(d && this.S.rnd() < (by === 'courier' ? 0.3 : 0.16) ? { rob: r4(clamp(d.at, 0.05, 0.95)) } : {}) }; return o.sent;
  }
  // ---- letters
  // Who could write: towns within reach where nobody is an enemy, near ones more often.
  senders(q) { const l = this.l, own = l.town(q.town), far = l.minDist * REACH[this.S.grade(q)] * (own && raceOf(own.cul).fly ? 1.7 : 1); return own ? l.towns.filter((t) => t !== own && social(t.cul) && t.pop >= 8 && !l.atWar(t.k, own.k) && Math.hypot(t.x - own.x, t.z - own.z) < far) : []; }
  write(q, craft) {
    const l = this.l, S = this.S, R = S.rnd, own = l.town(q.town), L = this.senders(q); if (!L.length || !S.who) return null; const w = L.map((t) => 1 / (0.4 + Math.hypot(t.x - own.x, t.z - own.z) / l.minDist)); let r = w.reduce((a, b) => a + b, 0) * R(), t = L[0]; for (let i = 0; i < L.length; i++) { r -= w[i]; if (r <= 0) { t = L[i]; break; } } const way = this.way(q, t.id); if (!way) return null; const post = (e) => { const r = way.air ? null : ride(l, t, own, { mine: true }); if (r) { e.ride = r.id; e.y = r.y1; } q.mail.push(e); return e; }; /* when all of them are on the road somebody else is found */
    const k = l.realm(t.k), crown = k && k.capital === t.id && q.fame >= 60 && R() < 0.3, p = crown ? { key: `t${t.id}.0`, name: k.rule.name } : S.who(t, 14); if (!p) return null; const hr = this.hours(q, t.id, 'courier'), date = { id: `m${Math.floor(l.year * 1000)}-${Math.floor(R() * 1e6)}`, k: 'order', from: t.id, who: { key: p.key, name: p.name }, s: r4(l.year), y: r4(l.year + hr * HOUR) };
    if (q.trade === 'builder' || q.trade === 'diplomat') { const J = q.trade === 'builder' ? S._special(q, p, t) : this._words(q, t); if (J) { const e = { ...date, item: J.item, n: 1, pay: Math.round(J.pay * (q.trade === 'builder' ? 1.25 : 1)), h: Math.ceil(J.h + hr * 2), job: J, ...(crown || J.k === 'mission' ? { ruler: 1 } : {}) }; if (J.k === 'mission') e.who = { key: `t${t.id}.0`, name: k.rule.name }; return post(e); } if (q.trade === 'builder') return null; }
    const o = this.S.wishOf(q, craft, crown ? 3 : 1.6, crown ? 1 : R()); if (!o) return null; const far = 1 + Math.min(0.7, way.len / 3600), v = S.worth(o.item) * o.n, e = { ...date, item: o.item, n: o.n, ...(o.big ? { big: 1 } : {}), pay: Math.max(6, Math.round(v * (1.55 + q.fame * 0.005) * far * (crown ? 1.35 : 1))), h: Math.ceil(this.hours(q, t.id, 'caravan') * 1.3 + (way.air ? 8 : 26) + [22, 36, 56][Math.floor(R() * 3)]), ...(crown ? { ruler: 1 } : {}) }; return post(e);
  }
  // Another realm would rather talk than frown, and writes to whoever is known for talking.
  _words(q, t) { const l = this.l, own = l.town(q.town), A = own && l.realm(own.k), B = l.realm(t.k); if (!A || !B || A === B || [...q.orders, ...q.mail.map((e) => e.job || {})].some((o) => o.b === B.id)) return null; const e = l.tie(A.id, B.id); if (e.ally) return null; const m = e.war ? 'peace' : 'pact'; return { k: 'mission', m, a: A.id, b: B.id, far: B.capital, faith: 18, item: MISSIONS[m].icon, pay: Math.round(MISSIONS[m].pay * 1.3), h: 72 }; }
  // Those in the box, unread ones first.
  box(q) { return q.mail.filter((e) => e.in).sort((a, b) => (a.read ? 1 : 0) - (b.read ? 1 : 0) || b.y - a.y); }
  flag(q) { return q.mail.some((e) => e.in && !e.read); }
  accept(q, e) { q.mail = q.mail.filter((x) => x !== e); const o = { ...(e.job || {}), id: e.id, item: e.item, n: e.n, pay: e.pay, h: e.h, who: e.who, y: e.y, far: e.job && e.job.k === 'mission' ? e.job.far : e.from, ...(e.big ? { big: 1, got: 0 } : {}), ...(e.ruler ? { ruler: 1 } : {}) }; return this.S.take(q, o); }
  drop(q, e) { q.mail = q.mail.filter((x) => x !== e); }
  // The coins out of a letter.
  cash(q, e) { if (e.k !== 'paid') return 0; this.drop(q, e); q.sum += e.pay; return e.pay; }
  // What goes on while time passes. h: hours. Returns [{ k: 'letter' | 'brought' | 'robbed' | 'back', ... }]
  run(q, h, craft) {
    const l = this.l, y = l.year, ev = []; if (!q.mail) q.mail = [];
    for (const o of q.orders.slice()) {
      const s = o.sent; if (!s) continue; if (s.van !== undefined && !this._cart(q, o, s, y, ev)) continue; const u = this.kept.get(o.id), r = riderOf(l, s.ride); if ((u && u.lost) || (r && r.lost && r.lost < s.y1)) { delete o.sent; this.kept.delete(o.id); ev.push({ k: 'robbed', o, by: 'road' }); continue; } if (s.rob && y >= s.y0 + (s.y1 - s.y0) * s.rob) { delete o.sent; if (r) turnBack(l, r); ev.push({ k: 'robbed', o, by: 'bandits' }); continue; } if (y < s.y1 && !(r && r.halt && r.y1 < s.y1)) continue; const t = l.town(o.far), own = l.town(q.town);
      if (!t || !own || l.atWar(t.k, own.k)) { q.orders = q.orders.filter((e) => e !== o); this.S.keep(q, o.item, o.n); ev.push({ k: 'back', o, gone: !t }); continue; } const late = s.y1 > o.due, back = s.ride !== undefined && s.from === q.town; /* the one who brought it brings the coins; else somebody rides over */ this.S.done(q, o, false, s.y1); q.mail.push({ id: `${o.id}p`, k: 'paid', from: o.far, who: o.who, s: s.y1, y: back || s.ride === undefined ? s.y2 : r4(s.y1 + this.hours(q, o.far, 'courier') * HOUR), ...(back ? { ride: s.ride } : {}), item: o.item, n: o.n, pay: Math.max(1, Math.round(o.pay * (late ? 0.75 : 1))), ...(late ? { late: 1 } : {}), ...(o.ruler ? { ruler: 1 } : {}) }); ev.push({ k: 'brought', o, late });
    }
    for (const e of q.mail.slice()) { if (e.k === 'order' && !e.in && e.ride !== undefined) { const r = riderOf(l, e.ride); if (r && r.lost && r.lost < e.y) { this.drop(q, e); continue; } } if (!e.in && y >= e.y) { e.in = 1; if (e.k === 'paid' && q.help) { q.till += this.cash(q, e); ev.push({ k: 'paid', e }); } else ev.push({ k: 'letter', e }); } if (e.k === 'order' && y - e.y > WARY * HOUR) this.drop(q, e); }
    const rate = lettersOf(q.fame) / 24; if (rate > 0) for (let left = Math.min(h, 24 * 6); left > 0; left -= 6) if (q.mail.filter((e) => e.k === 'order').length < Math.min(BOX - 1, 2 + this.S.grade(q)) && this.S.rnd() < 1 - Math.exp(-rate * Math.min(6, left))) this.write(q, craft); return ev;
  }
  // A parcel on a real cart. Returns true when it has been handed over, or cannot be any more; s.y1 is then when.
  _cart(q, o, s, y, ev) {
    const l = this.l, f = find(l, o.id), t = l.town(o.far), own = l.town(q.town), lost = (by) => { forget(l, o.id); delete o.sent; ev.push({ k: 'robbed', o, by }); return false; }; if (!f) return lost('road'); if (f.y === undefined) { if (!t || !own || l.atWar(t.k, own.k)) { forget(l, o.id); s.y1 = y; return true; } if (s.rob && y >= s.y0 + (s.y1 - s.y0) * s.rob) return lost('bandits'); if (f.u.state === 'broken' && s.snag !== f.u.nth) { s.snag = f.u.nth; ev.push({ k: 'snag', o, h: Math.max(1, Math.round(f.u.snag ? f.u.snag[1] - f.u.t : 1)) }); } return false; }
    forget(l, o.id); delete s.rob; s.y1 = f.y; const h = this.hours(q, o.far, 'courier'); s.y2 = f.y + (fin(h) ? h : 24) * HOUR; return true;
  }
  // ---- those on the road just now. They are nobody's army: the crowd shows them, the simulation does not know them.
  _on(id, way, kind, f, back, o) {
    let u = this.kept.get(id); if (!u) { const n = idOf(id); this.kept.set(id, (u = { id: n, post: true, kind, state: 'march', n: kind === 'caravan' ? 3 : 1, name: personName(o.cul, new Rng(n)), ...(way.air ? { air: true } : {}), ...o })); } if (u.back !== back) { u.back = back; let p = way.p; if (back) { p = []; for (let i = way.p.length - 2; i >= 0; i -= 2) p.push(way.p[i], way.p[i + 1]); } u.path = p; } const p = u.path, d = clamp(f, 0, 1) * way.len; let i = 0, at = 0; for (; i < p.length / 2 - 2; i++) { const s = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); if (at + s >= d) break; at += s; }
    const s = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]) || 1, k = clamp((d - at) / s, 0, 1); u.leg = i; u.d = d - at; u.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k; u.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k; const l = this.l; u.sea = !way.air && l.land.wet[l.land.cellOf(u.x, u.z)] === 2 && !(l.decks && l.decks.at(u.x, u.z) !== null); u.seen = true; return u;
  }
  // Puts everybody where they are at this moment. Called for every picture; a dozen people at the most.
  frame() {
    const l = this.l, L = this.S.list; if (!l || !L.length) { if (this.out.length) this.out = []; if (this.kept.size) this.kept.clear(); return this.out; } const y = l.year, out = [], put = (q, id, to, kind, f, back) => { const w = this.way(q, to), t = l.town(q.town); if (!w || !t || out.length > 14) return; const u = this._on(id, w, kind, f, back, { k: t.k, cul: t.cul, from: q.town, to, of: q }); if (!u.lost) out.push(u); }; for (const u of this.kept.values()) u.seen = false;
    for (const q of L) {
      const vans = new Set(); for (const o of q.orders) { const s = o.sent; if (!s || s.van !== undefined || s.ride !== undefined || y < s.y0 || y >= s.y1) continue; if (s.by === 'caravan') { const id = `v${q.town}|${o.far}|${s.y0}`; if (vans.has(id)) continue; vans.add(id); put(q, id, o.far, 'caravan', (y - s.y0) / (s.y1 - s.y0), false); } else put(q, o.id, o.far, 'courier', (y - s.y0) / (s.y1 - s.y0), false); }
      for (const e of q.mail || []) if (!e.in && e.ride === undefined && y >= e.s) put(q, e.id, e.from, 'courier', (y - e.s) / Math.max(1e-6, e.y - e.s), true); for (const v of q.vans || []) { if (y < v.y0 || y >= v.y2) continue; const back = y >= v.y1; put(q, v.id, v.to, 'caravan', back ? (y - v.y1) / (v.y2 - v.y1) : (y - v.y0) / (v.y1 - v.y0), back); }
    } for (const [k, u] of this.kept) if (!u.seen && !u.lost) this.kept.delete(k); this.out = out; return out;
  }
}
const n = (v, a, b, d = 0) => (fin(v) ? clamp(v, a, b) : d);
export const cleanSent = (s) => (s && typeof s === 'object' && PACE[s.by] && [s.y0, s.y1, s.y2].every(fin) && s.y1 > s.y0 ? { by: s.by, y0: s.y0, y1: s.y1, y2: s.y2, fee: n(s.fee, 0, 1e4), ...(fin(s.rob) ? { rob: clamp(s.rob, 0, 1) } : {}), ...(fin(s.van) ? { van: s.van, ...(fin(s.snag) ? { snag: s.snag } : {}) } : {}), ...(fin(s.ride) ? { ride: s.ride, ...(fin(s.from) ? { from: s.from } : {}) } : {}) } : null);
// special: puts right what a letter asks for when that is no thing (shops.js)
export const cleanMail = (l, special) => (Array.isArray(l) ? l : []).filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && ['order', 'paid'].includes(e.k) && ITEMS[e.item] && [e.from, e.s, e.y, e.pay, e.n].every(fin) && e.who && typeof e.who.name === 'string').slice(0, BOX + 14).map((e) => ({ id: e.id.slice(0, 40), k: e.k, from: e.from, who: { key: String(e.who.key || '').slice(0, 40), name: e.who.name.slice(0, 40) }, s: e.s, y: e.y, item: e.item, n: Math.floor(n(e.n, 1, 99, 1)), pay: Math.round(n(e.pay, 1, 1e5, 1)), ...(fin(e.h) ? { h: n(e.h, 1, 500, 24) } : {}), ...(e.job && special(e.job) ? { job: { ...special(e.job), item: ITEMS[e.job.item] ? e.job.item : e.item, ...(fin(e.job.far) ? { far: e.job.far } : {}) } } : {}), ...(e.big ? { big: 1 } : {}), ...(e.ruler ? { ruler: 1 } : {}), ...(e.late ? { late: 1 } : {}), ...(fin(e.ride) ? { ride: e.ride } : {}), ...(e.in ? { in: 1 } : {}), ...(e.read ? { read: 1 } : {}) }));
