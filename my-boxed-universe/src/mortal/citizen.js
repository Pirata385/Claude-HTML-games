// To belong to a realm: who lets one in, what it costs by the year, what it brings, and when it ends.
import { clamp } from '../core/noise.js';
import { raceOf } from '../life/races.js';
export const GRAVE = 90; // a price on the head above which a realm turns its back
export const JUDGES = new Set(['ruler', 'elder', 'guard', 'priest']);
// Born in a town, one belongs to its realm from the start.
export function realmOf(m, l) { if (m.citizen) return l.realm(m.citizen.k) ? m.citizen.k : null; if (m.citizen === null || !/^t\d+\./.test(m.key || '')) return null; const t = l.town(m.town); return t ? t.k : null; }
export const isOne = (m, l, k) => realmOf(m, l) === k;
export const feeOf = (era) => 90 + era * 55;
// May somebody join? Returns { ok, why: 'liked' | 'deeds' | 'fee', fee } or { ok: false, why }
export function ask(m, l, k, tie) { const R = l.realm(k); if (!R) return { ok: false, why: 'none' }; if (isOne(m, l, k)) return { ok: false, why: 'one' }; if ((m.law[k] || 0) >= 25) return { ok: false, why: 'wanted' }; if (((m.out || {})[k] || -99) > l.year - 3) return { ok: false, why: 'out' }; if (tie < -12) return { ok: false, why: 'disliked' }; if (raceOf(R.cul).apart) return raceOf(m.cul) === raceOf(R.cul) ? { ok: true, why: 'kin', fee: 0 } : { ok: false, why: 'apart' }; if (tie >= 28) return { ok: true, why: 'liked', fee: 0 }; if (((m.deeds || {})[k] || 0) >= 3) return { ok: true, why: 'deeds', fee: 0 }; return { ok: true, why: 'fee', fee: feeOf(R.era) }; }
export function join(m, l, k) { m.citizen = { k, since: l.year, paid: l.year, owed: 0, war: -9 }; }
export function leave(m, l, k, driven) { m.citizen = null; if (driven) m.out = { ...(m.out || {}), [k]: l.year }; }
// What a year costs: a head, and what stands on the land.
export const taxOf = (era, house) => Math.round(8 + era * 7 + [0, 4, 12, 30, 70][house] * (1 + era * 0.2));
// Prices among one's own people.
export const share = (m, l, k, buying) => (isOne(m, l, k) ? (buying ? 0.88 : 1.1) : 1);
// Once in a while: taxes, expulsion, the call to arms. house: level of the house in that realm. Returns events.
export function season(m, l, house, rnd = Math.random) {
  const ev = [], k = realmOf(m, l); if (k === null) { if (m.citizen) { m.citizen = null; ev.push({ k: 'fallen' }); } return ev; } const R = l.realm(k), c = m.citizen || (m.citizen = { k, since: l.year, paid: l.year, owed: 0, war: -9 }); if ((m.law[k] || 0) >= GRAVE) { leave(m, l, k, true); ev.push({ k: 'driven', r: R }); return ev; }
  if (R.led && m.realm === k) { let v = 0; while (l.year - c.paid >= 1) { c.paid += 1; for (const t of l.townsOf(k)) v += t.pop * 0.55 * (1 + R.era * 0.35); } v = Math.floor(v); c.owed = 0; if (v > 0) { m.gold += v; ev.push({ k: 'income', v, r: R }); } return ev; } while (l.year - c.paid >= 1) { c.paid += 1; const v = taxOf(R.era, house) + c.owed; if (m.gold >= v) { m.gold -= v; ev.push({ k: 'tax', v, r: R }); c.owed = 0; } else { c.owed = v; c.late = (c.late || 0) + 1; ev.push({ k: 'late', v, r: R, n: c.late }); if (c.late >= 3) { leave(m, l, k, true); ev.push({ k: 'driven', r: R, tax: true }); return ev; } continue; } c.late = 0; }
  const grown = m.age >= 16 || m.divine; if (grown && l.year - c.war > 2) for (const u of l.units) { if (u.kind !== 'army' || !u.to) continue; const t = l.town(u.to); if (!t) continue; const ours = u.k === k, foe = ours ? t.k : u.k; if (!ours && t.k !== k) continue; if (!l.enemies(k).some((q) => q.id === foe) || rnd() > 0.5) continue; c.war = l.year; ev.push({ k: 'war', r: R, foe: l.realm(foe), t, ours, u }); break; } return ev;
}
export const cleanCitizen = (c) => (c && typeof c === 'object' && Number.isFinite(c.k) ? { k: c.k, since: Number.isFinite(c.since) ? c.since : 0, paid: Number.isFinite(c.paid) ? c.paid : 0, owed: clamp(Number.isFinite(c.owed) ? c.owed : 0, 0, 1e5), war: Number.isFinite(c.war) ? c.war : -9, ...(c.late > 0 ? { late: Math.min(3, Math.floor(c.late)) } : {}) } : null);
// Realms that have become one (life/conquest.js): whatever somebody owes them, or did for them, counts for the one that is left.
export function follow(m, to) {
  if (!m || !to || !Object.keys(to).length) return m; if (to[m.realm]) m.realm = to[m.realm]; if (m.citizen && to[m.citizen.k]) m.citizen.k = to[m.citizen.k]; if (m.career && to[m.career.k]) m.career.k = to[m.career.k]; for (const [f, join1] of [['law', Math.max], ['out', Math.max], ['deeds', (a, b) => a + b]]) if (m[f]) for (const k of Object.keys(m[f])) if (to[k]) { const n = to[k], v = m[f][k]; delete m[f][k]; m[f][n] = m[f][n] === undefined ? v : join1(m[f][n], v); } for (const q of [...(m.quests || []), ...(m.career && m.career.order ? [m.career.order] : [])]) for (const f of ['k', 'b', 'foe', 'realm']) if (typeof q[f] === 'number' && to[q[f]]) q[f] = to[q[f]]; return m;
}
