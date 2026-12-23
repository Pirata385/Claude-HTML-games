// The ball a planet is when seen from space, and how its places match those of the flat map one walks on.
// The map runs once around the planet from left to right and from pole to pole from top to bottom.
import { BIOMES } from '../world/biomes.js';
import { tinter } from './tint.js';
const PI = Math.PI, TAU = PI * 2;
export const lonLat = (x, z, side) => [x / side * TAU, -z / side * PI];
export const onMap = (lon, lat, side) => { const l = lon - TAU * Math.floor((lon + PI) / TAU); return [l / TAU * side, -lat / PI * side]; };
// Direction out of the middle of the ball. North is up, east to the right.
export const overGlobe = (lon, lat) => { const c = Math.cos(lat); return [c * Math.sin(lon), Math.sin(lat), c * Math.cos(lon)]; };
// Time of day at a longitude while the bulb stands over another one. The sun comes up in the east.
export const hourAt = (lon, sun) => { const d = sun - lon, a = d - TAU * Math.round(d / TAU); return ((12.2 - a / TAU * 24) % 24 + 24) % 24; };
// The real map in the size of a sketch.
export function mapOf(m, n) { const h = new Float32Array(n * n), c = new Uint8Array(n * n * 3), b = new Uint8Array(n * n), M = m.N - 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = Math.round(y / n * M) * m.N + Math.round(x / n * M), k = y * n + x, q = BIOMES[m.B[i]].tones[0]; h[k] = m.W[i] > -9000 && m.H[i] > 0 ? 0 : m.H[i]; b[k] = m.B[i]; c.set(q, k * 3); } return { n, h, c, b, relief: m.relief }; }
const SEA = [58, 150, 205], DEEP = [26, 84, 158];
// Vertices of a ball with hills. W, H: how many steps around and from pole to pole.
export function globe(map, W, H, params) {
  const { n, h, c, b, relief } = map, own = params.planet || {}, tint = tinter(own), V = (W + 1) * (H + 1), pos = new Float32Array(V * 3), col = new Uint8Array(V * 4), idx = [], sea = own.sea || [1, 1, 1], hot = own.molten; let q = 0;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++, q++) {
    const pole = j === 0 || j === H, y = Math.min(n - 1, Math.round(j / H * n)) % n, x = pole ? 0 : Math.round(i / W * n) % n, k = y * n + x, e = h[k], wet = e <= 0, r = 1 + (wet ? 0 : Math.min(1.1, e / relief) * 0.085), d = overGlobe(i / W * TAU - PI, PI / 2 - j / H * PI); pos.set([d[0] * r, d[1] * r, d[2] * r], q * 3);
    let o; if (wet && hot) o = [255, 120, 30]; else if (wet) { const t = Math.min(1, -e / (relief * 0.16)); o = SEA.map((s, a) => Math.min(255, (s + (DEEP[a] - s) * t) * sea[a])); } else o = tint([c[k * 3], c[k * 3 + 1], c[k * 3 + 2]], BIOMES[b[k]].tex[0]); col[q * 4] = o[0]; col[q * 4 + 1] = o[1]; col[q * 4 + 2] = o[2]; col[q * 4 + 3] = wet ? (hot ? 128 : 0) : b[k] === 17 ? 128 : 255;
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, e = a + 1, f = a + W + 1, g = f + 1; if (j) idx.push(a, f, e); if (j < H - 1) idx.push(e, f, g); } return { pos, col, idx: V > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx) };
}
