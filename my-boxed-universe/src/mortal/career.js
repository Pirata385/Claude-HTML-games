// A life under arms. Humans and Azhurans have an army with four ranks: one reports, gets an order, carries it out and is paid
// by the day. The Archaen have a legion with seven, and nothing about it is easy: a roll call every morning, the
// uniform, orders that end at an hour, and a rank less for whoever fails. Rules and words only; what happens out there is
// followed by service.js, what one reads is in ui/service.js.
//   m.career: { a: 'army' | 'legion', k: realm, t: town one serves in, r: rank, pts, y: since, day: last day that was paid,
//     owed, strikes, done, call: when the last roll call was, order, whip: a punishment that is still to come, kit: what was handed out }
import { SPECIES } from '../creatures/species.js';
import { HOURS_PER_YEAR } from '../life/eras.js';
import { raceOf, social } from '../life/races.js';
import { guardOf, heldBy } from '../life/conquest.js';
import { wayTo } from './talk.js';
import { ITEMS } from './items.js';
import { clamp } from '../core/noise.js';
import { DAYS, HOUR } from '../life/calendar.js';
// at: points it takes, pay: coins a day, men: how many walk with one on an order, t: what it means
export const ARMIES = {
  army: { n: 'The army', ranks: [
    { n: 'Recruit', at: 0, pay: 14, men: 0, t: 'Walks the rounds and stands at the gate.' }, { n: 'Soldier', at: 36, pay: 24, men: 0, t: 'Is sent against bandits, and marches when there is war.' },
    { n: 'Sergeant', at: 110, pay: 40, men: 2, t: 'Two soldiers walk behind you, and the worst holes in the ground are yours.' }, { n: 'Captain', at: 240, pay: 70, men: 4, t: 'Four soldiers, and a chair at the table where wars are talked about.' }] },
  legion: { n: 'The legion', ranks: [
    { n: 'Fledgling', at: 0, pay: 16, men: 0, t: 'May fly behind the others and be silent.' }, { n: 'Warden', at: 30, pay: 24, men: 0, t: 'Watches over what already belongs to the legion.' }, { n: 'Enforcer', at: 80, pay: 36, men: 0, t: 'Collects what is owed, and goes where somebody forgot to be afraid.' },
    { n: 'Subduer', at: 150, pay: 52, men: 1, t: 'Is sent alone to a town, and comes back with a town. Roll call every other morning.' }, { n: 'Tribune', at: 240, pay: 74, men: 2, t: 'Two wardens fly with you.' }, { n: 'Legate', at: 350, pay: 100, men: 3, t: 'Leads others down out of the sky. Three wardens fly with you.' }, { n: 'Conqueror', at: 480, pay: 140, men: 4, t: 'Answers to nobody but the eldest. Names the town that the legion takes next.' }] },
};
export const UNIFORM = 'uniform_legion', CALLED = [0.5, 1.5]; // days until somebody is called again
// What is handed out on the first day: [thing, how many, does it go back]
export const kitOf = (a, era) => (a === 'legion' ? [[UNIFORM, 1, true]] : era > 4 ? [[era > 5 ? 'pistol' : 'revolver', 1, true], ['bullet', 24]] : [[['spear_stone', 'spear_bronze', 'spear_iron', 'spear_iron', 'spear_steel'][era] || 'spear_iron', 1, true], ['shield_wood', 1, true]]);
const r3 = (v) => Math.round(v * 1000) / 1000, fin = Number.isFinite, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const ranksOf = (c) => ARMIES[c.a].ranks, rankOf = (c) => ranksOf(c)[c.r], topOf = (c) => c.r >= ranksOf(c).length - 1, nextOf = (c) => ranksOf(c)[c.r + 1] || null;
export const dayOf = (year) => Math.floor(year * DAYS + 1e-9), hourOf = (year) => ((year * HOURS_PER_YEAR) % 24 + 24) % 24;
export const payOf = (c, era) => Math.round(rankOf(c).pay * (1 + era * 0.22));
// ---- to join and to leave. Returns '' or why not: 'young', 'horns', 'race', 'wanted', 'out'
export function mayServe(m, l, t) { const k = l.realm(t.k), R = raceOf(t.cul); if (!k) return 'none'; if (m.age < 16 && !m.divine) return 'young'; if (R.apart && raceOf(m.cul) !== R) return 'race'; if (raceOf(m.cul).id === 'azhuran' && m.blood && m.blood.horns !== 1 && m.blood.horns < 5) return 'horns'; if ((m.law[k.id] || 0) >= 25) return 'wanted'; if (((m.out || {})[k.id] || -99) > l.year - 3) return 'out'; return ''; }
export function enlist(m, l, t) { const a = raceOf(t.cul).apart ? 'legion' : 'army'; m.career = { a, k: t.k, t: t.id, r: 0, pts: 0, y: r3(l.year), day: dayOf(l.year), owed: 0, strikes: 0, done: 0, call: r3(l.year), kit: [], order: null }; return m.career; }
// ---- orders. ctx: { camps, deep, ring(town): how far out one walks around it, dry(x, z) }
const near = (l, t, L, far) => L.filter((q) => dist(q, t) < far).sort((a, b) => dist(a, t) - dist(b, t));
export function orderFor(l, c, ctx, R = Math.random) {
  const t = l.town(c.t), k = l.realm(c.k); if (!t || !k) return null; const L = [], y = l.year, legion = c.a === 'legion', far = Math.max(legion ? 1600 : 900, l.minDist * (legion ? 5 : 2.6)), id = `s${Math.floor(y * 1000)}-${Math.floor(R() * 1e6)}`, put = (w, o) => L.push([w, o]), num = (a, b) => a + Math.floor(R() * (b - a + 1));
  // Somebody stands at the gates, or marches: nothing else counts.
  if (!legion) { const s = l.units.find((u) => (u.kind === 'army' || u.kind === 'legion') && u.state !== 'home' && u.to && (l.town(u.to) || {}).k === c.k && u.k !== c.k), g = s && l.town(s.to); if (g) put(60, { k: 'defend', to: g.id, foe: s.k, n: s.kind === 'legion' ? 1 : num(2, 3) + Math.min(2, c.r), h: 14, pts: 26, title: `Defend ${g.name}`, text: s.kind === 'legion' ? `They come out of the sky. Get to ${g.name}, ${wayTo(t, g)}, and bring down even one of them. Nobody has to know how.` : `The ${(l.realm(s.k) || { name: 'enemy' }).name} marches on ${g.name}, ${wayTo(t, g)}. Stand at the gate with the others.` }); const u = l.units.find((q) => q.kind === 'army' && q.k === c.k && q.state !== 'home' && l.town(q.to)), w = u && l.town(u.to); if (w && c.r) put(40, { k: 'march', to: w.id, foe: w.k, n: num(2, 4), h: 30, pts: 26, title: `March on ${w.name}`, text: `The army of ${u.name} is on its way to ${w.name}, ${wayTo(t, w)}. Be there when it arrives, and do your part.` }); }
  const ring = ctx.ring(t), pts = []; for (let i = 0, a = R() * 6.283; i < 4; i++, a += 1.571) for (let d = ring + 16; d > ring - 24; d -= 8) { const p = { x: Math.round(t.x + Math.cos(a) * d) + 0, z: Math.round(t.z + Math.sin(a) * d) + 0 }; if (ctx.dry(p.x, p.z)) { pts.push([p.x, p.z]); break; } }
  if (!legion && pts.length > 2) put(c.r > 1 ? 2 : 6, { k: 'patrol', at: pts, n: pts.length, h: 6, pts: 9, title: `The rounds of ${t.name}`, text: `Once around the town, past every one of the ${pts.length} posts. Look behind the bushes. People lose the strangest things there.` }); if (!legion && pts.length) put(c.r > 1 ? 1 : 4, { k: 'watch', at: [pts[Math.floor(R() * pts.length)]], n: 60, h: 8, pts: 8, title: `Watch before ${t.name}`, text: 'Stand at the post for as long as a candle burns down a finger’s breadth. Do not sit. We can see it from the wall.' });
  // The legion measures wings first: a height, far off, and little time.
  if (legion && c.r < 3) { const o = near(l, t, l.towns.filter((q) => q !== t), far * 1.4), q = o[Math.floor(R() * Math.min(4, o.length))]; if (q) put(4, { k: 'swift', to: q.id, n: 1, h: Math.max(0.5, Math.round((dist(q, t) / 1100 + 0.35) * 10) / 10), pts: 9, title: `Over the roofs of ${q.name}`, text: `Be above ${q.name}, ${wayTo(t, q)}, before we have finished talking about you. A legionary who is late is a parcel.` }); }
  const herds = l.herds.map((h) => [h, SPECIES[h.s]]).filter(([h, s]) => s && s.realm === 'land' && !s.tame && !s.dragon && h.n >= 1 && s.fang >= (legion ? 3 : 2) && s.diet !== 'plant' && dist(h, t) < far).sort((a, b) => dist(a[0], t) - dist(b[0], t)); if (herds.length) { const [h, s] = herds[Math.floor(R() * Math.min(3, herds.length))], n = clamp(Math.round(Math.min(h.n, 5) * (0.4 + R() * 0.5)), 1, legion ? 5 : 3); put(4, { k: 'hunt', s: h.s, hid: h.id, x: h.x, z: h.z, n, h: legion ? 6 : 18, pts: 11 + Math.min(6, s.fang), title: `${s.plural} near ${t.name}`, text: legion ? `${s.plural} den ${wayTo(t, h)}. They have not been told whose hill this is. Tell ${n > 1 ? `${n} of them` : 'one of them'}.` : `${s.plural} have been at the sheep. They den ${wayTo(t, h)}. Bring down ${n > 1 ? n : 'one'}.` }); }
  if (c.r) { const C = near(l, t, ctx.camps, far)[0]; if (C) put(legion ? 5 : 7, { k: 'camp', camp: C.id, x: C.x, z: C.z, n: 1, h: legion ? 7 : 24, pts: 18, title: C.name, text: legion ? `Bandits sit ${wayTo(t, C)} and take what is ours to take. Their captain first. The others will understand.` : `Bandits sit by the road ${wayTo(t, C)}. Their captain first, then the rest think twice.` }); }
  if (c.r > 1) { const D = near(l, t, ctx.deep.filter((d) => !d.empty && d.k !== 'city' && d.k !== 'grotto'), far * 1.2), d = D[Math.floor(R() * Math.min(3, D.length))]; if (d) put(4, { k: 'lair', deep: d.seed, x: d.x, z: d.z, n: 1, h: legion ? 14 : 40, pts: 24, title: `What lives in ${d.name}`, text: `${legion ? 'The rock belongs to us as well.' : 'It has taken four of ours.'} Go down into ${d.name}, ${wayTo(t, d)}, and end whatever rules there.` }); }
  if (legion && c.r) { const H = heldBy(l, t), q = H[Math.floor(R() * H.length)]; if (q) put(7, { k: 'tribute', to: q.id, n: 1, h: 8, pts: 14, gold: Math.round(20 + q.pop * 0.35), title: `What ${q.name} owes`, text: `${q.name}, ${wayTo(t, q)}, has been slow this season. Find whoever speaks for them, and do not leave with empty hands.` }); }
  if (legion && c.r > 2) { const q = l.towns.filter((o) => social(o.cul) && !o.under && o.pop >= 10 && dist(o, t) < far * 1.5).map((o) => [guardOf(l, o), o]).sort((a, b) => a[0] - b[0]).slice(0, 3)[Math.floor(R() * 3)]; if (q) put(6, { ...subdual(l, t, q[1]) }); }
  if (!L.length) return null; let s = 0; for (const [w] of L) s += w; let q = R() * s, o = L[0][1]; for (const [w, e] of L) { q -= w; if (q <= 0) { o = e; break; } } return give(l, c, o, id);
}
export const subdual = (l, t, q) => ({ k: 'subdue', to: q.id, n: clamp(Math.round(3 + guardOf(l, q) / 45), 3, 9), h: 12, pts: 38, title: `Subdue ${q.name}`, text: `${q.name}, ${wayTo(t, q)}, still believes that it belongs to itself. Strike down whoever lifts a weapon until nobody does, and then tell their ruler to surrender.` });
export function give(l, c, o, id) { const { h, ...q } = o; c.order = { ...q, id: id || `s${Math.floor(l.year * 1000)}`, got: 0, done: 0, due: r3(l.year + h * HOUR), y: r3(l.year) }; return c.order; }
// Something happened. e: { k: 'kill' (s) | 'slay' (realm, town, armed) | 'camp' (id) | 'chief' (deep) | 'post' (i) | 'stand' (s) | 'over' (town) | 'bow' (town) }. Returns true when the order moved.
export function report(o, e) {
  if (!o || o.done) return false; const one = (n = 1) => { o.got = Math.min(o.n, o.got + n); if (o.got >= o.n && o.k !== 'subdue') o.done = 1; return true; }; switch (o.k) {
    case 'hunt': return e.k === 'kill' && e.s === o.s && one(); case 'camp': return e.k === 'camp' && e.id === o.camp && one(); case 'lair': return e.k === 'chief' && e.deep === o.deep && one(); case 'defend': case 'march': return e.k === 'slay' && e.realm === o.foe && one(); case 'swift': return e.k === 'over' && e.town === o.to && one();
    case 'subdue': if (e.k === 'slay' && e.town === o.to && e.armed) return one(); if (e.k === 'bow' && e.town === o.to && o.got >= o.n) { o.done = 1; return true; } return false; case 'tribute': return e.k === 'bow' && e.town === o.to && one(); case 'patrol': if (e.k !== 'post' || e.i !== o.got) return false; return one(); case 'watch': return e.k === 'stand' && one(e.s); default: return false; }
}
export const late = (o, year) => !!o && !o.done && year > o.due;
// Where to go: { x, z, name }
export function goalOf(o, l, c) {
  const t = (id) => { const q = l.town(id); return q ? { x: q.x, z: q.z, name: q.name } : null; }; if (!o) return null; if (o.done) return t(c.t); if (o.k === 'patrol') return { x: o.at[o.got][0], z: o.at[o.got][1], name: `Post ${o.got + 1} of ${o.n}` }; if (o.k === 'watch') return { x: o.at[0][0], z: o.at[0][1], name: 'Your post' }; if (o.to !== undefined) return t(o.to); if (o.k === 'hunt') { const h = l.herds.find((q) => q.id === o.hid && q.s === o.s) || l.herds.filter((q) => q.s === o.s).sort((a, b) => dist(a, o) - dist(b, o))[0]; return h ? { x: h.x, z: h.z, name: SPECIES[o.s] ? SPECIES[o.s].plural : 'Beasts' } : { x: o.x, z: o.z, name: 'Beasts' }; } return { x: o.x, z: o.z, name: o.title };
}
export function wordsOf(o, l, c) {
  const t = (l.town(c.t) || { name: 'nowhere' }).name; if (o.done) return `Done. Report in ${t}.`; switch (o.k) { case 'patrol': return `${o.got} of ${o.n} posts.`; case 'watch': return `${Math.floor(o.got)} of ${o.n} seconds.`; case 'hunt': return `${o.got} of ${o.n} brought down.`; case 'defend': case 'march': return `${o.got} of ${o.n} struck down.`; case 'subdue': return o.got < o.n ? `${o.got} of ${o.n} defeated, ${o.n - o.got} left. Then make them surrender.` : 'Nobody lifts a weapon any more. Speak to their ruler, or to whoever is left to speak for them, and make them surrender.'; case 'tribute': return 'Speak to their ruler, or to an elder.'; case 'swift': return 'Fly over the middle of the town.'; case 'camp': return 'Their captain first.'; default: return 'End whatever rules there.'; }
}
// ---- what follows
const rise = (c) => { const n = nextOf(c); if (!n || c.pts < n.at) return false; c.r++; c.strikes = 0; return true; };
// Back with an order that is done. Returns { pts, coins, up }
export function finish(c, era) { const o = c.order; c.order = null; if (!o || !o.done) return null; c.done++; c.pts += o.pts; const coins = Math.round((o.pts * 1.6 + 6) * (1 + era * 0.15)); return { pts: o.pts, coins, up: rise(c), o }; }
// Too late, or given back. Returns { down, out }: a rank less, or the end of it
export function fail(c, year) {
  const legion = c.a === 'legion'; c.order = null; if (legion) { c.whip = 1; if (c.r > 0) { c.r--; c.pts = rankOf(c).at; c.strikes = 0; return { down: true, out: false }; } c.strikes++; return { down: false, out: c.strikes > 2 }; } void year; c.pts = Math.max(0, c.pts - 10); c.strikes++; if (c.strikes > 2) { if (c.r > 0) { c.r--; c.pts = Math.min(c.pts, nextOf(c).at - 12); c.strikes = 0; return { down: true, out: false }; } return { down: false, out: true }; } return { down: false, out: false };
}
// ---- the roll call: from seven to nine at the ring of stones, in the uniform. The higher ranks are asked less often.
export const CALL = [7, 9];
// c.call: when the last one was, answered or not. Half a day later the next morning counts, or the one after it.
export const calledOn = (c, year) => c.a === 'legion' && c.r < 6 && year - c.call > CALLED[c.r < 3 ? 0 : 1] / DAYS;
export function answer(c, year) { if (!calledOn(c, year)) return false; c.call = r3(year); c.pts += 2; return true; }
// Nobody was there. Returns { down } when that was once too often
export function missed(c, year) { if (!calledOn(c, year)) return null; c.call = r3(year); c.strikes++; if (c.strikes < 3) return { down: false }; c.strikes = 0; c.whip = 1; if (c.r > 0) { c.r--; c.pts = rankOf(c).at; } return { down: true }; }
// Pay for the days that have gone by; not for more than four at once, one has to show up for it.
export function wages(c, year, era) { const d = dayOf(year), n = clamp(d - c.day, 0, 4); c.day = d; c.owed += n * payOf(c, era); return n; }
export function cleanCareer(c) {
  if (!c || typeof c !== 'object' || !ARMIES[c.a] || !fin(c.k) || !fin(c.t)) return null; const n = (v, a, b, d = 0) => (fin(v) ? clamp(v, a, b) : d), o = c.order, KINDS = ['patrol', 'watch', 'swift', 'hunt', 'camp', 'lair', 'defend', 'march', 'tribute', 'subdue'], ok = o && typeof o === 'object' && KINDS.includes(o.k) && fin(o.due) && fin(o.n) && fin(o.pts) && typeof o.title === 'string' && typeof o.text === 'string' && ['x', 'z', 'to', 'foe', 'hid', 'deep', 'gold'].every((q) => o[q] === undefined || fin(o[q])) && (!['patrol', 'watch'].includes(o.k) || (Array.isArray(o.at) && o.at.length && o.at.every((p) => Array.isArray(p) && p.every(fin)))) && (o.k !== 'hunt' || typeof o.s === 'string');
  return { a: c.a, k: c.k, t: c.t, r: Math.floor(n(c.r, 0, ARMIES[c.a].ranks.length - 1)), pts: n(c.pts, 0, 1e5), y: n(c.y, -1e9, 1e9), day: n(c.day, -1e9, 1e9), owed: Math.round(n(c.owed, 0, 1e5)), strikes: Math.floor(n(c.strikes, 0, 3)), done: Math.floor(n(c.done, 0, 1e6)), call: n(c.call, -1e9, 1e9), ...(c.whip ? { whip: 1 } : {}), kit: (Array.isArray(c.kit) ? c.kit : []).filter((id) => ITEMS[id]).slice(0, 4), ...(fin(c.sent) ? { sent: c.sent } : {}), order: ok ? { ...o, title: o.title.slice(0, 80), text: o.text.slice(0, 400), got: n(o.got, 0, 999), done: o.done ? 1 : 0, id: String(o.id || 's').slice(0, 40), ...(o.k === 'patrol' ? { got: Math.min(Math.floor(n(o.got, 0, 9)), o.at.length - (o.done ? 0 : 1)) } : {}) } : null };
}
