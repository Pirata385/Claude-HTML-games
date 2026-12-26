// What one does with books in a library and at home: have one copied, take one along without asking, give one, and keep one's
// own in a bookcase.
import { el } from './dom.js';
import { SUBJECTS, subjectsOf, bookOf, caseOf, givenAt } from '../books/library.js';
import { keep, textOf, newId, bookCount, empty, isBook, MOST } from '../books/own.js';
import { CASE } from '../inside/homes.js';
import { clamp } from '../core/noise.js';
const pickOf = (l) => l[Math.floor(Math.random() * l.length)], length = (b) => (b.pages ? b.pages.join(' ') : b.blocks.map((q) => q.t || q.h || q.q || (q.v || []).join(' ')).join(' ')).split(/\s+/).length;
export const costOf = (b) => clamp(Math.round(6 + length(b) / 22), 8, 70);
// A book as somebody has copied it out today, or as it stood on the shelf (own: with its burns).
export const copyOf = (b, own) => ({ id: newId(), title: b.title, by: b.by, who: 0, y: b.y, town: b.town, tint: b.tint || 0, sign: b.sign, era: b.era, race: b.race, look: b.look, e: 0, ...(b.pages ? { pages: b.pages } : { kind: b.kind, skill: b.skill, color: b.color, blocks: b.blocks }), ...(own && b.scar ? { scar: b.scar, wet: b.wet } : {}) });
export class Stacks {
  constructor(reader) { this.R = reader; }
  get M() { return this.R.M; } get m() { return this.M.m; } get app() { return this.R.app; } get V() { return this.app.rider.visit; } get S() { return this.app.living.stead.book; }
  // Whoever looks after the books, when awake.
  get keeper() { const job = { library: 'librarian', academy: 'mage' }[this.V.on ? this.V.name : '']; return job ? this.V.folk.find((a) => a.job === job && !a.dead && !a.gone && a.act !== 'sleep' && !(a.hate > 0)) || null : null; }
  // What people have given, as it stands in a library.
  standing(env, t) { return givenAt(env, t); }
  _full() { if (bookCount(this.S, this.m.bag) >= MOST) return `There are ${MOST} books of yours in this box already.`; return ''; }
  // More buttons for a book on a shelf of the library.
  acts(t, b, again) {
    const m = this.m, M = this.M, c = costOf(b), who = this.keeper; if (!m) return []; const copy = () => {
      const why = !who ? 'There is nobody here who could copy it.' : !m.has('book_empty') ? 'For that you need an empty book. Traders sell them, and a workbench makes them.' : m.gold < c ? `The copy costs ${c} coins.` : this._full() || (m.bag.length >= m.room && m.count('book_empty') > 1 ? 'Your bag is full.' : ''); if (why) { this.app.ui.toast(why); return; } m.gold -= c; m.take('book_empty', 1); const q = keep(copyOf(b)); m.add(q.id, 1); m.bond(M.H._key(who), 1); this.app.sound.play('leaf', 0.6); M.fresh(); this.app.changed(); again(); this.app.ui.toast(`${who.who.name} copies it line by line. It is in your bag.`); };
    return [el('button', { onclick: copy }, `Have it copied, ${c}`), el('button', { class: 'plainbad', onclick: () => this._steal(t, b) }, 'Take it along')];
  }
  // Under the coat. What is gone leaves a gap.
  _steal(t, b) {
    const M = this.M, m = this.m, H = M.H, V = this.V, h = this.app.rider.hero, full = this._full() || (m.bag.length >= m.room ? 'Your bag is full.' : ''); if (full) { this.app.ui.toast(full); return; } const own = b.given && !b.copy, mine = own && textOf(b.given.id) && textOf(b.given.id).who === m.uid; if (own) { this.S.given = this.S.given.filter((g) => g !== b.given); m.add(b.given.id, 1); } else { const q = keep({ ...copyOf(b, true), ...(b.pages ? {} : { took: { t: t.id, id: b.id } }) }); m.add(q.id, 1); this.S.took = { ...(this.S.took || {}), [b.id]: Math.round(this.app.living.life.year * 10) / 10 }; }
    const w = V.on ? V.witness(h.x, h.y, h.z) : null; H.act = { id: 'bend', a: 0 }; M.close(); this.app.sound.play('step', 0.4); M.fresh(); this.app.changed(); if (mine) { M.say('You take your book back.'); return; } if (w) { H._crime(t, 18, `${w.who.name} saw you put it under your coat.`); m.bond(H._key(w), w.job === 'librarian' ? -45 : -20); w.heed = 4; } else M.say('Nobody saw you.');
  }
  // ---- what one may ask the librarian. T: as in house.js
  asks(T) {
    const O = [], m = this.m; if (T.a.job !== 'librarian' || !T.town || T.wanted) return O; if (m.bag.some((e) => isBook(e[0]))) O.push(T.btn('I have a book for the library', () => this._give(T))); O.push(T.btn('What should I read?', () => { const s = this.advise(T.town); T.say(s); }), T.btn('Where do I find ...', () => { T.say('Everything has its place. What is it about?'); T.opts.replaceChildren(...Object.entries(subjectsOf('library')).map(([, q]) => T.btn(q.name, () => { T.say(`You will find ${q.say} ${q.at}.`); T.back(); })), T.btn('Never mind', T.back)); }), T.btn('Can one take a book home?', () => { T.say('No. But I can copy one for you. Bring an empty book, choose on the shelf, and pay for the ink. What I write down today stays as it is, whatever happens to the one on the shelf.'); })); return O;
  }
  advise(t) {
    const V = this.V, P = V.on && V.hall.plan; if (!P) return 'Come and see for yourself.'; const all = P.props.filter((p) => p.sub), took = this.R.env.took; for (let k = 0; k < 9; k++) { const p = pickOf(all), L = all.filter((e) => e.sub === p.sub), B = caseOf(this.R.env, t, P.seed, L.indexOf(p), `lib:${p.sub}`, L.length).filter((b) => !b.gone && !took[b.id]); if (!B.length) continue; const b = pickOf(B); return `“${b.title}”, by ${b.by}. ${p.sub === 'given' ? 'Somebody simply brought it, and since then people ask for it.' : pickOf({ kings: ['Half of it is true, and the other half is better.', 'The family wanted some pages out. They are still in.'], wars: ['Read it by daylight.', 'My predecessor was there. He never wanted to shelve it.'], tales: ['It is not true, and that is the good thing about it.', 'I have it by heart, and I read it all the same.', 'Not before going to sleep.'], studies: ['Useful, if you mean to stay alive out there.', 'The author has tried it all out. One notices it by the handwriting.'], lives: ['Nobody famous. That is why I like it.'], realm: ['Dry, but it is what we know of ourselves.', 'In other towns they tell it differently.'] }[p.sub] || ['It is good.'])} You will find it ${SUBJECTS[p.sub].at}.`; } return 'After what these shelves have been through? Whatever is still there.';
  }
  _give(T) {
    const m = this.m, M = this.M, l = M.l, t = T.town, key = M.H._key(T.a), L = [...new Set(m.bag.map((e) => e[0]))].filter(isBook); T.say('For us? Let me see.'); T.opts.replaceChildren(el('div', { class: 'grid' }, ...L.map((id) => M.slot(id, 1, () => {
      const q = textOf(id); if (!q) return; if (q.pages && empty(q)) { T.say('There is nothing in it. Come back when there is.'); T.back(); return; } const back = q.took && q.took.t === t.id; m.take(id, 1); if (back) { const o = { ...(this.S.took || {}) }; delete o[q.took.id]; this.S.took = o; m.bond(key, 5); T.say('So it has found its way back. I will not ask through whose coat.'); } else { this.S.given = [...(this.S.given || []), { id, t: t.id, y: Math.round(l.year * 100) / 100 }]; const mine = q.pages && q.who === m.uid, long = q.pages ? q.pages.join('').length : 900; m.bond(key, mine ? 9 : 6); M.H.learn('speech', Math.min(26, 3 + long / 260)); if (mine && T.k) m.deeds[T.k.id] = (m.deeds[T.k.id] || 0) + (long > 400 ? 1 : 0); if (mine) l.tell('town', `${m.name} gives “${q.title}” to the library of ${t.name}.`, t.x, t.z); T.say(mine ? pickOf([`“${q.title}”. You wrote this yourself? It will stand here when neither of us is here any more.`, 'Your own hand. I will put it where people reach first. Others will copy it, and make mistakes, and that is how it stays alive.']) : 'We do not have that one yet. Thank you. It will be read.'); this.app.sound.play('bless', 0.5); } M.fresh(); this.app.changed(); T.back();
    }))), T.btn('I will keep them', T.back));
  }
  // ---- one's own bookcase. p: the piece of furniture
  mine(p, sel = 0) {
    const m = this.m, M = this.M, env = this.R.env; p.bag = (p.bag || []).filter((e) => textOf(e[0]) || e[0] === 'book_empty'); const moved = (s) => { this.app.sound.play('step', 0.3); M.fresh(); this.app.changed(); if (this.V.on) this.V.spines(); this.mine(p, s); }, stand = p.bag.filter((e) => isBook(e[0])), all = stand.map((e) => bookOf(env, textOf(e[0]))), L = [...new Set(m.bag.map((e) => e[0]))].filter(isBook), put = (id) => { if (p.bag.length >= CASE) { this.app.ui.toast('The boards are full.'); return; } m.take(id, 1); p.bag.push([id, 1]); moved(p.bag.length - 1); };
    this.R.row(all, { title: 'Your bookcase', sel, again: (k) => this.mine(p, k), acts: (b) => [el('button', { onclick: () => { if (!m.add(b.id, 1)) { this.app.ui.toast('Your bag is full.'); return; } p.bag.splice(p.bag.findIndex((e) => e[0] === b.id), 1); moved(0); } }, 'Take it along')], more: [all.length ? '' : el('p', { class: 'note' }, 'Nothing stands here yet. Write a book, or have one copied in a library.'), ...(L.length ? [el('h3', {}, 'In your bag'), el('p', { class: 'note' }, 'Tap a book to put it on the shelf.'), el('div', { class: 'grid' }, ...L.map((id) => M.slot(id, 1, () => put(id))))] : [])] });
  }
}
