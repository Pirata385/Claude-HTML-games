// What the player sends by courier that nobody has ordered: a gift for somebody they know in another town, or things for a
// house or a workshop of their own there. The courier is a real one (life/couriers.js) and brings back the answer, so that
// nobody knows how it went before they are home again. Orders of a workshop go the same way, see inside/post.js. Rules only.
//   book.parcels: [{ id, from: town, to: town, for: 'gift' | 'home' | 'shop', who: { key, name, job }, goods: [[id, n]],
//     sent: { by, ride, from, y0, y1, y2, fee, rob }, got: it was handed over, back: nobody could take it,
//     here: it lies in the room of the couriers of `from` again and wants to be fetched }]
import { ITEMS } from './items.js';
import { giftOf } from './talk.js';
import { riderOf, turnBack } from '../life/couriers.js';
import { cleanSent } from '../inside/post.js';
export const HELD = 24, LOAD = 60; // parcels that are remembered at once, and how many things one horse carries
const fin = Number.isFinite, merge = (a, b) => { const m = new Map(a); for (const [id, n] of b) m.set(id, (m.get(id) || 0) + n); return [...m]; };
export class Parcels {
  // lives(key, town): is somebody still there? Set by mortal/stead.js
  constructor(book, life, homes, shops) { this.book = book; this.life = life; this.homes = homes; this.shops = shops; this.lives = () => true; if (!Array.isArray(book.parcels)) book.parcels = []; }
  get list() { return this.book.parcels; }
  // Where the player has somebody or something: [{ for, to, name, who, tie }]. from: the town where they stand
  addresses(m, from) {
    const l = this.life, o = []; for (const h of this.homes.list) { const t = l.town(h.town), b = this.homes.building(h); if (t && t.id !== from && h.l > 0 && b && b.p >= 0) o.push({ for: 'home', to: t.id, name: `Your house in ${t.name}` }); } for (const q of this.shops.list) { const t = l.town(q.town); if (t && t.id !== from && q.l > 0) o.push({ for: 'shop', to: t.id, name: `${q.name} in ${t.name}` }); }
    const P = []; for (const [key, e] of Object.entries(m.ties)) { const w = e.who, t = w && l.town(w.town); if (!t || t.id === from || key === m.friend || !w.name || this.list.some((p) => p.for === 'gift' && !p.here && p.who.key === key) || !this.lives(key, w)) continue; P.push({ for: 'gift', to: t.id, name: `${w.name} in ${t.name}`, who: { key, name: w.name, job: w.job || '' }, tie: e.v }); } return [...o, ...P.sort((a, b) => b.tie - a.tie)];
  }
  // a: one of the addresses. goods: [[id, n]], already out of the bag. by: whose life it is. Returns the parcel, or null when
  // nobody can go.
  send(t, a, goods, by = 0) { if (goods.reduce((s, e) => s + e[1], 0) > LOAD || this.list.length >= HELD || !goods.length || (a.for === 'gift' && (goods.length > 1 || goods[0][1] !== 1))) return null; const s = this.shops.post.ride(t, a.to); if (!s) return null; const p = { id: `p${s.ride}`, from: t.id, to: a.to, for: a.for, ...(a.who ? { who: { ...a.who } } : {}), goods: goods.map((e) => [e[0], e[1]]), sent: s, ...(by ? { by } : {}) }; this.list.push(p); return p; }
  // What lies in the room of the couriers of a town again.
  held(t) { return this.list.filter((p) => p.here && p.from === t.id); }
  drop(p) { this.book.parcels = this.list.filter((q) => q !== p); }
  _hand(p, m) {
    const l = this.life, t = l.town(p.to), a = l.town(p.from); if (!t || (a && l.atWar(a.k, t.k))) return false; if (p.for === 'gift') { if (!m || !this.lives(p.who.key, { ...p.who, town: p.to })) return false; if (!p.by || p.by === m.uid) m.bond(p.who.key, giftOf({ job: p.who.job }, p.goods[0][0])); return true; }
    if (p.for === 'home') { const h = this.homes.list.find((q) => q.town === p.to && q.l > 0); if (!h) return false; h.left = merge(h.left || [], p.goods); return true; } const q = this.shops.list.find((e) => e.town === p.to && e.l > 0); if (!q) return false; for (const [id, n] of p.goods) this.shops.keep(q, id, n); return true;
  }
  // Once a second. Returns [{ k: 'handed' | 'given' | 'back' | 'robbed', p, by }]
  run(m) {
    const l = this.life, y = l.year, ev = []; for (const p of this.list.slice()) {
      const s = p.sent; if (p.here) continue; if (!l.town(p.from)) { this.drop(p); if (!p.got) ev.push({ k: 'robbed', p, by: 'road' }); continue; } const r = riderOf(l, s.ride); if (!p.got && !p.back) {
        if (r && r.lost && r.lost < s.y1) { this.drop(p); ev.push({ k: 'robbed', p, by: 'road' }); continue; } if (s.rob && y >= s.y0 + (s.y1 - s.y0) * s.rob) { turnBack(l, r); this.drop(p); ev.push({ k: 'robbed', p, by: 'bandits' }); continue; }
        if (r && r.halt && r.y1 < s.y1) { p.back = 1; s.y2 = r.y2; } /* the town they were going to is no more */ else if (y >= s.y1) { if (this._hand(p, m)) { p.got = 1; ev.push({ k: 'handed', p }); } else p.back = 1; } }
      if ((p.got || p.back) && y >= s.y2) { if (p.got) { this.drop(p); ev.push({ k: 'given', p }); } else { p.here = 1; ev.push({ k: 'back', p }); } } } return ev;
  }
}
export function cleanParcels(l) {
  const o = []; for (const p of Array.isArray(l) ? l : []) { if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !fin(p.from) || !fin(p.to) || !['gift', 'home', 'shop'].includes(p.for) || o.length >= HELD) continue; const sent = cleanSent(p.sent), goods = (Array.isArray(p.goods) ? p.goods : []).filter((e) => Array.isArray(e) && ITEMS[e[0]] && fin(e[1]) && e[1] >= 1).slice(0, LOAD).map((e) => [e[0], Math.min(LOAD, Math.floor(e[1]))]); if (!sent || !goods.length || (p.for === 'gift' && !(p.who && typeof p.who.key === 'string' && typeof p.who.name === 'string'))) continue;
    o.push({ id: p.id.slice(0, 40), from: p.from, to: p.to, for: p.for, ...(p.for === 'gift' ? { who: { key: p.who.key.slice(0, 40), name: p.who.name.slice(0, 40), job: String(p.who.job || '').slice(0, 20) } } : {}), goods, sent, ...(typeof p.by === 'string' || fin(p.by) ? { by: p.by } : {}), ...(p.got ? { got: 1 } : {}), ...(p.back ? { back: 1 } : {}), ...(p.here ? { here: 1 } : {}) }); } return o;
}
