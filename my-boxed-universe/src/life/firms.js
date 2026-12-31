// Shops and workshops that townspeople keep. A hunter's lodge stands in every village from the first age on, and becomes a
// butchery in the Age of Sails; the other trades come as a town grows, one of each at most. Whoever owns one lives in the town
// and works there by day; among the Azhurans the horns decide what somebody may own. Like the libraries (halls.js) they stand
// in a list of their own, so that neither builders nor the dice of the world take notice.
//   t.firms: [{ t: 'work', id: the trade, tr: number of its sign, s: a number of its own, x, z, r, p: how far it is built,
//     l: size 1..3, e: era it was built in, y: year, o: slot of the owner in the town, n: the owner's name }]
// What they sell and buy is a matter of mortal/stalls.js. Rules only.
import { hash2 } from '../core/rng.js';
import { CALLINGS, ORDER, seatOf, signOf } from '../mortal/callings.js';
import { raceOf } from './races.js';
import { dweller } from './people.js';
import { spot, beside } from './halls.js';
import { humanAge } from './ages.js';
export const FIRM = -100, SAILS = 4, MANY = 8, ROOM = 3.9; // the first of their numbers, the age of the butchers, how many beside the hunter, metres of ground
// What the front says, and the picture of a trade that no player can take up.
export const FRONTS = { smith: 'smithy', carpenter: 'joinery', tailor: 'sewing room', jeweller: 'jewellery', alchemist: 'apothecary', cook: 'cookshop', binder: 'bindery', mechanic: 'machine shop', farmer: 'farm shop', gatherer: 'wild pantry', woodcutter: 'timber yard', miner: 'ore shed', hunter: 'hunting lodge', butcher: 'butchery', forager: 'forager’s stall', fisher: 'fish stall', trader: 'trading house', healer: 'house of healing', builder: 'building yard', diplomat: 'chancery' };
export const KEEPER = { ...Object.fromEntries(ORDER.map((id) => [id, CALLINGS[id].n])), butcher: 'Butcher', forager: 'Forager' }, BLOCK = ORDER.length; // BLOCK: the sign of the butcher
// How often one meets a trade: the lower, the sooner a town has it. SMALL: what a small place has no use for
const PULL = { cook: 0.7, tailor: 0.55, carpenter: 0.7, smith: 0.45, farmer: 0.9, healer: 0.65, alchemist: 1, gatherer: 1.1, woodcutter: 1, miner: 1, fisher: 0.8, trader: 0.8, builder: 1, jeweller: 1.2, binder: 1.25, mechanic: 0.6, diplomat: 1.3 }, SMALL = { jeweller: 70, binder: 70, mechanic: 60, diplomat: 110, trader: 30 };
// herb: among people who hunt nothing, whoever would have been the hunter sells what grows.
export const shopOf = (id, era, herb) => (id !== 'hunter' ? id : herb ? 'forager' : era >= SAILS ? 'butcher' : id);
export const pictureOf = (id, era, herb) => ({ butcher: BLOCK, forager: signOf('gatherer') }[shopOf(id, era, herb)] ?? signOf(id));
// The age a shop lives in. Those who keep apart know no ages of their own, and their hunter goes by the rest of the world.
export const ageIn = (l, t) => { const own = (l.realm(t.k) || { era: 0 }).era; return raceOf(t.cul).apart ? l.realms.reduce((m, k) => (raceOf(k.cul).apart ? m : Math.max(m, k.era)), own) : own; };
export const firmsOf = (t) => (t.firms || []).filter((f) => f.p >= 1);
export const firmBy = (t, i) => (t.firms || []).find((f) => f.o === i && f.p >= 1) || null;
export const manyFor = (t) => (raceOf(t.cul).apart || t.pop < 14 ? 0 : Math.min(MANY, 1 + Math.floor((t.pop - 14) / 26)));
// The trades a town would like to have, the dearest first. What the player does there is taken (l.trades, set by mortal/stead.js).
export function ranked(l, t) { const e = ageIn(l, t), k = l.realm(t.k), P = t.plan || l.planOf(t), mine = l.trades ? l.trades(t) : []; return ORDER.filter((id) => id !== 'hunter' && CALLINGS[id].era <= e && !mine.includes(id) && !(t.pop < (SMALL[id] || 0)) && !(id === 'fisher' && (!P.dock || raceOf(t.cul).herb)) && !(id === 'gatherer' && raceOf(t.cul).herb)).map((id) => [hash2(t.seed ^ 0x51d7, signOf(id), 23) * PULL[id] * (id === 'diplomat' && k && k.capital === t.id ? 0.35 : 1), id]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); }
// ---- the owner
const NOT = new Set(['ruler', 'child', 'guard', 'chosen', 'captain', 'soldier', 'elder']), LIKES = { smith: ['smith', 'worker'], farmer: ['farmer'], gatherer: ['gatherer'], woodcutter: ['woodcutter'], hunter: ['gatherer', 'farmer'], fisher: ['fisher'], trader: ['trader'], builder: ['builder'], carpenter: ['builder', 'woodcutter'], healer: ['doctor', 'priest'], alchemist: ['priest', 'gatherer'], cook: ['farmer', 'gatherer'], tailor: ['trader', 'gatherer'], jeweller: ['smith', 'trader'], binder: ['clerk', 'teacher', 'trader'], mechanic: ['smith', 'worker'], miner: ['builder', 'worker'], diplomat: ['clerk', 'noble', 'priest'] };
// May this person own such a shop? Two horns do for a simple trade, five for most, eight for a diplomat, and one for everything.
export const mayOwn = (id, w) => !w.blood || w.blood.horns === 1 || w.blood.horns >= seatOf(id);
const gone = (l, t, i) => !!(l.absent && l.absent(`t${t.id}.${i}`));
// Who keeps it: { i, key, who } or null. Whoever has died, grown old or gone away has somebody after them.
export function ownerOf(l, t, f) {
  const n = Math.min(Math.ceil(t.pop), 420), out = (i, who) => ({ i, key: `t${t.id}.${i}`, who }); if (f.o !== undefined && f.o < n && !gone(l, t, f.o)) { const w = dweller(l, t, f.o); if (w.name === f.n && humanAge(w.age, w.cul) <= 70 && w.job !== 'ruler' && w.job !== 'child' && !w.seat && mayOwn(f.id, w)) return out(f.o, w); }
  const busy = new Set((t.firms || []).filter((q) => q !== f && q.o !== undefined).map((q) => q.o)), like = LIKES[f.id] || [], salt = Math.floor(l.year / 9); let best = null; for (let j = 0; j < n * 2 && j < 160; j++) { const i = j < 80 ? Math.floor(hash2(t.seed ^ 0x0f1a, f.s * 31 + salt, j) * n) : j - 80; if (i >= n || busy.has(i) || gone(l, t, i)) continue; const w = dweller(l, t, i); if (w.age < 18 || humanAge(w.age, w.cul) > 58 || NOT.has(w.job) || w.seat || !mayOwn(f.id, w)) continue; const v = like.includes(w.job) ? 2 : 1; if (!best || v > best.v) best = { v, i, w }; if (v > 1) break; }
  if (!best) { delete f.o; delete f.n; return null; } f.o = best.i; f.n = best.w.name; return out(best.i, best.w);
}
// Once a year the town asks itself who keeps what, so that no sign bears the name of the dead.
export const keepers = (l, t) => { for (const f of t.firms || []) if (f.p >= 0) ownerOf(l, t, f); };
const of = (n) => (/s$/.test(n) ? `${n}’` : `${n}’s`);
export const nounOf = (f, era) => FRONTS[shopOf(f.id, era, f.h)];
export const titleOf = (f, era) => (f.n ? `${of(f.n)} ${nounOf(f, era)}` : `the ${nounOf(f, era)}`);
// ---- open and shut
const SAY = [(n, w, t) => `${n} opens a ${w} in ${t}.`, (n, w, t) => `There is a new ${w} in ${t}. The sign is still wet, and ${n} stands beside it so that nobody leans on it.`, (n, w, t) => `${n} of ${t} hangs out a sign: ${w}.`];
const free = (t) => { const had = new Set((t.firms || []).map((f) => f.s)); let s = FIRM; while (had.has(s)) s--; return s; };
// Opens what a town lacks, one shop a year at most. all: a town that is seen for the first time has had them for long.
export function settleIn(l, t, all = false) {
  const k = l.realm(t.k); if (!k || !t.b || !(t.pop >= 1) || t.trek) return null; if (!all) keepers(l, t); const had = t.firms || [], e = k.era, want = ['hunter', ...ranked(l, t).slice(0, manyFor(t))], need = want.filter((id) => !had.some((f) => f.id === id)); let room = 1 + manyFor(t) - had.length; if (had.length && !had.some((f) => f.id === 'hunter')) room = Math.max(1, room); if (!t.firms && all) t.firms = [];
  if (need.length && room < 1 && !all && hash2(t.seed, Math.floor(l.year), 67) < 0.12) return renew(l, t, need[0], want); const list = need.slice(0, all ? Math.max(0, room) : Math.min(1, room)); if (!list.length) return null;
  const at = spot(l, t, ROOM, 0, list.length) || []; if (at.length < list.length) { const more = spot(l, t, ROOM, 22, list.length, raceOf(t.cul).peaks ? 5.4 : 4.4); for (const q of more) if (at.length < list.length && at.every((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > ROOM * 2 + 0.6)) at.push(q); } let last = null;
  for (const id of list) { const p = at[0]; if (!p) break; const h = raceOf(t.cul).herb ? 1 : 0, f = { t: 'work', id, ...(h ? { h } : {}), tr: pictureOf(id, e, h), s: 0, x: t.x + p[0], z: t.z + p[1], r: p[2], p: all ? 1 : 0.02, l: sizeOf(t, id), e, y: Math.round((all ? Math.min(l.year, Math.max(t.born || 0, l.year - 60 * hash2(t.seed, signOf(id), 5))) : l.year) * 10) / 10 }; f.s = free(t); if (!ownerOf(l, t, f)) continue; at.shift(); (t.firms = t.firms || []).push(f); t.v++; last = f; if (!all) l.tell('town', SAY[Math.floor(hash2(t.seed, Math.floor(l.year), 9) * SAY.length)](f.n, nounOf(f, e), t.name), t.x, t.z); } return last;
}
// A clan that wanders puts its stalls up again where it is now, with the same people behind them.
export function replant(l, t) { const L = (t.firms || []).filter((f) => f.p >= 0); if (!L.length) { delete t.firms; return; } t.firms = []; const at = spot(l, t, ROOM, 0, L.length) || []; if (at.length < L.length) for (const q of spot(l, t, ROOM, 30, L.length, 4.4) || []) if (at.length < L.length && at.every((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > ROOM * 2 + 0.6)) at.push(q); t.firms = L.slice(0, at.length).map((f, i) => ({ ...f, x: t.x + at[i][0], z: t.z + at[i][1], r: at[i][2], p: 0.02 })); }
const sizeOf = (t, id) => 1 + (t.pop > 140 && id !== 'fisher' ? 1 : 0) + (t.pop > 320 && ['trader', 'mechanic', 'smith', 'tailor', 'hunter'].includes(id) ? 1 : 0);
// A trade that the town has more use for moves into the walls of one that nobody misses.
function renew(l, t, id, want) { const f = t.firms.filter((q) => q.p >= 1 && !want.includes(q.id)).pop(); if (!f) return null; const e = ageIn(l, t), was = nounOf(f, e), name = f.n, q = { ...f, id }; delete q.o; delete q.n; if (!ownerOf(l, t, q)) return null; f.id = id; f.tr = pictureOf(id, e, f.h); f.o = q.o; f.n = q.n; f.y = Math.round(l.year * 10) / 10; t.v++; l.tell('town', `${name || 'Somebody'} closes the ${was} in ${t.name}. ${f.n} makes a ${nounOf(f, e)} of it.`, t.x, t.z); return f; }
const fall = (l, t, f) => { f.p = -0.5; t.v++; if (l.onBreak) l.onBreak(f, t); }, seen = new WeakMap();
// Building, crumbling, a new front for a new age, and room for whatever the town has built. dh: hours
export function crumble(l, dh) {
  let due = 1; for (const t of l.towns) {
    if (t.trek || (t.camp && t.camp.down)) continue; /* packed on the carts */ if (t.b && !t.firms && due > 0) { due--; settleIn(l, t, true); } if (!t.firms) continue; const e = ageIn(l, t); if (t.b && seen.get(t) !== t.v) { for (const f of t.firms) if (f.p > 0 && [...t.b, ...(t.halls || [])].some((b) => b.p >= 0 && beside(b, f.x, f.z, ROOM - 1.4))) fall(l, t, f); seen.set(t, t.v); }
    for (const f of t.firms.slice()) { if (f.p >= 0 && f.p < 1) { f.p = Math.min(1, f.p + dh / (t.camp ? 0.5 : 5)); if (f.p >= 1) { f.e = e; f.tr = pictureOf(f.id, e, f.h); t.v++; } } else if (f.p < 0) { f.p -= dh * 0.02; if (f.p < -1.5) { t.firms.splice(t.firms.indexOf(f), 1); t.v++; } } else if (f.e < e && dh > 0) { const now = f.e < 5 && e >= 5; if (f.id === 'hunter' && !f.h && f.e < SAILS && e >= SAILS) l.tell('town', `${titleOf(f, 0)} in ${t.name} is a butchery now. There is sausage in the window.`, t.x, t.z); f.e = e; f.tr = pictureOf(f.id, e, f.h); if (now) f.p = 0.3; t.v++; } }
  }
}
// Something came down on the town, or soldiers went through it.
export function struckFirms(l, t, x, z, r, power) { for (const f of t.firms || []) { if (f.p < 0) continue; const e = Math.hypot(f.x - x, f.z - z); if (e < r && hash2(t.seed ^ Math.floor(l.year * 50), Math.round(f.x), Math.round(f.z)) < power * (1.1 - 0.6 * e / r)) fall(l, t, f); } }
export function mendFirms(t) { if (t.firms === undefined) return; const fin = Number.isFinite, had = new Set(); t.firms = (Array.isArray(t.firms) ? t.firms : []).filter((f) => f && CALLINGS[f.id] && [f.x, f.z, f.r, f.p, f.s].every(fin) && f.s <= FIRM && !had.has(f.s) && had.add(f.s)).slice(0, MANY + 2).map((f) => ({ t: 'work', id: f.id, ...(raceOf(t.cul).herb ? { h: 1 } : {}), tr: fin(f.tr) ? Math.max(0, Math.min(BLOCK, Math.floor(f.tr))) : signOf(f.id), s: f.s, x: f.x, z: f.z, r: f.r, p: Math.min(1, f.p), l: Math.max(1, Math.min(3, Math.floor(f.l) || 1)), e: fin(f.e) ? f.e : 0, y: fin(f.y) ? f.y : 0, ...(Number.isInteger(f.o) && f.o >= 0 && typeof f.n === 'string' ? { o: f.o, n: f.n.slice(0, 40) } : {}) })); }
