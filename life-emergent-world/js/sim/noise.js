// Seeded 3D gradient noise (improved Perlin) and fractal sums, used only by world generation.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (t, a, b) => a + t * (b - a);
  function grad(h, x, y, z) {
    h &= 15;
    const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  }
  class Noise3 {
    constructor(rng) {
      const p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) { const j = rng.int(i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
      this.perm = new Uint8Array(512);
      for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    }
    noise(x, y, z) {
      const P = this.perm;
      let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
      const u = fade(x), v = fade(y), w = fade(z);
      const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
      return lerp(w,
        lerp(v, lerp(u, grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z)), lerp(u, grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z))),
        lerp(v, lerp(u, grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1)), lerp(u, grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1))));
    }
    fbm(x, y, z, oct = 5, lac = 2, gain = 0.5) {
      let s = 0, a = 1, n = 0;
      for (let o = 0; o < oct; o++) { s += a * this.noise(x, y, z); n += a; a *= gain; x *= lac; y *= lac; z *= lac; }
      return s / n;
    }
    ridged(x, y, z, oct = 5) {
      let s = 0, a = 1, n = 0;
      for (let o = 0; o < oct; o++) { const r = 1 - Math.abs(this.noise(x, y, z)); s += a * r * r; n += a; a *= 0.5; x *= 2; y *= 2; z *= 2; }
      return s / n;
    }
  }
  L.Noise3 = Noise3;
})(typeof self !== 'undefined' ? self : globalThis);
