// Nobody in a town knows that the player has gone behind a door, and life in the street goes on. When somebody enters a
// house it is noted where everybody was and what they were about. Whoever stands outside stays outside and may come home
// later, through the door; whoever is in the house when the player leaves is still in it, and comes out when they please.
//   { x, z, tx, tz, next, act, wait, there, hide, yaw, left: metres still to go }, { in: true } or { out: when they left }
import { HOURS_PER_YEAR } from './eras.js';
import { lerp } from '../core/noise.js';
const SECS = HOURS_PER_YEAR * 60, PACE = 1.25, OLD = 75; // seconds in a year, metres a second, seconds after which nobody expects them to be where they were
export class Abroad {
  constructor(crowd) { this.c = crowd; this.clear(); }
  clear() { this.all = new Map(); this.t = null; this.at = null; this.ready = false; }
  get now() { return this.c.life.year * SECS; }
  key(t, i) { return `t${t.id}.${i}`; }
  // The player goes in at the door at: [x, z] of a house in town t.
  note(t, at) {
    this.clear(); this.t = t; this.at = at; this.from = this.now; for (const a of this.c.list) { if (a.type !== 'p' || a.town !== t || a.role || a.dead || a.gone || a.held || a.v || a.city) continue; const { x, z, tx, tz, next, act, wait, there, hide, yaw } = a; this.all.set(this.key(t, a.i), { x, z, tx, tz, next, act, wait, there, hide, yaw, left: there ? 0 : this.c.left(a) }); }
  }
  _door(x, z) { return Math.hypot(x - this.at[0], z - this.at[1]) < 1.6; }
  // Where somebody is, seen from inside: 'in' this house already, 'street', 'away' behind another door, or '' (not seen).
  // A number: about to come in, in so many seconds.
  where(i) { const q = this.all.get(this.key(this.t, i)); if (!q) return ''; if (q.hide) return this._door(q.x, q.z) ? 'in' : 'away'; return !q.there && q.next === 'inside' && this._door(q.tx, q.tz) ? q.left / PACE : 'street'; }
  // Somebody has gone out through the door, or has come in.
  went(i) { this.all.set(this.key(this.t, i), { out: this.now }); }
  stays(i) { this.all.set(this.key(this.t, i), { in: true }); }
  // The player is in the street again: from now on everybody is put where they must be by now.
  back() { this.ready = !!this.t; }
  // Puts a body where it belongs. False when nothing is known about it.
  place(a) {
    const q = this.ready && a.town === this.t ? this.all.get(this.key(a.town, a.i)) : null; if (!q) return false; const c = this.c, r = c.rnd, [X, Z] = this.at, settle = (x, z, act, wait) => { Object.assign(a, { x, z, tx: x, tz: z, next: act, act, there: true, late: 0, wait, hide: act === 'inside', hx: 1e9 }); return true; };
    if (q.in) return settle(X, Z, 'inside', 5 + r() * 45); const s = this.now - (q.out || this.from), go = (left, secs) => { const k = Math.min(1, secs * PACE / Math.max(0.1, left)), m = c.ways.map(a.town); a.x = lerp(a.x, a.tx, k); a.z = lerp(a.z, a.tz, k); const p = m && m.has(a.x, a.z) ? m.snap(a.x, a.z, 9) : null; if (p) { a.x = p[0]; a.z = p[1]; } a.hx = 1e9; a.route = null; };
    if (q.out !== undefined) { if (s > OLD) return false; Object.assign(a, { x: X, z: Z }); c._plan(a); go(Math.hypot(a.tx - X, a.tz - Z), s); return true; }
    const spare = s - q.left / PACE; if (spare < 0) { Object.assign(a, { x: q.x, z: q.z, tx: q.tx, tz: q.tz, next: q.next, act: '', there: false, wait: q.wait, yaw: q.yaw }); go(q.left, s); return true; }
    if (spare < q.wait) { settle(q.there ? q.x : q.tx, q.there ? q.z : q.tz, q.next || q.act || '', q.wait - spare); a.yaw = q.yaw; return true; } if (s > OLD) return false; Object.assign(a, { x: q.there ? q.x : q.tx, z: q.there ? q.z : q.tz }); c._plan(a); go(Math.hypot(a.tx - a.x, a.tz - a.z), spare - q.wait); return true;
  }
}
