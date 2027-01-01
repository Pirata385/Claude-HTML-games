// Clans that wander. Until its age of houses comes, a people of the plains (roams in races.js) lives seven years in one place
// and goes on to the next: three to seven places, always the same, one after the other, so that a clan is back after 21 to 49
// years. The whole town walks, with everybody in it, and is still the same town for whoever has friends, tasks or enemies there.
//   t.camp: { s: [[x, z], ...] the places, i: the one it is at, y: since when, down: 1 while the tents are taken down },
//   t.trek: id of the unit it is on the road with
// Another crown changes nothing about it: they pay, and walk on. Whoever settles for good has no t.camp any more.
import { raceOf } from './races.js';
import { findPath } from './path.js';
import { flatness } from './layout.js';
import { hash2, hashInt, Rng } from '../core/rng.js';
import { replant } from './firms.js';
import { B } from '../world/biomes.js';
import { trail } from './trail.js';
export const STAY = 7, PLACES = [3, 7], PACE = 110, LATE = 0.5; // years in one place, how many places, metres in an hour, years they wait for guests at most
const fin = Number.isFinite, PLAIN = { [B.GRASS]: 1, [B.SAVANNA]: 0.9, [B.TUNDRA]: 0.3, [B.AUTUMN]: 0.25, [B.GLASS]: 0.3, [B.DESERT]: 0.1 };
// A plan with nothing in it, for a town that is on the road.
export const NOWHERE = () => ({ streets: [], slots: [], big: [], plots: [], dock: null });
export const roams = (l, t) => { const R = raceOf(t.cul), k = l.realm(t.k); return !!R.roams && !!k && !k.led && k.era < R.roams; };
// Can anybody count on finding them there for so many years more?
export const stays = (l, t, years = 0.4) => !t.camp || (!t.trek && l.year + years < t.camp.y + STAY);
// Places that belong to somebody even while nobody lives there: where no other town is founded.
export const kept = (l, but = null) => { const o = []; for (const t of l.towns) if (t.camp && t !== but) for (const [x, z] of t.camp.s) if (Math.hypot(x - t.x, z - t.z) > 1) o.push({ x, z, cul: t.cul }); return o; };
// ---- a place on the plains: open, even, with grass. own: places this clan has already
export function prairie(l, x, z, far, gap, own = []) {
  const L = l.land; if (L.dirty) L.enrich(L.reach); const lim = l.w.inner - 46, taken = [...l.towns.filter((t) => !own.some((s) => s[0] === t.x && s[1] === t.z)), ...kept(l), ...l.units.filter((u) => u.goal).map((u) => ({ x: u.goal[0], z: u.goal[1] }))], best = []; for (let i = 0; i < L.fert.length; i++) {
    const p = PLAIN[L.bio[i]]; if (!p || L.wet[i] || L.slope[i] > 0.32) continue; const [X, Z] = L.at(i), d = Math.hypot(X - x, Z - z); if (d > far || Math.abs(X) > lim || Math.abs(Z) > lim || taken.some((t) => (t.x - X) ** 2 + (t.z - Z) ** 2 < gap * gap) || own.some((s) => (s[0] - X) ** 2 + (s[1] - Z) ** 2 < gap * gap)) continue;
    best.push([p + L.rich[i] * 0.35 + L.fresh[i] * 0.2 - L.slope[i] * 0.8 - (far < 1e8 ? d / far * 0.3 : 0) + ((hashInt(l.w.m.seed, i, l.next + own.length) & 255) / 255) * 0.35, X, Z]); }
  best.sort((a, b) => b[0] - a[0]); for (const [, X, Z] of best.slice(0, 40)) for (let k = 0; k < 5; k++) { const a = k * 1.571, q = k ? L.cell * 0.32 : 0, px = X + Math.cos(a) * q, pz = Z + Math.sin(a) * q; if (flatness(l.w, px, pz) > 0.55 && l.w.sample(px, pz, 1).h > l.w.S.water + 0.6 && !l.w.open(px, pz)) return [Math.round(px), Math.round(pz)]; } return null;
}
// The places of a clan that has just come together, in the order in which one walks round them.
export function gather(l, t) {
  const r = new Rng(hashInt(l.w.m.seed, t.id, 77)), n = PLACES[0] + r.int(PLACES[1] - PLACES[0] + 1), s = [[t.x, t.z]], far = Math.max(l.minDist * 2.6, 460); for (const gap of [Math.max(170, l.minDist * 0.8), 140, 112]) while (s.length < n) { const q = prairie(l, t.x, t.z, far, gap, s) || prairie(l, t.x, t.z, 1e9, gap, s); if (!q) break; s.push(q); }
  const cx = s.reduce((a, q) => a + q[0], 0) / s.length, cz = s.reduce((a, q) => a + q[1], 0) / s.length, round = s.slice().sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx)); t.camp = { s: round, i: round.indexOf(s[0]), y: r3(l.year - r.next() * (STAY - 1)) }; if (t.camp.y < 0 && l.year < 1) t.camp.y = r3(-r.next() * (STAY - 1)); return t.camp;
}
const r3 = (v) => Math.round(v * 1000) / 1000;
// ---- once a month
export function wander(l) {
  for (const t of l.towns) {
    if (!t.camp) continue; if (!roams(l, t)) { if (!t.trek) settle(l, t); continue; } if (t.trek) continue; const C = t.camp, due = l.year - C.y - STAY; if (due < 0 || t.under || C.s.length < 2) continue; if (l.units.some((u) => u.to === t.id && u.state === 'siege')) continue; if (l.guest && l.guest() === t.id) continue; if (due < LATE && (l.units.some((u) => u.to === t.id || (u.from === t.id && u.state === 'rest')))) continue; /* nobody walks away from guests */ if (t.b && t.b.some((b) => b.p > 0)) { if (!C.down) { C.down = 1; t.v++; l.tell('town', `They take the tents down in ${t.name}. Tomorrow nobody will be here.`, t.x, t.z); } continue; } setOff(l, t);
  }
}
// The tents are rolled up, one after the other, and with the last of them the clan is gone. dh: hours
export function strike(l, t, dh) { if (l.guest && l.guest() === t.id) return; /* not over somebody's head */ let up = 0; for (const b of [...t.b, ...(t.firms || [])]) if (b.p > 0) { if (b.p >= 1) t.v++; b.p = Math.max(0, b.p - dh / (0.3 + 0.12 * (Math.abs(b.s || 0) % 5))); if (b.p > 0) up++; } if (!up) setOff(l, t); }
// Everybody goes.
export function setOff(l, t, text = '') {
  const C = t.camp, n = C.s.length, dry = (q) => findPath(l.land, t.x, t.z, q[0], q[1], false); let j = -1, goal = null; /* first those places that one can walk to, then those that need a boat */ for (let k = 1; k < n * 2 - 1 && !goal; k++) { j = (C.i + 1 + (k - 1) % (n - 1)) % n; if (k < n && !dry(C.s[j])) continue; const q = C.s[j], busy = l.towns.some((o) => o !== t && Math.hypot(o.x - q[0], o.z - q[1]) < 105) || flatness(l.w, q[0], q[1]) < 0.3; if (!busy) { goal = q; break; } /* somebody lives there now, or the land has changed: another place takes its place */ const other = prairie(l, q[0], q[1], l.minDist * 2, 112, C.s); if (other) { C.s[j] = other; goal = other; } } delete C.down; if (!goal) { C.y = r3(l.year - STAY + 2); return null; }
  const p = dry(goal) || findPath(l.land, t.x, t.z, goal[0], goal[1], true) || [t.x, t.z, goal[0], goal[1]], u = { id: l.id(), kind: 'clan', k: t.k, cul: t.cul, n: 0 /* they are counted in the town */, town: t.id, from: t.id, to: 0, goal: goal.slice(), x: t.x, z: t.z, path: p, leg: 0, d: 0, state: 'march', t: 0, rt: 0, next: j }; l.units.push(u); t.trek = u.id; t.wall = null; if (t.b) t.b = []; t.plan = t.b ? NOWHERE() : null; t._plan = null; t.v++; l.mapStale = true; l.tell('town', text || `The clan of ${t.name} walks on, as it does every seven years.`, t.x, t.z); return u;
}
export const trekOf = (l, t) => (t.trek ? l.units.find((u) => u.id === t.trek) || null : null);
// Somebody may be watching: the rough way becomes one that goes round water and holes (trail.js), from where they are just now.
export function smooth(l, u) { u.fine = 1; if (!u.goal) return; const rest = [u.x, u.z, ...u.path.slice((u.leg + 1) * 2)], p = trail(l, u.x, u.z, u.goal[0], u.goal[1], rest); if (!p) return; u.path = p; u.leg = 0; u.d = 0; u.len = 0; }
// Every step of the way the town is where its people are.
export function carry(l, u) { const t = l.town(u.town); if (!t || t.trek !== u.id) { l._drop(u); return; } t.x = Math.round(u.x * 10) / 10; t.z = Math.round(u.z * 10) / 10; }
export function pitch(l, u) {
  const t = l.town(u.town); l._drop(u); if (!t || t.trek !== u.id) return; delete t.trek; t.x = u.goal[0]; t.z = u.goal[1]; if (t.camp) { t.camp.i = u.next; t.camp.y = r3(l.year); } t.plan = null; t._plan = null; t.far = undefined; if (t.b) { t.b = []; t.plan = l.planOf(t); replant(l, t); } t.v++; l.mapStale = true; l.tell('town', `The clan of ${t.name} is back at a place it knows, and puts its tents up.`, t.x, t.z);
}
// It has come to an age of houses, or somebody leads it who does not wander: here they stay.
export function settle(l, t, quiet = false) { delete t.camp; if (t.b) for (const b of t.b) b.p = Math.max(b.p, b.p < 0 ? b.p : 0.01); t.v++; t.road = 0; if (!quiet) l.tell('town', raceOf(t.cul).roams && l.realm(t.k) && l.realm(t.k).era >= raceOf(t.cul).roams ? `The clan of ${t.name} does not walk on this time. It cuts beams and builds houses of its own.` : `The clan of ${t.name} is told to stay where it is, and stays.`, t.x, t.z, true); }
// Soldiers at the tents. A clan that sees the dust in time is not there when they come. Returns whether it got away.
export function flee(l, t, name) { if (!t.camp || t.trek || hash2(t.id, Math.floor(l.year * 12), 87) > 0.8) return false; t.pop *= 0.94; l.toll(t, 0.06, `the army of ${name}`, true); return !!setOff(l, t, `${name} finds cold ashes at ${t.name}. The clan has seen the dust and is far over the plain.`); }
// ---- out of a save
export function mendCamps(l) {
  for (const t of l.towns) { const u = t.trek && l.units.find((q) => q.id === t.trek && q.kind === 'clan' && q.town === t.id && Array.isArray(q.goal) && q.goal.every(fin)); if (t.trek && !u) delete t.trek; const C = t.camp; if (C !== undefined) { const s = (C && Array.isArray(C.s) ? C.s : []).filter((q) => Array.isArray(q) && q.length === 2 && q.every(fin)).slice(0, PLACES[1]); if (!s.length || !raceOf(t.cul).roams) { delete t.camp; delete t.trek; } else t.camp = { s, i: Number.isInteger(C.i) && C.i >= 0 && C.i < s.length ? C.i : 0, y: fin(C.y) ? C.y : l.year, ...(C.down && !u ? { down: 1 } : {}) }; } if (u && t.b) t.plan = NOWHERE(); }
  l.units = l.units.filter((u) => u.kind !== 'clan' || l.towns.some((t) => t.trek === u.id));
}
// In words: where they are in their round.
export function wordsOf(l, t) { const C = t.camp; if (!C) return ''; const n = C.s.length; if (t.trek) return `The clan is on the road to the ${nth((trekOf(l, t) || { next: 0 }).next + 1)} of its ${n} places.`; const left = Math.max(0, C.y + STAY - l.year); return `A clan that wanders: the ${nth(C.i + 1)} of ${n} places, each for seven years. ${C.down || left < 0.05 ? 'They are taking the tents down.' : `They walk on in ${left < 1 ? `${Math.max(1, Math.round(left * 4))} day${Math.round(left * 4) > 1 ? 's' : ''}` : `${Math.round(left)} year${Math.round(left) === 1 ? '' : 's'}`}.`}`; }
const nth = (n) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][n - 1] || `${n}th`;
