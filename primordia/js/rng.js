// Seeded randomness and noise. Everything procedural in Primordia draws from here,
// so the same seed always rebuilds the same planet.
(function (root) {
  const PR = root.PR = root.PR || {};

  function hashString(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }

  // sfc32: small, fast, good statistical quality. State is 4 uint32 so it can be saved.
  class RNG {
    constructor(seed) {
      const s = typeof seed === 'number' ? seed >>> 0 : hashString(String(seed));
      this.a = s ^ 0x9e3779b9; this.b = Math.imul(s, 0x85ebca6b) >>> 0;
      this.c = (s + 0xc2b2ae35) >>> 0; this.d = 1;
      for (let i = 0; i < 16; i++) this.next();
    }
    next() {
      let { a, b, c, d } = this;
      const t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      this.a = a; this.b = b; this.c = c; this.d = d;
      return (t >>> 0) / 4294967296;
    }
    range(lo, hi) { return lo + (hi - lo) * this.next(); }
    int(lo, hi) { return lo + Math.floor((hi - lo + 1) * this.next()); }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    chance(p) { return this.next() < p; }
    normal() { // Box–Muller
      let u = 0; while (u === 0) u = this.next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.next());
    }
    // Poisson-distributed count (Knuth for small means, normal approximation above).
    poisson(mean) {
      if (mean <= 0) return 0;
      if (mean > 40) return Math.max(0, Math.round(mean + Math.sqrt(mean) * this.normal()));
      const L = Math.exp(-mean); let k = 0, p = 1;
      do { k++; p *= this.next(); } while (p > L);
      return k - 1;
    }
    state() { return [this.a, this.b, this.c, this.d]; }
    setState(s) { [this.a, this.b, this.c, this.d] = s; }
  }

  // 3D gradient noise (Perlin-style, improved). Sampled on the unit sphere so maps never seam.
  class Noise3 {
    constructor(seed) {
      const r = new RNG(seed);
      const p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
      this.perm = new Uint8Array(512);
      for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    }
    static fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    static grad(h, x, y, z) {
      const u = (h & 15) < 8 ? x : y;
      const v = (h & 15) < 4 ? y : ((h & 15) === 12 || (h & 15) === 14 ? x : z);
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    }
    noise(x, y, z) {
      const P = this.perm;
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
      x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
      const u = Noise3.fade(x), v = Noise3.fade(y), w = Noise3.fade(z);
      const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
      const g = Noise3.grad, l = (t, a, b) => a + t * (b - a);
      return l(w,
        l(v, l(u, g(P[AA], x, y, z), g(P[BA], x - 1, y, z)), l(u, g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z))),
        l(v, l(u, g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1)), l(u, g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1))));
    }
    fbm(x, y, z, oct = 5, lac = 2, gain = 0.5) {
      let a = 1, f = 1, s = 0, n = 0;
      for (let i = 0; i < oct; i++) { s += a * this.noise(x * f, y * f, z * f); n += a; a *= gain; f *= lac; }
      return s / n;
    }
  }

  // Integer hash -> [0,1). Used for stable per-object randomness (visual jitter etc.).
  function hash01(a, b = 0, c = 0) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  PR.RNG = RNG; PR.Noise3 = Noise3; PR.hashString = hashString; PR.hash01 = hash01;
  PR.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  PR.lerp = (a, b, t) => a + (b - a) * t;
})(typeof window !== 'undefined' ? window : globalThis);
