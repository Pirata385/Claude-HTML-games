// Who in the crowd is a ragdoll just now: the dead, the stunned and those who fly through the air. The nearest first, and
// never more than the device can bear; whoever lies still costs nothing any more.
import { Doll, anatomy } from './doll.js';
import { SPECIES } from '../creatures/species.js';
import { humanRig, HUMAN_FLESH } from '../creatures/human.js';
import { azRig, AZ_FLESH } from '../creatures/azhuran.js';
import { smooth } from '../core/noise.js';
import { bottom, stands } from './hollow.js';
const RISE = 0.55, R = Math.random;
export const down = (a) => !a.held && !a.hide && (a.dead > 0 || !!a.v || (a.stun > 0 && a.act !== 'up' && !a.upright /* nailed down or on their knees, not lying */));
export class Dolls {
  // figures: gives the pose of a body. floor(x, y, z), water(x, z): what it falls on. solid(x, y, z): the rock around those in caves
  constructor(figures, floor, water, solid) { this.F = figures; this.env = { floor, water }; this.cave = solid ? { solid, floor: (x, y, z) => { const f = bottom(solid, x, y, z, 6); return f === null ? y - 6 : f; } } : this.env; this.busy = 0; }
  // A pose blends from how somebody lay into how they stand up again.
  static rise(a, out, at, n) { const r = a.rise; if (!r) return; const k = smooth(0, 1, Math.min(1, r.t / RISE)); for (let i = 0; i < Math.min(r.M.length, n * 12); i++) out[at + i] = r.M[i] + (out[at + i] - r.M[i]) * k; }
  _begin(a, life, far) {
    const beast = a.type === 'b', s = beast ? SPECIES[a.spec] : null; if (s && s.realm === 'sea') return null; const B = this.F.bodyOf(a, life, far), A = beast ? anatomy(B.rig, { thick: B.rig.flesh }) : B.rig ? anatomy(azRig, AZ_FLESH) : anatomy(humanRig, HUMAN_FLESH), v = a.v, l = v ? Math.hypot(v[0], v[2]) : 0, t = a.seed * 37 + a.x, q = beast ? 0.6 : 1, o = v ? { v, spin: l > 0.5 ? [v[2] / l * Math.min(7, l * 0.55) * q, (R() - 0.5) * 4 * q, -v[0] / l * Math.min(7, l * 0.55) * q] : [(R() - 0.5) * 3, 0, (R() - 0.5) * 3] } : { push: a.blow || [Math.sin(t), 0, Math.cos(t), beast ? 0.8 + s.big * 0.25 : 1.4 + R() * 1.4] };
    const d = new Doll(A, B.M, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, scale: B.scale }, a.cave ? this.cave : this.env, o); d.far = far; d.kid = !!a.kid && !beast; a.blow = null; a.rise = null; return d;
  }
  _end(a) {
    const d = a.doll; a.doll = null; if (a.gone || a.dead) return; const h = d.root, b = d.A.rig, k = a.type === 'b' ? b.chest : 2, H = [d.p[k * 3], d.p[k * 3 + 2]], x = H[0] - h[0], z = H[1] - h[2]; if (Math.hypot(x, z) > 0.05) a.yaw = a.type === 'b' ? Math.atan2(-x, z) : Math.atan2(x, -z); a.turnTo = undefined; a.rise = { M: d.matrices(a.x, a.y, a.z, a.yaw).slice(), t: 0, far: d.far };
  }
  // In a cave the body itself only follows to where there is a floor under it and no wall between.
  _lies(a, h) { const D = this.cave.solid, f = bottom(D, h[0], h[1], h[2], 4), y = a.y + 0.5; if (f === null || Math.abs(f - a.y) > 1.5 || !stands(D, a, h[0], f, h[2]) /* a crack in the wall is no place to get up */ || D((a.x + h[0]) / 2, y, (a.z + h[2]) / 2) > 0) return; a.x = h[0]; a.z = h[2]; a.y = f; }
  update(dt, list, life, cam, q, vex = 1) {
    this.busy = 0; const wait = []; for (const a of list) {
      if (a.rise && (a.rise.t += dt) > RISE) a.rise = null; const lies = down(a); if (!lies) { if (a.doll) this._end(a); continue; } const d = a.doll; if (!d) { if (dt > 0 && !a.unseen) { const e = Math.hypot(a.x - cam.x, a.y * vex - cam.y, a.z - cam.z); if (e < (q.dollFar || 80)) wait.push([e, a]); } continue; }
      if (d.asleep && !a.v) continue; this.busy++; const was = [a.x, a.y, a.z]; d.update(dt); const h = d.root;
      if (a.v) { const x = a.x - h[0], z = a.z - h[2], y = a.y + d.size * 0.5 - h[1], k = Math.min(1, dt * 5); d.move(x * k, Math.max(0, y) * k, z * k); d.wake(); } else if (d.s) this._lies(a, h); else { a.x = h[0]; a.z = h[2]; const f = this.env.floor(h[0], h[1] + 0.4, h[2]); if (Math.abs(f - h[1]) < d.size) a.y = f; if (Math.hypot(a.x - was[0], a.z - was[2]) > 3) { a.x = was[0]; a.z = was[2]; } }
    }
    wait.sort((a, b) => a[0] - b[0]); for (const [e, a] of wait) { if (this.busy >= (q.dolls || 20)) break; const d = this._begin(a, life, a.type === 'b' && e > q.actNear * (0.7 + SPECIES[a.spec].big * 0.55) ? 1 : 0); if (d) { a.doll = d; this.busy++; } }
  }
}
