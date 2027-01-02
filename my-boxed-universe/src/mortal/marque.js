// A letter of marque: one's own ship under the flag of a realm. It makes the enemies of that realm fair game, and the harbour
// offices of the realm have work for whoever carries it: cargo of the crown to bring somewhere, pirates to hunt, ships of an
// enemy to take, a flag to show. Rules and words only; ui/harbour.js asks, mortal/battle.js reports.
//   m.sea.marque: { k: realm, pts, done, y: since, day: last day paid, took: [orders had], order: null or
//     { key, k: 'haul' | 'hunt' | 'raid' | 'show', to, id, n, s, name, foe, got, pay, pts, due } }
import { CARGO, trades } from '../life/cargo.js';
import { port, ports, joined } from '../life/seaways.js';
import { shipsOf } from '../life/fleets.js';
import { SHIPS } from '../life/ships.js';
import { bountyOf, piratesOf, coveOf } from '../life/pirates.js';
import { aboardOf, unload, stow, roomIn, ownShips } from '../life/captain.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { DAY } from '../life/calendar.js';
// at: points it takes, pay: coins a day, off: what the yards of the realm take off their prices
export const RANKS = [
  { n: 'Privateer', at: 0, pay: 0, off: 0, t: 'A paper with a seal. The enemies of the realm are yours to take, and nobody calls it robbery.' },
  { n: 'Captain of the realm', at: 40, pay: 18, off: 0.1, t: 'Pay every day, and the yards of the realm are a tenth cheaper.' },
  { n: 'Commodore', at: 130, pay: 45, off: 0.18, t: 'Harbours fire a salute when you come in. The yards take almost a fifth off.' },
  { n: 'Admiral', at: 300, pay: 90, off: 0.25, t: 'Nobody at sea is paid better. The yards of the realm take a quarter off.' },
];
const fin = Number.isFinite, num = (v, a, b, d) => (fin(v) ? clamp(v, a, b) : d), tens = (v) => Math.round(v / 10) * 10, dayOf = (l) => Math.floor(l.year / DAY + 1e-6);
export const marqueOf = (m) => (m && m.sea && m.sea.marque) || null;
export const rankNo = (q) => RANKS.reduce((a, r, i) => (q.pts >= r.at ? i : a), 0), rankIn = (q) => RANKS[rankNo(q)], nextIn = (q) => RANKS[rankNo(q) + 1] || null;
// What stands between somebody and the letter of the realm of a town: null, or why not.
export function bars(m, l, t, ships) { const k = l.realm(t.k); if (!k || k.era < 4) return 'none'; if (!ships) return 'ship'; if ((m.law[t.k] || 0) >= 25) return 'wanted'; const q = marqueOf(m); if (q && q.k !== t.k) return 'other'; return null; }
export const WHY = { none: 'This realm has no letters to give.', ship: 'Come back when you have a ship of your own.', wanted: 'There is a price on your head here. Settle that first.', other: 'You carry the letter of another realm.' };
export function enter(m, l, t) { m.sea.marque = { k: t.k, pts: 0, done: 0, y: l.year, day: dayOf(l), took: [], order: null }; return m.sea.marque; }
export function leave(m, l) { if (l) drop(l, m); m.sea.marque = null; }
// ---- orders
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// What a harbour office has to give today: up to three orders.
export function offers(l, m, t) {
  const q = marqueOf(m), b = port(l, t); if (!q || !b) return []; const D = dayOf(l), h = (i) => hash2(t.id * 31 + D, i, 71), P = ports(l).filter((o) => o.t !== t && joined(l, b, o.b)), R = rankNo(q), era = (l.realm(t.k) || { era: 4 }).era, more = 1 + R * 0.22 + (era - 4) * 0.2, o = [], add = (e) => { const key = `${D}.${t.id}.${e.k}${e.s || e.to || e.foe || ''}`; if (!(q.took || []).includes(key)) o.push({ got: 0, ...e, key, pay: tens(e.pay * more) }); };
  const foes = P.filter((e) => l.atWar(q.k, e.t.k)).map((e) => e.t.k), safe = P.filter((e) => !l.atWar(q.k, e.t.k) && !((m.law[e.t.k] || 0) >= 25)); if (foes.length) { const k = foes[Math.floor(h(1) * foes.length)], n = 1 + (R > 1 ? 1 : 0); add({ k: 'raid', foe: k, n, pay: 210 * n, pts: 26 * n, due: l.year + 6 * DAY }); }
  const H = piratesOf(l).sort((a, c) => a.id - c.id); if (H.length) { const s = H[Math.floor(h(2) * H.length)]; add({ k: 'hunt', s: s.id, name: s.name, n: 1, pay: 120 + bountyOf(s) * 0.4, pts: 30, due: l.year + 7 * DAY }); }
  if (safe.length) { const e = safe[Math.floor(h(3) * safe.length)], M = trades(l, t).makes, id = M[Math.floor(h(4) * M.length)], n = 4 + Math.floor(h(5) * 4) + R * 4; add({ k: 'haul', to: e.t.id, id, n, pay: n * CARGO[id].v * 0.3 + far(t, e.t) * 0.22 + 20, pts: 10 + Math.round(n / 2), due: l.year + 4 * DAY }); const g = safe[Math.floor(h(6) * safe.length)]; if (o.length < 3) add({ k: 'show', to: g.t.id, n: 1, pay: 40 + far(t, g.t) * 0.16, pts: 7, due: l.year + 4 * DAY }); } return o.slice(0, 3);
}
export const townOf = (l, id) => (l.town(id) || { name: 'nowhere' }).name;
// An order in words: [title, text]
export function wordsOf(l, o) {
  if (o.k === 'raid') { const R = l.realm(o.foe), n = R ? R.name : 'the enemy'; return [o.n > 1 ? `${o.n} ships of the ${n}` : `A ship of the ${n}`, `Sink ${o.n > 1 ? 'them' : 'it'} or make ${o.n > 1 ? 'them' : 'it'} strike the flag. Merchants count as well as the navy.${o.n > 1 && o.got ? ` ${o.got} of ${o.n} done.` : ''}`]; }
  if (o.k === 'hunt') { const s = shipsOf(l).find((e) => e.id === o.s), c = s && coveOf(l, s), t = c && l.near(c.x, c.z, 1e9)[0]; return [`The ${o.name}`, s ? `A pirate, ${SHIPS[s.c].n.toLowerCase()} of ${s.cap}. ${c ? `Its cove is ${Math.round(far(c, t || c) / 10) * 10} metres from ${t ? t.name : 'here'}, ${dirOf(t || c, c)}.` : ''} Sink it, or take it.` : 'A pirate. Somebody else was faster.']; }
  if (o.k === 'haul') return [`${o.n} crates of ${CARGO[o.id].n.toLowerCase()} for ${townOf(l, o.to)}`, `The crates belong to the realm and are loaded here. Moor at ${townOf(l, o.to)} with all of them.`];
  return [`Show the flag at ${townOf(l, o.to)}`, 'Sail there and moor at the pier. Nothing else, and do it well.'];
}
const SAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const dirOf = (a, b) => SAY[((Math.round(Math.atan2(b.x - a.x, -(b.z - a.z)) / (Math.PI / 4)) % 8) + 8) % 8];
// Can a ship take it on?
export const fits = (o, s) => o.k !== 'haul' || (!!s && roomIn(s) >= o.n);
export function accept(l, m, o, s) { const q = marqueOf(m); if (!q || q.order || !fits(o, s)) return false; if (o.k === 'haul') stow(s, o.id, o.n); q.order = { ...o }; q.took = [...(q.took || []), o.key].slice(-9); return true; }
// Crates of the realm that will not arrive are fetched from the holds of one's ships. Those that are not there any more were
// stolen, as far as the realm is concerned. Gives back how many were missing.
function fetch(l, m, q, o) { if (o.k !== 'haul') return 0; let n = o.n; for (const s of ownShips(l)) n -= unload(s, o.id, n); if (n > 0) m.law[q.k] = (m.law[q.k] || 0) + n * CARGO[o.id].v; return n; }
const gone = (n, o) => (n > 0 ? ` ${n} ${n === 1 ? 'crate' : 'crates'} of ${CARGO[o.id].n.toLowerCase()} ${n === 1 ? 'is' : 'are'} missing, and your name is on the paper.` : '');
// Giving an order back. Says what there is to say, or null.
export function drop(l, m) { const q = marqueOf(m), o = q && q.order; if (!o) return null; q.order = null; q.pts = Math.max(0, q.pts - 5); return gone(fetch(l, m, q, o), o).trim() || null; }
function paid(m, q, o) { const was = rankNo(q); q.order = null; q.done++; q.pts += o.pts; m.sea.owed += o.pay; const up = rankNo(q) > was; return `The order is carried out. ${o.pay} coins wait at any harbour.${up ? ` You are ${/^[AEIOU]/.test(rankIn(q).n) ? 'an' : 'a'} ${rankIn(q).n.toLowerCase()} now.` : ''}`; }
// A ship was taken or sunk. e: { k: 'taken' | 'sunk', s }. Gives back what there is to say, or null.
export function event(m, l, e) {
  const q = marqueOf(m); if (!q) return null; const o = q.order, s = e.s, was = rankNo(q); if (s.r === 'pirate') { if (o && o.k === 'hunt' && o.s === s.id) return paid(m, q, o); q.pts += 8; } else { if (!l.atWar(q.k, s.k)) return null; if (o && o.k === 'raid' && o.foe === s.k) { o.got++; if (o.got >= o.n) return paid(m, q, o); return `${o.got} of ${o.n}.`; } q.pts += 10; const c = tens(50 + SHIPS[s.c].hull * 0.12); m.sea.owed += c; if (rankNo(q) === was) return `The realm pays ${c} coins for the ${s.name}. They wait at any harbour.`; } return rankNo(q) > was ? `You are ${/^[AEIOU]/.test(rankIn(q).n) ? 'an' : 'a'} ${rankIn(q).n.toLowerCase()} now.` : null;
}
// A ship of the player's has made fast somewhere.
export function moored(m, l, t, s) { const q = marqueOf(m), o = q && q.order; if (!o || o.to !== t.id) return null; if (o.k === 'show') return paid(m, q, o); if (o.k !== 'haul') return null; if (aboardOf(s, o.id) < o.n) return `The realm is waiting for ${o.n} crates of ${CARGO[o.id].n.toLowerCase()}. There are ${aboardOf(s, o.id)} on board.`; unload(s, o.id, o.n); return paid(m, q, o); }
// Pay by the day, orders nobody carried out, and realms that are no more. Gives back what there is to say, or null.
export function tick(m, l) {
  const q = marqueOf(m); if (!q) return null; if (!l.realm(q.k)) { m.sea.marque = null; return 'The realm whose letter you carry is no more.'; } const d = dayOf(l), n = clamp(d - q.day, 0, 6); q.day = d; m.sea.owed += n * rankIn(q).pay; const o = q.order; if (!o) return null; if (o.k === 'hunt' && !shipsOf(l).some((s) => s.id === o.s)) { q.order = null; return `The ${o.name} is gone. Somebody else was faster.`; } if (o.k === 'raid' && !l.atWar(q.k, o.foe)) { q.order = null; return 'There is peace. Your order is void.'; } if (l.year > o.due) { q.order = null; q.pts = Math.max(0, q.pts - 8); return `Too late. Somebody else has carried out your order.${gone(fetch(l, m, q, o), o)}`; } return null;
}
export function cleanMarque(q) { if (!q || typeof q !== 'object' || !fin(q.k)) return null; const o = q.order && typeof q.order === 'object' && ['haul', 'hunt', 'raid', 'show'].includes(q.order.k) && fin(q.order.pay) && fin(q.order.due) && (q.order.k !== 'haul' || CARGO[q.order.id]) ? { ...q.order, key: String(q.order.key || ''), n: num(q.order.n, 1, 99, 1), got: num(q.order.got, 0, 99, 0), pts: num(q.order.pts, 0, 200, 5), pay: num(q.order.pay, 0, 5000, 0) } : null; return { k: q.k, pts: num(q.pts, 0, 1e5, 0), done: num(q.done, 0, 1e5, 0), y: num(q.y, 0, 1e9, 0), day: num(q.day, 0, 1e9, 0), took: Array.isArray(q.took) ? q.took.filter((v) => typeof v === 'string').slice(-9) : [], order: o }; }
