// A spike in flight and whoever is on it. It comes down where the eyes rest, goes through whatever has another side, and
// stays in what has none. The living it meets are impaled: they go along on the shaft and hang there.
import { beads } from '../life/beads.js';
import { SPECIES } from '../creatures/species.js';
export const EMBED = 0.3, ROOM = 4; // how much of half its length goes in, how many hang on one
const LARGE = 3; // metres; whoever is taller is not carried off
// The speed that takes something from here to there. v: how fast at least, g: how fast it falls. The lower of the two arcs.
export function lead(from, to, v, g) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], D = Math.hypot(dx, dz), L = Math.hypot(D, dy) || 1; if (D < 0.6 || g <= 0) return [dx / L * v, dy / L * v, dz / L * v];
  const v2 = Math.max(v * v, g * (dy + L) * 1.02), t = (v2 - Math.sqrt(Math.max(0, v2 * v2 - g * (g * D * D + 2 * dy * v2)))) / (g * D), c = Math.sqrt(v2) / Math.hypot(1, t); return [dx / D * c, t * c, dz / D * c];
}
// How many metres of rock lie ahead before there is air again; Infinity when it is more than most.
export function span(w, p, d, most) { let air = 0; for (let s = 0.5; s <= most + 1; s += 0.5) { const y = p[1] + d[1] * s; if (y < w.floor + 3) return Infinity; air = w.density(p[0] + d[0] * s, y, p[2] + d[2] * s) > 0 ? 0 : air + 1; if (air >= 2) return s - 0.5; } return Infinity; }
// What it can be bored into: a face that stands up in the way, not ground that is only grazed. Returns the normal too.
export function facing(w, p, d) { const e = 1.2, h = (x, z) => w.sample(p[0] + x, p[2] + z, 1).h, dx = (h(e, 0) - h(-e, 0)) / e / 2, dz = (h(0, e) - h(0, -e)) / e / 2, l = Math.hypot(dx, 1, dz), n = [-dx / l, 1 / l, -dz / l], under = p[1] < w.sample(p[0], p[2], 1).h - 2.5; return { n, face: under || (n[1] < 0.8 && n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < -0.4) }; }
// Does a point that goes from p to q meet somebody? Returns the place, or null.
export function touches(a, p, q, slack = 0.12) { const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 0.3)), B = beads(a); for (let i = 0; i <= n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, y = p[1] + (q[1] - p[1]) * i / n, z = p[2] + (q[2] - p[2]) * i / n; for (const b of B) if (y > b.y0 - slack && y < b.y1 + slack && Math.hypot(b.x - x, b.z - z) < b.r + slack) return [x, y, z]; } return null; }
const tall = (a) => (a.type === 'b' ? SPECIES[a.spec].big * (a.size || 1) : 1.75);
export class Spears {
  // o: crowd, blood(at, body, much), sound(name, x, z, k)
  constructor(o) { this.o = o; this.on = new Set(); }
  tip(b, back = 0) { const s = b.half - back; return [b.x + b.dir.x * s, b.y + b.low * b.scale + b.dir.y * s, b.z + b.dir.z * s]; }
  // Called for every step of a spike in flight: b.tip0 is where its point was before.
  pass(b) {
    if (!b.dir || b.lodged) return; const p = b.tip0 || this.tip(b), q = this.tip(b), C = this.o.crowd; for (const a of C.list) {
      if (a.dead || a.gone || a.hide || a.held || a.kid || a.pin || (b.spare && b.spare.has(a)) || Math.abs(a.x - q[0]) > 14 || Math.abs(a.z - q[2]) > 14) continue; const at = touches(a, p, q); if (!at) continue; b.spare = b.spare || new Set(); b.spare.add(a); const F = C.fight, big = tall(a); a.mine = true; if (a.hp === undefined) a.hp = F.health(a); a.hp -= (150 + 380 * (b.packed || 0)) * (b.might || 1); this.on.add(b); b.pins = b.pins || []; if (this.o.sound) this.o.sound(at[0], at[2]); this.o.blood(at, a, 1);
      if (a.hp > 0 || big > LARGE || b.pins.length >= ROOM) { const dies = a.hp <= 0; if (dies) C._die(a); else F.anger(a); this._lodge(b, a, at); return; }
      const s = Math.min(b.half * 1.9, b.half * EMBED + 1.7 + 0.75 * b.pins.length); C._die(a); a.v = null; a.pin = { b, s: 0.2, end: s, t: 0 }; b.pins.push(a); for (const k of ['vx', 'vy', 'vz']) b[k] *= 0.93; this._hang(b, a);
    }
  }
  // The point stays in somebody who goes on living, or who is too heavy to go along.
  _lodge(b, a, at) { const c = Math.cos(-a.yaw), s = Math.sin(-a.yaw), turn = (x, z) => [x * c - z * s, x * s + z * c], k = b.half * (1 - EMBED), x = at[0] - b.dir.x * k, y = at[1] - b.dir.y * k - b.low * b.scale, z = at[2] - b.dir.z * k; b.lodged = { a, off: turn(x - a.x, z - a.z), y: y - a.y, dir: [...turn(b.dir.x, b.dir.z), b.dir.y] }; b.rest = 0.001; b.vx = b.vy = b.vz = 0; this._ride(b); }
  _ride(b) { const { a, off, y, dir } = b.lodged, c = Math.cos(a.yaw), s = Math.sin(a.yaw); b.x = a.x + off[0] * c - off[1] * s; b.z = a.z + off[0] * s + off[1] * c; b.y = a.y + y; b.dir.set(dir[0] * c - dir[1] * s, dir[2], dir[0] * s + dir[1] * c); }
  _hang(b, a) { const P = this.tip(b, a.pin.s), d = a.doll; if (d) { const k = a.type === 'b' ? d.A.rig.chest : 1; if (!d.nails) d.nails = [[k, P]]; else d.nails[0][1] = P; if (!b.rest || a.pin.t < 6) d.wake(); } a.x = P[0]; a.z = P[2]; a.y = P[1] - tall(a) * 0.62; }
  update(dt) {
    for (const b of this.on) { if (b.lodged) { const a = b.lodged.a; if (a.gone || b.gone) { if (!b.gone) { b.lodged = null; b.rest = 8; } } else this._ride(b); } if (!b.pins) continue; b.pins = b.pins.filter((a) => { if (b.gone || a.gone || !a.pin) { a.pin = null; if (a.doll) { a.doll.nails = null; a.doll.wake(); } return false; } a.pin.t += dt; a.pin.s += (a.pin.end - a.pin.s) * (1 - Math.exp(-dt * 16)); this._hang(b, a); if (a.pin.t < 5 && dt > 0 && Math.random() < dt * 9 * (1 - a.pin.t / 6)) this.o.blood(this.tip(b, a.pin.s), a, 0); return true; }); if (b.gone || (!b.pins.length && !b.lodged && b.rest)) this.on.delete(b); }
  }
}
