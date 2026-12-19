// LIFE: An Emergent World — simulation core: physical constants, units, deterministic RNG.
// Classic script: registers on self.LIFE (worker / browser) or globalThis.LIFE (Node).
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});

  L.MODEL_VERSION = '1.0.0';

  // SI units throughout. Water, ice and vapour are column masses in kg/m² (1 kg/m² = 1 mm of liquid water).
  L.C = Object.freeze({
    SIGMA: 5.670374e-8,   // Stefan–Boltzmann, W m⁻² K⁻⁴
    LV: 2.501e6,          // latent heat of vaporisation, J/kg
    LF: 3.34e5,           // latent heat of fusion, J/kg
    CW: 4186,             // specific heat of liquid water, J kg⁻¹ K⁻¹
    CICE: 2100,           // specific heat of ice, J kg⁻¹ K⁻¹
    CP_AIR: 1004,         // specific heat of dry air at constant pressure, J kg⁻¹ K⁻¹
    RV: 461.5,            // gas constant of water vapour, J kg⁻¹ K⁻¹
    RGAS: 8.314462,       // universal gas constant, J mol⁻¹ K⁻¹
    T0: 273.15,           // melting point of water at 1 atm, K (also the energy reference temperature)
    DAY: 86400,           // Earth day, s (unit only; the planet's day is a parameter)
    AU: 1.495978707e11,   // m
    SOLAR: 1361,          // solar constant at 1 AU for L = 1 L☉, W/m²
    GRAV: 6.674e-11,      // gravitational constant
    MSUN: 1.989e30,       // kg
    RHO_W: 1000,          // kg/m³
    RHO_ICE: 917,         // kg/m³
  });

  // cyrb128: string → four 32-bit seeds.
  function hashSeed(str) {
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    str = String(str);
    for (let i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  }

  // sfc32: small, fast, 128-bit state; state is fully serialisable (getState / setState).
  class RNG {
    constructor(seed) {
      const s = Array.isArray(seed) ? seed : hashSeed(seed);
      this.a = s[0] | 0; this.b = s[1] | 0; this.c = s[2] | 0; this.d = s[3] | 0;
      if (!Array.isArray(seed)) for (let i = 0; i < 15; i++) this.u32();
    }
    u32() {
      let t = (this.a + this.b) | 0;
      this.a = this.b ^ (this.b >>> 9);
      this.b = (this.c + (this.c << 3)) | 0;
      this.c = (this.c << 21) | (this.c >>> 11);
      this.d = (this.d + 1) | 0;
      t = (t + this.d) | 0;
      this.c = (this.c + t) | 0;
      return t >>> 0;
    }
    next() { return this.u32() / 4294967296; }
    range(a, b) { return a + (b - a) * this.next(); }
    int(n) { return Math.floor(this.next() * n); }
    normal() {
      const u = 1 - this.next(), v = this.next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    getState() { return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0]; }
    setState(s) { this.a = s[0] | 0; this.b = s[1] | 0; this.c = s[2] | 0; this.d = s[3] | 0; }
  }

  L.hashSeed = hashSeed;
  L.RNG = RNG;
  L.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  L.smoothstep = (a, b, x) => { const t = L.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
})(typeof self !== 'undefined' ? self : globalThis);
