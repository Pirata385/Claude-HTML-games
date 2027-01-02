// A coarse grid over the whole world for everything that lives: how fertile, how steep, how wet each cell is.
import { B } from '../world/biomes.js';
import { NOWATER } from '../world/worldgen.js';
import { clamp } from '../core/noise.js';
const FERT = []; for (const [k, v] of Object.entries({ OCEAN: 0, BEACH: 0.14, GRASS: 0.9, FOREST: 0.74, AUTUMN: 0.74, JUNGLE: 0.6, SAVANNA: 0.52, DESERT: 0.08, BADLANDS: 0.1, SWAMP: 0.4, TAIGA: 0.4, TUNDRA: 0.14, SNOW: 0.03, ALPINE: 0.06, ASH: 0.12, GLOAM: 0.52, GLASS: 0.36, LAVA: 0 })) if (B[k] !== undefined) FERT[B[k]] = v;
export class Land {
  constructor(world) {
    this.w = world; const S = this.side = world.m.side, R = this.R = S <= 1024 ? 64 : S <= 4096 ? 96 : 128, n = R * R; this.cell = S / R; this.half = S / 2;
    // wet: 0 land, 1 river or lake, 2 sea or a large body of water. fresh: a river or lake in or beside the cell.
    this.h = new Float32Array(n); this.fert = new Float32Array(n); this.rich = new Float32Array(n); this.slope = new Float32Array(n); this.temp = new Float32Array(n); this.wood = new Float32Array(n); this.bio = new Uint8Array(n); this.wet = new Uint8Array(n); this.fresh = new Uint8Array(n); this.deep = new Float32Array(n);
    const { N, Q, W, H } = world.m, f = N / R; for (let i = 0; i < N * N; i++) if (Q[i] > 0 || (W[i] > NOWATER && H[i] > 0)) this.fresh[Math.min(R - 1, Math.floor((i / N | 0) / f)) * R + Math.min(R - 1, Math.floor((i % N) / f))] = 1;
    this.river = this.fresh.slice(); this.refresh(-1e9, -1e9, 1e9, 1e9);
  }
  cellOf(x, z) { const R = this.R; x = this.w.at(x); z = this.w.at(z); return clamp(Math.floor((z + this.half) / this.cell), 0, R - 1) * R + clamp(Math.floor((x + this.half) / this.cell), 0, R - 1); }
  at(i) { return [((i % this.R) + 0.5) * this.cell - this.half, ((i / this.R | 0) + 0.5) * this.cell - this.half]; }
  // Reads the ground again inside a rectangle.
  refresh(x0, z0, x1, z1) {
    const { R, cell, w } = this, c = clamp(cell / 6, 1, w.m.cell), cl = (v) => clamp(Math.floor((v + this.half) / cell), 0, R - 1), i0 = cl(x0), i1 = cl(x1), j0 = cl(z0), j1 = cl(z1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * R + i, x = (i + 0.5) * cell - this.half, z = (j + 0.5) * cell - this.half, S = w.sample(x, z, c), h = S.h, d = S.water - S.h, sea = S.water <= 0.01; this.temp[k] = w.m.T[S.mi] / 127; const b = w.landBiome(x, z, c); this.h[k] = h; this.bio[k] = b; this.deep[k] = Math.max(0, d); this.wet[k] = d > 0.3 ? (sea && d > 0.6 ? 2 : 1) : 0;
      const q = cell * 0.22, hx = w.height(x + q, z, c), hz = w.height(x, z + q, c); this.slope[k] = Math.sqrt((hx - h) ** 2 + (hz - h) ** 2) / q;
    }
    for (let j = Math.max(0, j0 - 1); j <= Math.min(R - 1, j1 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(R - 1, i1 + 1); i++) {
      const k = j * R + i; let f = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < R && Y < R && (this.river[Y * R + X] || this.wet[Y * R + X] === 1)) f = 1; } this.fresh[k] = f;
      const steep = clamp((this.slope[k] - 0.18) / 0.6, 0, 1); this.fert[k] = this.wet[k] ? 0 : (FERT[this.bio[k]] || 0) * (1 - 0.85 * steep) * (f ? 1 : 0.8);
    } this.dirty = true; this.v = (this.v || 0) + 1;
  }
  // rich: mean fertility within r metres, what a town there could farm.
  enrich(r) {
    this.dirty = false; this.reach = r; const { R, fert } = this, k = Math.max(1, Math.round(r / this.cell)), t = new Float32Array(R * R);
    for (let j = 0; j < R; j++) { let s = 0; for (let i = -k; i < R; i++) { if (i + k < R) s += fert[j * R + i + k]; if (i - k - 1 >= 0) s -= fert[j * R + i - k - 1]; if (i >= 0) t[j * R + i] = s / (2 * k + 1); } }
    for (let i = 0; i < R; i++) { let s = 0; for (let j = -k; j < R; j++) { if (j + k < R) s += t[(j + k) * R + i]; if (j - k - 1 >= 0) s -= t[(j - k - 1) * R + i]; if (j >= 0) this.rich[j * R + i] = Math.max(0, s / (2 * k + 1)); } }
  }
}
