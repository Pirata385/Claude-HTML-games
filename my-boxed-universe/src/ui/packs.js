// What an animal has on its back: the saddle, the bags that hang there, and four things in each. It works like a chest made
// of slots (slotbox.js), only that the saddle and the bags themselves can be laid on and taken off as well. Rules: mortal/pack.js.
import { BAG, inSlot, settleSlots, sortSlots } from '../craft/slots.js';
import { KINDS, bagsOf, hang, hold, roomOf, unhang } from '../mortal/pack.js';
import { SlotBox, rankOf } from './slotbox.js';
import { glyph } from './glyphs.js';
import { el } from './dom.js';
const GET = { saddle: 'Make a saddle at a workbench, or buy one from a farmer or a trader.', saddlebag: 'Make a saddlebag at a workbench, or buy one from a farmer or a trader.' };
export class Packs extends SlotBox {
  // p: the animal. It has to be close by.
  open(p) {
    const M = this.M, m = this.m; if (!bagsOf(p.s)) return false; this.p = p; this.sel = this.hold = this.last = null; this.bag = { id: 'bag', l: m.bag, k: BAG, room: m.room, worn: m.worn }; settleSlots(m.bag, m.room, BAG); this._sync(); this.words = { full: `The bags of ${p.n} are full.` };
    this.side = { box: el('div', { class: 'sacks', role: 'group', 'aria-label': `On ${p.n}` }), bag: el('div', { class: 'slots', role: 'group', 'aria-label': 'In your bag' }) }; this.count = { box: el('small', {}), bag: el('small', {}) }; this.body = el('div', { class: 'slotbox packs' }, el('section', {}, el('h3', {}, `On ${p.n}`, this.count.box), this.side.box), el('section', {}, el('h3', {}, 'In your bag', this.count.bag), this.side.bag)); this.ghost = el('i', { class: 'slotghost', hidden: true }); this.body.append(this.ghost); this._listen();
    this.tidy = el('button', { onclick: () => { sortSlots(this.box, rankOf); this._after('step'); } }, 'Sort'); M.sheet('chest', 'wide tall slotted packing', p.n, el('div', { class: 'above' }, M.ui.choice('At a time', [['all', 'All'], ['half', 'Half'], ['one', 'One']], this.many, (v) => { this.many = v; }, 'tight'), el('span', { class: 'grow' }), this.tidy), this.body); this.on = true; const modal = M.ui.modal, gone = modal.gone; modal.gone = () => { this.on = false; if (gone) gone(); }; M.app.sound.play('tap', 0.5); this.draw(); return true;
  }
  _sync() { const p = this.p, l = p.saddle ? [['saddle', 1, 0]] : []; for (let i = 0; i < (p.bags || 0); i++) l.push(['saddlebag', 1, i + 1]); this.gear = { id: 'gear', l, k: BAG, room: 1 + bagsOf(p.s), worn: {} }; this.box = hold(p); }
  // A place for the saddle, then one for every bag it can carry, and beside a bag that hangs there what is in it.
  draw() {
    const p = this.p, m = this.m, G = this.gear, B = this.box, gear = (s) => { const id = s ? 'saddlebag' : 'saddle', b = this._button(G, s); b.classList.add('hook'); if (!inSlot(G.l, s, BAG)) { b.classList.add('bare'); b.innerHTML = glyph(id); b.setAttribute('aria-label', s ? `Room for bag ${s}` : 'Room for a saddle'); if (m.has(id) && (!s || s === (p.bags || 0) + 1)) b.classList.add('calls'); } else b.setAttribute('aria-label', s ? `Bag ${s}` : 'The saddle'); return b; };
    this.count.box.textContent = p.bags ? `${B.l.length} of ${B.room}` : ''; this.count.bag.textContent = `${m.bag.length} of ${m.room}`; this.tidy.hidden = !p.bags; this.side.box.replaceChildren(el('div', { class: 'sack seat' }, gear(0)), ...Array.from({ length: bagsOf(p.s) }, (_, i) => el('div', { class: `sack${i < (p.bags || 0) ? ' on' : ''}` }, gear(i + 1), i < (p.bags || 0) ? el('div', { class: 'four' }, ...Array.from({ length: KINDS }, (_, j) => this._button(B, i * KINDS + j))) : null))); this._fill(this.bag);
  }
  _tap(Z, s) { const G = this.gear; if (Z === G && !this.sel && !inSlot(G.l, s, BAG)) { const id = s ? 'saddlebag' : 'saddle'; if (this.m.has(id)) this._lay(id); else this.M.say(GET[id]); return; } super._tap(Z, s); }
  _move(Z, e, n, to, s) { const G = this.gear; if (Z !== G && to !== G) { super._move(Z, e, n, to, s); return; } if (Z === G) { if (to === this.bag) this._off(e, s); else this.draw(); return; } if (!['saddle', 'saddlebag'].includes(e[0])) { this.M.say(s ? 'Only a bag can hang there.' : 'Only a saddle goes there.'); this.draw(); return; } this._lay(e[0]); }
  // Twice on a thing: a saddle and a bag go where they belong, everything else into the bags.
  _over(Z, e) { const p = this.p; if (Z === this.gear) { this._off(e, -1); return; } if (Z === this.bag && ((e[0] === 'saddle' && !p.saddle) || (e[0] === 'saddlebag' && (p.bags || 0) < bagsOf(p.s)))) { this._lay(e[0]); return; } if (Z === this.bag && !roomOf(p)) { this.M.say(`${p.n} has no bag yet. ${GET.saddlebag}`); this.draw(); return; } super._over(Z, e); }
  _lay(id) { const p = this.p, H = this.M.H; if (id === 'saddle' ? !H.riding.harness(p, true) : !hang(p, this.m)) { this.M.say(id === 'saddle' ? `${p.n} wears a saddle already.` : `${p.n} cannot carry more bags.`); this.draw(); return; } this._after(id === 'saddle' ? 'tap' : 'step'); }
  _off(e, s) {
    const p = this.p, m = this.m, had = new Set(m.bag), i = e[BAG]; if (!i) { if (!this.M.H.riding.harness(p, false)) { this.draw(); return; } } else { const no = unhang(p, m, i - 1); if (no) { this.M.say(no === 'bag' ? 'Your bag is full.' : `The other bags have no room for what is in it. Empty it first.`, true); this.draw(); return; } }
    settleSlots(m.bag, m.room, BAG); const q = m.bag.find((o) => !had.has(o)); if (q && s >= 0 && !inSlot(m.bag, s, BAG)) q[BAG] = s; this._after('tap');
  }
  _after(s) { this._sync(); super._after(s); }
}
