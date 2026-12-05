// A tiny pixel rasteriser on a Uint32 framebuffer, so every scale is drawn with crisp pixels.
(function (root) {
  const PR = root.PR = root.PR || {};

  const rgb = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  function hex(h, a = 255) {
    const n = parseInt(h.slice(1), 16);
    return rgb((n >> 16) & 255, (n >> 8) & 255, n & 255, a);
  }
  const R = (c) => c & 255, Gc = (c) => (c >> 8) & 255, B = (c) => (c >> 16) & 255;
  function mix(c1, c2, t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return rgb(R(c1) + (R(c2) - R(c1)) * t | 0, Gc(c1) + (Gc(c2) - Gc(c1)) * t | 0, B(c1) + (B(c2) - B(c1)) * t | 0);
  }
  function shade(c, f) { return rgb(Math.min(255, R(c) * f) | 0, Math.min(255, Gc(c) * f) | 0, Math.min(255, B(c) * f) | 0); }
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return rgb(f(h + 1 / 3) * 255 | 0, f(h) * 255 | 0, f(h - 1 / 3) * 255 | 0);
  }

  class FB {
    constructor(w, h) { this.resize(w, h); }
    resize(w, h) {
      this.w = w; this.h = h;
      this.img = new ImageData(w, h);
      this.px = new Uint32Array(this.img.data.buffer);
    }
    clear(c) { this.px.fill(c); }
    set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
    blend(x, y, c, a) {
      x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
      const i = y * this.w + x; this.px[i] = a >= 1 ? c : mix(this.px[i], c, a);
    }
    rect(x, y, w, h, c) {
      const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(this.w, (x + w) | 0), y1 = Math.min(this.h, (y + h) | 0);
      for (let j = y0; j < y1; j++) this.px.fill(c, j * this.w + x0, j * this.w + x1);
    }
    rectA(x, y, w, h, c, a) {
      const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(this.w, (x + w) | 0), y1 = Math.min(this.h, (y + h) | 0);
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.px[j * this.w + i] = mix(this.px[j * this.w + i], c, a);
    }
    line(x0, y0, x1, y1, c, a = 1) {
      x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy, n = 0;
      for (;;) {
        if (a >= 1) this.set(x0, y0, c); else this.blend(x0, y0, c, a);
        if ((x0 === x1 && y0 === y1) || n++ > 4000) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
    thick(x0, y0, x1, y1, w, c) {
      if (w <= 1.2) return this.line(x0, y0, x1, y1, c);
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len));
      for (let k = 0; k <= n; k++) { const t = k / n; this.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w / 2, c); }
    }
    disc(cx, cy, r, c) {
      if (r < 0.75) { this.set(cx, cy, c); return; }
      const r2 = r * r, y0 = Math.floor(cy - r), y1 = Math.ceil(cy + r);
      for (let y = y0; y <= y1; y++) {
        const dy = y + 0.5 - cy, w = r2 - dy * dy; if (w < 0) continue;
        const s = Math.sqrt(w);
        const xa = Math.max(0, Math.round(cx - s)), xb = Math.min(this.w, Math.round(cx + s));
        if (y < 0 || y >= this.h || xb <= xa) continue;
        this.px.fill(c, y * this.w + xa, y * this.w + xb);
      }
    }
    discA(cx, cy, r, c, a) {
      const r2 = r * r;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r2) this.blend(x, y, c, a);
      }
    }
    ring(cx, cy, r, c) {
      const n = Math.max(8, Math.ceil(r * 6));
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; this.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r, c); }
    }
    // filled polygon (scanline, even–odd)
    poly(pts, c) {
      let y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(this.h - 1, Math.ceil(y1));
      const xs = [];
      for (let y = y0; y <= y1; y++) {
        xs.length = 0; const yc = y + 0.5;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const a = pts[i], b = pts[j];
          if ((a[1] > yc) !== (b[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(this.w, Math.round(xs[k + 1]));
          if (xb > xa) this.px.fill(c, y * this.w + xa, y * this.w + xb);
        }
      }
    }
    outlinePoly(pts, c) { for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) this.line(pts[j][0], pts[j][1], pts[i][0], pts[i][1], c); }
    // 3×5 pixel font for tiny labels
    text(str, x, y, c) {
      let cx = x | 0;
      for (const ch of String(str).toUpperCase()) {
        const g = FONT[ch];
        if (g) for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r] & (4 >> k)) this.set(cx + k, y + r, c);
        cx += 4;
      }
    }
  }
  // 3×5 glyphs: five rows, each a 3-bit mask (4 = left pixel).
  const FONT = {};
  ('A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 ' +
    'Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 075557 126227 261247 361216 455711 574616 ' +
    '634757 771222 875757 975716 .00002 -00700 +02720 :02020 /11244 %51245 (24442 )21112 °25200').split(' ').forEach((tok) => {
    FONT[tok[0]] = tok.slice(1).split('').map(Number);
  });
  FONT[' '] = [0, 0, 0, 0, 0];

  PR.pix = { FB, rgb, hex, mix, shade, hsl, R, G: Gc, B };
})(typeof window !== 'undefined' ? window : globalThis);
