// What surrounds a dragon that has become its element. The body itself is drawn by pureMaterial (render/shaders.js); here are
// the numbers of the eight looks, and what falls, burns and drifts off such a body while it is near the camera.
import { SPECIES } from '../creatures/species.js';
import { beads } from './beads.js';
export const PURE_LOOK = { air: 1, water: 2, plant: 3, earth: 4, fire: 5, light: 6, shadow: 7, plasma: 8 };
// A place on the line from the tail (0) to the nose (1): [x, y, z, how thick the body is there].
export function pureSpot(a, t) { const l = beads(a), i = Math.min(l.length - 1, Math.max(0, Math.round(t * (l.length - 1)))), b = l[i]; return [b.x, (b.y0 + b.y1) / 2, b.z, b.r, b.y0, b.y1]; }
// A second of each: [kind, how many, options, above (1), below (-1) or all round (0)]
const SHED = {
  air: [['air', 16, { speed: 2.4, scale: 1.2, col: [232, 244, 248], a: 0.8, life: 0.6 }, 0], ['leaf', 3, { speed: 3, up: 1 }, 0], ['dust', 3, { speed: 2, scale: 0.7, col: [226, 236, 240] }, -1]],
  water: [['splash', 26, { speed: 0.8, up: 0.2, scale: 1.3 }, -1], ['vapour', 5, { speed: 0.6, scale: 0.7 }, 0]],
  plant: [['leaf', 12, { speed: 1.2 }, 1], ['light', 4, { speed: 0.4, scale: 0.6, col: [230, 240, 150] }, 0]],
  earth: [['rock', 9, { speed: 0.8, scale: 0.8 }, -1], ['dust', 7, { speed: 0.7, scale: 0.8 }, -1]],
  fire: [['ember', 20, { speed: 1, up: 2.4, scale: 1.3 }, 1], ['soot', 1.2, { up: 2, scale: 0.4 }, 1]],
  light: [['light', 26, { speed: 1.2, up: 0.8, scale: 1.1, col: [255, 244, 196] }, 0]],
  shadow: [['smoke', 16, { speed: 0.7, scale: 1.1, col: [20, 14, 30], a: 1.6, life: 0.6 }, 0], ['ember', 6, { speed: 0.6, up: 0.8, col: [168, 108, 246] }, 1]],
  plasma: [['spark', 34, { speed: 3, scale: 1.6, col: [236, 150, 255] }, 0], ['light', 6, { speed: 1, scale: 0.8, col: [150, 170, 255] }, 0]],
};
const LAMP = new Set(['fire', 'light', 'plasma']);
// L.eye: where the camera is; no flame stands right before it
export function aura(L, a, dt, rnd = Math.random) {
  const S = a.size || 1, big = Math.max(0.6, SPECIES[a.spec].big * S * 0.25); for (const [k, n, o, side] of SHED[a.el] || []) { let m = n * dt; m = Math.floor(m) + (rnd() < m % 1 ? 1 : 0); for (let i = 0; i < m; i++) { const [x, y, z, r, y0, y1] = pureSpot(a, rnd()), g = rnd() * 6.283, c = Math.cos(g) * r, s = Math.sin(g) * r; L.fx.emit(k, x + c, side > 0 ? y1 : side < 0 ? y0 + (y1 - y0) * 0.3 : y + (rnd() - 0.5) * (y1 - y0), z + s, 1, { ...o, scale: (o.scale || 1) * Math.sqrt(big) }); } }
  if (a.el === 'fire') { const n = 11; for (let i = 0; i < n; i++) { const [x, , z, r, , y1] = pureSpot(a, 0.03 + 0.76 * i / (n - 1)), w = (i * 0.618) % 1; if (L.eye && Math.hypot(L.eye.x - x, L.eye.y - y1, L.eye.z - z) < 4) continue; L.tongues.push([x + (w - 0.5) * r, y1 - r * 0.75, z + (0.5 - w) * r, 0.7 + (1.3 + 0.5 * w) * r, 0.4 + r * 0.7, 0.95, i * 7.7]); } }
  if (LAMP.has(a.el) && L.lamps) { const p = pureSpot(a, 0.6); L.lamps.push([p[0], p[5], p[2], 15]); }
}
