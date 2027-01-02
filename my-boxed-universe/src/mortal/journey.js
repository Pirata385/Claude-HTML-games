// Travelling as a passenger: by rail from station to station, by ship from quay to quay, by air between airfields. The way
// is really travelled, and whoever has seen enough can skip the rest of it.
import { network, railLine, besides } from '../life/rails.js';
import { building, eased } from '../life/traffic.js';
import { harbour, inTown } from '../life/district.js';
import { K } from '../build/kinds.js';
import { clamp } from '../core/noise.js';
const LEAVE = 5, FARE = { rail: 1, sea: 1.3, air: 3 }; // seconds until a train leaves once one is in it
// What a place is for travellers: { kind, t, b } or null. The platform, the quay and the apron, not the doors.
export function gateAt(life, x, z, y) {
  for (const t of life.towns) { if (!inTown(t, x, z, 260)) continue; for (const [q, kind, u0, v0, v1] of [['station', 'rail', 21, -6.2, -2.4], ['dock', 'sea', 2.2, 1, 25], ['airport', 'air', 13, -13, -3.4]]) { const b = kind === 'sea' ? harbour(t) : building(t, q); if (!b || Math.hypot(b.x - x, b.z - z) > 26) continue; const X = x - b.x, Z = z - b.z, c = Math.cos(b.r), s = Math.sin(b.r), u = X * c + Z * s, v = -X * s + Z * c; if (Math.abs(u) < u0 && v > v0 && v < v1 && (y === undefined || Math.abs(life.w.sample(b.x, b.z, 1).h - y) < 5)) return { kind, t, b }; } } return null;
}
// Everywhere one can go from here, the nearest first: [{ t, len, secs, fare, legs }]
export function destinations(life, T, kind, t) {
  const price = (len) => Math.max(2, Math.ceil((3 + len * 0.018) * FARE[kind])); if (kind === 'rail') return network(life, t).map((q) => ({ t: q.t, len: q.len, secs: q.hops.reduce((a, [r]) => a + LEAVE + T.pace(r).run, 0), fare: price(q.len), legs: q.hops.map(([r, fwd]) => ({ kind, r, fwd })) }));
  if (kind === 'sea') return T._lanes().filter((q) => q.a === t || q.b === t).map((q) => { const fwd = q.a === t, o = fwd ? q.b : q.a; return { t: o, len: q.W.len, secs: q.W.len / 11 + 10, fare: price(q.W.len), legs: [{ kind, W: q.W, fwd, run: q.W.len / 11 + 10 }] }; }).sort((a, b) => a.len - b.len);
  return T.airports().filter((o) => o !== t && !life.atWar(o.k, t.k)).map((o) => { const W = T.flight(t, o); return { t: o, len: W.len, secs: W.len / 46 + 12, fare: price(W.len), legs: [{ kind, W, fwd: true, run: W.len / 46 + 12 }] }; }).sort((a, b) => a.len - b.len);
}
export class Journey {
  constructor(life, T) { this.life = life; this.T = T; this.to = null; }
  get on() { return !!this.to; }
  // from: the town one leaves, d: one of its destinations
  start(from, d) { this.from = from; this.to = d.t; this.legs = d.legs; this.i = -1; this.kind = d.legs[0].kind; this.secs = d.secs; this.t = 0; this.next(); }
  next() { const L = this.legs[++this.i]; this.u = 0; this.wait = 0; if (!L) return false; if (L.kind === 'rail') { railLine(this.life, L.r); this.T.summon(L.r, L.fwd ? L.r.a : L.r.b, LEAVE); this.L = L; } else { this.L = L; this.L.u = -LEAVE; } return true; }
  // Where the traveller is after dt: { x, y, z, yaw, pitch, roll, stands, done } in the way the traffic is drawn.
  step(dt) {
    const L = this.L; this.t += dt; if (L.kind === 'rail') { const q = this.T.train(L.r); if (!q) return { lost: true }; const c = this.T.car(q, q.cars > 2 ? 1 : 0), end = L.fwd ? L.r.b : L.r.a; if (!q.stands) this.left = true; const done = this.left && q.stands && q.at === end; if (done) this.left = false; return { x: c[0], y: c[1], z: c[2], yaw: c[3], pitch: c[4], roll: 0, stands: q.stands, done, v: q.stands ? 0 : q.fast ? 27 : 16 }; }
    L.u += dt; const k = eased(L.u, L.run, 12), s = (L.fwd ? k : 1 - k) * L.W.len; if (L.kind === 'air') { const p = this.T.plane(L.W, s); return { x: p[0], y: p[1], z: p[2], yaw: p[3], pitch: p[4], roll: p[5], stands: L.u < 0 || L.u >= L.run, done: L.u >= L.run, v: 46, k: K.LINER, long: 9, own: true }; } const [p, g] = L.W.at(s), e = L.fwd ? 1 : -1; return { x: p[0], z: p[1], y: this.life.w.sample(p[0], p[1], 1).water - 0.05, yaw: Math.atan2(-g[0] * e, g[1] * e), pitch: 0.008 * Math.sin(this.T.t * 0.7), roll: 0, stands: L.u < 0 || L.u >= L.run, done: L.u >= L.run, v: 11, k: this.liner(), long: 10, own: true };
  }
  // The ship that carries passengers: of the age of the harbour one leaves.
  liner() { const k = this.from && this.life.realm(this.from.k); return k && k.era < 5 ? K.BRIG : K.STEAMER; }
  // Where one steps out in the town one wanted to reach: [x, z, yaw of the hero].
  exit(t = this.to) { const b = this.kind === 'sea' ? harbour(t) : building(t, { rail: 'station', air: 'airport' }[this.kind]); if (this.kind === 'rail' && t.far && t.far.rail) { const [x, z] = besides(t, 3, 3.7), [X, Z] = besides(t, 3, 0); return [x, z, Math.atan2(-(X - x), -(Z - z))]; } if (!b) return [t.x + 4, t.z + 4, 0]; const c = Math.cos(b.r), s = Math.sin(b.r), v = this.kind === 'sea' ? 3 : -8; return [b.x - s * v, b.z + c * v, Math.atan2(-(s * Math.sign(v)), c * Math.sign(v))]; }
  stop() { this.to = null; this.left = false; }
  get share() { return clamp(this.t / (this.secs || 1), 0, 1); }
}
