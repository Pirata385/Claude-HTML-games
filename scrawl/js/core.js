// Scrawl — core utilities: the shared G namespace, seeded randomness, hashing,
// simplex noise, small math helpers and colour packing for ImageData.
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const G = (root.G = root.G || {});
  G.VERSION = 1;
  G.TAU = Math.PI * 2;

  // ---------- math ----------
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (t) => t * t * (3 - 2 * t);
  G.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  G.angDiff = (a, b) => {
    let d = (b - a) % G.TAU;
    if (d > Math.PI) d -= G.TAU;
    if (d < -Math.PI) d += G.TAU;
    return d;
  };
  G.wrapAng = (a) => G.angDiff(0, a);
  G.approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

  // ---------- hashing ----------
  function hash(x, y, s) {
    let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul((y | 0) + 0x3c6ef372, 0x165667b1) ^ Math.imul((s | 0) + 0x5bd1e995, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }
  G.hash = hash;
  G.hashf = (x, y, s) => hash(x, y, s) / 4294967296;
  G.strHash = (str) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  };

  // ---------- seeded RNG (mulberry32) ----------
  class RNG {
    constructor(seed) { this.s = seed >>> 0; }
    next() {
      this.s = (this.s + 0x6d2b79f5) >>> 0;
      let t = this.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(a, b) { return a + (b - a) * this.next(); }
    int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    chance(p) { return this.next() < p; }
    sign() { return this.next() < 0.5 ? -1 : 1; }
    gauss() {
      let u = 0, v = 0;
      while (u === 0) u = this.next();
      while (v === 0) v = this.next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(G.TAU * v);
    }
    // items: array of [value, weight]
    weighted(items) {
      let total = 0;
      for (const it of items) total += it[1];
      let r = this.next() * total;
      for (const it of items) { r -= it[1]; if (r <= 0) return it[0]; }
      return items[items.length - 1][0];
    }
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      return arr;
    }
  }
  G.RNG = RNG;
  G.rand = new RNG((Date.now() ^ 0x9e3779b9) >>> 0); // unseeded gameplay randomness

  // ---------- 2D simplex noise ----------
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  G.makeNoise = function (seed) {
    const rng = new RNG(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    rng.shuffle(p);
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    function n2(xin, yin) {
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s), j = Math.floor(yin + s);
      const t = (i + j) * G2;
      const x0 = xin - (i - t), y0 = yin - (j - t);
      const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
      const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;
      let n = 0;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 > 0) { const g = GRAD[perm[ii + perm[jj]] & 7]; t0 *= t0; n += t0 * t0 * (g[0] * x0 + g[1] * y0); }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 > 0) { const g = GRAD[perm[ii + i1 + perm[jj + j1]] & 7]; t1 *= t1; n += t1 * t1 * (g[0] * x1 + g[1] * y1); }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 > 0) { const g = GRAD[perm[ii + 1 + perm[jj + 1]] & 7]; t2 *= t2; n += t2 * t2 * (g[0] * x2 + g[1] * y2); }
      return G.clamp(70 * n, -1, 1);
    }
    function fbm(x, y, oct) {
      let a = 1, f = 1, s = 0, norm = 0;
      for (let o = 0; o < oct; o++) { s += a * n2(x * f, y * f); norm += a; a *= 0.5; f *= 2.03; }
      return s / norm;
    }
    return { n2, fbm };
  };

  // ---------- colours ----------
  // Packed for a Uint32Array view of ImageData on little-endian machines: 0xAABBGGRR.
  G.rgb = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
  G.hexRGB = (hex) => {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  G.hex32 = (hex, a = 255) => { const c = G.hexRGB(hex); return G.rgb(c[0], c[1], c[2], a); };
  G.u32r = (c) => c & 255;
  G.u32g = (c) => (c >>> 8) & 255;
  G.u32b = (c) => (c >>> 16) & 255;
  G.u32a = (c) => c >>> 24;
  G.shade32 = (c, f) => G.rgb(Math.min(255, G.u32r(c) * f), Math.min(255, G.u32g(c) * f), Math.min(255, G.u32b(c) * f), G.u32a(c));
  G.mix32 = (c1, c2, t) => G.rgb(
    G.lerp(G.u32r(c1), G.u32r(c2), t), G.lerp(G.u32g(c1), G.u32g(c2), t),
    G.lerp(G.u32b(c1), G.u32b(c2), t), G.lerp(G.u32a(c1), G.u32a(c2), t));
  G.css32 = (c) => 'rgb(' + G.u32r(c) + ',' + G.u32g(c) + ',' + G.u32b(c) + ')';
  G.rgbHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(G.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  // Creature pixels are stored as 0xFFRRGGBB numbers (0 = empty).
  G.px2u32 = (p) => G.rgb((p >>> 16) & 255, (p >>> 8) & 255, p & 255, 255);
  G.u32px = (c) => (0xff000000 | (G.u32r(c) << 16) | (G.u32g(c) << 8) | G.u32b(c)) >>> 0;
  G.pxHex = (p) => '#' + (p & 0xffffff).toString(16).padStart(6, '0');
  G.hexPx = (hex) => (0xff000000 | parseInt(hex.replace('#', ''), 16)) >>> 0;
  G.pxShade = (p, f) => {
    const r = Math.min(255, ((p >>> 16) & 255) * f) | 0, g = Math.min(255, ((p >>> 8) & 255) * f) | 0, b = Math.min(255, (p & 255) * f) | 0;
    return (0xff000000 | (r << 16) | (g << 8) | b) >>> 0;
  };

  // ---------- canvases (browser only) ----------
  G.hasDOM = typeof document !== 'undefined';
  G.makeCanvas = function (w, h) {
    if (!G.hasDOM) return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    return c;
  };
  // Builds a canvas from a 0xFFRRGGBB pixel array (or null outside the browser).
  G.pxCanvas = function (px, w, h, shade) {
    const c = G.makeCanvas(w, h);
    if (!c) return null;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const u = new Uint32Array(img.data.buffer);
    for (let i = 0; i < w * h; i++) { const p = px[i]; if (p) u[i] = G.px2u32(shade ? G.pxShade(p, shade) : p); }
    ctx.putImageData(img, 0, 0);
    return c;
  };

  // ---------- base64 + RLE ----------
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const B64I = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) B64I[B64.charCodeAt(i)] = i;
  G.b64enc = function (bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
      const n = (a << 16) | (b << 8) | c;
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
    }
    return s;
  };
  G.b64dec = function (s) {
    const clean = s.replace(/=+$/, '');
    const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
    let o = 0;
    for (let i = 0; i < clean.length; i += 4) {
      const n = (B64I[clean.charCodeAt(i)] << 18) | (B64I[clean.charCodeAt(i + 1)] << 12) |
        ((i + 2 < clean.length ? B64I[clean.charCodeAt(i + 2)] : 0) << 6) | (i + 3 < clean.length ? B64I[clean.charCodeAt(i + 3)] : 0);
      if (o < out.length) out[o++] = (n >> 16) & 255;
      if (o < out.length) out[o++] = (n >> 8) & 255;
      if (o < out.length) out[o++] = n & 255;
    }
    return out;
  };
  // Pairs of (value, run length 1-255), base64 encoded.
  G.rleEncode = function (arr) {
    const out = [];
    let i = 0;
    while (i < arr.length) {
      const v = arr[i];
      let n = 1;
      while (i + n < arr.length && arr[i + n] === v && n < 255) n++;
      out.push(v, n);
      i += n;
    }
    return G.b64enc(out);
  };
  G.rleDecode = function (str, len) {
    const bytes = G.b64dec(str);
    const out = new Uint8Array(len);
    let o = 0;
    for (let i = 0; i + 1 < bytes.length && o < len; i += 2) {
      const v = bytes[i];
      const n = bytes[i + 1];
      for (let k = 0; k < n && o < len; k++) out[o++] = v;
    }
    return out;
  };

  let uidN = 1;
  G.uid = () => uidN++;
  G.fmt = (n) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toString();
})();
