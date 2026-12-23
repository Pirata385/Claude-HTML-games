// Where a torch goes: into the ground, or onto the wall one looks at. Knows the rock, nothing about drawing.
import { clamp } from '../core/noise.js';
export const MOST = 400; // torches one world keeps
const REACH = 4.4;
// eye: where the look starts, d: its direction, feet: height of the feet. Returns { x, y, z, yaw, wall } or null.
// yaw points the way a wall torch leans out: local +z is (sin yaw, cos yaw).
export function spotFor(w, eye, d, feet, reach = REACH) {
  const D = (x, y, z) => w.density(x, y, z), wet = (x, y, z) => { const s = w.sample(x, z, 1); return s.water > s.h && y < s.water && y > s.h - 1; }, H = w.edge - 0.6, inside = (x, z) => Math.abs(x) < H && Math.abs(z) < H; let t = 0, hit = null; if (D(...eye) > 0) return null;
  while (t < reach) { const u = Math.min(reach, t + 0.15); if (D(eye[0] + d[0] * u, eye[1] + d[1] * u, eye[2] + d[2] * u) > 0) { let a = t, b = u; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (D(eye[0] + d[0] * m, eye[1] + d[1] * m, eye[2] + d[2] * m) > 0) b = m; else a = m; } hit = b; break; } t = u; }
  const turn = Math.atan2(-d[0], -d[2]); if (hit !== null) {
    const x = eye[0] + d[0] * hit, y = eye[1] + d[1] * hit, z = eye[2] + d[2] * hit, e = 0.4, n = [D(x - e, y, z) - D(x + e, y, z), D(x, y - e, z) - D(x, y + e, z), D(x, y, z - e) - D(x, y, z + e)], l = Math.hypot(...n) || 1; if (!inside(x, z) || wet(x, y, z)) return null; const up = n[1] / l; if (up > 0.62) return { x, y, z, yaw: turn, wall: 0 };
    if (up > -0.6 && y > feet + 0.35) { const h = Math.hypot(n[0], n[2]) || 1, yaw = Math.atan2(n[0] / h, n[2] / h); return { x, y, z, yaw, wall: 1 }; }
  }
  // Nothing to fix it to in reach: into the ground, as far ahead as there is room.
  const h = Math.hypot(d[0], d[2]) || 1, fx = d[0] / h, fz = d[2] / h; for (let r = clamp(hit === null ? 1.7 : hit * Math.hypot(d[0], d[2]) - 0.35, 0.45, 1.7); r > 0.3; r -= 0.35) { const x = eye[0] + fx * r, z = eye[2] + fz * r; if (!inside(x, z)) continue; let y = Math.min(eye[1], feet + 1.4); if (D(x, y, z) > 0) continue; for (const end = feet - 2.4; y > end; y -= 0.2) if (D(x, y - 0.2, z) > 0) { let a = y, b = y - 0.2; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (D(x, m, z) > 0) b = m; else a = m; } return wet(x, a + 0.1, z) ? null : { x, y: b, z, yaw: turn, wall: 0 }; } } return null;
}
// Is there still something under or behind it?
export const holds = (w, q) => { for (const e of [0.15, 0.4]) if ((q.wall ? w.density(q.x - Math.sin(q.yaw) * e, q.y, q.z - Math.cos(q.yaw) * e) : w.density(q.x, q.y - e, q.z)) > -0.35) return true; return false; };
