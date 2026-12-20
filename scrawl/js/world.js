// Scrawl — the infinite pixel world: 64x64 chunks generated on demand from a seed,
// run-length encoding for saving modified chunks, and the overworld generator
// (biomes, underground layers, caves, pools, veins, trees and the seven lairs).
(function () {
  'use strict';
  const G = window.G;
  const M = G.M;
  const CH = (G.CH = 64);

  // ---------- chunks ----------
  class Chunk {
    constructor(cx, cy) {
      this.cx = cx;
      this.cy = cy;
      this.mat = new Uint8Array(4096);
      this.shade = new Uint8Array(4096);
      this.aux = new Uint8Array(4096);
      this.bg = new Uint8Array(4096);
      this.upd = new Uint8Array(4096);
      this.modified = false;
      // dirty rect being simulated this tick (x0..x1, y0..y1) and the one collecting for the next
      this.x0 = 0; this.y0 = 0; this.x1 = -1; this.y1 = -1;
      this.nx0 = 64; this.ny0 = 64; this.nx1 = -1; this.ny1 = -1;
      this.seen = 0;
    }
    wakeLocal(lx, ly) {
      const a = lx > 0 ? lx - 1 : 0, b = lx < 63 ? lx + 1 : 63, c = ly > 0 ? ly - 1 : 0, d = ly < 63 ? ly + 1 : 63;
      if (a < this.nx0) this.nx0 = a;
      if (b > this.nx1) this.nx1 = b;
      if (c < this.ny0) this.ny0 = c;
      if (d > this.ny1) this.ny1 = d;
    }
    wakeAll() { this.nx0 = 0; this.ny0 = 0; this.nx1 = 63; this.ny1 = 63; }
  }
  G.Chunk = Chunk;

  class World {
    constructor(seed, gen) {
      this.seed = seed;
      this.gen = gen;
      this.chunks = new Map();
      this.store = new Map(); // key -> RLE of modified chunks that are not loaded
      this.tick = 0;
      this.onObjects = null; // callback(objects, chunk) when a chunk is created
      this._k = -1;
      this._c = null;
    }
    static key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }
    chunk(cx, cy) {
      const k = (cx + 32768) * 65536 + (cy + 32768);
      if (k === this._k) return this._c;
      let c = this.chunks.get(k);
      if (!c) c = this._create(cx, cy, k);
      this._k = k;
      this._c = c;
      return c;
    }
    has(cx, cy) { return this.chunks.has((cx + 32768) * 65536 + (cy + 32768)); }
    // Lays the stored edits of a chunk over its freshly generated ground.
    _apply(c, saved) {
      const m = G.rleDecode(saved, 4096);
      const bx = c.cx * CH, by = c.cy * CH;
      for (let i = 0; i < 4096; i++) {
        if (c.mat[i] !== m[i]) {
          c.mat[i] = m[i];
          c.shade[i] = G.hash(bx + (i & 63), by + (i >> 6), 7) & 3;
          c.aux[i] = G.LIFE[m[i]];
        }
      }
    }
    // A chunk as it stands, without loading it: the live one, or a copy made from the seed
    // with its stored edits laid over. Nothing is kept, woken or announced (used by the map).
    peek(cx, cy) {
      const k = (cx + 32768) * 65536 + (cy + 32768);
      const live = this.chunks.get(k);
      if (live) return live;
      const c = new Chunk(cx, cy);
      this.gen.fill(c, this);
      const saved = this.store.get(k);
      if (saved !== undefined) this._apply(c, saved);
      return c;
    }
    _create(cx, cy, k) {
      const c = new Chunk(cx, cy);
      const objs = this.gen.fill(c, this);
      const saved = this.store.get(k);
      if (saved !== undefined) {
        this._apply(c, saved);
        c.modified = true;
        this.store.delete(k);
      }
      c.wakeAll();
      this.chunks.set(k, c);
      if (objs && objs.length && this.onObjects) this.onObjects(objs, c);
      return c;
    }
    get(x, y) { return this.chunk(x >> 6, y >> 6).mat[((y & 63) << 6) | (x & 63)]; }
    getAux(x, y) { return this.chunk(x >> 6, y >> 6).aux[((y & 63) << 6) | (x & 63)]; }
    setAux(x, y, v) { this.chunk(x >> 6, y >> 6).aux[((y & 63) << 6) | (x & 63)] = v; }
    set(x, y, m) {
      const c = this.chunk(x >> 6, y >> 6);
      const i = ((y & 63) << 6) | (x & 63);
      c.mat[i] = m;
      c.shade[i] = G.hash(x, y, 7) & 3;
      c.aux[i] = G.LIFE[m];
      c.modified = true;
      this.wake(x, y);
    }
    // Wakes the 3x3 neighbourhood of (x, y) for the next simulation tick.
    wake(x, y) {
      const lx = x & 63, ly = y & 63;
      this.chunk(x >> 6, y >> 6).wakeLocal(lx, ly);
      if (lx === 0 || lx === 63 || ly === 0 || ly === 63) {
        const dxs = lx === 0 ? [-1, 0] : lx === 63 ? [0, 1] : [0];
        const dys = ly === 0 ? [-1, 0] : ly === 63 ? [0, 1] : [0];
        for (const dx of dxs) for (const dy of dys) {
          if (dx === 0 && dy === 0) continue;
          this.chunk((x + dx) >> 6, (y + dy) >> 6).wakeLocal((x + dx) & 63, (y + dy) & 63);
        }
      }
    }
    standable(x, y) { return G.STAND[this.get(x, y)] === 1; }
    // Removes chunks far from (px, py) (world pixels); modified ones are kept as RLE.
    unloadFar(px, py, radiusChunks) {
      const pcx = px >> 6, pcy = py >> 6;
      for (const [k, c] of this.chunks) {
        if (Math.abs(c.cx - pcx) > radiusChunks || Math.abs(c.cy - pcy) > radiusChunks) {
          if (c.modified) this.store.set(k, G.rleEncode(c.mat));
          this.chunks.delete(k);
        }
      }
      this._k = -1;
      this._c = null;
    }
    unloadAll() { this.unloadFar(0, 0, -1); }
    // Every modified chunk as { key: rle } for saving.
    serialize() {
      const out = {};
      for (const [k, v] of this.store) out[k] = v;
      for (const [k, c] of this.chunks) if (c.modified) out[k] = G.rleEncode(c.mat);
      return out;
    }
    restore(obj) {
      this.chunks.clear();
      this.store.clear();
      this._k = -1;
      for (const k in obj) this.store.set(+k, obj[k]);
    }
  }
  G.World = World;

  // ---------- biomes and layers ----------
  G.BIOMES = [
    { name: 'Ashen Plains', base: 0, rough: 10, top: M.GRASS, soil: M.DIRT, tree: { kind: 'leafy', d: 0.22, h0: 9, hv: 12, w: 3, r: 12 }, sky: ['#5f6e8e', '#b9b2a6'], fog: '#9a9487' },
    { name: 'Dead Forest', base: -8, rough: 16, top: M.GRASS, soil: M.DIRT, tree: { kind: 'dead', d: 0.8, h0: 22, hv: 22, w: 3, r: 0 }, sky: ['#3f4258', '#8a7f78'], fog: '#6d655f' },
    { name: 'Bone Desert', dry: true, base: 14, rough: 8, top: M.SAND, soil: M.SANDSTONE, deep: M.SANDSTONE, ribs: true, sky: ['#6f8fb8', '#e6cf9c'], fog: '#d9c08e' },
    { name: 'Mire', base: 24, rough: 7, top: M.GRASS, soil: M.DIRT, water: 27, tree: { kind: 'swamp', d: 0.4, h0: 10, hv: 10, w: 3, r: 13 }, sky: ['#3d5047', '#8e9a7c'], fog: '#6f7d66' },
    { name: 'Tundra', base: -26, rough: 18, top: M.SNOW, soil: M.DIRT, tree: { kind: 'pine', d: 0.32, h0: 24, hv: 18, w: 2, r: 0 }, sky: ['#7d97b8', '#dfe8f0'], fog: '#c9d4de' },
    { name: 'Volcanic Ridge', dry: true, base: -50, rough: 18, top: M.ASH, soil: M.STONE, peaks: true, tree: { kind: 'charred', d: 0.14, h0: 10, hv: 10, w: 2, r: 0 }, sky: ['#3a2424', '#a55a3a'], fog: '#7a4a38' },
  ];
  G.LAYERS = [
    { name: 'Caves', to: 420, base: M.STONE, pool: M.WATER, bgShade: 0.42 },
    { name: 'Catacombs', to: 820, base: M.STONE, pool: M.WATER, bgShade: 0.38 },
    { name: 'Fungal Grottos', to: 1250, base: M.STONE, pool: M.SLIME, bgShade: 0.36 },
    { name: 'Crystal Depths', to: 1750, base: M.STONE, pool: M.WATER, bgShade: 0.36 },
    { name: 'Magma', to: 2350, base: M.OBSIDIAN, pool: M.LAVA, bgShade: 0.34 },
    { name: 'Abyss', to: Infinity, base: M.DARKSTONE, pool: M.ECTO, bgShade: 0.3 },
  ];
  // The seven key guardians' lairs.
  G.LAIR_DEFS = [
    { biome: 2, kind: 'under', depth: 120, rx: 170, ry: 72, theme: 'worm' },
    { biome: 1, kind: 'under', depth: 540, rx: 160, ry: 70, theme: 'ossuary' },
    { biome: 4, kind: 'under', depth: 1380, rx: 160, ry: 80, theme: 'eyes' },
    { biome: 5, kind: 'under', depth: 1900, rx: 175, ry: 75, theme: 'magma' },
    { biome: 3, kind: 'flood', depth: 0, rx: 150, ry: 60, theme: 'drowned' },
    { biome: 0, kind: 'under', depth: 800, rx: 160, ry: 80, theme: 'geometer' },
    { biome: 5, kind: 'peak', depth: 0, rx: 170, ry: 110, theme: 'dragon' },
  ];

  class Overworld {
    constructor(seed) {
      this.seed = seed >>> 0;
      this.kind = 'overworld';
      this.nH = G.makeNoise(seed ^ 0x1111);
      this.nC = G.makeNoise(seed ^ 0x2222);
      this.nM = G.makeNoise(seed ^ 0x3333);
      this.nB = G.makeNoise(seed ^ 0x4444);
      this.nS = G.makeNoise(seed ^ 0x5555);
      this.surfCache = new Map();
      this.waterCache = new Map();
      this.mouthCache = new Map();
      const rng = new G.RNG(seed ^ 0xbada55);
      const s0 = rng.sign();
      this.lairs = G.LAIR_DEFS.map((d, i) => {
        const side = i % 2 ? -s0 : s0;
        return Object.assign({}, d, { boss: i, x: side * (1000 + i * 900 + rng.int(0, 250)), span: 650 });
      });
      for (const L of this.lairs) {
        L.surf = Math.round(this.rawSurface(L.x)); // blueprints index cells by whole rows
        L.cy = L.kind === 'under' ? L.surf + L.depth : L.surf;
      }
    }
    biomeAt(x) {
      for (const L of this.lairs) if (Math.abs(x - L.x) < L.span) return L.biome;
      if (Math.abs(x) < 500) return 0;
      const r = Math.floor((x + 500) / 1800);
      return G.hash(r, 3, this.seed) % 6;
    }
    // The biome's ground level, roughness and peaks, blended without steps across a border:
    // both sides meet at the halfway value, and each eases to its own over 240 px.
    blendAt(x) {
      const b0 = this.biomeAt(x), R = 240;
      let near = null;
      for (const dir of [-1, 1]) {
        let hi = null;
        for (let d = 8; d <= R; d += 8) if (this.biomeAt(x + dir * d) !== b0) { hi = d; break; }
        if (hi === null) continue;
        let lo = hi - 8;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.biomeAt(x + dir * mid) !== b0) hi = mid; else lo = mid; }
        if (!near || hi < near.d) near = { d: hi - 0.5, b1: this.biomeAt(x + dir * hi) };
      }
      const A = G.BIOMES[b0];
      if (!near) return [A.base, A.rough, A.peaks ? 1 : 0];
      const B = G.BIOMES[near.b1], t = 0.5 + 0.5 * G.smooth(G.clamp(near.d / R, 0, 1));
      const mix = (a, b) => b + (a - b) * t;
      return [mix(A.base, B.base), mix(A.rough, B.rough), mix(A.peaks ? 1 : 0, B.peaks ? 1 : 0)];
    }
    rawSurface(x) {
      const [b, r, pk] = this.blendAt(x);
      let h = b + this.nH.fbm(x / 700, 0.5, 3) * 60 + this.nH.fbm(x / 90, 7.7, 3) * r;
      // the land around the Altar of Beginnings stays gentle; the wild begins farther out
      const wild = G.smooth(G.clamp((Math.abs(x) - 450) / 700, 0, 1));
      let lift = 0; // mountains and volcanic peaks: the higher of the two, never stacked
      if (wild > 0) {
        // mountain ranges: a slow mask raises ridged summits
        const mm = G.smooth(G.clamp((this.nM.n2(x / 3200, 21.7) + 0.05) / 0.45, 0, 1)) * wild;
        if (mm > 0) { const rid = 1 - Math.abs(this.nH.n2(x / 640, 41.3)); lift = mm * (50 + rid * rid * 220); }
        // broad valleys and hollows, where lakes gather
        const vv = G.smooth(G.clamp((this.nS.n2(x / 1500, 63.1) - 0.1) / 0.4, 0, 1)) * wild;
        h += vv * (55 + 45 * this.nS.n2(x / 320, 5.5));
        h += wild * 26 * this.nC.n2(x / 210, 17.9);
      }
      if (pk > 0) { const rid = 1 - Math.abs(this.nH.n2(x / 560, 3.3)); lift = Math.max(lift, pk * rid * rid * 150); }
      return h - lift;
    }
    surfaceAt(x) {
      x = Math.round(x);
      let v = this.surfCache.get(x);
      if (v !== undefined) return v;
      let h = this.rawSurface(x);
      // flat start area and flattened surface lairs
      if (Math.abs(x) < 200) h = G.lerp(this.rawSurface(0), h, G.smooth(G.clamp((Math.abs(x) - 90) / 110, 0, 1)));
      for (const L of this.lairs) {
        if (L.kind === 'under') continue;
        const d = Math.abs(x - L.x), half = L.rx + 20;
        if (d < half + 80) h = G.lerp(L.surf, h, G.smooth(G.clamp((d - half) / 80, 0, 1)));
      }
      v = Math.round(h);
      if (this.surfCache.size > 40000) this.surfCache.clear();
      this.surfCache.set(x, v);
      return v;
    }
    // ---------- lakes ----------
    // The land is cut into regions of about 2048 px whose borders sit on the highest ground
    // near each cut, so no lake straddles two. Inside a region, rain is trapped exactly as in a
    // tray: each pool's surface lies flat, just under the lower of its two rims. A pool is a
    // lake if it is at least 400 px wide and 12 px deep; at most 70 px deep; frozen in the
    // tundra; and a pool that would hold the start lies below the meadow of the Altar.
    border(k) {
      const key = 'B' + k;
      let v = this.waterCache.get(key);
      if (v !== undefined) return v;
      let best = k * 2048, by = 1e9;
      for (let t = -512; t <= 512; t += 8) { const y = this.surfaceAt(k * 2048 + t); if (y < by) { by = y; best = k * 2048 + t; } }
      this.waterCache.set(key, best);
      return best;
    }
    lakes(k) {
      const key = 'L' + k;
      let v = this.waterCache.get(key);
      if (v !== undefined) return v;
      const b0 = this.border(k), b1 = this.border(k + 1), n = Math.floor((b1 - b0) / 8) + 1;
      const h = new Float64Array(n), lvl = new Float64Array(n);
      for (let i = 0; i < n; i++) h[i] = this.surfaceAt(b0 + i * 8);
      // trapped water: the lower of the highest grounds to the left and to the right
      const L = new Float64Array(n), R = new Float64Array(n);
      for (let i = 0; i < n; i++) L[i] = Math.min(h[i], i ? L[i - 1] : 1e9);
      for (let i = n - 1; i >= 0; i--) R[i] = Math.min(h[i], i < n - 1 ? R[i + 1] : 1e9);
      for (let i = 0; i < n; i++) lvl[i] = Math.max(L[i], R[i]) + 4;
      const pools = new Array(n).fill(null);
      const s0 = this.surfaceAt(0);
      for (let i = 0; i < n;) {
        if (!(h[i] > lvl[i])) { i++; continue; }
        let j = i;
        while (j + 1 < n && h[j + 1] > lvl[j + 1]) j++;
        let deep = -1e9, di = i;
        for (let q = i; q <= j; q++) if (h[q] > deep) { deep = h[q]; di = q; }
        let level = lvl[i];
        const x0 = b0 + i * 8, x1 = b0 + j * 8;
        if (x1 - x0 >= 400 && deep - level >= 12) {
          level = Math.max(level, deep - 70);
          if (x0 <= 0 && x1 >= 0) level = Math.max(level, s0 + 4); // the start stays dry
          const frozen = G.BIOMES[this.biomeAt(b0 + di * 8)].top === M.SNOW;
          const pool = { level, frozen };
          for (let q = i; q <= j; q++) if (h[q] > level) pools[q] = pool;
        }
        i = j + 1;
      }
      v = { b0, b1, pools };
      this.waterCache.set(key, v);
      return v;
    }
    // The pool over x ({ level, frozen }) or null.
    poolAt(x) {
      x = Math.round(x);
      let k = Math.floor(x / 2048);
      if (x < this.border(k)) k--;
      else if (x >= this.border(k + 1)) k++;
      const r = this.lakes(k), i = Math.floor((x - r.b0) / 8);
      const p = r.pools[i] || r.pools[i + 1] || null;
      return p && this.surfaceAt(x) > p.level ? p : null;
    }
    // The y of the water surface over x, or null.
    waterAt(x) { const p = this.poolAt(x); return p ? p.level : null; }
    // Cave mouths: sloping tunnels from the surface down into the earth, ending in a chamber.
    mouth(m) {
      let e = this.mouthCache.get(m);
      if (e !== undefined) return e;
      e = null;
      const h = G.hash(m, 77, this.seed);
      const dry = (x) => this.waterAt(x) === null && this.waterAt(x + 40) === null && this.waterAt(x - 40) === null;
      let ex = m * 640 + 320 + (h % 160) - 80;
      // a mouth that would open into a lake moves to dry ground nearby
      for (const off of [0, 90, -90, 180, -180]) if (dry(ex + off)) { ex += off; break; }
      if ((h >>> 8) % 100 < 70 && Math.abs(ex) > 900 && !this.lairs.some((L) => Math.abs(ex - L.x) < L.rx + 220) && dry(ex)) {
        // it runs into the rising ground, so the opening is a hole in the hillside
        const dir = this.surfaceAt(ex + 80) < this.surfaceAt(ex - 80) ? 1 : -1;
        const len = 170 + ((h >>> 12) % 150), ang = 0.45 + ((h >>> 20) % 30) / 100;
        // the tunnel's floor starts level with the ground (a ramp in, not a pit)
        const sy = this.surfaceAt(ex) + 2 - 26 / Math.cos(ang);
        // it ends where it is deepest under the land, never out in the open beyond the hill
        let best = 0, bd = -1e9;
        for (let l = 20; l <= len; l += 10) {
          const x = ex + dir * Math.cos(ang) * l, y = sy + Math.sin(ang) * l, d = y - this.surfaceAt(Math.round(x));
          if (d > bd) { bd = d; best = l; }
          if (d < bd - 30) break;
        }
        if (bd >= 60) {
          e = { ex, sy, dir, x1: ex + dir * Math.cos(ang) * best, y1: sy + Math.sin(ang) * best, r: 26 }; // room for tall bodies
          // the chamber lies on, and beyond, the end of the tunnel, its flat floor level with the tunnel's
          e.floor = Math.round(e.y1 + e.r / Math.cos(ang) - 3);
          e.cx = e.x1 + dir * 30; e.cy = e.floor - 24;
        }
      }
      this.mouthCache.set(m, e);
      return e;
    }
    mouthNear(x, dist) {
      const m0 = Math.floor((x - 320) / 640);
      for (let m = m0 - 1; m <= m0 + 2; m++) { const e = this.mouth(m); if (e && Math.abs(e.ex - x) < dist + 40) return e; }
      return null;
    }
    // 1 inside a mouth's tunnel or chamber, 2 in the sound floor under it (no other cave may
    // open a pit there), 0 elsewhere.
    mouthZone(x, y) {
      const m0 = Math.floor((x - 320) / 640);
      let zone = 0;
      for (let m = m0 - 1; m <= m0 + 1; m++) {
        const e = this.mouth(m);
        if (!e || y < e.sy - 30 || y > e.floor + 60) continue;
        const vx = e.x1 - e.ex, vy = e.y1 - e.sy, wx = x - e.ex, wy = y - e.sy;
        const t = G.clamp((wx * vx + wy * vy) / (vx * vx + vy * vy), 0, 1);
        const r = e.r + 3 * this.nB.n2(x / 23, y / 23);
        const dist = Math.hypot(wx - vx * t, wy - vy * t);
        if (dist < r) return 1;
        const R = 44 + 6 * this.nB.n2(x / 17, y / 17 + 9), dc = Math.hypot(x - e.cx, (y - e.cy) * 1.1);
        if (dc < R && y <= e.floor) return 1;
        if ((dist < r + 14 && wy - vy * t > 0) || (Math.abs(x - e.cx) < R + 16 && y > e.floor && y < e.floor + 18)) zone = 2;
      }
      return zone;
    }
    inMouth(x, y) { return this.mouthZone(x, y) === 1; }
    depthWarp(x) { return this.nB.n2(x / 300, 9.1) * 50; }
    layerIndex(x, y) {
      const d = y - this.surfaceAt(x) + this.depthWarp(x);
      for (let i = 0; i < G.LAYERS.length; i++) if (d < G.LAYERS[i].to) return i;
      return G.LAYERS.length - 1;
    }
    abyssTier(x, y) {
      const d = y - this.surfaceAt(x);
      return d > 2350 ? 1 + Math.floor((d - 2350) / 600) : 0;
    }
    // Tunnels follow the zero lines of a noise field; dividing by the gradient turns the
    // value into a distance, so tunnels keep a steady width instead of thinning to cracks.
    tunnelDist(n, x, y, sx, sy) {
      const v = n(x / sx, y / sy);
      const gx = (n((x + 1) / sx, y / sy) - v), gy = (n(x / sx, (y + 1) / sy) - v);
      return Math.abs(v) / (Math.hypot(gx, gy) + 1e-6);
    }
    isCave(x, y, d) {
      if (d < 0) return false;
      const mz = this.mouthZone(x, y);
      if (mz) return mz === 1;
      if (d < 180 && d > -2 && Math.abs(x) > 260) {
        const w = 3.2 * G.clamp((180 - d) / 50, 0, 1);
        if (w > 0.5 && this.nB.n2(x / 400, 77.7) > 0.1 && this.tunnelDist(this.nC.n2, x + 300 * 220, y, 220, 300) < w) return true;
      }
      if (d < 8) return false;
      const df = G.clamp((d - 8) / 60, 0, 1);
      const width = (2.5 + 2.5 * this.nB.n2(x / 140, y / 140 + 50)) * df;
      if (width > 0.8 && this.tunnelDist(this.nC.n2, x, y, 170, 95) < width) return true;
      const deep = G.clamp(d / 900, 0, 1);
      return this.nC.n2(x / 240 + 31.7, y / 150 - 12.1) > 0.6 - 0.12 * deep;
    }
    // The undisturbed material below the surface at depth d.
    baseMat(x, y, d, B, L) {
      if (d < 3 + (G.hash(x, 0, this.seed) & 1)) return B.top;
      const soilD = 35 + this.nB.n2(x / 80, 3.1) * 12;
      if (d < soilD) return B.soil;
      if (B.deep && d < soilD + 45) return B.deep;
      const v = this.nM.n2(x / 16, y / 16);
      switch (L) {
        case 0:
          if (v > 0.74) return M.COAL;
          if (this.nM.n2(x / 12 + 500, y / 12) > 0.9) return M.GOLD;
          if (v < -0.62) return M.DIRT;
          return M.STONE;
        case 1:
          if (v > 0.68) return M.BONE;
          if (v < -0.7) return M.GRAVEL;
          return M.STONE;
        case 2:
          if (v > 0.6) return M.DIRT;
          return M.STONE;
        case 3:
          if (this.nM.n2(x / 13 + 70, y / 13) > 0.66) return M.CRYSTAL;
          if (v < -0.66) return M.ICE;
          return M.STONE;
        case 4:
          if (v > 0.25) return M.OBSIDIAN;
          if (v < -0.72) return M.COAL;
          return M.STONE;
        default:
          if (this.nM.n2(x / 40, y / 40) > 0.7) return M.BEDROCK;
          if (v > 0.7) return M.CRYSTAL;
          return M.DARKSTONE;
      }
    }
    caveFill(x, y, d, L) {
      if (this.mouthZone(x, y) === 1) return M.AIR; // a clear way in
      if (d > 30 && this.nM.n2(x / 70 + 90, y / 45 - 40) > 0.62) {
        if (L === 5) return G.hash(x >> 5, y >> 5, this.seed) & 1 ? M.ECTO : M.ACID;
        if (L === 1 && (G.hash(x >> 6, y >> 6, this.seed) & 3) === 0) return M.BLOOD;
        if (L === 0 && (G.hash(x >> 6, y >> 6, this.seed + 1) & 7) === 0) return M.OIL;
        return G.LAYERS[L].pool;
      }
      if (L === 2 && !this.isCave(x, y + 1, d + 1) && (G.hash(x, y, this.seed) & 3) !== 0) return M.FUNGUS;
      return M.AIR;
    }
    // Trees and ribs whose shapes reach into columns [x0, x1].
    treesNear(x0, x1) {
      const out = [];
      for (let g = Math.floor(x0 / 28) - 1; g <= Math.floor(x1 / 28) + 1; g++) {
        const h = G.hash(g, 17, this.seed);
        const tx = g * 28 + 4 + (h % 20);
        if (Math.abs(tx) < 40) continue;
        const B = G.BIOMES[this.biomeAt(tx)];
        const T = B.tree;
        if (!T || ((h >>> 8) % 1000) > T.d * 1000) continue;
        if (this.waterAt(tx) !== null) continue;
        const base = this.surfaceAt(tx);
        out.push({ tx, base, T, ht: T.h0 + ((h >>> 16) % T.hv), h });
      }
      for (let g = Math.floor(x0 / 320) - 1; g <= Math.floor(x1 / 320) + 1; g++) {
        const h = G.hash(g, 29, this.seed);
        const tx = g * 320 + (h % 200);
        if (!G.BIOMES[this.biomeAt(tx)].ribs || (h >>> 9) % 3 !== 0) continue;
        out.push({ rib: true, tx, base: this.surfaceAt(tx + 30), n: 5 + ((h >>> 4) % 4), hgt: 26 + ((h >>> 12) % 20) });
      }
      return out;
    }
    treeAt(t, x, y) {
      if (t.rib) {
        for (let i = 0; i < t.n; i++) {
          const cx = t.tx + i * 13, ry = t.hgt * (1 - Math.abs(i - t.n / 2) / (t.n + 2)), rx = 9;
          const dx = (x - cx) / rx, dy = (y - t.base) / ry;
          if (y > t.base + 2 || y < t.base - ry - 2) continue;
          const e = dx * dx + dy * dy;
          if (e > 0.78 && e < 1.0 && (x < cx || y < t.base - ry * 0.3)) return M.RIB; // scenery: you pass through the old ribs
        }
        if (Math.abs(y - (t.base - t.hgt * 0.62)) < 1.2 && x >= t.tx - 4 && x <= t.tx + t.n * 13) return M.RIB; // scenery: you pass through the old ribs
        return 0;
      }
      const T = t.T, dx = x - t.tx, top = t.base - t.ht;
      if (y > t.base + 1 || y < top - 14) return 0;
      const trunk = T.kind === 'charred' ? M.CHARWOOD : M.TRUNK;
      if (dx >= -(T.w >> 1) && dx <= (T.w - 1) >> 1 && y >= top) return trunk;
      if (T.kind === 'leafy' || T.kind === 'swamp') {
        const rx = T.r * (0.8 + ((t.h >>> 5) % 5) * 0.08), ry = rx * 0.62;
        const n = this.nB.n2(x / 4, y / 4) * 0.3;
        for (let b = 0; b < 3; b++) {
          const ox = b === 0 ? 0 : (b === 1 ? -0.55 : 0.55) * rx, oy = b === 0 ? -ry * 0.35 : ry * 0.15;
          const ex = (dx - ox) / (b ? rx * 0.62 : rx * 0.8), ey = (y - top - oy) / (b ? ry * 0.75 : ry);
          if (ex * ex + ey * ey < 1 + n) return M.LEAVES;
        }
        if (T.kind === 'swamp' && y > top && y < top + ry + 8 + (G.hash(x, 5, this.seed) % 9) && (G.hash(x, 9, this.seed) & 3) === 0 && Math.abs(dx) < rx) return M.LEAVES;
        return 0;
      }
      if (T.kind === 'pine') {
        const py0 = top - 6;
        if (y < py0 || y > t.base - 5) return 0;
        const half = (y - py0) * 0.42 * (1 - 0.25 * (((y - py0) % 7) / 7));
        if (Math.abs(dx) <= half) return Math.abs(dx) > half - 1.2 && ((y - py0) % 7) < 2 ? M.FROSTLEAF : M.LEAVES;
        return 0;
      }
      // dead / charred: angular branches
      for (let b = 0; b < 4; b++) {
        const hb = t.base - t.ht * (0.45 + b * 0.15);
        const dir = (b + (t.h & 1)) % 2 ? 1 : -1;
        const len = 5 + ((t.h >>> (b * 3)) % 8);
        const ex = t.tx + dir * len, ey = hb - len * 0.75;
        // distance from (x, y) to the segment (tx, hb)-(ex, ey)
        const vx = ex - t.tx, vy = ey - hb, wx = x - t.tx, wy = y - hb;
        const tt = G.clamp((wx * vx + wy * vy) / (vx * vx + vy * vy), 0, 1);
        const qx = t.tx + vx * tt - x, qy = hb + vy * tt - y;
        if (qx * qx + qy * qy < 0.8) return trunk;
      }
      return 0;
    }
    shadeFor(x, y) {
      const h = G.hash(x, y, this.seed + 3);
      if ((h & 7) === 0) return (h >>> 3) & 3;
      const n = this.nS.n2(x / 7, y / 7);
      return n > 0.45 ? 3 : n > 0.05 ? 1 : n > -0.35 ? 0 : 2;
    }
    fill(c) {
      const bx = c.cx * CH, by = c.cy * CH;
      const surf = new Int32Array(CH), biome = new Uint8Array(CH), mixed = new Uint8Array(CH), lake = new Int32Array(CH), shore = new Uint8Array(CH), frozen = new Uint8Array(CH);
      let minSurf = 1e9;
      for (let lx = 0; lx < CH; lx++) {
        surf[lx] = this.surfaceAt(bx + lx);
        biome[lx] = this.biomeAt(bx + lx);
        mixed[lx] = this.biomeAt(bx + lx - 26) !== this.biomeAt(bx + lx + 26) ? 1 : 0;
        if (surf[lx] < minSurf) minSurf = surf[lx];
        const pool = by < surf[lx] + 8 ? this.poolAt(bx + lx) : null;
        lake[lx] = pool ? pool.level : 1e9;
        frozen[lx] = pool && pool.frozen ? 1 : 0;
        // shores near a lake keep sound ground too, or a cave beside the water drains it
        shore[lx] = 0;
        if (by + CH > surf[lx]) for (let k = -24; k <= 24 && !shore[lx]; k += 8) if (this.waterAt(bx + lx + k) !== null) shore[lx] = 1;
      }
      const trees = by + CH > minSurf - 80 && by < minSurf + 260 ? this.treesNear(bx - 16, bx + CH + 16) : [];
      for (let ly = 0; ly < CH; ly++) {
        const y = by + ly;
        for (let lx = 0; lx < CH; lx++) {
          const x = bx + lx, i = (ly << 6) | lx;
          const d = y - surf[lx];
          const B = G.BIOMES[mixed[lx] ? this.biomeAt(x + Math.round(this.nS.n2(x / 9, y / 9) * 24)) : biome[lx]];
          let m = M.AIR, bg = 0;
          if (d < 0) {
            if (y > lake[lx]) m = frozen[lx] && y <= lake[lx] + 2 ? M.ICE : M.WATER;
            else if (B.water && y >= B.water) m = M.WATER;
            else for (let t = 0; t < trees.length && !m; t++) m = this.treeAt(trees[t], x, y);
          } else {
            const L = d < 6 ? 0 : this.layerIndex(x, y);
            let base = this.baseMat(x, y, d, B, L);
            if (lake[lx] < 1e9 && d < 4) base = M.SAND; // a sandy lake bed
            bg = base;
            // a lake keeps a sound bed: no cave opens within 30 px under it
            m = (shore[lx] && d < 30) || !this.isCave(x, y, d) ? base : this.caveFill(x, y, d, L);
            if (d < 6 || (d < 14 && G.STATE[base] === G.S.POWDER)) bg = 0;
          }
          c.mat[i] = m;
          c.bg[i] = bg;
          c.shade[i] = this.shadeFor(x, y);
          c.aux[i] = G.LIFE[m];
        }
      }
      return G.Structures ? G.Structures.stamp(this, c) : null;
    }
  }
  G.Overworld = Overworld;
})();
