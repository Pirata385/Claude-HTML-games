// Who is behind a door, and when. Works on the numbers of a town, so that the same people are met in the street and at home.
import { hash2 } from '../core/rng.js';
export const NIGHT = (h) => h > 21.2 || h < 5.3;
const PUBLIC = new Set(['hall', 'temple', 'church', 'fort', 'castle', 'station', 'airport', 'hospital']), SHOP = new Set(['store', 'forge', 'mill', 'garage']), WORK = new Set(['factory', 'office', 'school', 'power']);
export const isHome = (name) => name.startsWith('home');
// Everybody of a town who counts, by slot.
export function census(crowd, t) { const o = [], n = Math.min(Math.ceil(t.pop), 420); for (let i = 0; i < n; i++) o.push({ i, key: `t${t.id}.${i}`, who: crowd.who(t, i) }); return o; }
export const homesOf = (t) => t.b.filter((b) => b.t === 'home' && b.p >= 1 && b.own === undefined);
// The family of a house: whoever goes there at night.
export function family(t, b, all) { const H = homesOf(t), n = H.indexOf(b); const seat = t.b.some((q) => (q.t === 'hall' || (q.t === 'keep' && q.l > 2)) && q.p >= 1); /* a ruler sleeps in the hall */ return n < 0 ? [] : all.filter((p) => p.i % H.length === n && !(seat && p.who.job === 'ruler')).slice(0, 7); }
// Whoever works or serves in a building. job: what they do there, which need not be what they do in the street.
export function staff(t, name, all, seed) {
  const by = (j) => all.filter((p) => p.who.job === j), grown = all.filter((p) => p.who.age >= 16 && p.who.job !== 'ruler' && p.who.job !== 'child'), some = (n, l = grown, k = 1) => { const o = []; for (let i = 0; i < 40 && o.length < n && l.length; i++) { const p = l[Math.floor(hash2(seed, i, k) * l.length)]; if (!o.includes(p)) o.push(p); } return o; }, as = (l, job) => l.map((p) => ({ ...p, job })), one = (j) => { const l = by(j); return l.length ? [l[Math.floor(hash2(seed, 1, 9) * l.length)]] : some(1); };
  if (name === 'store') return as(one('trader'), 'trader'); if (name === 'forge') return as(one('smith'), 'smith'); if (name === 'mill') return as(one('farmer'), 'farmer'); if (name === 'temple' || name === 'church') { const p = one('priest'); return [...as(p, 'priest'), ...some(name === 'church' ? 5 : 3, grown.filter((q) => !p.includes(q)), 3).map((q) => ({ ...q, job: q.who.job, guest: true }))]; }
  // Works and public houses of the late ages. A guest is somebody who only waits, learns or lies in bed.
  const crew = (j, n) => { const l = by(j); return as(l.length ? some(n, l, 7) : some(Math.min(2, n), grown, 7), j); }, guests = (n, l, k) => some(n, l, k).map((q) => ({ ...q, job: q.who.job, guest: true })), rest = (o) => { const have = new Set(o.map((p) => p.key)); return grown.filter((q) => !have.has(q.key)); };
  if (name === 'garage') return as(one('smith'), 'smith'); if (name === 'factory') return crew('worker', 6); if (name === 'power') return crew('worker', 3); if (name === 'office') return crew('clerk', 7); if (name === 'station' || name === 'airport') { const o = crew('clerk', name === 'airport' ? 2 : 1); return [...o, ...guests(name === 'airport' ? 6 : 4, rest(o), 8)]; } if (name === 'hospital') { const o = crew('doctor', 2); return [...o, ...guests(3, rest(o), 9)]; } if (name === 'school') { const o = crew('teacher', 2); return [...o, ...guests(10, all.filter((q) => q.who.job === 'child' && q.who.age > 5), 10)]; }
  if (name === 'fort') return as(by('guard').length ? some(4, by('guard'), 4) : some(2), 'guard'); if (name === 'hall' || name === 'castle') { const r = by('ruler'), e = by('elder'), head = r.length ? as(r, 'ruler') : as(e.length ? [e[0]] : some(1), 'elder'), G = by('guard'); return [...head, ...as(G.length ? some(name === 'castle' ? 4 : 2, G, 5) : [], 'guard'), ...(name === 'castle' ? as(some(2, by('gatherer').length ? by('gatherer') : grown, 6), 'gatherer') : [])]; } return [];
}
// Should somebody be inside at this hour?
export function due(name, p, h, seed = 0) {
  const w = p.who, late = (hash2(seed, p.i, 7) - 0.5) * 1.4, night = NIGHT(h + late), r = hash2(seed + Math.floor(h / 2), p.i, 13); if (isHome(name)) { if (night) return w.job !== 'guard' || hash2(seed, p.i, 3) < 0.35; const eve = h > 17.8, k = w.job === 'elder' ? 0.7 : w.job === 'child' ? 0.45 : 0.26; return r < (eve ? 0.72 : h < 7 ? 0.6 : h > 11.8 && h < 13 ? 0.55 : k); }
  if (SHOP.has(name)) return h > 6 && h < 19; if (name === 'school') return h > 7.5 && h < (p.guest ? 13.5 : 16); if (name === 'factory' || name === 'office') return h > 6.8 && h < 18.2; if (p.guest && name !== 'temple' && name !== 'church') return name === 'hospital' ? r < 0.8 : r < (night ? 0.12 : 0.6); if (name === 'temple' || name === 'church') return p.guest ? h > 6 && h < 20 && r < 0.6 : h > 5 && h < 21.5; return true;
}
// Is the door shut for somebody who does not belong here? o: { night, mine, wanted, war, siege }
export function shut(name, h, o = {}) { if (o.mine) return false; if (o.siege) return true; if (name === 'fort' || name === 'castle') return !!(o.wanted || o.war || NIGHT(h)); if (PUBLIC.has(name)) return !!(o.war && name === 'hall'); if (SHOP.has(name)) return h < 6 || h > 19.5 || !!o.wanted; if (WORK.has(name)) return h < 6.5 || h > 19 || !!o.wanted; return NIGHT(h) || !!o.wanted; }
export const TITLES = { store: 'the store', forge: 'the forge', mill: 'the mill', hall: 'the hall', temple: 'the temple', church: 'the church', fort: 'the fort', castle: 'the castle', factory: 'the factory', station: 'the station', school: 'the school', office: 'the offices', hospital: 'the hospital', power: 'the power station', airport: 'the airport', garage: 'the garage' };
// What a head of a house is called at the door.
export function headOf(fam) { const l = fam.filter((p) => p.who.age >= 18).sort((a, b) => b.who.age - a.who.age); return (l[0] || fam[0] || null) && (l[0] || fam[0]).who.name; }
export const of = (n) => (/s$/.test(n) ? `${n}’` : `${n}’s`);
