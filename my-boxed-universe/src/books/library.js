// Which book stands on which shelf, and what is in it. Nothing of this is kept anywhere: a shelf is a place and a number, the
// years take old books away and put others there, and title, author and text follow from the seed and from what the realm
// remembers. The same book is always the same book.
import { Rng, hashInt, hash2, seedFrom } from '../core/rng.js';
import { personName } from '../life/names.js';
import { raceOf } from '../life/races.js';
import { lineage } from '../life/memory.js';
import { FACTS as REAL } from './facts.js';
import { lives } from './lives.js';
import { peoples, metals } from './studies.js';
import { spell, element, house } from './arcana.js';
import { ashOf } from '../life/halls.js';
import { textOf } from './own.js';
import { TALES, fitting, taleOf } from './tales.js';
import { loreOf, groundOf, beastsNear } from './lore.js';
import { blocks, fill, Title, low } from './words.js';
import { mind, fate, singed, worn, PACE } from './fade.js';
const FACTS = { ...REAL, lives, peoples, metals, spell, element, house };
// What is read where: how many books stand in a case, and how likely each sort is. tale: all the invented ones together.
const PLACES = {
  home: { n: [4, 7], tale: 11, annals: 1.2, reign: 1.4, realm: 0.7, war: 0.8, woe: 1, beasts: 1, stones: 0.7, road: 1.1, trade: 2, wells: 0.6 }, study: { n: [6, 9], tale: 6, annals: 1.2, reign: 2, realm: 1.4, war: 1.4, woe: 1, beasts: 1.5, stones: 1.3, road: 1.4, trade: 0.8, wells: 1.2 },
  archive: { n: [8, 11], tale: 2, annals: 3, reign: 3, realm: 2, war: 2.4, woe: 2.4, beasts: 0.8, stones: 0.8, road: 1.2, trade: 0.5, wells: 0.8 }, library: { n: [9, 12], tale: 6, annals: 1.6, reign: 3.4, realm: 1.6, war: 2.2, woe: 2, beasts: 1.8, stones: 1.4, road: 1.6, trade: 1.2, wells: 1.4 }, school: { n: [7, 10], tale: 3, annals: 1, reign: 2, realm: 1.4, war: 1, woe: 0.6, beasts: 2.4, stones: 2.4, road: 2, trade: 1.6, wells: 1 }, office: { n: [5, 8], tale: 2, annals: 2, reign: 1, realm: 1, war: 0.5, woe: 1, beasts: 0.3, stones: 1, road: 2, trade: 2.4, wells: 0.2 },
};
// The library of a realm keeps its books by subject. n: name of the shelf, at: where the librarian sends people
export const subjectsOf = (name) => Object.fromEntries(Object.entries(SUBJECTS).filter(([, q]) => (q.in || 'library') === name));
export const SUBJECTS = {
  realm: { name: 'Chronicles of the realm', at: 'on the left wall of the reading room, near the door', say: 'the chronicles', n: [8, 11], annals: 3, realm: 3, road: 1.6, trade: 1.2, war: 1.6, woe: 1.6 }, lives: { name: 'The people of the town', at: 'on the left wall of the reading room, at the back', say: 'the lives of ordinary people', n: [6, 9], lives: 5, tale: 2.4, of: ['Diary', 'Love story', 'Sayings', 'Songs', 'Cookery'] }, kings: { name: 'Those who ruled', at: 'on the right wall of the reading room, near the door, and upstairs in the gallery', say: 'the lives of the rulers', n: [30, 30], reign: 1 },
  wars: { name: 'Wars and bad years', at: 'on the right wall of the reading room, at the back', say: 'the wars', n: [6, 9], war: 3, woe: 2 }, studies: { name: 'Studies', at: 'in the stacks on the right, the far room', say: 'beasts, stones, wells, roads and neighbours', n: [5, 8], beasts: 2.6, stones: 0.8, wells: 0.8, road: 2.6, trade: 1.6, peoples: 2.4, metals: 1, tale: 2.6, of: ['Treatise', 'Teaching', 'Omens', 'Riddles', 'Voyage'] }, tales: { name: 'Tales', at: 'in the stacks on the left, and in the near room on the right', say: 'the tales', n: [7, 10], tale: 1 }, given: { name: 'Given by readers', at: 'in the copying room, on the left as one comes in', say: 'what people have given us', n: [0, 0] },
  // only in a school of magic. in: which house has these shelves, when it is not the library
  magic: { in: 'academy', name: 'On magic', at: 'in the library of a school of magic', say: 'magic', n: [6, 9], spell: 5, element: 2.2, house: 0.7, wells: 0.7, tale: 1.6, of: ['Riddles', 'Omens', 'Teaching', 'Treatise'] },
};
const WORDS = ['name', 'at', 'say', 'in']; for (const [k, q] of Object.entries(SUBJECTS)) PLACES[`lib:${k}`] = Object.fromEntries(Object.entries(q).filter(([e]) => !WORDS.includes(e)));
const inLibrary = (where) => where.startsWith('lib:');
// The rooms of a house, as plan.js calls them.
export const placeOf = (room) => ({ study: 'study', study6: 'study', stars: 'study', priest: 'study', archive: 'archive', library: 'library', class: 'school', office5: 'office' })[room] || 'home';
const AFAR = ['annals', 'road', 'beasts', 'lives', 'woe'];
const LASTS = 46; // years a book stands in its place, at least
const CARE = { home: 1, office: 1.1, study: 1.3, school: 1.6, archive: 1.8, library: 2.2 }, KEPT = 3.4; // how well they keep their memory there (fade.js)
const clear = (s) => s.replace(/^The /, '');
// ---- one book. env: { l: life, wells, deep }, spec: { k: 'tale' or what facts.js has, w: which tale, s: seed, t: town, y: year,
//      c: with how much care it was written, scar: 0..1 what fire or water (wet) did to it }
export function compose(env, spec) {
  const { l } = env, t = l.town(spec.t); if (!t) return null; const k = l.realm(t.k); if (!k) return null; const r = new Rng(hashInt(spec.s, 31)), L = loreOf(l, k), g = groundOf(l, t), race = raceOf(k.cul).id, names = new Set(), P = (s) => { let n; do n = personName(k.cul, r); while (names.has(n)); names.add(n); return { n, s: s === undefined ? r.int(2) : s }; }, by = P(), near = l.towns.filter((q) => q !== t).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
  const few = (n, list) => { const o = list.slice(); for (let i = o.length - 1; i > 0; i--) { const j = r.int(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o.slice(0, n); }, B = few(9, beastsNear(l, t, 9).map(([s]) => s).filter((s) => s.realm === 'land' && !s.dragon)), some = [...B.map((s) => [s.name, s.plural]), ['Fox', 'Foxes'], ['Heron', 'Herons'], ['Toad', 'Toads']];
  const slots = { by, town: t.name, realm: `the ${k.name}`, people: L.people, other: near ? near.name : L.lost, wild: g.wild, spot: g.spot, birds: g.birds, founder: { n: L.founder.n, s: L.founder.s }, home: L.home, lost: L.lost, foe: L.foe, foeLord: L.foeLord, monster: L.monster, treasure: L.treasure, sage: L.sage, hero: L.hero, mark: L.mark, days: L.days, hundreds: L.hundreds, place: `the ${L.war.place}`, saying: L.saying, beast: low(some[0][0]) };
  const c = { l, t, k, r, who: spec.who, s: spec.s, y: spec.y, L, g, P, few, slots, town: t.name, other: slots.other, wells: env.wells || [], deep: env.deep || [], past: env.past || [], beasts: some.map((q) => q[0]), plural: some.map((q) => q[1]), N: (a, b) => a + r.int(b - a + 1), pick: (o) => r.pick(o), M: mind(l, t, k, spec.y, spec.c || 1), say: (text, S = slots) => fill(r, text, S) }; let b;
  if (spec.k === 'tale' || spec.k === 'tales') { const parts = (spec.k === 'tale' ? [spec.w] : spec.w).map((w) => { const T = taleOf(w); if (!T) return null; const S = { ...slots, ...T.slots(c) }; if (T.slot2) Object.assign(S, T.slot2(S, c)); return { T, title: Title(fill(r, T.title, S)), blocks: blocks(r, T.lines(c), S).map((q) => (q.h ? { ...q, new: spec.k === 'tale' && !['Songs', 'Riddles', 'Diary', 'Teaching'].includes(T.kind) } : q)) }; }).filter(Boolean); if (!parts.length) return null; const one = parts[0]; b = spec.k === 'tale' ? { title: one.title, kind: one.T.kind, sign: one.T.id, ready: one.blocks } : { title: Title(fill(r, '[Tales Told in {town}|Evenings in {town}|The Long Nights of {town}|What They Tell in {town}|{of:by} Book of Stories]', slots)), kind: 'Stories', sign: one.T.id, ready: parts.flatMap((q) => [{ h: q.title, new: 2 }, ...q.blocks.map((e) => (e.h ? { q: e.h } : e))]) }; } else { b = FACTS[spec.k] && FACTS[spec.k](c); if (!b) return null; if (b.slots) Object.assign(slots, b.slots); b.title = fill(r, b.title, slots); }
  if (spec.scar) b.ready = singed(b.ready || blocks(r, b.lines, slots), spec.scar, hashInt(spec.s, 91)); const era = k.era, look = hashInt(spec.s, 77); return { ...spec, title: b.title, kind: b.kind, by: by.n, town: t.name, realm: k.name, race, era, skill: b.skill || '', sign: b.sign, color: k.color, sigil: k.sigil, cul: k.cul, look, old: Math.max(0, l.year - spec.y), about: b.about || null, blocks: b.ready || blocks(r, b.lines, slots) };
}
// Of these a house has one at most, in one of its cases.
const ONCE = ['annals', 'realm', 'beasts', 'stones', 'wells', 'road', 'house'];
// ---- one case. where: placeOf the room, seed: of the house, i: which of its cases, of how many. Returns the books from left to right, and { gone: year, wet }
// where one was burnt or drowned and nobody has put another there yet.
export function caseOf(env, t, seed, i, where, of = 1) {
  if (where === 'lib:given') return givenAt(env, t, i, of);
  const { l } = env, k = l.realm(t.k), W = PLACES[where] || PLACES.home, lib = inLibrary(where), from = lib ? ashOf(t) : t, guard = lib ? 0.6 : 1, care = lib ? KEPT : CARE[where] || 1; if (!k) return []; if (lib) seed = hashInt(seed, Object.keys(SUBJECTS).indexOf(where.slice(4)), 29); const race = raceOf(k.cul).id, own = hashInt(seed, i, 19), n = W.n[0] + Math.floor(hash2(own, 1, 1) * (W.n[1] - W.n[0] + 1)), out = [], seen = new Set(), F = fitting(race, k.era).filter((q) => !W.of || W.of.includes(q.kind)), all = Object.entries(W).filter(([q]) => q !== 'n' && q !== 'of'), rulers = where === 'lib:kings' ? lineage(l, k).filter((q) => !q.now) : null, sum = all.reduce((s, [, v]) => s + v, 0);
  // Every tale of the house in an order of its own, so that no two cases hold the same one before all have been used.
  const order = F.map((q, j) => [q.id, Math.pow(hash2(hashInt(seed, 3), j, 7), 1 / (q.w * (q.race ? 1.6 : 1)))]).sort((a, b) => b[1] - a[1]).map((q) => q[0]);
  /* where ships come in, people read about them */ const sea = k.era > 3 && (t.b || []).some((b) => b.t === 'dock' && b.q && b.p >= 1) ? F.filter((q) => q.kind === 'Sailor’s tale').map((q) => q.id) : [];
  for (let slot = 0; slot < n; slot++) {
    const one = rulers && rulers[i + slot * of]; if (rulers && !one) break;
    const lasts = (LASTS + hash2(own, slot, 2) * 60) * (lib ? 1.7 : 1), off = hash2(own, slot, 3) * lasts, turn = Math.floor((l.year + off) / lasts), since = turn * lasts - off, born = t.born > 1 ? t.born : -90; let y = since - hash2(own, slot, turn + 40) * 24; if (y < born) y = born + hash2(own, slot, turn + 90) * Math.max(0, l.year - born) * 0.9; y = Math.min(y, l.year - 0.02); const num = hashInt(own, slot, turn + 7), end = fate(from, num, Math.max(since, born), l.year, guard); let again = 0; if (end && end.gone) { if (l.year - end.gone < 9 + hash2(num, 3, 3) * 26) { out.push(end); continue; } /* somebody has written a new one since */ again = 900; y = end.gone + (l.year - end.gone) * hash2(num, 4, 4) * 0.9; }
    if (one) y = Math.min(l.year - 0.02, Math.max(y, one.z + 1 + hash2(own, slot, 5) * 25)); /* nobody writes a life before it is over */
    for (let go = 0; go < (lib ? 9 : 6); go++) { const s = hashInt(own, slot * 31 + turn + again, go + 5); let v = hash2(s, 1, 9) * sum, kind = 'tale'; for (const [q, w] of all) { v -= w; if (v <= 0) { kind = q; break; } } if (y < 0 && (kind === 'annals' || kind === 'woe')) { if (lib) continue; kind = 'tale'; } const once = ONCE.indexOf(kind); /* a library has books from all towns of the realm */ let T = t; if (lib && AFAR.includes(kind)) { let m = 0; for (const q of l.townsOf(k.id)) { const h = q === t ? 0.72 : hash2(s, q.id, 8); if (h > m && q.born <= y + 1) { m = h; T = q; } } } if (once >= 0 && of > 1 && hashInt(seed, once + (lib ? T.id * 31 : 0), 23) % of !== i) { if (lib) continue; kind = go % 2 ? 'reign' : 'tale'; } if (kind === 'tale' && !order.length) continue; const nth = (q) => order[(i * 12 + slot + turn * 5 + go * 7 + q) % order.length], spec = { id: `${t.id}.${own.toString(36)}.${slot}.${turn}${again ? 'b' : ''}`, k: kind, s, t: T.id, ...(one ? { who: `${one.n}|${Math.round(one.a)}` } : {}), y: Math.round(y * 100) / 100, c: care, ...(end && end.scar && !again ? { scar: end.scar, wet: end.wet } : {}), ...(kind === 'tale' ? { w: nth(0) } : {}) }; if (kind === 'tale' && sea.length && hash2(s, 6, 6) < 0.11) spec.w = sea[hashInt(seed, i * 5 + slot + turn + go) % sea.length]; else if (kind === 'tale' && !W.of && hash2(s, 4, 4) < 0.3) { spec.k = 'tales'; spec.w = [nth(0), nth(9), ...(hash2(s, 5, 5) < 0.5 ? [nth(17)] : [])]; } const b = compose(env, spec); if (!b || seen.has(clear(b.title))) continue; seen.add(clear(b.title)); out.push(b); break; }
  }
  /* the treatises of the archmages stand first */ return where === 'lib:magic' ? [...givenAt(env, t, i, of, 'academy'), ...out] : out;
}
export const shelfOf = (...a) => caseOf(...a).filter((b) => !b.gone);
// The book that lies on a desk: what the town has written down about itself, by those who looked after it.
export const annalsOf = (env, t) => compose(env, { id: `${t.id}.annals`, k: 'annals', s: hashInt(t.seed, 5), t: t.id, y: env.l.year, c: 5 });
// ---- books of the player and copies: as they are, or, at: a year in which somebody has them before them (then they look older)
export function bookOf(env, q, now = env.l.year) { const old = Math.max(0, now - q.y); return { ...q, kind: q.pages ? 'Book' : q.kind, realm: '', skill: q.skill || '', color: q.color || 0, sigil: 0, cul: 0, old, own: !!q.pages, blocks: q.blocks || [], ...(q.pages ? {} : { tint: undefined }) }; }
// What has been given to libraries, as it stands in this one: the book itself, and copies of books that were given elsewhere.
// Copies make mistakes, and so do the years. Books that fire has taken come back only where another library has a copy.
export function givenAt(env, t, i = 0, of = 1, at = '') {
  const { l } = env, o = []; for (const g of env.given || []) { if ((g.at || '') !== at) continue;
    const q = textOf(g.id), home = g.t === t.id, id = seedFrom(g.id) % 1e8, h = hash2(id, t.id, 3); if (!q) continue; let y = g.y, n = 0; if (!home) { y = g.y + 14 + h * 90; if (h > 0.6 || y > l.year || t.born > y) continue; n = 1; } const end = fate(ashOf(t), hashInt(id, t.id), y, l.year, 0.6); if (end && end.gone) { if (l.year - end.gone < 40) o.push(end); continue; }
    n += Math.floor((l.year - y) / (PACE * KEPT) + hash2(id, t.id, 7) * 0.55); let b = bookOf(env, q); b.id = home ? g.id : `${g.id}@${t.id}`; b.given = g; b.copy = !home; if (n > 0) { const s = hashInt(id, home ? 1 : t.id, 13), f = (x) => worn(x, n, s); b.wrong = n; if (b.pages) b.pages = b.pages.map(f); else b.blocks = b.blocks.map((e) => (e.t ? { ...e, t: f(e.t) } : e)); } if (end && end.scar) { b.scar = end.scar; b.wet = end.wet; if (b.pages) b.pages = b.pages.map((s, j) => singed(s.split('\n').map((x) => ({ t: x })), end.scar, id + j).map((e) => e.t).join('\n')); else b.blocks = singed(b.blocks, end.scar, id); } o.push(b);
  } return o.filter((_, j) => j % of === i).slice(0, 12);
}
export const KINDS = [...Object.keys(FACTS), ...TALES.map((q) => q.id)];
