// Workshops of the player: the land they stand on, what is on their racks, who buys it, what people order, and what is in
// the till. Kept on the page of the box beside the houses, so that a shop stays in the family. Rules only; the people who
// walk in while somebody watches are a matter of customers.js, and what one reads is one of ui/shop.js.
//   { town, s, x, z, r, trade, l: level, name, by: number of whoever opened it, goods: [[id, how many, price step]], box: { bag },
//     till, purse: what the town can still spend here, fame: 0..100, asks: [order], orders: [order], help, at: year, sum }
//   an order: { id, item, n, pay, due: year, who: { key, name }, ready, at: year when it is fetched, y }
import { CALLINGS, ORDER, asked, isWare, wanted } from '../mortal/callings.js';
import { ITEMS } from '../mortal/items.js';
import { isBook } from '../books/own.js';
import { HOURS_PER_YEAR } from '../life/eras.js';
import { planInside, open } from './plan.js';
import { assign, till, cleanFields } from '../mortal/fields.js';
import { KIT } from './kit.js';
import { hashInt } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const MOST = 3, RACK = 9; // shops in one box, kinds of goods on one rack
export const LEVELS = [null, { n: 'Workshop', need: { wood: 16, stone: 10 }, coins: 160, t: 'One room with a counter, one rack for nine kinds of goods, and your tools.' }, { n: 'Large workshop', need: { wood: 34, stone: 30, iron: 3 }, coins: 520, t: 'The shop in front with two racks, and a workroom of its own behind it.' }, { n: 'House of trade', need: { wood: 50, stone: 70, iron: 8, silver: 2 }, coins: 1500, t: 'Three racks, a workroom, a storeroom, and a bureau with a bed.' }];
export const TOP = LEVELS.length - 1;
// What one asks for a thing: [name, times its worth, how many of those who look at it buy it]
export const PRICES = [['Cheap', 0.8, 0.82], ['Fair', 1, 0.62], ['Dear', 1.3, 0.38], ['Steep', 1.7, 0.17]];
export const SHORT = 1.4; // what the town is short of is worth more
const BUNDLE = { arrow: 12, bullet: 12, shell: 8, powder: 4, paper: 3, bread: 2, soap: 2, stick: 6, wood: 4, coal: 6, wheat: 8, cabbage: 4, berries: 6, mushroom: 5, herb: 5, feather: 5, meat: 3, hide: 3 };
const TERMS = [24, 40, 60], ASKS = 3, r3 = (v) => Math.round(v * 1000) / 1000, fin = Number.isFinite;
export const worthOf = (id) => (isBook(id) ? 60 : ITEMS[id] ? ITEMS[id].v : 0);
export const priceOf = (id, step = 1, short = false) => Math.max(1, Math.round(worthOf(id) * PRICES[step][1] * (short ? SHORT : 1)));
// How well a shop is known, in words.
export const FAME = [[0, 'Unknown'], [15, 'Known'], [35, 'Respected'], [60, 'Famous'], [85, 'Renowned']], fameOf = (v) => FAME.reduce((a, q, i) => (v >= q[0] ? i : a), 0);
const grow = (q, d) => { q.fame = r3(clamp((q.fame || 0) + (d > 0 ? d * (1.15 - q.fame / 115) : d), 0, 100)); };
// Customers in an hour of the day, and coins the town leaves here in a day. how: 1 when the owner is there
export const flowOf = (q, t, how = 1) => (0.35 + Math.min(260, t.pop) / 110) * (0.6 + q.fame / 80) * how;
export const spendOf = (q, t, era) => (50 + Math.min(260, t.pop) * 1.2 + era * 55) * (1 + q.fame / 90);
const HOURS = 13; // that it is open in a day
// What stands in the rooms, after the racks and the counter. at: what the trade needs, the first two matter most
const wishes = (q) => { const at = CALLINGS[q.trade].at.map((k) => [k, 1, KIT[k].wall ? 'w' : 'c']), L = [['CHEST', 1, 'w'], ['SCONCE', 2, 'h'], ['BARREL', 1, 'f'], ['CRATE', 1, 'f']]; return q.l === 1 ? { front: [...at, ...L, ['STOOL', 1, 'f']] } : { front: [['PLANT', 1, 'f'], ['STOOL', 1, 'f'], ['SCONCE', 1, 'h']], workroom: [...at, ...L, ['STOOL', 1, 'f'], ['CRATE', 1, 'f']], stock: [['CHEST', 1, 'w'], ['CRATE', 4, 'f'], ['BARREL', 2, 'f'], ['SACKS', 2, 'w'], ['SCONCE', 1, 'h']], bureau: [['BED', 1, 'w'], ['DESK', 1, 'w'], ['BOOKS', 1, 'w'], ['ARMCHAIR', 1, 'f'], ['RUG', 1, 'c'], ['LAMP', 1, 'f']] }; };
const plans = new Map();
export class Shops {
  constructor(book, life, homes) { this.book = book; this.life = life; this.homes = homes; this.rnd = Math.random; }
  get list() { return this.book.shops; }
  at(t, b) { return b && b.t === 'work' ? this.list.find((q) => q.town === t.id && q.s === b.s) || null : null; }
  of(t) { return this.list.find((q) => q.town === t.id) || null; }
  building(q) { const t = this.life.town(q.town); return t && t.b ? t.b.find((b) => b.t === 'work' && b.s === q.s) || null : null; }
  era(q) { const t = this.life.town(q.town), k = t && this.life.realm(t.k); return k ? k.era : 0; }
  plots(t) { return this.homes.plots(t).map((p) => ({ ...p, price: Math.round(p.price * 0.8) })); }
  _put(t, q, p) { t.b.push({ t: 'work', s: q.s, x: q.x, z: q.z, r: q.r, p, l: Math.max(1, q.l), own: q.l, tr: ORDER.indexOf(q.trade), e: this.era(q) }); t.v++; }
  claim(t, p, trade, m) { if (!CALLINGS[trade] || this.of(t) || this.list.length >= MOST || t.b.some((b) => b.s === p.s)) return null; const q = { town: t.id, s: p.s, x: p.x, z: p.z, r: p.r, trade, l: 0, name: nameFor(m.name, trade), by: m.uid, goods: [], box: { bag: [] }, till: 0, purse: 0, fame: 0, asks: [], orders: [], help: null, at: this.life.year, sum: 0 }; this.list.push(q); this._put(t, q, 0.01); return q; }
  raise(q) { const b = this.building(q); if (!b || b.p < 0 || q.l >= TOP || (b.p < 1 && b.own > 0)) return false; b.own = q.l + 1; b.l = b.own; b.p = q.l ? 0.3 : 0.02; b.e = this.era(q); this.life.town(q.town).v++; return true; }
  // Another trade moves in: new tools, and what is on the racks goes into the store.
  refit(q, trade, m) { if (!CALLINGS[trade]) return; this.stow(q, (id) => !isWare(trade, id)); q.trade = trade; q.name = nameFor(m.name, trade); q.asks = []; q.fame = r3(q.fame * 0.5); const b = this.building(q), t = this.life.town(q.town); if (b) { b.tr = ORDER.indexOf(trade); t.v++; } }
  busy(q) { const b = this.building(q); return !b || b.p < 1; }
  // Looks after all of them once a second: which are finished, which are gone. Returns what is worth telling.
  sync() {
    const ev = []; for (const q of this.list.slice()) {
      const t = this.life.town(q.town); if (!t) { this.list.splice(this.list.indexOf(q), 1); ev.push({ k: 'gone', q, t: null }); continue; } this.life.ensure(t); let b = this.building(q); if (b && b.p >= 1 && b.own > q.l) { q.l = b.own; q.at = this.life.year; if (q.l === 1) q.purse = spendOf(q, t, this.era(q)); ev.push({ k: 'done', q, t }); } else if (q.l > 0 && (!b || b.p < 0)) { const bag = [...q.box.bag, ...q.goods.map(([id, n]) => [id, n])].filter((e) => this.rnd() < 0.7); ev.push({ k: 'gone', q, t, bag }); q.l = 0; q.goods = []; q.box = { bag: [] }; q.asks = []; q.help = null; if (b) b.own = 0; }
      if (!this.building(q)) { if (t.b.some((e) => e.s === q.s)) this.list.splice(this.list.indexOf(q), 1); else this._put(t, q, q.l ? 1 : 0.01); } else if (b && b.p >= 1 && b.e < this.era(q) && this.era(q) > 4 && b.e < 5) { b.e = this.era(q); t.v++; } if (q.trade === 'farmer' && q.l) assign(this.life, t, q);
    } till(this.life, this.list); return ev;
  }
  // The rooms, always the same ones, with everything in them that the trade needs.
  plan(q) { const key = `${q.town}|${q.s}|${q.l}|${q.trade}`; let P = plans.get(key); if (P) return P; const need = CALLINGS[q.trade].at, w = wishes(q), base = hashInt(q.town, q.s, 91 + q.l); for (let i = 0; i < 24; i++) { P = planInside(`work${q.l}`, base + i * 7919, { wish: w }); const n = {}; for (const p of P.props) n[p.k] = (n[p.k] || 0) + 1; if ([...new Set(need)].every((k) => n[k]) && n.CHEST && n.COUNTER && open(P)) break; } P.own = true; if (plans.size > 20) plans.clear(); plans.set(key, P); return P; }
  // ---- the racks
  room(q) { return q.l * RACK; }
  shelf(q, id) { return q.goods.find((e) => e[0] === id) || null; }
  // Out of a bag onto the racks. Returns how many found a place.
  set(q, id, n, step = 1) { const e = this.shelf(q, id); if (!e && (q.goods.length >= this.room(q) || !isWare(q.trade, id))) return 0; const k = Math.min(Math.max(0, Math.floor(n)), 99 - (e ? e[1] : 0)); if (k < 1) return 0; if (e) e[1] += k; else q.goods.push([id, k, clamp(step, 0, PRICES.length - 1)]); return k; }
  unset(q, id, n = 99) { const e = this.shelf(q, id); if (!e) return 0; const k = Math.min(e[1], n); e[1] -= k; if (!e[1]) q.goods.splice(q.goods.indexOf(e), 1); return k; }
  stow(q, ok) { for (const [id, n] of q.goods.filter((e) => ok(e[0]))) { this.unset(q, id); const e = q.box.bag.find((f) => f[0] === id); if (e) e[1] += n; else q.box.bag.push([id, n]); } }
  short(q) { const t = this.life.town(q.town); return t ? wanted(t, q.trade, this.era(q), this.life.year) : []; }
  // ---- selling
  // Somebody looks at the racks. Returns { id, n, cost } or null; what: 'dear' when only the price was wrong.
  tempt(q) {
    if (!q.goods.length) return null; const want = this.short(q), look = q.goods.slice().sort(() => this.rnd() - 0.5).slice(0, 4); let dear = null; for (const [id, have, step] of look) { const s = want.includes(id), c = priceOf(id, step, s); if (c > q.purse) { dear = dear || id; continue; } if (this.rnd() > PRICES[step][2] + (s ? 0.2 : 0) + q.fame * 0.0015) { if (step > 1) dear = dear || id; continue; } const most = Math.min(have, BUNDLE[id] || (worthOf(id) < 20 ? 2 : 1), Math.floor(q.purse / c)); const n = 1 + Math.floor(this.rnd() * most); return { id, n: Math.min(n, most), cost: c * Math.min(n, most), step }; } return dear ? { dear } : null;
  }
  sell(q, d) { const e = this.shelf(q, d.id); if (!e || e[1] < d.n || d.cost > q.purse + 1e-6) return false; this.unset(q, d.id, d.n); q.purse -= d.cost; q.till += d.cost; q.sum += d.cost; if (q.fame < 45) grow(q, [0.5, 0.32, 0.16, 0.06][e[2]]); return true; }
  // ---- orders
  // What somebody would like to have made. who: { key, name }
  ask(q, who, craft) {
    const t = this.life.town(q.town), era = this.era(q); if (!t) return null; const top = spendOf(q, t, era) * 2.2, l = asked(q.trade, era, craft).filter((r) => worthOf(r.out) <= top && !q.asks.some((o) => o.item === r.out) && !q.orders.some((o) => o.item === r.out)); if (!l.length) return null; const w = l.map((r) => 1 / Math.pow(worthOf(r.out) + 12, 0.35)); let s = w.reduce((a, b) => a + b, 0) * this.rnd(), r = l[0]; for (let i = 0; i < l.length; i++) { s -= w[i]; if (s <= 0) { r = l[i]; break; } }
    const v = worthOf(r.out), basket = CALLINGS[q.trade].goods ? 10 + Math.floor(this.rnd() * (v < 5 ? 26 : 10)) : 0, many = basket || (v < 12 ? 4 + Math.floor(this.rnd() * 6) : v < 30 ? 2 + Math.floor(this.rnd() * 3) : v < 90 && this.rnd() < 0.4 ? 2 : 1), n = (!basket && BUNDLE[r.out] > 7 ? 24 : many), h = TERMS[Math.floor(this.rnd() * TERMS.length)], hurry = h === TERMS[0] ? 1.15 : 1;
    return { id: `o${Math.floor(this.life.year * 1000)}-${Math.floor(this.rnd() * 1e6)}`, item: r.out, n, pay: Math.max(4, Math.round(v * n * (1.45 + q.fame * 0.004) * hurry)), h, who: { key: who.key, name: who.name }, y: r3(this.life.year) };
  }
  // The word is given: from now on the time runs.
  take(q, o) { q.asks = q.asks.filter((e) => e !== o); o.due = r3(this.life.year + o.h / HOURS_PER_YEAR); o.y = r3(this.life.year); q.orders.push(o); return o; }
  refuse(q, o) { q.asks = q.asks.filter((e) => e !== o); }
  // Laid aside in the shop: whoever ordered it comes for it within hours.
  pack(q, o) { o.ready = 1; o.at = r3(this.life.year + (1 + this.rnd() * 3) / HOURS_PER_YEAR); }
  // It has changed hands. own: brought in person
  done(q, o, own) { q.orders = q.orders.filter((e) => e !== o); const early = o.due > this.life.year; if (!own) q.till += o.pay; q.sum += o.pay; q.made = (q.made || 0) + 1; grow(q, (early ? 2.6 : 0.8) + (own ? 0.6 : 0)); }
  fail(q, o) { q.orders = q.orders.filter((e) => e !== o); grow(q, -5); }
  // ---- what goes on while nobody watches. here: the owner stands in the shop, and customers are people
  // Returns [{ k: 'ask' | 'sold' | 'fetched' | 'late' | 'left', ... }]
  run(q, craft, here = false) {
    const t = this.life.town(q.town), y = this.life.year, ev = []; let h = (y - q.at) * HOURS_PER_YEAR; if (!t || !q.l || this.busy(q)) { q.at = y; return ev; } if (!(h > 0.05)) return ev; q.at = y; const era = this.era(q), day = spendOf(q, t, era), all = h; h = Math.min(h, 24 * 12);
    if (q.help) { const due = (y - q.help.paid) * HOURS_PER_YEAR / 24, n = Math.floor(due); if (n > 0) { q.help.paid = r3(q.help.paid + n * 24 / HOURS_PER_YEAR); const c = Math.min(n, 12) * q.help.wage; if (q.till >= c) { q.till -= c; q.help.owed = 0; } else { q.till = 0; if (++q.help.owed > 1) { ev.push({ k: 'left', name: q.help.name }); q.help = null; } } } }
    // An hour at a time: coins come back to the town, and somebody may come in.
    const how = q.help ? 0.85 : 0.32; while (h > 0) { const d = Math.min(1, h); h -= d; q.purse = Math.min(day * 2.5, q.purse + day * d / 24); if (here) continue; let n = flowOf(q, t, how) * d * HOURS / 24; while (n > 0) { if (this.rnd() < n) { const s = this.tempt(q); if (s && s.id && this.sell(q, s)) ev.push({ k: 'sold', id: s.id, n: s.n, cost: s.cost }); } n -= 1; } }
    for (const o of q.orders.slice()) { if (o.ready && y >= o.at) { this.done(q, o); ev.push({ k: 'fetched', o }); } else if (!o.ready && y > o.due) { this.fail(q, o); ev.push({ k: 'late', o }); } }
    q.asks = q.asks.filter((o) => y - o.y < 40 / HOURS_PER_YEAR); if (q.asks.length < ASKS && this.who) { const rate = (1.3 + q.fame / 28) / 24 * (here ? 0.5 : 1); if (this.rnd() < 1 - Math.exp(-rate * Math.min(all, 72))) { const who = this.who(t), o = who && this.ask(q, who, craft); if (o) { q.asks.push(o); ev.push({ k: 'ask', o }); } } } return ev;
  }
  // ---- raw things, from people who dig, fell and hunt for a living: [[id, how many, price]]. They cost a little more than they are worth.
  supplies(q) { const d = Math.floor(this.life.year * 4), t = this.life.town(q.town), l = []; if (!t) return l; q.took = q.took && q.took.d === d ? q.took : { d, n: {} }; for (const id of CALLINGS[q.trade].raw) { const r = ((hashInt(t.seed, d, id.length * 131 + id.charCodeAt(0) * 7 + id.charCodeAt(id.length - 1)) >>> 0) % 1000) / 1000, v = ITEMS[id].v; if (r < 0.18) continue; const n = Math.round((4 + Math.min(200, t.pop) * 0.16) * (0.5 + r) * clamp(9 / (v + 3), 0.12, 1.6)) - (q.took.n[id] || 0); if (n > 0) l.push([id, n, Math.max(1, Math.ceil(v * 1.3))]); } return l; }
  bought(q, id, n) { q.took.n[id] = (q.took.n[id] || 0) + n; }
  wage(q) { return 14 + this.era(q) * 9; }
  hire(q, p) { q.help = { i: p.i, key: p.key, name: p.who.name, wage: this.wage(q), paid: r3(this.life.year), owed: 0 }; }
  // What the walls are worth to somebody else.
  value(q) { return Math.round(LEVELS.slice(1, q.l + 1).reduce((s, e) => s + e.coins, 0) * 0.45); }
  close(q) { const b = this.building(q), t = this.life.town(q.town); if (b) { t.b.splice(t.b.indexOf(b), 1); t.v++; } this.list.splice(this.list.indexOf(q), 1); }
}
export const nameFor = (name, trade) => `${name}${/s$/.test(name) ? '’' : '’s'} ${CALLINGS[trade].shop.toLowerCase()}`;
const order = (o) => (o && typeof o === 'object' && typeof o.id === 'string' && ITEMS[o.item] && o.n >= 1 && fin(o.n) && fin(o.pay) && o.who && typeof o.who.name === 'string' && fin(o.y) ? { id: o.id.slice(0, 40), item: o.item, n: Math.min(99, Math.floor(o.n)), pay: clamp(Math.round(o.pay), 1, 1e5), h: fin(o.h) ? clamp(o.h, 1, 500) : 24, who: { key: String(o.who.key || '').slice(0, 40), name: o.who.name.slice(0, 40) }, y: o.y, ...(fin(o.due) ? { due: o.due } : {}), ...(o.ready ? { ready: 1, at: fin(o.at) ? o.at : o.y } : {}) } : null);
const bagOf = (l) => (Array.isArray(l) ? l : []).filter((e) => Array.isArray(e) && ITEMS[e[0]] && e[1] >= 1 && fin(e[1])).slice(0, 80).map((e) => [e[0], Math.floor(e[1])]);
export function cleanShops(l) {
  const o = []; for (const q of Array.isArray(l) ? l : []) { if (!q || o.length >= MOST || !CALLINGS[q.trade] || ![q.town, q.s, q.x, q.z, q.l].every(fin) || o.some((e) => e.town === q.town)) continue; const n = (v, a, b, d = 0) => (fin(v) ? clamp(v, a, b) : d);
    o.push({ town: q.town, s: q.s, x: q.x, z: q.z, r: n(q.r, -10, 10), trade: q.trade, l: Math.floor(n(q.l, 0, TOP)), name: typeof q.name === 'string' && q.name ? q.name.slice(0, 40) : CALLINGS[q.trade].shop, by: n(q.by, 0, 9e15), goods: bagOf(q.goods).slice(0, TOP * RACK).map((e, i) => [e[0], Math.min(99, e[1]), Math.floor(n((q.goods.filter((f) => Array.isArray(f) && ITEMS[f[0]] && f[1] >= 1)[i] || [])[2], 0, PRICES.length - 1, 1))]), box: { bag: bagOf(q.box && q.box.bag), ...(q.box && q.box.worn && typeof q.box.worn === 'object' ? { worn: q.box.worn } : {}) }, till: Math.round(n(q.till, 0, 1e6)), purse: n(q.purse, 0, 1e5), fame: n(q.fame, 0, 100), asks: (Array.isArray(q.asks) ? q.asks : []).map(order).filter(Boolean).slice(0, ASKS), orders: (Array.isArray(q.orders) ? q.orders : []).map(order).filter((e) => e && fin(e.due)).slice(0, 12), help: q.help && fin(q.help.i) && typeof q.help.name === 'string' && fin(q.help.paid) ? { i: q.help.i, key: String(q.help.key || ''), name: q.help.name.slice(0, 40), wage: n(q.help.wage, 1, 500, 20), paid: q.help.paid, owed: n(q.help.owed, 0, 9) } : null, at: n(q.at, -1e9, 1e9), sum: n(q.sum, 0, 1e9), ...(q.made > 0 ? { made: Math.floor(n(q.made, 0, 1e6)) } : {}), ...(q.fields ? { fields: cleanFields(q.fields) } : {}) }); } return o;
}
