// Everything that is on its way in the new ages: trains, cars, ships and planes. Nothing of it is stored. Where something is
// follows from the clock, so that it is still there when one looks again, and a passenger gets off where the train stops.
import { hash2, hashInt } from '../core/rng.js';
import { clamp, lerp } from '../core/noise.js';
import { K } from '../build/kinds.js';
import { solidsOf, gapTo } from '../build/foot.js';
import { standing } from './honour.js';
import { BANNERS, CULTURES } from './names.js';
import { STEAM, MODERN } from './eras.js';
import { rails } from './races.js';
import { STRIP } from './district.js';
import { Shipping, routes, routesKey } from './shipping.js';
import { railLine, along, served } from './rails.js';
import { driven, freeOf } from './couriers.js';
import { mewsOf, stallOf } from './mews.js';
import { carOf } from './posting.js';
const TAU = Math.PI * 2, face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const PAINTWORK = [[186, 52, 44], [46, 88, 140], [232, 228, 216], [58, 62, 70], [214, 166, 60], [84, 128, 92], [150, 160, 170], [120, 60, 96]];
export const STOP = 16, EASE = 9, COUPLED = 9.1; // seconds at a station, seconds to get going, metres from car to car
// How far along its run something is after u seconds of a run of T seconds, 0..1: slow at both ends.
export const eased = (u, T, e = EASE) => { e = Math.min(e, T / 2.2); const v = 1 / (T - e); return u <= 0 ? 0 : u >= T ? 1 : u < e ? v * u * u / (2 * e) : u > T - e ? 1 - v * (T - u) ** 2 / (2 * e) : v * (u - e / 2); };
// A list of points [x, z] or [x, y, z] with the length up to each.
class Way { constructor(p) { this.p = p; this.s = [0]; const n = p[0].length; for (let i = 1; i < p.length; i++) { let d = 0; for (let k = 0; k < n; k++) d += (p[i][k] - p[i - 1][k]) ** 2; this.s.push(this.s[i - 1] + Math.sqrt(d)); } this.len = this.s[p.length - 1]; } at(d) { const s = this.s; let a = 0, b = s.length - 2; d = clamp(d, 0, this.len); while (a < b) { const m = (a + b + 1) >> 1; if (s[m] <= d) a = m; else b = m - 1; } const f = (d - s[a]) / (s[a + 1] - s[a] || 1), A = this.p[a], B = this.p[a + 1]; return [A.map((v, i) => v + (B[i] - v) * f), B.map((v, i) => v - A[i])]; } }
export const building = (t, q) => (t.b ? t.b.find((b) => b.t === q && b.p >= 1) || null : null);
export class Traffic {
  constructor(life) { this.life = life; this.t = 0; this.ways = new Map(); this.list = []; this.asked = 0; this.gone = new Set(); this.cx = this.cz = 0; this.own = []; this.lanes = []; this.mail = []; this.sea = new Shipping(life); this.hour = 12; this.was = 0; }
  // How far a point is from the viewer, over the seam of a round world if that is shorter.
  _d(x, z) { const w = this.life.w; return Math.hypot(w.way(this.cx, x), w.way(this.cz, z)); }
  tick(dt) { this.t += dt; }
  // ---- trains
  // Where the train of a line is: { L, s, dir, u, T, cars, len }. dir 0: it stands at a platform.
  train(r) {
    if (!served(this.life, r)) return null; const P = this.pace(r); if (!P) return null; const { L, fast, run, all } = P, u = ((this.t + (r.shift || 0) + hash2(r.a, r.b, 5) * all) % all + all) % all, cars = 4, len = cars * COUPLED; const back = u >= run + STOP, w = back ? u - run - STOP : u, k = eased(w, run); return { r, L, fast, run, u: w, back, stands: w >= run, dir: w >= run ? 0 : back ? -1 : 1, s: back ? lerp(L.b, L.a, k) : lerp(L.a, L.b, k), cars, len, at: w >= run ? (back ? r.a : r.b) : 0, wait: run + STOP - w };
  }
  // How long a line takes: { L, fast, run, all }.
  pace(r) { const l = this.life, L = this._line(r); if (!L) return null; const fast = [r.a, r.b].every((id) => l.realm(l.town(id).k).era >= MODERN), run = (L.b - L.a) / (fast ? 27 : 16) + EASE; return { L, fast, run, all: 2 * (run + STOP) }; }
  // The train of a line comes for a passenger: it leaves town id in so many seconds.
  summon(r, id, secs) { this.asked = 0; const { run, all } = this.pace(r), u = (id === r.a ? all : run + STOP) - secs; Object.defineProperty(r, 'shift', { value: u - this.t - hash2(r.a, r.b, 5) * all, enumerable: false, configurable: true, writable: true }); }
  _line(r) { const key = `${this.life.rails.length}`; if (r.line && r.line.key === key) return r.line; if (this.asked >= 1) return null; this.asked++; return railLine(this.life, r); }
  // One car of a train. The order stays: on the way back the engine pushes.
  car(q, i) { return along(q.L, q.s + q.len / 2 - (i + 0.5) * COUPLED); }
  _trains(o, cx, cz, R) { for (const r of this.life.rails) { const A = this.life.town(r.a), B = this.life.town(r.b); if (!A || !B || Math.min(this._d(A.x, A.z), this._d(B.x, B.z)) > R + 700) continue; const q = this.train(r); if (!q) continue; const h = this.car(q, 0); if (this._d(h[0], h[2]) > R) continue; const c = PAINTWORK[hashInt(r.a, r.b, 1) % 8], load = hash2(r.a, r.b, 3) > 0.6; for (let i = 0; i < q.cars; i++) { const p = i ? this.car(q, i) : h, last = q.fast && i === q.cars - 1; o.push({ k: q.fast ? (i && !last ? K.SALOON : K.RAILCAR) : i === 0 ? K.LOCO : load && i > 1 ? K.WAGON : K.COACH, x: p[0], y: p[1], z: p[2], yaw: p[3] + (last ? Math.PI : 0), pitch: last ? -p[4] : p[4], c, f: c, id: `rail${r.a}-${r.b}`, no: i, v: q.dir ? 1 : 0, long: 4.4, wide: 1.4, high: 3.4, steam: !q.fast && i === 0 }); } } }
  // ---- the cars of the couriers: in their bays, or wherever the ride is (posting.js)
  _vans(o, cx, cz, R) {
    const l = this.life, c = (k) => { const r = l.realm(k); return BANNERS[r ? r.color : 0]; }, put = (id, k, x, y, z, yaw, pitch, v) => o.push({ k: K.VAN, x, y, z, yaw, pitch, c: c(k), f: [246, 240, 224], id, v, long: 2.5, wide: 1.05, high: 2.3, post: true }), n = o.length;
    for (const u of l.post || []) { if (!u.car || u.sea || u.lost || !u.ways || this._d(u.x, u.z) > R + 50) continue; const V = carOf(l, u), s = -Math.sin(V.yaw), e = Math.cos(V.yaw), f = this._ground(V.x + s * 1.6, V.z + e * 1.6), b = this._ground(V.x - s * 1.6, V.z - e * 1.6); put(`van${u.id}`, u.k, V.x, Math.max(f, b) * 0.5 + (f + b) * 0.25 + 0.03, V.z, V.yaw, Math.atan2(f - b, 3.2), u.halt && V.v < 0.3 ? 0 : 6); } this.mail = o.slice(n);
    for (const t of l.towns) { if (!t.b || !t.mews || this._d(t.x, t.z) > R + 60 || !driven(l, t)) continue; const q = mewsOf(l, t); if (!q || !q.row || this._d(q.x, q.z) > R) continue; for (const i of freeOf(l, t)) { const s = stallOf(l, t, i); if (!s) continue; const h = l.w.sample(s[0], s[1], 1).h, y = Math.min(h, (h + l.w.height(s[0] + 2, s[1], 1) + l.w.height(s[0], s[1] + 2, 1)) / 3) + 0.1; put(`van${t.id}.${i}`, t.k, s[0], y, s[1], face(...s[2]), 0, 0); } }
  }
  // A car that comes up behind one of them goes round it: how far to the left.
  _pass(x, z, dx, dz) { let e = 0; for (const q of this.mail) { if (!q.v) continue; const X = x - q.x, Z = z - q.z, on = Math.abs(X * dx + Z * dz) / 14; if (on >= 1 || Math.abs(X * -dz + Z * dx) > 2.4 || -Math.sin(q.yaw) * dx + Math.cos(q.yaw) * dz < 0.3) continue; e = Math.max(e, (1 - on * on) ** 2 * 2.7); } return e; }
  // ---- roads
  _cars(o, cx, cz, R) {
    const l = this.life; let made = 0; for (const r of l.roads) { const A = l.town(r.a), B = l.town(r.b); if (!A || !B) continue; const e = Math.min(l.realm(A.k).era, l.realm(B.k).era); if (e < STEAM || !rails(A.cul) || !rails(B.cul) || l.atWar(A.k, B.k) || Math.min(this._d(A.x, A.z), this._d(B.x, B.z)) > R + 400) continue; let W = this.ways.get(r); const line = r.line; if (!W || W.of !== line) { if (made++ > 0) continue; W = new Way(l.lineOf(r)); W.of = r.line; this.ways.set(r, W); }
      const now = e >= MODERN, v = now ? 13 : 7, n = now ? clamp(Math.round(W.len / 90), 2, 7) : clamp(Math.round(W.len / 260), 1, 2), loop = W.len * 2; for (let i = 0; i < n; i++) { const h = hash2(r.a * 31 + r.b, i, 2), s = (this.t * v * (0.9 + h * 0.2) + i / n * loop + h * 40) % loop, back = s > W.len, d = back ? loop - s : s, [p, g] = W.at(d), k = (back ? -1 : 1) / (Math.hypot(g[0], g[1]) || 1), dx = g[0] * k, dz = g[1] * k, e = this.mail.length ? this._pass(p[0] - dz * 1.15, p[1] + dx * 1.15, dx, dz) : 0, x = p[0] - dz * (1.15 - e), z = p[1] + dx * (1.15 - e); if (this._d(x, z) > R) continue; const f = this._level(W, d + 1.6), b = this._level(W, d - 1.6), y = Math.max(f, b) * 0.5 + (f + b) * 0.25 + 0.03, up = Math.atan2(f - b, 3.2) * (back ? -1 : 1), truck = now && h > 0.72; o.push({ k: now ? (truck ? K.TRUCK : K.CAR) : K.MOTOR, x, y, z, yaw: face(dx, dz), pitch: up, c: PAINTWORK[Math.floor(h * 97) % 8], f: PAINTWORK[Math.floor(h * 41) % 8], id: `road${r.a}-${r.b}.${i}`, v, long: truck ? 3.2 : 2.1, wide: 0.95, high: truck ? 2.7 : 1.5 }); } }
  }
  // The height of a road d metres along, read once every two metres.
  _level(W, d) { const k = clamp(d / 2, 0, W.len / 2), i = Math.floor(k), h = W.h || (W.h = []), at = (j) => { if (h[j] === undefined) { const [q] = W.at(j * 2); h[j] = this._ground(q[0], q[1]); } return h[j]; }; return lerp(at(i), at(i + 1), k - i); }
  _ground(x, z) { const g = this.life.w.sample(x, z, 1).h, d = this.life.decks.at(x, z); return d !== null && d > g - 0.3 ? d : g; }
  // ---- the sea: the ships of the realms and the boats of the fishers (shipping.js), and the ways of the passengers, asked for at a quay
  _lanes() { const key = routesKey(this.life); if (this.laneKey !== key) { this.laneKey = key; this.lanes = routes(this.life).map((q) => ({ id: q.id, W: new Way(q.p), a: q.a, b: q.b })); } return this.lanes; }
  // ---- the air: from strip to strip
  airports() { return this.life.towns.filter((t) => t.far && t.far.strip && building(t, 'airport')); }
  // A flight as points [x, y, z]: along the strip, up, over the hills, down again.
  flight(a, b) {
    const id = `${a.id}>${b.id}`, was = this.ways.get(id); if (was) return was; const w = this.life.w, end = (t, e) => { const [x, z, r] = t.far.strip, c = Math.cos(r), s = Math.sin(r), X = t.x + x + c * STRIP[0] * 0.92 * e, Z = t.z + z + s * STRIP[0] * 0.92 * e; return [X, w.sample(X, Z, 1).h, Z]; }, near = (t, o) => (Math.hypot(end(t, 1)[0] - o.x, end(t, 1)[2] - o.z) < Math.hypot(end(t, -1)[0] - o.x, end(t, -1)[2] - o.z) ? 1 : -1), ea = near(a, b), eb = near(b, a), A0 = end(a, -ea), A1 = end(a, ea), B0 = end(b, eb), B1 = end(b, -eb), D = Math.hypot(B0[0] - A1[0], B0[2] - A1[2]), T = Math.min(700, D * 0.9) + 80, ta = [(A1[0] - A0[0]) / 107 * T, (A1[2] - A0[2]) / 107 * T], tb = [(B1[0] - B0[0]) / 107 * T, (B1[2] - B0[2]) / 107 * T], n = clamp(Math.round(D / 22), 26, 200), pts = [A0]; for (let i = 1; i < 6; i++) pts.push(A0.map((v, k) => v + (A1[k] - v) * i / 6)); const lift = Math.min(w.m.relief * 0.8 + 45, 60 + D * 0.22);
    for (let i = 0; i <= n; i++) { const t = i / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2, x = h0 * A1[0] + h1 * ta[0] + h2 * B0[0] + h3 * tb[0], z = h0 * A1[2] + h1 * ta[1] + h2 * B0[2] + h3 * tb[1], up = Math.min(1, t / 0.32, (1 - t) / 0.32), e = up * up * (3 - 2 * up), S = w.sample(clamp(x, -w.edge, w.edge), clamp(z, -w.edge, w.edge), 4); pts.push([x, Math.max(lerp(A1[1], B0[1], t) + lift * e, Math.max(S.h, S.water) + 26 * Math.min(1, e * 6)), z]); }
    for (let k = 0; k < 6; k++) for (let i = 7; i < pts.length - 1; i++) pts[i][1] = Math.max(pts[i][1] * 0.999, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4); const gentle = (i, j) => { pts[i][1] = Math.min(pts[i][1], pts[j][1] + 0.42 * Math.hypot(pts[i][0] - pts[j][0], pts[i][2] - pts[j][2])); }; for (let i = 6; i < pts.length; i++) gentle(i, i - 1); for (let i = pts.length - 2; i > 5; i--) gentle(i, i + 1); for (let i = 1; i < 7; i++) pts.push(B0.map((v, k) => v + (B1[k] - v) * i / 6)); const W = new Way(pts); this.ways.set(id, W); return W;
  }
  _planes(o, cx, cz, R) {
    const P = this.airports(); for (const a of P) for (const b of P.filter((q) => q !== a).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)).slice(0, 2)) { if (a.id > b.id || this.life.atWar(a.k, b.k)) continue; const f = this.flight(a, b), g = this.flight(b, a), run = f.len / 46 + 12, back = g.len / 46 + 12, all = run + back + 50, u = (this.t + hash2(a.id, b.id, 4) * all) % all, away = u < run + 25, W = away ? f : g, T = away ? run : back, w = away ? u : u - run - 25, k = eased(w, T, 12); const q = this.plane(W, k * W.len); if (this._d(q[0], q[2]) > R * 1.5) continue; o.push({ k: K.LINER, x: q[0], y: q[1], z: q[2], yaw: q[3], pitch: q[4], roll: q[5], c: [220, 60, 50], f: PAINTWORK[hashInt(a.id, b.id, 2) % 8], id: `air${a.id}-${b.id}`, v: w < T ? 1 : 0, long: 9, wide: 9, high: 4, air: true, from: away ? a.id : b.id, to: away ? b.id : a.id }); }
    // A small plane goes round every airfield by day.
    for (const t of P) { const h = hash2(t.id, 3, 3), a = this.t * 0.13 + h * 9, rad = 150 + h * 60, x = t.x + Math.cos(a) * rad, z = t.z + Math.sin(a) * rad; if (this._d(x, z) > R) continue; const s = this.life.w.sample(clamp(x, -this.life.w.edge, this.life.w.edge), clamp(z, -this.life.w.edge, this.life.w.edge), 8); this.high = lerp(this.high || s.h + 60, Math.max(s.h, s.water) + 58, 0.01); o.push({ k: K.PROP, x, y: this.high + 5 * Math.sin(a * 3), z, yaw: face(-Math.sin(a), Math.cos(a)), pitch: 0.05 * Math.cos(a * 3), roll: 0.36, c: PAINTWORK[Math.floor(h * 80) % 8], f: PAINTWORK[Math.floor(h * 33) % 8], id: `prop${t.id}`, v: 1, long: 3.6, wide: 4.6, high: 2.6, air: true }); }
  }
  // [x, y, z, yaw, pitch, roll] of a plane that has come d metres.
  plane(W, d) { const [p, g] = W.at(d), [, n] = W.at(d + 14), a = face(g[0], g[2]), b = face(n[0], n[2]); return [p[0], p[1], p[2], a, Math.atan2(g[1], Math.hypot(g[0], g[2])), clamp(wrap(b - a) * 2.6, -0.7, 0.7)]; }
  // Everything within R metres of a place.
  around(cx, cz, R, far = false) { const o = [], d = (x, z) => this._d(x, z), dt = Math.min(0.25, Math.max(0, this.t - this.was)); this.was = this.t; this.asked = 0; this.cx = cx; this.cz = cz; if (!far && this.life.realms.some((k) => k.era >= STEAM)) { this._trains(o, cx, cz, R); this._vans(o, cx, cz, R); this._cars(o, cx, cz, R); this._planes(o, cx, cz, R); } this.sea.list(o, d, R, dt, far); if (!far) this.sea.boats(o, d, R, this.hour); const w = this.life.w, S = this.life.side; for (const v of o) { v.ox = w.wrap ? Math.round((cx + w.way(cx, v.x) - v.x) / S) * S : 0; v.oz = w.wrap ? Math.round((cz + w.way(cz, v.z) - v.z) / S) * S : 0; } return (this.list = o); }
  // The railways one can see from a place: [id, line].
  lines(cx, cz, R) { const o = []; this.cx = cx; this.cz = cz; for (const r of this.life.rails) { const A = this.life.town(r.a), B = this.life.town(r.b); if (!A || !B || Math.min(this._d(A.x, A.z), this._d(B.x, B.z)) > R + 200 || Math.min(this.life.realm(A.k).era, this.life.realm(B.k).era) < STEAM) continue; const L = this._line(r); if (L) o.push([`${r.a}-${r.b}`, L]); } return o; }
}
// Cars that stand before the houses of modern towns: { x, z, yaw, c, id }. Whoever takes one, takes it for good.
const kept = new WeakMap(), hard = new WeakMap();
// Is there no house within e metres?
export function roomAt(life, t, x, z, e) { let was = hard.get(t); if (!was || was.v !== t.v) { was = { v: t.v, l: standing(t).filter((b) => b.p > -1 && b.t !== 'dock').map((b) => [b.x, b.z, b.s <= -2 ? 24 : 8, solidsOf(b, t.seed, CULTURES[t.cul].style)]) }; hard.set(t, was); } return !was.l.some((q) => Math.abs(q[0] - x) < q[2] + e && Math.abs(q[1] - z) < q[2] + e && q[3].some((o) => gapTo(o, x, z).d < e)); }
export function parked(life, t) { if (!t.b || life.realm(t.k).era < STEAM || !rails(t.cul)) return []; const was = kept.get(t); if (was && was.v === t.v) return was.l; const l = []; for (const b of t.b) { if (b.t !== 'home' || b.p < 1 || b.l < STEAM || b.own !== undefined) continue; const h = hash2(t.seed, b.s + 5, 31); if (h > (b.l >= MODERN ? 0.42 : 0.08)) continue; const e = h * 100 % 1 > 0.5 ? 1 : -1, c = Math.cos(b.r), s = Math.sin(b.r), u = e * 2.2, v = 5.25, x = b.x + u * c - v * s, z = b.z + u * s + v * c; if (!roomAt(life, t, x, z, 1.7)) continue; l.push({ x, z, yaw: b.r + Math.PI / 2 * e, old: b.l < MODERN, c: PAINTWORK[Math.floor(h * 977) % 8], id: `car${t.id}.${b.s}` }); } kept.set(t, { v: t.v, l }); return l; }
