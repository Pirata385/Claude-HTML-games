// Scrawl — seeded structures stamped into chunks as they are generated:
// surface altars, ruins, underground crypts and the seven guardian lairs.
// Each structure is a cached blueprint (255 = leave the terrain alone) plus objects
// (altars, chests, tomes, nests, lair triggers) reported once, by the chunk that holds them.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M;
  const KEEP = 255;
  const ALTAR_SPACING = 640;

  class BP {
    constructor(id, x0, y0, w, h) {
      this.id = id; this.x0 = x0; this.y0 = y0; this.w = w; this.h = h;
      this.cells = new Uint8Array(w * h).fill(KEEP);
      this.bg = new Uint8Array(w * h);
      this.objects = [];
    }
    set(x, y, m, bg) {
      x -= this.x0; y -= this.y0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.cells[y * this.w + x] = m;
      if (bg !== undefined) this.bg[y * this.w + x] = bg;
    }
    get(x, y) {
      x -= this.x0; y -= this.y0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return KEEP;
      return this.cells[y * this.w + x];
    }
    rect(x, y, w, h, m, bg) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, m, bg); }
    obj(o) { o.id = this.id + ':' + this.objects.length; this.objects.push(o); }
  }

  const cache = new Map();
  function cached(key, make) {
    let bp = cache.get(key);
    if (bp === undefined) {
      bp = make();
      if (cache.size > 300) cache.clear();
      cache.set(key, bp);
    }
    return bp;
  }

  function nearLair(gen, x, dist) {
    for (const L of gen.lairs) if (Math.abs(x - L.x) < dist) return L;
    return null;
  }

  // ---------- altars ----------
  const altarSites = new Map();
  function altarX(gen, k) {
    if (k === 0) return 0;
    const key = k + ':' + gen.seed;
    let x = altarSites.get(key);
    if (x !== undefined) return x;
    const x0 = k * ALTAR_SPACING + (G.hash(k, 1, gen.seed) % 240) - 120;
    x = x0;
    if (gen.waterAt) {
      // dry, level ground, clear of cave mouths; in the middle of a wide lake there is no altar
      x = null;
      for (const off of [0, 40, -40, 80, -80, 120, -120, 160, -160, 200, -200, 240, -240, 280, -280, 320, -320]) {
        const c = x0 + off;
        if (gen.waterAt(c) !== null || gen.waterAt(c - 14) !== null || gen.waterAt(c + 14) !== null) continue;
        if (Math.abs(gen.surfaceAt(c - 12) - gen.surfaceAt(c + 12)) > 8) continue;
        if (gen.mouthNear(c, 70)) continue;
        x = c;
        break;
      }
    }
    altarSites.set(key, x);
    return x;
  }
  function altarBP(gen, k) {
    return cached('alt' + k + ':' + gen.seed, () => {
      const x = altarX(gen, k);
      if (x === null || (k !== 0 && nearLair(gen, x, 420))) return null;
      const s = gen.surfaceAt(x);
      const bp = new BP('alt' + k, x - 12, s - 30, 25, 36);
      bp.rect(x - 12, s - 30, 25, 30, M.AIR);
      for (let i = -11; i <= 11; i++) {
        bp.set(x + i, s, M.BRICK);
        bp.set(x + i, s + 1, M.BRICK);
        for (let j = 2; j < 6; j++) if (Math.abs(i) < 11 - j) bp.set(x + i, s + j, M.BRICK);
      }
      bp.obj({ type: 'altar', x, y: s - 1, name: k === 0 ? 'Altar of Beginnings' : 'Wayside Altar' });
      return bp;
    });
  }

  // ---------- surface ruins ----------
  function ruinBP(gen, r) {
    return cached('ru' + r + ':' + gen.seed, () => {
      const h = G.hash(r, 41, gen.seed);
      if (h % 100 >= 55) return null;
      const x = r * 1000 + 200 + ((h >>> 7) % 600);
      if (Math.abs(x) < 220 || nearLair(gen, x, 500)) return null;
      const rng = new G.RNG(h);
      const w = rng.int(56, 84), ht = rng.int(58, 76); // tall enough to walk through, even for a tall body
      const s = gen.surfaceAt(x);
      // ruins stand on dry, fairly level ground
      if (gen.waterAt) {
        for (let i = -(w >> 1) - 4; i <= (w >> 1) + 4; i += 6) if (gen.waterAt(x + i) !== null || Math.abs(gen.surfaceAt(x + i) - s) > 14) return null;
        if (gen.mouthNear(x, (w >> 1) + 30)) return null;
      }
      const x0 = x - (w >> 1), y0 = s - ht;
      const bp = new BP('ru' + r, x0 - 2, y0 - 2, w + 4, ht + 12);
      const floors = [s];
      if (ht > 66) floors.push(s - 52);
      for (let j = y0; j <= s + 6; j++) {
        for (let i = x0; i < x0 + w; i++) {
          const wall = i < x0 + 3 || i >= x0 + w - 3 || j < y0 + 3;
          const broken = gen.nB.n2(i / 7, j / 7) > 0.25 - (s - j) / (ht * 2.2);
          if (j > s) { bp.set(i, j, M.BRICK); continue; }
          const door = (i < x0 + 3 || i >= x0 + w - 3) && j > s - 50; // a doorway in each side wall
          if (wall) bp.set(i, j, broken || door ? M.AIR : M.BRICK, M.BRICK);
          else bp.set(i, j, M.AIR, gen.nB.n2(i / 9, j / 9 + 40) > -0.2 ? M.BRICK : 0);
        }
      }
      for (const f of floors.slice(1)) for (let i = x0 + 3; i < x0 + w - 3; i++) if (i < x0 + w - 16 || i > x0 + w - 6) bp.set(i, f, M.WOOD);
      bp.obj({ type: 'chest', x: x0 + 8 + rng.int(0, w - 20), y: s - 1, tier: 1 });
      if (rng.chance(0.45)) bp.obj({ type: 'tome', x: x0 + w - 10, y: (floors[1] || s) - 1 });
      if (rng.chance(0.5) && Math.abs(x) > 900) bp.obj({ type: 'nest', x, y: s - 2, family: rng.pick(['beast', 'undead', 'entity']) }); // no nest beside the start
      return bp;
    });
  }

  // ---------- underground crypts ----------
  const CW = 520, CHH = 420;
  function cryptBP(gen, i, j) {
    return cached('cr' + i + ',' + j + ':' + gen.seed, () => {
      const h = G.hash(i, j * 7 + 3, gen.seed);
      const x = i * CW + 60 + (h % 380);
      const y = j * CHH + 150 + ((h >>> 9) % 250);
      const s = gen.surfaceAt(x);
      if (y < s + 90) return null;
      const L = gen.layerIndex(x, y);
      const chance = L === 1 ? 75 : 30;
      if ((h >>> 20) % 100 >= chance || nearLair(gen, x, 420)) return null;
      const rng = new G.RNG(h);
      const w = rng.int(56, 84), ht = rng.int(26, 36);
      const x0 = x - (w >> 1), y0 = y - (ht >> 1);
      const wallM = L >= 5 ? M.DARKSTONE : L === 4 ? M.OBSIDIAN : M.BRICK;
      const bp = new BP('cr' + i + ',' + j, x0, y0, w, ht);
      for (let jj = y0; jj < y0 + ht; jj++) for (let ii = x0; ii < x0 + w; ii++) {
        const edge = ii < x0 + 3 || ii >= x0 + w - 3 || jj < y0 + 3 || jj >= y0 + ht - 3;
        const crack = gen.nB.n2(ii / 6, jj / 6) > 0.55;
        bp.set(ii, jj, edge && !crack ? wallM : M.AIR, wallM);
      }
      // doors on both sides
      bp.rect(x0, y0 + ht - 13, 3, 10, M.AIR, wallM);
      bp.rect(x0 + w - 3, y0 + ht - 13, 3, 10, M.AIR, wallM);
      const floorY = y0 + ht - 4;
      const coffins = rng.int(1, 3);
      for (let c = 0; c < coffins; c++) {
        const cx = x0 + 8 + c * 18;
        if (cx + 12 > x0 + w - 6) break;
        bp.rect(cx, floorY - 4, 12, 5, M.WOOD);
        bp.rect(cx + 1, floorY - 3, 10, 2, M.BONE);
      }
      const lib = rng.chance(0.3);
      bp.obj({ type: 'chest', x: x0 + w - 12, y: floorY, tier: L >= 3 ? 3 : 2 });
      if (lib) bp.obj({ type: 'tome', x: x0 + (w >> 1), y: floorY });
      bp.obj({ type: 'nest', x: x0 + (w >> 1), y: floorY - 6, family: L === 1 || rng.chance(0.5) ? 'undead' : rng.pick(['beast', 'entity']) });
      return bp;
    });
  }

  // ---------- lairs ----------
  function lairBP(gen, L) {
    return cached('lair' + L.boss + ':' + gen.seed, () => {
      const rng = new G.RNG(G.hash(L.boss, 99, gen.seed));
      const rx = L.rx, ry = L.ry;
      if (L.kind === 'under') {
        const cx = L.x, cy = L.cy;
        const shell = 7;
        const bp = new BP('lair' + L.boss, cx - rx - shell, cy - ry - shell, (rx + shell) * 2 + 1, (ry + shell) * 2 + 1);
        const T = L.theme;
        const wallM = T === 'worm' ? M.SANDSTONE : T === 'magma' ? M.OBSIDIAN : T === 'eyes' ? M.CRYSTAL : M.BEDROCK;
        const floorY = Math.round(cy + ry * 0.62);
        for (let y = bp.y0; y < bp.y0 + bp.h; y++) for (let x = bp.x0; x < bp.x0 + bp.w; x++) {
          const ex = (x - cx) / rx, ey = (y - cy) / ry;
          const e = ex * ex + ey * ey;
          const ex2 = (x - cx) / (rx + shell), ey2 = (y - cy) / (ry + shell);
          const e2 = ex2 * ex2 + ey2 * ey2;
          if (e < 1) {
            if (y >= floorY) bp.set(x, y, y === floorY ? (T === 'worm' ? M.SAND : M.BRICK) : M.BEDROCK, M.BRICK);
            else bp.set(x, y, M.AIR, T === 'eyes' ? M.CRYSTAL : M.BRICK);
          } else if (e2 < 1) bp.set(x, y, wallM === M.CRYSTAL && (x + y) % 5 ? M.BEDROCK : wallM, M.BRICK);
        }
        // theme decoration
        if (T === 'worm') for (let x = cx - rx + 10; x < cx + rx - 10; x++) for (let k = 1; k < 6 + (G.hash(x, 1, gen.seed) % 5); k++) bp.set(x, floorY - k, M.SAND);
        if (T === 'magma') for (const side of [-1, 1]) for (let x = 0; x < 34; x++) for (let k = 0; k < 6; k++) bp.set(cx + side * (rx - 30 - x), floorY + k, k < 5 ? M.LAVA : M.BEDROCK);
        if (T === 'ossuary') for (let p = -2; p <= 2; p++) { const px = cx + p * 52; for (let y = floorY - 46; y < floorY; y++) for (let k = -2; k <= 2; k++) if (gen.nB.n2(px / 5 + k, y / 5) > -0.4) bp.set(px + k, y, M.BONE); }
        if (T === 'geometer') for (let x = cx - rx + 12; x < cx + rx - 12; x++) if ((x - cx) % 24 === 0) for (let y = cy - ry + 20; y < floorY; y += 1) if ((y + x) % 3 === 0) bp.set(x, y, M.AIR, M.GOLD);
        if (T === 'eyes') for (let k = 0; k < 40; k++) { const a = rng.range(Math.PI * 1.1, Math.PI * 1.9), rr = 0.95; const px = Math.round(cx + Math.cos(a) * rx * rr), py = Math.round(cy + Math.sin(a) * ry * rr); for (let q = 0; q < 8; q++) bp.set(px, py + q, M.CRYSTAL); }
        const ax = cx - rx + 28;
        bp.obj({ type: 'altar', x: ax, y: floorY - 1, name: 'Altar of the Threshold', lairAltar: L.boss });
        bp.obj({ type: 'lair', boss: L.boss, x: cx, y: cy, r: rx, floorY });
        return bp;
      }
      if (L.kind === 'flood') {
        const cx = L.x, s = L.surf;
        const bp = new BP('lair' + L.boss, cx - rx - 10, s - 70, rx * 2 + 21, 150);
        const floorY = s + 64;
        for (let y = s - 70; y < s + 80; y++) for (let x = cx - rx; x <= cx + rx; x++) {
          const ex = (x - cx) / rx;
          const basin = floorY - Math.round(ex * ex * 40);
          if (y < s) bp.set(x, y, M.AIR);
          else if (y < basin) bp.set(x, y, y > s + 6 ? M.WATER : M.AIR, M.BRICK);
          else if (y < basin + 4) bp.set(x, y, M.BRICK);
        }
        for (let p = -3; p <= 3; p++) {
          const px = cx + p * 40, top = s - 18 - (G.hash(p, 4, gen.seed) % 30);
          for (let y = top; y < floorY; y++) for (let k = -3; k <= 3; k++) if (gen.nB.n2((px + k) / 6, y / 6) > -0.35) bp.set(px + k, y, M.BRICK);
        }
        bp.obj({ type: 'altar', x: cx - rx - 2, y: s - 1, name: 'Altar of the Threshold', lairAltar: L.boss });
        bp.obj({ type: 'lair', boss: L.boss, x: cx, y: s + 20, r: rx, floorY: s });
        return bp;
      }
      // peak: a flat obsidian arena with a giant skull
      const cx = L.x, s = L.surf;
      const bp = new BP('lair' + L.boss, cx - rx - 20, s - 160, rx * 2 + 41, 170);
      for (let y = s - 160; y < s; y++) for (let x = cx - rx - 20; x <= cx + rx + 20; x++) bp.set(x, y, M.AIR);
      for (let x = cx - rx - 20; x <= cx + rx + 20; x++) for (let y = s; y < s + 8; y++) bp.set(x, y, M.OBSIDIAN);
      const sk = cx + rx - 50;
      for (let y = s - 30; y < s; y++) for (let x = sk - 22; x < sk + 22; x++) {
        const ex = (x - sk) / 22, ey = (y - (s - 14)) / 16;
        const e = ex * ex + ey * ey;
        const eye = ((x - sk + 9) ** 2 + (y - s + 18) ** 2 < 20) || ((x - sk - 9) ** 2 + (y - s + 18) ** 2 < 20);
        if (e < 1 && !eye && !(y > s - 7 && (x % 4 === 0))) bp.set(x, y, M.BONE);
      }
      bp.obj({ type: 'altar', x: cx - rx - 10, y: s - 1, name: 'Altar of the Threshold', lairAltar: L.boss });
      bp.obj({ type: 'lair', boss: L.boss, x: cx, y: s - 50, r: rx, floorY: s });
      return bp;
    });
  }

  // Zig-zag shaft from the surface down to an underground lair.
  function shaftAt(gen, L, x, y) {
    const sx = L.x - L.rx + 30;
    if (Math.abs(x - sx) > 6) return KEEP;
    const top = gen.surfaceAt(sx) - 2, bottom = L.cy - L.ry * 0.5;
    if (y < top || y > bottom) return KEEP;
    const step = Math.floor((y - top) / 46);
    if ((y - top) % 46 === 45 && y < bottom - 20) {
      const left = step % 2 === 0;
      if ((left && x <= sx) || (!left && x >= sx)) return M.WOOD;
    }
    return Math.abs(x - sx) === 6 && (y & 3) ? M.BRICK : M.AIR;
  }

  function stampBP(bp, c, objs) {
    if (!bp) return;
    const bx = c.cx * 64, by = c.cy * 64;
    const x0 = Math.max(bx, bp.x0), x1 = Math.min(bx + 63, bp.x0 + bp.w - 1);
    const y0 = Math.max(by, bp.y0), y1 = Math.min(by + 63, bp.y0 + bp.h - 1);
    if (x0 > x1 || y0 > y1) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = (y - bp.y0) * bp.w + (x - bp.x0);
      const m = bp.cells[k];
      if (m === KEEP) continue;
      const i = ((y - by) << 6) | (x - bx);
      c.mat[i] = m;
      c.aux[i] = G.LIFE[m];
      if (bp.bg[k]) c.bg[i] = bp.bg[k];
    }
    for (const o of bp.objects) if (o.x >= bx && o.x < bx + 64 && o.y >= by && o.y < by + 64) objs.push(o);
  }

  G.Structures = {
    altarX,
    ALTAR_SPACING,
    stamp(gen, c) {
      const objs = [];
      if (G.Heaven && G.Heaven.touches(c)) { G.Heaven.stamp(gen, c, objs); return objs; }
      if (gen.kind !== 'overworld') return objs;
      const bx = c.cx * 64, by = c.cy * 64, bx1 = bx + 63, by1 = by + 63;
      // altars
      for (let k = Math.floor((bx - 140) / ALTAR_SPACING); k <= Math.floor((bx1 + 140) / ALTAR_SPACING); k++) {
        const ax = altarX(gen, k);
        if (ax === null || ax + 12 < bx || ax - 12 > bx1) continue;
        const s = gen.surfaceAt(ax);
        if (s + 6 < by || s - 30 > by1) continue;
        stampBP(altarBP(gen, k), c, objs);
      }
      // ruins
      for (let r = Math.floor((bx - 900) / 1000); r <= Math.floor((bx1 + 100) / 1000); r++) {
        const bp = ruinBP(gen, r);
        if (bp) stampBP(bp, c, objs);
      }
      // crypts
      for (let i = Math.floor((bx - 600) / CW); i <= Math.floor(bx1 / CW); i++)
        for (let j = Math.floor((by - 500) / CHH); j <= Math.floor(by1 / CHH); j++) {
          if (j < 0) continue;
          const bp = cryptBP(gen, i, j);
          if (bp) stampBP(bp, c, objs);
        }
      // lairs and their shafts
      for (const L of gen.lairs) {
        if (Math.abs(L.x - (bx + 32)) > L.rx + 120) continue;
        if (L.kind === 'under') {
          const sx = L.x - L.rx + 30;
          if (sx + 6 >= bx && sx - 6 <= bx1) {
            for (let y = by; y <= by1; y++) for (let x = Math.max(bx, sx - 6); x <= Math.min(bx1, sx + 6); x++) {
              const m = shaftAt(gen, L, x, y);
              if (m === KEEP) continue;
              const i = ((y - by) << 6) | (x - bx);
              c.mat[i] = m;
              if (m === M.AIR) c.bg[i] = c.bg[i] || M.STONE;
            }
          }
        }
        stampBP(lairBP(gen, L), c, objs);
      }
      return objs;
    },
  };
})();
