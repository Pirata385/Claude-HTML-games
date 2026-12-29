// Below the ground there are walls, a floor and a ceiling, and whoever is thrown about down there stays between them.
// Rules only. D(x, y, z): how solid a spot is; more than 0 is rock, masonry or furniture.
import { SPECIES } from '../creatures/species.js';
const STEP = 0.22, KNEE = 0.45; // the longest way without a look, and what feet get over by themselves
// The border between a free height a and a solid height b at one spot, on the free side of it.
export function edge(D, x, z, a, b) { for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (D(x, m, z) > 0) b = m; else a = m; } return a; }
// The floor below a free spot; null inside the rock, or when there is none as far as that.
export function bottom(D, x, y, z, far = 26) { if (D(x, y, z) > 0) return null; for (let a = y; a > y - far; a -= 0.25) if (D(x, a - 0.25, z) > 0) return edge(D, x, z, a, a - 0.25); return null; }
// How tall somebody stands and how far they reach to the side, as far as walls are concerned.
const tall = (a) => (a.type === 'b' ? Math.max(0.5, Math.min(2.4, SPECIES[a.spec].big * (a.size || 1) * 0.9)) : a.kid ? 1.1 : 1.65), wide = (a) => (a.type === 'b' ? Math.min(0.9, SPECIES[a.spec].big * (a.size || 1) * 0.3) : 0.32);
// Is there room for a body whose feet are at this spot? Knees and chest are what counts; the head only matters on the way up.
const room = (D, x, y, z, h) => D(x, y + Math.min(KNEE, h * 0.6), z) <= 0 && D(x, y + Math.min(0.7, h * 0.7), z) <= 0 && D(x, y + Math.min(1, h * 0.8), z) <= 0;
// The same for one of the crowd: could they get up here?
export const stands = (D, a, x, y, z) => room(D, x, y, z, tall(a));
// One step to the side: along the wall when it does not go straight on. Returns what was in the way: 0 nothing, 1 half of it, 2 all.
function aside(D, a, dx, dz, h, w) {
  const go = (x, z) => { const l = Math.hypot(x, z); if (l < 1e-9) return false; if (!room(D, a.x + x, a.y, a.z + z, h) || !room(D, a.x + x + x / l * w, a.y, a.z + z + z / l * w, h)) return false; a.x += x; a.z += z; return true; };
  if (go(dx, dz)) return 0; return go(dx, 0) || go(0, dz) ? 1 : 2;
}
// Pushed over the floor, which may rise and fall a little.
export function shove(D, a, dx, dz) {
  const h = tall(a), w = wide(a), n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STEP)); let free = true; for (let i = 0; i < n && free; i++) { const was = [a.x, a.y, a.z]; if (aside(D, a, dx / n, dz / n, h, w) === 2) return false; const f = bottom(D, a.x, a.y + KNEE + 0.05, a.z, 3); if (f === null) { [a.x, a.y, a.z] = was; free = false; } else a.y = f; } return free;
}
// Through the air of a cave for a moment. v: the speed, which walls and ceiling take away. Returns true when the feet are on the floor.
export function hurl(D, a, v, dt) {
  const h = tall(a), w = wide(a), n = Math.max(1, Math.ceil(Math.hypot(...v) * dt / STEP)), s = dt / n; for (let i = 0; i < n; i++) {
    if (v[0] || v[2]) { const q = aside(D, a, v[0] * s, v[2] * s, h, w); if (q) { const k = q > 1 ? -0.25 : 0.4; v[0] *= k; v[2] *= k; } }
    const y = a.y + v[1] * s; if (v[1] > 0) { if (D(a.x, y + h, a.z) > 0) v[1] = 0; else a.y = y; continue; } const from = a.y + KNEE + 0.05; if (D(a.x, y, a.z) > 0) { a.y = D(a.x, from, a.z) > 0 ? a.y : edge(D, a.x, a.z, from, y); return true; } a.y = y;
  } return false;
}
// Somebody the rock has closed around: into the nearest hollow, if there is one at hand. Returns false when there is none.
export function release(D, a) {
  const h = tall(a); if (room(D, a.x, a.y, a.z, h)) return true; for (let r = 0.3; r < 3.4; r += 0.35) for (const y of [0, -0.7, 0.7]) for (let i = 0; i < 12; i++) { const x = a.x + Math.cos(i * 0.5236) * r, z = a.z + Math.sin(i * 0.5236) * r; if (!room(D, x, a.y + y, z, h)) continue; const f = bottom(D, x, a.y + y + KNEE, z, 4); if (f === null) continue; a.x = x; a.y = f; a.z = z; a.hx = 1e9; return true; } return false;
}
