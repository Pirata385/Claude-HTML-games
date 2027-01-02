// At the harbour office: where passengers go from here, what lies at the quay and who takes one's goods along, and what
// the crates cost here and elsewhere. The rules are in life/cargo.js and mortal/sailor.js.
import { el } from './dom.js';
import { SHIPS } from '../life/ships.js';
import { CARGO, trades, askOf, bidOf, elsewhere, loadOf, listCargo, open, bill } from '../life/cargo.js';
import { shipsOf, wayWords, bound, leavesIn, blockaded } from '../life/fleets.js';
import { port } from '../life/seaways.js';
import { isA } from '../mortal/jobs.js';
const coins = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'coin' : 'coins'}`, hours = (h) => (h < 1 ? 'within the hour' : h < 1.5 ? 'in an hour' : `in ${Math.round(h)} hours`);
export const swatch = (id) => el('i', { class: 'crate', style: `background:rgb(${CARGO[id].c.join()})` });
export class HarbourUi {
  constructor(M) { this.M = M; this.tab = 'ships'; this.n = 6; }
  get m() { return this.M.m; } get l() { return this.M.l; } get H() { return this.M.H; } get app() { return this.M.app; }
  // What the office keeps of every deal: less from those whose trade it is.
  get cut() { return isA(this.m, 'trader') ? 0.02 : 0.06; }
  tabs() { return [['ships', 'Ships'], ['prices', 'Prices'], ['travel', 'Passage']]; }
  open(g, tab) {
    const l = this.l, t = g.t, body = el('div', { class: 'pages harbour' }); this.g = g; if (tab) this.tab = tab; const T = this.tabs(), draw = this.draw = () => { const y = body.scrollTop; body.replaceChildren(...(this[`_${this.tab}`] || this._ships).call(this, t).filter(Boolean)); body.scrollTop = y; }; if (!T.some((q) => q[0] === this.tab)) this.tab = 'ships'; if (!port(l, t)) { this.M.tickets(g, this.H.garage.places(g)); return; }
    this.M.sheet('harbour', 'tall ways harboursheet', `Harbour of ${t.name}`, this.M.ui.choice('At the harbour', T, this.tab, (v) => { this.tab = v; draw(); body.scrollTop = 0; }, 'tabs'), body); draw();
  }
  _purse() { const m = this.m, S = m.sea; return el('div', { class: 'above' }, el('p', { class: 'note' }, m.divine ? 'Nobody asks a god for coins.' : `You have ${coins(m.gold)}.`), !m.divine && S.owed ? el('button', { class: 'main', onclick: () => { m.gold += S.owed; S.owed = 0; this.app.sound.play('tap', 0.7); this._done(); } }, `Collect ${coins(S.owed)}`) : null); }
  _done() { this.M.fresh(); this.app.changed(); if (this.draw) this.draw(); }
  // ---- who lies here, who is expected, and whose cargo one may have a share in
  _ships(t) {
    const l = this.l, m = this.m, here = shipsOf(l).filter((s) => s.st === 'port' && s.from === t.id && !s.own), due = shipsOf(l).filter((s) => (s.st === 'sea' || s.st === 'fight') && s.to === t.id && s.aim !== 'watch' && !s.own), can = new Set(open(l, t)), S = m.sea.shares, who = (s) => { const k = l.realm(s.k); return `${SHIPS[s.c].n} of the ${k ? k.name : 'free captains'}`; }, shut = blockaded(l, t);
    const row = (s) => { const L = loadOf(l, s), q = can.has(s) && !shut ? bound(l, s, t) : null, had = S.find((e) => e.s === s.id && e.nth === s.nth); let share = null; if (q && L.length && !had && !m.divine && S.length < 12) { const [id, most] = L[0], n = Math.min(this.n, most), cost = bill(l, t, id, n, this.cut, true, false); share = el('button', { class: 'main small', disabled: m.gold < cost, onclick: () => { if (m.gold < cost) return; m.gold -= bill(l, t, id, n, this.cut, true, true); s.next = q.t.id; S.push({ s: s.id, nth: s.nth || 0, k: s.k, name: s.name, a: t.id, b: q.t.id, id, n, paid: cost }); this.app.sound.play('tap', 0.7); this.M.say(`${n} crates of ${CARGO[id].n.toLowerCase()} on the ${s.name} are yours. You hear of it when they are sold in ${q.t.name}.`, true); this._done(); } }, `Share: ${coins(cost)}`); }
      return el('div', { class: 'line' }, el('span', { class: 'grow' }, el('b', {}, `The ${s.name}`), el('small', {}, `${who(s)}. ${s.r === 'war' ? 'A ship of the navy, and no business of yours.' : q ? `Sails ${hours(leavesIn(l, s))} for ${q.t.name}. ${L.length ? `Loads ${listCargo(L)}.` : ''}` : shut ? 'Cannot leave.' : s.hp < 0.4 ? 'In repair.' : 'Waits for orders.'}${share ? ` ${Math.min(this.n, L[0][1])} crates of ${CARGO[L[0][0]].n.toLowerCase()} fetch about ${coins(bill(l, q.t, L[0][0], Math.min(this.n, L[0][1]), this.cut, false, false))} there.` : ''}${had ? ` ${had.n} crates of ${CARGO[had.id].n.toLowerCase()} are yours.` : ''}`)), share); };
    return [this._purse(), shut ? el('p', { class: 'note warn' }, 'Enemy ships lie before the harbour. Nothing goes in or out.') : null, here.some((s) => can.has(s)) && !m.divine ? this.M.ui.choice('Crates in a share', [[3, '3'], [6, '6'], [12, '12']], this.n, (v) => { this.n = v; this.draw(); }, 'tight') : null, el('h3', {}, 'At the quay'), ...(here.length ? here.map(row) : [el('p', { class: 'none' }, 'No ship lies here now.')]), due.length ? el('h3', {}, 'Expected') : null, ...due.map((s) => el('div', { class: 'line' }, el('span', { class: 'grow' }, el('b', {}, `The ${s.name}`), el('small', {}, `${who(s)}. ${wayWords(l, s)} ${s.r === 'trade' ? `Brings ${listCargo(loadOf(l, s))}.` : ''}`)))), S.length && !m.divine ? el('h3', {}, 'Your shares') : null, ...(m.divine ? [] : S.map((q) => { const s = shipsOf(l).find((e) => e.id === q.s); return el('div', { class: 'line' }, el('span', { class: 'grow' }, el('b', {}, `${q.n} ${q.n === 1 ? 'crate' : 'crates'} of ${CARGO[q.id].n.toLowerCase()}`), el('small', {}, `On the ${q.name}. ${s ? wayWords(l, s) : 'Nobody knows where it is.'}`)), el('span', { class: 'num' }, coins(q.paid))); })), el('p', { class: 'note' }, 'A share is paid out when the ship has sold its cargo. The captain keeps a fifth of the gain. What sinks is lost.')];
  }
  // ---- what the crates cost
  _prices(t) {
    const l = this.l, M = trades(l, t), row = (id) => { const o = elsewhere(l, t, id, this.cut)[0]; return el('div', { class: 'line' }, swatch(id), el('span', { class: 'grow' }, el('b', {}, CARGO[id].n), el('small', {}, o ? `${o.t.name} pays ${o.bid}` : 'No other harbour can be reached')), el('span', { class: 'num' }, M.makes.includes(id) || !M.wants.includes(id) ? `${askOf(l, t, id, this.cut)}` : `${bidOf(l, t, id, this.cut)}`, el('small', {}, M.makes.includes(id) ? 'a crate' : M.wants.includes(id) ? 'they pay' : 'a crate'))); }, rest = Object.keys(M.of).filter((id) => !M.makes.includes(id) && !M.wants.includes(id));
    return [el('p', { class: 'note' }, 'Prices of one crate. They follow the land, the season, and whatever was sold last.'), el('h3', {}, 'Made here'), ...M.makes.map(row), el('h3', {}, 'Wanted here'), ...M.wants.map(row), el('h3', {}, 'Neither scarce nor cheap'), ...rest.map(row)];
  }
  // ---- passengers
  _travel(t) { const L = this.H.garage.places(this.g); return [this._purse(), ...(L.length ? L.map((d) => this.M.passage(this.g, d)) : [el('p', { class: 'none' }, 'No other harbour can be reached from here.')])]; }
}
