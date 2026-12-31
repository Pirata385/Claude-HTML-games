// Talking to the people of a caravan: what is on their cart, goods for goods, where they are going, and a parcel that they
// take along. The rules are in life/caravans.js, mortal/vans.js and inside/post.js.
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { ITEMS } from '../mortal/items.js';
import { share } from '../mortal/citizen.js';
import { cartOf, sidesOf, purseOf, eraOf, asks, pays, counts, fair, hours, wayWords } from '../mortal/vans.js';
import { bound, hoursTo, REST } from '../life/caravans.js';
import { HOURS } from '../life/calendar.js';
const low = (id) => ITEMS[id].n.toLowerCase(), many = (id, n) => `${n > 1 ? `${n} × ` : ''}${low(id)}`, listed = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || '');
export class VanUi {
  constructor(M) { this.M = M; }
  get m() { return this.M.m; } get l() { return this.M.l; } get S() { return this.M.L.stead.shops; } get app() { return this.M.app; }
  // What is on the cart: the same for as long as it is on this way.
  cart(u) { const B = this.M.stalls, id = `van${u.id}.${u.nth || 0}`; let S = B.get(id); if (!S) { if (B.size > 60) B.clear(); B.set(id, (S = { list: cartOf(this.l, u), purse: purseOf(this.l, u) })); } return S; }
  // Orders of the player's workshops that wait to be sent somewhere: [{ q, o, n: how many are still missing }]
  waiting() { return this.S.list.filter((q) => q.l > 0).flatMap((q) => q.orders.filter((o) => o.far !== undefined && !o.sent && !o.k && !o.ready && this.l.town(o.far)).map((o) => ({ q, o, n: o.n - (o.got || 0) }))); }
  // ---- in a talk. T: see trades.js
  asks(T) {
    const u = T.a.unit; if (!u || u.kind !== 'caravan' || u.post || T.wanted || T.tie() < -30) return []; const O = [T.btn('Show me your goods', () => this.trade(T, u), 'main'), T.btn('Swap something', () => this.swap(T, u))]; if (u.state === 'rest' && this.waiting().length) O.push(T.btn('Take a parcel along for me', () => this.parcels(T, u), 'main')); O.push(T.btn('Where are you going?', () => { T.say(this.tell(u)); T.back(); })); return O;
  }
  tell(u) {
    const l = this.l, t = bound(l, u), f = l.town(u.from), h = t && hoursTo(l, u, t.id), S = sidesOf(l, u), want = t && S.dear.length ? ` They are short of ${listed(S.dear.slice(0, 3).map(low))} there, so that is what we pay well for.` : ''; if (u.state === 'broken') return `Nowhere, as you can see. It takes ${hours(u.snag ? u.snag[1] - u.t : 1)} until that wheel turns again.${t ? ` And then to ${t.name}, with our ears hanging.` : ''}`;
    if (!t) return 'We have not made up our minds yet. The mule has, but nobody asks the mule.'; return u.state === 'rest' ? `We stay for another ${hours(REST - u.t)}, and then it is on to ${t.name}${h ? `, ${hours(h - REST + u.t)} from here if the wheels hold` : ''}.${want}` : `To ${t.name}. ${h ? `We are there in ${hours(h)}, if the wheels hold.` : ''}${f ? ` We come from ${f.name}.` : ''}${want}`;
  }
  // ---- for coins
  trade(T, u) { const S = sidesOf(this.l, u), M = this.M, at = S.from ? ` from ${S.from.name}` : ''; M.trade(T.a, T.p, { k: u.k }, eraOf(this.l, u), { S: this.cart(u), title: `Caravan${at}`, ask: (i, tie, sp) => asks(S, i, tie, sp), pay: (i, tie, sp) => pays(S, i, tie, sp), done: () => {}, note: `${S.cheap.length && S.from ? `${cap(listed(S.cheap.slice(0, 3).map(low)))} ${S.cheap.length > 1 ? 'are' : 'is'} cheap here: there is plenty of it in ${S.from.name}.` : 'Tap a thing to buy or sell it.'}${S.to && S.dear.length ? ` They pay well for ${listed(S.dear.map(low))}, which ${S.to.name} is short of.` : ''}` }); }
  // ---- goods for goods
  swap(T, u) {
    const m = this.m, M = this.M, C = this.cart(u), S = sidesOf(this.l, u), give = new Map(), take = new Map(), body = el('div', { class: 'pages' }), many_ = { v: 1 }, tie = () => m.tie(T.key), sp = () => m.tongue, k = { k: u.k }, off = share(m, this.l, k.k, true), up = share(m, this.l, k.k, false);
    const mine = (i) => m.spare(i), theirs = () => C.list.filter(([i, n]) => n > 0 && !S.dear.includes(i)), own = () => [...new Set(m.bag.map((e) => e[0]))].filter((i) => ITEMS[i].k !== 'quest' && !ITEMS[i].issued && mine(i) > 0 && counts(S, i, tie(), sp()) > 0), put = (L, i, top) => { const n = L.get(i) || 0; L.set(i, n >= top ? 0 : Math.min(top, n + many_.v)); if (!L.get(i)) L.delete(i); this.app.sound.play('tap', 0.4); draw(); };
    const say = el('p', { class: 'note', role: 'status' }), draw = () => {
      const y = body.scrollTop, G = [...give], K = [...take], F = fair(S, G.map(([i, n]) => [i, n * up]), K.map(([i, n]) => [i, n * off]), tie(), sp()), ok = F.ok && K.length > 0; say.textContent = !K.length ? 'Tap what you want of theirs, and what you give for it. Tap again for more; after the last one it starts over.' : ok ? (F.give > F.take * 1.25 ? 'They try not to smile. You are giving more than you would have to.' : 'They nod. That is a fair deal.') : G.length ? `They shake their heads. About ${Math.max(1, Math.ceil(F.lacks))} coins’ worth is missing.` : 'And what do they get for it?';
      const cell = (L, i, top, worth) => { const n = L.get(i) || 0, b = M.slot(i, top, () => put(L, i, top), { sel: n > 0, price: worth }); if (n) b.append(el('strong', { class: 'took' }, String(n))); return b; }; body.replaceChildren(el('div', { class: 'stall' }, el('section', {}, el('h3', {}, 'On their cart'), theirs().length ? el('div', { class: 'grid' }, ...theirs().map(([i, n]) => cell(take, i, n, Math.max(1, Math.round(asks(S, i, tie(), sp()) * off))))) : el('p', { class: 'none' }, 'Nothing is left.')), el('section', {}, el('h3', {}, 'In your bag'), own().length ? el('div', { class: 'grid' }, ...own().map((i) => cell(give, i, mine(i), Math.max(1, Math.round(counts(S, i, tie(), sp()) * up))))) : el('p', { class: 'none' }, 'Nothing that they would want.'))), el('div', { class: 'end' }, el('button', { class: 'main', disabled: !ok, onclick: () => deal(G, K, F) }, K.length ? `Give ${G.length ? listed(G.map(([i, n]) => many(i, n))) : 'nothing'} for ${listed(K.map(([i, n]) => many(i, n)))}` : 'Shake hands on it'))); body.scrollTop = y;
    }, deal = (G, K, F) => { for (const [i, n] of G) m.take(i, n); const got = K.map(([i, n]) => [i, m.add(i, n)]); if (got.some(([, n], j) => n < K[j][1])) { for (const [i, n] of got) if (n) m.take(i, n); for (const [i, n] of G) m.add(i, n); M.ui.toast('Your bag is too full for that.'); return; } for (const [i, n] of K) { const e = C.list.find((q) => q[0] === i); e[1] -= n; } C.list = C.list.filter((q) => q[1] > 0); for (const [i, n] of G) { const e = C.list.find((q) => q[0] === i); if (e) e[1] += n; else C.list.push([i, n]); } give.clear(); take.clear(); M.H.learn('speech', 0.6 + F.take * 0.02); if (F.take > 8) m.bond(T.key, Math.min(3, F.take * 0.04)); this.app.sound.play('lift', 0.6); M.r.redress(); M.fresh(); this.app.changed(); draw(); say.textContent = 'Done, and a handshake on top.'; };
    draw(); M.sheet('trade', 'wide tall trade swap', 'Goods for goods', el('div', { class: 'above' }, say, M.ui.choice('At a time', [[1, '1'], [5, '5'], [999, 'All']], 1, (v) => { many_.v = v; }, 'tight')), body);
  }
  // ---- parcels
  parcels(T, u) {
    const m = this.m, M = this.M, l = this.l, body = el('div', { class: 'pages' }), draw = () => {
      const L = this.waiting(), here = l.town(u.from); body.replaceChildren(...(L.length ? L.map(({ q, o, n }) => {
        const c = this.S.post.offer(u, o.far), t = l.town(o.far), have = m.count(o.item), late = o.due !== undefined && !c.no && l.year + c.h / HOURS > o.due, due = o.due === undefined ? '' : `, due in ${hours((o.due - l.year) * HOURS)}`, note = [`For ${o.who.name} in ${t.name}${due}.`]; if (c.no) note.push(t === here ? 'That is here. Go and knock.' : c.no === 'war' ? `There is war with ${t.name}, and they are not that kind of people.` : 'They know no way there.'); else { note.push(`They can be there in ${hours(c.h)}, if the wheels hold.`); if (late) note.push('That is too late.'); if (c.camp) note.push(`${c.camp.name || 'Bandits'}: they sit by that road.`); if (have < n) note.push(`You carry ${have} of ${n}.`); }
        return el('div', { class: 'quest', 'data-order': o.id }, el('div', { class: 'pic big', html: glyph(o.item) }), el('div', { class: 'grow' }, el('b', {}, many(o.item, n).replace(/^./, (s) => s.toUpperCase())), el('p', { class: 'step' }, note.join(' '))), el('div', { class: 'acts' }, el('button', { class: 'main', disabled: !!c.no || have < n || m.gold < c.fee, onclick: () => { const fine = this.S.fineOf(q, o.item, m.craftFor ? m.craftFor(o.item) : 0), s = this.S.post.send(q, o, 'caravan', u); if (!s) { M.ui.toast('They have no room for it.'); return; } o.fine = fine; m.take(o.item, n); m.gold -= s.fee; if (M.track === o.id) M.track = null; this.app.sound.play('lift', 0.6); M.r.redress(); M.fresh(); this.app.changed(); M.say(`On the cart. It is in ${t.name} in ${hours(c.h)}, if the wheels hold.`); draw(); } }, c.no ? 'Cannot go' : `Send it, ${c.fee} ${c.fee === 1 ? 'coin' : 'coins'}`)));
      }) : [el('p', { class: 'none' }, 'Everything that waited is on its way.')])); }; draw(); M.sheet('parcels', 'shop parcels', 'Parcels for the caravan', el('p', { class: 'note' }, `${wayWords(l, u)} Whatever you give them, they bring first. It is cheap, and now and then a wheel breaks.`), body);
  }
}
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
