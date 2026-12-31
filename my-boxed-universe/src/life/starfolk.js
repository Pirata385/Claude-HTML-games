// How the Archaen move and spend their day. They walk like anybody for a few steps; whatever is further they fly to,
// low over the roofs. Haulers bring boulders and trunks no human could lift, foragers go far, wardens keep watch from the
// air, and at night some hang over the ring of stones and look up.
import { hash2 } from '../core/rng.js';
import { dayIn } from './calendar.js';
const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), face = (dx, dz) => Math.atan2(-dx, dz);
export const STARWORK = { gatherer: 2, woodcutter: 2, builder: 1.6, priest: 1.6, guard: 1.2 };
// Moves somebody through the air towards (x, z). Returns false when the way is short enough to walk.
export function soar(c, a, x, z, v, dt) {
  const R = a.star; if (!R.soar) return false; const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz) || 1e-6, me = a.hate > 0 ? c.me2() : null, up = me ? me.y - a.y : 0, chase = up > 2.5, end = a.lift || 0; /* the height of the door it goes to, for those who live on posts */ if (!chase && !(a.aloft > 0.5) && !(end > 0.5) && d < (a.kid ? 14 : 8)) return false;
  const top = chase ? up : end + Math.min(Math.max(2, (a.kid ? 3 : a.load ? 6 : 11) + (a.fear > 0 ? 7 : 0) - end * 0.6), d * 0.42), fast = v > 3 || a.fear > 0 || chase; a.aloft += Math.max(-7 * dt, Math.min((fast ? 9 : 5) * dt, (top - a.aloft) * Math.min(1, dt * 2.2))); if (a.aloft < 0.02) a.aloft = 0;
  const go = Math.min(R.soar * (a.keen || 1) * (fast ? 1.7 : a.load ? 0.7 : 1) * (a.kid ? 0.6 : 1), d * 1.5 + 0.5); a.sp += (go - a.sp) * Math.min(1, dt * 3); a.run += (0 - a.run) * Math.min(1, dt * 6); a.yaw += wrap(face(dx, dz) - a.yaw) * Math.min(1, dt * 5); const s = Math.min(a.sp * dt, d), H = c.life.w.edge - 0.8; a.x = Math.max(-H, Math.min(H, a.x + dx / d * s)); a.z = Math.max(-H, Math.min(H, a.z + dz / d * s)); a.act = a.load ? 'heave' : a.aloft > 0.5 ? (a.sp > 2.5 ? 'soar' : 'hover') : ''; a.route = null; a.hx = 1e9; c._floor(a, dt); a.up = true; return true;
}
// Once a frame, before and after everything else: y without and with the height somebody hangs at.
export function ground(a) { if (a.aloft > 0) a.y -= a.aloft; a.up = false; }
export function hang(c, a, dt) {
  if (!a.up) { const me = a.hate > 0 ? c.me2() : null, want = a.there && a.lift > 0 ? a.lift : a.act === 'ledge' && a.there ? a.perch : a.act === 'hover' && a.there ? (a.perch || 3) + 0.25 * Math.sin(c.t * 0.9 + a.seed) : me && me.y - a.y > 2.5 ? me.y - a.y : 0; a.aloft += Math.max(-6 * dt, Math.min(4 * dt, (want - a.aloft) * Math.min(1, dt * 2))); if (a.aloft < 0.02) a.aloft = 0; }
  a.y += a.aloft;
}
// Whoever is struck in the air falls out of it.
export function drop(a) { if (a.aloft > 0 && (a.dead || a.stun > 0 || a.v || a.held)) { if (!a.v && !a.held) { a.v = [0, 0, 0]; a.act = 'fall'; a.a = 0; } a.aloft = 0; } }
// The wardens of a town that belongs to the legion (conquest.js). They hang over the roofs and look, and come down into the
// square now and then, so that nobody forgets.
export function watch(c, a, u, dt) {
  const t = c.life.town(u.to), r = c.rnd; if (!t) { if (!a.gone) a.gone = 0.001; return; } a.hide = false; a.job = a.i ? 'soldier' : 'captain'; if (!a.set) { a.set = true; a.there = true; a.wait = 0; a.tx = a.x; a.tz = a.z; }
  if (!a.there) { const d = Math.hypot(a.tx - a.x, a.tz - a.z); if (d > 0.5 && (a.late = (a.late || 0) + dt) < 60) { a.act = ''; c._walk(a, a.tx, a.tz, 1.4, dt); return; } a.there = true; a.late = 0; a.act = a.next || ''; a.a = 0; }
  a.wait -= dt; c._stand(a, dt); if (a.wait > 0) return; const low = r() < 0.34, q = r() * TAU, d = low ? 4 + r() * 4 : 12 + r() * 20; a.there = false; a.perch = low ? 0 : 6 + r() * 7; a.next = low ? (r() < 0.6 ? 'point' : '') : 'hover'; a.tx = t.x + Math.cos(q) * d; a.tz = t.z + Math.sin(q) * d; a.turnTo = face(-Math.cos(q), -Math.sin(q)); a.wait = low ? 6 + r() * 9 : 10 + r() * 16;
}
// What next? Returns true when a plan was made; the rest of the day is that of any villager.
export function plan(c, a) {
  const t = a.town, r = c.rnd, h = c.hour, late = (hash2(t.seed, a.i, 7) - 0.5) * 1.4, night = h + late > 20.6 || h + late < 5, ring = c._near(t, 'shrine') || { x: t.x, z: t.z }, had = a.load; a.load = false; a.perch = 0; a.hurry = false; a.carry = false; a.fighting = false;
  if (night) { if (a.kid || !(a.job === 'priest' || a.job === 'guard' || hash2(t.seed, a.i, 11 + dayIn(c.life.year)) < 0.22)) return false; const q = r() * TAU, d = 1.5 + r() * 6; a.perch = 2.4 + r() * 4; c._go(a, ring.x + Math.cos(q) * d, ring.z + Math.sin(q) * d, 'hover', 18 + r() * 26, r() * TAU); return true; }
  if (a.job === 'guard') { const q = r() * TAU, d = 24 + r() * 26; a.perch = 7 + r() * 9; c._go(a, t.x + Math.cos(q) * d, t.z + Math.sin(q) * d, 'hover', 8 + r() * 12, face(Math.cos(q), Math.sin(q))); return true; }
  if (a.job === 'woodcutter') { if (!had && r() < 0.75) { const p = c._drySpot(t, 30, 75); if (p) { c._go(a, p[0], p[1], 'gather', 2.4); a.load2 = true; return true; } } if (a.load2) { a.load2 = false; a.load = true; const b = t.b[Math.floor(r() * t.b.length)] || ring, q = r() * TAU; c._go(a, b.x + Math.cos(q) * 4.6, b.z + Math.sin(q) * 4.6, 'gather', 2); return true; } return false; }
  if (a.job === 'gatherer' && r() < 0.7) { const p = c._drySpot(t, 28, 95); if (p) { c._go(a, p[0], p[1], 'gather', 5 + r() * 7); return true; } } if (a.job === 'priest' && r() < 0.5) { const q = r() * TAU; c._go(a, ring.x + Math.cos(q) * 2.4, ring.z + Math.sin(q) * 2.4, r() < 0.5 ? 'pray' : 'point', 8 + r() * 12, face(-Math.cos(q), -Math.sin(q))); return true; } return false;
}
