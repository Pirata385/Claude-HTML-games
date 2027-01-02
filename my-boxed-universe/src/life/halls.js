// Houses of learning, and town halls: a library for every realm, in its capital, from the Bronze Age on, and for humans a school of magic. Like the statues (honour.js) they
// stand in a list of their own, so that neither builders nor the dice of the world take notice, and a world goes the same way
// with them. When the town grows into one it makes room and is built again elsewhere.
//   t.halls: [{ t: what it is, s: a number of its own, x, z, r, p: how far it is built, l: era, y: year, of: realm }]
//   t.lib: { ash }: what fire and water did to the library alone; it outlives the building
import { hash2, hashInt, Rng } from '../core/rng.js';
import { personName } from './names.js';
import { raceOf, isHuman } from './races.js';
import { face } from './layout.js';
import { onRail } from './rails.js';
import { singe, cleanAsh } from '../books/fade.js';
import { crumble, struckFirms } from './firms.js';
export const HALLS = { library: { s: -70, r: 5.2, era: 1, say: ['builds a library. Everybody has to bring one book, and one chair.', 'opens the doors of a new library. The first visitor asks where the bread is.'] }, academy: { s: -71, r: 5.4, wide: 18, era: 1, who: isHuman, say: ['raises a tower with six lights around it: a school of magic. The neighbours ask for thicker walls.', 'has a school of magic now. On the first evening every candle in the street goes blue.'] },
  townhall: { s: -72, r: 4.7, wide: 26, era: 1, every: true, say: ['builds a town hall. From now on there is a queue.', 'has a town hall now. Whoever wants to take up a trade asks there.'] },
  depot: { s: -73, r: 5.6, wide: 34, era: 6, every: true, say: ['builds a delivery office. The couriers leave the town hall and take the good chair with them.', 'opens a delivery office. The first parcel is for the house next door.'] } }; // every: not one to a realm but one to a town
export const hallOf = (t, what = 'library') => (t && t.halls ? t.halls.find((h) => h.t === what && h.p >= 1) || null : null);
// The school of magic nearest to a place.
export const schoolNear = (l, x, z) => l.towns.filter((t) => hallOf(t, 'academy')).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] || null;
// Which town keeps the library of a realm.
export const libraryOf = (l, k) => { const t = l.town(k.capital); return t && hallOf(t) ? t : l.townsOf(k.id).find((q) => hallOf(q)) || null; };
export const SIZE = { home: 3.6, fire: 3, well: 1.6, market: 4.2, shipyard: 8, store: 3.4, forge: 3.5, mill: 3.4, idol: 1.7, shrine: 6, keep: 7.6, hall: 5.8, factory: 9, station: 10, school: 7.4, office: 7, hospital: 7.6, power: 8, airport: 13, dock: 4, work: 3.8 }, q8 = (v) => Math.round(v * 8) / 8, seen = new WeakMap();
export const beside = (b, x, z, r) => Math.hypot(b.x - x, b.z - z) < r + (SIZE[b.t] || 4);
// A level place inside the town, off the streets and clear of what stands there; land that is still meant for houses only if need be.
// wide: a school may also stand a little outside, where the last houses are.
// n: so many places at once, far enough from one another; what comes back is a list then. steep: how uneven the ground may be.
export function spot(l, t, r, wide = 0, n = 0, steep = 3.2) {
  const P = t.plan || l.planOf(t), F = t.far, w = l.w, lim = w.inner - 8, start = hash2(t.seed, 3, 73) * 6.283, stands = t.b.filter((b) => b.p > -1), had = [...(t.stand || []), ...(t.halls || []), ...(t.barns || []), ...(t.firms || []).filter((f) => f.p >= 0)], taken = new Set(t.b.map((b) => b.s)), roads = [...P.streets, ...(F ? F.r : [])], fields = l.fields(t); let out = 24; for (const b of stands) if (SIZE[b.t] < 9 && b.t !== 'dock') out = Math.max(out, Math.hypot(b.x - t.x, b.z - t.z) + 2.5);
  const all = []; let best = null, top = wide ? 9 : 6; for (let d = 11; d <= Math.min(out + wide, 74); d += 1.5) for (let i = 0, n = Math.round(d * 1.5); i < n; i++) {
    const a = start + i / n * 6.283, x = Math.cos(a) * d, z = Math.sin(a) * d, X = t.x + x, Z = t.z + z; let v = d * 0.035; if (Math.abs(X) > lim || Math.abs(Z) > lim || v > top) continue; if (stands.some((b) => beside(b, X, Z, n && b.t === 'keep' ? r + 2 : r)) || /* the corners of a late keep reach far */ had.some((s) => Math.hypot(s.x - X, s.z - Z) < r + (s.t === 'work' ? 3.9 : n && HALLS[s.t] ? HALLS[s.t].r : 2))) continue;
    let near = 1e9, at = null; for (const s of roads) for (let e = 0; e < s.length; e += 2) { const c = Math.hypot(s[e] - x, s[e + 1] - z); if (c < near) { near = c; at = [s[e], s[e + 1]]; } } if (near < r + 1.2) continue; v += Math.max(0, near - 14) * 0.05;
    P.slots.forEach((s, j) => { if (!taken.has(j) && Math.hypot(s[0] - x, s[1] - z) < r + 3.6) v += 1.3 - j / 80; }); P.big.forEach((s) => { if (Math.hypot(s[0] - x, s[1] - z) < r + 6 && !stands.some((b) => Math.hypot(b.x - t.x - s[0], b.z - t.z - s[1]) < 1)) v += 2.2; }); P.plots.forEach((s, j) => { if (Math.hypot(s[0] - x, s[1] - z) < r + 7) v += j < fields + 1 ? 9 : 0.5; }); if (F) { for (const s of F.lots) if (Math.hypot(s[0] - x, s[1] - z) < r + 8) v += 1.6; F.slots.forEach((s, j) => { if (!taken.has(100 + j) && Math.hypot(s[0] - x, s[1] - z) < r + 3.6) v += 0.8; }); } if (v > top) continue;
    let lo = 1e9, hi = -1e9, dry = true; for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]]) { const e = [X + p * r, Z + q * r], s = w.sample(...e, 1); if (s.h < s.water + 0.45 || w.open(...e) || (w.deep && w.deep.gate(...e, 10))) { dry = false; break; } lo = Math.min(lo, s.h); hi = Math.max(hi, s.h); } if (!dry || hi - lo > steep) continue; v += (hi - lo) * 1.1; if (v >= top || (l.rails.length && onRail(l, X, Z, r + 2))) continue; best = [q8(x), q8(z), Math.round(face(at[0] - x, at[1] - z) * 100) / 100]; if (n) all.push([v, best]); else top = v;
  } if (!n) return best; const o = []; for (const [, q] of all.sort((a, b) => a[0] - b[0])) if (o.length < n && o.every((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) > r * 2 + 0.6)) o.push(q); return o;
}
// Raises what a realm lacks. all: a town that is seen for the first time has had it for long.
export function learned(l, k, all = false) {
  const t = l.town(k.capital); if (!t || t.k !== k.id || !t.b || raceOf(k.cul).apart) return null; let last = null; for (const what of Object.keys(HALLS)) { if (HALLS[what].every) continue; const h = raise(l, t, k, what, all); if (h) { last = h; if (!all) break; } } return last;
}
// And what every town lacks. A town that has grown a great hall of its own meets there, but in the Modern Age the couriers
// have a house for themselves everywhere.
export function civic(l, t, all = false) { const k = l.realm(t.k); if (!k || !t.b || raceOf(t.cul).apart) return null; const h = t.b.some((b) => b.t === 'hall' && b.p >= 0) ? null : raise(l, t, k, 'townhall', all); return h && !all ? h : raise(l, t, k, 'depot', all) || h; }
// A world from before there were delivery offices: towns that are modern already have had theirs for some time.
export function offices(l) { for (const t of l.towns) { const k = l.realm(t.k); if (k && t.b && !t.camp && !raceOf(t.cul).apart) raise(l, t, k, 'depot', true); } }
function raise(l, t, k, what, all) {
  const H = HALLS[what], T = t.sought || {}; /* when they last looked for a place, so that a world that is loaded goes on as it would have */ if (k.era < H.era || (H.who && !H.who(t.cul)) || (t.halls || []).some((h) => h.t === what)) return null; if (!all && l.year - (T[what] === undefined ? -99 : T[what]) < 6) return null; (t.sought = T)[what] = l.year; const p = spot(l, t, H.r) || (H.wide && spot(l, t, H.r, H.wide)); if (!p) return null;
  const h = { t: what, s: H.s, x: t.x + p[0], z: t.z + p[1], r: p[2], p: all ? 1 : 0.02, l: k.era, y: Math.round((all ? Math.min(l.year, Math.max(t.born, l.year - 90 * hash2(t.seed, 5, 5))) : l.year) * 10) / 10, of: k.id }; (t.halls = t.halls || []).push(h); t.v++; if (!all) l.tell('town', `${t.name} ${H.say[Math.floor(hash2(t.seed, Math.floor(l.year), 9) * H.say.length)]}`, t.x, t.z); return h;
}
const fall = (l, t, h) => { h.p = -0.5; t.v++; if (l.onBreak) l.onBreak(h, t); };
// Building, crumbling, new roofs for a new age, and room for whatever the town has built. dh: hours
export function tend(l, dh) {
  crumble(l, dh); for (const t of l.towns) if (t.halls) { const e = (l.realm(t.k) || { era: 0 }).era; if (t.b && seen.get(t) !== t.v) { seen.set(t, t.v); for (const h of t.halls) if (h.p > 0 && (t.b.some((b) => b.p >= 0 && beside(b, h.x, h.z, HALLS[h.t].r - 1.6)) || (h.t === 'townhall' && t.b.some((b) => b.t === 'hall' && b.p >= 1)))) fall(l, t, h); }
    for (const h of t.halls.slice()) { if (h.p >= 0 && h.p < 1) { h.p = Math.min(1, h.p + dh / 8); if (h.p >= 1) { h.l = e; t.v++; } } else if (h.p < 0) { h.p -= dh * 0.02; if (h.p < -1.5) { t.halls.splice(t.halls.indexOf(h), 1); t.v++; if (!t.halls.length) delete t.halls; } } else if (h.l < e && dh > 0) { const now = h.l < 5 && e >= 5; h.l = e; if (now) h.p = 0.3; t.v++; } } }
}
// The archmages of a school, whose pictures hang in its hall: first those who have lived (h.arch, the latest first), then some of
// whom only the frame is left. { n, s, y: since, z: until, el, d: how the painter saw somebody, o: or the roll of their face }
export const archmages = (t, h) => { const r = (i, k) => hash2(t.seed ^ 0x5ca1e, i, k), end = Math.floor(h.y), els = ['ember', 'frost', 'root', 'storm', 'tide', 'star']; return [...(h.arch || []), ...[0, 1, 2].map((i) => { const z = end - 2 - i * 31 - Math.floor(r(i, 1) * 14); return { n: personName(t.cul, new Rng(hashInt(t.seed, i, 611))), s: r(i, 2) < 0.5 ? 1 : 0, y: z - 12 - Math.floor(r(i, 3) * 26), z, el: els[Math.floor(r(i, 4) * 6)], o: r(i, 5), old: 0.4 + 0.6 * r(i, 6) }; })].slice(0, 3); };
const cleanArch = (l) => (Array.isArray(l) ? l : []).filter((q) => q && typeof q.n === 'string' && q.n && Number.isFinite(q.y) && q.d && Array.isArray(q.d.tints) && q.d.tints.length >= 4 && [q.d.mask, q.d.scale, ...q.d.tints].every(Number.isFinite)).slice(0, 3).map((q) => ({ n: q.n.slice(0, 40), s: q.s ? 1 : 0, y: q.y, me: 1, el: String(q.el || ''), d: { mask: q.d.mask | 0, hold: 0, scale: Math.max(0.5, Math.min(1.4, q.d.scale)), tints: q.d.tints.slice(0, 6).map((c) => c >>> 0) } }));
const lib = (t) => (t.lib = t.lib || { ash: [] });
export const emptied = (l, t, wet = 0) => singe(l, lib(t), 0.72, wet);
// Something came down on the town. Whoever is hit falls, and most of what was read there is gone.
export function razed(l, t, x, z, r, power, wet = 0) { struckFirms(l, t, x, z, r, power); for (const h of t.halls || []) { if (h.p < 0) continue; const e = Math.hypot(h.x - x, h.z - z); if (e < r && hash2(t.seed ^ Math.floor(l.year * 50), Math.round(h.x), Math.round(h.z)) < power * (1.1 - 0.6 * e / r)) { if (h.t === 'library') emptied(l, t, wet); fall(l, t, h); } else if (h.t === 'library' && e < r * 1.6) singe(l, lib(t), 0.12 * power, wet); } }
// Another realm has taken the town. The house stands, but soldiers have been in it.
export function pillaged(l, t) { for (const h of t.halls || []) { h.of = t.k; if (h.t === 'library' && h.p >= 1) singe(l, lib(t), 0.34); } }
// What the shelves of the library have been through: all that befell the town, and what befell them alone.
export const ashOf = (t) => ({ ash: [...(t.ash || []), ...((t.lib && t.lib.ash) || [])].sort((a, b) => a[0] - b[0]) });
export function mendHalls(t) {
  if (t.sought !== undefined) { const s = t.sought && typeof t.sought === 'object' ? Object.entries(t.sought).filter(([k, y]) => HALLS[k] && Number.isFinite(y)) : []; if (s.length) t.sought = Object.fromEntries(s); else delete t.sought; } const fin = Number.isFinite; if (t.lib !== undefined) { t.lib = { ash: cleanAsh(t.lib && t.lib.ash) }; if (!t.lib.ash.length) delete t.lib; } if (t.halls === undefined) return; t.halls = (Array.isArray(t.halls) ? t.halls : []).filter((h) => h && HALLS[h.t] && [h.x, h.z, h.r, h.p, h.l].every(fin)).slice(0, 4).map((h) => ({ ...h, s: HALLS[h.t].s, y: fin(h.y) ? h.y : 0, ...(h.t === 'academy' && h.arch ? { arch: cleanArch(h.arch) } : {}) })); if (!t.halls.length) delete t.halls; }
