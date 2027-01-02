// Under water the body goes where the eyes look. C (or Down) takes it under, Space (or Up) brings it back; looking far down
// and swimming on does the same. At the surface it floats as it always did. Knows nothing about air: see mortal/lungs.js.
import { clamp } from '../core/noise.js';
export const FLOAT = 1.35, STEEP = -0.62, ROOM = 2.1; // how deep the feet hang while one floats; the look that dives; how deep water has to be for it
const PACE = { mortal: [2, 3.3], god: [5, 26] };
export const mayDive = (h) => !h.boat && !(h.mount && h.mount.realm !== 'sea');
// metres a second under water, calm or hurried
export function paceOf(h, run, slow = 1) { const M = h.mount, s = h.star; if (!h.human) return PACE.god[run ? 1 : 0]; return (M ? (run ? M.run : M.walk * 1.3) : s && s.swim ? Math.max(PACE.mortal[run ? 1 : 0], s.swim * (run ? 1 : 0.6)) : PACE.mortal[run ? 1 : 0]) * slow; }
// One moment in the water. f, r: unit vectors ahead and to the right (x, z). Sets the speed and says whether the body is under.
export function swimOn(h, dt, i, water, bed, f, r) {
  const down = i.up < 0 || (i.mz > 0.3 && i.pitch < STEEP), top = water - FLOAT; if (!h.sub) { if (!down || !mayDive(h) || water - bed < ROOM) return false; h.sub = true; h.subAt = h.t; }
  const c = Math.cos(i.pitch), s = Math.sin(i.pitch); let X = f[0] * c * i.mz + r[0] * i.mx, Y = s * i.mz + clamp(i.up, -1, 1), Z = f[1] * c * i.mz + r[1] * i.mx; const l = Math.hypot(X, Y, Z), want = paceOf(h, i.run, i.slow || 1), k = 1 - Math.exp(-dt * (h.mount ? h.mount.hold || 3 : h.human ? 3.4 : 5)); if (l > 1) { X /= l; Y /= l; Z /= l; }
  h.vx += (X * want - h.vx) * k; h.vy += (Y * want - h.vy) * k; h.vz += (Z * want - h.vz) * k; if (h.y >= top - 0.04 && Y >= -0.02 && h.t - (h.subAt || 0) > 0.35) { h.sub = false; h.vy = Math.min(h.vy, 1); return false; } if (h.y > top && h.vy > 0) h.vy = 0; return true;
}
// Is there water over the mouth of whoever stands, swims or flies at x, y, z?
export function drowned(w, x, y, z, mouth = 1.5) { if (w.indoor) return false; const s = w.sample(x, z, 1); return s.water > y + mouth + 0.02 && y + mouth > s.h - 0.5; }
