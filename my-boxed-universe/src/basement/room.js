// The basement: a workbench with room for three boxes, a night window, shelves and pipes.
import * as THREE from 'three';
import { Geo } from '../render/geo.js';
import { roomMaterial } from '../render/shaders.js';
import { hash2 } from '../core/rng.js';
import { FLOOR, CEIL } from './box.js';
export const GAP = 2.35, slotX = (i) => (i - 1) * GAP;
export const roomUniforms = () => ({ uLamp: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uLampCol: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uMoon: { value: new THREE.Vector3(0.085, 0.12, 0.215) }, uUnit: { value: 1 }, uRoomFog: { value: 0 } });
export function buildRoom(u) {
  const g = new Geo(), T = FLOOR, wood = (s, k = 1) => [128, 88, 56].map((v) => v * k * (0.86 + 0.24 * hash2(5, s, 1)));
  for (let i = 0; i < 7; i++) g.box(-4.6, T - 0.14, -1.45 + i * 0.44, 4.6, T - (i % 2) * 0.004, -1.45 + i * 0.44 + 0.43, wood(i)); g.box(-4.65, T - 0.4, 1.5, 4.65, T - 0.13, 1.6, wood(20, 0.8));
  for (const x of [-4.2, 4.2]) for (const z of [-1.2, 1.35]) g.box(x - 0.13, T - 2.6, z - 0.13, x + 0.13, T - 0.14, z + 0.13, wood(x * 3 + z, 0.7));
  const wall = -3.4; for (let r = 0; r < 15; r++) for (let c = -9; c < 9; c++) { const x = c * 1.05 + (r % 2) * 0.52, y = T - 2.6 + r * 0.42; if (x > -5.6 && x < -2.4 && y > 1 && y < 2.75) continue; const v = 0.8 + 0.35 * hash2(6, r, c); g.box(x, y, wall - 0.2, x + 1.02, y + 0.39, wall + 0.03 * hash2(7, r, c), [70 * v, 66 * v, 74 * v]); }
  g.box(-14, T - 2.6, wall - 0.25, 14, CEIL + 0.6, wall - 0.12, [40, 38, 44]); g.box(-14, T - 2.75, -4, 14, T - 2.6, 7, [52, 48, 50]);
  // window
  g.box(-5.4, 1.12, wall - 0.12, -2.5, 2.55, wall - 0.1, [120, 160, 230]); for (const [a, b, c, d] of [[-5.5, 1.0, -2.4, 1.12], [-5.5, 2.55, -2.4, 2.68], [-5.5, 1.0, -5.38, 2.68], [-2.52, 1.0, -2.4, 2.68], [-4.0, 1.1, -3.9, 2.6], [-5.4, 1.8, -2.5, 1.87]]) g.box(a, b, wall - 0.12, c, d, wall + 0.12, [96, 78, 62]);
  // shelf with jars and small parcels
  g.box(0.6, 0.98, wall, 5.6, 1.06, wall + 0.62, wood(31, 0.8)); g.box(0.6, 1.98, wall, 5.6, 2.06, wall + 0.62, wood(32, 0.8)); for (const x of [0.75, 3.1, 5.35]) g.box(x, 0.4, wall, x + 0.1, 2.05, wall + 0.12, wood(33, 0.6));
  let x = 0.95; for (let i = 0; i < 17; i++) { const row = i < 9 ? 1.06 : 2.06; if (i === 9) x = 0.9; const w = 0.24 + 0.24 * hash2(8, i, 0), h = 0.24 + 0.4 * hash2(8, i, 1), k = hash2(8, i, 2); if (k < 0.5) g.box(x, row, wall + 0.1, x + w, row + h, wall + 0.48, [176, 130, 82].map((v) => v * (0.75 + k))); else { g.tube([x + w / 2, row, wall + 0.3], [x + w / 2, row + h * 0.8, wall + 0.3], w * 0.42, w * 0.42, 8, k < 0.75 ? [70, 112, 104] : [132, 74, 62], 0, true); g.tube([x + w / 2, row + h * 0.8, wall + 0.3], [x + w / 2, row + h * 0.95, wall + 0.3], w * 0.36, w * 0.36, 8, [92, 90, 88], 0, true); } x += w + 0.08 + 0.1 * hash2(8, i, 3); }
  // beams, pipes
  for (const z of [-2.4, 0, 2.4]) g.box(-14, CEIL, z - 0.13, 14, CEIL + 0.35, z + 0.13, wood(40 + z, 0.55)); g.box(-14, CEIL + 0.35, -4, 14, CEIL + 0.5, 7, [46, 36, 32]); g.tube([-14, 2.72, -2.9], [14, 2.72, -2.9], 0.09, 0.09, 8, [92, 78, 66]); g.tube([6.3, -3, -3], [6.3, 2.72, -2.9], 0.09, 0.09, 8, [92, 78, 66]);
  // things on the bench
  g.tube([3.75, T, 0.9], [3.75, T + 0.16, 0.9], 0.13, 0.13, 10, [206, 176, 120], 0.7); g.tube([3.75, T + 0.01, 0.9], [3.75, T + 0.17, 0.9], 0.07, 0.07, 8, [150, 110, 70], 0, true); g.box(-3.95, T, 0.75, -3.5, T + 0.05, 0.83, [170, 60, 50]); g.box(-3.5, T + 0.005, 0.765, -3.05, T + 0.03, 0.815, [150, 154, 160]);
  const m = new THREE.Mesh(g.build(), roomMaterial(u)); m.frustumCulled = false; return m;
}
// Marks on the table where a box can stand.
export function buildSlot(u) { const g = new Geo(), y = FLOOR + 0.004, a = 0.5, b = 0.535, col = [226, 206, 160]; for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const s = -a + k * (2 * a / 6) + 0.02, e = s + 0.12; if (i < 2) { const z = i ? a : -b; g.box(s, y, z, e, y + 0.003, z + 0.035, col, 0.7); } else { const x = i === 2 ? a : -b; g.box(x, y, s, x + 0.035, y + 0.003, e, col, 0.7); } } const m = new THREE.Mesh(g.build(), roomMaterial(u)); m.frustumCulled = false; return m; }
