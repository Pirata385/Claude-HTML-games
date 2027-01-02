// The ships of the realms. From the Age of Sails on every harbour on a sea that leads anywhere has merchants, and every realm
// with a harbour has a navy. Merchants go from port to port with what is cheap in the one and dear in the other. The navy
// cruises, shows its flag in the harbours of friends, and in a war it lies before those of the enemy, hunts his merchants
// and waits for armies on the water. Rules only: ships are drawn by life/traffic.js, and who stands on them is in life/crew.js.
//   a ship (life.ships): { id, c: class (ships.js), r: 'trade' | 'war' | 'pirate' | 'own', k: realm, cul, name, cap: its captain,
//     hp: 0..1, x, z, yaw, from, to: towns, slot: where it lies in the harbour, st: 'port' | 'sea' | 'watch' | 'fight',
//     t: hours in this state, path: [x, z, ...], gone: metres on it, nth: how many voyages, y0: launched, foe, was }
//   a wreck (life.wrecks): { id, c, name, k, x, z, y: year, from, to, nth }
// They have dice of their own, so that the rest of the world does not notice how often they are thrown.
import { STEAM, MODERN } from './eras.js';
import { social } from './races.js';
import { personName } from './names.js';
import { SHIPS, builtIn, broadside, shipName } from './ships.js';
import { seaOf, port, ports, berths, gateOf, joined, seaway, offing } from './seaways.js';
import { hash2, Rng } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { HOUR } from './calendar.js';
import { loadOf } from './cargo.js';
import { berthIn, brood, prowl, restOf, slink } from './pirates.js';
export const SAILS = 4, MOST = 18, CRUISE = 0.68, SIGHT = 90, FIGHT = 1.4, WATCH = 26, OFF = 78, WRECKS = 14; // the age ships begin in, how many merchants, which part of its speed a ship keeps up, metres at which enemies meet, hours a fight and a blockade last, how far off a harbour a blockade lies
const NONE = new Set(), fin = Number.isFinite, r1 = (v) => Math.round(v * 10) / 10;
export const shipsOf = (l) => l.ships || (l.ships = []);
export const byId = (l, id) => shipsOf(l).find((s) => s.id === id) || null;
const eraOf = (l, t) => (l.realm(t.k) || { era: 0 }).era, trades = (l, t) => t && social(t.cul) && !t.under && !t.camp && t.pop >= 14;
export const paceOf = (s) => SHIPS[s.c].v * 60 * CRUISE; // metres an hour
// ---- where it is
export const lengthOf = (p) => { let d = 0; for (let i = 0; i < p.length - 2; i += 2) d += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return d; };
const lenOf = (s) => { if (!s.len || s.lenOf !== s.path) { for (const [k, v] of [['len', lengthOf(s.path) || 1], ['lenOf', s.path]]) Object.defineProperty(s, k, { value: v, enumerable: false, configurable: true, writable: true }); } return s.len; };
export function place(s) { const p = s.path; if (!p || p.length < 4) return; let d = s.gone, i = 0; for (; i < p.length / 2 - 2; i++) { const e = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); if (d <= e) break; d -= e; } const dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1], e = Math.hypot(dx, dz) || 1, k = clamp(d / e, 0, 1); s.x = p[i * 2] + dx * k; s.z = p[i * 2 + 1] + dz * k; s.yaw = Math.atan2(-dx, dz); }
// Do two ships touch where they lie? Each of them is three rings in a row.
export function touch(a, A, b, B) { const P = (q, S) => [-0.62, 0, 0.62].map((k) => [q.x - Math.sin(q.yaw) * S.L * k, q.z + Math.cos(q.yaw) * S.L * k, Math.max(S.W, S.L * 0.38)]); return P(a, A).some((p) => P(b, B).some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < (p[2] + q[2]) * 0.82)); }
// The place in a harbour that is free for it: its number in the list of berths.
function slotIn(l, s, t, b) { const L = berths(l, b), D = SHIPS[s.c].D, here = shipsOf(l).filter((q) => q !== s && ((q.st === 'port' && q.from === t.id) || (q.st !== 'port' && q.to === t.id && q.aim !== 'watch'))), taken = new Set(here.map((q) => q.slot)); let i = L.findIndex((q, j) => !taken.has(j) && here.every((o) => !L[o.slot] || !touch(q, SHIPS[s.c], L[o.slot], SHIPS[o.c])) && !(l.kept && l.kept(t, j)) && q.d >= D + (q.k === 'roads' ? 0.3 : -0.35)); if (i < 0) i = L.findIndex((q, j) => !taken.has(j)); return i < 0 ? (L.length ? L.length - 1 : -1) : i; }
// From its berth out to where the sea is open, or the other way round.
const lead = (l, b, i) => { const q = berths(l, b)[i], S = seaOf(l), g = gateOf(l, b), o = (v) => [b.x - Math.sin(b.r) * v, b.z + Math.cos(b.r) * v]; if (!q || g < 0) return null; return q.k === 'quay' ? [q.x, q.z, ...(q.u ? [q.x - Math.sin(b.r) * 16, q.z + Math.cos(b.r) * 16] : o(40)), ...S.at(g)] : [q.x, q.z, ...S.at(g)]; };
const turned = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; }, tidy = (p) => { const o = [p[0], p[1]]; for (let i = 2; i < p.length; i += 2) if (Math.hypot(p[i] - o[o.length - 2], p[i + 1] - o[o.length - 1]) > 0.8) o.push(Math.round(p[i] * 100) / 100, Math.round(p[i + 1] * 100) / 100); return o.length < 4 ? [...o, o[0] + 1, o[1]] : o; };
// The whole way from berth to berth, or null.
export function voyage(l, a, i, b, j) { const w = seaway(l, a, b), A = lead(l, a, i), B = lead(l, b, j); return w && A && B ? tidy([...A, ...w, ...turned(B)]) : null; }
// ---- blockades
export const before = (l, t) => shipsOf(l).filter((s) => s.st === 'watch' && s.to === t.id);
export const blockaded = (l, t) => before(l, t).length > 0;
// Ports one can trade with from a harbour: on the same sea, at peace with it, and not blockaded.
export function partners(l, t, k = t.k) { const b = port(l, t); return b ? ports(l).filter((q) => q.t !== t && trades(l, q.t) && !l.atWar(k, q.t.k) && !blockaded(l, q.t) && joined(l, b, q.b)) : []; }
// ---- casting off
function off(l, s, to, path, aim = '') { s.to = to; s.path = path; s.gone = 0; s.st = 'sea'; s.t = 0; s.aim = aim; s.nth = (s.nth || 0) + 1; place(s); }
function sailTo(l, s, t, q) { const b = port(l, t); if (!b) return false; const j = slotIn(l, s, q.t, q.b), p = voyage(l, b, Math.max(0, s.slot), q.b, j); if (!p) return false; off(l, s, q.t.id, p); s.slot = j; return true; }
// Where it goes next: the harbours it could go to, the likeliest first.
function choose(l, s, t) { const P = partners(l, t, s.k), far = (q) => Math.hypot(q.t.x - t.x, q.t.z - t.z) / l.side, due = (q) => Math.min(2, (l.year - (fin(q.t.sails) ? q.t.sails : l.year - 1)) / HOUR / 40); P.sort((a, b) => hash2(s.id + (s.nth || 0) * 97, b.t.id, 9) + due(b) - far(b) - (b.t.id === s.prev ? 0.6 : 0) - hash2(s.id + (s.nth || 0) * 97, a.t.id, 9) - due(a) + far(a) + (a.t.id === s.prev ? 0.6 : 0)); if (s.next) P.sort((a, b) => (b.t.id === s.next) - (a.t.id === s.next)); return P; }
export const bound = (l, s, t) => choose(l, s, t)[0] || null;
function trade(l, s, t) { const P = choose(l, s, t); delete s.next; for (const q of P.slice(0, 3)) if (sailTo(l, s, t, q)) { first(l, s, t, q.t); return true; } return false; }
function first(l, s, t, o) { const k = l.realm(s.k); if (!k || k.sea) return; k.sea = 1; l.tell('town', `The ${s.name}, ${/^[AEIOU]/.test(SHIPS[s.c].n) ? 'an' : 'a'} ${SHIPS[s.c].n.toLowerCase()} of the ${k.name}, sails from ${t.name} to ${o.name}. ${s.cap} is the first to bring goods over the sea.`, t.x, t.z, true); }
// A ship of the navy: to lie before a harbour of the enemy, to visit a friend, or once around at sea.
function cruise(l, s, t) {
  const b = port(l, t); if (!b) return false; const h = (i) => hash2(s.id, s.nth || 0, i), foes = ports(l).filter((q) => l.atWar(s.k, q.t.k) && joined(l, b, q.b)).sort((p, q) => before(l, p.t).length - before(l, q.t).length + (Math.hypot(p.t.x - t.x, p.t.z - t.z) - Math.hypot(q.t.x - t.x, q.t.z - t.z)) / l.side); if (foes.length && s.hp > 0.55 && h(1) < 0.75) { const q = foes[Math.floor(h(2) * Math.min(2, foes.length))], w = seaway(l, b, q.b), A = lead(l, b, Math.max(0, s.slot)); if (w && A) { const p = tidy([...A, ...w]), n = lengthOf(p), cut = clipped(p, Math.max(n * 0.4, n - 30 - 40 * h(3))); off(l, s, q.t.id, cut, 'watch'); return true; } }
  if (!foes.length && h(4) < 0.45) { const P = partners(l, t, s.k); if (P.length && sailTo(l, s, t, P[Math.floor(h(5) * P.length)])) return true; } const o = offing(l, b, 110 + 170 * h(6), s.id * 31 + (s.nth || 0)); if (!o) return false; const S = seaOf(l), A = lead(l, b, Math.max(0, s.slot)), g = gateOf(l, b), c = S.cellOf(...o), e = offing(l, b, 150 + 120 * h(7), s.id * 17 + (s.nth || 0) + 5), c2 = e ? S.cellOf(...e) : c, p = A && S.way(g, c), m = p && S.way(c, c2), r = m && S.way(c2, g); if (!r) return false; off(l, s, t.id, tidy([...A, ...p, ...m, ...r, ...turned(A)]), 'cruise'); return true;
}
// The first d metres of a way.
export function clipped(p, d) { const o = [p[0], p[1]]; for (let i = 0; i < p.length - 2; i += 2) { const e = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (d <= e) { const k = d / (e || 1); o.push(r1(p[i] + (p[i + 2] - p[i]) * k), r1(p[i + 1] + (p[i + 3] - p[i + 1]) * k)); return o; } d -= e; o.push(p[i + 2], p[i + 3]); } return o; }
// Home again, from wherever it is.
export function homeward(l, s) {
  if (s.r === 'pirate') { const p = slink(l, s); if (!p) return false; off(l, s, 0, tidy(p), 'hunt'); return true; }
  const P = ports(l).filter((q) => q.t.k === s.k || (s.r === 'trade' && !l.atWar(s.k, q.t.k))), S = seaOf(l), c = near(S, s); if (c < 0) return false; P.sort((a, b) => (a.t.id === s.from ? -1e6 : 0) - (b.t.id === s.from ? -1e6 : 0) + Math.hypot(a.t.x - s.x, a.t.z - s.z) - Math.hypot(b.t.x - s.x, b.t.z - s.z)); for (const q of P.slice(0, 4)) { const g = gateOf(l, q.b); if (g < 0 || S.of[g] !== S.of[c]) continue; const j = slotIn(l, s, q.t, q.b), B = lead(l, q.b, j), w = S.way(c, g); if (!B || !w) continue; off(l, s, q.t.id, tidy([s.x, s.z, ...w.slice(2), ...turned(B)])); s.slot = j; return true; } return false;
}
const near = (S, s) => { const c = S.cellOf(s.x, s.z); if (S.of[c] >= 0) return c; return S.gate(s.x, s.z, 60); };
// ---- arriving. What a cargo does for both towns is what a caravan does, by the size of the hold.
function arrive(l, s, now) {
  if (s.r === 'pirate') { s.st = 'lair'; s.t = 0; s.path = null; s.aim = ''; delete s.load; delete s.crew; delete s.rig; berthIn(l, s); return; } if (s.aim !== 'watch') { delete s.load; delete s.crew; delete s.rig; delete s.purse; }
  if (s.aim === 'watch') { const t = l.town(s.to); if (t && l.atWar(s.k, t.k)) { s.st = 'watch'; s.t = 0; if (!(t.shut > now - 0.5)) { t.shut = now; l.tell('war', `The ${s.name} of the ${realmOf(l, s)} lies before the harbour of ${t.name}. Nothing goes in or out.`, t.x, t.z); } return; } if (!homeward(l, s)) scrap(l, s); return; }
  const t = l.town(s.to), b = t && port(l, t); if (!b || (l.atWar(s.k, t.k) && s.r !== 'pirate')) { s.from = s.to; if (!homeward(l, s)) scrap(l, s); return; } const f = l.town(s.from); if (s.r === 'trade' && f && f !== t) { const w = 0.016 * SHIPS[s.c].hold / 24 * Math.min(1, l.towns.length / 8), k = l.realm(f.k), q = l.realm(t.k); t.wealth += 2 * w; f.wealth += 3 * w; t.sails = now; if (k && q && q !== k) { const e = l._tie(k.id, q.id); e.v = Math.min(100, e.v + 4 * w); const lag = q.tech > k.tech ? k : q; lag.tech += 1.5 * w; } }
  s.prev = s.from; s.from = t.id; s.st = 'port'; s.t = 0; s.aim = ''; s.path = null; moor(l, s);
}
// Lays a ship to where it belongs in its harbour.
export function moor(l, s) { const t = l.town(s.from), b = t && port(l, t); if (!b) return false; const L = berths(l, b); if (!L.length) return false; if (!(s.slot >= 0 && s.slot < L.length)) s.slot = slotIn(l, s, t, b); const q = L[s.slot]; s.x = q.x; s.z = q.z; s.yaw = q.yaw; return true; }
const realmOf = (l, s) => (l.realm(s.k) || { name: 'free captains' }).name; export const scrap = (l, s) => { const i = shipsOf(l).indexOf(s); if (i >= 0) l.ships.splice(i, 1); };
// ---- fights
export const mightOf = (s) => { const S = SHIPS[s.c]; return S.hull * (0.25 + 0.75 * s.hp) * (broadside(S) + 12) * (s.r === 'trade' ? 0.35 /* a merchant has hands for the sails, not for the guns */ : 1) * (s.crew === undefined ? 1 : clamp(s.crew / S.crew[1], 0.25, 1)); };
const hostile = (l, a, b) => a.k !== b.k && (a.r === 'pirate' || b.r === 'pirate' ? a.r !== b.r : l.atWar(a.k, b.k));
function meet(l, a, b) { for (const [s, q] of [[a, b], [b, a]]) { s.was = s.st; s.st = 'fight'; s.foe = q.id; s.t = 0; } }
// What is left of a ship lies on the sea bed, with its cargo.
export function sink(l, s, by = null) { const k = realmOf(l, s), at = l.near(s.x, s.z, 1e9)[0]; l.wrecks = [...(l.wrecks || []), { id: s.id, c: s.c, r: s.r, name: s.name, k: s.k, x: r1(s.x), z: r1(s.z), yaw: Math.round((s.yaw || 0) * 100) / 100, y: l.year, from: s.from, to: s.to, nth: s.nth || 0, left: (s.left || loadOf(l, s)).map(([id, n]) => [id, Math.max(1, Math.round(n * 0.6))]).slice(0, 4), gold: Math.round(SHIPS[s.c].price * (0.03 + 0.05 * hash2(s.id, 3, 91))) + Math.round((s.purse || s.loot || 0) * 0.5) }].slice(-WRECKS); scrap(l, s); l.tell('war', `The ${s.name} of the ${k} goes down${at ? ` off ${at.name}` : ''}${by ? `. The ${by.name} picks up those who can swim` : ''}.`, s.x, s.z, SHIPS[s.c].hull > 700); if (l.onSink) l.onSink(s); }
function settle(l, a, b) {
  const h = (i) => hash2(a.id * 7 + b.id, (a.nth || 0) + (b.nth || 0), i), A = mightOf(a) * (0.6 + 0.8 * h(1)), B = mightOf(b) * (0.6 + 0.8 * h(2)), [w, o, W, O] = A >= B ? [a, b, A, B] : [b, a, B, A], q = Math.sqrt(O / W); w.hp = Math.max(0.12, w.hp - 0.45 * q); for (const s of [w, o]) { s.st = s.was === 'watch' ? 'watch' : 'sea'; s.t = 0; delete s.was; delete s.foe; }
  const fate = h(3), lost = realmOf(l, o); if (w.r === 'pirate' && fate > 0.2) { rob(l, w, o); return; } if (fate < (o.r === 'trade' ? 0.25 : 0.5)) { sink(l, o, w); return; } if (fate < (o.r === 'trade' ? 0.75 : 0.62)) { /* a prize */ const k = o.k; o.k = w.k; o.cul = w.cul; o.hp = 0.3; o.r = w.r === 'pirate' ? 'pirate' : 'trade'; o.calm = l.year + 12 * HOUR; l.tell('war', `The ${w.name} takes the ${o.name} of the ${lost} as a prize.`, o.x, o.z); if (l.onPrize) l.onPrize(w, o, k); if (!homeward(l, o)) scrap(l, o); return; } o.hp = Math.max(0.1, o.hp - 0.5); o.calm = w.calm = l.year + 10 * HOUR; /* it gets away */
}
// A merchant that is let go with an empty hold.
function rob(l, w, o) { const f = l.town(o.from), t = l.town(o.to); o.load = []; o.hp = Math.max(0.15, o.hp - 0.25); w.loot = Math.min(900, (w.loot || 0) + 60 + Math.round(SHIPS[o.c].hold * 4)); w.robbed = (w.robbed || 0) + 1; o.calm = w.calm = l.year + 14 * HOUR; for (const q of [f, t]) if (q) q.wealth = Math.max(0, q.wealth - 0.25); l.tell('war', `The ${w.name} of ${w.cap} robs the ${o.name} of the ${realmOf(l, o)}${f && t && f !== t ? ` between ${f.name} and ${t.name}` : ''}.`, o.x, o.z); if (l.onRob) l.onRob(w, o); if (!homeward(l, w)) scrap(l, w); }
// Ships of the navy and whoever they look for.
function encounters(l) {
  const live = l.live || NONE, L = shipsOf(l).filter((s) => !live.has(s.id)), H = L.filter((s) => (s.r === 'war' || s.r === 'pirate') && (s.st === 'sea' || s.st === 'watch') && !(s.calm > l.year) && s.hp > 0.2 && !s.mine); if (!H.length) return;
  for (const a of H) { if (a.st === 'fight') continue; const b = L.find((q) => q !== a && !q.mine && (q.st === 'sea' || q.st === 'watch') && !(q.calm > l.year) && Math.hypot(q.x - a.x, q.z - a.z) < SIGHT && hostile(l, a, q) && (a.r !== 'pirate' || q.r === 'trade')); if (b) meet(l, a, b); }
  /* an army on the water is at the mercy of every cannon, unless its own ships are near */ const land = l.land; for (const u of l.units.slice()) { if (u.kind !== 'army' || u.state === 'siege' || u.air || u.n < 1 || land.wet[land.cellOf(u.x, u.z)] !== 2) continue; const a = H.find((s) => s.r === 'war' && s.st !== 'fight' && l.atWar(s.k, u.k) && Math.hypot(s.x - u.x, s.z - u.z) < SIGHT * 1.3 && !(u.hit || []).includes(s.id)); if (!a) continue; const g = L.find((s) => s.r === 'war' && s.k === u.k && s.st !== 'port' && s.st !== 'fight' && Math.hypot(s.x - u.x, s.z - u.z) < SIGHT * 2); if (g) { meet(l, a, g); continue; } u.hit = [...(u.hit || []), a.id].slice(-6); const dead = u.n * clamp(0.08 + broadside(SHIPS[a.c]) / 2600, 0.08, 0.3); u.n -= dead; a.hp = Math.max(0.15, a.hp - 0.12); l.tell('battle', `The ${a.name} catches the army of ${u.name} on the water. ${Math.round(dead)} do not reach the shore.`, u.x, u.z); if (l.onBattle) l.onBattle(u.x, u.z, Math.round(dead)); if (u.n < 4) l._drop(u); }
}
// How long it stays in a harbour, and in how many hours it leaves.
const stayOf = (l, s) => (s.r === 'trade' ? 4 + 7 * hash2(s.id, s.nth || 0, 11) : l.enemies(s.k).length ? 4 + 8 * hash2(s.id, s.nth || 0, 12) : 7 + 12 * hash2(s.id, s.nth || 0, 13));
export const leavesIn = (l, s) => Math.max(0, stayOf(l, s) - s.t);
// ---- what goes on in dh hours. real: seconds the player waits meanwhile, 0 when nobody is watching
function move(l, s, dh, real) {
  if (s.mine || (l.live && l.live.has(s.id))) return; /* the player has the helm (captain.js), or is at it with them (duel.js) */ if (s.hp < 1 && s.st === 'port') s.hp = Math.min(1, s.hp + dh * 0.02); let left = dh; for (let i = 0; i < 40 && left > 1e-9 && shipsOf(l).includes(s); i++) {
    if (s.st === 'fight') { s.t += left; const q = byId(l, s.foe); if (!q || q.st !== 'fight' || q.foe !== s.id) { s.st = s.was === 'watch' ? 'watch' : 'sea'; s.t = 0; continue; } if (s.t >= FIGHT && s.id < q.id && !(real && (s.rt = (s.rt || 0) + real) < 4)) { s.rt = 0; settle(l, s, q); } return; }
    if (s.st === 'watch') { s.t += left; const t = l.town(s.to); if (!t || !l.atWar(s.k, t.k) || s.t > WATCH * (0.7 + 0.6 * hash2(s.id, s.nth || 0, 21)) || s.hp < 0.35) { if (!homeward(l, s)) scrap(l, s); return; } return; }
    if (s.st === 'lair') { s.hp = Math.min(1, s.hp + left * 0.03); const stay = restOf(s); if (left < stay - s.t) { s.t += left; return; } left -= Math.max(0, stay - s.t); s.t = 0; const p = prowl(l, s); if (!p) { s.nth = (s.nth || 0) + 1; if (!berthIn(l, s)) scrap(l, s); return; } off(l, s, 0, tidy(p), 'hunt'); continue; }
    if (s.st === 'port') {
      const t = l.town(s.from), stay = stayOf(l, s); if (!t || !port(l, t)) { const P = ports(l)[0]; if (!P) { scrap(l, s); return; } const o = ports(l).find((q) => q.t.k === s.k) || P; s.from = o.t.id; s.slot = -1; moor(l, s); return; } if (s.x === undefined) moor(l, s); if (left < stay - s.t) { s.t += left; return; } left -= Math.max(0, stay - s.t); s.t = 0; if (s.hp < 0.4 || (blockaded(l, t) && s.r === 'trade')) { s.nth = (s.nth || 0) + 1; continue; } if (!(s.r === 'trade' ? trade(l, s, t) : cruise(l, s, t))) { s.nth = (s.nth || 0) + 1; s.idle = (s.idle || 0) + 1; return; } s.idle = 0; continue;
    }
    const v = paceOf(s), L = lenOf(s), go = Math.min(v * left, real ? Math.max(L / 6, 1.6) * real : 1e9); if (s.gone + go < L) { s.gone += go; place(s); return; } left -= Math.max(0, L - s.gone) / v; s.gone = L; place(s); arrive(l, s, l.year - left * HOUR); if (real) return;
  }
}
export function sail(l, dh, real = 0) { const L = shipsOf(l); if (!L.length) return; const war = L.some((s) => s.r !== 'trade'); let left = dh; while (left > 1e-9) { const d = war ? Math.min(left, 0.6) : left; for (const s of L.slice()) if (L.includes(s)) move(l, s, d, real * d / dh); if (war) encounters(l); left -= d; } }
// ---- once a month: shipyards
export const merchantsOf = (l, t) => { const e = eraOf(l, t); return e < SAILS || !trades(l, t) || !port(l, t) ? 0 : t.pop < 24 ? 0 : 1 + (t.pop > 90 ? 1 : 0) + (t.pop > 190 ? 1 : 0); };
function launch(l, t, r, c) { const k = l.realm(t.k), b = port(l, t), n = l.id(), name = shipName(hash2(n, t.seed, 1), hash2(n, t.seed, 2), t.name), s = { id: n, c, r, k: k.id, cul: t.cul, name, cap: personName(t.cul, new Rng(n * 131 + t.seed)), hp: 1, x: b.x, z: b.z, yaw: b.r, from: t.id, to: 0, slot: -1, st: 'port', t: 0, path: null, gone: 0, nth: 0, y0: l.year, prev: 0 }; l.ships.push(s); moor(l, s); return s; }
const pick = (l, t, r, e, n) => { const C = builtIn(e, r === 'war' ? 'war' : 'trade').filter((c) => SHIPS[c].era === e || n > 0.75), h = hash2(t.seed, l.months, 77); if (e < STEAM) return r === 'war' ? (h < 0.3 ? 'sloop' : h < 0.75 ? 'brig' : 'galleon') : h < 0.42 ? 'sloop' : h < 0.84 || t.pop < 80 ? 'brig' : 'galleon'; if (r === 'war') return e < MODERN ? 'ironclad' : h < 0.55 ? 'patrol' : 'destroyer'; return C[Math.floor(h * C.length)] || (e < MODERN ? 'steamer' : 'freighter'); };
export function commission(l) {
  const L = shipsOf(l); for (const t of l.towns) if (t.b) for (const b of t.b) if (b.t === 'dock' && b.p >= 1 && b.q === undefined && b.l >= SAILS) { b.q = seaSide(l, t, b) ? 1 : 0; if (b.q) t.v++; }
  for (const s of L.slice()) { if (s.mine || s.r === 'pirate' || (l.live && l.live.has(s.id))) continue; const t = l.town(s.from), k = l.realm(s.k); if (!k) { if (!t) { scrap(l, s); continue; } s.k = t.k; s.cul = t.cul; if (s.r === 'war' && !l.realm(s.k)) s.r = 'trade'; } const e = (l.realm(s.k) || { era: 0 }).era; if (s.st === 'port' && s.r !== 'pirate' && (s.idle > 5 || SHIPS[s.c].era < e - 1 || (SHIPS[s.c].era < e && hash2(s.id, l.months, 5) < 0.12))) scrap(l, s); }
  if (!l.realms.some((k) => k.era >= SAILS)) return; const P = ports(l).filter((q) => eraOf(l, q.t) >= SAILS && trades(l, q.t)), S = seaOf(l); let n = L.filter((s) => s.r === 'trade' && !s.mine).length; /* how many lie in the same sea */ const alone = (q) => { const g = gateOf(l, q.b); return g < 0 || !P.some((o) => o !== q && S.of[gateOf(l, o.b)] === S.of[g]); };
  for (const q of P.slice().sort((a, b) => hash2(l.months, a.t.id, 3) - hash2(l.months, b.t.id, 3))) { if (n >= MOST) break; if (alone(q) || L.filter((s) => s.r === 'trade' && !s.mine && (s.home === q.t.id || (s.home === undefined && s.from === q.t.id))).length >= merchantsOf(l, q.t)) continue; const s = launch(l, q.t, 'trade', pick(l, q.t, 'trade', eraOf(l, q.t), hash2(l.months, q.t.id, 4))); s.home = q.t.id; if (++n && hash2(l.months, 5, 5) < 0.6) break; }
  for (const k of l.realms) { if (k.era < SAILS) continue; const own = P.filter((q) => q.t.k === k.id && !alone(q)); if (!own.length) continue; const foes = P.some((q) => l.atWar(k.id, q.t.k)), want = Math.min(4, (own.length > 2 ? 2 : 1) + (foes ? 1 + (k.era >= STEAM ? 1 : 0) : 0)); if (L.filter((s) => s.r === 'war' && s.k === k.id).length >= want || hash2(k.id, l.months, 8) > (foes ? 0.5 : 0.16)) continue; const q = own.sort((a, b) => b.t.pop - a.t.pop)[0]; launch(l, q.t, 'war', pick(l, q.t, 'war', k.era, 0)); }
  brood(l); for (const t of l.towns) if (blockaded(l, t)) { t.wealth *= 0.97; t.loyal = Math.max(0, t.loyal - 0.01); }
}
const seaSide = (l, t, b) => port(l, t) === b;
// Why a ship lies or sails, in a few words: for the map and for whoever asks on the quay.
export function wayWords(l, s) { const t = l.town(s.to), f = l.town(s.from); if (s.st === 'fight') { const q = byId(l, s.foe); return q ? `In a fight with the ${q.name}.` : 'In a fight.'; } if (s.st === 'watch') return t ? `Lies before the harbour of ${t.name} and lets nobody through.` : 'Keeps watch.'; if (s.st === 'port') return f ? `In the harbour of ${f.name}.` : 'At anchor.'; if (s.st === 'lair') return 'In its cove, wherever that is.'; if (s.r === 'pirate') return 'Looks for somebody to rob.'; if (s.aim === 'watch') return t ? `On its way to ${t.name}, and not to trade.` : 'On the hunt.'; if (s.aim === 'cruise') return f ? `Cruises off ${f.name}.` : 'Cruises.'; return f && t && f !== t ? `From ${f.name} to ${t.name}.` : t ? `Bound for ${t.name}.` : 'At sea.'; }
// ---- out of a saved world
export function mendFleet(l) {
  l.ships = (Array.isArray(l.ships) ? l.ships : []).filter((s) => s && SHIPS[s.c] && fin(s.id) && fin(s.x) && fin(s.z) && typeof s.name === 'string'); for (const s of l.ships) { s.hp = clamp(fin(s.hp) ? s.hp : 1, 0.05, 1); s.nth = fin(s.nth) ? s.nth : 0; s.t = fin(s.t) ? Math.max(0, s.t) : 0; s.yaw = fin(s.yaw) ? s.yaw : 0; s.gone = fin(s.gone) ? Math.max(0, s.gone) : 0; s.r = ['trade', 'war', 'pirate', 'own'].includes(s.r) ? s.r : 'trade'; if (!(Array.isArray(s.path) && s.path.length >= 4 && s.path.every(fin))) { s.path = null; if (s.st !== 'port' && s.st !== 'lair' && !s.mine) { s.st = s.r === 'pirate' ? 'lair' : 'port'; s.slot = -1; } } if (!['port', 'sea', 'watch', 'fight', 'lair'].includes(s.st)) s.st = 'port'; if (s.r === 'pirate' && s.st !== 'sea') s.st = 'lair'; if (s.sea0) { /* saved in the middle of a fight */ for (const k of ['sea0', 'go', 'sails', 'turns', 'lean', 'guns', 'struck', 'plan', 'mood', 'aimed']) delete s[k]; } if (s.load !== undefined && !(Array.isArray(s.load) && s.load.every((q) => Array.isArray(q) && typeof q[0] === 'string' && fin(q[1])))) delete s.load; }
  l.wrecks = (Array.isArray(l.wrecks) ? l.wrecks : []).filter((q) => q && SHIPS[q.c] && fin(q.x) && fin(q.z)).slice(-WRECKS); for (const q of l.wrecks) { if (!Array.isArray(q.left)) q.left = []; q.left = q.left.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && e[1] > 0); q.gold = fin(q.gold) ? Math.max(0, q.gold) : 0; }
}
