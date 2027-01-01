// The Archaen hold that whatever they can reach is theirs. A village that is strong enough sends a legion through the
// air against the nearest town it can beat. A town that falls is not burnt: it is subjugated. It keeps its realm, its ruler
// and its houses, pays every year, and some of them stay there and watch. It may rise, the realms around may drive them
// out together, and whoever strikes the wardens down sets it free.
//   t.under: { by: the village (a town), since: year, n: wardens, dead: [which of them have fallen], paid: coins so far }
//   v.rest: no legion leaves that village before this year
// Everything is decided by dice of its own, so that a world without them goes the way it always went.
import { ERAS } from './eras.js';
import { raceOf, social } from './races.js';
import { personName } from './names.js';
import { Rng, hash2, hashInt } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const WORTH = 9, HOLDS = 3, SHARE = 0.4; // what one of them counts for among human soldiers of the bronze age; towns that one village can hold, and the part of all towns that they ever hold together
const fin = Number.isFinite, num = (n) => (n === 1 ? 'one' : String(Math.round(n)));
const dice = (l, a, b, c = 0) => hash2(hashInt(l.w.m.seed, 40961, a), b, c + Math.floor(l.year) * 13);
// In older boxes every village was a realm of its own. Now they are one, under the eldest of the largest; only a village the
// player leads stays what it is. Returns which realm became which, for all who remember one (citizen.js).
export function unite(l) {
  const K = l.realms.filter((k) => raceOf(k.cul).apart && !k.led && !k.extra).map((k) => [l.peopleOf(k.id), k]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).map((q) => q[1]), one = K[0], to = {}; if (K.length < 2) return to;
  for (const k of K.slice(1)) to[k.id] = one.id; for (const o of [...l.towns, ...l.units]) if (to[o.k]) o.k = to[o.k]; for (const q of Object.keys(l.rel)) if (q.split('|').some((id) => to[id])) delete l.rel[q]; l.realms = l.realms.filter((k) => !to[k.id]); l.mapStale = true; return to;
}
// The same later on, when a village has nobody of its own to lead it any more.
export function reunite(l, t) { if (!raceOf(t.cul).apart) return false; const to = unite(l); if (!Object.keys(to).length) return false; for (const k in l.moved) if (to[l.moved[k]]) l.moved[k] = to[l.moved[k]]; Object.assign(l.moved, to); l.tell('realm', `The villages of the Archaen are one realm again: the ${(l.realm(t.k) || { name: 'realm' }).name}.`, t.x, t.z); return true; }
export const heldBy = (l, v) => l.towns.filter((t) => t.under && t.under.by === v.id);
export const masterOf = (l, t) => (t && t.under ? l.town(t.under.by) : null);
// Soldiers that a town can put on its walls, counted like those of an army.
export function guardOf(l, t) { const k = l.realm(t.k), e = ERAS[k ? k.era : 0]; return (t.pop * 0.24 + 4) * e.army * (raceOf(t.cul).army || 1) * (1 + (t.wall ? t.wall[1] * 0.35 : 0)) * (0.75 + 0.25 * clamp(t.loyal, 0, 1)) * (t.sick ? 0.6 : 1); }
// They come from a people that never stops growing stronger, but not as fast as cannon and engines do.
export const legionOf = (n, year) => n * WORTH * (1 + Math.min(2.4, Math.max(0, year) / 260));
const crew = (v) => Math.min(18, Math.floor(v.pop * 0.55)), wardensFor = (t) => clamp(2 + Math.round(t.pop / 110), 2, 5);
// The next town a village would take: near, free, and weaker than what it can send.
export function targets(l, v, n = crew(v)) { const A = legionOf(n, l.year); return l.towns.filter((t) => t !== v && social(t.cul) && !t.under && t.pop >= 12 && !(l.realm(t.k) || {}).led).map((t) => ({ t, d: Math.hypot(t.x - v.x, t.z - v.z), odds: A / guardOf(l, t) })).filter((q) => q.d < l.minDist * 6).sort((a, b) => a.d - b.d); }
export const marching = (l, v) => l.units.find((u) => u.kind === 'legion' && u.from === v.id && u.state !== 'home') || null;
// They set out. Returns the unit, or null when there are too few of them.
export function send(l, v, t, n = crew(v)) {
  if (!v || !t || n < 4 || marching(l, v)) return null; v.pop -= n; const id = l.id(), r = new Rng(hashInt(l.w.m.seed, id, 77)), u = { id, kind: 'legion', k: v.k, cul: v.cul, n, from: v.id, to: t.id, goal: null, x: v.x, z: v.z, path: [v.x, v.z, t.x, t.z], leg: 0, d: 0, state: 'march', t: 0, rt: 0, luck: r.range(0.8, 1.25), era: 2, name: personName(v.cul, r) }; l.units.push(u); l.tell('war', `${u.name} leads ${num(n)} Archaen from ${v.name} into the air. They fly towards ${t.name}.`, v.x, v.z, true); return u;
}
const homeward = (l, u) => { if (u.n < 1) { l._drop(u); return; } l._home(u); };
// At the gates, or rather over them. help: enemies that the player has struck down there for them
export function storm(l, u) {
  const t = l.town(u.to), v = l.town(u.from); if (!t || !v || t.under || !social(t.cul)) { homeward(l, u); return; } const A = legionOf(u.n, l.year) * (u.luck || 1) + (u.help || 0) * 12, D = guardOf(l, t); if (A <= D) { const lost = Math.min(u.n - 1, Math.max(1, Math.round(u.n * clamp(0.3 * D / A, 0.2, 0.6)))); u.n -= lost; t.pop *= 0.95; l.toll(t, 0.05, `the legion of ${u.name}`, true); t.fear = Math.min(1, t.fear + 0.2); v.rest = l.year + 4; l.tell('war', `${t.name} holds. ${num(lost).replace(/^./, (c) => c.toUpperCase())} of the Archaen of ${v.name} ${lost === 1 ? 'does' : 'do'} not fly home, and nobody there had thought that possible.`, t.x, t.z, true); homeward(l, u); return; }
  const gone = clamp(0.09 * D / A, 0.02, 0.09); t.pop *= 1 - gone; l.toll(t, gone, `the legion of ${u.name}`, true); if (t.b) for (const b of t.b) if (b.t !== 'fire' && !b.own && !b.site && b.p >= 1 && dice(l, t.id, Math.round(b.x * 3 + b.z), 5) < 0.07) l._break(t, b); const n = Math.min(Math.max(1, u.n - 2), wardensFor(t)); subdue(l, v, t, n, u.name); u.n -= n; homeward(l, u);
}
// The town bows. name: who made it
export function subdue(l, v, t, n = wardensFor(t), name = '') {
  const k = l.realm(t.k); t.under = { by: v.id, since: Math.round(l.year * 100) / 100, n, dead: [], paid: 0 }; t.fear = Math.min(1, t.fear + 0.35); t.loyal *= 0.8; t.v++; l.mapStale = true; for (const u of l.units.slice()) if (u.kind === 'army' && u.from === t.id && u.state !== 'home') l._home(u); l.tell('war', `${name || `The legion of ${v.name}`} takes ${t.name}${k ? ` of the ${k.name}` : ''}. Nothing burns. The people stand in the square and are told what they owe from now on.`, t.x, t.z, true); return t.under;
}
// Rid of them. how: a sentence for the chronicle
export function free(l, t, how) { const v = masterOf(l, t); if (!t.under) return; delete t.under; t.fear *= 0.5; t.loyal = Math.min(1, t.loyal + 0.2); t.v++; t.proud = Math.round(l.year + 6); l.mapStale = true; if (v) v.rest = Math.max(v.rest || 0, l.year + 6); l.tell('war', how || `${t.name} is free again.`, t.x, t.z, true); }
// One of the wardens is gone. i: which. by: a name, when it was somebody the people know
export function fallen(l, t, i, by = '') { const q = t.under; if (!q) return false; if (!q.dead.includes(i)) q.dead.push(i); if (q.dead.length < q.n) return false; free(l, t, by ? `${by} strikes down the last of the wardens. ${t.name} is free, and nobody goes to bed that night.` : `The last of the wardens falls. ${t.name} is free.`); return true; }
// Once a year, for every village and for every town under one.
export function conquest(l) {
  for (const t of l.towns.slice()) {
    const q = t.under; if (!q) continue; const v = l.town(q.by); if (!v) { free(l, t, `Nobody comes to ${t.name} to collect any more. After some weeks the people understand that they are free.`); continue; } const due = Math.min(Math.max(0, t.wealth) * 0.3, t.pop * 0.06); t.wealth -= due; v.wealth += due; q.paid = Math.round((q.paid || 0) + due * 4); t.pop *= 0.994; t.loyal = Math.max(0.2, t.loyal - 0.015); t.fear = Math.max(t.fear, 0.25);
    // Every year there are those who have had enough, and more of them the longer it lasts.
    const age = l.year - q.since, here = q.n - q.dead.length; if (age > 1.5 && dice(l, t.id, 21) < 0.08 + Math.min(0.2, age * 0.014) + (here < 2 ? 0.12 : 0)) { if (guardOf(l, t) * (0.6 + dice(l, t.id, 22)) > legionOf(here, l.year) * 1.1) free(l, t, `${t.name} rises in the night. By morning the wardens are gone, and their flag hangs from the well.`); else { t.pop *= 0.93; l.toll(t, 0.07, 'the wardens', true); t.fear = Math.min(1, t.fear + 0.25); l.tell('war', `${t.name} rises against ${v.name}, and by noon it is over. The dead are counted where everybody can see it.`, t.x, t.z); } }
    else if (q.dead.length && dice(l, t.id, 23) < 0.5 && v.pop > 9) { q.dead = []; v.pop -= 1; } /* others come in their place */
  }
  for (const v of l.kin()) {
    const held = heldBy(l, v), y = l.year; if (held.length > 1 && dice(l, v.id, 31) < 0.05 + 0.05 * held.length) { league(l, v, held); continue; } if ((v.rest || 0) > y || v.pop < 13 || held.length >= HOLDS || marching(l, v) || (l.realm(v.k) || {}).led) continue; if (dice(l, v.id, 33) > 0.06 / (1 + held.length * 1.6)) continue; /* a world that belongs to them alone would have nobody left to pay */ if (l.towns.filter((t) => t.under).length >= Math.max(1, l.towns.filter((t) => social(t.cul)).length * SHARE)) continue; const q = targets(l, v).find((e) => e.odds > 0.85 && !(e.t.proud > y)); if (q) send(l, v, q.t);
  }
}
// The realms whose towns pay, and their neighbours, forget what they had against one another.
export function league(l, v, held = heldBy(l, v)) {
  const K = [...new Set([...held.map((t) => t.k), ...l.realms.filter((k) => social(k.cul) && l.townsOf(k.id).some((t) => Math.hypot(t.x - v.x, t.z - v.z) < l.minDist * 4)).map((k) => k.id)])].map((id) => l.realm(id)).filter(Boolean); if (!K.length) return false; for (const a of K) for (const b of K) if (a.id < b.id) { const e = l._tie(a.id, b.id); if (e.war) l.peace(a.id, b.id); e.v = clamp(e.v + 22, -100, 100); } const at = held[0], A = K.reduce((s, k) => s + l.strength(k) * 0.24, 0), D = legionOf(v.pop * 0.6, l.year), won = A * (0.7 + dice(l, v.id, 35) * 0.6) > D, names = K.slice(0, 3).map((k) => `the ${k.name}`), who = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  v.rest = l.year + (won ? 14 : 5); if (!won) { for (const t of held) t.fear = Math.min(1, t.fear + 0.2); v.pop *= 0.85; l.tell('war', `${who.replace(/^t/, 'T')} march on ${v.name} together. They come back fewer, and nobody speaks of it.`, at.x, at.z, true); return false; } v.pop = Math.max(6, v.pop * 0.6); l.tell('war', `${who.replace(/^t/, 'T')} march together, which nobody would have believed a year ago, and climb up to ${v.name}. The legion is broken.`, v.x, v.z, true); for (const t of held) free(l, t, `The wardens leave ${t.name} by night. The bells ring until noon.`); return true;
}
// ---- wardens as people of the crowd: units that stay where they are and that nobody saves (compare inside/post.js)
const kept = new WeakMap();
export function watchers(l) {
  let m = kept.get(l); if (!m) kept.set(l, (m = new Map())); const out = []; for (const t of l.towns) { const q = t.under, v = q && l.town(q.by); if (!v) { m.delete(t.id); continue; } const key = `${q.by}|${q.since}`; let u = m.get(t.id); if (!u || u.key !== key) m.set(t.id, (u = { id: 2e7 + t.id, key, post: true, kind: 'wardens', cul: v.cul, from: v.id, to: t.id, path: [t.x, t.z, t.x + 1, t.z], leg: 0, d: 0, state: 'march', era: 2, fallen: new Set() })); Object.assign(u, { x: t.x, z: t.z, n: q.n, k: v.k }); u.fallen = new Set(q.dead); out.push(u); } return out;
}
export const cleanUnder = (q) => (q && typeof q === 'object' && fin(q.by) && fin(q.since) && q.n >= 1 ? { by: q.by, since: q.since, n: clamp(Math.floor(q.n), 1, 8), dead: (Array.isArray(q.dead) ? q.dead : []).filter((i) => Number.isInteger(i) && i >= 0 && i < 8).slice(0, 8), paid: fin(q.paid) ? Math.max(0, q.paid) : 0 } : null);
