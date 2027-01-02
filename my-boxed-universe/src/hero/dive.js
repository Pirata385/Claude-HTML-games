// Under water the body goes where the eyes look. C (or Down) takes it under, Space (or Up) brings it back; looking far down
// and swimming on does the same. At the surface it floats as it always did. Knows nothing about air: see mortal/lungs.js.
import { clamp } from '../core/noise.js';
export const FLOAT = 1.35, STEEP = -0.62, ROOM = 2.1; // how deep the feet hang while one floats; the look that dives; how deep water has to be for it
const PACE = { mortal: [2, 3.3], god: [5, 26] };
export const mayDive = (h) => !h.boat && !(h.mount && h.mount.realm !== 'sea');
// Who has the weight to walk on the bottom: somebody in a diving dress, or a basilisk with water in its blood.
export const heavy = (h) => !h.mount && !!((h.rig && h.rig.sink) || (h.star && h.star.bed));
// metres a second under water, calm or hurried
const DRESS = [1.9, 2.9], WADE = [2.3, 3.5], LIFT = 1.8, FALL = 2.3; // somebody in a diving dress: through the water, along the bottom, up, and down
export function paceOf(h, run, slow = 1) { const M = h.mount, s = h.star; if (!h.human) return PACE.god[run ? 1 : 0]; return (M ? (run ? M.run : M.walk * 1.3) : s && s.swim ? Math.max(PACE.mortal[run ? 1 : 0], s.swim * (run ? 1 : 0.6)) : PACE.mortal[run ? 1 : 0] * (h.rig && h.rig.fins || 1)) * slow; }
// One moment in the water. f, r: unit vectors ahead and to the right (x, z). Sets the speed and says whether the body is under.
export function swimOn(h, dt, i, water, bed, f, r) {
  if (heavy(h)) return plod(h, dt, i, water, bed, f, r); const down = i.up < 0 || (i.mz > 0.3 && i.pitch < STEEP), top = water - FLOAT; if (!h.sub) { if (!down || !mayDive(h) || water - bed < ROOM) return false; h.sub = true; h.subAt = h.t; }
  const c = Math.cos(i.pitch), s = Math.sin(i.pitch); let X = f[0] * c * i.mz + r[0] * i.mx, Y = s * i.mz + clamp(i.up, -1, 1), Z = f[1] * c * i.mz + r[1] * i.mx; const l = Math.hypot(X, Y, Z), want = paceOf(h, i.run, i.slow || 1), k = 1 - Math.exp(-dt * (h.mount ? h.mount.hold || 3 : h.human ? 3.4 : 5)); if (l > 1) { X /= l; Y /= l; Z /= l; }
  h.vx += (X * want - h.vx) * k; h.vy += (Y * want - h.vy) * k; h.vz += (Z * want - h.vz) * k; if (h.y >= top - 0.04 && Y >= -0.02 && h.t - (h.subAt || 0) > 0.35) { h.sub = false; h.vy = Math.min(h.vy, 1); return false; } if (h.y > top && h.vy > 0) h.vy = 0; return true;
}
// In a diving dress one sinks and walks on the bottom. The way up fills it with air: one rises, and floats as long as one likes.
function plod(h, dt, i, water, bed, f, r) {
  const top = water - FLOAT, low = water - bed < ROOM; if (!h.sub) { if (!(i.up < 0 || h.afoot) || low && !h.afoot) return false; h.sub = true; h.subAt = h.t; } h.afoot = false; const up = i.up > 0, S = h.star && h.star.bed ? h.star : null, W = S ? [S.run * 0.45, S.runMost * (h.onBed ? 0.6 : 0.4)] : h.onBed ? WADE : DRESS, want = W[i.run ? 1 : 0] * (i.slow || 1), k = 1 - Math.exp(-dt * (h.onBed ? 7 : 2.4)), X = f[0] * i.mz + r[0] * i.mx, Z = f[1] * i.mz + r[1] * i.mx, l = Math.max(1, Math.hypot(X, Z));
  h.vx += (X / l * want - h.vx) * k; h.vz += (Z / l * want - h.vz) * k; h.vy += ((up ? LIFT : i.up < 0 ? -FALL * 1.9 : -FALL) - h.vy) * (1 - Math.exp(-dt * 2.6)); if (up && !low && h.y >= top - 0.04 && h.t - (h.subAt || 0) > 0.35) { h.sub = false; h.vy = Math.min(h.vy, 1); return false; } return true;
}
// Is there water over the mouth of whoever stands, swims or flies at x, y, z?
export function drowned(w, x, y, z, mouth = 1.5) { if (w.indoor) return false; const q = w.pool ? w.pool(x, y + 0.4, z) : null; if (q) return q.water > y + mouth + 0.02; const s = w.sample(x, z, 1); return s.water > y + mouth + 0.02 && y + mouth > s.h - 0.5; }
