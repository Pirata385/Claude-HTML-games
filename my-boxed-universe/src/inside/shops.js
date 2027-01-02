// Workshops of the player: the land they stand on, what is on their racks, who buys it, what people order, and what is in
// the till. Kept on the page of the box beside the houses, so that a shop stays in the family. Rules only; the people who
// walk in while somebody watches are a matter of customers.js, and what one reads is one of ui/shop.js.
//   { town, s, x, z, r, trade, l: level, name, by: number of whoever opened it, goods: [[id, how many, price step]], box: { bag },
//     till, purse: what the town can still spend here, fame: 0..100, asks: [order], orders: [order], help, at: year, sum,
//     mail: letters (post.js), vans: caravans of a trader's own }
//   an order: { id, item, n, pay, due: year, who: { key, name }, ready, at: year when it is fetched, y,
//     big: delivered bit by bit, got: how much of it, far: town it goes to, sent (post.js), ruler: it comes from the throne,
//     k: 'site' (w: what to build, s: where, put, blows, see mortal/townwork.js) or 'mission' (m, a, b, see mortal/envoy.js) }
import { CALLINGS, ORDER, KNACK, asked, isWare, wanted } from '../mortal/callings.js';
import { anyFish } from '../mortal/fish.js';
import { haulOf } from '../mortal/haul.js';
import { ITEMS, RECIPES } from '../mortal/items.js';
import { isBook } from '../books/own.js';
import { HOURS_PER_YEAR } from '../life/eras.js';
import { planInside, open } from './plan.js';
import { assign, till, cleanFields } from '../mortal/fields.js';
import { Post, cleanMail, cleanSent } from './post.js';
import { WORK, next as nextWork, stake, siteOf, leave as quit, worthOfWork } from '../mortal/townwork.js';
import { MISSIONS, mission, alive } from '../mortal/envoy.js';
import { marketOf, loadWorth } from '../mortal/market.js';
import { CURED } from '../mortal/healing.js';
import { KIT } from './kit.js';
import { hashInt } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { STACK, OLD, cleanStack, cleanWare, divide, putIn } from '../craft/stow.js';
import { dayIn } from '../life/calendar.js';
export const MOST = 3, RACK = 9; // shops in one box, kinds of goods on one rack
export const LEVELS = [null, { n: 'Workshop', need: { wood: 16, stone: 10 }, coins: 160, t: 'One room with a counter, one rack for nine kinds of goods, and your tools.' }, { n: 'Large workshop', need: { wood: 34, stone: 30, iron: 3 }, coins: 520, t: 'The shop in front with two racks, and a workroom of its own behind it.' }, { n: 'House of trade', need: { wood: 50, stone: 70, iron: 8, silver: 2 }, coins: 1500, t: 'Three racks, a workroom, a storeroom, and a bureau with a bed.' }];
export const TOP = LEVELS.length - 1;
// What one asks for a thing: [name, times its worth, how many of those who look at it buy it]
export const PRICES = [['Cheap', 0.8, 0.82], ['Fair', 1, 0.62], ['Dear', 1.3, 0.38], ['Steep', 1.7, 0.17]];
export const SHORT = 1.4; // what the town is short of is worth more
const BUNDLE = { arrow: 12, bullet: 12, shell: 8, powder: 4, paper: 3, bread: 2, soap: 2, stick: 6, wood: 4, coal: 6, wheat: 8, cabbage: 4, berries: 6, mushroom: 5, herb: 5, feather: 5, meat: 3, hide: 3, wool: 4, flax: 5, rope: 3, cloth: 2 };
// Small fish go by the handful, large ones one at a time.
const bundleOf = (id) => BUNDLE[id] || (anyFish(id) ? (worthOf(id) < 6 ? 6 : worthOf(id) < 14 ? 3 : worthOf(id) < 45 ? 2 : 1) : worthOf(id) < 20 ? 2 : 1);
const TERMS = [24, 40, 60], ASKS = 3, r3 = (v) => Math.round(v * 1000) / 1000, fin = Number.isFinite;
export const worthOf = (id) => (isBook(id) ? 60 : ITEMS[id] ? ITEMS[id].v : 0);
export const priceOf = (id, step = 1, short = false) => Math.max(1, Math.round(worthOf(id) * PRICES[step][1] * (short ? SHORT : 1)));
// How well a shop is known, in words.
export const FAME = [[0, 'Unknown'], [15, 'Known'], [35, 'Respected'], [60, 'Famous'], [85, 'Renowned']], fameOf = (v) => FAME.reduce((a, q, i) => (v >= q[0] ? i : a), 0);
// How well a thing is made: hands that could do much harder things leave nothing to be desired. 0..3
export const FINE = ['', 'Well made', 'Finely made', 'A masterpiece'];
const grow = (q, d) => { q.fame = r3(clamp((q.fame || 0) + (d > 0 ? d * (1.15 - q.fame / 115) : d), 0, 100)); };
// Customers in an hour of the day, and coins the town leaves here in a day. how: 1 when the owner is there
export const flowOf = (q, t, how = 1) => (0.35 + Math.min(260, t.pop) / 110) * (0.6 + q.fame / 80) * how;
export const spendOf = (q, t, era) => (50 + Math.min(260, t.pop) * 1.2 + era * 55) * (1 + q.fame / 90);
const HOURS = 13; // that it is open in a day
// What stands in the rooms, after the racks and the counter. at: what the trade needs, the first two matter most
const wishes = (q) => { const at = CALLINGS[q.trade].at.map((k) => [k, 1, KIT[k].wall ? 'w' : 'c']), L = [['CHEST', 1, 'w'], ['SCONCE', 2, 'h'], ['BARREL', 1, 'f'], ['CRATE', 1, 'f']]; return q.l === 1 ? { front: [...at, ...L, ['STOOL', 1, 'f']] } : { front: [['PLANT', 1, 'f'], ['STOOL', 1, 'f'], ['SCONCE', 1, 'h']], workroom: [...at, ...L, ['STOOL', 1, 'f'], ['CRATE', 1, 'f']], stock: [['CHEST', 1, 'w'], ['CRATE', 4, 'f'], ['BARREL', 2, 'f'], ['SACKS', 2, 'w'], ['SCONCE', 1, 'h']], bureau: [['BED', 1, 'w'], ['DESK', 1, 'w'], ['BOOKS', 1, 'w'], ['ARMCHAIR', 1, 'f'], ['RUG', 1, 'c'], ['LAMP', 1, 'f']] }; };
const plans = new Map();
export class Shops {
  constructor(book, life, homes) { this.book = book; this.life = life; this.homes = homes; this.rnd = Math.random; this.post = new Post(this); }
  grade(q) { return fameOf(q.fame); }
  worth(id) { return worthOf(id); }
  get list() { return this.book.shops; }
  at(t, b) { return b && b.t === 'work' ? this.list.find((q) => q.town === t.id && q.s === b.s) || null : null; }
  of(t) { return this.list.find((q) => q.town === t.id) || null; }
  building(q) { const t = this.life.town(q.town); return t && t.b ? t.b.find((b) => b.t === 'work' && b.s === q.s) || null : null; }
  era(q) { const t = this.life.town(q.town), k = t && this.life.realm(t.k); return k ? k.era : 0; }
  plots(t) { return this.homes.plots(t).map((p) => ({ ...p, price: Math.round(p.price * 0.8) })); }
  stake(t, x, z, r) { const p = this.homes.stake(t, x, z, r); return { ...p, price: Math.round(p.price * 0.8) }; }
  _put(t, q, p) { t.b.push({ t: 'work', s: q.s, x: q.x, z: q.z, r: q.r, p, l: Math.max(1, q.l), own: q.l, tr: ORDER.indexOf(q.trade), e: this.era(q) }); t.v++; }
  claim(t, p, trade, m) { if (!CALLINGS[trade] || this.of(t) || this.list.length >= MOST || t.b.some((b) => b.s === p.s)) return null; this.homes.cede(t, p); const q = { town: t.id, s: p.s, x: p.x, z: p.z, r: p.r, trade, l: 0, name: nameFor(m.name, trade), by: m.uid, goods: [], box: { bag: [] }, till: 0, purse: 0, fame: 0, asks: [], orders: [], mail: [], help: null, at: this.life.year, sum: 0 }; this.list.push(q); this._put(t, q, 0.01); return q; }
  raise(q) { const b = this.building(q); if (!b || b.p < 0 || q.l >= TOP || (b.p < 1 && b.own > 0)) return false; b.own = q.l + 1; b.l = b.own; b.p = q.l ? 0.3 : 0.02; b.e = this.era(q); this.life.town(q.town).v++; return true; }
  // Another trade moves in: new tools, and what is on the racks goes into the store.
  refit(q, trade, m) { if (!CALLINGS[trade]) return; this.stow(q, (id) => !isWare(trade, id)); q.trade = trade; q.name = nameFor(m.name, trade); this.quitAll(q); q.asks = []; q.mail = q.mail.filter((e) => e.k === 'paid'); q.fame = r3(q.fame * 0.5); const b = this.building(q), t = this.life.town(q.town); if (b) { b.tr = ORDER.indexOf(trade); t.v++; } }
  busy(q) { const b = this.building(q); return !b || b.p < 1; }
  // Looks after all of them once a second: which are finished, which are gone. Returns what is worth telling.
  sync() {
    const ev = []; for (const q of this.list.slice()) {
      const t = this.life.town(q.town); if (!t) { this.list.splice(this.list.indexOf(q), 1); ev.push({ k: 'gone', q, t: null }); continue; } this.life.ensure(t); let b = this.building(q); if (b && b.p >= 1 && b.own > q.l) { q.l = b.own; q.at = this.life.year; if (q.l === 1) q.purse = spendOf(q, t, this.era(q)); ev.push({ k: 'done', q, t }); } else if (q.l > 0 && (!b || b.p < 0)) { const bag = [...q.box.bag, ...q.goods.map(([id, n]) => [id, n])].filter((e) => this.rnd() < 0.7); ev.push({ k: 'gone', q, t, bag }); q.l = 0; q.goods = []; q.box = { bag: [] }; q.asks = []; this.quitAll(q); q.help = null; if (b) b.own = 0; }
      if (!this.building(q)) { if (t.b.some((e) => e.s === q.s)) this.list.splice(this.list.indexOf(q), 1); else this._put(t, q, q.l ? 1 : 0.01); } else if (b && b.p >= 1 && b.e < this.era(q) && this.era(q) > 4 && b.e < 5) { b.e = this.era(q); t.v++; } if (q.trade === 'farmer' && q.l) assign(this.life, t, q);
    } till(this.life, this.list); return ev;
  }
  // The rooms, always the same ones, with everything in them that the trade needs.
  plan(q) { const key = `${q.town}|${q.s}|${q.l}|${q.trade}`; let P = plans.get(key); if (P) return P; const need = CALLINGS[q.trade].at, w = wishes(q), base = hashInt(q.town, q.s, 91 + q.l); for (let i = 0; i < 24; i++) { P = planInside(`work${q.l}`, base + i * 7919, { wish: w }); const n = {}; for (const p of P.props) n[p.k] = (n[p.k] || 0) + 1; if ([...new Set(need)].every((k) => n[k]) && n.CHEST && n.COUNTER && open(P)) break; } P.own = true; if (plans.size > 20) plans.clear(); plans.set(key, P); return P; }
  // ---- the racks
  room(q) { return q.l * RACK; }
  // The first stack of a kind: its price is that of all the others.
  shelf(q, id) { return q.goods.find((e) => e[0] === id) || null; }
  stacks(q, id) { return q.goods.filter((e) => e[0] === id); }
  stock(q, id) { return this.stacks(q, id).reduce((n, e) => n + e[1], 0); }
  price(q, id, step) { for (const e of this.stacks(q, id)) e[2] = clamp(step, 0, PRICES.length - 1); }
  // Out of a bag onto the racks: onto its like first, and when those are full a new stack begins in another place. Returns how many
  // found room.
  set(q, id, n, step = 1) { const first = this.shelf(q, id), all = Math.max(0, Math.floor(n)); let left = all; if (!first && !isWare(q.trade, id)) return 0; for (const e of this.stacks(q, id)) { const k = Math.max(0, Math.min(left, STACK - e[1])); e[1] += k; left -= k; } while (left > 0 && q.goods.length < this.room(q)) { const k = Math.min(left, STACK); q.goods.push([id, k, first ? first[2] : clamp(step, 0, PRICES.length - 1)]); left -= k; } return all - left; }
  // Down again, or sold: from the stack that came last. only: from this one
  unset(q, id, n = 1e9, only = null) { let left = Math.max(0, Math.floor(n)); const all = left; for (const e of only ? [only] : this.stacks(q, id).reverse()) { const k = Math.min(e[1], left); e[1] -= k; left -= k; if (!e[1]) q.goods.splice(q.goods.indexOf(e), 1); } return all - left; }
  stow(q, ok) { for (const id of new Set(q.goods.map((e) => e[0]).filter(ok))) putIn(q.box.bag, id, this.unset(q, id), 1e9); }
  short(q) { const t = this.life.town(q.town); return t ? wanted(t, q.trade, this.era(q), this.life.year) : []; }
  // ---- selling
  // Somebody looks at the racks. Returns { id, n, cost } or null; what: 'dear' when only the price was wrong.
  tempt(q) {
    if (!q.goods.length) return null; const want = this.short(q), look = q.goods.filter((e) => e === this.shelf(q, e[0])) /* two stacks are not looked at twice */.sort(() => this.rnd() - 0.5).slice(0, 4); let dear = null; for (const [id, , step] of look) { const have = this.stock(q, id), s = want.includes(anyFish(id) ? 'fish' : id), c = priceOf(id, step, s); if (c > q.purse) { dear = dear || id; continue; } if (this.rnd() > PRICES[step][2] + (s ? 0.2 : 0) + q.fame * 0.0015) { if (step > 1) dear = dear || id; continue; } const most = Math.min(have, bundleOf(id), Math.floor(q.purse / c)); const n = 1 + Math.floor(this.rnd() * most); return { id, n: Math.min(n, most), cost: c * Math.min(n, most), step }; } return dear ? { dear } : null;
  }
  sell(q, d) { const e = this.shelf(q, d.id); if (!e || this.stock(q, d.id) < d.n || d.cost > q.purse + 1e-6) return false; const step = e[2]; this.unset(q, d.id, d.n); q.purse -= d.cost; q.till += d.cost; q.sum += d.cost; if (q.fame < 45) grow(q, [0.5, 0.32, 0.16, 0.06][step]); return true; }
  // Into the store of the shop.
  keep(q, id, n) { putIn(q.box.bag, id, n, 1e9); }
  // ---- orders
  fineOf(q, id, craft) { if (CALLINGS[q.trade].goods) return 0; const r = RECIPES.find((e) => e.out === id), d = r ? craft + KNACK - r.lvl : 0; return d < 5 ? 0 : d < 11 ? 1 : d < 19 ? 2 : 3; }
  // Fish that somebody asks for by name: one that swims near that town. Worth more than any other, for one has to find it.
  _byName(q, t, top) { const R = this.rnd, L = haulOf(this.life, t).filter(([id]) => ITEMS[id] && worthOf(id) <= top && ![...q.asks, ...q.orders].some((o) => o.item === id)); if (!L.length) return null; const id = L[Math.floor(R() * L.length)][0], v = worthOf(id), any = (a, b) => a + Math.floor(R() * (b - a + 1)); return { item: id, n: v < 6 ? any(6, 14) : v < 14 ? any(4, 8) : v < 45 ? any(2, 4) : 1, rare: 1.25 }; }
  // Something this trade could be asked for: { item, n, big }. rich: how much more than a day of the town it may cost; pick: 0..1, 1 for the best there is
  wishOf(q, craft, rich, pick = null) {
    const t = this.life.town(q.town), era = this.era(q); if (!t) return null; if (q.trade === 'fisher' && this.rnd() < 0.5) { const o = this._byName(q, t, spendOf(q, t, era) * rich); if (o) return o; } const R = this.rnd, goods = !!CALLINGS[q.trade].goods, top = spendOf(q, t, era) * rich, l = asked(q.trade, era, craft, t.cul).filter((r) => worthOf(r.out) <= top && !q.asks.some((o) => o.item === r.out) && !q.orders.some((o) => o.item === r.out && !o.k)); if (!l.length) return null; let r = l[0]; if (pick === 1) r = l.slice().sort((a, b) => worthOf(b.out) - worthOf(a.out))[Math.floor(R() * Math.min(3, l.length))]; else { const w = l.map((e) => 1 / Math.pow(worthOf(e.out) + 12, 0.35)); let s = w.reduce((a, b) => a + b, 0) * R(); for (let i = 0; i < l.length; i++) { s -= w[i]; if (s <= 0) { r = l[i]; break; } } }
    const v = worthOf(r.out), any = (a, b) => a + Math.floor(R() * (b - a + 1)); if (goods) { /* by the basket, and now and then by the cartload */ const big = R() < 0.36; return big ? { item: r.out, n: v < 5 ? any(30, 60) : v < 12 ? any(18, 40) : v < 30 ? any(7, 16) : v < 70 ? any(3, 6) : 1, big: v < 70 ? 1 : 0 } : { item: r.out, n: v < 5 ? any(10, 26) : v < 12 ? any(8, 16) : v < 30 ? any(2, 5) : v < 70 ? any(1, 2) : 1 }; }
    return { item: r.out, n: BUNDLE[r.out] > 7 ? 24 : v < 12 ? any(4, 9) : v < 30 ? any(2, 4) : v < 90 && R() < 0.4 ? 2 : 1 };
  }
  // A builder is asked for walls and a diplomat for words; everybody else for things. at: the town it is about
  _special(q, who, t) {
    const l = this.life, R = this.rnd, id = `o${Math.floor(l.year * 1000)}-${Math.floor(R() * 1e6)}`, own = l.town(q.town), k = own && l.realm(own.k), base = { id, who: { key: who.key, name: who.name }, y: r3(l.year), n: 1 }; if (q.trade === 'builder') { l.ensure(t); const w = nextWork(l, t); if (!w || q.asks.some((o) => o.s === w.s && (o.far || q.town) === t.id) || q.orders.some((o) => o.s === w.s && (o.far || q.town) === t.id)) return null; const W = WORK[w.t]; return { ...base, k: 'site', w: w.t, s: w.s, at0: t.id, item: W.need.stone > (W.need.wood || 0) ? 'stone' : 'wood', pay: Math.round(worthOfWork(w.t) * (1 + q.fame * 0.004)), h: 40 + W.blows, ...(w.again ? { again: 1 } : {}) }; }
    if (q.trade === 'diplomat' && k) { const e = mission(l, k, R, (c) => !!this.post.way(q, c.id), [...q.asks, ...q.orders].filter((o) => o.k === 'mission').map((o) => o.b)); if (!e) return null; const M = MISSIONS[e.m], way = this.post.way(q, e.far); return { ...base, k: 'mission', m: e.m, a: k.id, b: e.b, far: e.far, item: M.icon, ...(e.worth ? { worth: e.worth } : {}), pay: Math.round(M.pay * (1 + 0.1 * this.era(q)) + (way ? way.len : 0) * 0.05 + q.fame * 0.8), h: Math.ceil((way ? way.len : 0) / 90 + 48) }; } return null;
  }
  // What somebody would like to have made. who: { key, name }
  ask(q, who, craft) {
    const t = this.life.town(q.town); if (!t) return null; if (q.trade === 'builder' || q.trade === 'diplomat') { const o = this.rnd() < 0.8 ? this._special(q, who, t) : null; if (o) return o; } const o = this.wishOf(q, craft, 2.2); if (!o) return null; const h = TERMS[Math.floor(this.rnd() * TERMS.length)] + (o.big ? 24 : 0), hurry = h === TERMS[0] ? 1.15 : 1;
    return { id: `o${Math.floor(this.life.year * 1000)}-${Math.floor(this.rnd() * 1e6)}`, item: o.item, n: o.n, ...(o.big ? { big: 1, got: 0 } : {}), pay: Math.max(4, Math.round(worthOf(o.item) * o.n * (o.rare || 1) * (1.45 + q.fame * 0.004) * hurry)), h, who: { key: who.key, name: who.name }, y: r3(this.life.year) };
  }
  // The word is given: from now on the time runs.
  take(q, o) { q.asks = q.asks.filter((e) => e !== o); if (o.k === 'site') { const t = this.life.town(o.at0), w = t && nextWork(this.life, t), b = stake(this.life, t, w && w.s === o.s ? w : { t: o.w, s: o.s, ...this._lot(t, o.s) }); if (!b) return null; o.put = {}; o.blows = 0; } o.due = r3(this.life.year + o.h / HOURS_PER_YEAR); o.y = r3(this.life.year); q.orders.push(o); return o; }
  refuse(q, o) { q.asks = q.asks.filter((e) => e !== o); }
  _lot(t, s) { const b = t && t.b && t.b.find((e) => e.s === s), p = t && t.plan && t.plan.slots[s]; return b ? { x: b.x, z: b.z, r: b.r } : p ? { x: t.x + p[0], z: t.z + p[1], r: p[2] } : { x: 0, z: 0, r: 0, s: -999 }; }
  // Part of a large order. Returns true when it is complete.
  give(q, o, n) { o.got = Math.min(o.n, (o.got || 0) + n); return o.got >= o.n; }
  quitAll(q) { for (const o of q.orders) if (o.k === 'site') quit(this.life, o); q.orders = []; }
  // Laid aside in the shop: whoever ordered it comes for it within hours.
  pack(q, o) { o.ready = 1; o.at = r3(this.life.year + (1 + this.rnd() * 3) / HOURS_PER_YEAR); }
  // It has changed hands. own: brought in person. at: when, for what a courier has handed over
  done(q, o, own, at = this.life.year) { q.orders = q.orders.filter((e) => e !== o); const early = o.due === undefined || o.due > at, far = o.far !== undefined; if (!own && !far) q.till += o.pay; if (own || !far) q.sum += o.pay; q.made = (q.made || 0) + 1; grow(q, (early ? 2.6 : 0.8) + (own ? 0.6 : 0) + (far ? (own ? 1.8 : 0.6) : 0) + (o.fine || 0) * 0.5 + (o.big ? 0.8 : 0) + (o.ruler ? 3 : 0) + (o.k ? 1.4 : 0)); }
  // Somebody came with an illness (mortal/healing.js). sharp: found without a second look. Returns true when a sickness of the whole town gives way.
  heal(q, ill, right, sharp) { if (!right) { grow(q, -2.5); return false; } q.made = (q.made || 0) + 1; grow(q, sharp ? 1.9 : 1.2); const t = this.life.town(q.town); if (ill.id !== 'plague' || !t || !(t.sick > 0)) return false; q.cured = (q.cured || 0) + 1; if (q.cured % CURED) return false; t.sick = Math.max(0, t.sick - 3); if (t.sick) return false; this.life.tell('plague', `The sickness leaves ${t.name}. People say that it was ${q.name}.`, t.x, t.z, true); return true; }
  // A word that was not kept. What had been brought already is paid, though not in full.
  fail(q, o) { q.orders = q.orders.filter((e) => e !== o); if (o.k === 'site') quit(this.life, o); const part = o.big && o.got ? o.got / o.n : 0; if (part) q.till += Math.round(o.pay * part * 0.7); grow(q, -(o.ruler ? 13 : o.far !== undefined ? 7 : 5) * (1 - part * 0.7)); }
  // ---- what goes on while nobody watches. here: the owner stands in the shop, and customers are people
  // Returns [{ k: 'ask' | 'sold' | 'fetched' | 'late' | 'left' | 'unpaid' | 'lent' | 'old', ... }]
  run(q, craft, here = false) {
    const t = this.life.town(q.town), y = this.life.year, ev = []; let h = (y - q.at) * HOURS_PER_YEAR; if (!t || !q.l || this.busy(q)) { q.at = y; return ev; } if (!(h > 0.05)) return ev; q.at = y; const era = this.era(q), day = spendOf(q, t, era), all = h; h = Math.min(h, 24 * 12);
    // An hour at a time: coins come back to the town, and somebody may come in.
    const how = q.help ? 0.85 : 0.32; while (h > 0) { const d = Math.min(1, h); h -= d; q.purse = Math.min(day * 2.5, q.purse + day * d / 24); if (here || q.shut /* the door is locked: nobody buys, and nobody asks */) continue; let n = flowOf(q, t, how) * d * HOURS / 24; while (n > 0) { if (this.rnd() < n) { const s = this.tempt(q); if (s && s.id && this.sell(q, s)) ev.push({ k: 'sold', id: s.id, n: s.n, cost: s.cost }); } n -= 1; } }
    this._wages(q, t, ev);
    for (const o of q.orders.slice()) { if (o.sent) continue; if ((o.k === 'site' && !siteOf(this.life, o)) || (o.k === 'mission' && !alive(this.life, o))) { q.orders = q.orders.filter((e) => e !== o); ev.push({ k: 'moot', o }); continue; } if (o.ready && y >= o.at) { this.done(q, o); ev.push({ k: 'fetched', o }); } else if (!o.ready && y > o.due) { this.fail(q, o); ev.push({ k: 'late', o }); } }
    q.asks = q.asks.filter((o) => y - o.y < 40 / HOURS_PER_YEAR); if (q.asks.length < ASKS && this.who && !q.shut) { const rate = (1.3 + q.fame / 28) / 24 * (here ? 0.5 : 1); if (this.rnd() < 1 - Math.exp(-rate * Math.min(all, 72))) { const who = this.who(t), o = who && this.ask(q, who, craft); if (o) { q.asks.push(o); ev.push({ k: 'ask', o }); } } } ev.push(...this._vans(q), ...this.post.run(q, all, craft)); return ev;
  }
  // Whoever helps gets a day's wage out of the till, and what is wanting out of the purse of the owner. One day without it they put
  // up with, a second one they do not. gone(key): dead; purse(q, n): takes n coins there, all or none, and returns how many
  _wages(q, t, ev) {
    const H = q.help, w = H && this.person ? this.person(t, H.i) : null; if (!H) return; if ((w && w.name !== H.name) /* one does not live for ever */ || (this.gone && this.gone(H.key))) { ev.push({ k: 'old', name: H.name }); q.help = null; return; }
    const n = Math.floor((this.life.year - H.paid) * HOURS_PER_YEAR / 24); if (n < 1) return; H.paid = r3(H.paid + n * 24 / HOURS_PER_YEAR); const c = (Math.min(n, 12) + H.owed) * H.wage; if (q.till >= c) { q.till -= c; H.owed = 0; return; } const own = this.purse ? this.purse(q, Math.ceil(c - q.till)) : 0; if (own) { q.till = Math.max(0, q.till + own - c); H.owed = 0; ev.push({ k: 'lent', name: H.name, n: own }); return; } const days = Math.floor(q.till / H.wage); q.till -= days * H.wage; if (days) H.owed = 0; if (++H.owed > 1) { ev.push({ k: 'left', name: H.name }); q.help = null; } else ev.push({ k: 'unpaid', name: H.name, n: H.wage });
  }
  // What the owner may take out of the till: the next wage stays in it.
  mine(q) { return Math.max(0, Math.floor(q.till) - (q.help ? q.help.wage * (1 + q.help.owed) : 0)); }
  // ---- caravans of a trader's own: { id, to, goods: [[id, n]], y0, y1, y2, fee, rob, got }
  // hours, fee and what the load would bring there
  trip(q, to, goods) { const t = this.life.town(to), P = this.post, way = t && P.way(q, to), own = this.life.town(q.town); if (!way || !own || this.life.atWar(t.k, own.k)) return null; const l = this.life, k = l.realm(t.k), m = marketOf(t, l.land.bio[l.land.cellOf(t.x, t.z)], k ? k.era : 0, l.year), d = P.danger(q, to); return { h: P.hours(q, to, 'caravan'), fee: Math.round(12 + way.len * 0.014), worth: loadWorth(m, t, goods), camp: d ? d.camp : null, at: d ? d.at : 0, m }; }
  sendVan(q, to, goods) { q.vans = q.vans || []; const T = this.trip(q, to, goods); if (!T || q.vans.length >= q.l || !goods.length) return null; const y = this.life.year, h = T.h / HOURS_PER_YEAR, v = { id: `w${Math.floor(y * 1000)}-${Math.floor(this.rnd() * 1e6)}`, to, goods: goods.map((e) => [e[0], e[1]]), y0: r3(y), y1: y + h, y2: y + h * 2, fee: T.fee, ...(T.camp && this.rnd() < 0.3 ? { rob: 1 } : {}) }; q.vans.push(v); return v; }
  _vans(q) { const y = this.life.year, ev = []; for (const v of (q.vans || []).slice()) { const u = this.post.kept.get(v.id); if (u && u.lost) { q.vans = q.vans.filter((e) => e !== v); ev.push({ k: 'plundered', v, all: true }); continue; } if (y >= v.y1 && v.got === undefined) { const t = this.life.town(v.to), T = t && this.trip(q, v.to, v.goods); if (!T) { v.got = 0; v.home = 1; } else { v.got = Math.round(T.worth * (v.rob ? 0.45 : 1)); if (!v.rob) grow(q, Math.min(3, 0.6 + v.got / 160)); ev.push({ k: v.rob ? 'plundered' : 'traded', v }); } } if (y >= v.y2) { q.vans = q.vans.filter((e) => e !== v); if (v.home) for (const [id, n] of v.goods) this.keep(q, id, n); q.till += v.got; q.sum += v.got; ev.push({ k: 'home', v }); } } return ev; }
  // ---- raw things, from people who dig, fell and hunt for a living: [[id, how many, price]]. They cost a little more than they are worth.
  supplies(q) { const d = dayIn(this.life.year), t = this.life.town(q.town), l = []; if (!t) return l; q.took = q.took && q.took.d === d ? q.took : { d, n: {} }; for (const id of CALLINGS[q.trade].raw) { const r = ((hashInt(t.seed, d, id.length * 131 + id.charCodeAt(0) * 7 + id.charCodeAt(id.length - 1)) >>> 0) % 1000) / 1000, v = ITEMS[id].v; if (r < 0.18) continue; const n = Math.round((4 + Math.min(200, t.pop) * 0.16) * (0.5 + r) * clamp(9 / (v + 3), 0.12, 1.6)) - (q.took.n[id] || 0); if (n > 0) l.push([id, n, Math.max(1, Math.ceil(v * 1.3))]); } return l; }
  bought(q, id, n) { q.took.n[id] = (q.took.n[id] || 0) + n; }
  wage(q) { return 14 + this.era(q) * 9; }
  hire(q, p) { q.help = { i: p.i, key: p.key, name: p.who.name, wage: this.wage(q), paid: r3(this.life.year), owed: 0 }; }
  // What the walls are worth to somebody else.
  value(q) { return Math.round(LEVELS.slice(1, q.l + 1).reduce((s, e) => s + e.coins, 0) * 0.45); }
  close(q) { this.quitAll(q); const b = this.building(q), t = this.life.town(q.town); if (b) { t.b.splice(t.b.indexOf(b), 1); t.v++; } this.list.splice(this.list.indexOf(q), 1); }
}
export const nameFor = (name, trade) => `${name}${/s$/.test(name) ? '’' : '’s'} ${CALLINGS[trade].shop.toLowerCase().replace(/^\w+’s /, '')}`;
const special = (o) => { if (o.k === 'site') return WORK[o.w] && fin(o.s) && fin(o.at0) ? { k: 'site', w: o.w, s: o.s, at0: o.at0, put: Object.fromEntries(Object.entries(o.put && typeof o.put === 'object' ? o.put : {}).filter(([id, v]) => WORK[o.w].need[id] && fin(v)).map(([id, v]) => [id, clamp(Math.floor(v), 0, WORK[o.w].need[id])])), blows: fin(o.blows) ? clamp(Math.floor(o.blows), 0, WORK[o.w].blows) : 0, ...(o.again ? { again: 1 } : {}) } : null; return MISSIONS[o.m] && fin(o.a) && fin(o.b) && fin(o.far) ? { k: 'mission', m: o.m, a: o.a, b: o.b, ...(fin(o.worth) ? { worth: o.worth } : {}), ...(fin(o.faith) ? { faith: o.faith } : {}), ...(Array.isArray(o.said) ? { said: o.said.map(String).slice(0, 4) } : {}) } : null; };
const order = (o) => { if (!(o && typeof o === 'object' && typeof o.id === 'string' && ITEMS[o.item] && o.n >= 1 && fin(o.n) && fin(o.pay) && o.who && typeof o.who.name === 'string' && fin(o.y))) return null; const x = o.k ? special(o) : {}, sent = cleanSent(o.sent); if (!x) return null; return { id: o.id.slice(0, 40), item: o.item, n: Math.min(99, Math.floor(o.n)), pay: clamp(Math.round(o.pay), 1, 1e5), h: fin(o.h) ? clamp(o.h, 1, 500) : 24, who: { key: String(o.who.key || '').slice(0, 40), name: o.who.name.slice(0, 40) }, y: o.y, ...(fin(o.due) ? { due: o.due } : {}), ...(o.ready ? { ready: 1, at: fin(o.at) ? o.at : o.y } : {}), ...(fin(o.far) ? { far: o.far } : {}), ...(o.big ? { big: 1, got: fin(o.got) ? clamp(Math.floor(o.got), 0, 99) : 0 } : {}), ...(o.ruler ? { ruler: 1 } : {}), ...(o.fine > 0 ? { fine: clamp(Math.floor(o.fine), 1, 3) } : {}), ...(sent ? { sent } : {}), ...x }; };
const van = (v) => (v && typeof v === 'object' && typeof v.id === 'string' && [v.to, v.y0, v.y1, v.y2].every(fin) && v.y2 > v.y1 && v.y1 > v.y0 ? { id: v.id.slice(0, 40), to: v.to, goods: bagOf(v.goods), y0: v.y0, y1: v.y1, y2: v.y2, fee: fin(v.fee) ? v.fee : 0, ...(v.rob ? { rob: 1 } : {}), ...(fin(v.got) ? { got: clamp(Math.round(v.got), 0, 1e6) } : {}), ...(v.home ? { home: 1 } : {}) } : null);
const bagOf = (l) => (Array.isArray(l) ? l : []).filter((e) => Array.isArray(e) && ITEMS[e[0]] && e[1] >= 1 && fin(e[1])).slice(0, 400).map((e) => cleanStack(e, Math.floor(e[1])));
// What stands on the racks: [id, n, price, its place]. All stacks of a kind have one price.
const wares = (l, room) => { const o = (Array.isArray(l) ? l : []).filter((e) => Array.isArray(e) && ITEMS[e[0]] && e[1] >= 1 && fin(e[1])).slice(0, TOP * RACK).map((e) => [e[0], Math.min(OLD, Math.floor(e[1])), fin(e[2]) ? Math.floor(clamp(e[2], 0, PRICES.length - 1)) : 1, ...cleanWare(e)]); divide(o, room, (e) => [e[2]]); for (const e of o) e[2] = o.find((f) => f[0] === e[0])[2]; return o; };
export function cleanShops(l) {
  const o = []; for (const q of Array.isArray(l) ? l : []) { if (!q || o.length >= MOST || !CALLINGS[q.trade] || ![q.town, q.s, q.x, q.z, q.l].every(fin) || o.some((e) => e.town === q.town)) continue; const n = (v, a, b, d = 0) => (fin(v) ? clamp(v, a, b) : d);
    o.push({ town: q.town, s: q.s, x: q.x, z: q.z, r: n(q.r, -10, 10), trade: q.trade, l: Math.floor(n(q.l, 0, TOP)), name: typeof q.name === 'string' && q.name ? q.name.slice(0, 40) : CALLINGS[q.trade].shop, ...(q.shut ? { shut: 1 } : {}), by: n(q.by, 0, 9e15), goods: wares(q.goods, Math.floor(n(q.l, 0, TOP)) * RACK), box: { bag: bagOf(q.box && q.box.bag), ...(q.box && q.box.worn && typeof q.box.worn === 'object' ? { worn: q.box.worn } : {}) }, till: Math.round(n(q.till, 0, 1e6)), purse: n(q.purse, 0, 1e5), fame: n(q.fame, 0, 100), asks: (Array.isArray(q.asks) ? q.asks : []).map(order).filter(Boolean).slice(0, ASKS), orders: (Array.isArray(q.orders) ? q.orders : []).map(order).filter((e) => e && fin(e.due)).slice(0, 12), mail: cleanMail(q.mail, special), ...(Array.isArray(q.vans) && q.vans.length ? { vans: q.vans.map(van).filter(Boolean).slice(0, TOP) } : {}), ...(q.dealt && fin(q.dealt.d) && q.dealt.n && typeof q.dealt.n === 'object' ? { dealt: { d: q.dealt.d, n: Object.fromEntries(Object.entries(q.dealt.n).filter(([, v]) => fin(v)).slice(0, 200)) } } : {}), help: q.help && fin(q.help.i) && typeof q.help.name === 'string' && fin(q.help.paid) ? { i: q.help.i, key: String(q.help.key || ''), name: q.help.name.slice(0, 40), wage: n(q.help.wage, 1, 500, 20), paid: q.help.paid, owed: n(q.help.owed, 0, 9) } : null, at: n(q.at, -1e9, 1e9), sum: n(q.sum, 0, 1e9), ...(q.cured > 0 ? { cured: Math.floor(n(q.cured, 0, 1e6)) } : {}), ...(q.made > 0 ? { made: Math.floor(n(q.made, 0, 1e6)) } : {}), ...(q.fields ? { fields: cleanFields(q.fields) } : {}) }); } return o;
}
