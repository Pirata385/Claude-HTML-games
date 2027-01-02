// The Azhurans as numbers. One is an Azhuran, several are Azhurans, their kind is the Azhurana, what is theirs is Azhuranic.
// They look human but for horns, a tail and claws, and some have wings; every one of them can become a dragon. The number of
// horns is their rank. Two to eleven are a matter of birth. A single horn is not: there is at most one such person for each
// element in the whole world, and life.js keeps the list. Nothing is drawn or simulated here.
import { Rng, hashInt } from '../core/rng.js';
import { BODIES, COATS } from '../creatures/dragons.js';
import { RULING, COMMON } from './elements.js';
export const RANKS = { chosen: { name: 'Chosen', many: 'the chosen' }, royal: { name: 'Royal blood', many: 'the royal house' }, noble: { name: 'Noble', many: 'the noble houses' }, middle: { name: 'Free citizen', many: 'guards, traders and craftspeople' }, common: { name: 'Commoner', many: 'the common people' } };
export const rankOf = (n) => (n === 1 ? 'chosen' : n === 11 ? 'royal' : n >= 8 ? 'noble' : n >= 5 ? 'middle' : 'common');
export const TAILS = ['plain', 'tuft', 'club'];
// What each rank does for a living: [trade, share].
export const CLASSES = { chosen: [['chosen', 1]], royal: [['noble', 1]], noble: [['noble', 5], ['priest', 1.6], ['captain', 1]], middle: [['guard', 5], ['trader', 2.4], ['smith', 1.4], ['builder', 1.4], ['priest', 0.5]], common: [['farmer', 5], ['gatherer', 2.5], ['woodcutter', 2], ['builder', 1.6], ['fisher', 0.8]] };
export function jobOf(b, h, era = 1) { const l = CLASSES[rankOf(b.horns)].filter(([j]) => j !== 'smith' || era > 1); let s = 0; for (const q of l) s += q[1]; s *= h; for (const [j, v] of l) { s -= v; if (s <= 0) return j; } return l[0][0]; }
const pick = (l, r) => l[Math.floor(r.next() * l.length)], shuffle = (l, r) => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
// Which bodies those with one, two or three elements may become. Weights: two of five have wings.
const FORMS = { 1: { drake: 3, wyvern: 2.2, dragon: 2.4, lung: 2.2, basilisk: 1.9 }, 2: { drake: 2.4, wyvern: 2.2, dragon: 2.4, lung: 2.6, basilisk: 2.2 }, 3: { dragon: 2.6, lung: 2.6, basilisk: 2.2, hydra: 2.47 } };
const weigh = (o, r) => { let s = 0; for (const v of Object.values(o)) s += v; s *= r.next(); for (const [k, v] of Object.entries(o)) { s -= v; if (s <= 0) return k; } return Object.keys(o)[0]; };
// The dragon, its coat, and what one can see of it in the human form.
function shape(horns, els, body, r) {
  const rules = RULING.includes(els[0]), own = Object.entries(BODIES[body].coats), fit = own.filter(([, l]) => l.includes(els[0])), some = own.filter(([, l]) => l.some((e) => els.includes(e))), coat = rules ? els[0] : pick(fit.length ? fit : some.length ? some : own, r)[0], q = r.next(), T = { drake: [0.35, 0.1], basilisk: [0.4, 0.12], lung: [0.22, 0.68] }[body] || [0.52, 0.34], tail = q < T[0] ? 'plain' : q < T[0] + T[1] ? 'tuft' : 'club', wings = !!BODIES[body].wings && r.next() < 0.5; return { horns, els, body, coat, tail, wings, curl: r.next(), hue: r.next() };
}
function born(horns, r) {
  const n = horns <= 4 ? (r.next() < 0.68 ? 1 : 2) : horns <= 7 ? [1, 2, 3][r.next() < 0.36 ? 0 : r.next() < 0.68 ? 1 : 2] : [1, 2, 3][r.next() < 0.18 ? 0 : r.next() < 0.5 ? 1 : 2]; if (r.next() < 0.015) { const el = pick(RULING, r), body = el === 'plasma' && r.next() < 0.4 ? 'wyvern' : pick(['drake', 'wyvern', 'dragon', 'lung', 'basilisk'], r); return shape(horns, [el], body, r); } const body = weigh(FORMS[n], r), els = shuffle(body === 'hydra' ? COMMON : BODIES[body].els, r).slice(0, n); return shape(horns, els, body, r);
}
// The sea has its own share in those who were born since serpents swim in it: of three with water in their blood one, and some of
// those whom a single element rules. Dice of their own, so that everybody else is who they always were.
function tide(b, roll) {
  const r = new Rng(hashInt(Math.floor(roll * 4294967295) >>> 0, 1129, 29)), q = r.next(), rules = RULING.includes(b.els[0]); if (b.body === 'hydra' || q >= (rules ? 0.14 : 0.34) || (!rules && !b.els.includes('water'))) return b; const own = Object.entries(BODIES.serpent.coats), fit = own.filter(([, l]) => l.includes(b.els[0])); return { ...b, body: 'serpent', coat: rules ? b.coat : pick(fit.length ? fit : own, r)[0], wings: false };
}
// Who somebody is by birth. roll: the number between 0 and 1 that decides everything about a person (see crowd.who). sea: born
// since there are serpents (life.opt.sea, a year).
export const bloodOf = (roll, sea = false) => (sea ? tide(born1(roll), roll) : born1(roll));
function born1(roll) { const r = new Rng(hashInt(Math.floor(roll * 4294967295) >>> 0, 1107, 16)), q = r.next(); return born(q < 0.003 ? 11 : q < 0.049 ? 8 + Math.floor(r.next() ** 1.5 * 3) : q < 0.259 ? 5 + Math.floor(r.next() ** 1.4 * 3) : 2 + Math.floor(r.next() * 3), r); }
// Of a known rank, for the houses of a court.
export const bloodWith = (horns, r) => born(horns, r);
// Is this what somebody could be born as? Saves are read by more than this game.
export const cleanBlood = (b) => (b && Number.isInteger(b.horns) && b.horns >= 1 && b.horns <= 11 && Array.isArray(b.els) && b.els.length >= 1 && b.els.length <= 3 && b.els.every((e) => RULING.includes(e) || COMMON.includes(e)) && BODIES[b.body] && COATS[b.coat] && TAILS.includes(b.tail) ? { horns: b.horns, els: b.els.slice(), body: b.body, coat: b.coat, tail: b.tail, wings: !!b.wings, curl: Number(b.curl) || 0, hue: Number(b.hue) || 0 } : null);
// One horn. r: dice of the world.
export function chosenBlood(el, r) { const fit = Object.keys(BODIES).filter((id) => id !== 'hydra' && (RULING.includes(el) || BODIES[id].els.includes(el))); return shape(1, [el], pick(fit, r), r); }
// A child of the royal house: three of five have all eleven.
export function heirBlood(parent, r) { const b = born(r.next() < 0.6 ? 11 : 8 + Math.floor(r.next() * 3), r); if (parent && parent.els && r.next() < 0.7 && !RULING.includes(b.els[0]) && !RULING.includes(parent.els[0]) && b.body !== 'hydra' && parent.body !== 'hydra') return shape(b.horns, parent.els.slice(), parent.body, r); return b; }
// A child of two people. a, b: their blood, null for a parent of another people; god: that other parent walks here as a
// god, and takes nothing away. Horns lie about the mean, elements come from the parents. One horn is never handed down,
// and eleven only by somebody who has them.
export function childBlood(a, b, r, god = false) {
  if (!a) [a, b] = [b, a]; const h = (q) => (q.horns === 1 ? 9.5 : q.horns), top = [a, b].some((q) => q && q.horns === 11) ? 11 : 10, m = b ? (h(a) + h(b)) / 2 : god ? h(a) : h(a) * 0.68, horns = Math.max(2, Math.min(top, Math.round(m + (r.next() + r.next() - 1) * 2.4))), P = b ? [a, b] : [a], rule = P.filter((q) => RULING.includes(q.els[0])), rest = P.filter((q) => !rule.includes(q));
  if (rule.length && (!rest.length || r.next() < 0.34)) { const q = pick(rule, r); return shape(horns, [q.els[0]], q.body, r); }
  const pool = shuffle([...new Set(rest.flatMap((q) => q.els))], r), most = horns <= 4 ? 2 : 3, els = pool.filter((_, i) => i === 0 || r.next() < 0.6).slice(0, most), fits = (id) => (id === 'hydra' ? els.length === 3 : id === 'serpent' ? els.includes('water') : els.some((e) => BODIES[id].els.includes(e))), own = rest.map((q) => q.body).filter(fits); return shape(horns, els, own.length && r.next() < 0.75 ? pick(own, r) : pick(Object.keys(BODIES).filter((id) => id !== 'hydra' && fits(id)), r), r);
}
