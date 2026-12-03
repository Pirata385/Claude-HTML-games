// Wildmire — seeded randomness, noise and small math/colour helpers.
// Every module attaches itself to the global WM namespace so the game runs from file:// and in Node tests.
(function (WM) {
  'use strict';

  function RNG(seed) {
    let s = seed >>> 0;
    const r = function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.range = (a, b) => a + r() * (b - a);
    r.int = (a, b) => Math.floor(a + r() * (b - a + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.chance = (p) => r() < p;
    r.sign = () => (r() < 0.5 ? -1 : 1);
    r.weighted = (obj) => {
      let tot = 0;
      for (const k in obj) tot += obj[k];
      let v = r() * tot;
      for (const k in obj) { v -= obj[k]; if (v <= 0) return k; }
      return Object.keys(obj)[0];
    };
    return r;
  }

  function ihash(x, y, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 0x27d4eb2d);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const sstep = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smoothstep = (a, b, x) => sstep(clamp((x - a) / (b - a), 0, 1));

  function noise1(x, seed) {
    const i = Math.floor(x), f = x - i;
    return lerp(ihash(i, 0, seed), ihash(i + 1, 0, seed), sstep(f));
  }
  function noise2(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const a = ihash(ix, iy, seed), b = ihash(ix + 1, iy, seed);
    const c = ihash(ix, iy + 1, seed), d = ihash(ix + 1, iy + 1, seed);
    const u = sstep(fx), v = sstep(fy);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm1(x, seed, oct) {
    oct = oct || 4;
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * noise1(x * f, seed + i * 101); n += a; a *= 0.5; f *= 2; }
    return s / n;
  }
  function fbm2(x, y, seed, oct) {
    oct = oct || 4;
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f, seed + i * 101); n += a; a *= 0.5; f *= 2; }
    return s / n;
  }
  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // ---- colour ----
  const rgbCache = new Map();
  function hexToRgb(hex) {
    let c = rgbCache.get(hex);
    if (c) return c;
    const h = hex.replace('#', '');
    c = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    rgbCache.set(hex, c);
    return c;
  }
  const to2 = (v) => { const s = Math.round(clamp(v, 0, 255)).toString(16); return s.length < 2 ? '0' + s : s; };
  const rgbToHex = (r, g, b) => '#' + to2(r) + to2(g) + to2(b);
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
  }
  function shade(hex, amt) { return amt < 0 ? mix(hex, '#000000', -amt) : mix(hex, '#ffffff', amt); }
  function rgba(hex, a) { const c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
  }

  WM.RNG = RNG;
  WM.U = { ihash, noise1, noise2, fbm1, fbm2, hashStr, lerp, clamp, sstep, smoothstep, hexToRgb, rgbToHex, mix, shade, rgba, hsl,
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay) };
})(globalThis.WM = globalThis.WM || {});
