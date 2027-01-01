// Books that are one of a kind: those the player has written, and copies made in a library. In a bag, a chest or a bookcase
// such a book is a thing like any other, with a name of its own ("book:..."); what is written in it is kept here, and goes
// into the page of whatever box holds the book, so that it comes along to other worlds.
//   { id, title, by, who: number of whoever wrote it, y, town, tint, sign, era, race, look, e: how often it was changed,
//     pages: [text] when somebody wrote it by hand, or blocks and kind when it was copied; took: { t, id } when it was stolen }
import { ITEMS } from '../mortal/items.js';
import { SHEETS } from './pages.js';
import { seedFrom } from '../core/rng.js';
export const MOST = 40, TITLE = 44, LONG = 1500; // books in one box, letters in a title and on a page
const ALL = new Map(), IS = /^book:[a-z0-9]{4,16}$/, fin = Number.isFinite, str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').slice(0, n) : ''), num = (v, a, b, d) => (fin(v) ? Math.min(b, Math.max(a, v)) : d);
export const isBook = (id) => typeof id === 'string' && IS.test(id), textOf = (id) => ALL.get(id) || null;
// Only plain text and the few sorts of paragraph that a book knows.
const block = (b) => { if (!b || typeof b !== 'object') return null; if (typeof b.h === 'string') return { h: str(b.h, 200), ...(b.new ? { new: b.new === 2 ? 2 : 1 } : {}) }; if (typeof b.q === 'string') return { q: str(b.q, 900) }; if (Array.isArray(b.v)) return { v: b.v.slice(0, 40).map((s) => str(s, 200)) }; if (typeof b.t === 'string') return { t: str(b.t, 4000) }; return b.p === 'beast' && typeof b.id === 'string' ? { p: 'beast', id: str(b.id, 40) } : null; };
export function cleanText(q) {
  if (!q || typeof q !== 'object' || !isBook(q.id)) return null; const o = { id: q.id, title: str(q.title, TITLE).replace(/\n/g, ' ').trim() || 'Untitled', by: str(q.by, 40) || 'Nobody', who: num(q.who, 0, 9e15, 0), y: num(q.y, -1e5, 1e7, 0), town: str(q.town, 30), tint: Math.floor(num(q.tint, 0, 9, 0)), sign: str(q.sign, 12), era: Math.floor(num(q.era, 0, 6, 1)), race: str(q.race, 10), look: Math.floor(num(q.look, 0, 2 ** 32, seedFrom(q.id))), e: Math.floor(num(q.e, 0, 1e9, 0)) };
  if (Array.isArray(q.pages)) o.pages = q.pages.slice(0, SHEETS).map((s) => str(s, LONG)); else if (Array.isArray(q.blocks)) { o.kind = str(q.kind, 20) || 'Copy'; o.skill = str(q.skill, 12); o.color = Math.floor(num(q.color, 0, 15, 0)); o.blocks = q.blocks.slice(0, 400).map(block).filter(Boolean); if (q.scar) { o.scar = num(q.scar, 0, 1, 0.5); o.wet = q.wet ? 1 : 0; } if (q.took && fin(q.took.t)) o.took = { t: q.took.t, id: str(q.took.id, 40) }; } else return null;
  if (o.pages) while (o.pages.length > 1 && !o.pages[o.pages.length - 1].trim()) o.pages.pop(); return o;
}
// From here on the book is a thing that can be carried. The one that was changed last counts.
export function keep(q) { const o = cleanText(q); if (!o) return null; const had = ALL.get(o.id); if (had && had.e > o.e) return had; ALL.set(o.id, o); Object.defineProperty(ITEMS, o.id, { configurable: true, enumerable: false, value: { id: o.id, n: o.title, k: 'book', v: 0, tint: o.tint } }); return o; }
export const learnTexts = (l) => { for (const q of (Array.isArray(l) ? l : []).slice(0, MOST * 2)) keep(q); };
const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'; export const newId = (rnd = Math.random) => { let s; do { s = 'book:'; for (let i = 0; i < 10; i++) s += LETTERS[Math.floor(rnd() * 36)]; } while (ALL.has(s)); return s; };
// Every such book in a box: carried, stored, buried or given away. more: other bags
export function booksIn(b, ...more) { const s = new Set(), bag = (l) => { for (const e of Array.isArray(l) ? l : []) if (Array.isArray(e) && isBook(e[0]) && ALL.has(e[0])) s.add(e[0]); }; if (b) { for (const m of b.lives || []) { bag(m.bag); for (const p of m.pets || []) bag(p.load); /* in a saddlebag */ } for (const q of [...(b.placed || []), ...(b.graves || [])]) bag(q.bag); for (const h of b.homes || []) for (const p of h.props || []) bag(p.bag); for (const q of b.shops || []) { bag(q.goods); bag(q.box && q.box.bag); } for (const g of b.given || []) if (ALL.has(g.id)) s.add(g.id); } for (const l of more) bag(l); return s; }
export const pack = (ids) => [...ids].map((id) => ALL.get(id)).filter(Boolean);
export const bookCount = (b, ...more) => booksIn(b, ...more).size;
export const empty = (q) => !q.pages || !q.pages.some((s) => s.trim());
// What was given to libraries: [{ id, t: town, y: year, at: 'academy' when it was left in the school of magic }]
export const cleanGiven = (l) => { const o = []; for (const g of Array.isArray(l) ? l : []) if (g && isBook(g.id) && ALL.has(g.id) && fin(g.t) && fin(g.y) && !o.some((q) => q.id === g.id) && o.length < MOST) o.push({ id: g.id, t: g.t, y: g.y, ...(g.at === 'academy' ? { at: 'academy' } : {}) }); return o; };
