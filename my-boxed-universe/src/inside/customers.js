// People who walk into a workshop while its owner is there. They come in by the door, look at a rack, take something to the
// counter and pay, or they wait there because they want something made, or fetch what they have ordered. While nobody
// watches, shops.js does the same with numbers. a.buyer: { step, deal, ask, fetch, t }
import { ITEMS } from '../mortal/items.js';
import { HOURS_PER_YEAR } from '../life/eras.js';
import { flowOf } from './shops.js';
import { clamp } from '../core/noise.js';
import { fallIll } from '../mortal/healing.js';
const R = Math.random, low = (id, n) => `${n > 1 ? `${n} × ` : ''}${ITEMS[id].n.toLowerCase()}`, PATIENCE = 45;
export class Customers {
  constructor(V) { this.V = V; this.t = 4; }
  get S() { return this.V.L.stead.shops; } get q() { return this.V.shop; } get H() { return this.V.H; }
  begin() { this.t = 3 + R() * 5; }
  // Whoever stands at the counter with a wish that nobody has heard yet.
  get waiting() { return this.V.folk.find((a) => a.buyer && (a.buyer.ask || a.buyer.fetch || a.buyer.ill) && a.buyer.step === 3 && !a.goes && !a.dead) || null; }
  // Once a second. Somebody new at the door?
  beat() {
    const V = this.V, q = this.q, h = V.app.time, m = V.r.me; if (!q || !m || h < 7 || h > 20) return; if (q.shut) { for (const a of V.folk) if (a.buyer && a.buyer.step !== 3 && !a.goes && !a.dead) this.leave(a); /* those who already stand at the counter are still heard */ } for (const a of V.folk) if (a.buyer && a.buyer.step === 3 && !a.call && !(a.heed > 0) && !a.goes && (a.buyer.t -= 1) < 0) { if (a.buyer.ask) this.H.say(`${a.who.name} leaves a note on the counter and goes.`); else if (a.buyer.ill) { a.buyer.ill = null; this.H.say(`${a.who.name} goes home as ill as before.`); } this.leave(a); }
    if (q.shut) return; const inside = V.folk.filter((a) => a.buyer && !a.goes).length; if ((this.t -= 1) > 0 || inside >= 1 + q.l) return; this.t = clamp(26 / flowOf(q, V.t, 1) * (0.6 + R() * 0.8), 8, 70); const here = new Set(V.folk.map((a) => a.p && a.p.key)), ok = (p) => p.who.age >= 9 && p.who.job !== 'ruler' && !here.has(p.key) && V._real(p) && !(q.help && q.help.key === p.key), y = V.life.year;
    const o = q.orders.find((e) => e.ready && y >= e.at); if (o) { const p = V.all.find((e) => e.key === o.who.key && ok(e)); if (p) { this.come(p, { fetch: o }); return; } this.S.done(q, o); this.H.say(`A neighbour fetches the ${low(o.item, o.n)} for ${o.who.name}.`); this.pay(); return; }
    const L = V.all.filter(ok); if (!L.length) return; let p = L[Math.floor(R() * L.length)]; /* most of those who come to a healer do not want to buy anything */ if (q.trade === 'healer' && V.folk.filter((a) => a.buyer && a.buyer.ill && !a.goes).length < 3 && R() < (V.t.sick > 0 ? 0.85 : 0.6)) { this.t = Math.max(this.t, 34); /* each of them takes a while */ this.come(p, { ill: fallIll(R, V.t.sick > 0) }); return; } let ask = q.asks.find((e) => !e.told && L.some((r) => r.key === e.who.key)) || null; if (ask) p = L.find((r) => r.key === ask.who.key); else if (q.asks.length < 3 && p.who.age >= 16 && R() < 0.24) { ask = this.S.ask(q, { key: p.key, name: p.who.name }, m.skill('craft')); if (ask) q.asks.push(ask); } if (ask) ask.told = true; this.come(p, { ask });
  }
  come(p, o) { const a = this.V._person(p, false, { step: 0, ...o }); this.V.app.sound.play('step', 0.3); return a; }
  leave(a) { const H = this.V.hall; a.goes = true; a.at = null; a.spot = null; a.call = null; this.V._route(a, [H.x, H.y, H.z - 0.4]); }
  // Before the counter, beside whoever stands there already.
  counter(a) { const V = this.V, H = V.hall, c = H.plan.props.find((p) => p.k === 'COUNTER'); if (!c) { this.leave(a); return; } const n = V.folk.filter((b) => b !== a && b.buyer && b.buyer.step === 3 && !b.goes).length, [x, , z] = H.world(c, [0, -0.8, 0.8, 1.6][n % 4], 0.85); a.at = null; a.spot = [x, H.y + c.y, z, Math.PI]; a.then = 'talk'; a.wait = 1.6 + R(); V._route(a, a.spot); }
  // What next? Called by the house when somebody has arrived and waited.
  choose(a) {
    const V = this.V, b = a.buyer, q = this.q; if (!q) { this.leave(a); return; } if (b.step === 6) b.step = 0; if (b.step === 0) { if (b.ask || b.fetch || b.ill) { /* one after the other; the rest sit down */ if (b.ill && V.folk.some((e) => e !== a && e.buyer && e.buyer.step === 3 && !e.goes)) { const l = V._spots('sit'); b.step = 6; if (l.length && !(a.at && a.act === 'seat')) { V._go(a, l[Math.floor(R() * l.length)], 'seat', 5); return; } a.wait = 3; return; } b.step = 3; b.t = PATIENCE; this.counter(a); return; } b.step = 1; const l = V._spots('wares'); if (!l.length || !q.goods.length) { V._stroll(a, 2 + R() * 2, ['front']); b.step = 4; if (!q.goods.length && !this.told) { this.told = true; this.H.say(`${a.who.name} looks at the empty racks.`); } return; } V._go(a, l[Math.floor(R() * l.length)], '', 2.5 + R() * 4); return; }
    if (b.step === 1) { const d = this.S.tempt(q); if (d && d.id) { b.deal = d; b.step = 2; this.counter(a); return; } if (d && d.dear && R() < 0.5) this.H.say(`${a.who.name} looks at the price of the ${low(d.dear, 1)} and puts it back.`); if (!b.again && R() < 0.4) { b.again = true; const l = V._spots('wares'); if (l.length) { V._go(a, l[Math.floor(R() * l.length)], '', 2 + R() * 3); return; } } this.leave(a); return; }
    if (b.step === 2) { const d = b.deal; if (this.S.sell(q, d)) { this.H.say(`${a.who.name} buys ${low(d.id, d.n)}.`); this.H.learn('speech', 0.6 + d.cost * 0.01); V.wares(); this.pay(); } this.leave(a); return; }
    if (b.step === 3) { if (b.fetch) { const o = b.fetch; if (q.orders.includes(o)) { this.S.done(q, o); this.H.m.bond(o.who.key, 5, { who: this.H.known(a) }); this.H.say(`${a.who.name} fetches the ${low(o.item, o.n)}.`); this.pay(); } this.leave(a); return; } /* somebody with a wish does not go away at once */ if (b.ill || (b.ask && q.asks.includes(b.ask))) { a.act = 'talk'; a.wait = 2; return; } this.leave(a); return; } this.leave(a);
  }
  // What is in the till goes into the purse of whoever stands beside it, but not the wage of whoever helps here.
  pay() { const q = this.q, m = this.H.m, n = q && m ? this.S.mine(q) : 0; if (n < 1) return 0; q.till -= n; m.gold += n; this.H.say(`+${n} coins`); this.V.app.sound.play('tap', 0.7); this.H.hud.fresh(); this.V.app.changed(); return n; }
}
export const hoursTo = (y, now) => Math.max(0, Math.round((y - now) * HOURS_PER_YEAR));
