// What a burning patch of ground looks like from near: which flames stand where, how they climb, and what turns black.
// Numbers only. A patch comes from sky.js: f counts down from f0 while it burns, heat goes up and down.
import { clamp, smooth } from '../core/noise.js';
import { hash2 } from '../core/rng.js';
const TAU = Math.PI * 2;
// How much of what was there is gone, 0..1.
export const wasted = (f) => clamp(1 - f.f / (f.f0 || 1), 0, 1);
// The flames of a patch. env: { cell, grass (0..1), ground(x, z), trees(x, z, r) -> [{ x, y, z, tall }], houses(x, z, r) ->
// [{ x, y, z, r, high }] }. Every flame: foot, height, width, seed, and from which share of the burning on it stands there.
export function kindling(f, env) {
  const o = [], c = env.cell, S = (f.i * 73856093) ^ (f.j * 19349663), h = (i, k) => hash2(S, i, k), add = (kind, x, y, z, high, w, from, till = 1) => o.push({ kind, x, y, z, h: high, w, from, till, seed: h(o.length, 9) * 40 });
  const n = Math.round(1 + 7 * Math.min(1, env.grass * 1.3)); for (let i = 0; i < n && env.grass + 0.2 > 0; i++) { if (env.grass <= 0 && i > 1) break; const a = h(i, 1) * TAU, d = Math.sqrt((i + h(i, 2)) / n) * c * 0.6, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; add('grass', x, env.ground(x, z), z, 0.6 + 1.1 * h(i, 3) * (0.5 + env.grass), 1.1 + 1.2 * h(i, 4), 0.02 + 0.3 * (d / c), 0.75 + 0.25 * h(i, 5)); }
  for (const t of env.trees(f.x, f.z, c * 0.62).slice(0, 4)) {
    const H = clamp(t.tall, 1.5, 16), k = H / 8; add('trunk', t.x, t.y - 0.1, t.z, 1.6 + 0.24 * H, 0.9 + 0.5 * k, 0, 1); add('trunk', t.x + 0.12 * k, t.y + H * 0.2, t.z, 1.2 + 0.2 * H, 0.7 + 0.5 * k, 0.05, 1);
    const m = 2 + Math.round(clamp(k, 0.4, 1.6) * 2.4); for (let i = 0; i < m; i++) { const a = (i + h(i, 6)) / m * TAU, r = H * 0.2 * (0.35 + 0.65 * h(i, 7)), u = 0.42 + 0.36 * ((i * 0.618) % 1); add('crown', t.x + Math.cos(a) * r, t.y + H * u, t.z + Math.sin(a) * r, H * (0.3 + 0.16 * h(i, 8)), H * 0.24, 0.16 + 0.3 * u, 0.94); }
  }
  for (const b of env.houses(f.x, f.z, c * 0.8 + 3)) { const m = 5; for (let i = 0; i < m; i++) { const a = (i + 0.5 * h(i, 11)) / m * TAU, roof = i % 5 < 3, d = b.r * (roof ? 0.42 : 0.95); add('house', b.x + Math.cos(a) * d, b.y + (roof ? b.high * 0.62 : 0.4), b.z + Math.sin(a) * d, roof ? 1.5 + b.high * 0.42 : 1.4 + b.high * 0.3, roof ? 1.2 + b.r * 0.5 : 1.3, roof ? 0.12 : 0.02); } }
  return o;
}
// How strongly such a flame burns now, 0..1. It leaps up, holds, and sinks when there is nothing left.
export function alight(a, f) { const g = wasted(f); if (f.f <= 0 || f.heat <= 0) return 0; return clamp(f.heat * 1.5, 0, 1) * smooth(a.from - 0.02, a.from + 0.1, g + 0.02) * (1 - smooth(a.till - 0.12, a.till + 0.02, g)) * (0.75 + 0.25 * (1 - g)); }
// A small map around the eye, one texel for every patch: how hot it is there, and how black. After the last flame it stays
// black until the ground itself has been drawn anew.
export const GRID = 64; const STAYS = 9, FADES = 7;
export class BurnMap {
  constructor() { this.data = new Uint8Array(GRID * GRID * 4); this.i0 = this.j0 = 0; this.cell = 6; this.on = false; this.ash = new Map(); this.was = new Map(); this.v = 0; }
  clear() { this.ash.clear(); this.was.clear(); this.data.fill(0); this.on = false; this.v++; }
  update(fires, cell, x, z, dt) {
    for (const [k, f] of this.was) if (!fires.has(k)) this.ash.set(k, { i: f.i, j: f.j, t: 0 }); this.was = new Map(fires); for (const [k, a] of this.ash) { a.t += dt; if (a.t > STAYS + FADES || fires.has(k)) this.ash.delete(k); } const any = fires.size + this.ash.size > 0; if (!any && !this.on) return false; this.on = any; this.cell = cell; this.i0 = Math.floor(x / cell) - GRID / 2; this.j0 = Math.floor(z / cell) - GRID / 2; this.v++; const D = this.data; D.fill(0);
    const put = (i, j, hot, black) => { const a = i - this.i0, b = j - this.j0; if (a < 0 || b < 0 || a >= GRID || b >= GRID) return; const o = (b * GRID + a) * 4; D[o] = clamp(hot, 0, 1) * 255; D[o + 1] = clamp(black, 0, 1) * 255; D[o + 3] = 255; };
    for (const a of this.ash.values()) { const k = 1 - smooth(STAYS, STAYS + FADES, a.t); put(a.i, a.j, 0.45 * (1 - smooth(0, STAYS, a.t)), k); } for (const f of fires.values()) put(f.i, f.j, f.heat * (0.35 + 0.65 * smooth(0, 0.2, f.f)), wasted(f)); return true;
  }
  at(x, z) { const a = Math.floor(x / this.cell) - this.i0, b = Math.floor(z / this.cell) - this.j0; if (!this.on || a < 0 || b < 0 || a >= GRID || b >= GRID) return [0, 0]; const o = (b * GRID + a) * 4; return [this.data[o] / 255, this.data[o + 1] / 255]; }
}
