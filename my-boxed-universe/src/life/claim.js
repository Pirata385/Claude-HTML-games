// Towns that the player founds. A banner in free ground makes a town with nobody in it but its founder; houses rise one by
// one, families arrive on foot, and another banner makes it wider. A realm with led is led by the player: it makes no war and
// no new towns by itself, and does not fall to ruin while it is small.
import { flatness, planTown } from './layout.js';
import { raceOf } from './races.js';
import { CULTURES, realmName, TRAITS } from './names.js';
import { ERAS } from './eras.js';
import { findPath } from './path.js';
import { planWith } from './lots.js';
import { hash2 } from '../core/rng.js';
import { reunite } from './conquest.js';
import { HOURS } from './calendar.js';
const ASIDE = [4.5, 3.5], STRONG = [0, 1, 2, 3, 4, 5, 6, 12, 13], far = (a, b, x, z) => Math.hypot(a - x, b - z), r8 = (v) => Math.round(v * 8) / 8;
export const REACH = 126, NEAR = 26, APART = 112, FLAGS = 6; // how far a banner widens a town, how close two may stand, gap to other towns, banners of one town
export const flagsOf = (t) => (Array.isArray(t.claims) && t.claims.length ? t.claims : []);
export const ledBy = (l, id) => { const k = l.realm(id); return !!(k && k.led); };
// May a banner stand here? k: the realm of whoever plants it, or null.
// Returns { ok, kind: 'found' | 'widen', t } or { ok: false, why: 'edge' | 'wet' | 'hole' | 'steep' | 'near' | 'border' | 'full', realm }
export function claimAt(l, x, z, k) {
  const w = l.w, lim = w.inner - 34, no = (why, o = {}) => ({ ok: false, why, ...o }); if (!(Math.abs(x) < lim && Math.abs(z) < lim)) return no('edge'); const s = w.sample(x, z, 1); if (s.water > s.h - 0.3) return no('wet'); if (w.open(x, z)) return no('hole'); if (l.mapStale) l._borders();
  const own = k ? l.realm(k) : null, R = l.realmAt(x, z); if (R && R !== own) return no('border', { realm: R }); for (const t of l.towns) if (t.k !== k && far(t.x, t.z, x, z) < APART) return no('border', { realm: l.realm(t.k) });
  let t = null, m = 1e9; if (own) for (const q of l.townsOf(k)) for (const [X, Z] of [[q.x, q.z], ...flagsOf(q)]) { const d = far(X, Z, x, z); if (d < m) { m = d; t = q; } } if (m < NEAR) return no('near', { t }); if (m < REACH) { if (flagsOf(t).length >= FLAGS) return no('full', { t }); return flatness(w, x, z, 18) < 0.3 ? no('steep') : { ok: true, kind: 'widen', t }; } return flatness(w, x, z, 26) < 0.42 ? no('steep') : { ok: true, kind: 'found' };
}
// who: { name, sex, age, cul, realm: one that is led already, era }
export function foundOwn(l, x, z, who) {
  let k = who.realm ? l.realm(who.realm) : null; const first = !k; if (!k) { const n = l.towns.filter((t) => !raceOf(t.cul).apart).sort((a, b) => far(a.x, a.z, x, z) - far(b.x, b.z, x, z))[0], from = n && l.realm(n.k), R = raceOf(who.cul); k = l._birth(x, z, 0, who.cul); k.era = R.apart ? R.era : who.era !== undefined ? who.era : from ? from.era : 0; k.tech = Math.max(k.tech, ERAS[k.era].at); k.rule = { name: who.name, sex: who.sex ? 1 : 0, born: l.year - (who.age || 25), trait: Object.keys(TRAITS)[0], since: l.year }; k.led = 1; const used = new Set(l.realms.filter((q) => q !== k).map((q) => q.color)), c = STRONG.filter((q) => !used.has(q)); if (c.length) k.color = l.rng.pick(c); }
  const t = l.found(x - ASIDE[0], z - ASIDE[1], k, 0, false); /* the square lies beside the banner */ if (who.town) t.name = String(who.town).slice(0, 24); t.b = []; delete t.camp; /* whoever plants a banner stays */ t.plan = l.planOf(t); t.claims = [[r8(x), r8(z)]]; t.wait = 0.6; t.loyal = 1; if (first) { k.capital = t.id; k.name = realmName(k.cul, t.name, k.era, 1, l.rng); } l._borders(); l.tell('town', first ? `${who.name} drives a banner into the ground and founds ${t.name}.` : `${who.name} plants another banner. ${t.name} belongs to the ${k.name}.`, x, z, true); return t;
}
// A banner at the edge: the places to build around it belong to the town from now on.
export function widen(l, t, x, z) {
  const P = (t.plan = l.planOf(t)); t.claims = [...flagsOf(t), [r8(x), r8(z)]]; const dx = r8(x) - t.x, dz = r8(z) - t.z, Q = planTown(l.w, t.x + dx, t.z + dz, (t.seed ^ (t.claims.length * 7919)) >>> 0, !!raceOf(t.cul).woods), at = (s) => [r8(s[0] + dx), r8(s[1] + dz), s[2]], clear = (s, L, d) => L.every((q) => Math.hypot(q[0] - s[0], q[1] - s[1]) >= d), line = (p, d) => P.streets.every((S) => { for (let i = 0; i < S.length; i += 2) if (Math.hypot(S[i] - p[0], S[i + 1] - p[1]) < d) return false; return true; }), room = 98 - P.slots.length;
  const add = []; for (const s of Q.slots.map(at)) { if (add.length >= Math.min(16, room)) break; if (Math.hypot(s[0], s[1]) > 9 && clear(s, P.slots, 7.7) && clear(s, add, 7.7) && clear(s, P.big, 12) && clear(s, P.plots, 11) && line(s, 5)) add.push(s); } P.slots.push(...add); for (const s of Q.big.map(at)) if (P.big.length < 7 && clear(s, P.big, 17) && clear(s, P.slots, 12) && line(s, 8)) { P.big.push(s); break; }
  for (const S of Q.streets.slice(0, 2)) { const p = S.map((v, i) => r8(v + (i % 2 ? dz : dx))); if (planWith(t, P).slots.every((s) => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(s[0] - p[i], s[1] - p[i + 1]) < 4.6) return false; return true; })) P.streets.push(p); } t.v++; t.wait = Math.min(t.wait === undefined ? 1 : t.wait, 1); l.mapStale = true; l._borders(); l.tell('town', `Another banner stands at the edge of ${t.name}. The town has room to grow.`, x, z); return add.length;
}
// How many people a town of the player has room for before families stop coming by themselves.
export const roomIn = (l, t) => Math.max(8 + 6 * flagsOf(t).length, Math.min(l.capacity(t) * 0.8, 14 + 9 * flagsOf(t).length));
// A family sets out for the town. From the nearest place that can spare it, or from nowhere one could name.
export function invite(l, t) {
  if (l.units.some((u) => u.join === t.id)) return null; const R = raceOf(t.cul), r = l.rng, n = 2 + r.int(4), from = l.towns.filter((q) => q !== t && !l.atWar(q.k, t.k) && raceOf(q.cul) === R && q.pop > (R.apart ? 14 : 25)).sort((a, b) => far(a.x, a.z, t.x, t.z) - far(b.x, b.z, t.x, t.z))[0]; let p = null; const a = r.next() * 6.283;
  if (R.apart) p = [t.x + Math.cos(a) * 240, t.z + Math.sin(a) * 240, t.x, t.z].map((v) => Math.max(-l.w.inner, Math.min(l.w.inner, v))); else { if (from) p = findPath(l.land, from.x, from.z, t.x, t.z, false); for (let i = 0; i < 10 && !p; i++) { const q = a + i * 0.63, X = t.x + Math.cos(q) * 130, Z = t.z + Math.sin(q) * 130; if (Math.abs(X) < l.w.inner - 6 && Math.abs(Z) < l.w.inner - 6 && !l.land.wet[l.land.cellOf(X, Z)]) p = findPath(l.land, X, Z, t.x, t.z, false); } if (!p) p = [t.x + 8, t.z + 8, t.x, t.z]; p = lastOf(p, 125); }
  if (from) from.pop -= n; const u = { id: l.id(), kind: R.apart ? 'flock' : 'settlers', k: t.k, cul: from ? from.cul : t.cul, n, from: from ? from.id : 0, to: t.id, join: t.id, goal: null, x: p[0], z: p[1], path: p, leg: 0, d: 0, state: 'march', t: 0, rt: 0 }; l.units.push(u); return u;
}
// The last stretch of a way: they set out long ago.
function lastOf(p, d) { let left = d, i = p.length - 2; while (i > 0) { const s = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (s >= left) { const k = left / s; return [p[i] + (p[i - 2] - p[i]) * k, p[i + 1] + (p[i - 1] - p[i + 1]) * k, ...p.slice(i)]; } left -= s; i -= 2; } return p; }
// Called with every step of time.
export function comers(l, dh) { for (const t of l.towns) { if (!flagsOf(t).length || !ledBy(l, t.k)) continue; t.wait = (t.wait === undefined ? 4 : t.wait) - dh; if (t.wait > 0) continue; const room = roomIn(l, t); if (t.pop >= room || l.units.some((u) => u.join === t.id) || l.units.some((u) => u.state === 'siege' && u.to === t.id)) { t.wait = 3; continue; } t.wait = (t.pop < 8 ? 3 : 9) * (0.7 + 0.8 * hash2(t.seed, Math.floor(l.year * HOURS), 5)); invite(l, t); } }
export function joins(l, u) { const t = l.town(u.join), o = l.town(u.from); if (!t || t.k !== u.k) { if (o) o.pop += u.n; return; } t.pop += u.n; t.v++; l.tell('town', `${u.n} people${o ? ` from ${o.name}` : ''} arrive in ${t.name} and ask to stay.`, t.x, t.z); }
const grown = (l, w) => ({ name: w.name, sex: w.sex ? 1 : 0, born: Number.isFinite(w.born) ? w.born : l.year - (w.age || 40), trait: w.trait && TRAITS[w.trait] ? w.trait : Object.keys(TRAITS)[Math.floor(hash2(Math.floor(l.year), (w.name || '').length, 7) * Object.keys(TRAITS).length)], since: l.year });
// The player gives up a town. elder: who takes over. Returns 'elder' or 'ruin'.
export function leaveTown(l, t, elder) {
  const k = l.realm(t.k), own = l.townsOf(k.id); t.claims = flagsOf(t); if (t.pop < 1 || !elder) { l._ruin(t, `Nobody stays in ${t.name}. Grass grows over the banner.`); return 'ruin'; } if (own.length > 1) { const f = l._birth(t.x, t.z, 0, t.cul); f.era = k.era; f.tech = k.tech; f.rule = grown(l, elder); f.capital = t.id; t.k = f.id; f.name = realmName(t.cul, t.name, f.era, 1, l.rng); l._tie(k.id, f.id).v = 45; l._crown(k); } else { delete k.led; k.rule = grown(l, elder); k.kings++; }
  l.mapStale = true; l._borders(); l.tell('realm', `${elder.name}, the oldest in ${t.name}, takes the banner. The town goes its own way.`, t.x, t.z, true); reunite(l, t); return 'elder';
}
// Whoever led the realm is gone for good. pick(t): who takes over, asked for the seat; heir: is it their child?
export function handOver(l, id, pick, heir = false) {
  const k = l.realm(id); if (!k || !k.led) return; for (const t of l.townsOf(id)) if (t.pop < 1) l._ruin(t, `Nobody stays in ${t.name}.`); if (!l.realm(id)) return; const t = l.town(k.capital), who = t && pick(t), was = k.rule.name; delete k.led; if (who) k.rule = grown(l, who); else k.rule = l._ruler(k.cul, true); k.kings++; l.tell('ruler', `${was} is gone. ${k.rule.name}${heir && who ? `, ${k.rule.sex ? 'the daughter' : 'the son'} of the house,` : who ? ', the oldest,' : ''} leads the ${k.name} now.`, t.x, t.z, true); reunite(l, t);
}
void CULTURES;
