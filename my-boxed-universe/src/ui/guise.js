// Before a wardrobe in one's own house: oneself from head to foot, and for the head, the body, the legs and the feet everything one
// has for them, in the bag and in the chests of the house. What is chosen is seen; what is worn goes on doing what it does.
// Rules: mortal/guise.js.
import { ITEMS } from '../mortal/items.js';
import { SPOTS, choices, shownAt, wornThere } from '../mortal/guise.js';
import { glyph } from './glyphs.js';
import { el } from './dom.js';
export class GuiseUi {
  constructor(M) { this.M = M; }
  // boxes: what lies in the chests and on the shelves of this house, each a list of stacks
  open(boxes = []) {
    const M = this.M, S = M.ui.stylist; if (!M.m) return; this.boxes = boxes; const { stage } = S.build({ l: {}, live: true, parts: [], blood: M.m.blood, dress: () => M.r.body.dress }); this.rows = el('div', { class: 'salonbody guises' }); this.draw();
    M.sheet('guise', 'wide tall self outfit salon', 'The wardrobe', el('div', { class: 'pages' }, stage, el('div', { class: 'salonside' }, this.rows, el('div', { class: 'end' }, el('button', { class: 'main', onclick: () => M.close() }, 'Done'))))); const modal = M.ui.modal, gone = modal.gone; modal.gone = () => { S.stop(); if (gone) gone(); };
  }
  draw() {
    const m = this.M.m, all = choices(m, this.boxes), y = this.rows.scrollTop, had = document.activeElement && this.rows.contains(document.activeElement) ? document.activeElement.dataset.guise : null;
    this.rows.replaceChildren(...Object.entries(SPOTS).map(([s, name]) => {
      const on = wornThere(m.gear, s), now = shownAt(m.gear, m.guise, s), tile = (id, own) => el('button', { type: 'button', role: 'radio', class: own ? 'own' : '', 'data-guise': `${s}.${own ? '' : id}`, 'aria-checked': (own ? !now : now === id) ? 'true' : 'false', 'aria-label': own ? `${name}: as it is` : ITEMS[id].n, title: ITEMS[id].n, onclick: () => this.pick(s, own ? '' : id) }, el('i', { html: glyph(id) }), own ? el('span', {}, 'As it is') : null);
      return el('div', { class: 'guiserow', role: 'radiogroup', 'aria-label': name }, el('div', { class: 'guisename' }, el('b', {}, name), el('span', {}, on ? ITEMS[now || on].n : 'Nothing is worn there.')), on ? el('div', { class: 'tiles' }, tile(on, true), ...all[s].map((id) => tile(id, false))) : null);
    })); this.rows.scrollTop = y; if (had) { const b = this.rows.querySelector(`[data-guise="${had}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  pick(s, id) { const M = this.M, m = M.m; if (id) m.guise[s] = id; else delete m.guise[s]; M.r.redress(); M.app.changed(); M.app.sound.play('tap', 0.4); this.draw(); }
}
