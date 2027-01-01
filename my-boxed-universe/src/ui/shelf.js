// The book of a station, laid out like a shelf: above it the stuffs, at the side the kinds of things, all of them as small pictures
// under headings, and below the one that was chosen with everything it takes. One for the hands, the bench, the loom, the anvil and
// the fires alike. What goes where: craft/wares.js.
import { ITEMS } from '../mortal/items.js';
import { SORTS, sortOf, arranged, headOf, stuffsAt } from '../craft/wares.js';
import { glyph } from './glyphs.js';
import { el } from './dom.js';
import { METALS } from '../mortal/metals.js';
const nameOf = (k) => (METALS[k] || ITEMS[k]).n;
export class Shelf {
  // redraw(): the page is drawn again. o: { want(): the recipe one is at, drop(): and it is no longer that one }
  constructor(M, st, redraw, o = {}) { this.M = M; const S = M.shelves = M.shelves || {}; this.at = S[st] = S[st] || { stuff: '', sort: '' }; /* each station is left as it was */ this.st = st; this.redraw = redraw; this.want = () => null; this.drop = () => {}; Object.assign(this, o); this.all = []; this.look = null; this.grid = this.row0 = null; this.was = ''; }
  // l: everything that can be made here at all
  of(l) { this.all = l; this.stuffs = stuffsAt(this.st, l); return this; }
  get stuff() { const k = this.at.stuff; return k && this.stuffs.includes(k) ? k : ''; }
  // What is left of them by what they are made of, in order.
  sift(l) { const k = this.stuff; return arranged(l.filter((q) => !k || q.need[k]), this.st); }
  tags() {
    const M = this.M, of = this.stuff, set = (k) => { this.at.stuff = k; this.redraw(); }, old = this.row0; if (this.stuffs.length < 2) return []; const row = this.row0 = el('div', { class: 'metals', role: 'radiogroup', 'aria-label': this.st === 'anvil' ? 'Metal' : 'Made of' }, el('button', { role: 'radio', 'aria-checked': of ? 'false' : 'true', onclick: () => set('') }, 'All'), ...this.stuffs.map((k) => el('button', { role: 'radio', 'aria-checked': of === k ? 'true' : 'false', 'aria-label': nameOf(k), title: nameOf(k), class: M.m.has(k) ? '' : 'none', html: glyph(k), onclick: () => set(of === k ? '' : k) })));
    /* the row stays where it was moved to, but what is chosen is seen */ const x = old ? old.scrollLeft : 0; setTimeout(() => { row.scrollLeft = x; const b = row.querySelector('[aria-checked=true]'); if (b && (b.offsetLeft < row.scrollLeft || b.offsetLeft + b.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = b.offsetLeft - row.clientWidth / 2; }, 0); return [row];
  }
  // list: what is to be shown, can(q): can it be made now, detail(q): all about one of them. flow: in the middle of a longer page,
  // more: pages before the kinds of things, [id, name, picture, () => what stands on it]
  page(list, can, detail, flow = false, more = []) {
    const M = this.M, st = this.st, sorts = SORTS[st].filter(([k]) => list.some((q) => sortOf(q.out, st) === k)); const extra = more.find(([k]) => k === this.at.sort); if (!extra && !sorts.some(([k]) => k === this.at.sort)) this.at.sort = ''; const l = extra ? [] : list.filter((q) => !this.at.sort || sortOf(q.out, st) === this.at.sort), y = this.grid && !flow ? this.grid.scrollTop : 0, want = this.want(), pick = want && l.includes(want) ? want : l.find((q) => q === this.look) || l[0] || null; this.look = pick;
    const side = el('div', { class: 'sorts', role: 'radiogroup', 'aria-label': 'Kind of thing' }, ...[...more, ['', 'All'], ...sorts].map(([k, n, id]) => el('button', { role: 'radio', 'aria-checked': k === (this.at.sort || '') ? 'true' : 'false', onclick: () => { this.at.sort = k; this.grid = null; this.redraw(); }, html: `${id ? glyph(id) : ''}<span>${n}</span>` }))), kids = []; let over = ''; const by = (q) => { const o = list.find((e) => e !== q && e.out === q.out); return o ? Object.keys(q.need).find((k) => !o.need[k]) : ''; }; /* two ways to make the same: a small picture tells them apart */
    for (const q of l) { const h = headOf(q.out, st, !!this.at.sort); if (h && h !== over) kids.push(el('h4', {}, h)); over = h; kids.push(el('button', { class: `wrought${can(q) ? '' : ' cannot'}`, 'aria-pressed': q === pick ? 'true' : 'false', 'data-out': q.out, onclick: () => { this.look = q; if (this.want() && this.want() !== q) this.drop(); this.redraw(); }, html: `${glyph(q.out)}<b>${ITEMS[q.out].n}</b>${by(q) ? `<i title="${ITEMS[by(q)].n}">${glyph(by(q))}</i>` : ''}` })); }
    if (extra) kids.push(...extra[3]()); else if (!l.length) kids.push(el('p', { class: 'none' }, 'Nothing can be made here with what you carry.')); const grid = this.grid = el('div', { class: extra ? 'wrights leaf' : 'wrights' }, ...kids); setTimeout(() => { if (this.grid === grid) grid.scrollTop = y; }, 0); return [el('div', { class: `smithy${flow ? ' inset' : ''}` }, side, grid), pick ? el('div', { class: 'pickup' }, detail(pick)) : ''];
  }
  // Whoever lays a bar on the anvil, or wood on the bench, wants to know what comes of it: the book opens there. laid: ids of what lies there
  thinks(laid) { const k = laid.find((id) => this.stuffs.includes(id)) || '', M = this.M; if (k === this.was || this.want()) return; const now = k || (this.at.stuff === this.was ? '' : this.at.stuff); this.was = k; if (this.at.stuff !== now) { this.at.stuff = now; this.redraw(); } }
}
