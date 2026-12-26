// What a realm remembers of those who led it. Once a year somebody looks who sits on the throne and how the realm does;
// when another sits there, the last reign becomes one short line. What came before the count of years began is made up from
// the seed, always the same for the same realm. It never touches the dice of the world, so no world goes another way for it.
import { Rng, hashInt, hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { TRAITS, CULTURES, personName } from './names.js';
import { raceOf } from './races.js';
export const KEPT = 24; // reigns a realm keeps
// The same face for a lifetime: whoever lives behind door i of a town (crowd.js) is drawn from this.
export const LIFE = 66, faceAt = (t, i, year) => hash2(t.seed, i, Math.floor((year + hash2(t.seed, i, 41) * LIFE) / LIFE) + 50);
const KEYS = Object.keys(TRAITS), fin = Number.isFinite, r2 = (v) => Math.round(v * 100) / 100;
// How much good a way of ruling is remembered for.
const LOVED = { bold: 4, wise: 15, kind: 18, cruel: -30, pious: 8, builder: 16, idle: -14, restless: 0 };
// ---- one reign: { n: name, s: sex, t: trait, b: born, a: from, z: until, p, c, e: people, towns and age at the start and at the
// end, w: years of war, r: how fondly it is remembered, -100..100, g: only kept the throne, me: was the player, bl, o: blood and roll }
export function renown(q) {
  const years = q.z - q.a, [p0, p1] = q.p, grown = Math.log2((p1 + 5) / (p0 + 5)); return Math.round(clamp((LOVED[q.t] || 0) + 24 * grown + 13 * (q.c[1] - q.c[0]) + 24 * (q.e[1] - q.e[0]) + Math.min(24, years * 0.6) - (years < 4 ? 12 : 0) - Math.min(20, q.w * 1.5) - (q.g ? 10 : 0), -100, 100));
}
const shut = (S, until) => { const q = { ...S, z: r2(Math.max(S.a, until)) }; delete q.id; q.r = renown(q); return q; };
const idOf = (R) => `${R.name}|${Math.round(R.since * 50)}`;
// The last few are always remembered; of the older ones those go first of whom there is least to say.
function trim(l) { while (l.length > KEPT) { let at = 0, m = 1e9; for (let i = 0; i < l.length - 8; i++) { const v = Math.abs(l[i].r || 0); if (v < m) { m = v; at = i; } } l.splice(at, 1); } return l; }
export function observe(l, k) {
  const own = l.townsOf(k.id), R = k.rule; if (!own.length || !R) return; let pop = 0; for (const t of own) pop += t.pop; pop = Math.round(pop); if (!Array.isArray(k.past)) k.past = recovered(l, k); const id = idOf(R), S = k.seen;
  if (S && S.id === id) { S.p[1] = pop; S.c[1] = own.length; S.e[1] = k.era; if (l.enemies(k.id).length) S.w++; return; } if (S) trim(k.past).push(shut(S, R.since)); trim(k.past);
  k.seen = { id, n: R.name, s: R.sex ? 1 : 0, t: R.trait, b: r2(R.born), a: r2(R.since), p: [pop, pop], c: [own.length, own.length], e: [k.era, k.era], w: 0, ...(R.regent ? { g: 1 } : {}), ...(k.led ? { me: 1 } : {}), ...(R.b ? { bl: R.b, o: R.roll } : { o: Math.round((R.face === undefined ? faceAt(l.town(k.capital) || own[0], 0, l.year) : R.face) * 1e6) / 1e6 }) };
}
// A realm ends: the three whom people will still speak of.
export function closing(l, k) { const all = [...(Array.isArray(k.past) ? k.past : []), ...(k.seen ? [shut(k.seen, l.year)] : [])]; return all.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 3); }
const line = (q) => q && typeof q.n === 'string' && TRAITS[q.t] && [q.a, q.z, q.b].every(fin) && [q.p, q.c, q.e].every((v) => Array.isArray(v) && v.length === 2 && v.every(fin)) && fin(q.r);
// A damaged line is left out rather than breaking the box.
export function mendPast(k) { if (k.past !== undefined) k.past = (Array.isArray(k.past) ? k.past : []).filter(line).slice(-KEPT); const S = k.seen; if (S && !(typeof S.id === 'string' && line({ ...S, z: S.a, r: 0 }))) delete k.seen; }
// ---- boxes from before anybody kept count: what the chronicle still knows, from the ruler of today backwards
const trait = (name) => KEYS.find((q) => TRAITS[q].name === name);
function said(t) {
  let m = /^(\w+) (the \w+) dies at (\d+)\. (?:(?:His|Her) (?:son|daughter) |A stranger, )(\w+)/.exec(t) || null; if (m) return { from: m[1], t: trait(m[2]), age: +m[3], to: m[4] };
  m = /^(\w+), the eldest of [^,]+, dies at (\d+)\. (\w+) is the eldest now/.exec(t); if (m) return { from: m[1], age: +m[2], to: m[3] };
  m = /^(\w+) (the \w+) dies at (\d+)\..* (\w+) of House \w+ (?:holds|keeps) the throne/.exec(t); if (m) return { from: m[1], t: trait(m[2]), age: +m[3], to: m[4] };
  m = /^(\w+), (?:son|daughter) of the last monarch, .* from (\w+)\.$/.exec(t); if (m) return { from: m[2], age: 48, to: m[1], g: 1 }; m = /^House \w+ brings forward (\w+), who/.exec(t); return m ? { age: 48, to: m[1], g: 1 } : null;
}
export function recovered(l, k) {
  const L = l.log.filter((e) => e.k === 'ruler').map((e) => ({ y: e.y, x: e.x, z: e.z, ...said(e.t) })).filter((e) => e.to), o = []; let who = k.rule.name, until = k.rule.since, i = L.length; while (o.length < KEPT) { let j = i - 1; while (j >= 0 && !(L[j].to === who && Math.abs(L[j].y - until) < 1.2)) j--; if (j < 0) break; const e = L[j], was = L.slice(0, j).reverse().find((q) => (e.from ? q.to === e.from : e.y - q.y < 40 && q.x === e.x && q.z === e.z)), who1 = e.from || (was && was.to); if (!who1) break; const a = was ? was.y : Math.min(e.y, k.born); o.unshift({ n: who1, s: 0, t: e.t || 'wise', b: r2(e.y - e.age), a: r2(a), z: r2(e.y), p: [40, 50], c: [1, 1], e: [0, 0], w: 0, r: 0, ...(e.g ? { g: 1 } : {}) }); who = who1; until = a; i = j; if (!was) break; }
  for (const [j, q] of o.entries()) { q.s = hashInt(l.w.m.seed, k.id, j, 5) & 1; q.r = renown(q); } return o;
}
// ---- before the count of years: made up from the seed
const ENDS = ['age', 'age', 'age', 'battle', 'sea', 'fever', 'hunt', 'fall', 'poison', 'gone', 'gave'];
export function ancestors(l, k) {
  const r = new Rng(hashInt(l.w.m.seed, k.id, 881)), n = 5 + r.int(4), o = []; let z = Math.floor(Math.min(k.born, 0) || k.born) - 1; const slow = raceOf(k.cul).age || 1; for (let i = 0; i < n; i++) { const years = Math.round(r.range(6, 38) * slow), t = r.pick(KEYS), h = r.pick(ENDS), a = z - years; o.unshift({ n: personName(k.cul, r), s: r.int(2), t, b: a - Math.round(r.range(17, 34) * slow), a, z, h, r: Math.round(clamp((LOVED[t] || 0) * 1.5 + r.range(-18, 42), -100, 100)), x: 1 }); z = a; } o[0].r = Math.max(o[0].r, 62); if (o[0].t === 'cruel' || o[0].t === 'idle') o[0].t = 'bold'; return o;
}
// All who ever led it, from the first to the one of today.
export function lineage(l, k) { const S = k.seen && k.seen.id === idOf(k.rule) ? k.seen : { n: k.rule.name, s: k.rule.sex ? 1 : 0, t: k.rule.trait, b: k.rule.born, a: k.rule.since, p: [40, 40], c: [1, 1], e: [k.era, k.era], w: 0 }, now = { ...S, z: l.year, now: 1 }; now.r = renown(now); return [...ancestors(l, k), ...(Array.isArray(k.past) ? k.past : recovered(l, k)), now]; }
export const peopleName = (k) => CULTURES[k.cul].name;
