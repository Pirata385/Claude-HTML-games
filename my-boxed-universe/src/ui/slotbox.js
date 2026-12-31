// A chest as a list of slots, for whoever likes that better than looking into it (Settings, Chests): every stack goes into the
// slot one wants. Dragged there, or a tap on the thing and a tap on the slot. Rules: craft/slots.js.
import { ITEMS } from '../mortal/items.js';
import { TRUNK, settle } from '../craft/stow.js';
import { BAG, BOX, inSlot, settleSlots, moveSlot, sendOver, sortSlots } from '../craft/slots.js';
import { sizeIn } from '../render/showcase.js';
import { glyph } from './glyphs.js';
import { el } from './dom.js';
const HALF = 380, TWICE = 380, ORDER = ['hand', 'off', 'body', 'wear', 'aide', 'band', 'charm', 'ammo', 'food', 'potion', 'place', 'book', 'quest', 'misc', 'goods', 'mat'];
export const rankOf = (id) => { const i = ORDER.indexOf(ITEMS[id].k); return i < 0 ? 99 : i; };
export class SlotBox {
  constructor(M) { this.M = M; this.many = 'all'; this.on = false; }
  get m() { return this.M.m; }
  // q: what has the bag: a chest, or the store of a workshop
  open(q, spot) {
    const M = this.M, m = this.m; q.bag = q.bag || []; q.worn = q.worn || {}; this.q = q; this.sel = this.hold = this.last = null; this.box = { id: 'box', l: q.bag, k: BOX, room: TRUNK.most, worn: q.worn, lay: (l) => settle(l, sizeIn) }; this.bag = { id: 'bag', l: m.bag, k: BAG, room: m.room, worn: m.worn }; settle(q.bag, sizeIn); settleSlots(q.bag, Math.max(TRUNK.most, q.bag.length), BOX); settleSlots(m.bag, m.room, BAG);
    this.side = { box: el('div', { class: 'slots wide10', role: 'group', 'aria-label': 'In the chest' }), bag: el('div', { class: 'slots', role: 'group', 'aria-label': 'In your bag' }) }; this.count = { box: el('small', {}), bag: el('small', {}) }; this.body = el('div', { class: 'slotbox' }, el('section', {}, el('h3', {}, 'In the chest', this.count.box), this.side.box), el('section', {}, el('h3', {}, 'In your bag', this.count.bag), this.side.bag)); this.ghost = el('i', { class: 'slotghost', hidden: true }); this.body.append(this.ghost); this._listen();
    M.sheet('chest', 'wide tall slotted', 'Chest', el('div', { class: 'above' }, M.ui.choice('At a time', [['all', 'All'], ['half', 'Half'], ['one', 'One']], this.many, (v) => { this.many = v; }, 'tight'), el('span', { class: 'grow' }), el('button', { onclick: () => { sortSlots(this.box, rankOf); this._after('step'); } }, 'Sort the chest'), spot || q.yaw === undefined ? '' : el('button', { onclick: () => { M.close(); M.H.unset(q); } }, 'Take it along')), this.body); this.on = true; const modal = M.ui.modal, gone = modal.gone; modal.gone = () => { this.on = false; if (gone) gone(); M.app.sound.play('chest', 0.35); }; M.app.sound.play('chest', 0.6); this.draw(); return true;
  }
  draw() {
    for (const Z of [this.box, this.bag]) { this.count[Z.id].textContent = `${Z.l.length} of ${Z.room}`; this._fill(Z); }
  }
  _fill(Z) { const room = Math.max(Z.room, ...Z.l.map((e) => e[Z.k] + 1)); this.side[Z.id].replaceChildren(...Array.from({ length: room }, (_, s) => this._button(Z, s))); }
  _button(Z, s) {
    const e = inSlot(Z.l, s, Z.k), I = e && ITEMS[e[0]], on = this.sel && this.sel.Z === Z && this.sel.e === e && e; return el('button', { class: `slot${e ? ' full' : ''}${on ? ' sel' : ''}`, 'data-zone': Z.id, 'data-slot': String(s), title: e ? I.n : '', 'aria-label': e ? `Slot ${s + 1}: ${I.n}, ${e[1]}` : `Slot ${s + 1}, empty`, 'aria-pressed': on ? 'true' : 'false', html: e ? glyph(e[0]) : '', onclick: (ev) => { if (!ev.detail) this._tap(Z, s); } }, e && e[1] > 1 ? el('small', {}, String(e[1])) : null);
  }
  _cell(Z, s) { return this.body.querySelector(`[data-zone="${Z.id}"][data-slot="${s}"]`); }
  _n(e, half) { return half || this.many === 'half' ? Math.ceil(e[1] / 2) : this.many === 'one' ? 1 : e[1]; }
  _slot(x, y) { const n = document.elementFromPoint(x, y), b = n && n.closest && n.closest('[data-slot]'); return b && this.body.contains(b) ? { Z: this[b.dataset.zone], s: +b.dataset.slot } : null; }
  _listen() {
    const B = this.body, end = (e) => { const h = this.hold; if (!h || e.pointerId !== h.id) return; this.hold = null; clearTimeout(h.wait); this.ghost.hidden = true; B.classList.remove('dragging'); if (e.type === 'pointercancel') { this.draw(); return; } if (!h.moved) { if (!h.half) this._tap(h.Z, h.s); else { this.sel = { Z: h.Z, e: h.e, half: true }; this.draw(); } return; } const to = this._slot(e.clientX, e.clientY); if (to) this._move(h.Z, h.e, this._n(h.e, h.half), to.Z, to.s); else this.draw(); };
    B.addEventListener('pointerdown', (e) => { if (e.button || this.hold) return; const b = e.target.closest('[data-slot]'); if (!b) return; const Z = this[b.dataset.zone], s = +b.dataset.slot, q = inSlot(Z.l, s, Z.k), h = this.hold = { id: e.pointerId, Z, s, e: q, x: e.clientX, y: e.clientY, moved: false, half: false, b }; if (!q) return; e.preventDefault(); b.focus({ preventScroll: true }); try { B.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ } h.wait = setTimeout(() => { if (this.hold === h && !h.moved && q[1] > 1) { h.half = true; this._show(h); this.M.app.sound.play('step', 0.3); } }, HALF); });
    B.addEventListener('pointermove', (e) => { const h = this.hold; if (!h || e.pointerId !== h.id || !h.e) return; h.X = e.clientX; h.Y = e.clientY; if (!h.moved && Math.hypot(h.X - h.x, h.Y - h.y) > 7) { h.moved = true; B.classList.add('dragging'); this.sel = null; } if (h.moved) this._show(h); }); B.addEventListener('pointerup', end); B.addEventListener('pointercancel', end);
  }
  _show(h) { const r = this.body.getBoundingClientRect(), w = h.b.offsetWidth, n = this._n(h.e, h.half); if (this.ghost.hidden || this.ghost.dataset.n !== String(n)) { this.ghost.hidden = false; this.ghost.dataset.n = String(n); this.ghost.innerHTML = glyph(h.e[0]); if (n > 1) this.ghost.append(el('small', {}, String(n))); } this.ghost.style.cssText = `width:${w}px;height:${w}px;transform:translate(${Math.round((h.X || h.x) - r.left - w / 2)}px,${Math.round((h.Y || h.y) - r.top - w / 2)}px)`; const to = this._slot(h.X || h.x, h.Y || h.y); for (const n of this.body.querySelectorAll('.drophere')) n.classList.remove('drophere'); if (to) { const b = this._cell(to.Z, to.s); if (b) b.classList.add('drophere'); } }
  // The first tap takes hold of a thing, the next says where it goes. Twice on the same: over to the other side.
  _tap(Z, s) {
    const e = inSlot(Z.l, s, Z.k), now = performance.now(), S = this.sel; if (S && S.e !== e) { this.sel = null; if (!S.Z.l.includes(S.e)) { this.draw(); return; } this._move(S.Z, S.e, this._n(S.e, S.half), Z, s); return; } if (!e) return; if (this.last && this.last.e === e && now - this.last.t < TWICE) { this.last = null; this.sel = null; this._over(Z, e); return; } this.last = { e, t: now }; this.sel = S ? null : { Z, e }; this.draw(); const b = this._cell(Z, s); if (b) b.focus({ preventScroll: true });
  }
  _may(Z, e, to) { if (to !== Z && to === this.box && ITEMS[e[0]].k === 'quest') { this.M.say('That one you keep with you.', true); return false; } return true; }
  _move(Z, e, n, to, s) { if (!this._may(Z, e, to)) { this.draw(); return; } const t = inSlot(to.l, s, to.k); if (t && to === this.bag && Z === this.box && ITEMS[t[0]].k === 'quest' && t[0] !== e[0]) { this.M.say('That one you keep with you.', true); this.draw(); return; } const k = moveSlot(Z, e, n, to, s); if (!k) { if (t && t !== e) this.M.say(t[0] === e[0] ? 'That stack is full.' : 'Something else lies there. All of it can change places, a part cannot.'); this.draw(); return; } this._after('tap'); }
  _over(Z, e) { const to = Z === this.box ? this.bag : this.box; if (!this._may(Z, e, to)) { this.draw(); return; } const k = sendOver(Z, e, this._n(e), to); if (!k) this.M.say(to === this.bag ? 'Your bag is full.' : (this.words && this.words.full) || 'The chest is full.', true); this._after('tap'); }
  _after(s) { const M = this.M; this.m.gone(); M.r.redress(); M.fresh(); M.app.changed(); M.app.sound.play(s, 0.4); this.draw(); }
}
