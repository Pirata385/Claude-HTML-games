// The letterbox of a workshop: a stack of envelopes, and the sheet of paper that comes out of one. And the orders of the
// shop on their way: who carries them, how long it takes and what it costs. Rules: inside/post.js, words: inside/letters.js.
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { ITEMS } from '../mortal/items.js';
import { wordsOf } from '../inside/letters.js';
import { FINE } from '../inside/shops.js';
import { hoursTo } from '../inside/customers.js';
import { WORK, lacks, siteOf } from '../mortal/townwork.js';
import { MISSIONS } from '../mortal/envoy.js';
import { raceOf } from '../life/races.js';
import { REST, find } from '../life/caravans.js';
import { hours, wayWords } from '../mortal/vans.js';
import { roomOf } from '../life/couriers.js';
const low = (id) => ITEMS[id].n.toLowerCase(), many = (id, n) => `${n > 1 ? `${n} × ` : ''}${low(id)}`, inHours = (h) => (h < 1 ? 'within the hour' : h === 1 ? 'in an hour' : h < 36 ? `in ${h} hours` : `in ${Math.round(h / 24)} days`);
const SEAL = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3c4 0 5 3 9 4s7 1 9 5-1 6 0 10 4 5 2 9-5 3-8 6-3 7-7 8-6-2-10-2-7 2-10-1-2-6-4-10-5-5-4-9 4-4 6-8 1-7 5-9 8-3 12-3z"/><circle cx="24" cy="24" r="13.5"/><g>MARK</g></svg>', CROWN = '<path d="M15 30l-2-12 6 5 5-8 5 8 6-5-2 12z"/>', KNOT = '<path d="M17 17l14 14M31 17L17 31"/>';
export const seal = (crown) => el('span', { class: `seal${crown ? ' crown' : ''}`, html: SEAL.replace('MARK', crown ? CROWN : KNOT) });
export const titleOf = (o) => (o.k === 'site' ? `${o.again ? 'Raise again' : 'Build'} ${WORK[o.w].n}` : o.k === 'mission' ? null : `${o.n > 1 ? `${o.n} × ` : ''}${ITEMS[o.item].n}`);
export class LetterUi {
  constructor(T) { this.T = T; }
  get M() { return this.T.M; } get m() { return this.M.m; } get l() { return this.M.l; } get S() { return this.T.S; } get P() { return this.S.post; } get app() { return this.M.app; }
  // A village whose people fly sends nobody down the road.
  _air(q) { const t = this.l.town(q.town); return !!(t && raceOf(t.cul).fly); }
  town(id) { return (this.l.town(id) || {}).name || 'a town that is no more'; }
  realm(id) { return (this.l.realm(id) || {}).name || 'realm that is no more'; }
  // ---- the box
  open(q) {
    const L = this.P.box(q), road = q.mail.filter((e) => !e.in).length, mine = this.m.calling && this.m.calling.id === q.trade; this.app.sound.play('step', 0.4); const rows = L.map((e) => { const t = this.l.town(e.from), k = t && this.l.realm(t.k); return el('button', { class: `env${e.read ? ' read' : ''}`, 'data-letter': e.id, onclick: () => this.read(q, e) }, seal(e.ruler), el('span', { class: 'grow' }, el('b', {}, e.ruler && k ? `From the ${k.name}` : `${e.who.name}, ${this.town(e.from)}`), el('small', {}, !e.read ? 'Not opened yet' : e.k === 'paid' ? `${e.pay} coins` : e.job ? 'An errand' : `${many(e.item, e.n)}, ${e.pay} coins`))); });
    this.M.sheet('letters', 'letters', `Letterbox of ${q.name}`, el('div', { class: 'pages' }, ...(rows.length ? rows : [el('p', { class: 'none' }, q.fame < 8 ? 'Empty, but for a spider. Nobody beyond the last house has heard of you yet. Sell something, keep your word, and they will write.' : 'Empty. The courier comes when somebody has something to say.')]), ...(road && q.fame >= 60 ? [el('p', { class: 'note' }, 'People say that they have seen a courier on the road.')] : []), ...(mine ? [] : [el('p', { class: 'note' }, 'You can read the letters, but only somebody with the licence of this trade can answer them.')])));
  }
  read(q, e) {
    const first = !e.read; e.read = 1; this.app.sound.play('leaf', 0.5); const w = wordsOf(e, q, this.l, this.m.name), mine = this.m.calling && this.m.calling.id === q.trade, back = () => this.open(q), t = this.l.town(e.from), way = t && this.P.way(q, e.from), acts = []; if (first) this.app.changed();
    if (e.k === 'paid') acts.push(el('button', { class: 'main', onclick: () => { const c = this.P.cash(q, e); this.m.gold += c; this.app.sound.play('tap', 0.8); this.M.fresh(); this.M.say(`+${c} coins`); this.app.changed(); back(); } }, `Take the ${e.pay} coins`)); else acts.push(el('button', { class: 'main', disabled: !mine, onclick: () => this._accept(q, e) }, 'Accept'), el('button', { onclick: () => { this.P.drop(q, e); this.app.sound.play('step', 0.3); this.app.changed(); back(); } }, 'Decline')); acts.push(el('button', { onclick: back }, 'Back to the box'));
    this.M.sheet('letters', 'letters open', e.ruler ? 'A letter with a crown' : 'A letter', el('div', { class: 'letter' }, el('p', { class: 'ldate' }, `${w.from}, ${w.date}`), el('p', { class: 'hail' }, `${w.hail},`), ...w.text.map((s) => el('p', {}, s)), el('div', { class: 'lfoot' }, el('div', {}, el('p', { class: 'bye' }, `${w.end},`), el('p', { class: 'lname' }, w.sign)), seal(e.ruler))), el('p', { class: 'note' }, e.k === 'paid' ? '' : way ? `${w.from} lies ${way.len < 950 ? `${Math.round(way.len / 10) * 10} m` : `${(way.len / 1000).toFixed(1)} km`} from here by road.` : ''), el('div', { class: 'end' }, ...acts));
  }
  _accept(q, e) { const o = this.P.accept(q, e); if (!o) { this.M.ui.toast('That has been settled already.'); this.P.drop(q, e); this.open(q); return; } this.M.track = o.id; this.M.goalT = 0; this.app.sound.play('tap', 0.7); this.app.changed(); this.M.say(o.k === 'site' ? 'Accepted. The place is on your compass.' : o.k === 'mission' ? 'Accepted. You are expected.' : `Accepted. The ${low(o.item)} ${o.n > 1 || /s$/.test(low(o.item)) ? 'have' : 'has'} to be there ${inHours(o.h)}.`, true); this.M.close(); this.T.shop(q, 'orders'); }
  // ---- an accepted order, as a row on the page of orders
  row(q, o, draw, mine) {
    const m = this.m, S = this.S, T = this.T, y = this.l.year, note = [], acts = [], due = o.due === undefined ? '' : `due ${inHours(hoursTo(o.due, y))}`, btn = (t, fn, o2 = {}) => { acts.push(el('button', { ...o2, disabled: !mine || o2.disabled, onclick: fn }, t)); }, show = () => btn(this.M.track === o.id ? 'On the compass' : 'Lead me there', () => { this.M.track = o.id; this.M.goalT = 0; draw(); }, { 'aria-pressed': this.M.track === o.id ? 'true' : 'false' }), word = () => btn('Take back your word', () => { S.fail(q, o); m.bond(o.who.key, -6); this.app.changed(); draw(); });
    let title = titleOf(o); if (o.k === 'site') { const b = siteOf(this.l, o), L = lacks(o); note.push(`For ${o.who.name}${o.far !== undefined ? ` in ${this.town(o.far)}` : ''}, ${due}. ${o.pay} coins when it stands.`, L.length ? `Still needed there: ${L.map(([id, n]) => `${n} ${low(id)}`).join(', ')}.` : 'All the material is there. Bring your hands.', `${b ? Math.round(b.p * 100) : 0}% done.`); show(); word(); }
    else if (o.k === 'mission') { title = `${MISSIONS[o.m].n} ${this.realm(o.b)}`; note.push(`Speak to the ruler in ${this.town(o.far)}, ${due}. ${o.pay} coins.`, o.m === 'gift' ? `Bring a gift that is worth ${o.worth} coins or more.` : 'Three arguments, not one more.'); show(); word(); }
    else if (o.sent && o.sent.van !== undefined) { const f = find(this.l, o.id), u = f && f.u; note.push(`For ${o.who.name} in ${this.town(o.far)}, on the cart of a caravan.`, u ? wayWords(this.l, u) : 'It has been handed over.', `${o.pay} coins.`); if (u) this._van(u, btn, draw); }
    else if (o.sent) { const s = o.sent, off = y < s.y0, air = this._air(q); note.push(`For ${o.who.name} in ${this.town(o.far)}.`, off ? `${air ? 'The carriers leave' : 'The caravan leaves'} ${inHours(hoursTo(s.y0, y))}${air ? ' and are there' : ' and is there'} ${inHours(hoursTo(s.y1, y))}.` : `${air ? `In the air with ${s.by === 'caravan' ? 'the carriers' : 'a flier'}` : `On the road with ${s.by === 'caravan' ? 'a caravan' : 'a courier'}`}, there ${inHours(hoursTo(s.y1, y))}.`, `${o.pay} coins.`); }
    else if (o.ready) note.push(`Laid aside. ${o.who.name} comes for it ${inHours(hoursTo(o.at, y))}. ${o.pay} coins.`);
    else {
      const left = o.n - (o.got || 0), have = Math.min(left, m.count(o.item) + T._stored(q, o.item)), far = o.far !== undefined; note.push(`For ${o.who.name}${far ? ` in ${this.town(o.far)}` : ''}, ${due}.`, o.big ? `${o.got || 0} of ${o.n} delivered, ${have} here.` : `${have} of ${o.n} here.`, `${o.pay} coins.`); const fine = S.fineOf(q, o.item, m.craftFor ? m.craftFor(o.item) : 0); if (fine && have >= left) note.push(`${FINE[fine]}, by your hands.`);
      if (far) { const all = have >= left, air = this._air(q); for (const c of this.P.choices(q, o.far)) { if (!air) { if (c.by === 'caravan') this._cart(q, o, c, note, btn, draw); else this._room(q, o, c, note, btn, draw); continue; } if (c.no) { if (c.by === 'courier') note.push(c.no === 'war' ? 'There is war between you: only you yourself can get through.' : c.no === 'way' ? 'They know no way there.' : 'That town is no more.'); continue; } btn(`${c.by === 'courier' ? 'Flier' : 'Carriers'}, ${c.fee} coins, ${inHours(Math.max(1, Math.round(c.h)))}`, () => { m.gold -= c.fee; T._out(q, o.item, left); o.fine = fine; const s = this.P.send(q, o, c.by); if (!s) return; this.T.V.wares(); this.app.sound.play('lift', 0.5); this.M.fresh(); this.app.changed(); this.M.say(c.by === 'courier' ? 'One step off the edge, and it is on its way.' : `The carriers take it along. They leave ${inHours(hoursTo(s.y0, y))}.`); draw(); }, { class: all && c.by === 'courier' ? 'main' : '', disabled: !all || m.gold < c.fee, title: y + c.h / 96 > o.due ? 'Too late for the day that was agreed' : '' }); if (c.by === 'courier' && y + c.h / 96 > o.due) note.push('Even a courier would be late.'); } show(); }
      else if (o.big) btn(have >= left ? 'Hand it all over' : `Hand over ${have}`, () => { const n = have; T._out(q, o.item, n); this.app.sound.play('lift', 0.5); if (S.give(q, o, n)) { m.gold += o.pay; S.done(q, o, true); m.bond(o.who.key, 6); this.M.say(`+${o.pay} coins`); } this.T.V.wares(); this.M.fresh(); this.app.changed(); draw(); }, { class: 'main', disabled: !have });
      else btn('Lay it aside', () => { T._out(q, o.item, o.n); o.fine = fine; S.pack(q, o); this.T.V.wares(); this.app.sound.play('lift', 0.5); this.M.fresh(); this.app.changed(); draw(); }, { class: have >= left ? 'main' : '', disabled: have < left }); word();
    }
    return el('div', { class: `quest${o.ready || o.sent ? ' done' : ''}`, 'data-order': o.id }, el('div', { class: 'pic big', html: glyph(o.item) }), el('div', { class: 'grow' }, el('b', {}, title), el('p', { class: 'step' }, note.join(' '))), el('div', { class: 'acts' }, ...acts));
  }
  // Where the couriers are: they want to have it put into their hands as well.
  _room(q, o, c, note, btn, draw) {
    const t = this.l.town(q.town); if (c.no && c.no !== 'away') { note.push({ war: 'There is war between you: only you yourself can get through.', way: 'No courier knows a way there.', gone: 'That town is no more.' }[c.no] || 'Nobody here carries letters.'); return; }
    note.push(`The couriers are ${roomOf(t)}. They ride there in ${hours(c.h)}, for ${c.fee} ${c.fee === 1 ? 'coin' : 'coins'}.`); if (c.no) note.push(`All of them are on the road; the next one is back in ${hours(c.back)}.`); if (c.camp) note.push(`${c.camp.name || 'Bandits'}: they sit by that road. Drive them out, or take your chances.`); if (this.l.year + c.h / 96 > o.due) note.push('Even a courier would be late.');
    const id = `post${q.town}`, on = this.M.track === id; btn(on ? 'On the compass' : 'To the couriers', () => { this.M.track = on ? null : id; this.M.goalT = 0; draw(); }, { 'aria-pressed': on ? 'true' : 'false' });
  }
  // Where a caravan takes parcels: it wants to have them put into its hands.
  _cart(q, o, c, note, btn, draw) {
    if (!c.no) { const u = this.l.units.find((e) => e.id === c.van); note.push(`A caravan rests in ${this.town(u.from)} for another ${hours(REST - u.t)}. Take it there and talk to them: ${c.fee} ${c.fee === 1 ? 'coin' : 'coins'}, and it can be in ${this.town(o.far)} in ${hours(c.h)}.${this.l.year + c.h / 96 > o.due ? ' That is too late for the day that was agreed.' : ''}`); this._van(u, btn, draw); return; }
    if (c.no !== 'none') return; const n = this.P.coming(q.town); note.push(n ? `The next caravan should be here in ${hours(n.h)}.` : 'No caravan is on its way here just now. The map shows where they are.');
  }
  _van(u, btn, draw) { const id = `van${u.id}`, on = this.M.track === id; btn(on ? 'On the compass' : 'To the caravan', () => { this.M.track = on ? null : id; this.M.goalT = 0; draw(); }, { 'aria-pressed': on ? 'true' : 'false' }); }
  // Somebody waits for an answer: what they want, in one line.
  wish(o) { return o.k === 'site' ? [titleOf(o), `For ${o.who.name}, ${inHours(o.h)}. You bring ${Object.entries(WORK[o.w].need).map(([id, n]) => `${n} ${low(id)}`).join(', ')} and put it up. Pays ${o.pay} coins.`] : o.k === 'mission' ? [`${MISSIONS[o.m].n} ${this.realm(o.b)}`, `Go to ${this.town(o.far)}, ${inHours(o.h)}, and ${o.m === 'gift' ? `hand over a gift worth ${o.worth} coins or more` : o.m === 'pact' ? 'win them over' : 'end the war'}. Pays ${o.pay} coins.`] : [titleOf(o), `For ${o.who.name}, ${inHours(o.h)}${o.big ? ', bit by bit if you like' : ''}. Pays ${o.pay} coins.`]; }
}
