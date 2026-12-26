// How a memory goes wrong. What happened lately is told as it was. Every generation that tells it again changes something: a
// name loses a letter, the dead grow in number, the year slips, the one who was attacked has begun it. Each town makes
// mistakes of its own and keeps them, so that two towns do not remember the same war. And fire and water take books away.
import { hash2, hashInt, seedFrom } from '../core/rng.js';
import { low, Cap } from './words.js';
export const PACE = 35; // years between one telling and the next; those who keep books take care times as long
const VOW = { a: 'o', e: 'i', i: 'e', o: 'u', u: 'o', y: 'i' }, CON = { n: 'm', m: 'n', r: 'l', l: 'r', k: 'g', g: 'k', s: 'z', z: 's', t: 'd', d: 't', b: 'p', p: 'b', v: 'f', h: '' };
// One mistake in a name. h: 0..1
export function slip(name, h) {
  const at = [...name].map((c, i) => [c, i]).filter(([, i]) => i > 0), v = at.filter(([c]) => VOW[c]), c = at.filter(([q]) => CON[q] !== undefined), end = name[name.length - 1], pick = (l) => l[Math.floor(((h * 97.13) % 1) * l.length)]; let o = name;
  if (h < 0.5 && v.length) { const [q, i] = pick(v); o = name.slice(0, i) + VOW[q] + name.slice(i + 1); } else if (h < 0.72 && c.length) { const [q, i] = pick(c); o = name.slice(0, i) + CON[q] + name.slice(i + 1); } else if (h < 0.88 && name.length > 4) o = name.slice(0, -1); else o = name + (VOW[end] ? 'n' : 'a'); o = o.replace(/(.)\1\1+/g, '$1$1').replace(/[^aeiouy]{4,}/gi, (q) => q.slice(0, 3)); return o.length < 3 ? name : Cap(o);
}
const NOW = new Set('Kingdom Crown League Republic Duchy High Realm Empire Age House Bronze Iron Stone Castles Sails Embers Towers Wings Crystal Light Caves Industrial Modern Chiefdom Free Cities Union United Federation Hold Brood Throne Dominion Kin Year His Her The From In One A An Two Nobody Somebody Azhurans Azhuran Astranthropus Calm Sun Rain Ice Ash Wonder Beasts Bold Wise Kind Cruel Pious Builder Idle Restless Warm Traders War Fire Soldiers Shepherds Lightning Beasts Smoke Child'.split(' '));
const FLIP = { kind: 'cruel', cruel: 'kind', wise: 'idle', idle: 'wise', bold: 'restless', restless: 'bold', pious: 'builder', builder: 'pious' };
// l: the life of the world, t: who tells it, y: when the book was written, care: how well this place keeps its memory
export function mind(l, t, k, y, care = 1) {
  const own = hashInt(t.id, 811), safe = new Set([t.name, k.rule.name]); for (const q of l.towns) if (q.k === k.id) safe.add(q.name); /* whoever stands in stone keeps the name that is cut into it */ for (const q of l.towns) for (const s of q.stand || []) if (s.p > 0 && s.of === k.id) safe.add(s.q.n); if (k.led && k.rule) safe.add(k.rule.name);
  const M = {
    // How often it has been told since.
    times(when, slow = 1) { return Math.max(0, Math.floor((y - when) / (PACE * care * slow) + hash2(own, Math.floor(when), 3) * 0.55)); },
    name(n, times) { if (safe.has(n)) return n; let o = n; for (let i = 0; i < times; i++) { const h = hash2(own, seedFrom(n) % 1e6, i + 11); if (h < 0.55) o = slip(o, h / 0.55); } return o; },
    count(v, times, s = 0) { let o = v; for (let i = 0; i < times; i++) o *= 1.15 + 0.75 * hash2(own, v + s, i + 31); return Math.round(o); },
    year(v, times) { return times ? Math.max(0, Math.floor(v) + Math.round((hash2(own, Math.floor(v), 47) - 0.5) * 3.4 * times)) : Math.floor(v); },
    // One line of the chronicle: { t, y, about } or null when nobody thinks of it any more. about: the year is a guess
    line(e) {
      const n = M.times(e.y), h = (i) => hash2(own, Math.floor(e.y * 12), i); if (!n) return { ...e, t: e.t, about: false }; if (h(1) < (e.big ? 0.07 : 0.24) * (n - 1)) return null; let s = e.t; const war = /^(.+?) leads the (.+?) to war against the (.+?)\.$/.exec(s); if (war && h(2) < 0.16 * n) s = `The ${war[3]} fall upon the ${war[2]}, and ${war[1]} has to defend it.`;
      const held = /^(\w+) holds against the (.+?)\. (.*)$/.exec(s); if (held && n > 1 && h(3) < 0.12 * n) s = `The ${held[2]} come to ${held[1]}, and nobody can say any more who won. ${held[3]}`; const field = /^Two armies meet in the open\. (\w+) of the (.+?) holds the field; (.*)$/.exec(s); if (field && n > 1 && h(4) < 0.2) s = `Two armies meet in the open. Both of them say that they won; ${field[3]}`;
      s = s.replace(/\b(\d+)( die\b| of the | people\b| houses\b|\b)/g, (all, v, w) => (w ? `${M.count(+v, n).toLocaleString('en-US')}${w}` : `${+v + Math.round((h(+v % 97) - 0.5) * 3 * n)}`)).replace(/\b[A-Z][a-zæ]{2,}\b/g, (w) => (NOW.has(w) ? w : M.name(w, n)));
      if (n > 1 && h(5) < 0.34 + n * 0.05) { const lead = ['They say that ', 'It is told that ', 'Older people remember that ', 'If one may believe the songs, ', 'In some houses one hears that '][Math.floor(h(6) * 5)]; s = lead + (/^(The|A|An|His|Her|Two|From|In|One|Nobody|Somebody|Warm|Beasts|Fire|War|Traders|Lightning|Shepherds|Soldiers)\b/.test(s) ? low(s) : s); }
      if (n > 3 && h(7) < 0.3) s += [' There are said to have been giants among them.', ' On that day the light stood still, my grandmother said.', ' Some leave out the second half.', ' A white animal was seen; what kind, nobody agrees.', ' It was longer ago than one thinks.'][Math.floor(h(8) * 5)]; return { ...e, t: s, y: M.year(e.y, n), about: n > 1 };
    },
    // Somebody who ruled. What is made up from before the count is told the same everywhere but for the trimmings.
    ruler(q) {
      if (q.now) return q; const n = q.x ? Math.min(2, M.times(-40, 2)) : M.times(q.z), h = (i) => hash2(own, seedFrom(q.n) % 1e6, i); if (!n) return q; const o = { ...q, n: q.x ? q.n : M.name(q.n, n), a: q.a + Math.round((h(61) - 0.5) * 3 * n), z: q.z + Math.round((h(62) - 0.5) * 3 * n), wrong: n }; if (o.z <= o.a) o.z = o.a + 1; if (h(63) < 0.09 * n && !safe.has(q.n)) o.t = FLIP[q.t]; if (!q.x && Math.abs(q.r) < 22 && !safe.has(q.n) && h(64) < 0.16 * (n - 1)) o.lost = true; if (q.x && h(65) < 0.3) o.h = ['age', 'battle', 'sea', 'fever', 'hunt', 'fall', 'poison', 'gone', 'gave'][Math.floor(h(66) * 9)]; return o;
    },
  }; return M;
}
// The same with a text of which nobody knows what it is about: it has been copied n times by hand. Names slip, always in the
// same way, numbers grow, and here and there a word turns into its neighbour.
const TURN = ['always never', 'friend enemy', 'white black', 'river sea', 'mother grandmother', 'father uncle', 'king queen', 'morning evening', 'summer winter', 'small large', 'dog wolf', 'loved feared', 'left right', 'before after', 'gold silver', 'laughed wept', 'house tower', 'young old', 'found lost', 'east west', 'north south', 'horse goat', 'bread honey', 'good strange', 'dark bright', 'sword spoon', 'dragon goose', 'night day', 'won lost', 'cold hot'].flatMap((q) => { const [a, b] = q.split(' '); return [[a, b], [b, a]]; }), INTO = new Map(TURN);
export function worn(text, n, seed) {
  let first = true, at = 0; return text.replace(/[A-Za-zÀ-ÿ]+|\d+|[.!?\n]+/g, (w) => {
    if (/^[.!?\n]/.test(w)) { first = true; return w; } const start = first; first = false; at++; let o = w; if (/^\d/.test(w)) { if (w.length > 6) return w; let v = +w; for (let i = 0; i < n; i++) if (hash2(seed, v % 1e5, i + 3) < 0.5) v = Math.max(v + 1, Math.round(v * (1.1 + 0.8 * hash2(seed, v % 1e5, i + 7)))); return String(v); }
    if (!start && w.length > 3 && /^[A-ZÀ-Þ][a-zß-ÿ]+$/.test(w) && !NOW.has(w)) { const own = seedFrom(w) % 1e6; for (let i = 0; i < n; i++) { const h = hash2(seed, own, i + 11); if (h < 0.42) o = slip(o, h / 0.42); } return o; } for (let i = 0; i < n; i++) if (hash2(seed, at, i + 23) < 0.16) { const k = INTO.get(o.toLowerCase()); if (k) o = /^[A-Z]/.test(o) ? Cap(k) : k; } return o;
  });
}
// ---- what fire and water do. A town keeps the year and the share of what it lost: t.ash = [[year, share, wet], ...]
export const MARKS = 6;
export function singe(l, t, share, wet = 0) { if (!(share > 0.004)) return; const y = Math.round(l.year * 10) / 10, A = Array.isArray(t.ash) ? t.ash : (t.ash = []), last = A[A.length - 1]; if (last && y - last[0] < 1) { last[1] = Math.min(0.96, Math.round((last[1] + share) * 1000) / 1000); if (wet) last[2] = 1; return; } A.push([y, Math.min(0.96, Math.round(share * 1000) / 1000), wet ? 1 : 0]); if (A.length > MARKS) { let at = 0; for (let i = 1; i < A.length - 1; i++) if (A[i][1] < A[at][1]) at = i; A.splice(at, 1); } }
export const cleanAsh = (a) => (Array.isArray(a) ? a : []).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && q[1] > 0 && q[1] <= 1).slice(-MARKS).map((q) => [q[0], q[1], q[2] ? 1 : 0]);
// What became of a book that stood there since a year. id: a number of its own, keep: how well the place guards it.
// Returns null, { gone: year, wet } or { scar: 0..1, wet }
export function fate(t, id, since, now, keep = 1) { let scar = null; for (const [y, share, wet] of t.ash || []) { if (y <= since || y > now) continue; const h = hash2(id, Math.round(y * 10), 5), s = share * keep; if (h < s) return { gone: y, wet }; if (h < s * 2 + 0.04) scar = { scar: Math.min(1, 0.35 + (1 - (h - s) / (s + 0.04)) * 0.65), wet }; } return scar; }
// Words that nobody can read any more. BLOT stands for one of them.
export const BLOT = '\u2593\u2593\u2593';
export function singed(blocks, scar, seed) { return blocks.map((b, i) => { if (!b.t || hash2(seed, i, 71) > 0.35 + scar * 0.5) return b; const w = b.t.split(' '), n = Math.min(w.length - 2, Math.round(3 + scar * 9 * hash2(seed, i, 72))); if (n < 2) return b; const at = 1 + Math.floor(hash2(seed, i, 73) * (w.length - n - 1)); for (let j = at; j < at + n; j++) w[j] = BLOT; return { ...b, t: w.join(' ') }; }); }
