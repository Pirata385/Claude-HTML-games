// A round world is played on a flat map and drawn bent around whoever looks at it. The shaders do it for every point
// (roll() in shaders.js); these are the same sums for the page: labels, culling and aiming.
import { U } from './shaders.js';
import { clamp, lerp, smooth } from '../core/noise.js';
const TAU = Math.PI * 2;
// How far up the air of a world of this side reaches. Above it there is only space.
export const airOf = (side) => clamp(side * 0.8, 700, 1700);
// x, z: where the viewer stands. up: metres above the sea. The higher, the rounder; at the edge of the air the map closes to a ball.
export function bendTo(world, x, z, up) { const b = U.uBend.value; if (!world || !world.wrap) { b.set(0, 0, 0, 1); return; } const S = world.m.side, R = world.m.relief, A = airOf(S), t = smooth(0.04, 1, up / A); b.set(x, z, lerp(0.85, TAU, t) / S, lerp(1, Math.min(1, 0.03 * S / R), smooth(Math.min(0.5, R * 1.6 / A), 1, up / A))); U.uCap.value = R * 1.02; }
export const flatNow = () => { U.uBend.value.z = 0; };
// From the map to where it is drawn. p: anything with x, y, z (y already stretched). Changes p.
export function bent(p) {
  const { x: X, y: Z, z: k, w: s } = U.uBend.value, cap = U.uCap.value; if (!k) return p; if (s < 1 && p.y < cap) p.y = cap - (cap - p.y) * s; const dx = p.x - X, dz = p.z - Z, d = Math.hypot(dx, dz), a = Math.min(d * k, 3.1), q = Math.sin(a), h = Math.sin(a / 2), R = 1 / k + p.y, m = d > 1e-4 ? q * R / d : 1; p.x = X + dx * m; p.z = Z + dz * m; p.y = p.y * Math.cos(a) - 2 / k * h * h; return p;
}
// And back: which point of the map is drawn here.
export function flat(p) {
  const { x: X, y: Z, z: k, w: s } = U.uBend.value, cap = U.uCap.value; if (!k) return p; const dx = p.x - X, dz = p.z - Z, r = Math.hypot(dx, dz), R = 1 / k, a = Math.atan2(r, p.y + R), m = r > 1e-4 ? a * R / r : 1; p.y = Math.hypot(r, p.y + R) - R; p.x = X + dx * m; p.z = Z + dz * m; if (s < 1 && p.y < cap) p.y = cap - (cap - p.y) / s; return p;
}
// How far along the ground anything can still be seen from up there.
export const horizon = (world, up) => { const k = U.uBend.value.z; if (!k) return 1e9; const R = 1 / k, h = Math.max(2, up), m = world.m.relief * U.uBend.value.w * 1.1; return Math.min(world.half * 1.35, R * (Math.acos(R / (R + h)) + Math.acos(R / (R + m))) + 30); };
