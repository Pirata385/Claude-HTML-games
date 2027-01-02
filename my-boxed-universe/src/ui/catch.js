// What one sees of fishing: how hard the line is drawn, what came out of the water, and the book of everything caught so far.
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { ITEMS } from '../mortal/items.js';
import { BAIT, KEEP, SEASONS, anyFish, bestSeason, cmText, kgText, kindOf, longOf, plainOf } from '../mortal/fish.js';
import { watersOf } from '../life/waters.js';
import { yearOf } from '../books/words.js';
const SHOW = 3.4; // seconds that the card stays
// Where a kind is found, in words.
export const homeOf = (k) => { const t = k.t, D = t.d || [0, 99], fresh = t.fresh, where = t.under || D[0] > 30 ? 'the dark of the deep sea' : t.love === 'coral' ? 'coral reefs' : t.love === 'kelp' ? 'kelp forests' : fresh ? (t.both ? 'rivers, lakes and the sea' : 'rivers and lakes') : 'the sea', lie = t.lift ? 'close to the bottom' : t.dive && t.dive[0] > 5 ? 'some way down' : 'not far from the top'; return `Lives ${t.love === 'coral' ? 'on' : 'in'} ${where}, ${lie}${t.hour === 'night' ? ', and comes out at night' : ''}.`; };
export const tasteOf = (k) => (k.sort === 'shell' ? 'It takes no hook. A pot on the bottom does it.' : k.s.diet === 'plant' ? 'Takes bread, wheat or seaweed.' : k.s.diet === 'both' ? 'Takes nearly anything.' : k.L > 1 ? 'Takes a small fish on a strong line.' : 'Takes raw meat or a lure.');
export class CatchUi {
  constructor(M) { this.M = M; this.t = 0; }
  get m() { return this.M.m; } get H() { return this.M.H; }
  parts() { this.bar = el('div', { class: 'linebar', hidden: true, role: 'meter', 'aria-label': 'Pull on the line', 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('b', {}), el('div', {}, el('i', {}), el('u', {})), el('span', {})); this.card = el('div', { class: 'catchcard', hidden: true, role: 'status' }); this.was = {}; return [this.bar, this.card]; }
  // q: { n, tens, far, runs, tired } or null
  reel(q) {
    const b = this.bar; if (!b) return; b.hidden = !q; if (!q) { this.was = {}; return; } const [n, box, s] = b.children, W = this.was, v = Math.min(100, Math.round(q.tens * 50) * 2), t = q.tens > 0.86 ? 'The line sings. Let go!' : q.tens < 0.13 ? 'Too much slack. Reel!' : q.runs ? 'It runs.' : q.tired > 0.75 ? 'It is tired.' : 'Reel it in.'; if (W.n !== q.n) n.textContent = W.n = q.n; if (W.v !== v) { W.v = v; box.firstChild.style.width = `${v}%`; b.setAttribute('aria-valuenow', v); } const c = q.tens > 0.86 ? 'hard' : q.tens < 0.13 ? 'slack' : ''; if (W.c !== c) { W.c = c; b.classList.toggle('hard', c === 'hard'); b.classList.toggle('slack', c === 'slack'); } const say = `${t} ${Math.max(1, Math.round(q.far))} m of line`; if (W.s !== say) s.textContent = W.s = say;
  }
  // o: { id, n, kg, long, first, best, net }
  caught(o) {
    const c = this.card, I = ITEMS[o.id]; if (!c || !I) return; if (!o.net || this.t <= 0 || !c.querySelector('.row')) c.replaceChildren(); while (c.children.length > 4) c.firstChild.remove(); const mark = o.first ? 'New in your book' : o.best ? 'Your heaviest yet' : ''; c.append(el('div', { class: o.net ? 'row' : 'one' }, el('div', { class: 'pic', html: glyph(o.id) }), el('div', {}, el('b', {}, `${I.n}${o.n > 1 ? ` × ${o.n}` : ''}`), el('span', {}, `${kgText(o.kg)}${o.long ? `, ${cmText(o.long)}` : ''}`), mark ? el('em', {}, mark) : ''))); c.hidden = false; c.classList.remove('off'); this.t = SHOW + (o.first || o.best ? 1 : 0); this.M.fresh();
  }
  frame(dt) { if (this.t > 0 && (this.t -= dt) <= 0 && this.card) this.card.hidden = true; else if (this.t > 0 && this.t < 0.4) this.card.classList.add('off'); }
  // ---- in the bag: what one can do with it besides eating
  acts(id, e, after) {
    const m = this.m, I = ITEMS[id], o = [], b = BAIT[id] && id ? id : anyFish(id) && (id === 'fish' || I.kg < 0.7) ? 'fish' : ''; if (!e) return o; if (I.cuts > 1) o.push(el('button', { onclick: () => { if (m.spare(id) < 1) return; m._take(id, 1); this.H.give('fish', I.cuts); this.M.app.sound.play('chop', 0.6); after(); } }, `Cut it up, ${I.cuts} pieces`)); if (b && m.bait !== b) o.push(el('button', { onclick: () => { m.bait = b; this.M.app.sound.play('tap', 0.5); after(); } }, 'Use it as bait')); return o;
  }
  // What is to be said about something from the water.
  about(id) {
    const I = ITEMS[id], k = kindOf(id), o = []; if (k) { const had = this.m.album[plainOf(id)]; o.push(`${homeOf(k)} ${tasteOf(k)}`, `Bites best in ${SEASONS[bestSeason(k)]}.`); if (I.cuts > 1) o.push(`Cut up, it makes ${I.cuts} pieces of raw fish.`); if (had) o.push(`You have caught ${had[0]}, the heaviest ${kgText(had[1])}.`); } if (BAIT[id] && id) o.push(`Bait. ${BAIT[id].say}${this.m.bait === id ? ' It is on your hook.' : ''}`); return o;
  }
  // ---- the book of catches, under the skills
  page(draw) {
    const m = this.m, L = Object.entries(m.album).filter(([id]) => ITEMS[id]).sort((a, b) => ITEMS[a[0]].v - ITEMS[b[0]].v), W = this.M.l ? watersOf(this.M.l) : null, live = W ? W.known() : new Map(), here = new Set(W ? W.kinds.filter((e) => KEEP(e.s) && live.has(e.id)).map((e) => `fish:${e.s.root || e.s.id}`) : []), all = here.size, mine = L.filter(([id]) => here.has(id)).length; if (!L.length) return []; const s = this.sel && m.album[this.sel] ? this.sel : null, e = s && m.album[s], k = s && kindOf(s);
    return [el('h3', {}, 'Book of catches'), el('p', { class: 'sum' }, all ? `${mine} of the ${all} kinds in this world${L.length > mine ? `, and ${L.length - mine} from elsewhere` : ''}.` : `${L.length} ${L.length === 1 ? 'kind' : 'kinds'}.`), el('div', { class: 'grid album' }, ...L.map(([id, q]) => this.M.slot(id, q[0], () => { this.sel = this.sel === id ? null : id; draw(); }, { sel: id === s }))), ...(s ? [el('div', { class: 'catchnote' }, el('b', {}, k.s.name), el('p', {}, `The heaviest: ${kgText(e[1])}, ${cmText(longOf(k, e[1]))}, ${yearOf(e[2])}${e[3] ? `, ${e[3]}` : ''}.`), ...(k.s.note ? [el('p', {}, k.s.note)] : []), ...[homeOf(k), tasteOf(k), `Bites best in ${SEASONS[bestSeason(k)]}.`].map((t) => el('p', {}, t)))] : [])];
  }
}
