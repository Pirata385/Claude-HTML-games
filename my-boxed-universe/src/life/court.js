// Who rules the Azhurans. Only somebody with eleven horns wears the crown. When a king or queen dies without such an heir,
// the noble houses quarrel: the strongest of them holds the throne until a child of eleven horns is found. And the chosen:
// for each element at most one in the whole world, with a single horn. When one dies, years pass before another is born.
import { Rng, hashInt } from '../core/rng.js';
import { raceOf } from './races.js';
import { personName, townName, TRAITS } from './names.js';
import { bloodOf, bloodWith, heirBlood, chosenBlood, cleanBlood } from './azhuran.js';
import { AFFINITY, ELS, RULING } from './elements.js';
import { humanAge, slowness } from './ages.js';
export const crowned = (cul) => raceOf(cul).id === 'azhuran';
const GROWN = 15, WAIT = 5, BIRTHS = 0.04 * 0.001; // children per head and year, and how many of them have one horn
const child = (s) => (s ? 'daughter' : 'son'), their = (s) => (s ? 'Her' : 'His'), whole = (v) => Math.floor(v);
const somebody = (l, cul, horns, age, r, b = null) => ({ name: personName(cul, r), sex: r.next() < 0.5 ? 0 : 1, born: l.year - age, roll: r.next(), b: b || bloodWith(horns, r) });
const house = (l, cul, r) => ({ name: `House ${townName(cul, r)}`, head: somebody(l, cul, 8 + r.int(3), r.range(28, 58), r) });
// A realm begins: its first monarch, sometimes a child or two, and the houses.
export function found(l, k) { if (!crowned(k.cul)) return; const r = l.rng; k.rule.b = bloodWith(11, r); k.rule.roll = r.next(); k.court = { kids: [], houses: [house(l, k.cul, r), house(l, k.cul, r), house(l, k.cul, r)] }; if (r.next() < 0.7) kid(l, k, r.range(1, 14)); }
function kid(l, k, age = 0) { const r = l.rng, c = somebody(l, k.cul, 11, age, r, heirBlood(k.rule.b, r)); k.court.kids.push(c); return c; }
const mortalAt = (a) => (a < 40 ? 0.004 : a < 60 ? 0.025 : 0.02 + (a - 58) * 0.012);
const take = (l, k, p, why, c) => { k.rule = { name: p.name, sex: p.sex, born: p.born, trait: l.rng.pick(Object.keys(TRAITS)), since: l.year, b: p.b, roll: p.roll }; k.court.kids = []; k.kings++; l.tell('ruler', why(k.rule), c.x, c.z, true); };
// Once a year for each of their realms, in the place of a human succession.
export function reign(l, k, cap) {
  if (!k.court) found(l, k); const r = l.rng, R = k.rule, C = k.court; if (!R.b) { /* whoever took over from a founder without a crown */ R.b = bloodWith(8 + r.int(3), r); R.roll = r.next(); R.regent = true; } const slow = slowness(k.cul), age = humanAge(l.year - R.born, k.cul); for (const h of C.houses) if (!played(l, h.head) && r.next() < mortalAt(humanAge(l.year - h.head.born, k.cul)) / slow) h.head = somebody(l, k.cul, 8 + r.int(3), r.range(18, 34), r);
  if (R.regent) {
    const w = C.heir; for (const t of l.townsOf(k.id)) if (t.id !== k.capital) t.loyal = Math.max(0.2, t.loyal - 0.015); if (w && l.year - w.born >= GROWN) { C.heir = null; take(l, k, w, (q) => `${q.name}, ${child(q.sex)} of the last monarch, is grown and takes the crown of the ${k.name} from ${R.name}.`, cap); return; }
    if (!w && r.next() < 0.2) { const h = r.pick(C.houses); take(l, k, somebody(l, k.cul, 11, r.range(15, 26), r), (q) => `${h.name} brings forward ${q.name}, who carries eleven horns. The quarrel ends, and the ${k.name} has a ${q.sex ? 'queen' : 'king'} again.`, cap); return; }
    if (!played(l, R) && r.next() < mortalAt(age) / slow) regency(l, k, cap, `${R.name} dies on a throne that was only lent.`); return;
  }
  const a = l.year - R.born; if (a > 19 && age < 52 && C.kids.length < 5 && r.next() < 0.11 / Math.sqrt(slow)) { const c = kid(l, k); if (c.b.horns === 11) l.tell('ruler', `A child with eleven horns is born to ${R.name} in ${cap.name}: ${c.name}, heir of the ${k.name}.`, cap.x, cap.z); }
  if (!played(l, R) && r.next() < mortalAt(age) / slow) passes(l, k, cap, `${R.name} ${TRAITS[R.trait].name} dies at ${whole(a)}.`);
}
// The throne is empty. end: how that came about.
function passes(l, k, cap, end) {
  const R = k.rule, C = k.court, heirs = C.kids.filter((c) => c.b.horns === 11).sort((p, q) => p.born - q.born), next = heirs[0]; if (next && l.year - next.born >= GROWN) { take(l, k, next, (q) => `${end} ${their(R.sex)} ${child(q.sex)} ${q.name} wears the eleven horns and rules the ${k.name}.`, cap); return; } C.heir = next || null; regency(l, k, cap, next ? `${end} The heir ${next.name} is only ${whole(l.year - next.born)}.` : `${end} No child of the house has eleven horns.`);
}
function regency(l, k, cap, why) { const C = k.court, h = C.houses.slice().sort((p, q) => q.head.b.horns - p.head.b.horns)[0], p = h.head; k.rule = { name: p.name, sex: p.sex, born: p.born, trait: l.rng.pick(Object.keys(TRAITS)), since: l.year, b: p.b, roll: p.roll, regent: true }; C.kids = []; h.head = somebody(l, k.cul, 8 + l.rng.int(3), l.rng.range(20, 40), l.rng); l.tell('ruler', `${why} ${C.heir ? `${p.name} of ${h.name} keeps the throne until then.` : `The noble houses quarrel, and ${p.name} of ${h.name} holds the throne.`}`, cap.x, cap.z, true); }
// ---- the chosen
export const chosenAt = (l, t) => (l.chosen ? l.chosen.filter((c) => c.t === t.id) : []);
export const chosenOf = (l, k) => (l.chosen ? l.chosen.filter((c) => { const t = l.town(c.t); return t && t.k === k.id; }) : []);
export const adult = (l, c) => l.year - c.born >= GROWN;
export const elementOf = (c) => AFFINITY[c.el].n;
const bear = (l, t, el, age) => { const c = { el, t: t.id, ...somebody(l, t.cul, 1, age, l.rng, chosenBlood(el, l.rng)) }; l.chosen.push(c); return c; };
const place = (l) => { const T = l.towns.filter((t) => crowned(t.cul)), n = T.reduce((s, t) => s + t.pop, 0); let q = l.rng.next() * n; for (const t of T) { q -= t.pop; if (q <= 0) return t; } return T[0]; };
const free = (l) => ELS.filter((e) => !(l.chosen || []).some((c) => c.el === e) && !(l.empty && l.year - l.empty[e] < WAIT));
const draw = (l, F) => { const w = F.map((e) => (RULING.includes(e) ? 0.4 : 1)); let q = l.rng.next() * w.reduce((s, v) => s + v, 0); for (let i = 0; i < F.length; i++) { q -= w[i]; if (q <= 0) return F[i]; } return F[F.length - 1]; };
// The player, born somewhere far from any of their towns. One in a thousand has the single horn, if there is an element that
// waits for somebody. While such a player lives nobody else is born with it (see bereft).
export function wanderer(l, r) { const roll = r.next(), F = r.next() < 0.001 ? free(l) : []; if (!F.length) return bloodOf(roll, true); const el = F[Math.floor(roll * F.length)]; (l.empty = l.empty || {})[el] = l.year + 1000; return chosenBlood(el, r); }
// The world may have one from the start.
export function firstChosen(l) { l.chosen = l.chosen || []; const t = place(l), F = free(l); if (t && F.length && l.rng.next() < 0.7) bear(l, t, draw(l, F), l.rng.range(16, 50)); }
export function chosenYear(l) {
  if (!l.towns.some((t) => crowned(t.cul)) && !(l.chosen && l.chosen.length)) return; l.chosen = l.chosen || []; const gone = (c, why) => { l.chosen.splice(l.chosen.indexOf(c), 1); (l.empty = l.empty || {})[c.el] = l.year; const t = l.town(c.t); if (why) l.tell('ruler', why, t ? t.x : 0, t ? t.z : 0, true); };
  for (const c of l.chosen.slice()) { let t = l.town(c.t); const a = l.year - c.born; if (!t || !crowned(t.cul)) { const o = place(l); if (!o) { gone(c, `${c.name}, chosen of ${elementOf(c)}, is never seen again.`); continue; } c.t = o.id; t = o; l.tell('ruler', `${c.name}, chosen of ${elementOf(c)}, comes to ${o.name} and stays.`, o.x, o.z); } if (!played(l, c) && l.rng.next() < mortalAt(humanAge(a, t.cul) / 1.12) / slowness(t.cul)) gone(c, `${c.name}, chosen of ${elementOf(c)}, dies at ${whole(a)}. For years nobody will carry that horn.`); }
  const F = free(l), n = l.towns.reduce((s, t) => s + (crowned(t.cul) ? t.pop : 0), 0); if (F.length && l.rng.next() < n * BIRTHS * 3) { const t = place(l), el = draw(l, F), c = bear(l, t, el, 0); l.tell('ruler', `In ${t.name} a child is born with a single horn: ${c.name}, chosen of ${elementOf(c)}.`, t.x, t.z, true); }
}
// Somebody the player met, was or killed: the place is free again.
export function lostChosen(l, el) { const c = (l.chosen || []).find((q) => q.el === el); if (!c) return null; l.chosen.splice(l.chosen.indexOf(c), 1); (l.empty = l.empty || {})[el] = l.year; return c; }
// Somebody from the court or one of the chosen was killed in front of the player.
export function slain(l, w, t, end = 'is killed') {
  const k = l.realm(t.k), C = k && k.court; if (w.seat === 'chosen') { const c = lostChosen(l, w.el); if (c) l.tell('ruler', `${c.name}, chosen of ${elementOf(c)}, is dead. For years nobody will carry that horn.`, t.x, t.z, true); return; } if (!C || k.capital !== t.id) return; if (w.seat === 'ruler' && k.rule.name === w.name) passes(l, k, t, `${k.rule.name} ${TRAITS[k.rule.trait].name} ${end} in ${t.name}.`); else if (w.seat === 'regent' && k.rule.name === w.name) regency(l, k, t, `${k.rule.name} ${end} in ${t.name}.`); else if (w.seat === 'heir') { C.kids = C.kids.filter((c) => c.name !== w.name); if (C.heir && C.heir.name === w.name) C.heir = null; } else if (w.seat === 'house') for (const h of C.houses) if (h.head.name === w.name) h.head = somebody(l, k.cul, 8 + l.rng.int(3), l.rng.range(18, 34), l.rng);
}
// How much more than numbers a realm is worth in war.
export function might(l, k) { const m = raceOf(k.cul).army || 1; return m === 1 ? 1 : m * (1 + 0.35 * chosenOf(l, k).filter((c) => adult(l, c)).length); }
export const courtOf = (l, k) => ({ ruler: k.rule, kids: k.court ? k.court.kids : [], houses: k.court ? k.court.houses : [], heir: k.court ? k.court.heir || null : null, chosen: chosenOf(l, k) });
// Who of the court lives behind which door of a town: number of the door -> [person, what they are, house]. The first door
// is the ruler's. Everybody keeps their door for life, so that whoever knows somebody finds them again.
export function seated(l, t) { const k = l.realm(t.k), o = new Map(); if (k && k.capital === t.id && k.court) { if (!k.led && k.rule.b) o.set(0, [k.rule, k.rule.regent ? 'regent' : 'ruler']); k.court.houses.slice(0, 3).forEach((h, i) => o.set(1 + i, [h.head, 'house', h.name])); if (k.court.heir) o.set(4, [k.court.heir, 'heir']); for (const c of k.court.kids) { if (!(c.i >= 5 && c.i <= 9)) c.i = free5(k); if (c.i) o.set(c.i, [c, 'heir']); } } for (const c of chosenAt(l, t)) o.set(10 + ELS.indexOf(c.el), [c, 'chosen']); return o; }
const free5 = (k) => { for (let i = 5; i < 10; i++) if (!k.court.kids.some((c) => c.i === i)) return i; return 0; };
// Is the player living this person's life just now? Then years do not take it.
const played = (l, p) => l.soul !== undefined && !!p && p.roll === l.soul;
// The life the player led is over: a throne, a house or the horn of an element is without its bearer.
export function bereft(l, roll, end, blood) { if (blood && blood.horns === 1 && !(l.chosen || []).some((q) => q.roll === roll)) { (l.empty = l.empty || {})[blood.els[0]] = l.year; return false; } const c = (l.chosen || []).find((q) => q.roll === roll); if (c) { slain(l, { seat: 'chosen', el: c.el }, l.town(c.t) || { x: 0, z: 0, k: 0 }, end); return true; } for (const k of l.realms) { const t = k.court && l.town(k.capital); if (!t) continue; for (const [, [p, seat, house]] of seated(l, t)) if (p.roll === roll) { slain(l, { seat, name: p.name, house }, t, end); return true; } } return false; }
// ---- saves
const person = (p) => { const b = p && cleanBlood(p.b); return b && typeof p.name === 'string' && Number.isFinite(p.born) && Number.isFinite(p.roll) ? { ...p, sex: p.sex ? 1 : 0, b } : null; };
export function mendCourt(l) {
  if (l.chosen !== undefined) { const seen = new Set(); l.chosen = (Array.isArray(l.chosen) ? l.chosen : []).map((c) => { const p = person(c); return p && AFFINITY[p.el] && p.b.horns === 1 && !seen.has(p.el) && seen.add(p.el) ? p : null; }).filter(Boolean); } if (l.empty && typeof l.empty !== 'object') l.empty = undefined;
  for (const k of l.realms) { if (!crowned(k.cul)) continue; const b = cleanBlood(k.rule.b), C = k.court, fine = C && typeof C === 'object' && Array.isArray(C.kids) && Array.isArray(C.houses), r = new Rng(hashInt(l.w.m.seed, k.id, 77)); if (b) k.rule.b = b; else { k.rule.b = bloodWith(11, r); k.rule.regent = undefined; } if (!Number.isFinite(k.rule.roll)) k.rule.roll = r.next(); k.court = { kids: fine ? C.kids.map(person).filter(Boolean) : [], houses: (fine ? C.houses : []).map((h) => { const p = h && person(h.head); return p && typeof h.name === 'string' ? { name: h.name, head: p } : null; }).filter(Boolean), ...(fine && C.heir !== undefined ? { heir: person(C.heir) } : {}) }; while (k.court.houses.length < 2) k.court.houses.push(house(l, k.cul, r)); }
}
