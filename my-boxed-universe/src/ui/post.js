// The counter of the couriers: what one sends, to whom and where. An order of a workshop, a present for somebody in another
// town, or things for a house of one's own. Also what is on the road just now, and what nobody could take. The rules are in
// life/couriers.js, inside/post.js and mortal/parcels.js.
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { ITEMS } from '../mortal/items.js';
import { textOf } from '../books/own.js';
import { hours } from '../mortal/vans.js';
import { LOAD } from '../mortal/parcels.js';
import { couriersIn, freeOf, backIn, houseOf, mannerOf, riderOf } from '../life/couriers.js';
import { couriersOf } from '../life/posting.js';
import { HOURS } from '../life/calendar.js';
const low = (id) => ITEMS[id].n.toLowerCase(), many = (id, n) => `${n > 1 ? `${n} × ` : ''}${low(id)}`, listed = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || ''), cap = (s) => s.replace(/^./, (c) => c.toUpperCase()), coins = (n) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
export const goodsOf = (L) => listed(L.map(([id, n]) => many(id, n)));
const NUMBER = ['nobody', 'one', 'two', 'three', 'four'];
const FIT = { horse: ['horse', 'horse is fed', 'on one horse'], car: ['car', 'tank is full', 'into one car'], air: ['pair of wings', 'wind is right', 'under one pair of wings'], foot: ['pair of legs', 'shoes are laced', 'on one back'] };
export class PostUi {
  constructor(M) { this.M = M; }
  get m() { return this.M.m; } get l() { return this.M.l; } get S() { return this.M.L.stead.shops; } get P() { return this.S.post; } get B() { return this.M.L.stead.parcels; } get app() { return this.M.app; }
  // ---- in a talk. T: see trades.js
  asks(T) {
    const a = T.a; if (T.wanted || T.tie() < -30) return []; if (a.unit && a.unit.ride !== undefined) return [T.btn('Where are you going?', () => { T.say(this.tell(a.unit)); T.back(); })];
    if (a.job !== 'courier' || !T.town || !couriersIn(this.l, T.town)) return []; return [T.btn('I want to send something', () => this.open(T.town), 'main')];
  }
  // Somebody on the road says where they are going.
  tell(u) {
    const l = this.l, r = u.r, t = l.town(r.to), f = l.town(r.t), home = f ? f.name : 'home', there = t ? t.name : 'a town that is no more'; if (u.halt) return `${r.mine ? 'I had something of yours for somebody here.' : 'I have a letter for somebody here.'} ${u.air ? 'A moment to fold my wings' : u.car ? 'I have left the engine running' : u.horse ? 'A drink for the horse' : 'A moment to catch my breath'}, and then it is back to ${home}.`;
    return u.back ? `Home to ${home}. I have been in ${there}, and they wrote back at once. People do, when somebody stands beside them and waits.` : `To ${there}${r.mine ? ', with something of yours' : ', with a letter'}. I am there in ${hours((r.y1 - l.year) * HOURS)}, if you let me go on.`;
  }
  // ---- at the counter in the town hall, or in the delivery office. V: the visit
  counter(V) {
    const t = V.t, b = houseOf(t); if (!V.post.length) { this.app.ui.toast(b && b !== V.b ? `The couriers have ${b.t === 'depot' ? 'a house of their own now: the delivery office' : 'moved to the town hall'}.` : 'Nobody here carries letters.'); return; } const h = V.r.hero, a = V.folk.filter((e) => e.job === 'courier' && !e.dead && !e.gone && !e.goes && !(e.hate > 0)).sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0];
    if (!a && freeOf(this.l, t).length) { this.app.ui.toast('Nobody is at the counter just now. Somebody will be back in a moment.'); return; } if (a) a.heed = 3; this.open(t);
  }
  // How many of them are here.
  who(t) {
    const l = this.l, n = couriersIn(l, t), F = freeOf(l, t), f = F.length, how = mannerOf(l, t, f ? F[0] : 0), [by, set] = FIT[how]; if (!f) return `${n === 1 ? 'The courier is' : 'All of them are'} on the road. ${n === 1 ? 'They are' : 'The next one is'} back in ${hours(backIn(l, t) || 0)}.`;
    return `${n === 1 ? `There is one courier, and the ${set}.` : f === n ? `All ${NUMBER[n]} of them are here.` : `${cap(NUMBER[f])} of ${NUMBER[n]} ${f === 1 ? 'is' : 'are'} here, the ${n - f === 1 ? 'other one is' : 'others are'} on the road.`} One ${by}, one parcel: whoever takes yours leaves at once and stops nowhere.`;
  }
  // What stands in the way of a parcel for a town, or how long it takes. c: see quote in inside/post.js
  _say(c, t, name) { return c.no === 'here' ? 'That is here. Go and knock.' : c.no === 'war' ? `There is war with ${name}. Nobody gets through.` : c.no === 'gone' ? 'That town is no more.' : c.no === 'way' ? 'They know no way there.' : `${hours(c.h).replace(/^./, (s) => s.toUpperCase())} from here, ${coins(c.fee)}.${c.camp ? ` ${c.camp.name || 'Bandits'}: they sit by that road.` : ''}`; }
  // Whoever takes it gets up and goes.
  _off(t, id) { const V = this.M.r.visit, r = riderOf(this.l, id), i = r && couriersOf(this.l, t)[r.i]; if (V.on && V.t === t && i !== undefined) { const a = V.folk.find((e) => e.p && e.p.i === i && !e.dead && !e.goes); if (a) V.dispatch(a); } this.app.sound.play('lift', 0.6); this.M.r.redress(); this.M.fresh(); this.app.changed(); }
  // ---- the sheet
  open(t) {
    const m = this.m, M = this.M, l = this.l, P = this.P, B = this.B, body = el('div', { class: 'pages' }), top = el('p', { class: 'note', role: 'status' }), row = (o, pic, name, note, ...acts) => el('div', { class: 'quest', ...o }, el('div', { class: 'pic big', html: glyph(pic) }), el('div', { class: 'grow' }, el('b', {}, name), el('p', { class: 'step' }, note)), acts.length ? el('div', { class: 'acts' }, ...acts) : null), draw = () => {
      const y = body.scrollTop, some = freeOf(l, t).length > 0, L = M.vans.waiting(), A = B.addresses(m, t.id), H = B.held(t), on = [...this.S.list.flatMap((q) => q.orders.filter((o) => o.sent && o.sent.by === 'courier' && o.sent.from === t.id && o.sent.ride !== undefined).map((o) => ({ s: o.sent, goods: [[o.item, o.n]], to: o.far, for: o.who.name }))), ...B.list.filter((p) => p.from === t.id && !p.here).map((p) => ({ s: p.sent, goods: p.goods, to: p.to, for: p.for === 'gift' ? p.who.name : p.for === 'home' ? 'your house' : 'your workshop' }))]; top.textContent = this.who(t); const kids = [];
      if (H.length) kids.push(el('h3', {}, 'What came back'), ...H.map((p) => row({ 'data-held': p.id }, p.goods[0][0], cap(goodsOf(p.goods)), `Nobody in ${(l.town(p.to) || { name: 'that town' }).name} could take it.`, el('button', { class: 'main', onclick: () => { p.goods = p.goods.map(([id, n]) => [id, n - m.add(id, n)]).filter((e) => e[1] > 0); if (!p.goods.length) B.drop(p); else M.ui.toast('Your bag is too full for all of it.'); this.app.sound.play('step', 0.4); M.r.redress(); M.fresh(); this.app.changed(); draw(); } }, 'Take it back'))));
      if (L.length) kids.push(el('h3', {}, 'What your customers wait for'), ...L.map(({ q, o, n }) => {
        const c = P.quote(t, o.far), T = l.town(o.far), have = m.count(o.item), late = o.due !== undefined && !['here', 'war', 'gone', 'way'].includes(c.no) && l.year + c.h / HOURS > o.due, note = [`For ${o.who.name} in ${T.name}${o.due === undefined ? '' : `, due in ${hours((o.due - l.year) * HOURS)}`}.`, this._say(c, t, T.name)]; if (late) note.push('That is too late.'); if (have < n && !['here', 'war', 'gone', 'way'].includes(c.no)) note.push(`You carry ${have} of ${n}.`);
        return row({ 'data-order': o.id }, o.item, cap(many(o.item, n)), note.join(' '), el('button', { class: 'main', disabled: !!c.no || have < n || m.gold < c.fee, onclick: () => { const fine = this.S.fineOf(q, o.item, m.craftFor ? m.craftFor(o.item) : 0), s = P.send(q, o, 'courier', t); if (!s) { M.ui.toast('Nobody can go just now.'); draw(); return; } o.fine = fine; m.take(o.item, n); m.gold -= s.fee; if (M.track === o.id) M.track = null; this._off(t, s.ride); M.say(`On its way to ${T.name}. ${cap(hours(c.h))}, and it is there.`); draw(); } }, c.no ? (c.no === 'away' ? 'Nobody is here' : 'Cannot go') : `Send it, ${coins(c.fee)}`));
      }));
      kids.push(el('h3', {}, 'To somebody, or to a house of yours')); if (A.length) kids.push(...A.map((a) => { const c = P.quote(t, a.to), T = l.town(a.to), stop = c.no && c.no !== 'away', why = this._say(c, t, T.name); return row({ 'data-to': a.who ? a.who.key : `${a.for}${a.to}` }, a.for === 'gift' ? 'ring' : a.for === 'home' ? 'bread' : 'hammer', a.name, `${a.who && a.who.job ? `${cap(a.who.job)}. ` : ''}${why}`, el('button', { disabled: !!stop || !some, onclick: () => this.pack(t, a) }, stop ? 'Cannot go' : !some ? 'Nobody is here' : a.for === 'gift' ? 'Choose a present' : 'Choose what')); })); else kids.push(el('p', { class: 'none' }, B.list.some((p) => p.for === 'gift' && !p.here) ? 'Whoever you know in other towns has something on the way already.' : 'You know nobody in another town yet, and nothing there is yours. Talk to people on your travels, and you can send them something from here.'));
      if (on.length) kids.push(el('h3', {}, 'On the road'), ...on.map((e) => { const T = l.town(e.to), r = riderOf(l, e.s.ride), y = l.year, n = T ? T.name : 'a town that is no more', back = r ? r.y2 : e.s.y2; return row({}, e.goods[0][0], cap(goodsOf(e.goods)), `For ${e.for} in ${n}. ${r && r.halt ? 'The courier has turned round and is' : y < e.s.y1 ? `There in ${hours((e.s.y1 - y) * HOURS)}. The courier is` : 'It must be there by now. The courier is'} back in ${hours((back - y) * HOURS)}, and then you know more.`); }));
      body.replaceChildren(...kids); body.scrollTop = y;
    }; if (M.track === `post${t.id}`) M.track = null; /* found */ draw(); M.sheet('post', 'tall shop parcels post', `Couriers of ${t.name}`, top, body);
  }
  // What goes into the parcel. a: one of the addresses (parcels.js)
  pack(t, a) {
    const m = this.m, M = this.M, l = this.l, T = l.town(a.to), gift = a.for === 'gift', put = new Map(), step = { v: 1 }, mine = (i) => m.spare(i), body = el('div', { class: 'pages' }), say = el('p', { class: 'note', role: 'status' }), total = () => [...put.values()].reduce((s, n) => s + n, 0), draw = () => {
      const y = body.scrollTop, c = this.P.quote(t, a.to), L = [...new Set(m.bag.map((e) => e[0]))].filter((i) => ITEMS[i] && ITEMS[i].k !== 'quest' && !ITEMS[i].issued && !textOf(i) && mine(i) > 0), G = [...put], n = total(); say.textContent = c.no ? (c.no === 'away' ? this.who(t) : this._say(c, t, T.name)) : `${this._say(c, t, T.name)} ${n ? (gift ? `A present for ${a.who.name}.` : n >= LOAD ? `More does not fit ${FIT[c.how] ? FIT[c.how][2] : 'into one bag'}.` : '') : gift ? 'One thing, chosen well.' : 'Tap what you want to send, and tap again for more; after the last one it starts over.'}`.trim();
      body.replaceChildren(L.length ? el('div', { class: 'grid' }, ...L.map((i) => { const k = put.get(i) || 0, b = M.slot(i, mine(i), () => { if (gift) { put.clear(); if (!k) put.set(i, 1); } else { const top = Math.min(mine(i), LOAD - total() + k); if (k >= top) put.delete(i); else put.set(i, Math.min(top, k + step.v)); } this.app.sound.play('tap', 0.4); draw(); }, { sel: k > 0 }); if (k && !gift) b.append(el('strong', { class: 'took' }, String(k))); return b; })) : el('p', { class: 'none' }, 'There is nothing in your bag that one could send.'), el('div', { class: 'end' }, el('button', { class: 'main', disabled: !!c.no || !n || m.gold < c.fee, onclick: () => {
        const p = this.B.send(t, a, G, m.uid); if (!p) { M.ui.toast(this.B.list.length >= 24 ? 'You have enough on the road already.' : 'Nobody can go just now.'); draw(); return; } for (const [i, k] of G) m.take(i, k); m.gold -= p.sent.fee; this._off(t, p.sent.ride); M.say(`On its way to ${T.name}. ${cap(hours(c.h))}, and it is there.`); this.open(t); } }, n ? `Send ${G.length > 3 ? `${n} things` : goodsOf(G)}, ${coins(c.fee)}` : m.gold < c.fee ? `That costs ${coins(c.fee)}` : 'Send it'), el('button', { onclick: () => this.open(t) }, 'Back'))); body.scrollTop = y;
    }; draw(); M.sheet('post', 'wide tall trade post', `To ${a.name}`, el('div', { class: 'above' }, say, gift ? null : M.ui.choice('At a time', [[1, '1'], [5, '5'], [999, 'All']], 1, (v) => { step.v = v; }, 'tight')), body);
  }
}
