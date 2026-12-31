// What a small tame bird can be sent with: to whom, and with what. The rules are in mortal/birds.js.
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { ITEMS } from '../mortal/items.js';
import { light, hoursFor, inPerson } from '../mortal/birds.js';
import { countIn } from '../craft/stow.js';
const hours = (h) => { const n = Math.max(1, Math.round(h)); return `${n} ${n === 1 ? 'hour' : 'hours'}`; };
export class BirdUi {
  constructor(M) { this.M = M; }
  get m() { return this.M.m; } get l() { return this.M.l; } get B() { return this.M.H.birds; } get app() { return this.M.app; }
  // To whom? p: the bird
  open(p) {
    const l = this.l, h = this.M.H.h, L = this.B.errands(), row = (e) => { const t = l.town(e.to), have = e.k === 'order' ? this._have(e) : 1, no = e.no ? 'For this you have to go yourself. A ruler wants to see a face.' : e.k === 'order' && have < e.o.n ? `You have ${have} of ${e.o.n}.` : ''; return el('div', { class: 'quest', 'data-to': e.who ? e.who.key : e.o.id }, el('div', { class: 'pic big', html: glyph(e.k === 'gift' ? 'ring' : e.k === 'mission' ? 'treaty' : e.o.item) }), el('div', { class: 'grow' }, el('b', {}, e.name), el('p', { class: 'step' }, no || `${hours(hoursFor(h, t))} through the air.${e.k === 'mission' ? ` It has to be worth ${e.o.worth} coins or more.` : ''}`)), el('div', { class: 'acts' }, el('button', { class: 'main', disabled: !!no, onclick: () => (e.k === 'order' ? this._go(p, e, e.o.item) : this.pack(p, e)) }, e.k === 'order' ? 'Send it' : 'Choose a present'))); };
    this.M.sheet('birds', 'tall shop parcels', `A letter with ${p.n}`, el('p', { class: 'note' }, 'It carries one thing and a letter, knows no roads and asks for nothing. Then it comes back to you, wherever you are.'), el('div', { class: 'pages' }, ...(L.length ? L.map(row) : [el('p', { class: 'none' }, 'You know nobody in another town yet. Talk to people on your travels, and you can write to them.')])));
  }
  _have(e) { return this.m.count(e.o.item) + countIn(e.q.box.bag, e.o.item); }
  // With what? Only what a bird can lift.
  pack(p, e) {
    const m = this.m, L = [...new Set(m.bag.map((q) => q[0]))].filter((i) => light(i) && m.spare(i) > 0 && (e.k !== 'mission' || ITEMS[i].v >= (e.o.worth || 0)));
    this.M.sheet('birds', 'wide tall trade', e.name, el('p', { class: 'note' }, e.k === 'mission' ? `Something small that is worth ${e.o.worth} coins or more.` : `A present for ${e.who.name}. One small thing, chosen well.`), el('div', { class: 'pages' }, L.length ? el('div', { class: 'grid' }, ...L.map((i) => this.M.slot(i, m.spare(i), () => this._go(p, e, i), e.k === 'mission' ? { price: ITEMS[i].v } : {}))) : el('p', { class: 'none' }, e.k === 'mission' ? 'You carry nothing small that is worth so much.' : 'There is nothing in your bag that a bird could lift.'), el('div', { class: 'end' }, el('button', { onclick: () => this.open(p) }, 'Back'))));
  }
  _go(p, e, item) {
    const m = this.m, M = this.M; if (e.k === 'order' ? this._have(e) < e.o.n : m.spare(item) < 1) return; if (inPerson(e.o || {})) return; if (e.k === 'order') { e.o.fine = M.trades.S.fineOf(e.q, item, m.craftFor ? m.craftFor(item) : 0); M.trades._out(e.q, item, e.o.n); } else m.take(item, 1);
    const f = this.B.send(p, e, item); if (!f) { m.add(item, e.k === 'order' ? e.o.n : 1); M.ui.toast(`${p.n} looks at you and stays where it is.`); return; } if (e.o && M.track === e.o.id) M.track = null; M.r.redress(); M.fresh(); M.close(); const t = this.l.town(e.to); M.say(`${p.n} is off to ${t.name}, and back in ${hours((f.y2 - f.y0) / (f.y1 - f.y0) * hoursFor(M.H.h, t))}.`, true); this.app.changed();
  }
}
