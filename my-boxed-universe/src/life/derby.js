// The runs of the Hyrans. In summer and in autumn, in the afternoon, the men of a village run to a bell and back, ninety
// metres each way. The women watch. Afterwards each of them who has seen something she likes brings him a present, and it is
// not always the fastest who gets one. Now and then two of them stay together. The rules come first, and they hold whether
// anybody looks or not; what one sees of it (Derby) follows them to the metre.
//   t.run: { d: the day it was held, w: [who won, name], g: [[woman, man or -1 for the player, what]] }, t.pairs: [[woman, man, name, name]]
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { raceOf } from './races.js';
import { dweller } from './people.js';
import { standing } from './honour.js';
import { solidsOf } from '../build/foot.js';
import { CULTURES } from './names.js';
import { DAYS, LONG } from './calendar.js';
export const SEASONS = [1, 2], OPEN = 13.5, START = 15, DONE = 17.5, LEN = 90, FIELD = 6, COUPLES = 3, GIFTS = ['garland', 'garland', 'biscuits', 'cake', 'scarf', 'comb', 'rolls', 'honey', 'cup'];
const key = (t, i) => `t${t.id}.${i}`, face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// ---- the rules. One run in each of these seasons, always on its first day.
// The hour of three in the afternoon says which season a day belongs to.
export const dayOf = (l) => Math.floor(l.year * DAYS + (START - (l.clock ? l.clock() : START)) / 24 + 1e-6), runDay = (d) => { const q = ((d % DAYS) + DAYS) % DAYS; return SEASONS.includes(Math.floor(q / LONG)) && q % LONG === 0; };
export const holds = (t) => !!raceOf(t.cul).derby && t.pop >= 12 && !t.trek && !(t.camp && t.camp.down) && !t.sick;
// What goes on at the track at this hour: '', 'gather', 'run' or 'after'
export function phaseOf(l, t, hour) { const d = dayOf(l); if (!holds(t) || !runDay(d) || hour < OPEN || hour >= DONE || l.units.some((u) => u.state === 'siege' && u.to === t.id)) return ''; return t.run && t.run.d === d ? 'after' : hour < START ? 'gather' : 'run'; }
// Those who live there and are seen in the street. sex: 0 the men who run, 1 the women who look on
function folk(l, t, sex, d, most) { const n = Math.min(Math.ceil(t.pop * 0.5), 30), o = []; for (let i = 0; i < n; i++) { if (l.absent && l.absent(key(t, i))) continue; const w = dweller(l, t, i); if (w.sex === sex && raceOf(w.cul).derby && w.age >= 14 && w.age <= 64) o.push([hash2(t.seed ^ (d * 131), i, 11) + (w.age < 16 || w.age > 48 ? 1 : 0) /* only when there are not enough others */, i, w]); } return o.sort((a, b) => a[0] - b[0]).filter((q, n) => q[0] < 1 || n < 3).slice(0, most).map(([, i, w]) => ({ i, key: key(t, i), name: w.name, age: w.age, who: w })); }
// Metres a second: what somebody is born with, and what kind of day it is.
export const paceOf = (t, q, d) => 10.5 + 2.6 * hash2(t.seed, q.i, 31) + 0.8 * (hash2(t.seed ^ d, q.i, 13) - 0.5) - Math.max(0, q.age - 32) * 0.08;
export const TURN = 0.45, timeOf = (v) => 2 * LEN / v + 0.4 + TURN;
// How far along somebody with this pace is, T seconds after the start: 0 at the gate, LEN at the bell, 2 LEN back again
export function gone(v, T) { const e = Math.max(0, T - 0.4 * (1 - Math.exp(-T / 0.4))), s = v * e; return Math.min(2 * LEN, s <= LEN ? s : Math.max(LEN, s - v * TURN)); }
export function fieldOf(l, t, d = dayOf(l)) { return folk(l, t, 0, d, FIELD).map((q) => { const v = paceOf(t, q, d); return { ...q, v, T: timeOf(v) }; }); }
// Runs it. me: { T: seconds, or 0 when they never came back, like: how much each woman likes the player (key) => -100..100 } Returns { order, gifts, pairs: new ones }
export function hold(l, t, d = dayOf(l), me = null) {
  const F = fieldOf(l, t, d), order = [...F, ...(me && me.T ? [{ i: -1, key: 'me', name: me.name, T: me.T }] : [])].sort((a, b) => a.T - b.T || a.i - b.i), W = folk(l, t, 1, d, 9), gifts = [], pairs = [], P = (t.pairs = cleanPairs(t.pairs).filter(([a, b, m, n]) => dweller(l, t, a).name === m && dweller(l, t, b).name === n)), taken = new Set(P.flatMap(([a, b]) => [a, b]));
  if (order.length < 2) { t.run = { d, w: null, g: [] }; return { order, gifts, pairs }; }
  for (const w of W) {
    const own = P.find((p) => p[0] === w.i); let best = null; order.forEach((q, place) => { if (q.i >= 0 && ((taken.has(q.i) && !(own && own[1] === q.i)))) return; const v = own ? (own[1] === q.i ? 9 : -9) : (q.i < 0 ? 0.85 + clamp(me.like ? me.like(w.key) : 0, -60, 90) / 60 : 1.15 * hash2(t.seed ^ 0x3a7, w.i * 53 + 7, q.i)) + 0.75 * hash2(t.seed ^ (d * 77), w.i, q.i + 2) + 0.4 * (1 - place / order.length); if (!best || v > best[0]) best = [v, q, place]; });
    if (!best || best[0] < 1.02) continue; const q = best[1], what = GIFTS[Math.floor(hash2(t.seed ^ d, w.i, 5) * GIFTS.length)]; gifts.push([w.i, q.i, what]); if (q.i >= 0 && !own && !taken.has(w.i) && !taken.has(q.i) && P.length < COUPLES && best[0] > 1.5 && hash2(t.seed ^ (d * 5), w.i, q.i) < 0.45) { P.push([w.i, q.i, w.name, q.name]); taken.add(w.i); taken.add(q.i); pairs.push([w.name, q.name]); }
  }
  t.run = { d, w: [order[0].i, order[0].name], g: gifts }; return { order, gifts, pairs };
}
// Whom somebody has been seen with since a run: a name, or ''
export function partnerOf(t, i, name) { const p = (t.pairs || []).find((q) => (q[0] === i && q[2] === name) || (q[1] === i && q[3] === name)); return p ? (p[0] === i ? p[3] : p[2]) : ''; }
// What nobody saw has happened all the same. Once a month.
export function unseen(l) { const now = dayOf(l); let d = now - 1; while (!runDay(d)) d--; for (const t of l.towns) if (holds(t) && (t.run ? t.run.d < d : (t.born || 0) * DAYS < d - 1)) hold(l, t, d); }
const whole = Number.isInteger, cleanPairs = (P) => (Array.isArray(P) ? P : []).filter((p) => Array.isArray(p) && whole(p[0]) && whole(p[1]) && typeof p[2] === 'string' && typeof p[3] === 'string').slice(0, COUPLES);
export function mendRuns(l) { for (const t of l.towns) { if (t.pairs !== undefined) t.pairs = cleanPairs(t.pairs); const r = t.run; if (r === undefined) continue; if (!r || typeof r !== 'object' || !whole(r.d)) { delete t.run; continue; } t.run = { d: r.d, w: Array.isArray(r.w) && whole(r.w[0]) && typeof r.w[1] === 'string' ? [r.w[0], r.w[1].slice(0, 40)] : null, g: (Array.isArray(r.g) ? r.g : []).filter((g) => Array.isArray(g) && whole(g[0]) && whole(g[1]) && GIFTS.includes(g[2])).slice(0, 8).map((g) => g.slice(0, 3)) }; } }
// ---- the track: ninety metres of even, dry, open ground beside the village. trees(x, z, r) -> [[x, z]]
// Returns { x, z: the gate, f: [x, z] the way to the bell } or null. Where trees stand is only known near the eye, so that
// what has been found with them stays what it is.
const kept = new WeakMap();
export function trackOf(l, t, trees = null, clutter = null) {
  if (!holds(t) || !t.b) return null; const id = `${t.x}|${t.z}|${t.wall ? t.wall[0] : 0}`, c = kept.get(t); if (c && c.id === id && c.v === t.v && (c.wood || !trees)) return c.o; const w = l.w, lim = w.inner - 8, S = standing(t).filter((b) => b.p > -1), solids = S.flatMap((b) => solidsOf(b, t.seed, CULTURES[t.cul].style)); let r0 = 24; for (const b of S) r0 = Math.max(r0, Math.min(90, Math.hypot(b.x - t.x, b.z - t.z) - (t.wall ? 0 : 14))); if (t.wall) r0 = t.wall[0] + 9;
  const fields = t.plan ? t.plan.plots.slice(0, l.fields(t) + 1) : [], cost = (x, z, fx, fz, top, rough = 0) => { let v = 0, was = null, lo = 1e9, hi = -1e9; for (let s = -5; s <= LEN + 5; s += 5) for (const e of [0, -3.4, 3.4]) { const X = x + fx * s - fz * e, Z = z + fz * s + fx * e; if (Math.abs(X) > lim || Math.abs(Z) > lim) return 1e9; const q = w.sample(X, Z, 1), h = q.h; if (h < q.water + 0.35 || w.open(X, Z)) return 1e9; if (e === 0) { if ((!rough && (w.open(X - fz * 9, Z + fx * 9) || w.open(X + fz * 9, Z - fx * 9))) || (w.deep && (s === -5 || s === 45 || s === LEN + 5) && w.deep.gate(X, Z, 15))) return 1e9; /* nobody runs into a hole */ if (was !== null && Math.abs(h - was) > 1.5 + rough) return 1e9; if (was !== null) v += Math.abs(h - was) * 0.9; was = h; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (v > top) return 1e9; for (const o of solids) if (Math.hypot(o.x - X, o.z - Z) < (o.r === undefined ? Math.hypot(o.hx, o.hz) : o.r) + 1.6) return 1e9; for (const p of fields) if (Math.hypot(t.x + p[0] - X, t.z + p[1] - Z) < 9) v += 1.2; } if (hi - lo > 9 + rough * 7) return 1e9; v += (hi - lo) * 0.4; if (trees) for (let s = 4; s < LEN; s += 9) for (const q of trees(x + fx * s, z + fz * s, 6)) if (Math.abs((q[0] - x) * -fz + (q[1] - z) * fx) < 4.2) v += 2.4; if (clutter && v < top) for (let s = -3; s < LEN; s += 7) if (clutter(x + fx * s, z + fz * s, 2.6)) v += 0.9; return v; };
  // The one of last time, if it is still free; else the best there is.
  if (c && c.id === id && c.o && (c.wood || !trees) && cost(c.o.x, c.o.z, ...c.o.f, 1e8, 1) < 1e8) { c.v = t.v; return c.o; } let best = null; for (const rough of [0, 1]) { if (best) break; /* over a hill rather than not at all */ let top = 60 + rough * 40; for (let d = r0; d <= r0 + 60 + rough * 30 && top > 4 + (d - r0) * 0.08; d += 7) for (let i = 0; i < 20; i++) { const a = hash2(t.seed, 5, 41) * 6.283 + i / 20 * 6.283, mx = t.x + Math.cos(a) * d, mz = t.z + Math.sin(a) * d; for (const o of [1.571, -1.571, 1.1, -1.1, 0]) { const fx = Math.cos(a + o), fz = Math.sin(a + o), k = o ? LEN * 0.36 : 0, x = mx - fx * k, z = mz - fz * k, v = cost(x, z, fx, fz, top, rough) + (d - r0) * 0.08 + (o ? 0 : 2); if (v < top) { top = v; best = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, f: [fx, fz] }; } } } }
  kept.set(t, { id, v: t.v, o: best, wood: !!trees }); return best;
}
// Where it is, as far as anybody has looked: null when there is none, undefined when nobody has.
export function trackAt(t) { const c = kept.get(t); return c && c.wood && c.id === `${t.x}|${t.z}|${t.wall ? t.wall[0] : 0}` ? c.o : undefined; }
// A place at the track: s metres from the gate towards the bell, e metres to the side.
export const along = (R, s, e = 0) => [R.x + R.f[0] * s - R.f[1] * e, R.z + R.f[1] * s + R.f[0] * e];
// ---- what one sees of it
// What stands there: the gate, the bell on its frame, stakes on both sides that carry pennants on the day itself.
const WIDE = 4.6; const setting = (R, w) => { if (R.set) return R.set; const L = [], yaw = Math.atan2(R.f[0], R.f[1]), put = (k, s, e, o = {}) => { const [x, z] = along(R, s, e); L.push({ k, x, z, y: w.sample(x, z, 1).h, yaw, out: 1, ...o }); }; for (const e of [-WIDE, WIDE]) { put('RUNPOST', 0, e, { solid: [0.16, 3.4] }); for (let s = 15; s < LEN - 5; s += 15) put('RUNSTAKE', s, e, { flag: 1 }); } const A = L[0], B = L.find((q) => q.k === 'RUNPOST' && q !== A); L.push({ k: 'RUNROPE', x: R.x, z: R.z, y: (A.y + B.y) / 2, yaw: Math.atan2(-R.f[1], R.f[0]), out: 1, tilt: Math.atan2(A.y - B.y, WIDE * 2) /* it hangs from post to post, however the ground lies */ }); put('RUNBELL', LEN + 1.6, 0.2, { bell: 1 }); for (const s of [-1.05, 1.05]) { const [x, z] = along(R, LEN + 1.6, 0.2 + s); L.push({ x, z, y: w.sample(x, z, 1).h, solid: [0.14, 2.7] }); } return (R.set = L); };
const FAR = 190; // whoever stands at the bell is still at the track, however few people a device shows
export class Derby {
  constructor(c) { this.c = c; this.on = new Map(); this.tracks = new Map(); /* town -> where, once one is near enough to see it */ this.seen = new Map(); this.says = null; /* (what, town, state) */ this.mine = null; /* the player, when they run: { t: town, T: seconds, like } (mortal/runner.js) */ }
  clear() { this.on.clear(); this.tracks.clear(); this.seen.clear(); this.mine = null; }
  of(t) { return (t && this.on.get(t.id)) || null; }
  // Every frame, before anybody moves.
  update(dt) {
    const c = this.c, l = c.life; for (const [id, S] of this.on) if (!l.towns.includes(S.t) || !phaseOf(l, S.t, c.hour) || S.d !== dayOf(l) || Math.hypot(S.t.x - c.cx, S.t.z - c.cz) > c.near + 70) { if (S.state === 'run' && S.d === dayOf(l)) this._end(S); this.on.delete(id); this._free(S); }
    if ((this.wait = (this.wait || 0) - dt) <= 0) { this.wait = 0.8; for (const t of l.towns) { if (!t.b || !raceOf(t.cul).derby) continue; if (Math.hypot(t.x - c.cx, t.z - c.cz) > Math.max(c.near, FAR)) { this.seen.delete(t.id); this.tracks.delete(t.id); continue; } const n = (this.seen.get(t.id) || 0) + 1; this.seen.set(t.id, n); if (n < 4 /* the woods have to grow first */) continue; const R = (this.on.get(t.id) || {}).R || trackOf(l, t, c.env.trees, c.env.clutter); if (R) this.tracks.set(t.id, R); else this.tracks.delete(t.id); if (this.on.has(t.id) || !R) continue; const ph = phaseOf(l, t, c.hour); if (!ph) continue; const field = fieldOf(l, t); if (field.length < (c.me ? 1 : 2)) continue; /* nobody runs alone */ const S = { t, d: dayOf(l), R, state: ph === 'after' ? 'after' : 'gather', T: 0, t0: ph === 'run' ? 9 : 0, field, gifts: ph === 'after' ? t.run.g.map((g) => ({ w: g[0], m: g[1], what: g[2], done: true })) : [], order: [] }; this.on.set(t.id, S); if (ph === 'gather') this._tell('gather', S); for (const a of c.list) if (a.town === t && !a.gone && !a.dead) a.wait = Math.min(a.wait, 1 + c.rnd() * 5); } }
    for (const S of this.on.values()) this._run(S, dt);
  }
  _free(S) { for (const a of this.c.list) if (a.town === S.t && a.track) { a.track = 0; a.there = false; if (!a.gone && !a.dead) this.c._plan(a); } }
  // The things of all tracks near by (mortal/stead.js). c: the colour of the realm
  things(near, l, colour) { for (const [id, R] of this.tracks) { if (!near(R, 260)) continue; const t = this.c.life.town(id), S = this.on.get(id), c = t && colour(t); for (const q of setting(R, this.c.life.w)) if (q.k) l.push(q.flag && S ? { ...q, k: 'RUNFLAG', c } : q.bell ? { ...q, k: S && S.rung > 0 ? 'RUNBELL2' : 'RUNBELL', yaw: q.yaw, c } : { ...q, c }); if (S) for (const g of S.gifts) if (g.by && !g.done && !g.taken && !g.by.gone) { const a = g.by, f = [-Math.sin(a.yaw), Math.cos(a.yaw)]; l.push({ k: g.what === 'garland' ? 'WREATH' : 'PRESENT', x: a.x + f[0] * 0.46, z: a.z + f[1] * 0.46, y: a.y + (a.act === 'offer' ? 1.33 : 1.16), yaw: a.yaw, out: 1 }); } } }
  blocks(x, z, o) { for (const R of this.tracks.values()) if (Math.hypot(R.x - x, R.z - z) < LEN + 20) for (const q of setting(R, this.c.life.w)) if (q.solid && Math.hypot(q.x - x, q.z - z) < 14) o.push({ x: q.x, z: q.z, r: q.solid[0], top: q.y + q.solid[1], low: q.y - 1, id: q }); }
  _bell(S) { S.rung = 0.5; this._tell('bell', S); }
  _tell(k, S) { if (this.says) this.says(k, S.t, S); }
  // Somebody has asked them to begin.
  call(S, secs = 7) { if (S.state === 'gather') { S.state = 'set'; S.T = -secs; this._tell('set', S); for (const q of S.field) { const a = this.c.byKey.get(q.key); if (a) { a.track = 0; a.there = false; a.hide = false; this.c._plan(a); } } } }
  _run(S, dt) {
    const c = this.c; if (S.t0 > 0) S.t0 -= dt; if (S.state === 'gather') { if (c.hour >= START && !(S.t0 > 0)) this.call(S); return; } if (S.state === 'after') { this._gifts(S, dt); return; } const was = S.T; S.T += dt; if (S.state === 'set') { for (const n of [3, 2, 1]) if (was < -n && S.T >= -n) this._tell(n, S); if (S.T >= 0) { S.state = 'run'; this._tell('go', S); } return; }
    const slow = Math.max(1, ...S.field.map((q) => q.T)), me = this.mine && this.mine.t === S.t ? this.mine : null; S.rung = Math.max(0, (S.rung || 0) - dt); for (const q of S.field) { const b = LEN / q.v + 0.4; if (was < b && S.T >= b) this._bell(S); if (was < q.T && S.T >= q.T) { S.order.push(q); if (S.order.length === 1 && !(me && me.T)) this._tell('first', S); } } if (S.T > slow + 1.5 && (!me || me.T || S.T > slow + 12)) this._end(S);
  }
  _end(S) { const l = this.c.life, me = this.mine && this.mine.t === S.t ? this.mine : null, r = hold(l, S.t, S.d, me); S.state = 'after'; S.T = 0; S.order = r.order; S.gifts = r.gifts.map(([w, m, what], i) => ({ w, m, what, first: !!r.order[0] && r.order[0].i === m, at: 2 + i * 2.6 })); this.mine = null; for (const [a, b] of r.pairs) l.tell('town', `${a} and ${b} of ${S.t.name} have been seen sitting very close together since the run.`, S.t.x, S.t.z); this._tell('done', S); for (const a of this.c.list) if (a.town === S.t && a.track) { a.track = 0; a.there = false; } }
  // ---- somebody of the village decides what to do next (crowd.js). Returns true when it is about the run.
  plan(a) {
    const c = this.c, S = this.of(a.town); if (!S) return this._pair(a); if (a.city || a.az || a.fear > 0) return false; const r = c.rnd, R = S.R, k = S.field.findIndex((q) => q.key === a.key); if (a.job === 'guard' && a.i % 2) return false; a.carry = a.fighting = false;
    if (k >= 0 && S.state !== 'after') { const [x, z] = along(R, S.state === 'gather' && r() < 0.6 ? -4 - r() * 5 : -1.2, (k - (S.field.length - 1) / 2) * 1.15); a.track = 1; a.hurry = true; c._go(a, x, z, S.state === 'gather' ? ['talk', '', 'gather'][Math.floor(r() * 3)] : '', S.state === 'gather' ? 4 + r() * 6 : 1.5, face(R.f[0], R.f[1])); return true; }
    if (!a.track && r() > (S.state === 'gather' ? 0.75 : 0.9)) return false; /* somebody has to look after the soup */ const s = 2 + hash2(S.t.seed, a.i % 97, 3) * 34, e = (hash2(S.t.seed, a.i, 4) < 0.5 ? -1 : 1) * (5 + hash2(S.t.seed, a.i, 6) * 3), [x, z] = along(R, s, e), g = c.env.ground(x, z); if (g.water > g.h - 0.2) return false; a.track = 1; a.hurry = r() < 0.4; const act = S.state === 'run' ? 'cheer' : S.state === 'after' ? (r() < 0.45 ? 'talk' : r() < 0.6 ? 'cheer' : 'dance') : r() < 0.5 ? 'talk' : r() < 0.4 ? 'sit' : ''; c._go(a, x, z, act, 5 + r() * 8, face(-R.f[1] * -Math.sign(e), R.f[0] * -Math.sign(e))); return true;
  }
  // In the evening those who found each other sit by the fire, side by side.
  _pair(a) { const t = a.town, P = t && t.pairs, h = this.c.hour; if (!P || !P.length || h < 17.8 || h > 21 || !holds(t) || this.c.rnd() < 0.3) return false; const n = P.findIndex((p) => p[0] === a.i || p[1] === a.i); if (n < 0) return false; const p = P[n], me = p[0] === a.i ? 0 : 1; if (a.who.name !== p[2 + me]) return false; const q = n * 0.9 + 0.5 + me * 0.24, x = t.x + Math.cos(q) * 3.4, z = t.z + Math.sin(q) * 3.4; this.c._go(a, x, z, this.c.rnd() < 0.7 ? 'sit' : 'dance', 16 + this.c.rnd() * 16, face(t.x - x, t.z - z)); return true; }
  // ---- how they move while it goes on. Returns true when the body has been moved.
  act(a, dt) {
    const S = this.of(a.town); if (!S || a.fear > 0 || a.hate > 0) return false; const c = this.c, k = S.field.findIndex((q) => q.key === a.key); if (a.gift) return this._bring(S, a, a.gift, dt); if (k < 0) { if (S.state === 'run' && a.there && a.track && a.act !== 'cheer') { a.act = 'cheer'; a.a = 0; } return false; } if (S.state !== 'run') return false;
    const q = S.field[k], s = gone(q.v, S.T), back = s > LEN, p = back ? 2 * LEN - s : s, e = (k - (S.field.length - 1) / 2) * 1.15, over = s >= 2 * LEN ? Math.min(7, (S.T - q.T) * 5) : 0, [x, z] = along(S.R, p - over, back ? e + 0.4 : e); if (over >= 7) { if (a.act !== 'gather' && a.act !== 'cheer') { a.act = S.order[0] === q ? 'cheer' : 'gather'; a.a = 0; } a.a += dt; a.sp = 0; a.run = 0; a.turnTo = face(...S.R.f); c._stand(a, dt); return true; }
    const d0 = Math.hypot(a.x - x, a.z - z); if (d0 > 9) a.hx = 1e9; const slip = d0 > 0.7 ? Math.min(1, dt * 4) : 1; const v = over ? 5 * (1 - over / 7) + 1 : q.v, d = Math.hypot(x - a.x, z - a.z); a.hide = false; a.act = ''; a.route = null; a.there = false; a.x += (x - a.x) * slip; a.z += (z - a.z) * slip; a.sp = S.T > 0.05 ? Math.min(q.v, v) * Math.min(1, S.T * 1.6) : 0; a.run += ((a.sp > 2.4 ? 1 : 0) - a.run) * Math.min(1, dt * 8); const dir = back ? -1 : 1; a.yaw += wrap(face(S.R.f[0] * dir, S.R.f[1] * dir) - a.yaw) * Math.min(1, dt * 12); a.ph = (a.ph + Math.min(d, a.sp * dt * 1.5) / 2.9) % 1; a.a += dt; c._floor(a, dt); return true;
  }
  // ---- afterwards
  _gifts(S, dt) { S.T += dt; for (const g of S.gifts) { if (g.done || g.by || S.T < g.at) continue; const a = this.c.byKey.get(key(S.t, g.w)); if (!a || a.dead || a.gone || a.hate > 0) { g.done = true; continue; } if (g.m >= 0 && !this.c.byKey.get(key(S.t, g.m))) { g.done = true; continue; } g.by = a; a.gift = g; a.hide = false; g.t = 0; } }
  _to(S, g) { if (g.m < 0) return this.c.fight.me; const b = this.c.byKey.get(key(S.t, g.m)); return b && !b.dead && !b.gone ? b : null; }
  // She goes to him, holds it out, and he takes it. The player has to take it (mortal/runner.js); she does not wait for ever.
  _bring(S, a, g, dt) {
    const c = this.c, b = this._to(S, g), end = () => { a.gift = null; g.done = true; a.there = false; a.carry = false; a.wait = 0; c._plan(a); }; g.t += dt; if (!b || S.state !== 'after' || g.t > 55) { end(); return false; } const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 1.5) { g.near = false; a.act = 'carry'; c._walk(a, b.x, b.z, d > 6 ? 3 : 1.5, dt); return true; }
    if (!g.near) { g.near = true; g.since = g.t; a.a = 0; } a.act = 'offer'; a.a += dt; a.turnTo = face(b.x - a.x, b.z - a.z); c._stand(a, dt); if (g.m < 0) { if (g.taken) end(); return true; } b.turnTo = face(a.x - b.x, a.z - b.z); if (g.t - g.since > 2.6) { b.act = 'cheer'; b.a = 0; b.there = true; b.wait = 4; if (g.what === 'garland') { b.wreath = true; b.dk = ''; } end(); } else { b.there = true; b.wait = Math.max(b.wait, 1.5); b.act = 'talk'; } return true;
  }
}
