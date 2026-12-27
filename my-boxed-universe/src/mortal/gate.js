// The gates of an infinite box. Nobody remembers who built them. Every world with air has one; crystals wake it, and then it
// leads to another gate somewhere else.
import { Rng, hashInt } from '../core/rng.js';
import { galaxyOf, systemOf, bodies } from '../cosmos/universe.js';
// Not far from a town if there is one, so that whoever arrives finds people; never inside of it.
export function planGate(w, towns = []) {
  const own = w.m.params.planet; if (!own || !own.air) return null; const r = new Rng(hashInt(w.m.seed, 929)), H = w.inner - 20, T = towns.length ? towns.slice().sort((a, b) => a.id - b.id)[0] : null; let best = null, m = -1e9;
  for (let i = 0; i < 700; i++) { const a = r.next() * 6.283, d = T ? 75 + r.next() * 190 : Math.sqrt(r.next()) * H, x = Math.round((T ? T.x : 0) + Math.cos(a) * d), z = Math.round((T ? T.z : 0) + Math.sin(a) * d); if (Math.abs(x) > H || Math.abs(z) > H) continue; const s = w.sample(x, z, 1), h = s.h; if (h < s.water + 1.5 || s.bank > 0.05 || w.open(x, z) || (w.deep && w.deep.gate(x, z, 30)) || towns.some((t) => Math.hypot(t.x - x, t.z - z) < 62)) continue; let e = 0; for (const [p, q] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) { const c = w.sample(x + p, z + q, 1); e = Math.max(e, c.water > c.h ? 9 : Math.abs(c.h - h)); } const v = -e * 3 + h * 0.004 - (T ? d * 0.003 : 0); if (v > m) { m = v; best = { x, z, yaw: r.next() * 6.283 }; } if (i > 160 && m > -2) break; }
  return best;
}
// Where it leads: { b, cost, star }. Own bulb first, then the liveliest world of each of the nearest bulbs.
export function waysFrom(seed, id, over, real = (b) => b) {
  const me = systemOf(seed, id), g = galaxyOf(seed, id), good = (b) => { const q = real(b); return q.air && q.land_ok && !over.gone.has(q.id) ? q : null; }, o = []; for (const b of bodies(me)) { const q = b.id !== id && good(b); if (q) o.push({ b: q, cost: 1, star: me.star }); }
  const s = me.star, near = g.stars.filter((q) => q.id !== s.id).sort((a, b) => (a.x - s.x) ** 2 + (a.y - s.y) ** 2 + (a.z - s.z) ** 2 - (b.x - s.x) ** 2 - (b.y - s.y) ** 2 - (b.z - s.z) ** 2); let n = 0; for (const q of near) { const l = bodies(systemOf(seed, q.id)).map(good).filter(Boolean).sort((a, b) => (b.folk !== 'none') - (a.folk !== 'none') || b.life - a.life)[0]; if (l) { o.push({ b: l, cost: 3, star: q }); if (++n >= 4) break; } } return o;
}
// Friends, debts, tasks and beasts belong to the world they were made in. They wait there.
const LOCAL = { recall: null, citizen: null, deeds: {}, out: {}, ties: {}, law: {}, quests: [], wells: {}, marks: [], pins: [], course: null, wary: [], pets: [], spouse: null, friend: null, town: 0, key: '', realm: 0, trip: null, calling: null, career: null };
export function leaveWorld(m, id) { const o = { ...m, worlds: { ...(m.worlds || {}) } }, w = {}; for (const k of Object.keys(LOCAL)) w[k] = m[k]; o.worlds[id] = w; const all = Object.keys(o.worlds); while (all.length > 24) delete o.worlds[all.shift()]; return o; }
export function enterWorld(m, id) { const w = (m.worlds && m.worlds[id]) || {}, o = { ...m, worlds: { ...(m.worlds || {}) } }; delete o.worlds[id]; for (const [k, v] of Object.entries(LOCAL)) o[k] = w[k] !== undefined ? w[k] : JSON.parse(JSON.stringify(v)); delete o.left; return o; }
