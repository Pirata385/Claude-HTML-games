// Wildmire — renderer. Everything is drawn into a 480×270 buffer and scaled up with nearest-neighbour.
(function (WM) {
  'use strict';
  const U = WM.U, TILE = WM.TILE, T = WM.T, SOLID = WM.SOLID, D = WM.DECO;
  const LW = 480, LH = 270, CH = 32, CPX = CH * TILE;
  const { disc, line } = WM.px;

  function Renderer(canvas, world, sim) {
    this.canvas = canvas;
    this.world = world; this.sim = sim;
    this.lo = document.createElement('canvas'); this.lo.width = LW; this.lo.height = LH;
    this.ctx = this.lo.getContext('2d');
    this.dark = document.createElement('canvas'); this.dark.width = LW; this.dark.height = LH;
    this.dctx = this.dark.getContext('2d');
    this.tmp = document.createElement('canvas'); this.tmp.width = LW; this.tmp.height = LH;
    this.tctx = this.tmp.getContext('2d');
    this.chunks = new Map();
    this.layers = [];
    this.cam = { x: 0, y: 0, tx: 0, ty: 0 };
    this.particles = [];
    this.time = 0;
    this.caveDark = 0;
    this.shake = 0;
    this.flash = 0;
    const rng = WM.RNG(world.seed + 3);
    this.stars = [];
    for (let i = 0; i < 90; i++) this.stars.push([rng() * LW, rng() * LH * 0.6, rng()]);
    this.buildLayers();
    this.initWeather();
  }
  const RP = Renderer.prototype;
  WM.LW = LW; WM.LH = LH;

  // palette for a tile, dithered across biome borders
  RP.palAt = function (tx, ty) {
    const j = (U.ihash(tx, ty, 77) - 0.5) * 18;
    const b = U.clamp(Math.floor((tx + j) / WM.BIOME_W), 0, WM.BIOMES.length - 1);
    return WM.BIOMES[b];
  };

  // ---------------- chunk cache ----------------
  RP.chunk = function (cx, cy) {
    const key = cx * 1000 + cy;
    let ch = this.chunks.get(key);
    if (ch) return ch;
    ch = this.buildChunk(cx, cy);
    this.chunks.set(key, ch);
    if (this.chunks.size > 90) { const k = this.chunks.keys().next().value; this.chunks.delete(k); }
    return ch;
  };

  RP.buildChunk = function (cx, cy) {
    const cv = document.createElement('canvas'); cv.width = CPX; cv.height = CPX;
    const g = cv.getContext('2d');
    const w = this.world;
    const ch = { cv, dyn: [], water: [], lights: [] };
    const x0 = cx * CH, y0 = cy * CH;
    for (let ty = y0; ty < y0 + CH; ty++) {
      let runStart = -1, runSurf = false;
      for (let tx = x0; tx < x0 + CH + 1; tx++) {
        const t = tx < x0 + CH ? w.get(tx, ty) : -1;
        // water runs
        const isW = t === T.WATER;
        const surf = isW && w.get(tx, ty - 1) !== T.WATER && !SOLID[w.get(tx, ty - 1)];
        if (isW && runStart >= 0 && surf === runSurf) { /* extend */ }
        else {
          if (runStart >= 0) ch.water.push({ x: runStart, y: ty, w: tx - runStart, surf: runSurf, depth: ty - this.waterTop(runStart, ty), b: w.biomeAt(runStart) });
          runStart = isW ? tx : -1; runSurf = surf;
        }
        if (tx >= x0 + CH) continue;
        this.drawTile(g, w, tx, ty, (tx - x0) * TILE, (ty - y0) * TILE, ch);
      }
    }
    return ch;
  };
  RP.waterTop = function (tx, ty) { let y = ty; while (y > 0 && this.world.get(tx, y - 1) === T.WATER) y--; return y; };

  RP.drawTile = function (g, w, tx, ty, px, py, ch) {
    const t = w.get(tx, ty), B = this.palAt(tx, ty), pal = B.pal, k = B.key;
    const h = U.ihash(tx, ty, 5), h2 = U.ihash(tx, ty, 9);
    const bg = w.getBg(tx, ty);
    const fill = (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(px + x, py + y, ww, hh); };
    // background walls behind non-solid tiles
    if (!SOLID[t] && bg) {
      if (bg === 1) {
        fill(pal.bgwall, 0, 0, 8, 8);
        if (h < 0.25) fill(U.shade(pal.bgwall, -0.15), Math.floor(h2 * 6), Math.floor(h * 24), 2, 1);
        if (h2 < 0.1) fill(U.shade(pal.bgwall, 0.08), Math.floor(h * 30) % 7, Math.floor(h2 * 70) % 7, 1, 1);
        // shadow under overhangs
        if (SOLID[w.get(tx, ty - 1)]) fill(U.shade(pal.bgwall, -0.25), 0, 0, 8, 2);
      } else {
        const m = U.mix(pal.metal, pal.bgwall, 0.6);
        fill(m, 0, 0, 8, 8);
        fill(U.shade(m, -0.18), 0, (ty % 4 === 0) ? 0 : 7, 8, 1);
        if (tx % 3 === 0) fill(U.shade(m, -0.12), 0, 0, 1, 8);
        if (h < 0.06) { fill(U.shade(pal.glow, -0.5), 2, 2, 4, 3); }
        if (pal.rust && h2 < 0.2) fill(U.mix(m, pal.rust, 0.4), Math.floor(h * 7), 0, 1, 3 + Math.floor(h2 * 20));
      }
    }
    if (SOLID[t]) {
      const up = !SOLID[w.get(tx, ty - 1)], dn = !SOLID[w.get(tx, ty + 1)], lf = !SOLID[w.get(tx - 1, ty)], rt = !SOLID[w.get(tx + 1, ty)];
      const interior = !up && !dn && !lf && !rt && SOLID[w.get(tx, ty - 2)] && SOLID[w.get(tx, ty + 2)] && SOLID[w.get(tx - 2, ty)] && SOLID[w.get(tx + 2, ty)];
      if (t === T.METAL) {
        fill(pal.metal, 0, 0, 8, 8);
        fill(U.shade(pal.metal, -0.25), 0, 7, 8, 1); fill(U.shade(pal.metal, -0.25), 7, 0, 1, 8);
        fill(U.shade(pal.metal, 0.18), 1, 1, 1, 1); fill(U.shade(pal.metal, 0.18), 6, 1, 1, 1);
        if (up) fill(U.shade(pal.metal, 0.25), 0, 0, 8, 1);
        if (pal.rust && h < 0.35) fill(pal.rust, Math.floor(h2 * 7), 1 + Math.floor(h * 5), 1, 2 + Math.floor(h2 * 4));
        if (up && h2 < 0.3) fill(pal.top, 0, 0, 8, 1);
        return;
      }
      if (t === T.CRYSTAL) {
        fill(U.shade(pal.crystal, -0.35), 0, 0, 8, 8);
        fill(pal.crystal, 2, 0, 3, 8); fill(U.shade(pal.crystal, 0.4), 3, 1, 1, 5);
        fill(U.shade(pal.crystal, -0.1), 5, 3, 2, 5);
        ch.lights.push({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, r: 20, c: pal.crystal });
        return;
      }
      const base = t === T.SOIL ? pal.soil : pal.rock;
      fill(interior ? U.mix(pal.rock, pal.rockDark, 0.75) : base, 0, 0, 8, 8);
      if (!interior) {
        if (h < 0.5) fill(U.shade(base, -0.12), Math.floor(h2 * 6), Math.floor(h * 12) % 6, 2, 1);
        if (h2 < 0.35) fill(U.shade(base, 0.1), Math.floor(h * 40) % 7, Math.floor(h2 * 30) % 7, 1, 1);
        if (lf) fill(U.shade(base, 0.08), 0, 0, 1, 8);
        if (rt) fill(U.shade(base, -0.2), 7, 0, 1, 8);
        if (dn) {
          fill(U.shade(base, -0.3), 0, 7, 8, 1);
          if (h < 0.3 && bg) { fill(pal.vine, Math.floor(h2 * 7), 8, 1, 1 + Math.floor(h * 10)); }
        }
        if (up) {
          const veg = k === 'wetlands' || k === 'thornwood' || k === 'fungal' || (k === 'foundry' && h < 0.5) || (bg && k !== 'ashen' && k !== 'depths');
          const topc = veg ? pal.top : U.shade(base, 0.2);
          fill(topc, 0, 0, 8, 2);
          fill(U.shade(topc, 0.15), 0, 0, 8, 1);
          if (veg) { // moss hanging over the edge
            for (let i = 0; i < 8; i++) if (U.ihash(tx * 8 + i, ty, 3) < 0.35) fill(topc, i, 2, 1, 1 + (U.ihash(tx * 8 + i, ty, 4) < 0.4 ? 1 : 0));
          }
        }
      } else if (h < 0.08) fill(U.shade(pal.rockDark, 0.06), Math.floor(h2 * 6), Math.floor(h2 * 40) % 6, 2, 2);
      return;
    }
    // non-solid structures
    if (t === T.PLAT) {
      if (bg === 2 || k === 'foundry') {
        fill(U.shade(pal.metal, -0.1), 0, 0, 8, 2); fill(U.shade(pal.metal, 0.2), 0, 0, 8, 1);
        fill(U.shade(pal.metal, -0.35), 1, 2, 1, 1); fill(U.shade(pal.metal, -0.35), 5, 2, 1, 1);
      } else if (k === 'fungal') {
        fill(U.shade(pal.plat, -0.35), 0, 2, 8, 2); fill(pal.plat, 0, 0, 8, 3); fill(U.shade(pal.plat, 0.3), Math.floor(h * 6), 0, 2, 1);
        if (h2 < 0.4) fill('#f6e8d8', Math.floor(h2 * 14) % 7, 1, 1, 1);
      } else {
        fill(U.shade(pal.plat, -0.3), 0, 1, 8, 3); fill(pal.plat, 0, 0, 8, 2); fill(U.shade(pal.plat, 0.2), 0, 0, 8, 1);
        if (h < 0.3) fill(pal.leaf, Math.floor(h2 * 7), -1, 2, 1);
      }
    } else if (t === T.POLE) {
      const c = k === 'foundry' || bg === 2 ? pal.metal : k === 'wetlands' ? U.mix(pal.plat, pal.rock, 0.3) : U.shade(pal.plat, -0.1);
      fill(U.shade(c, -0.35), 3, 0, 3, 8); fill(c, 3, 0, 2, 8); fill(U.shade(c, 0.25), 3, 0, 1, 8);
      if (k === 'wetlands' && h < 0.4) fill(pal.top, 3, Math.floor(h2 * 6), 2, 2);
    } else if (t === T.VINE) {
      const off = Math.round(Math.sin(ty * 1.3 + tx) * 1.2);
      fill(U.shade(pal.vine, -0.25), 3 + off, 0, 2, 8); fill(pal.vine, 3 + off, 0, 1, 8);
      if (h < 0.5) fill(pal.leaf, 1 + off + (h2 < 0.5 ? 0 : 4), Math.floor(h * 12) % 6, 2, 2);
    } else if (t === T.TRUNK) {
      fill(pal.trunk, 0, 0, 8, 8);
      fill(U.shade(pal.trunk, -0.25), (tx % 2 ? 1 : 5), 0, 1, 8);
      fill(U.shade(pal.trunk, 0.15), (tx % 2 ? 4 : 2), 0, 1, 8);
      if (k === 'fungal') { fill(U.shade(pal.trunk, -0.15), 0, (ty % 3) * 3, 8, 1); }
      if (h < 0.15) fill(U.shade(pal.trunk, -0.4), 3, Math.floor(h2 * 6), 2, 2);
    }
    // decorations
    const d = w.getDeco(tx, ty);
    if (!d) return;
    switch (d) {
      case D.GRASS: case D.REEDS: case D.KELP:
        ch.dyn.push({ type: d, tx, ty, h, pal }); break;
      case D.LEAVES: {
        for (let i = 0; i < 6; i++) {
          const a = U.ihash(tx * 7 + i, ty, 11), b = U.ihash(tx, ty * 7 + i, 12);
          fill(a < 0.33 ? U.shade(pal.leaf, -0.2) : a < 0.66 ? pal.leaf : U.shade(pal.leaf, 0.15), Math.floor(a * 7), Math.floor(b * 7), 2, 2);
        }
        if (h < 0.05 && k === 'thornwood') fill('#c84a3a', Math.floor(h2 * 7), Math.floor(h * 100) % 7, 1, 1);
        break;
      }
      case D.SHROOM:
        fill(U.shade(pal.trunk, 0), 3, 5, 1, 3); fill(pal.plat, 1, 3, 5, 2); fill(U.shade(pal.plat, 0.3), 2, 3, 2, 1);
        break;
      case D.GLOWCAP:
        fill(U.shade(pal.glow, -0.4), 2, 6, 1, 2); fill(U.shade(pal.glow, -0.4), 5, 5, 1, 3);
        fill(pal.glow, 1, 5, 3, 1); fill(pal.glow, 4, 4, 3, 1);
        ch.lights.push({ x: (tx + 0.5) * TILE, y: (ty + 0.7) * TILE, r: 14, c: pal.glow });
        break;
      case D.CRYSTAL:
        fill(pal.crystal, 2, 4, 2, 4); fill(U.shade(pal.crystal, 0.4), 2, 4, 1, 2); fill(U.shade(pal.crystal, -0.2), 5, 6, 2, 2);
        ch.lights.push({ x: (tx + 0.5) * TILE, y: (ty + 0.7) * TILE, r: 16, c: pal.crystal });
        break;
      case D.BONES:
        fill('#e8dcc4', 1, 6, 6, 1); fill('#e8dcc4', 1, 5, 1, 3); fill('#e8dcc4', 6, 5, 1, 3); fill('#bfb39b', 3, 7, 3, 1);
        break;
      case D.RUBBLE:
        fill(U.shade(pal.rock, 0.1), 1, 6, 3, 2); fill(U.shade(pal.rock, -0.1), 4, 7, 2, 1); fill(U.shade(pal.metal, 0.1), 6, 6, 1, 2);
        break;
      case D.THORNS:
        fill('#b04a3a', 2, 6, 1, 2); fill('#b04a3a', 5, 5, 1, 3); fill('#d8705a', 5, 5, 1, 1);
        break;
      case D.PIPE:
        fill(U.shade(pal.metal, -0.3), 0, 1, 8, 7); fill('#0c0a08', 1, 2, 6, 6); fill(U.shade(pal.metal, 0.25), 0, 1, 8, 1);
        fill(pal.glow, 3, 0, 2, 1);
        break;
    }
  };

  // ---------------- parallax silhouettes ----------------
  const FACT = [0.12, 0.26, 0.45];
  RP.buildLayers = function () {
    const WPX = WM.WORLD_W * TILE, seed = this.world.seed;
    for (let L = 0; L < 3; L++) {
      const f = FACT[L], w = Math.ceil(WPX * f + LW + 4), h = 220;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      const rng = WM.RNG(seed + L * 31);
      let nextFeature = 0;
      for (let x = 0; x < w; x++) {
        const wx = x / f;
        const b = U.clamp(Math.floor(wx / TILE / WM.BIOME_W), 0, 5), k = WM.BIOMES[b].key;
        const base = h - 40 - L * 18;
        let y = base - (U.fbm1(x * 0.01 * (1 + L * 0.6), seed + L * 7) - 0.3) * (70 - L * 15);
        if (k === 'ashen') y = Math.min(y, base - 20 + Math.round(U.noise1(x * 0.02, seed + L) * 3) * 12);
        if (k === 'depths') y = base + 10 - (U.noise1(x * 0.02, seed + L + 9) > 0.7 ? 50 : 0) * (L === 0 ? 0.4 : 1);
        if (k === 'fungal') y -= 15;
        g.fillRect(x, Math.round(y), 1, h - Math.round(y));
        if (x >= nextFeature) {
          nextFeature = x + rng.int(18, 60) * (1 + L * 0.4);
          this.feature(g, k, x, Math.round(y), L, rng);
        }
      }
      this.layers.push({ cv, f, h });
    }
  };
  RP.feature = function (g, k, x, y, L, rng) {
    const s = 1 + L * 0.5;
    switch (k) {
      case 'wetlands': {
        const h = rng.int(20, 50) * s; g.fillRect(x, y - h, 2, h);
        for (let i = 0; i < 3; i++) { const by = y - h + rng.int(4, h - 6); g.fillRect(x + (i % 2 ? 2 : -6), by, 6, 1); }
        break;
      }
      case 'thornwood': {
        const h = rng.int(40, 90) * s, r = rng.int(10, 20) * s;
        g.fillRect(x, y - h, Math.round(3 * s), h);
        g.beginPath(); g.ellipse(x + 1, y - h, r * 1.3, r * 0.7, 0, 0, Math.PI * 2); g.fill();
        break;
      }
      case 'fungal': {
        const h = rng.int(30, 80) * s, r = rng.int(12, 26) * s;
        g.fillRect(x - 2, y - h, Math.round(4 * s), h);
        g.beginPath(); g.ellipse(x, y - h, r, r * 0.45, 0, Math.PI, 0); g.fill();
        break;
      }
      case 'foundry': {
        const h = rng.int(30, 110) * s, wd = rng.int(10, 26) * s;
        g.fillRect(x, y - h, wd, h);
        if (rng.chance(0.5)) g.fillRect(x + wd * 0.3, y - h - 20 * s, 4 * s, 20 * s);
        if (rng.chance(0.4)) { g.fillRect(x - 12 * s, y - h * 0.6, 12 * s, 2); }
        g.clearRect(x + wd - 6 * s, y - h, 6 * s, 6 * s);
        break;
      }
      case 'ashen': {
        if (rng.chance(0.5)) { const h = rng.int(30, 90) * s; g.fillRect(x, y - h, Math.round(5 * s), h); g.fillRect(x - 1, y - h * 0.4, Math.round(7 * s), h * 0.4); }
        else { const h = rng.int(10, 30) * s, wd = rng.int(30, 70) * s; g.fillRect(x, y - h, wd, h); }
        break;
      }
      case 'depths': {
        const h = rng.int(20, 70) * s; g.fillRect(x, y - h, Math.round(6 * s), h); g.fillRect(x + 2, y - h - 6, 2, 6);
        break;
      }
    }
  };

  // ---------------- sky colours ----------------
  RP.skyColors = function (camX) {
    const cyc = this.sim.cycle, L = cyc.light(), du = cyc.dusk(), rain = cyc.rain();
    const bx = (camX + LW / 2) / TILE / WM.BIOME_W;
    const b0 = U.clamp(Math.floor(bx - 0.5), 0, 5), b1 = U.clamp(b0 + 1, 0, 5);
    const f = U.smoothstep(0.4, 0.6, bx - 0.5 - Math.floor(bx - 0.5));
    const pick = (B) => {
      const s = B.sky;
      let top = U.mix(s.nightTop, s.dayTop, (L - 0.12) / 0.88), hor = U.mix(s.nightHor, s.dayHor, (L - 0.12) / 0.88);
      top = U.mix(top, s.duskTop, du * 0.8); hor = U.mix(hor, s.duskHor, du * 0.9);
      top = U.mix(top, '#56606a', rain * 0.45 * L); hor = U.mix(hor, '#7a8288', rain * 0.45 * L);
      return { top, hor };
    };
    const A = pick(WM.BIOMES[b0]), Bc = pick(WM.BIOMES[b1]);
    return { top: U.mix(A.top, Bc.top, f), hor: U.mix(A.hor, Bc.hor, f), b0, b1, f, L, du, rain };
  };

  // sky colour rounded to 16 levels per channel, so the cached parallax tint is only redone every few seconds
  function quantHex(hex) { const c = U.hexToRgb(hex); return U.rgbToHex(Math.round(c[0] / 17) * 17, Math.round(c[1] / 17) * 17, Math.round(c[2] / 17) * 17); }
  const LAYER_FOG = [0.62, 0.38, 0.16], LAYER_PAL = ['far', 'mid', 'near'], BLEND = 60;
  // A window of the layer mask (2 screens wide), tinted per biome with soft blends at biome borders.
  RP.layerWindow = function (lay, L, sx, hor, nightQ) {
    const W = LW * 2, key = hor + '|' + nightQ;
    let win = lay.win;
    if (!win) { const cv = document.createElement('canvas'); cv.width = W; cv.height = lay.h; win = lay.win = { cv, g: cv.getContext('2d'), x0: -1e9, key: '' }; }
    if (win.key === key && sx >= win.x0 && sx + LW <= win.x0 + W) return win;
    const x0 = Math.max(0, Math.min(lay.cv.width - W, sx - LW / 2)), g = win.g, sw = Math.min(W, lay.cv.width - x0);
    win.x0 = x0; win.key = key;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, lay.h);
    g.drawImage(lay.cv, x0, 0, sw, lay.h, 0, 0, sw, lay.h);
    g.globalCompositeOperation = 'source-in';
    const BWL = WM.BIOME_W * TILE * lay.f;
    const col = (b) => U.mix(U.mix(WM.BIOMES[b].pal[LAYER_PAL[L]], hor, LAYER_FOG[L]), '#0a0c14', nightQ * 0.55);
    const colAt = (x) => {
      const b = U.clamp(Math.floor(x / BWL), 0, 5), local = x - b * BWL;
      if (local < BLEND && b > 0) return U.mix(col(b - 1), col(b), 0.5 + local / (2 * BLEND));
      if (local > BWL - BLEND && b < 5) return U.mix(col(b), col(b + 1), (local - (BWL - BLEND)) / (2 * BLEND));
      return col(b);
    };
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, colAt(x0));
    for (let b = 1; b <= 5; b++) for (const x of [b * BWL - BLEND, b * BWL + BLEND]) if (x > x0 && x < x0 + W) gr.addColorStop((x - x0) / W, colAt(x));
    gr.addColorStop(1, colAt(x0 + W));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, lay.h);
    g.globalCompositeOperation = 'source-over';
    return win;
  };

  // ---------------- frame ----------------
  RP.render = function (dt, player) {
    this.time += dt;
    const ctx = this.ctx, w = this.world, sim = this.sim;
    let camX = Math.round(this.cam.x), camY = Math.round(this.cam.y);
    if (this.shake > 0) { camX += Math.round((Math.random() - 0.5) * this.shake); camY += Math.round((Math.random() - 0.5) * this.shake); this.shake = Math.max(0, this.shake - dt * 20); }
    this.cx = camX; this.cy = camY;
    const sky = this.skyColors(camX);
    this.sky = sky;
    // sky: band colours are recomputed only when the sky colours change
    const bands = 18;
    if (this._skyKey !== sky.top + sky.hor) {
      this._skyKey = sky.top + sky.hor; this._bands = [];
      for (let i = 0; i < bands; i++) this._bands.push(U.mix(sky.top, sky.hor, i / (bands - 1)));
    }
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = this._bands[i];
      ctx.fillRect(0, Math.floor(i * LH / bands), LW, Math.ceil(LH / bands) + 1);
    }
    const night = 1 - (sky.L - 0.12) / 0.88;
    if (night > 0.05) {
      ctx.fillStyle = '#f4f0e0';
      for (const s of this.stars) {
        if (Math.sin(this.time * (1 + s[2] * 3) + s[2] * 20) > 0.92 - s[2] * 0.2) continue;
        ctx.globalAlpha = night * (0.4 + s[2] * 0.6) * (1 - sky.rain);
        ctx.fillRect(Math.floor(s[0]), Math.floor(s[1]), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    const ph = sim.cycle.phase();
    // the sun crosses the sky during the light half (0..0.5), the moon during the night half
    if (ph < 0.52 || ph > 0.98) {
      const a = ((ph > 0.98 ? ph - 1 : ph) + 0.02) / 0.54 * Math.PI;
      const sx = LW * 0.5 - Math.cos(a) * LW * 0.42, sy = LH * 0.62 - Math.sin(a) * LH * 0.5;
      ctx.fillStyle = U.rgba('#fff4d0', 0.25 * (1 - sky.rain)); disc(ctx, sx, sy, 9);
      ctx.fillStyle = U.mix('#fff4d0', '#ffb070', sky.du); disc(ctx, sx, sy, 6);
    }
    if (ph > 0.48) {
      const a = ((ph - 0.48) / 0.52) * Math.PI;
      const mx = LW * 0.5 - Math.cos(a) * LW * 0.4, my = LH * 0.6 - Math.sin(a) * LH * 0.48;
      ctx.fillStyle = U.rgba('#e8ecf4', 0.9 * (1 - sky.rain * 0.7)); disc(ctx, mx, my, 5);
      ctx.fillStyle = U.rgba('#b8c0d0', 0.9); ctx.fillRect(Math.round(mx) - 2, Math.round(my) - 1, 2, 2); ctx.fillRect(Math.round(mx) + 1, Math.round(my) + 2, 1, 1);
    }
    // parallax: each layer is drawn from a tinted window cached around the camera
    const surfPx = 76 * TILE, horQ = quantHex(sky.hor), nightQ = Math.round(night * 16) / 16;
    for (let L = 0; L < 3; L++) {
      const lay = this.layers[L];
      const sx = Math.round(camX * lay.f), by = Math.round((surfPx - camY) * (lay.f * 0.6) + LH * (0.78 - L * 0.04));
      if (by - lay.h > LH) continue;
      const win = this.layerWindow(lay, L, sx, horQ, nightQ);
      ctx.drawImage(win.cv, sx - win.x0, 0, LW, lay.h, 0, by - lay.h, LW, lay.h);
      if (by < LH) ctx.drawImage(win.cv, sx - win.x0, lay.h - 1, LW, 1, 0, by, LW, LH - by); // solid ground below the skyline
    }
    // tiles
    const cx0 = Math.floor(camX / CPX), cx1 = Math.floor((camX + LW) / CPX), cy0 = Math.floor(camY / CPX), cy1 = Math.floor((camY + LH) / CPX);
    const vis = [];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= WM.WORLD_W || cy * CH >= WM.WORLD_H) continue;
      const ch = this.chunk(cx, cy);
      vis.push(ch);
      ctx.drawImage(ch.cv, cx * CPX - camX, cy * CPX - camY);
    }
    this.visChunks = vis;
    // pipes glow handled in chunk; plants
    this.drawPlants(ctx, camX, camY);
    // creatures: corpses, then living, player last
    const cs = sim.creatures;
    for (const c of cs) if (c.dead && c.body && this.onScreen(c)) c.body.draw(ctx, c, camX, camY);
    for (const c of cs) if (!c.dead && c.body && c !== player && this.onScreen(c)) { c.body.draw(ctx, c, camX, camY); this.creatureFx(ctx, c, camX, camY); }
    if (player && !player.dead && player.body) { player.body.draw(ctx, player, camX, camY); this.creatureFx(ctx, player, camX, camY); }
    // swaying foreground vegetation
    this.drawDyn(ctx, camX, camY);
    // water
    this.drawWater(ctx, camX, camY);
    // particles
    this.updateParticles(dt, camX, camY, player);
    this.drawParticles(ctx, camX, camY);
    if (this.extraDraw) this.extraDraw();
    // darkness & light
    this.drawLight(ctx, camX, camY, player, sky, dt);
    if (this.flash > 0) { ctx.fillStyle = U.rgba('#ffffff', this.flash); ctx.fillRect(0, 0, LW, LH); this.flash = Math.max(0, this.flash - dt * 2); }
    // blit
    const g = this.canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(this.lo, 0, 0, LW, LH, this.ox || 0, this.oy || 0, LW * this.scale, LH * this.scale);
  };
  RP.onScreen = function (c) { return c.x > this.cx - 60 && c.x < this.cx + LW + 60 && c.y > this.cy - 60 && c.y < this.cy + LH + 60; };

  RP.creatureFx = function (ctx, c, ox, oy) {
    if (c.sleeping && Math.floor(this.time * 1.2 + c.id) % 3 === 0) {
      const k = (this.time * 1.2 + c.id) % 1;
      ctx.fillStyle = U.rgba('#f0f0e0', 0.8 * (1 - k));
      const zx = Math.round(c.x - ox + c.facing * 3 + k * 4), zy = Math.round(c.y - oy - c.h / 2 - 3 - k * 8);
      ctx.fillRect(zx, zy, 3, 1); ctx.fillRect(zx + 1, zy + 1, 1, 1); ctx.fillRect(zx, zy + 2, 3, 1);
    }
    if (c.callFx > 0) {
      c.callFx -= 1 / 60;
      const r = (1 - c.callFx) * 10 + 3;
      ctx.fillStyle = U.rgba('#f8f0d8', c.callFx);
      const hx = c.body ? c.body.pts[0].x : c.x, hy = c.body ? c.body.pts[0].y : c.y;
      for (let a = -0.7; a <= 0.7; a += 0.35) ctx.fillRect(Math.round(hx - ox + c.facing * r * Math.cos(a)), Math.round(hy - oy + r * Math.sin(a)), 1, 1);
    }
    if (c.state === 'court' && Math.random() < 0.05) this.particles.push({ x: c.x, y: c.y - c.h / 2, vx: 0, vy: -10, life: 1, max: 1, c: c.sp.colors.accent, type: 'spark' });
    if (c.curled && c.sp.spikes) { /* drawn by body */ }
  };

  RP.drawPlants = function (ctx, ox, oy) {
    const w = this.world, t = this.time;
    const list = w.plantsNear(ox + LW / 2, LW / 2 + 40);
    for (const p of list) {
      const x = Math.round(p.x - ox), y = Math.round(p.y - oy);
      if (x < -20 || x > LW + 20 || y < -30 || y > LH + 30) continue;
      const pal = WM.BIOMES[p.biome].pal, f = p.food;
      switch (p.type) {
        case 'berry':
          ctx.fillStyle = U.shade(pal.leaf, -0.3); disc(ctx, x, y - 3, 3.4);
          ctx.fillStyle = pal.leaf; disc(ctx, x - 1, y - 4, 2.4);
          ctx.fillStyle = '#c03a5a'; for (let i = 0; i < f; i++) ctx.fillRect(x - 3 + ((i * 5) % 7), y - 5 + ((i * 3) % 4), 1, 1);
          ctx.fillStyle = '#ff8aa0'; if (f > 1) ctx.fillRect(x + 1, y - 5, 1, 1);
          break;
        case 'reedseed':
          for (let i = -1; i <= 1; i++) {
            const sw = Math.round(Math.sin(t * 1.5 + p.x * 0.1 + i) * 1);
            ctx.fillStyle = U.shade(pal.deco, -0.15); ctx.fillRect(x + i * 2, y - 7, 1, 7);
            if (i + 1 < f) { ctx.fillStyle = '#c8a860'; ctx.fillRect(x + i * 2 + sw, y - 9, 1, 3); }
          }
          break;
        case 'algae':
          for (let i = -1; i <= 1; i++) {
            ctx.fillStyle = i === 0 ? '#5fbf8f' : '#3f9f7f';
            for (let k = 0; k < 6; k++) ctx.fillRect(x + i * 2 + Math.round(Math.sin(t * 2 + k * 0.6 + i) * (k / 4)), y - k - 1, 1, 1);
          }
          ctx.fillStyle = '#c8f0a0'; for (let i = 0; i < f; i++) ctx.fillRect(x - 2 + i * 1.5 | 0, y - 4 - (i % 2) * 2, 1, 1);
          break;
        case 'bulb': {
          const sw = Math.round(Math.sin(t + p.x) * 1);
          ctx.fillStyle = U.shade(pal.vine, -0.2); line(ctx, x, y, x + sw, y + 4, 1);
          ctx.fillStyle = f > 0 ? pal.glow : U.shade(pal.glow, -0.6); disc(ctx, x + sw, y + 6, 1 + f * 0.5);
          ctx.fillStyle = '#ffffff'; if (f > 0) ctx.fillRect(x + sw - 1, y + 5, 1, 1);
          break;
        }
        case 'pod':
          ctx.fillStyle = U.shade(pal.plat, -0.2); ctx.fillRect(x, y, 1, 3);
          for (let i = 0; i < Math.max(1, f); i++) { ctx.fillStyle = f > 0 ? '#d88a3a' : '#6a5a40'; ctx.fillRect(x - 2 + i * 2, y + 3 + (i % 2), 2, 3); }
          break;
        case 'fungus':
          ctx.fillStyle = U.shade(pal.deco, -0.4); ctx.fillRect(x - 3, y - 1, 7, 1);
          for (let i = 0; i < Math.max(1, f); i++) { ctx.fillStyle = f > 0 ? (i % 2 ? pal.deco : U.shade(pal.deco, 0.2)) : U.shade(pal.deco, -0.5); ctx.fillRect(x - 3 + i * 2, y - 3 - (i % 2) * 2, 3, 2); }
          break;
        case 'lichen':
          for (let i = 0; i < 4 + f; i++) { ctx.fillStyle = i % 2 ? '#d8883a' : '#7ab0a0'; ctx.fillRect(x - 4 + ((i * 3) % 9), y - 1 - (i % 3 === 0 ? 1 : 0), 2, 1); }
          break;
        case 'ashroot':
          ctx.fillStyle = '#7a8a6a';
          line(ctx, x, y, x - 3, y - 5, 1); line(ctx, x, y, x + 3, y - 6, 1); line(ctx, x, y, x, y - 7, 1);
          ctx.fillStyle = '#c84a3a'; for (let i = 0; i < f; i++) ctx.fillRect(x - 2 + i, y - 1, 1, 1);
          break;
        case 'swarm': case 'plankton':
          ctx.fillStyle = p.type === 'swarm' ? '#2a2620' : '#e8f8f0';
          for (let i = 0; i < f * 2; i++) {
            const a = t * (2 + (i % 3)) + i * 1.7;
            ctx.fillRect(Math.round(x + Math.cos(a) * (3 + (i % 4) * 2)), Math.round(y + Math.sin(a * 1.3) * 3), 1, 1);
          }
          break;
      }
    }
  };

  RP.drawDyn = function (ctx, ox, oy) {
    const t = this.time;
    const wind = this.sim.cycle.rain() * 1.5 + 0.5;
    for (const ch of this.visChunks) for (const d of ch.dyn) {
      const x = d.tx * TILE - ox, y = (d.ty + 1) * TILE - oy;
      if (x < -8 || x > LW + 8 || y < -20 || y > LH + 20) continue;
      if (d.type === D.GRASS) {
        for (let i = 0; i < 3; i++) {
          const hh = 2 + Math.floor(U.ihash(d.tx * 3 + i, d.ty, 8) * 4);
          const sw = Math.round(Math.sin(t * 1.8 + d.tx * 0.7 + i) * wind * (hh / 5));
          ctx.fillStyle = i === 1 ? d.pal.deco : U.shade(d.pal.top, -0.1);
          ctx.fillRect(x + 1 + i * 3, y - hh + 1, 1, hh - 1); ctx.fillRect(x + 1 + i * 3 + sw, y - hh, 1, 1);
        }
      } else if (d.type === D.REEDS) {
        for (let i = 0; i < 2; i++) {
          const hh = 8 + Math.floor(U.ihash(d.tx, d.ty + i, 8) * 8);
          const sw = Math.sin(t * 1.3 + d.tx + i) * wind * 1.4;
          ctx.fillStyle = U.shade(d.pal.deco, -0.1 - i * 0.1);
          line(ctx, x + 2 + i * 3, y, x + 2 + i * 3 + sw, y - hh, 1);
          ctx.fillStyle = '#7a5a3a'; ctx.fillRect(Math.round(x + 2 + i * 3 + sw), Math.round(y - hh), 1, 3);
        }
      } else if (d.type === D.KELP) {
        const hh = 6 + Math.floor(d.h * 18);
        ctx.fillStyle = U.mix(d.pal.deco, '#2a6a4a', 0.4);
        for (let k = 0; k < hh; k++) ctx.fillRect(Math.round(x + 3 + Math.sin(t * 1.2 + k * 0.4 + d.tx) * (k / 6)), y - k - 1, k % 4 === 0 ? 2 : 1, 1);
      }
    }
  };

  RP.drawWater = function (ctx, ox, oy) {
    const t = this.time;
    for (const ch of this.visChunks) for (const r of ch.water) {
      const x = r.x * TILE - ox, y = r.y * TILE - oy;
      if (x > LW || x + r.w * TILE < 0 || y > LH || y < -TILE) continue;
      const pal = WM.BIOMES[r.b].pal;
      const a = Math.min(0.8, 0.42 + r.depth * 0.025);
      ctx.fillStyle = U.rgba(pal.water, a);
      ctx.fillRect(x, y, r.w * TILE, TILE);
      if (r.surf) {
        ctx.fillStyle = U.rgba(U.shade(pal.water, 0.45), 0.85);
        for (let px = 0; px < r.w * TILE; px++) {
          const wx = r.x * TILE + px;
          const off = Math.round(Math.sin(wx * 0.18 + t * 2) * 0.8 + Math.sin(wx * 0.05 - t * 1.3) * 0.8);
          ctx.fillRect(x + px, y + 1 + off, 1, 1);
        }
        ctx.fillStyle = U.rgba('#ffffff', 0.18);
        for (let px = 0; px < r.w * TILE; px += 7) if (U.ihash(r.x * 8 + px, Math.floor(t * 2), 1) < 0.3) ctx.fillRect(x + px, y + 3, 2, 1);
      }
    }
  };

  // ---------------- particles & weather ----------------
  // Rain and ash are the heavy weather: they live in fixed typed-array pools (no objects per drop), stop at a
  // cached per-column "rain floor" (first tile that catches rain), and are drawn in one batch per colour.
  // The light particles (spores, leaves, fireflies, bubbles, bits) stay small objects, drawn grouped by colour.
  const WX_MAX = 320, SPL_MAX = 48;
  RP.initWeather = function () {
    const touch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.wxCap = touch ? 150 : 260;       // most drops on screen at full storm
    this.wx = { x: new Float32Array(WX_MAX), y: new Float32Array(WX_MAX), vx: new Float32Array(WX_MAX), vy: new Float32Array(WX_MAX), k: new Uint8Array(WX_MAX), n: 0 };
    this.spl = { x: new Float32Array(SPL_MAX), y: new Float32Array(SPL_MAX), t: new Float32Array(SPL_MAX), i: 0 };
    this.rainFloor = new Int32Array(WM.WORLD_W).fill(-1);
    this.slowT = 0;                       // adaptive: fewer drops when frames run long
  };
  // y (px) where rain stops in tile column tx: the first tile from the sky that is solid, a platform, water,
  // or has a back wall (caves, ruins). The world is static, so this is computed once per column.
  RP.rainFloorAt = function (tx) {
    if (tx < 0 || tx >= WM.WORLD_W) return 0;
    let f = this.rainFloor[tx];
    if (f < 0) {
      const w = this.world;
      let y = 0;
      for (; y < WM.WORLD_H; y++) { const t = w.get(tx, y); if (SOLID[t] || t === T.PLAT || t === T.WATER || w.getBg(tx, y) !== 0) break; }
      f = this.rainFloor[tx] = y * TILE;
    }
    return f;
  };
  RP.addP = function (p) { if (this.particles.length < 400) this.particles.push(p); };
  RP.burst = function (x, y, color, n, spd, type) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * (spd || 40);
      this.addP({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.4 + Math.random() * 0.5, max: 1, c: color, type: type || 'bit' });
    }
  };
  RP.updateWeather = function (dt, ox, oy, k, B, rain, cave) {
    const wx = this.wx, ash = B.weather === 'ash';
    // adaptive density: if frames are slow, thin the weather out (and recover when they are fast again)
    this.slowT = U.clamp(this.slowT + (dt > 1 / 40 ? dt : -dt * 0.5), 0, 3);
    const thin = 1 - this.slowT / 5;
    let want = 0;
    if (!cave) want = Math.round(this.wxCap * thin * (ash ? 0.35 + rain * 0.5 : rain > 0.05 ? rain * (k === 'thornwood' ? 0.6 : 1) : 0));
    const kind = ash ? 1 : 0;
    // update, compacting dead entries
    let j = 0;
    for (let i = 0; i < wx.n; i++) {
      let x = wx.x[i] + wx.vx[i] * dt, y = wx.y[i] + wx.vy[i] * dt;
      const kk = wx.k[i];
      let alive = y < oy + LH + 8 && x > ox - 40 && x < ox + LW + 40;
      if (alive && kk === 0) {
        const fl = this.rainFloorAt(Math.floor(x / TILE));
        if (y >= fl) {
          alive = false;
          if (fl > oy && fl < oy + LH && Math.random() < 0.3) { const s = this.spl, n = s.i++ % SPL_MAX; s.x[n] = x; s.y[n] = fl - 1; s.t[n] = 0.22; }
        }
      }
      if (alive && kk === 1) { wx.vy[i] += (Math.random() - 0.5) * 30 * dt; if (x > ox + LW + 6) alive = false; }
      if (alive && kk !== kind) alive = Math.random() > dt * 2; // fade out the other kind when crossing biomes
      if (!alive) continue;
      wx.x[j] = x; wx.y[j] = y; wx.vx[j] = wx.vx[i]; wx.vy[j] = wx.vy[i]; wx.k[j] = kk; j++;
    }
    wx.n = j;
    // spawn towards the wanted count (a few per frame)
    let spawn = Math.min(want - wx.n, ash ? 3 : 12);
    while (spawn-- > 0 && wx.n < WX_MAX) {
      const n = wx.n;
      if (ash) {
        wx.x[n] = ox - 4; wx.y[n] = oy + Math.random() * LH; wx.vx[n] = 60 + rain * 120 + Math.random() * 40; wx.vy[n] = Math.random() * 10 - 5; wx.k[n] = 1;
      } else {
        const x = ox + Math.random() * (LW + 60) - 30;
        if (this.rainFloorAt(Math.floor(x / TILE)) <= oy) continue; // no open sky above this column
        wx.x[n] = x; wx.y[n] = oy - 4 - Math.random() * 30; wx.vx[n] = -20 - rain * 40; wx.vy[n] = 300 + Math.random() * 80; wx.k[n] = 0;
      }
      wx.n++;
    }
    const s = this.spl;
    for (let i = 0; i < SPL_MAX; i++) if (s.t[i] > 0) s.t[i] -= dt;
  };
  RP.updateParticles = function (dt, ox, oy, player) {
    const w = this.world, cyc = this.sim.cycle, rain = cyc.rain();
    const b = w.biomeAtPx(ox + LW / 2), B = WM.BIOMES[b], k = B.key;
    const night = cyc.light() < 0.4;
    const cave = this.caveDark > 0.5;
    this.updateWeather(dt, ox, oy, k, B, rain, cave);
    if (!cave) {
      if (k === 'thornwood' && Math.random() < 0.05) this.addP({ x: ox + Math.random() * LW, y: oy - 4, vx: 6, vy: 14, life: 12, max: 12, c: B.pal.leaf, type: 'leaf' });
      if ((k === 'wetlands' || k === 'thornwood') && night && Math.random() < 0.08) this.addP({ x: ox + Math.random() * LW, y: oy + LH * (0.3 + Math.random() * 0.6), vx: 0, vy: 0, life: 6, max: 6, c: '#e8f870', type: 'firefly', ph: Math.random() * 6 });
    }
    if (k === 'fungal' && Math.random() < 0.25) this.addP({ x: ox + Math.random() * LW, y: oy + LH + 2, vx: 0, vy: -6 - Math.random() * 6, life: 14, max: 14, c: B.pal.glow, type: 'spore', ph: Math.random() * 6 });
    if (Math.random() < 0.3) {
      const x = ox + Math.random() * LW, y = oy + Math.random() * LH;
      if (w.waterPx(x, y) && w.waterPx(x, y - 8)) this.addP({ x, y, vx: 0, vy: -14, life: 3, max: 3, c: '#dff4ff', type: 'bubble', ph: Math.random() * 6 });
    }
    const ps = this.particles;
    let j = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      if (p.type === 'firefly') { p.ph += dt; p.x += Math.sin(p.ph * 1.3) * 10 * dt; p.y += Math.cos(p.ph) * 6 * dt; }
      else if (p.type === 'spore') { p.ph += dt; p.x += Math.sin(p.ph) * 5 * dt; p.y += p.vy * dt; }
      else if (p.type === 'leaf') { p.x += (p.vx + Math.sin(p.life * 2) * 12) * dt; p.y += p.vy * dt; if (w.solidPx(p.x, p.y)) p.life = Math.min(p.life, 1); }
      else if (p.type === 'bubble') { p.ph += dt * 4; p.x += Math.sin(p.ph) * 4 * dt; p.y += p.vy * dt; if (!w.waterPx(p.x, p.y)) p.life = 0; }
      else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 'bit') p.vy += 300 * dt; }
      if (p.life > 0) ps[j++] = p;
    }
    ps.length = j;
  };
  RP.drawParticles = function (ctx, ox, oy) {
    // heavy weather: one fillStyle per kind, no per-drop colour strings
    const wx = this.wx;
    if (wx.n) {
      ctx.fillStyle = 'rgba(200,216,232,0.55)';
      for (let i = 0; i < wx.n; i++) if (wx.k[i] === 0) ctx.fillRect((wx.x[i] - ox) | 0, (wx.y[i] - oy) | 0, 1, 4);
      ctx.fillStyle = 'rgba(200,184,160,0.5)';
      for (let i = 0; i < wx.n; i++) if (wx.k[i] === 1) ctx.fillRect((wx.x[i] - ox) | 0, (wx.y[i] - oy) | 0, 2, 1);
      const s = this.spl;
      ctx.fillStyle = 'rgba(216,232,240,0.7)';
      for (let i = 0; i < SPL_MAX; i++) if (s.t[i] > 0) {
        const x = (s.x[i] - ox) | 0, y = (s.y[i] - oy) | 0, d = s.t[i] > 0.11 ? 1 : 2;
        ctx.fillRect(x - d, y - (d === 1 ? 1 : 0), 1, 1); ctx.fillRect(x + d, y - (d === 1 ? 1 : 0), 1, 1);
      }
    }
    // light particles: alpha through globalAlpha, colour only set when it changes
    let last = '';
    for (const p of this.particles) {
      const x = Math.round(p.x - ox), y = Math.round(p.y - oy);
      if (x < -4 || x > LW + 4 || y < -8 || y > LH + 4) continue;
      const a = Math.min(1, p.life / p.max * 2);
      let al = a, w = 1;
      switch (p.type) {
        case 'firefly': al = (Math.sin(p.ph * 3) * 0.5 + 0.5) * a; break;
        case 'spore': al = 0.6 * a; break;
        case 'bubble': al = 0.6; break;
        case 'leaf': al = 1; w = 2; break;
      }
      if (al <= 0.02) continue;
      if (p.c !== last) { ctx.fillStyle = p.c; last = p.c; }
      ctx.globalAlpha = al;
      ctx.fillRect(x, y, w, 1);
    }
    ctx.globalAlpha = 1;
  };

  // ---------------- lighting ----------------
  // Light pools and coloured bloom are drawn from sprites made once (a radial falloff), not from gradients
  // created every frame.
  function lightSprite(color) {
    const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    if (color) { gr.addColorStop(0, U.rgba(color, 1)); gr.addColorStop(1, U.rgba(color, 0)); }
    else { gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return cv;
  }
  RP.drawLight = function (ctx, ox, oy, player, sky, dt) {
    const w = this.world;
    const depth = w.depthAt(ox + LW / 2, oy + LH / 2);
    const region = player ? w.regionAt(player.x, player.y) : 'surface';
    const target = Math.max(depth, region === 'ruin' ? 0.35 : 0) * 0.72 + (region === 'water' && player && player.y > (w.top[Math.floor(player.x / TILE)] + 8) * TILE ? 0.25 : 0);
    this.caveDark += (target - this.caveDark) * Math.min(1, dt * 1.5);
    const nightDark = (1 - (sky.L - 0.12) / 0.88) * 0.78;
    const base = Math.max(nightDark, this.caveDark), rainDim = sky.rain * 0.12;
    const amount = U.clamp(base + rainDim, 0, 0.92);
    if (amount < 0.02) return;
    // daytime rain only dims the scene: one translucent fill, no light pass
    if (base < 0.03) { ctx.fillStyle = U.rgba('#060a18', amount); ctx.fillRect(0, 0, LW, LH); return; }
    if (!this.lightCut) { this.lightCut = lightSprite(null); this.bloom = new Map(); }
    const d = this.dctx;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, LW, LH);
    d.fillStyle = U.rgba(this.caveDark > nightDark ? '#07060c' : '#060a18', amount);
    d.fillRect(0, 0, LW, LH);
    d.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const ch of this.visChunks) for (const l of ch.lights) lights.push(l);
    for (const p of w.plantsNear(ox + LW / 2, LW / 2 + 30)) if (p.glow && p.food > 0) lights.push({ x: p.x, y: p.y + 6, r: 16 + p.food * 4, c: WM.BIOMES[p.biome].pal.glow });
    for (const c of this.sim.creatures) if (c.sp.glow && !c.dead && this.onScreen(c)) lights.push({ x: c.x, y: c.y, r: 14 + c.sz * 4, c: c.sp.colors.glow });
    if (player && !player.dead) lights.push({ x: player.x, y: player.y, r: 46 + (player.sp.glow ? 30 : 0) + (player.glowBurst || 0) * 80, c: null });
    for (const l of lights) {
      const x = l.x - ox, y = l.y - oy;
      if (x < -l.r || x > LW + l.r || y < -l.r || y > LH + l.r) continue;
      d.drawImage(this.lightCut, x - l.r, y - l.r, l.r * 2, l.r * 2);
    }
    ctx.drawImage(this.dark, 0, 0);
    // coloured bloom
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, 0.22 * amount);
    for (const l of lights) {
      if (!l.c) continue;
      const x = l.x - ox, y = l.y - oy, r = l.r * 0.6;
      if (x < -r || x > LW + r || y < -r || y > LH + r) continue;
      let spr = this.bloom.get(l.c);
      if (!spr) { spr = lightSprite(l.c); this.bloom.set(l.c, spr); }
      ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  // ---------------- minimap ----------------
  RP.drawMap = function (cv, explored, player, dens) {
    const w = this.world, g = cv.getContext('2d');
    const W = w.W, H = w.H, VW = Math.min(W, 420);
    const px = player ? Math.floor(player.x / TILE) : W / 2;
    const x0 = U.clamp(Math.floor(px - VW / 2), 0, W - VW);
    cv.width = VW; cv.height = H;
    const img = g.createImageData(VW, H);
    const cw = Math.ceil(W / 4);
    for (let y = 0; y < H; y++) for (let vx = 0; vx < VW; vx++) {
      const x = x0 + vx, i = y * W + x, o = (y * VW + vx) * 4;
      if (!explored[Math.floor(y / 4) * cw + Math.floor(x / 4)]) { img.data[o] = 12; img.data[o + 1] = 13; img.data[o + 2] = 14; img.data[o + 3] = 255; continue; }
      const t = w.tiles[i], pal = WM.BIOMES[w.colBiome[x]].pal;
      let c;
      if (SOLID[t]) c = U.hexToRgb(pal.rock);
      else if (t === T.WATER) c = U.hexToRgb(pal.water);
      else if (t === T.PLAT || t === T.POLE || t === T.VINE || t === T.TRUNK) c = U.hexToRgb(pal.plat);
      else c = w.bg[i] ? U.hexToRgb(pal.bgwall) : U.hexToRgb(U.mix(WM.BIOMES[w.colBiome[x]].sky.dayTop, '#000000', 0.55));
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // biome borders and names
    g.font = '6px monospace'; g.textBaseline = 'top';
    for (let b = 0; b < WM.BIOMES.length; b++) {
      const bx = b * WM.BIOME_W - x0;
      if (bx > 0 && bx < VW) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(bx, 0, 1, H); }
      const cx = U.clamp(Math.max(bx, 0) + 3, 0, VW - 4);
      if (bx + WM.BIOME_W > 0 && bx < VW) { g.fillStyle = 'rgba(236,227,204,0.8)'; g.fillText(WM.BIOMES[b].name, cx, 3); }
    }
    if (dens) { g.fillStyle = '#ffe8a0'; for (const d of dens) g.fillRect(d.tx - x0 - 1, d.ty - 1, 3, 2); }
    if (player) { const tx = px - x0, ty = Math.floor(player.y / TILE); g.fillStyle = '#ff5a4a'; g.fillRect(tx - 2, ty - 2, 5, 5); g.fillStyle = '#fff'; g.fillRect(tx - 1, ty - 1, 3, 3); }
  };

  WM.Renderer = Renderer;
})(globalThis.WM = globalThis.WM || {});
