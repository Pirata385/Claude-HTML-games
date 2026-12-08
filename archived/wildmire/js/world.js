// Wildmire — seeded tile world: terrain, caves, water, ruins, trees, mushrooms, food plants and dens.
(function (WM) {
  'use strict';
  const U = WM.U;
  const TILE = 8, BW = 320, NB = 6, W = BW * NB, H = 160, SEA = 80, FLOOD = 90;
  const T = { AIR: 0, ROCK: 1, SOIL: 2, METAL: 3, PLAT: 4, POLE: 5, VINE: 6, WATER: 7, CRYSTAL: 8, TRUNK: 9 };
  const SOLID = new Uint8Array(16); SOLID[1] = SOLID[2] = SOLID[3] = SOLID[8] = 1;
  const CLIMB = new Uint8Array(16); CLIMB[5] = CLIMB[6] = CLIMB[9] = 1;
  const D = { NONE: 0, GRASS: 1, LEAVES: 2, SHROOM: 3, CRYSTAL: 4, BONES: 5, REEDS: 6, KELP: 7, RUBBLE: 8, GLOWCAP: 9, THORNS: 10, PIPE: 11 };

  function World(seed) {
    this.seed = seed >>> 0;
    this.W = W; this.H = H;
    const N = W * H;
    this.tiles = new Uint8Array(N);
    this.bg = new Uint8Array(N);
    this.deco = new Uint8Array(N);
    this.surf = new Int16Array(W);
    this.top = new Int16Array(W);
    this.colBiome = new Uint8Array(W);
    this.plants = []; this.dens = []; this.pipes = []; this.ruins = [];
    this.rng = WM.RNG(this.seed ^ 0x9e3779b9);
    this.gen();
  }
  const P = World.prototype;

  P.get = function (x, y) {
    if (x < 0 || x >= W) return T.ROCK;
    if (y < 0) return T.AIR;
    if (y >= H) return T.ROCK;
    return this.tiles[y * W + x];
  };
  P.set = function (x, y, t) { if (x >= 0 && x < W && y >= 0 && y < H) this.tiles[y * W + x] = t; };
  P.setBg = function (x, y, b) { if (x >= 0 && x < W && y >= 0 && y < H) this.bg[y * W + x] = b; };
  P.setDeco = function (x, y, d) { if (x >= 0 && x < W && y >= 0 && y < H) this.deco[y * W + x] = d; };
  P.getBg = function (x, y) { return (x < 0 || x >= W || y < 0 || y >= H) ? 0 : this.bg[y * W + x]; };
  P.getDeco = function (x, y) { return (x < 0 || x >= W || y < 0 || y >= H) ? 0 : this.deco[y * W + x]; };
  P.solid = function (x, y) { return SOLID[this.get(x, y)] === 1; };
  P.getPx = function (px, py) { return this.get(Math.floor(px / TILE), Math.floor(py / TILE)); };
  P.solidPx = function (px, py) { return SOLID[this.getPx(px, py)] === 1; };
  P.waterPx = function (px, py) { return this.getPx(px, py) === T.WATER; };
  P.climbPx = function (px, py) { return CLIMB[this.getPx(px, py)] === 1; };
  P.biomeAtPx = function (px) { return this.colBiome[U.clamp(Math.floor(px / TILE), 0, W - 1)]; };
  P.biomeAt = function (tx) { return this.colBiome[U.clamp(tx, 0, W - 1)]; };

  // Top of the first floor (solid or one-way) at or below py, within maxPx. Returns y in px or null.
  P.groundBelow = function (px, py, maxPx) {
    const tx = Math.floor(px / TILE);
    let ty = Math.floor(py / TILE);
    const end = ty + Math.ceil(maxPx / TILE);
    for (; ty <= end; ty++) {
      const t = this.get(tx, ty);
      if (SOLID[t] || t === T.PLAT) return ty * TILE;
    }
    return null;
  };

  // Where are we? 'water' | 'ruin' | 'cave' | 'surface'
  P.regionAt = function (px, py) {
    const tx = U.clamp(Math.floor(px / TILE), 0, W - 1), ty = Math.floor(py / TILE);
    const t = this.get(tx, ty);
    if (t === T.WATER) return 'water';
    const bg = this.getBg(tx, ty);
    if (bg === 2) return 'ruin';
    if (bg === 1 && ty - this.top[tx] > 3) return 'cave';
    return 'surface';
  };
  // 0 at the open surface, rising to 1 deep underground (used for darkness).
  P.depthAt = function (px, py) {
    const tx = U.clamp(Math.floor(px / TILE), 0, W - 1), ty = Math.floor(py / TILE);
    if (this.getBg(tx, ty) === 0) return 0;
    return U.clamp((ty - this.top[tx] - 2) / 10, 0, 1);
  };

  P.heightFor = function (b, x) {
    const B = WM.BIOMES[b], s = this.seed + b * 977;
    let h = B.base + (U.fbm1(x * B.freq, s) - 0.5) * 2 * B.amp;
    switch (B.key) {
      case 'wetlands': h += Math.max(0, U.noise1(x * 0.045, s + 5) - 0.55) * 24; break;
      case 'ashen': h += Math.sin(x * 0.09 + U.noise1(x * 0.01, s + 3) * 6) * 2.5; break;
      case 'fungal': h -= Math.max(0, U.noise1(x * 0.05, s + 9) - 0.6) * 22; break;
      case 'depths': h -= Math.max(0, U.noise1(x * 0.035, s + 4) - 0.62) * 150; break;
      case 'foundry': h += Math.max(0, U.noise1(x * 0.03, s + 6) - 0.7) * 30; break;
    }
    return h;
  };

  P.gen = function () {
    for (let x = 0; x < W; x++) this.colBiome[x] = U.clamp(Math.floor(x / BW), 0, NB - 1);
    for (let x = 0; x < W; x++) {
      const t = x / BW - 0.5, b0 = Math.floor(t), f = t - b0;
      const i0 = U.clamp(b0, 0, NB - 1), i1 = U.clamp(b0 + 1, 0, NB - 1);
      const w = U.smoothstep(0.25, 0.75, f);
      const h = U.lerp(this.heightFor(i0, x), this.heightFor(i1, x), w);
      this.surf[x] = U.clamp(Math.round(h), 24, H - 14);
    }
    for (let x = 0; x < W; x++) {
      const sf = this.surf[x];
      for (let y = 0; y < H; y++) {
        const i = y * W + x;
        if (x < 3 || x >= W - 3 || y >= H - 3) { this.tiles[i] = T.ROCK; this.bg[i] = 1; continue; }
        if (y >= sf) this.tiles[i] = y < sf + 3 ? T.SOIL : T.ROCK;
        if (y > sf) this.bg[i] = 1;
      }
    }
    this.carveCaves();
    this.buildAllRuins();
    const seaCols = [], floodCols = [];
    for (let x = 3; x < W - 3; x++) {
      const k = WM.BIOMES[this.colBiome[x]].key;
      if ((k === 'depths' || k === 'wetlands') && this.surf[x] > SEA) seaCols.push(x);
      if (k === 'foundry') floodCols.push(x);
    }
    this.flood(seaCols, SEA, (x) => true);
    // Drowned Foundry: flood ruin basements (seeded inside the ruins only).
    const seeds = [];
    for (const r of this.ruins) if (r.basement && WM.BIOMES[this.colBiome[r.x0]].key === 'foundry') seeds.push(r);
    for (const r of seeds) {
      for (let x = r.x0 + 1; x < r.x0 + r.w - 1; x++) this.flood([x], Math.max(FLOOD, r.fy + 4), () => true);
    }
    this.computeTop();
    this.features();
    this.decorate();
    this.computeTop();
    this.placePlants();
    this.placeDens();
  };

  P.carveCaves = function () {
    const s = this.seed, mask = new Uint8Array(W * H);
    for (let x = 3; x < W - 3; x++) {
      const cd = WM.BIOMES[this.colBiome[x]].caves, sf = this.surf[x];
      const mouth = U.noise1(x * 0.06, s + 31) > 0.78;
      for (let y = sf + (mouth ? 1 : 5); y < H - 5; y++) {
        const df = U.clamp((y - sf) / 18, 0.35, 1);
        const n1 = Math.abs(U.noise2(x * 0.04, y * 0.06, s + 11) - 0.5);
        const n2 = U.noise2(x * 0.022, y * 0.035, s + 12);
        if (n1 < (0.014 + cd * 0.2) * df || n2 > 0.75 - cd * 1.25 * df) mask[y * W + x] = 1;
      }
    }
    // widen tunnels so creatures fit (radius-1 dilation)
    for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
      const i = y * W + x;
      if (mask[i] === 1) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = (y + dy) * W + x + dx;
        if (y + dy >= this.surf[x + dx] + (dy < 0 ? 1 : 0) || mask[j]) { if (!mask[j]) mask[j] = 2; }
      }
    }
    for (let i = 0; i < mask.length; i++) if (mask[i]) this.tiles[i] = T.AIR;
  };

  P.flood = function (cols, level) {
    const stack = [];
    for (const x of cols) if (this.get(x, level) === T.AIR) stack.push(x, level);
    let guard = 0;
    while (stack.length && guard++ < 400000) {
      const y = stack.pop(), x = stack.pop();
      if (y < level || x < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (this.tiles[i] !== T.AIR) continue;
      this.tiles[i] = T.WATER;
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
  };

  P.computeTop = function () {
    for (let x = 0; x < W; x++) {
      let y = 0;
      while (y < H && !SOLID[this.tiles[y * W + x]]) y++;
      this.top[x] = y;
    }
  };

  // ---------- ruins ----------
  P.buildAllRuins = function () {
    const rng = WM.RNG(this.seed + 404);
    for (let b = 0; b < NB; b++) {
      const k = WM.BIOMES[b].key, x0 = b * BW;
      if (k === 'foundry') {
        let x = x0 + 12;
        while (x < x0 + BW - 30) {
          const w = rng.int(11, 22), h = rng.int(12, 28);
          this.buildRuin(x, w, h, rng, rng.chance(0.75));
          x += w + rng.int(3, 12);
        }
      } else if (k === 'wetlands' || k === 'ashen' || k === 'thornwood') {
        const n = k === 'ashen' ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const x = x0 + 30 + Math.floor((i + rng.range(0.2, 0.8)) * (BW - 70) / n);
          this.buildRuin(x, rng.int(9, 15), rng.int(7, 14), rng, rng.chance(0.5));
        }
      }
    }
    // pipe shortcuts between Foundry towers
    const fr = this.ruins.filter((r) => WM.BIOMES[this.colBiome[r.x0]].key === 'foundry');
    for (let i = 0; i + 2 < fr.length; i += 2) {
      const a = fr[i], c = fr[i + 2];
      const ax = a.x0 + 1, ay = a.fy - 1, bx = c.x0 + c.w - 2, by = c.fy - 1;
      this.pipes.push({ ax, ay, bx, by });
      this.setDeco(ax, ay, D.PIPE); this.setDeco(bx, by, D.PIPE);
    }
  };

  P.buildRuin = function (x0, w, h, rng, basement) {
    const s = this.seed + x0;
    let fy = 0;
    for (let x = x0; x < x0 + w; x++) fy += this.surf[x];
    fy = Math.round(fy / w);
    const top = Math.max(6, fy - h);
    for (let x = x0; x < x0 + w; x++) {
      for (let y = top - 1; y < fy; y++) { this.set(x, y, T.AIR); this.setBg(x, y, 2); this.setDeco(x, y, 0); }
      this.set(x, fy, T.METAL); this.set(x, fy + 1, T.METAL);
      for (let y = fy + 2; y <= Math.max(this.surf[x], fy + 2); y++) if (!this.solid(x, y)) this.set(x, y, T.ROCK);
      this.surf[x] = fy;
    }
    for (let y = top; y < fy; y++) { this.set(x0, y, T.METAL); this.set(x0 + w - 1, y, T.METAL); }
    for (let x = x0; x < x0 + w; x++) this.set(x, top, T.METAL);
    for (let y = fy - 3; y < fy; y++) { this.set(x0, y, T.AIR); this.set(x0 + w - 1, y, T.AIR); }
    const lx = x0 + 2 + rng.int(0, Math.max(0, w - 5));
    for (let ly = fy - 6; ly > top + 2; ly -= 6) {
      const gap = x0 + 1 + rng.int(0, w - 4);
      for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== gap && x !== gap + 1) this.set(x, ly, T.PLAT);
      if (rng.chance(0.6)) { this.set(x0, ly - 3, T.AIR); this.set(x0, ly - 2, T.AIR); }
      if (rng.chance(0.6)) { this.set(x0 + w - 1, ly - 3, T.AIR); this.set(x0 + w - 1, ly - 2, T.AIR); }
    }
    for (let y = top; y < fy; y++) this.set(lx, y, T.POLE);
    this.set(lx, top - 1, T.POLE);
    // decay: knock holes, more near the roof
    for (let x = x0; x < x0 + w; x++) for (let y = top; y < fy; y++) {
      const t = this.get(x, y);
      if (t === T.METAL || t === T.PLAT) {
        const k = 0.78 - (1 - (y - top) / h) * 0.12;
        if (U.noise2(x * 0.3, y * 0.3, s) > k) this.set(x, y, T.AIR);
      }
    }
    let bottom = fy + 1;
    if (basement && fy + 12 < H - 5) {
      const d = rng.int(6, 10);
      bottom = fy + 2 + d;
      for (let x = x0; x < x0 + w; x++) for (let y = fy + 2; y <= bottom; y++) {
        const edge = x === x0 || x === x0 + w - 1 || y === bottom;
        this.set(x, y, edge ? T.METAL : T.AIR);
        this.setBg(x, y, 2);
      }
      for (let y = fy; y < bottom; y++) this.set(lx, y, T.POLE);
      const ply = fy + 2 + Math.floor(d / 2);
      for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== lx && rng.chance(0.85)) this.set(x, ply, T.PLAT);
    }
    for (let x = x0 + 1; x < x0 + w - 1; x++) if (this.get(x, fy - 1) === T.AIR && rng.chance(0.25)) this.setDeco(x, fy - 1, D.RUBBLE);
    this.ruins.push({ x0, w, top, fy, bottom, basement: basement && bottom > fy + 2 });
  };

  // ---------- biome features ----------
  P.features = function () {
    const rng = WM.RNG(this.seed + 777);
    for (let b = 0; b < NB; b++) {
      const k = WM.BIOMES[b].key, x0 = b * BW + 4, x1 = (b + 1) * BW - 4;
      if (k === 'thornwood') {
        for (let x = x0 + 4; x < x1 - 4; x += rng.int(9, 16)) this.tree(x, rng);
      }
      if (k === 'fungal') this.mushrooms(x0, x1, rng);
      if (k === 'ashen') for (let x = x0 + 10; x < x1 - 10; x += rng.int(22, 46)) this.spire(x, rng);
      if (k === 'wetlands' || k === 'ashen' || k === 'foundry' || k === 'depths') {
        const step = k === 'wetlands' ? [6, 16] : k === 'depths' ? [20, 40] : [12, 28];
        for (let x = x0 + 3; x < x1 - 3; x += rng.int(step[0], step[1])) this.pole(x, rng);
      }
      if (k === 'depths' || k === 'fungal') this.crystals(x0, x1, rng, k === 'depths' ? 0.05 : 0.03);
      this.ceilingVines(x0, x1, rng, k === 'thornwood' || k === 'fungal' ? 0.07 : k === 'wetlands' ? 0.04 : 0.015);
    }
  };

  P.isRuinCol = function (x) {
    for (const r of this.ruins) if (x >= r.x0 - 1 && x <= r.x0 + r.w) return true;
    return false;
  };

  P.tree = function (x, rng) {
    if (this.isRuinCol(x) || this.isRuinCol(x + 1)) return;
    const gy = this.surf[x];
    if (this.get(x, gy - 1) !== T.AIR) return;
    const h = rng.int(16, 32);
    for (let y = gy - 1; y >= gy - h; y--) { this.set(x, y, T.TRUNK); this.set(x + 1, y, T.TRUNK); }
    this.set(x - 1, gy - 1, T.TRUNK); this.set(x + 2, gy - 1, T.TRUNK);
    for (let by = gy - 6; by > gy - h + 3; by -= rng.int(4, 6)) {
      const side = rng.sign(), len = rng.int(3, 8);
      let ex = x;
      for (let i = 1; i <= len; i++) {
        const tx = side > 0 ? x + 1 + i : x - i;
        if (this.get(tx, by) !== T.AIR) break;
        this.set(tx, by, T.PLAT); ex = tx;
        if (rng.chance(0.25)) this.setDeco(tx, by - 1, D.THORNS);
      }
      this.leafBlob(ex, by - 1, rng.int(2, 3), rng);
      if (rng.chance(0.5)) for (let y = by + 1, n = rng.int(2, 7); n > 0 && this.get(ex, y) === T.AIR; y++, n--) this.set(ex, y, T.VINE);
    }
    const ty = gy - h;
    for (let i = -rng.int(3, 5); i <= rng.int(4, 6); i++) if (this.get(x + i, ty) === T.AIR) this.set(x + i, ty, T.PLAT);
    this.leafBlob(x, ty - 2, rng.int(5, 7), rng);
  };
  P.leafBlob = function (cx, cy, r, rng) {
    for (let y = -r; y <= r; y++) for (let x = -r - 2; x <= r + 2; x++) {
      const d = (x * x) / ((r + 2) * (r + 2)) + (y * y) / (r * r);
      if (d <= 1 && rng() < 0.92 && this.get(cx + x, cy + y) === T.AIR) this.setDeco(cx + x, cy + y, D.LEAVES);
    }
  };

  P.mushrooms = function (x0, x1, rng) {
    for (let x = x0 + 3; x < x1 - 3; x++) {
      if (!rng.chance(0.09)) continue;
      for (let y = this.surf[x] - 1; y < H - 6; y++) {
        if (this.get(x, y) !== T.AIR || !this.solid(x, y + 1)) continue;
        let room = 0;
        while (room < 16 && this.get(x, y - room) === T.AIR) room++;
        if (room < 7) continue;
        if (!rng.chance(0.35)) { this.setDeco(x, y, rng.chance(0.5) ? D.GLOWCAP : D.SHROOM); continue; }
        const sh = Math.min(room - 3, rng.int(4, 10)), r = rng.int(2, 4);
        for (let i = 0; i < sh; i++) this.set(x, y - i, T.TRUNK);
        const cy = y - sh;
        for (let i = -r; i <= r; i++) if (this.get(x + i, cy) === T.AIR || this.get(x + i, cy) === T.TRUNK) this.set(x + i, cy, T.PLAT);
        for (let i = -r + 1; i <= r - 1; i++) if (this.get(x + i, cy - 1) === T.AIR) this.setDeco(x + i, cy - 1, D.SHROOM);
        x += r + 2;
        break;
      }
    }
  };

  P.spire = function (x, rng) {
    if (this.isRuinCol(x)) return;
    const gy = this.surf[x], h = rng.int(10, 26), bw = rng.int(3, 6);
    for (let k = 0; k < h; k++) {
      const hw = Math.max(0.5, bw * Math.pow(1 - k / h, 0.7) / 2 + (U.noise1(k * 0.4, x) - 0.5));
      for (let i = Math.floor(-hw); i <= Math.ceil(hw); i++) this.set(x + i, gy - 1 - k + 1, T.ROCK);
    }
    if (rng.chance(0.4)) this.setDeco(x + rng.int(-6, 6), this.surf[x] - 1, D.BONES);
  };

  P.pole = function (x, rng) {
    if (this.isRuinCol(x)) return;
    const gy = this.top[x];
    if (gy <= 2 || this.get(x, gy - 1) !== T.AIR) return;
    const h = rng.int(6, 16);
    let y = gy - 1;
    for (let i = 0; i < h && this.get(x, y) === T.AIR; i++, y--) this.set(x, y, T.POLE);
    if (rng.chance(0.4)) for (let i = -1; i <= 1; i++) if (this.get(x + i, y) === T.AIR) this.set(x + i, y, T.PLAT);
  };

  P.crystals = function (x0, x1, rng, chance) {
    for (let x = x0; x < x1; x++) for (let y = 10; y < H - 4; y++) {
      const t = this.get(x, y);
      if ((t === T.AIR || t === T.WATER) && this.solid(x, y + 1) && this.getBg(x, y) === 1 && rng.chance(chance * 0.3)) {
        const n = rng.int(1, 3);
        for (let i = 0; i < n; i++) if (!this.solid(x, y - i)) this.set(x, y - i, T.CRYSTAL);
        this.setDeco(x + 1, y, D.CRYSTAL);
      }
    }
  };

  P.ceilingVines = function (x0, x1, rng, chance) {
    for (let x = x0; x < x1; x++) for (let y = this.surf[x] + 2; y < H - 6; y++) {
      if (this.get(x, y) === T.AIR && this.solid(x, y - 1) && rng.chance(chance)) {
        const n = rng.int(3, 10);
        for (let i = 0; i < n && this.get(x, y + i) === T.AIR; i++) this.set(x, y + i, T.VINE);
      }
    }
  };

  P.decorate = function () {
    const rng = WM.RNG(this.seed + 99);
    for (let x = 3; x < W - 3; x++) {
      const k = WM.BIOMES[this.colBiome[x]].key;
      for (let y = 2; y < H - 3; y++) {
        const t = this.get(x, y), i = y * W + x;
        if (this.deco[i]) continue;
        const below = this.get(x, y + 1);
        if (t === T.AIR && SOLID[below]) {
          const surface = this.bg[i] === 0;
          if (surface && (k === 'wetlands' || k === 'thornwood' || k === 'fungal') && rng.chance(0.8)) this.deco[i] = D.GRASS;
          else if (surface && k === 'foundry' && rng.chance(0.35)) this.deco[i] = D.GRASS;
          else if (surface && k === 'ashen' && rng.chance(0.03)) this.deco[i] = D.BONES;
          else if (!surface && k === 'fungal' && rng.chance(0.12)) this.deco[i] = D.GLOWCAP;
          else if (!surface && rng.chance(0.03)) this.deco[i] = D.RUBBLE;
          if (k === 'wetlands' && surface && (this.get(x + 2, y) === T.WATER || this.get(x - 2, y) === T.WATER || this.get(x + 3, y + 1) === T.WATER || this.get(x - 3, y + 1) === T.WATER)) this.deco[i] = D.REEDS;
        } else if (t === T.WATER && SOLID[below]) {
          if (k === 'depths' && rng.chance(0.3)) this.deco[i] = D.KELP;
          else if (k === 'wetlands' && this.get(x, y - 3) !== T.WATER && rng.chance(0.5)) this.deco[i] = D.REEDS;
          else if (rng.chance(0.08)) this.deco[i] = D.KELP;
        }
      }
    }
  };

  // ---------- food plants ----------
  P.placePlants = function () {
    const rng = WM.RNG(this.seed + 1234);
    const recent = [];
    const tooClose = (x, y, type, d) => {
      for (let i = recent.length - 1; i >= 0 && i >= recent.length - 40; i--) {
        const p = recent[i];
        if (p.type === type && Math.abs(p.tx - x) < d && Math.abs(p.ty - y) < d) return true;
      }
      return false;
    };
    const add = (type, tx, ty, mode) => {
      const def = WM.PLANTS[type];
      const px = (tx + 0.5) * TILE;
      const py = mode === 'floor' ? (ty + 1) * TILE : mode === 'hang' ? ty * TILE : (ty + 0.5) * TILE;
      const p = { id: this.plants.length, type, def, x: px, y: py, ax: px, ay: py, tx, ty, food: def.food, max: def.food, t: 0,
        biome: this.colBiome[tx], inWater: this.get(tx, ty) === T.WATER, glow: !!def.glow, swarm: !!def.swarm, diet: def.diet };
      this.plants.push(p); recent.push(p);
    };
    for (let x = 4; x < W - 4; x++) {
      const B = WM.BIOMES[this.colBiome[x]], pw = B.plants;
      for (let y = 4; y < H - 4; y++) {
        const t = this.get(x, y);
        if (t !== T.AIR && t !== T.WATER) continue;
        const below = this.get(x, y + 1), above = this.get(x, y - 1);
        const floor = SOLID[below] === 1, ceil = SOLID[above] === 1, under = this.bg[y * W + x] === 1;
        if (t === T.WATER) {
          if (floor && pw.algae && rng.chance(0.07 * pw.algae / 5) && !tooClose(x, y, 'algae', 5)) add('algae', x, y, 'floor');
          else if (pw.plankton && !floor && rng.chance(0.004) && !tooClose(x, y, 'plankton', 12)) add('plankton', x, y, 'mid');
          else if (floor && pw.reedseed && this.get(x, y - 2) !== T.WATER && rng.chance(0.12) && !tooClose(x, y, 'reedseed', 4)) add('reedseed', x, y, 'floor');
          continue;
        }
        if (floor) {
          const opts = {};
          if (pw.berry && !under) opts.berry = pw.berry;
          if (pw.reedseed && !under) opts.reedseed = pw.reedseed;
          if (pw.ashroot && !under) opts.ashroot = pw.ashroot;
          if (pw.lichen) opts.lichen = pw.lichen;
          if (pw.fungus && (under || B.key === 'fungal')) opts.fungus = pw.fungus;
          if (Object.keys(opts).length && rng.chance(under ? 0.05 : 0.14 * (B.plantMul || 1))) {
            const type = rng.weighted(opts);
            if (!tooClose(x, y, type, 6)) add(type, x, y, 'floor');
          }
        } else if (ceil && under && pw.bulb && rng.chance(0.04) && !tooClose(x, y, 'bulb', 6)) add('bulb', x, y, 'hang');
        else if (above === T.PLAT && pw.pod && rng.chance(0.12) && !tooClose(x, y, 'pod', 4)) add('pod', x, y, 'hang');
        else if (pw.swarm && !under && !floor && SOLID[this.get(x, y + 2)] && this.get(x, y + 1) === T.AIR && rng.chance(0.03 * pw.swarm / 3) && !tooClose(x, y, 'swarm', 10)) add('swarm', x, y, 'mid');
      }
    }
    this.plantBuckets = [];
    for (const p of this.plants) {
      const b = Math.floor(p.x / 256);
      (this.plantBuckets[b] || (this.plantBuckets[b] = [])).push(p);
    }
  };
  P.plantsNear = function (px, r, out) {
    out = out || [];
    const b0 = Math.floor((px - r) / 256), b1 = Math.floor((px + r) / 256);
    for (let b = b0; b <= b1; b++) { const a = this.plantBuckets[b]; if (a) for (const p of a) out.push(p); }
    return out;
  };

  // ---------- dens (sleeping spots) ----------
  P.placeDens = function () {
    const rng = WM.RNG(this.seed + 4321);
    const add = (type, tx, ty, sheltered) => {
      for (let i = this.dens.length - 1; i >= Math.max(0, this.dens.length - 30); i--) {
        const d = this.dens[i];
        if (d.type === type && Math.abs(d.tx - tx) < 12 && Math.abs(d.ty - ty) < 8) return;
      }
      this.dens.push({ id: this.dens.length, type, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 1) * TILE, biome: this.colBiome[tx], sheltered });
    };
    for (let x = 5; x < W - 5; x++) for (let y = 4; y < H - 4; y++) {
      const t = this.get(x, y), below = this.get(x, y + 1), i = y * W + x;
      if (t === T.AIR && (SOLID[below] || below === T.PLAT) && this.get(x, y - 1) === T.AIR) {
        let ceil = false;
        for (let k = 2; k <= 4; k++) { const a = this.get(x, y - k); if (SOLID[a] || a === T.PLAT || a === T.TRUNK) { ceil = true; break; } }
        const inRuin = this.bg[i] === 2;
        const key = WM.BIOMES[this.colBiome[x]].key;
        const shallow = y - this.top[x] <= 10 || key === 'fungal' || (inRuin && y - this.top[x] <= 24);
        if ((ceil || inRuin) && shallow && SOLID[below] && rng.chance(0.1)) add('land', x, y, true);
        else if (below === T.PLAT && this.bg[i] === 0 && rng.chance(0.06)) add('roost', x, y, false);
      } else if (t === T.AIR && below === T.POLE && this.get(x, y + 2) === T.POLE && rng.chance(0.5)) add('roost', x, y, false);
      else if (t === T.WATER && SOLID[below] && this.get(x, y - 2) === T.WATER && rng.chance(0.03)) add('water', x, y, true);
    }
    // no den may be sealed inside a cave pocket: keep only dens a walker (land) or a flyer/swimmer
    // (roost, water) can reach from the open surface
    const walk = this.walkReach(3, true), weak = this.walkReach(1, false), open = this.openReach();
    this.dens = this.dens.filter((d) => (d.type === 'land' ? walk : open)[d.ty * W + d.tx]);
    // guarantee a minimum of each kind per biome
    for (let b = 0; b < NB; b++) {
      for (const type of ['land', 'roost', 'water']) {
        // land dens inside ruins don't count: big and non-climbing animals cannot use them
        // ...and so do dens that only good jumpers or climbers can leave
        let n = this.dens.filter((d) => d.biome === b && d.type === type && !(type === 'land' && (this.bg[d.ty * W + d.tx] === 2 || !weak[d.ty * W + d.tx]))).length;
        for (let x = b * BW + 8; n < 6 && x < (b + 1) * BW - 8; x += type === 'water' ? 13 : 1) {
          const ty = this.top[x] - 1;
          if (type === 'water') {
            let y = ty;
            while (y > 0 && this.get(x, y) === T.WATER && this.get(x, y + 1) === T.WATER) y++;
            if (this.get(x, ty) === T.WATER) { add('water', x, Math.max(ty, y), true); n++; }
          } else if (this.get(x, ty) === T.AIR && SOLID[this.get(x, ty + 1)] && !(type === 'land' && this.bg[ty * W + x] === 2)) { const k = this.dens.length; add(type, x, ty, false); if (this.dens.length > k) { n++; x += 12; } }
        }
      }
    }
    this.dens.forEach((d, i) => { d.id = i; });
    // which walkers can get out of each land den: bit (up - 1) * 2 + climbs, for jumps of 1–3 tiles
    const maps = [];
    for (let up = 1; up <= 3; up++) for (let cl = 0; cl < 2; cl++) maps.push(up === 3 && cl ? walk : up === 1 && !cl ? weak : this.walkReach(up, !!cl));
    for (const d of this.dens) {
      d.reach = 0;
      if (d.type !== 'land') { d.reach = 63; continue; }
      maps.forEach((m, k) => { if (m[d.ty * W + d.tx]) d.reach |= 1 << k; });
    }
  };
  // reach bit for a species: how high it can jump (in tiles) and whether it climbs poles, vines and cables
  WM.reachBit = function (sp) {
    const up = sp.wall ? 3 : U.clamp(Math.floor(sp.jump * 0.9), 1, 3);
    return 1 << ((up - 1) * 2 + (sp.climb || sp.wall ? 1 : 0));
  };
  // Cells a walking animal can stand on and reach from the surface (walking, jumps of up to 3 tiles,
  // falls, climbing and swimming).
  P.walkReach = function (up, climbs) {
    up = up || 3;
    const pass = (x, y) => !SOLID[this.get(x, y)];
    const stand = (x, y) => { const b = this.get(x, y + 1), t = this.get(x, y); return pass(x, y) && pass(x, y - 1) && (SOLID[b] || b === T.PLAT || (climbs && CLIMB[t]) || t === T.WATER); };
    const seen = new Uint8Array(W * H), q = [];
    const add = (x, y) => { if (x < 0 || x >= W || y < 1 || y >= H) return; const i = y * W + x; if (seen[i] || !stand(x, y)) return; seen[i] = 1; q.push(i); };
    for (let x = 0; x < W; x++) add(x, this.top[x] - 1);
    while (q.length) {
      const i = q.pop(), x = i % W, y = (i - x) / W;
      for (const dx of [-1, 1]) {
        for (let dy = -up; dy <= 0; dy++) if (pass(x, y + dy - 1)) add(x + dx, y + dy);
        for (let dy = 1; dy < H; dy++) { if (!pass(x + dx, y + dy - 1)) break; if (stand(x + dx, y + dy)) { add(x + dx, y + dy); break; } }
        if (pass(x + dx, y) && !stand(x + dx, y)) for (let j = 2; j <= Math.min(4, up + 1); j++) for (let dy = -Math.min(2, up - 1); dy <= 2; dy++) if (stand(x + dx * j, y + dy)) add(x + dx * j, y + dy);
      }
      const t = this.get(x, y);
      if ((climbs && CLIMB[t]) || t === T.WATER) { add(x, y - 1); add(x, y + 1); }
    }
    return seen;
  };
  // Open cells (air or water) connected to the surface: what a flyer or swimmer can reach.
  P.openReach = function () {
    const seen = new Uint8Array(W * H), q = [];
    const add = (x, y) => { if (x < 0 || x >= W || y < 0 || y >= H) return; const i = y * W + x; if (seen[i] || SOLID[this.get(x, y)]) return; seen[i] = 1; q.push(i); };
    for (let x = 0; x < W; x++) add(x, 0);
    while (q.length) { const i = q.pop(), x = i % W, y = (i - x) / W; add(x + 1, y); add(x - 1, y); add(x, y + 1); add(x, y - 1); }
    return seen;
  };
  P.densNear = function (px, py, type, biomes, maxD, accept) {
    let best = null, bd = maxD || 1e9;
    for (const d of this.dens) {
      if (d.type !== type || (biomes && biomes.indexOf(d.biome) < 0) || (accept && !accept(d))) continue;
      const dd = Math.abs(d.x - px) + Math.abs(d.y - py) * 1.5;
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  };

  WM.World = World;
  WM.TILE = TILE; WM.T = T; WM.SOLID = SOLID; WM.CLIMB = CLIMB; WM.DECO = D;
  WM.WORLD_W = W; WM.WORLD_H = H; WM.BIOME_W = BW; WM.SEA = SEA;
})(globalThis.WM = globalThis.WM || {});
