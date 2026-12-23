// What a building takes up on the ground, in its own axes (door towards +z), metres. One list for whoever walks: the
// player's body, the crowd, and the map that people use to find their way.
//   b: boxes [x0, z0, x1, z1, top, low]; r: round ones [x, z, radius, top]; door: where one stands to go in
import { K, look } from './kinds.js';
import { hash2 } from '../core/rng.js';
const two = (f) => [f(1), f(-1)];
const F = {};
F[K.TENT] = { r: [[0, 0, 2.05, 2.4]], door: [0, 2.9] }; F[K.HUT] = { r: [[0, 0, 2.65, 3]], door: [0, 3.4] }; F[K.LONG] = { b: [[-3.95, -2.45, 3.95, 2.45, 3.4]], door: [0.6, 3.3] }; F[K.TIMBER] = { b: [[-3.05, -2.65, 3.05, 2.65, 6]], door: [-1.2, 3.5] }; F[K.BRICK] = { b: [[-3.2, -2.9, 3.2, 2.9, 7]], door: [0, 3.7] };
F[K.DUNE] = { b: [[-2.6, -2, 2.6, 2.35, 2]], door: [0, 3.2] }; F[K.MUD] = { b: [[-2.45, -2.25, 2.45, 2.25, 2.7]], door: [0.5, 3.1] }; F[K.ADOBE] = { b: [[-3.2, -2.5, 0.4, 2.5, 5], [0.4, -2.5, 3.2, 2.5, 2.8], [3.2, -2.1, 4, 2.25, 1.6]], door: [-1.4, 3.3] }; F[K.DOME] = { b: [[-3.3, -2.8, 3.3, 2.8, 3.3]], door: [0, 3.5] }; F[K.VILLA] = { b: [[-3.6, -2.9, 1.2, 2.9, 6.6], [1.2, -2.9, 3.6, 2.9, 3.3]], door: [-0.9, 3.7] };
F[K.LEAN] = { b: [[-2.3, -1.6, 2.3, 1.3, 1.9]], door: [0, 2.1] }; F[K.STILT] = { b: [[-2.4, -2.1, 2.4, 2.1, 4.2]], door: [0, 3.9] }; F[K.STILT2] = { b: [[-3.4, -2.4, 3.4, 2.4, 4.8]], door: [0, 4.2] }; F[K.CURVE] = { b: [[-3.7, -2.5, 3.7, 2.5, 4.8]], door: [0, 4.3] }; F[K.TIERED] = { b: [[-3.7, -3, 3.7, 3, 5]], door: [0, 3.8] };
F[K.FIRE] = { r: [[0, 0, 1.35, 0.4]] }; F[K.WELL] = { r: [[0, 0, 1.05, 0.86]] }; F[K.STORE] = { b: [[-2.4, -2.4, 2.4, 2.4, 4.8], [2.55, -0.65, 3.75, 2, 0.9]], door: [0, 3.2] }; F[K.MARKET] = { b: [[-3.55, 0.05, -0.85, 1.15, 0.9], [0.55, -0.95, 3.25, 0.15, 0.9], [0.2, 1.4, 0.9, 2.1, 0.6]] };
F[K.FORGE] = { b: [[-2.7, -2.4, 2.7, -2, 2.8], [-2.7, -2, -2.3, 1.6, 2.8], [-2.3, -2, -0.8, -0.9, 1], [0.35, -0.25, 1.4, 0.25, 0.85], [-3.1, -2.8, 3.1, 2.4, 3.6, 2.7]], door: [0.9, 1.1] }; F[K.MILL] = { r: [[0, 0, 2.55, 7]], door: [0, 3.5] };
F[K.STONES] = { b: [[-0.9, -0.5, 0.9, 0.5, 0.8]], r: [0, 1, 2, 3, 4, 5, 6].map((i) => [Math.cos(i / 7 * 6.283) * 4.4, Math.sin(i / 7 * 6.283) * 4.4, 0.55, 2.5]) }; F[K.TEMPLE] = { b: [[-5, -4.4, 5, 5, 0.4], [-4.5, -3.9, 4.5, 4.4, 0.8], [-3.2, -3.2, 3.2, 1.6, 4.4], [-4.7, -4.1, 4.7, 4.5, 5.8, 4.3]], r: [...[-3.9, -2.3, -0.8, 0.8, 2.3, 3.9].map((x) => [x, 3.7, 0.36, 4.4]), ...[-3.2, -1, 1.4].flatMap((z) => two((s) => [3.9 * s, z, 0.36, 4.4]))], door: [0, 5.8] };
F[K.CHURCH] = { b: [[-3.4, -6, 3.4, 2.4, 7], [-1.9, 2.4, 1.9, 6, 11.5]], door: [0, 6.9] }; F[K.FORT] = { b: [[-5, -3.4, 5, 3.4, 5], ...two((s) => [5.6 * s - 1.4, -4.4, 5.6 * s + 1.4, -1.6, 7])], door: [0, 4.3] }; F[K.CASTLE] = { b: [[-6, -6, 6, 6, 5.2], [-3, -3.6, 3, 2.4, 12.5]], r: [[-6, -6], [6, -6], [6, 6], [-6, 6]].map(([x, z]) => [x, z, 2.05, 9.3]), door: [0, 6.9] };
F[K.HALL] = { b: [[-5, -3.2, 5, 3.2, 6.4]], door: [0, 4.1] }; F[K.IDOL] = { b: [[-1.3, -1.3, 1.3, 1.3, 0.6], [-0.95, -0.95, 0.95, 0.95, 1]], r: [[0, 0, 0.55, 4.7]] };
F[K.ROW] = { b: [[-3.2, -2.8, 3.2, 2.8, 8.5], [0.3, 2.8, 2.5, 3.5, 3.4]], door: [-1.9, 4.1] }; F[K.ARCADE] = { b: [[-3.5, -2.8, 3.5, 1.7, 9], [-3.5, 1.7, 3.5, 2.8, 9, 3]], door: [0, 2.6] }; F[K.SHOPHOUSE] = { b: [[-3.4, -2.7, 3.4, 2.2, 8]], door: [1.5, 3.2] }; F[K.FLATS] = { b: [[-3.6, -3.2, 3.6, 3.2, 15.7]], door: [0, 4.1] }; F[K.PATIOS] = { b: [[-3.6, -3.2, 3.6, 3.2, 6], [-3.6, -3.2, 2.6, 1.4, 12]], door: [0, 4.1] }; F[K.GARDENS] = { b: [[-3.5, -3.1, 3.5, 3.1, 16]], door: [0, 4] };
F[K.SKY] = { b: [[-6.4, -6, 6.4, 6, 6], [-5, -4.8, 5, 4.8, 42]], door: [0, 7] }; F[K.SPIRE] = { b: [[-6.2, -5.8, 6.2, 5.8, 5]], r: [[0, 0, 5, 43]], door: [1.4, 6.8] }; F[K.PAGODA] = { b: [[-6.2, -5.8, 6.2, 5.8, 1], [-5, -4.7, 5, 4.7, 40]], door: [0, 7.8] }; F[K.FACTORY] = { b: [[-7.4, -5.4, 7.4, 5.4, 7.6]], r: [[-5, -7, 1, 15], [-1.6, -7, 1, 15], [2.6, -7, 1.3, 4.6]], door: [-3.4, 6.4] };
F[K.STATION] = { b: [[-9.5, -2.6, 9.5, 2.8, 6], [-2.3, 2.8, 2.3, 3.4, 9]], door: [0, 4.4] }; F[K.SCHOOL] = { b: [[-7.2, -3.6, 7.2, 3.6, 8], [-1.9, 3.6, 1.9, 4.8, 7.6]], door: [0, 5.7] }; F[K.HOSPITAL] = { b: [[-7.2, -5.2, 7.2, 1.2, 12], [-4, 1.2, 4, 5.2, 3.4]], door: [0, 6.2] }; F[K.POWER] = { b: [[-7, 0.4, 7, 5.4, 6]], r: [[-3.6, -3.6, 3.3, 13], [3.6, -3.6, 3.3, 13]], door: [-4, 6.3] }; F[K.AIRPORT] = { b: [[-12, -3.6, 8, 3.4, 6]], r: [[11.4, 0, 1.6, 14]], door: [-2, 5.2] };
F[K.FOUNTAIN] = { r: [[0, 0, 2.5, 0.7]] }; F[K.KIOSK] = { b: [[-1, -0.8, 1, 1.05, 2.6]] }; F[K.SHOP] = { b: [[-2.8, -2.6, 2.8, 2.6, 6.8]], door: [0, 3.5] }; F[K.GARAGE] = { b: [[-3, -2.8, 3, 1.6, 4.4], [-3.9, 2.4, -3.2, 2.9, 1.6]], door: [-1.9, 2.5] };
F[K.EYRIE] = { r: [[0, 0, 2.55, 5.2]], door: [0, 3.3] }; F[K.TWIN] = { r: [[-1.5, 0, 2.05, 4.2], [1.75, -0.5, 1.65, 7]], door: [-1.5, 2.7] }; F[K.ORRERY] = { r: [[0, 0, 1.15, 2.4], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [Math.cos(i / 7 * 6.2832 + 0.224) * 4.1, Math.sin(i / 7 * 6.2832 + 0.224) * 4.1, 0.45, 3.4])] };
export const PALE = { [K.PALISADE]: [1.53, 0.35, 2.3], [K.RAMPART]: [1.55, 0.8, 4.2] }, ROUND = { [K.TOWER]: [1.95, 7.2] };
export const FOOT = F;
// The same house keeps its number, size and colour for as long as it stands, whatever happens to its neighbours.
export const idOf = (b, i = 0) => (b.s === undefined ? i : b.s + 20);
export const scaleOf = (b, seed) => (b.t === 'home' ? 0.82 + 0.2 * hash2(seed, idOf(b), 5) : b.t === 'office' ? 0.72 + 0.34 * hash2(seed, idOf(b), 5) : 1);
const kept = new WeakMap();
// The solid parts of a building in the world: { x, z, top, low } with r, or with hx, hz, c, s. Heights count from its floor.
export function solidsOf(b, seed, style) {
  const key = `${b.x}|${b.z}|${b.l}`; let o = kept.get(b); if (o && o.key === key) return o.l; const kind = look(b, style, 0.5)[0], f = F[kind], l = []; if (f) { const k = scaleOf(b, seed), c = Math.cos(b.r || 0), s = Math.sin(b.r || 0), at = (x, z) => ({ x: b.x + (x * c - z * s) * k, z: b.z + (x * s + z * c) * k });
    for (const [x0, z0, x1, z1, top, low = -9] of f.b || []) l.push({ ...at((x0 + x1) / 2, (z0 + z1) / 2), hx: (x1 - x0) / 2 * k, hz: (z1 - z0) / 2 * k, c, s, top: top * k, low: low * k }); for (const [x, z, r, top] of f.r || []) l.push({ ...at(x, z), r: r * k, top: top * k, low: -9 }); } kept.set(b, { key, l }); return l;
}
// Where one stands before the door, or null when a place has none.
export function doorOf(b, seed, style) { const f = F[look(b, style, 0.5)[0]]; if (!f || !f.door) return null; const k = scaleOf(b, seed), c = Math.cos(b.r || 0), s = Math.sin(b.r || 0), [x, z] = f.door; return [b.x + (x * c - z * s) * k, b.z + (x * s + z * c) * k]; }
// How far a point is from a solid part (negative inside), and which way is out.
const out = { d: 0, nx: 0, nz: 0 };
export function gapTo(o, x, z) {
  const dx = x - o.x, dz = z - o.z; if (o.hx === undefined) { const l = Math.hypot(dx, dz) || 1e-6; out.d = l - o.r; out.nx = dx / l; out.nz = dz / l; return out; } const u = dx * o.c + dz * o.s, v = -dx * o.s + dz * o.c, a = Math.abs(u) - o.hx, b = Math.abs(v) - o.hz; let p = 0, q = 0;
  if (a <= 0 && b <= 0) { if (a > b) p = Math.sign(u) || 1; else q = Math.sign(v) || 1; out.d = Math.max(a, b); } else { p = Math.max(a, 0) * Math.sign(u); q = Math.max(b, 0) * Math.sign(v); const l = Math.hypot(p, q); p /= l; q /= l; out.d = l; } out.nx = p * o.c - q * o.s; out.nz = p * o.s + q * o.c; return out;
}
// How far along a -> b (0..1) a ray on the ground meets a solid part grown by pad; 1 when it does not.
export function meets(o, ax, az, bx, bz, pad = 0) {
  const dx = bx - ax, dz = bz - az; if (o.hx === undefined) { const fx = ax - o.x, fz = az - o.z, r = o.r + pad, A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - r * r, D = B * B - A * C; if (A < 1e-6 || C < 0 || D < 0) return 1; const t = (-B - Math.sqrt(D)) / A; return t >= 0 && t < 1 ? t : 1; }
  const X = ax - o.x, Z = az - o.z, p = [X * o.c + Z * o.s, -X * o.s + Z * o.c], d = [dx * o.c + dz * o.s, -dx * o.s + dz * o.c], h = [o.hx + pad, o.hz + pad]; if (Math.abs(p[0]) < h[0] && Math.abs(p[1]) < h[1]) return 1; let lo = 0, hi = 1; for (let i = 0; i < 2; i++) { if (Math.abs(d[i]) < 1e-9) { if (Math.abs(p[i]) > h[i]) return 1; continue; } let a = (-h[i] - p[i]) / d[i], b = (h[i] - p[i]) / d[i]; if (a > b) [a, b] = [b, a]; lo = Math.max(lo, a); hi = Math.min(hi, b); if (lo > hi) return 1; } return lo;
}
