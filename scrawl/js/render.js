// Scrawl — rendering. The world is drawn one cell per pixel into a low-resolution
// canvas (ImageData), creatures and effects are drawn on top with the same pixel size,
// a quarter-resolution coloured light map darkens caves and lets lava, fire, crystals
// and magic glow, then everything is scaled up with nearest-neighbour filtering.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M, S = G.S;
  const STATE = G.STATE, PAL = G.PAL, GLOW = G.GLOW, LIGHT = G.LIGHT;

  // Darkened palette for the background walls behind caves and rooms.
  const BGP = new Uint32Array(256 * 4);
  for (let i = 0; i < 256 * 4; i++) if (PAL[i]) BGP[i] = G.shade32(G.mix32(PAL[i], G.rgb(40, 36, 48), 0.25), 0.42);

  function mix(a, b, t) {
    const it = 1 - t;
    return (0xff000000 | ((((b >>> 16) & 255) * t + ((a >>> 16) & 255) * it) << 16) |
      ((((b >>> 8) & 255) * t + ((a >>> 8) & 255) * it) << 8) | ((b & 255) * t + (a & 255) * it)) >>> 0;
  }

  class LightMap {
    constructor() { this.w = 0; this.h = 0; }
    resize(w, h) {
      this.w = w; this.h = h;
      const n = w * h;
      this.r = new Float32Array(n); this.g = new Float32Array(n); this.b = new Float32Array(n);
      this.er = new Float32Array(n); this.eg = new Float32Array(n); this.eb = new Float32Array(n);
      this.tr = new Float32Array(n); this.tg = new Float32Array(n); this.tb = new Float32Array(n);
    }
    // Light emitted at low-res pixel (sx, sy).
    addPoint(sx, sy, col, k) {
      const lx = sx >> 2, ly = sy >> 2;
      if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return;
      const i = ly * this.w + lx;
      this.er[i] += ((col & 255) / 255) * k;
      this.eg[i] += (((col >>> 8) & 255) / 255) * k;
      this.eb[i] += (((col >>> 16) & 255) / 255) * k;
    }
    // A soft round light of radius rad (low-res pixels), added after blurring.
    addRadial(sx, sy, rad, col, k) {
      const cx = sx / 4, cy = sy / 4, rr = rad / 4;
      const x0 = Math.max(0, Math.floor(cx - rr)), x1 = Math.min(this.w - 1, Math.ceil(cx + rr));
      const y0 = Math.max(0, Math.floor(cy - rr)), y1 = Math.min(this.h - 1, Math.ceil(cy + rr));
      const cr = (col & 255) / 255, cg = ((col >>> 8) & 255) / 255, cb = ((col >>> 16) & 255) / 255;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rr;
        if (d >= 1) continue;
        const f = (1 - d) * (1 - d) * k;
        const i = y * this.w + x;
        this.r[i] += cr * f; this.g[i] += cg * f; this.b[i] += cb * f;
      }
    }
    blurEmissive(passes) {
      const w = this.w, h = this.h;
      for (let p = 0; p < passes; p++) {
        for (const [src, tmp] of [[this.er, this.tr], [this.eg, this.tg], [this.eb, this.tb]]) {
          for (let y = 0; y < h; y++) {
            const o = y * w;
            for (let x = 0; x < w; x++) {
              const a = x > 0 ? src[o + x - 1] : 0, c = x < w - 1 ? src[o + x + 1] : 0;
              tmp[o + x] = (a + src[o + x] * 2 + c) * 0.25;
            }
          }
          for (let y = 0; y < h; y++) {
            const o = y * w;
            for (let x = 0; x < w; x++) {
              const a = y > 0 ? tmp[o - w + x] : 0, c = y < h - 1 ? tmp[o + w + x] : 0;
              src[o + x] = (a + tmp[o + x] * 2 + c) * 0.25 * 1.18;
            }
          }
        }
      }
    }
  }
  G.LightMap = LightMap;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.low = G.makeCanvas(2, 2);
      this.lctx = this.low.getContext('2d');
      this.lightC = G.makeCanvas(2, 2);
      this.lightX = this.lightC.getContext('2d');
      this.bloomC = G.makeCanvas(2, 2);
      this.bloomX = this.bloomC.getContext('2d');
      this.light = new LightMap();
      this.scale = 2;
      this.userScale = 0; // 0 = automatic
      this.frame = 0;
      this.shake = 0;
      this.flash = 0;
      this.flashCol = '#fff';
    }
    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = window.innerWidth, H = window.innerHeight;
      this.dpr = dpr;
      this.cssW = W; this.cssH = H;
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
      let s = this.userScale || (W * H > 1900 * 1000 ? 3 : 2);
      if (!this.userScale && Math.min(W, H) < 500) s = 2;
      this.scale = s;
      this.px = s * dpr; // device pixels per world cell
      this.vw = Math.ceil(W / s) + 2;
      this.vh = Math.ceil(H / s) + 2;
      this.low.width = this.vw; this.low.height = this.vh;
      this.img = this.lctx.createImageData(this.vw, this.vh);
      this.buf = new Uint32Array(this.img.data.buffer);
      this.lw = Math.ceil(this.vw / 4) + 1; this.lh = Math.ceil(this.vh / 4) + 1;
      this.light.resize(this.lw, this.lh);
      this.lightC.width = this.lw; this.lightC.height = this.lh;
      this.bloomC.width = this.lw; this.bloomC.height = this.lh;
      this.lightImg = this.lightX.createImageData(this.lw, this.lh);
      this.bloomImg = this.bloomX.createImageData(this.lw, this.lh);
      this.sky = new Uint32Array(this.vh);
    }
    // env: { skyTop, skyBot (u32), night 0..1, daylight 0..1, ambient [r,g,b], heaven }
    drawWorld(world, camX, camY, env) {
      const vw = this.vw, vh = this.vh, buf = this.buf, L = this.light;
      this.frame++;
      const fr = this.frame;
      for (let y = 0; y < vh; y++) this.sky[y] = mix(env.skyTop, env.skyBot, y / vh);
      const sky = this.sky;
      L.er.fill(0); L.eg.fill(0); L.eb.fill(0);
      const lw = L.w;
      const stars = env.night > 0.25;
      const cx0 = camX >> 6, cx1 = (camX + vw - 1) >> 6, cy0 = camY >> 6, cy1 = (camY + vh - 1) >> 6;
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const c = world.chunk(cx, cy);
          c.seen = fr;
          const mat = c.mat, sh = c.shade, bgA = c.bg;
          const bx = cx << 6, by = cy << 6;
          const lx0 = Math.max(0, camX - bx), lx1 = Math.min(63, camX + vw - 1 - bx);
          const ly0 = Math.max(0, camY - by), ly1 = Math.min(63, camY + vh - 1 - by);
          for (let ly = ly0; ly <= ly1; ly++) {
            const sy = by + ly - camY;
            const row = sy * vw;
            const skyC = sky[sy];
            const lrow = (sy >> 2) * lw;
            for (let lx = lx0; lx <= lx1; lx++) {
              const i = (ly << 6) | lx;
              const m = mat[i];
              const sx = bx + lx - camX;
              let col;
              if (m === 0) {
                const b = bgA[i];
                if (b) col = BGP[b * 4 + sh[i]];
                else {
                  col = skyC;
                  if (stars) {
                    const wx = bx + lx, wy = by + ly;
                    if (((Math.imul(wx, 73856093) ^ Math.imul(wy, 19349663)) & 2047) === 0) col = mix(col, 0xffffffff, env.night * (0.5 + 0.5 * Math.sin(fr * 0.05 + wx)));
                  }
                }
              } else {
                const st = STATE[m];
                if (st === S.SOLID || st === S.POWDER) col = PAL[m * 4 + sh[i]];
                else {
                  const b = bgA[i];
                  const back = b ? BGP[b * 4 + sh[i]] : skyC;
                  if (st === S.LIQUID) {
                    if (m === M.LAVA || m === M.ECTO || m === M.ACID) col = PAL[m * 4 + ((sh[i] + ((fr + lx * 3 + ly * 5) >> 4)) & 3)];
                    else col = mix(PAL[m * 4 + sh[i]], back, m === M.WATER ? 0.28 : 0.08);
                  } else if (st === S.GAS) col = mix(PAL[m * 4 + sh[i]], back, 0.55);
                  else col = PAL[m * 4 + ((sh[i] + (fr >> 2) + lx) & 3)];
                }
                const gl = GLOW[m];
                if (gl) {
                  const li = lrow + (sx >> 2), lc = LIGHT[m], k = gl / 255 / 16;
                  L.er[li] += (lc & 255) / 255 * k * 4;
                  L.eg[li] += ((lc >>> 8) & 255) / 255 * k * 4;
                  L.eb[li] += ((lc >>> 16) & 255) / 255 * k * 4;
                }
              }
              buf[row + sx] = col;
            }
          }
        }
      }
    }
    // Ambient light: sky light fades with depth below the surface.
    buildAmbient(gen, camX, camY, env) {
      const L = this.light, lw = L.w, lh = L.h;
      const [ar, ag, ab] = env.ambient;
      for (let lx = 0; lx < lw; lx++) {
        const wx = camX + lx * 4 + 2;
        const surf = gen.surfaceAt ? gen.surfaceAt(wx) : -1e9;
        for (let ly = 0; ly < lh; ly++) {
          const wy = camY + ly * 4 + 2;
          const depth = wy - surf;
          let a = env.heaven ? 1 : depth <= 0 ? 1 : Math.max(0, 1 - depth / 84) ** 1.6;
          a = a * env.daylight + (depth > 0 && !env.heaven ? 0.025 : env.night * 0.12 + 0.03);
          const i = ly * lw + lx;
          L.r[i] = ar * a; L.g[i] = ag * a; L.b[i] = ab * a;
        }
      }
    }
    applyLighting() {
      const L = this.light, n = L.w * L.h;
      L.blurEmissive(3);
      const d = this.lightImg.data, bd = this.bloomImg.data;
      for (let i = 0; i < n; i++) {
        const r = L.r[i] + L.er[i] * 1.6, g = L.g[i] + L.eg[i] * 1.6, b = L.b[i] + L.eb[i] * 1.6;
        const o = i * 4;
        d[o] = Math.min(255, r * 255); d[o + 1] = Math.min(255, g * 255); d[o + 2] = Math.min(255, b * 255); d[o + 3] = 255;
        bd[o] = Math.min(255, L.er[i] * 120); bd[o + 1] = Math.min(255, L.eg[i] * 120); bd[o + 2] = Math.min(255, L.eb[i] * 120); bd[o + 3] = 255;
      }
      this.lightX.putImageData(this.lightImg, 0, 0);
      this.bloomX.putImageData(this.bloomImg, 0, 0);
      const c = this.lctx;
      c.save();
      c.imageSmoothingEnabled = true;
      c.globalCompositeOperation = 'multiply';
      c.drawImage(this.lightC, 0, 0, this.lw * 4, this.lh * 4);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.55;
      c.drawImage(this.bloomC, 0, 0, this.lw * 4, this.lh * 4);
      c.restore();
    }
    putWorld() { this.lctx.putImageData(this.img, 0, 0); }
    // Scales the low canvas onto the screen; fx, fy are the camera's sub-cell offsets.
    present(fx, fy) {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      let ox = 0, oy = 0;
      if (this.shake > 0.1) { ox = (Math.random() - 0.5) * this.shake; oy = (Math.random() - 0.5) * this.shake; }
      ctx.drawImage(this.low, Math.round((-fx + ox) * this.px), Math.round((-fy + oy) * this.px), this.vw * this.px, this.vh * this.px);
      if (this.flash > 0.01) {
        ctx.globalAlpha = Math.min(1, this.flash);
        ctx.fillStyle = this.flashCol;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.globalAlpha = 1;
      }
    }
    decay(dt) {
      this.shake = Math.max(0, this.shake - dt * 30) * Math.pow(0.02, dt);
      this.flash = Math.max(0, this.flash - dt * 2.5);
    }
  }
  G.Renderer = Renderer;
  G.mixCol = mix;
  G.BGP = BGP;
})();
