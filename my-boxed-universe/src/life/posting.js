// Couriers where one can see them: who of the townspeople they are, what they do by day, the horses in their boxes, and the
// one who is on the road: in the saddle, at the wheel, on foot or in the air. The rides themselves are nothing but numbers
// (couriers.js); the bodies are those of the crowd (crowd.js), and who sits on what is drawn in render/figures.js.
import { clamp, lerp } from '../core/noise.js';
import { SPECIES } from '../creatures/species.js';
import { CULTURES } from './names.js';
import { doorOf } from '../build/foot.js';
import { dweller } from './people.js';
import { MULE, DRAUGHT } from './camping.js';
import { couriersIn, couriersOf, houseOf, freeOf, awayOf, mounted, driven, routeOf, standOf, measured } from './couriers.js';
import { mewsOf, stallOf, waitOf, stopOf } from './mews.js';
import { turn, mayTurn } from './hornfolk.js';
import { rise } from './wyrm.js';
import { DAY } from './calendar.js';
const NONE = new Set(), face = (dx, dz) => Math.atan2(-dx, dz), wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));
export { couriersOf };
export const isCourier = (l, t, i) => couriersIn(l, t) > 0 && couriersOf(l, t).includes(i);
// Those who are on the road, by their numbers. They are neither in the street nor at home.
export function outOf(l, t) { if (!l.riders || !l.riders.length) return NONE; const A = awayOf(l, t); if (!A.length) return NONE; const L = couriersOf(l, t); return new Set(A.map((r) => L[r.i]).filter((i) => i !== undefined)); }
// ---- the way as it is drawn: out of the box, to the road, and to the door of the other house
const near = (p, c) => { let k = 0, m = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const d = Math.hypot(p[i] - c[0], p[i + 1] - c[1]) - i * 0.01; if (d < m && d < 90) { m = d; k = i; } } return [c[0], c[1], ...p.slice(k)]; }, turned = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
const door = (l, t) => { const b = t.b && houseOf(t); return b ? doorOf(b, t.seed, CULTURES[t.cul].style) : null; };
// Where somebody from another town gets off the horse: before the free end of the mews, at the door, or in the middle of the town.
export const stopAt = (l, t, wide) => stopOf(l, t, wide) || door(l, t) || [t.x, t.z];
// Where one finds the couriers of a town: at the door of the house with their room, or by their sign.
export const whereOf = (l, t) => door(l, t) || stopOf(l, t) || [t.x, t.z];
export class Posting {
  constructor() { this.kept = new Map(); this.list = []; }
  _way(l, r, a, b) {
    const w = routeOf(l, a, b, !!r.air); if (!w) return null; const s = r.air ? null : stallOf(l, a, r.i), Y = s ? mewsOf(l, a).yard : 0, out = s ? [s[0] + s[2][0] * Y, s[1] + s[2][1] * Y] : waitOf(l, a, r.i) || door(l, a) || [a.x, a.z], to = stopAt(l, b, !r.air && driven(l, a)), p = r.air ? [out[0], out[1], to[0], to[1]] : near(turned(near(turned(w.p), to)), out); if (s) p.unshift(s[0], s[1]); return [measured(p), measured(turned(p)), Y];
  }
  // Puts everybody where they are at this moment. Called for every picture; most of them are far away and cost next to nothing.
  frame(l) {
    const y = l.year, out = []; if (!l.riders.length) { if (this.kept.size) this.kept.clear(); return (this.list = out); } for (const u of this.kept.values()) u.seen = false; for (const r of l.riders) {
      if (r.lost || y < r.y0 || y >= r.y2) continue; let u = this.kept.get(r.id); if (!u || u.r !== r) { const a = l.town(r.t); if (!a) continue; this.kept.set(r.id, (u = { id: r.id, ride: r.id, r, post: true, kind: 'courier', state: 'march', n: 1, k: a.k, cul: a.cul, from: r.t, to: r.to, horse: !r.air && !driven(l, a) && mounted(l, a), car: !r.air && driven(l, a), air: !!r.air })); } if (u.lost) continue; u.seen = true;
      const a = l.town(r.t), b = l.town(r.to), key = `${a && a.v}|${b && b.v}|${a && !!a.b}|${b && !!b.b}`; if (u.key !== key) { if (!a || !b) { if (!u.ways) continue; } else { u.ways = this._way(l, r, a, b) || u.ways; u.key = key; u.cul = a.cul; u.k = a.k; } } if (!u.ways) continue;
      const s = standOf(r, y), w = u.ways[s.back ? 1 : 0], d = (s.back ? 1 - s.k : s.k) * w.len, C = w.cum; let i = u.path === w.p ? Math.min(u.leg, C.length - 2) : 0; while (i < C.length - 2 && C[i + 1] < d) i++; while (i > 0 && C[i] > d) i--; const g = C[i + 1] - C[i] || 1, k = clamp((d - C[i]) / g, 0, 1), p = w.p; u.path = p; u.leg = i; u.d = d - C[i]; u.gone = d; u.left = w.len - d; u.yard = (s.back ? u.left : d) < u.ways[2]; /* between the box and the open */ u.back = s.back; u.halt = s.halt; u.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k; u.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k; u.sea = !u.air && l.land.wet[l.land.cellOf(u.x, u.z)] === 2 && !(l.decks && l.decks.at(u.x, u.z) !== null); out.push(u);
    } for (const [k, u] of this.kept) if (!u.seen) this.kept.delete(k); return (this.list = out);
  }
}
// Where the way is some metres ahead of u.
const ahead = (u, m) => { const p = u.path; let k = Math.min(u.leg * 2, p.length - 4), x = u.x, z = u.z; for (; k < p.length - 2; k += 2) { const dx = p[k + 2] - x, dz = p[k + 3] - z, l = Math.hypot(dx, dz); if (l >= m) return [x + dx / l * m, z + dz / l * m]; m -= l; x = p[k + 2]; z = p[k + 3]; } return [x, z]; };
const onRoad = (c, u) => !u.lost && (c.life.post || []).includes(u);
// ---- bodies. The one who rides is the same person one meets in the town.
export function riderBody(l, u) { const t = l.town(u.from), i = t ? couriersOf(l, t)[u.r.i] : undefined; if (i === undefined) return null; const w = dweller(l, t, i); u.name = w.name; u.man = i; return { who: w, age: w.age, friendKey: `t${t.id}.${i}` }; }
// Forward to x, z on four legs, with the pace that keeps up.
function pace(c, a, x, z, v, dt) {
  const s = SPECIES[a.spec], dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), go = d < 0.12 ? 0 : v; a.sp += (go - a.sp) * Math.min(1, dt * 4); if (go) a.yaw += clamp(wrap(face(dx / d, dz / d) - a.yaw), -1, 1) * Math.min(1, dt * 5); const m = Math.min(d, a.sp * dt); if (d > 1e-6 && go) { a.x += dx / d * m; a.z += dz / d * m; } a.run += (clamp((a.sp - 1.7) / 4.5, 0, 1) - a.run) * Math.min(1, dt * 4); const gait = s.stride || Math.max(0.12, s.big * 0.5); a.ph = (a.ph + m / (gait * lerp(1.15, 2.6, a.run) * 1.05)) % 1; c._floor(a, dt);
}
// The horse on the road. Where the way leads through a wall it goes round it and catches up.
export function trot(c, a, dt) {
  const u = a.unit; if (!onRoad(c, u) || !u.horse) { a.rider = null; if (!a.gone) a.gone = 0.001; return; } a.a += dt; if (u.sea) { a.hide = true; a.x = u.x; a.z = u.z; a.hx = 1e9; return; } a.hide = false; let [x, z] = [u.x, u.z], d = Math.hypot(x - a.x, z - a.z); if (d > 45) { const q = ahead(u, 1); a.x = x; a.z = z; a.yaw = face(q[0] - x, q[1] - z); a.hx = 1e9; a.sp = 0; a.route = null; d = 0; }
  const m = !u.yard && c.ways && c.ways.around(a.x, a.z); let far = 0; if (m) { for (; far < 60 && m.shut(x, z); far += 4) [x, z] = ahead(u, far + 4); if (Math.hypot(x - a.x, z - a.z) > 1.4) { const w = c._guide(a, x, z); if (w) [x, z] = w; } } const act = u.halt && d < 1 ? ((c.t * 0.05 + a.seed) % 1 < 0.6 ? 'graze' : '') : ''; if (act !== a.act) { a.act = act; a.a = 0; } pace(c, a, x, z, clamp(Math.max(d, far) * 1.5, u.halt ? 0 : 0.6, 14), dt);
}
// The one in the saddle. Returns false for somebody who is on foot just now.
export function astride(c, a, dt) {
  if (a.unit.car) return drive(c, a, dt); if (a.unit.air) return wing(c, a, dt); const u = a.unit, b = u.horse && !a.dead ? c.byKey.get(`u${u.id}.${MULE}`) : null; if (a.astride) { a.astride.rider = null; a.astride = null; } if (!b || b.dead || b.gone || b.hide || b.held || b.v || a.hate > 0 || !onRoad(c, u)) return false; a.fear = 0; a.hide = false; a.a += dt;
  if (u.halt) { /* a word at the door, and what is in the bag */ const f = [-Math.sin(b.yaw), Math.cos(b.yaw)], x = b.x + f[1] * 0.95, z = b.z - f[0] * 0.95, d = Math.hypot(x - a.x, z - a.z); if (d > 6) { a.x = x; a.z = z; a.hx = 1e9; } a.act = d > 0.5 ? '' : 'talk'; if (d > 0.5) c._walk(a, x, z, 1.3, dt); else { c._stand(a, dt); a.turnTo = face(f[1], -f[0]); } return true; }
  if (Math.hypot(b.x - a.x, b.z - a.z) > 3.5 && a.fade > 0.5 && !a.sat) { c._walk(a, b.x, b.z, 3.2, dt); if (Math.hypot(b.x - a.x, b.z - a.z) < 30) return true; } a.sat = true; a.astride = b; b.rider = a; a.x = b.x; a.z = b.z; a.y = b.y; a.yaw = b.yaw; a.sp = b.sp; a.run = 0; a.hx = 1e9; a.act = 'ride'; return true;
}
// ---- those who fly. With wings only in the other form they go as that (hornfolk.js: bring), everybody else as they are.
function wing(c, a, dt) {
  const u = a.unit; if (a.dead || a.hate > 0 || !onRoad(c, u)) return false; a.fear = 0; a.a += dt; const other = a.az && !a.az.wings; if (u.halt || (u.back && (a.landed || u.left < (other ? 30 : 1.5)))) { /* down again: a word at the door, and what is in the bag */ const [x, z] = u.path.slice(-2), d = Math.hypot(x - a.x, z - a.z); a.hide = false; if (d > 14 || a.fade < 0.5) { a.x = x; a.z = z; a.hx = 1e9; } a.act = d > 0.5 || !u.halt ? '' : 'talk'; if (d > 0.5 && !(a.aloft > 0.3)) c._walk(a, x, z, 1.5, dt); else c._stand(a, dt); return true; }
  if (a.az && !(a.again > c.t)) { a.again = c.t + 0.6; a.hide = false; if (mayTurn(c, a, true)) { turn(c, a, true); a.form = 'post'; rise(a); const up = Math.min(u.gone, u.left); if (up > 25) { a.y += Math.min(20, up * 0.45); a.vy = 0; } return true; } } if (other && u.gone < 22 && a.fade > 0.5) { a.act = ''; c._walk(a, u.x, u.z, 5, dt); return true; } /* no room here: a few steps first */ if (other) { a.hide = true; a.x = u.x; a.z = u.z; a.hx = 1e9; return true; } /* where there are more dragons than one can count nobody misses one */
  c._rank(u, 0); a.hide = false; const top = Math.min(24, Math.min(u.gone, u.left) * 0.45); a.x = u.x; a.z = u.z; a.hx = 1e9; a.yaw += wrap(face(u.fx, u.fz) - a.yaw) * (a.fade < 0.5 ? 1 : Math.min(1, dt * 4)); a.sp = 9; c._floor(a, 1); a.aloft = (a.aloft || 0) + (top - (a.aloft || 0)) * (a.fade < 0.5 ? 1 : Math.min(1, dt * 3)); a.act = 'soar'; a.up = true; return true;
}
// ---- and those who drive. Where a car is: on the right side of the road, and out in the open between two towns.
const lane = (u) => 1.15 * clamp((Math.min(u.gone, u.left) - 34) / 20, 0, 1);
function track(u) { let [x, z] = ahead(u, 1), d = Math.hypot(x - u.x, z - u.z); if (d < 0.05) { const p = u.path, n = p.length; x = u.x + p[n - 2] - p[n - 4]; z = u.z + p[n - 1] - p[n - 3]; d = Math.hypot(x - u.x, z - u.z) || 1; } /* at the end of it */ const fx = (x - u.x) / d, fz = (z - u.z) / d, k = lane(u); return [u.x - fz * k, u.z + fx * k, fx, fz]; }
// { x, z, yaw, v }: as somebody near has seen it drive, or where it has to be by now. It backs into its bay.
export function carOf(l, u) { const V = u.at; if (V && Math.abs(l.year - V.y) < 3e-5) return V; const [x, z, fx, fz] = track(u), e = u.yard && u.back ? -1 : 1; return { x, z, yaw: face(fx * e, fz * e), v: u.halt ? 0 : 6, y: l.year }; }
function drive(c, a, dt) {
  const u = a.unit, l = c.life; if (a.dead || !onRoad(c, u)) return false; a.fear = 0; a.a += dt; if (u.sea) { a.hide = true; a.x = u.x; a.z = u.z; a.hx = 1e9; u.at = null; return true; } let V = u.at, [x, z] = track(u); if (!V || Math.hypot(x - V.x, z - V.z) > 45) { V = u.at = { ...carOf(l, { ...u, at: null }) }; a.route = null; } V.y = l.year; let d = Math.hypot(x - V.x, z - V.z);
  if (u.halt && d < 1.2) { V.v = 0; const X = V.x + Math.cos(V.yaw) * 1.65, Z = V.z + Math.sin(V.yaw) * 1.65; if (a.hide || Math.hypot(a.x - X, a.z - Z) > 5) { a.x = X; a.z = Z; a.hx = 1e9; a.hide = false; } a.act = 'talk'; a.turnTo = face(Math.cos(V.yaw), Math.sin(V.yaw)); c._stand(a, dt); return true; }
  a.hide = true; a.act = ''; a.sp = 0; a.x = V.x; a.z = V.z; const m = !u.yard && c.ways && c.ways.around(V.x, V.z); let far = 0; if (m) { for (; far < 60 && m.shut(x, z); far += 4) [x, z] = ahead(u, far + 4); if (Math.hypot(x - V.x, z - V.z) > 1.4) { const w = c._guide(a, x, z); if (w) [x, z] = w; } }
  const dx = x - V.x, dz = z - V.z, D = Math.hypot(dx, dz), e = u.back && u.left < u.ways[2] + 1.5 ? -1 : 1; V.v += (clamp(Math.max(d, far) * 1.5, 0, 17) - V.v) * Math.min(1, dt * 3); d = Math.min(D, V.v * dt); if (D > 0.05) { V.x += dx / D * d; V.z += dz / D * d; V.yaw += clamp(wrap(face(dx * e, dz * e) - V.yaw), -0.6, 0.6) * Math.min(1, dt * 4); } a.x = V.x; a.z = V.z; c._floor(a, dt); return true;
}
// ---- at home. The horses of those who are there stand in their boxes.
export function stable(c, src, want) {
  const l = c.life; for (const [d, k, t] of src) { if (k !== 't' || d > c.near * 0.8 || !mounted(l, t) || driven(l, t) || !couriersIn(l, t)) continue; for (const i of freeOf(l, t)) { const s = stallOf(l, t, i), key = `t${t.id}.h${i}`; if (!s || l.year - c.missed.get(key) < DAY) continue; want.set(key, 1); const was = c.byKey.get(key); if (was) { was.gone = 0; was.stall = s; continue; } c._add(key, { type: 'b', spec: DRAUGHT, tack: true, stall: s, home: { x: s[0], z: s[1], n: 1, s: DRAUGHT }, pen: 0.4, x: s[0], z: s[1], yaw: face(...s[2]), size: 1 }); } }
}
// A horse in its box: it looks out over the gate, and goes back when something has chased it away.
export function tied(c, a, dt) { const [x, z, f] = a.stall, d = Math.hypot(x - a.x, z - a.z); a.a += dt; if (a.act) { a.act = ''; a.a = 0; } pace(c, a, x, z, d < 0.15 ? 0 : clamp(d, 0.5, 1.6), dt); if (d < 0.5) a.yaw += wrap(face(...f) - a.yaw) * Math.min(1, dt * 3); }
// What a courier does who is not on the road: in the room, or outside with the horse. Returns false when there is nothing to do.
export function errands(c, a) {
  const t = a.town, h = c.hour, l = c.life; if (a.job !== 'courier' || !t.b || h < 6.4 || h > 19.4 || l.units.some((u) => u.state === 'siege' && u.to === t.id)) return false; const b = houseOf(t), q = mewsOf(l, t), r = c.rnd(), i = Math.max(0, couriersOf(l, t).indexOf(a.i)); a.carry = a.hurry = a.fighting = false; a.perch = 0; a.form = null;
  if (b && r < 0.66) { c._go(a, ...doorOf(b, t.seed, CULTURES[t.cul].style), 'inside', 40 + c.rnd() * 60); return true; } const at = q && stallOf(l, t, i), s = at || (q && waitOf(l, t, i)); if (!s) return false; const [f, g] = s[2]; if (at) { const v = q.front + 0.75 + c.rnd() * 0.3; c._go(a, s[0] + f * v, s[1] + g * v, r < 0.9 ? 'talk' : 'gather', 9 + c.rnd() * 14, face(-f, -g)); } else c._go(a, s[0], s[1], r < 0.8 ? 'talk' : 'sit', 12 + c.rnd() * 18, face(-f, -g)); return true;
}
