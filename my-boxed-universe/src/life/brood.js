// Dragons as the simulation knows them. Each is a herd of one with a lair, a coat and an element. They hunt from the lair and
// come back to it, do not starve, are never fewer than they were (whoever dies has an heir), and once in many years one of them comes down on a town. How one
// moves and fights near the camera is in wyrm.js.
import { SPECIES } from '../creatures/species.js';
import { BODIES, coatsOf, nameOf } from '../creatures/dragons.js';
import { RULING, ELS } from './elements.js';
import { Rng, hashInt } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const ROOM = { small: 1, medium: 4, large: 6, huge: 9, colossal: 12 }, REACH = 900, GAP = [9, 22], LONE = 130, OWN = 150, FAR = 420; // FAR: how far from the dead one, and from whoever looks on, the next one is born.
// REACH: how far one flies to a town. GAP: years between two raids. LONE, OWN: how far a lair is from people, and from another lair
// Those of the land and the air, and those of the sea. The sea has dice of its own, so that the others are where they always were.
export const LAND = Object.keys(BODIES).filter((id) => !BODIES[id].water), SEA = Object.keys(BODIES).filter((id) => BODIES[id].water);
// How likely the people of each age are to kill one that comes to them.
const VALOUR = [0.02, 0.04, 0.07, 0.1, 0.16, 0.3, 0.42];
export const isWyrm = (h) => !!(SPECIES[h.s] && SPECIES[h.s].dragon), wyrms = (l) => l.herds.filter(isWyrm);
// How many of them a box has room for.
export const hoard = (l) => { const own = l.own; return Math.round((ROOM[l.w.m.params.size] || clamp(l.side / 420, 2, 12)) * (own ? 0.3 + 0.7 * own.life : 1)); };
// What one is born with. A few in a hundred carry one of the three elements that rule the whole body.
export function birthmark(id, r, want = null) {
  if (!BODIES[id]) { const e = BODIES[SPECIES[id].dragon].els; return { coat: 'own', el: ELS.includes(want) ? want : e[Math.floor(r.next() * e.length)] }; } const own = coatsOf(id), rare = id !== 'hydra' && r.next() < 0.035, pick = r.next(), el = r.next(); let coat = rare ? RULING[Math.floor(pick * 3)] : own[Math.floor(pick * own.length)]; if (id === 'wyvern' && rare && r.next() < 0.6) coat = 'plasma'; if (want && (own.includes(want) || (RULING.includes(want) && id !== 'hydra'))) coat = want; const e = RULING.includes(coat) ? [coat] : BODIES[id].coats[coat]; return { coat, el: e[Math.floor(el * e.length)] };
}
// The lair in the coordinates a herd uses just now: on a round world the nearer way.
export const lairOf = (l, h) => [h.x + l.w.way(h.x, h.lair[0]), h.z + l.w.way(h.z, h.lair[1])];
// A herd that is a dragon gets what makes it one. Older boxes and the hand of the god go through here as well.
export function mark(l, h, r = l.rng, coat = null) { h.n = 1; Object.assign(h, birthmark(h.s, r, coat || h.coat)); if (!Array.isArray(h.lair) || !h.lair.every(Number.isFinite)) h.lair = [h.x, h.z]; h.calm = l.year + r.range(...GAP) * 0.6; return h; }
// One from a file, where anything may stand.
export function mend(l, h) { const s = SPECIES[h.s], own = BODIES[h.s] ? coatsOf(h.s) : null; if (own ? !(own.includes(h.coat) || (RULING.includes(h.coat) && h.s !== 'hydra')) : h.coat !== 'own') h.coat = own ? own[0] : 'own'; if (RULING.includes(h.coat)) h.el = h.coat; else if (!ELS.includes(h.el)) h.el = own ? BODIES[h.s].coats[h.coat][0] : BODIES[s.dragon].els[0]; h.n = 1; if (!Array.isArray(h.lair) || h.lair.length !== 2 || !h.lair.every(Number.isFinite)) h.lair = [h.x, h.z]; if (!Number.isFinite(h.calm)) h.calm = l.year + GAP[0]; if (h.raid && !l.town(h.raid)) h.raid = 0; }
// A lonely place that suits one, or null. near: not far from there, off: places it has to be far from, any: wherever it is dry, if need be
function den(l, s, r, near = null, off = [], any = false) { for (let k = 0; k < 260; k++) { const c = r.int(l.land.fert.length); if (any ? (s.realm === 'sea' ? l.land.wet[c] !== 2 || l.land.deep[c] < 2.4 : l.land.wet[c]) : !l.suits(s, c) || l.land.slope[c] > 0.6) continue; const [X, Z] = l.land.at(c), x = clamp(X, -l.w.inner + 14, l.w.inner - 14), z = clamp(Z, -l.w.inner + 14, l.w.inner - 14); if (near && k < 160 && Math.hypot(x - near[0], z - near[1]) > 700) continue; if (off.some((q) => Math.hypot(l.w.way(q[0], x), l.w.way(q[1], z)) < FAR)) continue; if ((!any && !l.fits(s, x, z)) || l.towns.some((t) => Math.hypot(t.x - x, t.z - z) < LONE * (any ? 0.5 : 1)) || wyrms(l).some((h) => Math.hypot(h.lair[0] - x, h.lair[1] - z) < OWN * (any ? 0.3 : 1))) continue; return [Math.round(x), Math.round(z)]; } return null; }
const settle = (l, id, at, r, calm) => { const h = { id: l.id(), s: id, x: at[0], z: at[1], n: 1, tx: at[0], tz: at[1], f: 0.8, lair: at.slice(), ...birthmark(id, r), calm }; l.herds.push(h); return h; };
// Dragons do not become fewer. Where one dies, another of its kind is born, somewhere else in the world, with a coat and an
// element of its own. h: the dead one. Returns the new one, or null in a box that was made without any.
export function heir(l, h) {
  const s = SPECIES[h.s], r = l.rng; if (!s || !l.opt.dragons) return null; const at = (s.realm === 'sea' && grot(l, r)) || den(l, s, r, null, [[h.x, h.z], ...(l.eye ? [l.eye] : [])]) || den(l, s, r, null, [[h.x, h.z]]) || den(l, s, r) || den(l, s, r, null, [], true) || (h.lair || [h.x, h.z]).slice(), o = settle(l, h.s, at, r, l.year + r.range(...GAP)); l.tell('beast', `A young ${s.name.toLowerCase()} makes its lair in the wild.`, at[0], at[1], true); return o;
}
// The first ones. Dice of their own, so that a box is otherwise the same with and without them.
export function nest(l) { const r = new Rng(hashInt(l.w.m.seed, 6151)), kinds = LAND.slice(), n = hoard(l); for (let i = kinds.length - 1; i > 0; i--) { const j = r.int(i + 1); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } let got = 0; for (const id of [...kinds, ...kinds]) { if (got >= n) break; const at = den(l, SPECIES[id], r); if (!at) continue; settle(l, id, at, r, l.year + r.range(...GAP)); got++; } l.opt.dragons = Math.max(got, 1); return got + spawn(l); }
// The serpents of the sea. A box that was saved before there were any gets them in its first month. Returns how many came.
export function spawn(l) {
  const r = new Rng(hashInt(l.w.m.seed, 6163)), n = Math.max(1, Math.round(hoard(l) / 3.5)); let got = 0; l.opt.serpents = 0; for (let i = 0; i < n; i++) for (const id of SEA) { const at = grot(l, r) || den(l, SPECIES[id], r); if (!at) continue; settle(l, id, at, r, l.year + r.range(...GAP)); got++; } l.opt.serpents = got; l.opt.dragons = (l.opt.dragons || 0) + got; return got;
}
// A cave under the sea that nobody sleeps in yet.
function grot(l, r) { const D = l.w.deep; if (!D || !D.list) return null; const free = D.list.filter((d) => d.k === 'grotto' && !wyrms(l).some((h) => Math.hypot(h.lair[0] - d.x, h.lair[1] - d.z) < OWN)); if (!free.length) return null; const d = free[r.int(free.length)]; return [Math.round(d.x), Math.round(d.z)]; }
// A month in the life of one, in the web: it eats when it finds something and sleeps when it does not.
export function feed(web, h, s, M) { const got = Math.max(web._hunt(h, s, M), s.diet === 'both' ? 0.5 : 0); h.n = 1; h.f = clamp(h.f + (Math.min(1, got * 1.6) - h.f) * 0.07, 0.12, 1); }
// Once a month: young ones, and hunger for more than deer.
export function brood(l, m) {
  if (l.opt.sea === undefined) l.opt.sea = l.year; /* who is born from now on may be one of them */ if (l.opt.dragons && l.opt.serpents === undefined) spawn(l); const all = wyrms(l); if (!all.length && !l.opt.dragons) return; const r = l.rng; if (m % 12 === 7 && l.opt.dragons && all.length < l.opt.dragons && r.next() < 0.045) { /* somebody has tamed one */ const ids = LAND, one = all.length ? all.filter((h) => all.filter((q) => q.s === h.s).length < 2) : [{ s: ids[r.int(ids.length)], lair: null }]; if (one.length) { const p = one[r.int(one.length)], s = SPECIES[p.s], at = den(l, s, r, p.lair); if (at) { settle(l, p.s, at, r, l.year + r.range(...GAP)); l.tell('beast', `A young ${s.name.toLowerCase()} makes its lair in the wild.`, at[0], at[1], true); } } }
  if (l.towns.length && !all.some((h) => h.raid)) for (const h of all) { const s = SPECIES[h.s]; const b = l.bodies.get(h); if (b && (b.trust > 0 || b.hate > 0)) continue; /* it has other things on its mind */ if (!s.wings || l.year < h.calm || r.next() > 0.02 + 0.1 * (1 - h.f)) continue; const t = prize(l, h); if (!t) continue; strike(l, h, t); break; }
}
// The town that draws one: near and rich in people.
export function prize(l, h) { let best = null, m = 0; for (const t of l.towns) { if (t.pop < 24) continue; const d = Math.hypot(l.w.way(h.lair[0], t.x), l.w.way(h.lair[1], t.z)); if (d > REACH) continue; const v = Math.sqrt(t.pop) / (120 + d) * (0.45 + 0.55 * l.rng.next()); if (v > m) { m = v; best = t; } } return best; }
// It sets out. Nobody else does for years.
export function strike(l, h, t) { h.raid = t.id; for (const q of wyrms(l)) q.calm = l.year + l.rng.range(...GAP); }
// What a visit was, in words. o: { dead, houses, slain, fled }
export function verdict(l, h, t, o) { const s = SPECIES[h.s], who = nameOf(h.s, h.coat, s.name), a = /^[aeiou]/.test(who) ? 'An' : 'A', n = Math.round(o.dead), lost = `${n ? `${n === 1 ? 'One dies' : `${n} die`}` : 'Nobody dies'}${o.houses ? `, and ${o.houses === 1 ? 'a house is' : `${o.houses} houses are`} lost` : ''}`; l.tell('raid', o.slain ? `${a} ${who} comes down on ${t.name}. ${lost}${o.slain === 'one' ? ', until somebody brings it down' : ', but the people bring it down'}.` : `${a} ${who} comes down on ${t.name}. ${lost}.`, t.x, t.z, true); }
// The visit itself, when nobody is there to see it.
export function sack(l, h, t) {
  const r = l.rng, k = l.realm(t.k), s = SPECIES[h.s], slain = r.next() < VALOUR[k ? k.era : 0] * Math.min(1, t.pop / 120), dead = Math.max(1, Math.round(Math.min(t.pop * 0.12, r.range(1, 3 + s.fang * 0.5) * (slain ? 0.6 : 1)))); let houses = 0; const want = r.int(3); if (t.b) for (const b of t.b) { if (houses >= want) break; if (b.t === 'home' && b.p >= 1 && r.next() < 0.2) { l._break(t, b); houses++; } } l.toll(t, dead / t.pop, 'a dragon', true); t.pop -= dead; t.fear = Math.min(1, t.fear + 0.3); h.raid = 0; h.f = 1; verdict(l, h, t, { dead, houses, slain }); if (slain) l.gone(h);
}
// Where one is while nobody looks. Returns once it has moved; dh: hours, real: seconds of the viewer.
export function prowl(l, h, s, dh, real) {
  if (l.bodies.has(h)) return; const w = l.w, r = l.rng, town = h.raid ? l.town(h.raid) : null; if (h.raid && !town) h.raid = 0; if (town) { h.tx = h.x + w.way(h.x, town.x); h.tz = h.z + w.way(h.z, town.z); } const dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz), v = Math.min((s.wings ? s.wings * 5 : s.walk * 9) * dh, real ? (s.wings ? s.wings : 4) * real : 1e9);
  if (town && d < Math.max(45, v)) { h.x = h.tx; h.z = h.tz; sack(l, h, town); const L = lairOf(l, h); h.tx = L[0]; h.tz = L[1]; return; }
  if (d > 2) { const k = Math.min(1, v / d), x = h.x + dx * k, z = h.z + dz * k; if (s.wings || l.suits(s, l.land.cellOf(x, z)) || !l.suits(s, l.land.cellOf(h.x, h.z))) { h.x = x; h.z = z; if (k < 1) return; } else { const L = lairOf(l, h); h.tx = h.x; h.tz = h.z; if (Math.hypot(L[0] - h.x, L[1] - h.z) > 300) { h.x = L[0]; h.z = L[1]; } } }
  if (r.next() > Math.min(1, dh * 0.4)) return; const L = lairOf(l, h); if (Math.hypot(h.x - L[0], h.z - L[1]) > 25 && r.next() < 0.75) { h.tx = L[0]; h.tz = L[1]; return; } if (r.next() < 0.55) return; const sea = s.realm === 'sea', far = s.wings ? 420 : sea ? 260 : 130, a = r.next() * 6.283, q = far * (0.25 + 0.75 * r.next()), H = w.inner - 12, X = w.wrap ? L[0] + Math.cos(a) * q : clamp(L[0] + Math.cos(a) * q, -H, H), Z = w.wrap ? L[1] + Math.sin(a) * q : clamp(L[1] + Math.sin(a) * q, -H, H), c = l.land.cellOf(X, Z); if ((sea ? l.suits(s, c) : !l.land.wet[c] && (s.wings || l.suits(s, c))) && l.towns.every((t) => Math.hypot(w.way(X, t.x), w.way(Z, t.z)) > 90)) { h.tx = X; h.tz = Z; }
}
