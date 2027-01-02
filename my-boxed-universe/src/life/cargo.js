// What ships carry: goods by the crate, and what a harbour asks and pays for them. Every harbour makes some of them, which
// are cheap there, and lacks others, which are dear; that follows from the land around it and changes with the seasons. Each
// crate that is sold makes the next one worth a little less until the season is over, so that nobody gets rich on one idea.
import { B } from '../world/biomes.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { port, ports, joined } from './seaways.js';
import { blockaded, shipsOf, bound } from './fleets.js';
import { SHIPS } from './ships.js';
// n: name, v: what a crate is worth, era: when people begin to deal in it, at: the lands it comes from, far: it comes from far away, and only few lands have it
export const CARGO = {
  grain: { n: 'Grain', v: 24, era: 4, at: [B.GRASS, B.SAVANNA, B.AUTUMN], c: [226, 186, 92] }, timber: { n: 'Timber', v: 26, era: 4, at: [B.FOREST, B.TAIGA, B.JUNGLE, B.AUTUMN], c: [150, 108, 66] }, salt: { n: 'Salt fish', v: 30, era: 4, at: [B.BEACH, B.TUNDRA, B.SWAMP], c: [168, 196, 206] }, cloth: { n: 'Cloth', v: 42, era: 4, at: [B.GRASS, B.AUTUMN, B.FOREST], c: [206, 120, 120] }, furs: { n: 'Furs', v: 58, era: 4, at: [B.TAIGA, B.TUNDRA, B.SNOW], c: [132, 92, 66] }, iron: { n: 'Iron bars', v: 48, era: 4, at: [B.BADLANDS, B.ALPINE, B.ASH], c: [140, 146, 156] },
  sugar: { n: 'Sugar', v: 46, era: 4, far: 1, at: [B.SWAMP, B.BEACH, B.JUNGLE], c: [244, 240, 228] }, tea: { n: 'Tea', v: 60, era: 4, far: 1, at: [B.AUTUMN, B.GLOAM, B.FOREST], c: [112, 142, 76] }, rum: { n: 'Rum', v: 54, era: 4, far: 1, at: [B.BEACH, B.SWAMP, B.SAVANNA], c: [176, 92, 48] }, spice: { n: 'Spices', v: 88, era: 4, far: 1, at: [B.JUNGLE, B.SAVANNA, B.DESERT], c: [214, 104, 42] }, silk: { n: 'Silk', v: 112, era: 4, far: 1, at: [B.JUNGLE, B.AUTUMN, B.GLASS], c: [196, 96, 168] }, china: { n: 'Porcelain', v: 124, era: 4, far: 1, at: [B.DESERT, B.BADLANDS, B.ALPINE], c: [92, 138, 206] },
  coal: { n: 'Coal', v: 34, era: 5, at: [B.ALPINE, B.ASH, B.TAIGA, B.BADLANDS], c: [66, 66, 74] }, machines: { n: 'Machines', v: 140, era: 5, at: [B.GRASS, B.BADLANDS, B.ASH], c: [126, 146, 132] }, oil: { n: 'Oil', v: 78, era: 6, at: [B.DESERT, B.TUNDRA, B.ASH], c: [52, 50, 46] }, radios: { n: 'Radios', v: 168, era: 6, at: [B.GRASS, B.FOREST, B.BEACH], c: [206, 170, 80] },
};
export const CARGO_IDS = Object.keys(CARGO);
export const MAKES = 3, WANTS = 4, UP = 0.022; // how many sorts are cheap and dear in one harbour, and how much one crate moves a price
const seasonOf = (y) => Math.floor(y * 4), kept = new Map(), eraOf = (l, t) => (l.realm(t.k) || { era: 0 }).era;
// { makes: [id], wants: [id], of: { id: share of its worth } } of a harbour this season
// What the land and the season let grow, and how much of everything there is: [[id, how plenty]], the most plentiful first.
function plenty(l, t) { const e = Math.max(4, eraOf(l, t)), s = seasonOf(l.year), bio = l.land.bio[l.land.cellOf(t.x, t.z)], key = `${t.id}|${t.seed}|${bio}|${e}|${s}`, was = kept.get(key); if (was) return was; const L = CARGO_IDS.filter((id) => CARGO[id].era <= e).map((id) => { const i = CARGO_IDS.indexOf(id), G = CARGO[id]; return [id, (G.at.includes(bio) ? 1.25 : 0) + hash2(t.seed, i, 171) * (G.far ? 0.72 : 0.9) + hash2(t.seed + 11, i, s) * 0.55]; }).sort((a, b) => b[1] - a[1]); L.key = key; if (kept.size > 120) kept.clear(); kept.set(key, L); return L; }
// Harbours of the same sea know of each other: none of them makes only what all the others make as well, and half of what one
// wants is what another has too much of.
export function trades(l, t) {
  const L = plenty(l, t), s = seasonOf(l.year), b = port(l, t), all = b ? ports(l).filter((q) => q.t === t || joined(l, b, q.b)).map((q) => [q.t, plenty(l, q.t)]).sort((p, q) => p[0].id - q[0].id) : [[t, L]], key = all.map((q) => q[1].key).join('>'); if (L.of && L.of.key === key) return L.of;
  const made = {}, makes = new Map(); for (const [q, P] of all) { const m = P.map(([id, v]) => [id, v - 0.8 * (made[id] || 0)]).sort((p, r) => r[1] - p[1]).slice(0, MAKES).map((e) => e[0]); makes.set(q, m); for (const id of m) made[id] = (made[id] || 0) + 1; }
  const own = makes.get(t) || L.slice(0, MAKES).map((q) => q[0]), rest = L.map((q) => q[0]).reverse().filter((id) => !own.includes(id)), asked = rest.filter((id) => made[id]).slice(0, 2), o = { key, makes: own, wants: [...asked, ...rest.filter((id) => !asked.includes(id))].slice(0, WANTS), of: {} }; for (const [id] of L) { const h = hash2(t.seed + 5, CARGO_IDS.indexOf(id), s + 900); o.of[id] = o.makes.includes(id) ? 0.58 + 0.12 * h : o.wants.includes(id) ? 1.34 + 0.3 * h : 0.92 + 0.14 * h; } L.of = o; return o;
}
// What has changed hands there this season: { s: season, d: { id: crates bought less crates sold } }
const bookOf = (l, t) => { const s = seasonOf(l.year); if (!t.quay || t.quay.s !== s) t.quay = { s, d: {} }; return t.quay; };
export function priceOf(l, t, id) { const M = trades(l, t), d = (t.quay && t.quay.s === seasonOf(l.year) && t.quay.d[id]) || 0, war = blockaded(l, t) ? (M.makes.includes(id) ? 0.85 : 1.3) : 1; return CARGO[id].v * (M.of[id] || 1) * war * clamp(1 + d * UP, 0.45, 1.8); }
// cut: what the harbour keeps of it, 0.06 for strangers and less for traders
export const askOf = (l, t, id, cut = 0.06) => Math.max(1, Math.ceil(priceOf(l, t, id) * (1 + cut))), bidOf = (l, t, id, cut = 0.06) => Math.max(1, Math.floor(priceOf(l, t, id) * (1 - cut)));
// How many crates of a thing stand on the quay. Of what a town does not make there are only a few.
export const stockAt = (l, t, id) => Math.max(0, Math.round((trades(l, t).makes.includes(id) ? 10 + Math.min(40, t.pop * 0.16) : trades(l, t).wants.includes(id) ? 0 : 3 + Math.min(8, t.pop * 0.03)) - Math.max(0, (t.quay && t.quay.s === seasonOf(l.year) && t.quay.d[id]) || 0)));
export function moved(l, t, id, n) { const q = bookOf(l, t); q.d[id] = (q.d[id] || 0) + n; }
// Buys or sells n crates one after the other: what it costs or brings all in all.
export function bill(l, t, id, n, cut = 0.06, buy = true, book = true) { let s = 0; const was = t.quay && t.quay.s === seasonOf(l.year) ? t.quay.d[id] || 0 : 0; bookOf(l, t); for (let i = 0; i < n; i++) { s += buy ? askOf(l, t, id, cut) : bidOf(l, t, id, cut); t.quay.d[id] = (t.quay.d[id] || 0) + (buy ? 1 : -1); } if (!book) { if (was) t.quay.d[id] = was; else delete t.quay.d[id]; } return s; }
// ---- what the ships of the realms have in their holds. It follows from where they sail and how often they did: [[id, crates]]
export function loadOf(l, s) {
  if (s.load) return s.load; if (s.r === 'war') return []; const S = SHIPS[s.c] || SHIPS.sloop, f = l.town(s.from) || l.towns[0], h = (i) => hash2(s.id * 7 + (s.nth || 0), i, 53); if (!f) return []; const M = trades(l, f), n = Math.round(S.hold * (0.45 + 0.5 * h(1))), to = s.st === 'port' ? (bound(l, s, f) || {}).t : l.town(s.to), D = to && to !== f && port(l, to) ? trades(l, to).of : {}, by = M.makes.slice().sort((p, q) => (D[q] || 0.8) - (D[p] || 0.8)) /* captains know what is wanted where they go */, a = by[0], b = h(3) < 0.35 ? by[0] : by[1]; if (s.r === 'pirate') { const k = Math.round(n * 0.5), L = CARGO_IDS.filter((id) => CARGO[id].era <= Math.max(4, eraOf(l, f))); return [[L[Math.floor(h(4) * L.length)], Math.max(1, k)]]; } return a === b ? [[a, n]] : [[a, Math.ceil(n * 0.6)], [b, Math.max(1, Math.floor(n * 0.4))]];
}
export const crates = (L) => L.reduce((a, q) => a + q[1], 0), worthOf = (L) => L.reduce((a, [id, n]) => a + CARGO[id].v * n, 0);
export const listCargo = (L) => { const q = L.filter((e) => e[1] > 0).map(([id, n]) => `${n} ${n === 1 ? 'crate' : 'crates'} of ${CARGO[id].n.toLowerCase()}`); return q.length ? (q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}` : q[0]) : 'nothing'; };
// Where else one could bring it: the harbours on the same sea and what they pay, the best first: [{ t, bid }]
export function elsewhere(l, t, id, cut = 0.06) { const b = port(l, t); return b ? ports(l).filter((q) => q.t !== t && eraOf(l, q.t) >= 4 && joined(l, b, q.b)).map((q) => ({ t: q.t, bid: bidOf(l, q.t, id, cut) })).sort((p, q) => q.bid - p.bid) : []; }
// ---- shares in the cargo of somebody else's ship: [{ s: ship, nth, a, b: towns, id, n, paid }]
export const KEEPS = 0.2; // of the gain goes to the captain
// Ships that lie here, take others' goods along and are about to leave for a harbour that wants them.
export const open = (l, t) => shipsOf(l).filter((s) => s.r === 'trade' && !s.own && s.st === 'port' && s.from === t.id && s.hp > 0.4);
// What became of a share: null while the ship is under way, else { gone } or { won: coins, t }
export function outcome(l, q) { const s = shipsOf(l).find((e) => e.id === q.s), S = s && s.nth - q.nth; if (!s || s.k !== q.k) return { gone: 1, name: q.name }; if (S < 1 || (S === 1 && s.st !== 'port')) return null; const t = l.town(S === 1 ? s.from : q.b) || l.town(s.from); if (!t) return { gone: 1, name: q.name }; if (t.id === q.a) return { won: q.paid, t, name: s.name }; const got = bill(l, t, q.id, q.n, 0.03, false), won = Math.round(q.paid + Math.max(0, got - q.paid) * (1 - KEEPS) + Math.min(0, got - q.paid)); return { won, t, name: s.name }; }
export function cleanShares(L) { return (Array.isArray(L) ? L : []).filter((q) => q && CARGO[q.id] && [q.s, q.nth, q.n, q.paid].every(Number.isFinite) && q.n > 0).slice(0, 12); }
