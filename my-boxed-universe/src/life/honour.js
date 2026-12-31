// Those whom a realm remembers fondly stand in stone on the square of its capital. Who gets a statue follows from how the
// reign is remembered (memory.js), where it stands from the plan of the town, and it falls when the town falls to another realm.
// Kept in a list of its own, so that neither builders nor the dice of the world take notice of it.
import { hash2 } from '../core/rng.js';
import { raceOf } from './races.js';
import { TRAITS } from './names.js';
import { ancestors } from './memory.js';
export const WORTH = 42, STANDING = 3; // how fondly one must be remembered, and how many stand in one square
const q8 = (v) => Math.round(v * 8) / 8, idOf = (q) => `${q.n}|${Math.round(q.a)}`;
// What the figure holds: a sword, a staff, an open hand or a hammer.
export const HELD = { bold: 0, restless: 0, cruel: 0, wise: 1, pious: 1, kind: 2, idle: 2, builder: 3 };
// Kind of statue, as a number (build/kinds.js): people by sex and what they hold, then the horned ones with sword or staff.
export const shapeOf = (q, cul) => (raceOf(cul).id === 'azhuran' ? 8 + (q.s ? 1 : 0) + (HELD[q.t] % 2 ? 2 : 0) : (q.s ? 1 : 0) + HELD[q.t] * 2);
// Everybody of whom there could be one, the best first.
export function worthy(l, k) { return [...ancestors(l, k).filter((q, i) => !i || q.r >= WORTH + 14), ...(Array.isArray(k.past) ? k.past.filter((q) => q.r >= WORTH && !q.g) : [])].sort((a, b) => b.r - a.r); }
// A level place beside the fire, off the streets and away from the houses, or null.
function place(l, t) {
  const P = t.plan || l.planOf(t), w = l.w, had = t.stand || [], start = hash2(t.seed, had.length, 71) * 6.283; let best = null, top = 0.9; for (const d of [6.6, 7.6, 8.8, 10.4]) for (let i = 0; i < 24; i++) {
    const a = start + i * 0.2618, x = Math.cos(a) * d, z = Math.sin(a) * d; let v = d * 0.05; for (const s of P.streets) { for (let e = 0; e < s.length; e += 2) if (Math.hypot(s[e] - x, s[e + 1] - z) < 2.5) { v = 9; break; } if (v > 8) break; } if (v > 8 || P.slots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 5.4) || P.big.some((s) => Math.hypot(s[0] - x, s[1] - z) < 9) || had.some((s) => Math.hypot(s.x - t.x - x, s.z - t.z - z) < 4.4) || (t.halls || []).some((s) => Math.hypot(s.x - t.x - x, s.z - t.z - z) < 6.8) || (t.barns || []).some((s) => Math.hypot(s.x - t.x - x, s.z - t.z - z) < 4.6) || (t.firms || []).some((s) => Math.hypot(s.x - t.x - x, s.z - t.z - z) < 5.4)) continue;
    let lo = 1e9, hi = -1e9, dry = true; for (const [p, q] of [[0, 0], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9]]) { const s = w.sample(t.x + x + p, t.z + z + q, 1); if (s.h < s.water + 0.4 || w.open(t.x + x + p, t.z + z + q)) { dry = false; break; } lo = Math.min(lo, s.h); hi = Math.max(hi, s.h); } if (!dry) continue; v += (hi - lo) * 0.8; if (v < top) { top = v; best = [q8(x), q8(z), Math.round(Math.atan2(x, -z) * 100) / 100]; }
  } return best;
}
// Raises what is missing in a capital. all: a town that is seen for the first time has had its statues for long.
export function honour(l, k, all = false) {
  const t = l.town(k.capital); if (!t || t.k !== k.id || !t.b || k.era < 1 || raceOf(k.cul).apart) return 0; let n = 0; k.stood = Array.isArray(k.stood) ? k.stood : []; for (const q of worthy(l, k)) {
    if ((t.stand || []).filter((s) => s.p >= 0).length >= STANDING) break; const id = idOf(q); if (k.stood.includes(id)) continue; const p = place(l, t); if (!p) break; k.stood.push(id); if (k.stood.length > 40) k.stood.shift(); (t.stand = t.stand || []).push({ t: 'statue', l: shapeOf(q, k.cul), x: t.x + p[0], z: t.z + p[1], r: p[2], p: all ? 1 : 0.02, of: k.id, y: Math.round(l.year * 10) / 10, q: { n: q.n, s: q.s, t: q.t, a: q.a, z: q.z, b: q.b, r: q.r, ...(q.x ? { x: 1 } : {}), ...(q.me ? { me: 1 } : {}) } }); t.v++; n++; if (!all) { l.tell('town', `In ${t.name} they raise a statue of ${q.n} ${TRAITS[q.t].name}.`, t.x, t.z); break; }
  } return n;
}
// Building and crumbling. dh: hours
export function weather(l, dh) { for (const t of l.towns) if (t.stand) for (const s of t.stand.slice()) { if (s.p >= 0 && s.p < 1) { s.p = Math.min(1, s.p + dh / 6); if (s.p >= 1) t.v++; } else if (s.p < 0) { s.p -= dh * 0.012; if (s.p < -1.5) { t.stand.splice(t.stand.indexOf(s), 1); t.v++; } } } }
// Down it comes. ok(s): which of them. Returns those that fell.
export function topple(l, t, ok) { const o = (t.stand || []).filter((s) => s.p >= 0 && ok(s)); for (const s of o) { s.p = -0.5; if (l.onBreak) l.onBreak(s, t); } if (o.length) t.v++; return o; }
// The town belongs to somebody else now, who does not want to look at them.
export function conquered(l, t, name) { const o = topple(l, t, (s) => s.of !== t.k); if (o.length) l.tell('war', `${name} has the ${o.length > 1 ? 'statues' : `statue of ${o[0].q.n}`} of ${t.name} pulled down.`, t.x, t.z); }
export const struck = (l, t, x, z, r, power) => topple(l, t, (s) => { const e = Math.hypot(s.x - x, s.z - z); return e < r && hash2(t.seed ^ Math.floor(l.year * 50), Math.round(s.x), Math.round(s.z)) < power * (1.1 - 0.6 * e / r); });
export function mendStand(t) { if (t.stand === undefined) return; const fin = Number.isFinite; t.stand = (Array.isArray(t.stand) ? t.stand : []).filter((s) => s && [s.x, s.z, s.r, s.p, s.l].every(fin) && s.q && typeof s.q.n === 'string' && TRAITS[s.q.t]).slice(0, 8).map((s) => ({ ...s, t: 'statue' })); if (!t.stand.length) delete t.stand; }
// All that stands in a town: its houses, its houses of learning (halls.js), its shops (firms.js), its statues, the stables of the player (inside/barn.js), and the boxes of the couriers' horses (mews.js).
export const standing = (t) => (t.trek ? [] : (t.stand || t.halls || t.barns || t.firms || t.mews) && t.b ? [...t.b, ...(t.halls || []), ...(t.firms || []), ...(t.stand || []), ...(t.barns || []), ...(t.mews || [])] : t.b || []);
