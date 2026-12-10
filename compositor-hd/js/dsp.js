/*
 * Compositor HD — deterministic DSP toolkit (HD.DSP).
 *
 * Everything the audio path needs that would otherwise call a transcendental function lives here,
 * written only with + - * / and Math.sqrt/floor/round/abs/min/max/fround/imul, which are exactly
 * rounded in IEEE-754 (and JS never fuses multiply-adds). The same input therefore gives the same
 * bits in every browser, which is what makes the rendered PCM identical everywhere.
 *
 * API (frozen, see DESIGN.md §3.6):
 *   M = {PI, TWO_PI, HALF_PI, LN2, LOG2E, sin, cos, tan, exp, exp2, log, log2, log10, pow, tanh}
 *   dbToGain(db), gainToDb(g) (floor -120), midiToHz(m) (fractional; HZ[128] table),
 *   softClip(x) = x(27+x^2)/(27+9x^2) (|x| >= 3 -> +-1), hardClip(x, t=1),
 *   makeNoise(seed) -> {next() in [-1,1), s} (xorshift32 13/17/5, seed 0 -> 0x9E3779B9),
 *   hash32(a, b, c) -> uint32,
 *   biquad(type, f, q, gainDb, sr) -> {b0,b1,b2,a1,a2} (RBJ cookbook, normalized by a0;
 *     y = b0 x + b1 x1 + b2 x2 - a1 y1 - a2 y2; types lp hp bp notch peak lowshelf highshelf allpass),
 *   biquadMag(c, f, sr) -> |H| at f,
 *   onePoleCoef(fc, sr) = 1 - e^(-2 pi fc/sr)  (y += c (x - y)),
 *   timeCoef(sec, sr)   = 1 - e^(-1/(sec sr))   (y += c (x - y); sec <= 0 -> 1),
 *   svfCoef(fc, q, sr, out?) -> {g, k, a1, a2, a3} (TPT state-variable filter, Simper form),
 *   FLUSH = 1e-20,
 *   SIN (Float64Array 4097, one cycle + guard), getTable(shape, hz, sr) -> Float32Array(2049)
 *     (band-limited single cycle, mip-mapped per octave, harmonics < 0.45 sr; shapes saw square tri
 *     pulse25 pulse12; ideal-shape Fourier amplitudes so every level has the same loudness),
 *   velAmp(v) = 0.15 + 0.85 v^1.5, clamp(x, lo, hi), TABLE_SIZE = 2048, BLOCK = 128, CTRL = 32.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.HD = root.HD || {}; root.HD.DSP = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ------------------------------------------------------------------------------------------------
  // Constants
  // ------------------------------------------------------------------------------------------------
  const PI = 3.141592653589793;
  const TWO_PI = 6.283185307179586;
  const HALF_PI = 1.5707963267948966;
  const INV_TWO_PI = 0.15915494309189535;
  const LN2 = 0.6931471805599453;
  const LOG2E = 1.4426950408889634;
  const LOG2_10 = 3.321928094887362;
  const SQRT2 = 1.4142135623730951;
  // Cody-Waite split of 2 pi: P1 has a 24-bit mantissa (k * P1 exact for |k| < 2^29).
  const P1 = 6.2831854820251465;
  const P2 = TWO_PI - P1;                 // exact (Sterbenz)
  const P3 = 2.4492935982947064e-16;      // 2 pi - TWO_PI
  const FLUSH = 1e-20;

  // ------------------------------------------------------------------------------------------------
  // M: transcendental functions from exactly-rounded operations only
  // ------------------------------------------------------------------------------------------------
  // sin on [-pi/2, pi/2]: odd Taylor polynomial up to x^15 (truncation < 7e-12).
  const S3 = -1 / 6, S5 = 1 / 120, S7 = -1 / 5040, S9 = 1 / 362880, S11 = -1 / 39916800,
    S13 = 1 / 6227020800, S15 = -1 / 1307674368000;
  function sinPoly(r) {
    const r2 = r * r;
    return r * (1 + r2 * (S3 + r2 * (S5 + r2 * (S7 + r2 * (S9 + r2 * (S11 + r2 * (S13 + r2 * S15)))))));
  }
  // Reduce x to (-pi, pi] with floor(x / 2pi) and a 3-part 2pi.
  function reduce(x) {
    const k = Math.floor(x * INV_TWO_PI);
    let r = ((x - k * P1) - k * P2) - k * P3;
    if (r > PI) r -= TWO_PI;
    else if (r <= -PI) r += TWO_PI;
    return r;
  }
  function sin(x) {
    if (x !== x || x === Infinity || x === -Infinity) return NaN;
    let r = reduce(x);
    if (r > HALF_PI) r = PI - r;
    else if (r < -HALF_PI) r = -PI - r;
    return sinPoly(r);
  }
  function cos(x) {
    if (x !== x || x === Infinity || x === -Infinity) return NaN;
    const r = reduce(x);
    return sinPoly(HALF_PI - Math.abs(r));
  }
  function tan(x) { return sin(x) / cos(x); }

  // 2^n table for n in [-1074, 1023], built by exact doubling from the smallest subnormal.
  const POW2 = new Float64Array(2098);
  POW2[0] = 5e-324;
  for (let i = 1; i < 2098; i++) POW2[i] = POW2[i - 1] * 2;
  // 2^f for f in [0, 1): Taylor series of e^(f ln2), degree 13 (relative truncation < 1e-13).
  const EC = new Float64Array(14);
  EC[0] = 1;
  for (let k = 1; k < 14; k++) EC[k] = EC[k - 1] * LN2 / k;
  function exp2(x) {
    if (x !== x) return NaN;
    if (x >= 1024) return Infinity;
    if (x < -1075) return 0;
    const n = Math.floor(x);
    const f = x - n;
    const p = EC[0] + f * (EC[1] + f * (EC[2] + f * (EC[3] + f * (EC[4] + f * (EC[5] + f * (EC[6] +
      f * (EC[7] + f * (EC[8] + f * (EC[9] + f * (EC[10] + f * (EC[11] + f * (EC[12] + f * EC[13]))))))))))));
    if (n < -1074) return p * POW2[0] * 0.5;
    return p * POW2[n + 1074];
  }
  function exp(x) { return exp2(x * LOG2E); }

  const TWO_256 = POW2[256 + 1074], TWO_M256 = POW2[-256 + 1074];
  const TWO_32 = 4294967296, TWO_M32 = 1 / 4294967296;
  // log2: normalize m to [1, 2) with exact power-of-two scaling, fold to (sqrt(1/2), sqrt(2)],
  // then 2 atanh(s) with s = (m - 1) / (m + 1), series up to s^15.
  function log2(x) {
    if (x !== x || x < 0) return NaN;
    if (x === 0) return -Infinity;
    if (x === Infinity) return Infinity;
    let m = x, e = 0;
    if (m < 1) {
      while (m < TWO_M256) { m *= TWO_256; e -= 256; }
      while (m < TWO_M32) { m *= TWO_32; e -= 32; }
      while (m < 1) { m *= 2; e -= 1; }
    } else {
      while (m >= TWO_256) { m *= TWO_M256; e += 256; }
      while (m >= TWO_32) { m *= TWO_M32; e += 32; }
      while (m >= 2) { m *= 0.5; e += 1; }
    }
    if (m > SQRT2) { m *= 0.5; e += 1; }
    const s = (m - 1) / (m + 1), s2 = s * s;
    const at = s * (1 + s2 * (1 / 3 + s2 * (1 / 5 + s2 * (1 / 7 + s2 * (1 / 9 + s2 * (1 / 11 +
      s2 * (1 / 13 + s2 * (1 / 15))))))));
    return e + 2 * at * LOG2E;
  }
  function log(x) { return log2(x) * LN2; }
  function log10(x) { return log2(x) / LOG2_10; }
  function pow(a, b) {
    if (b === 0) return 1;
    if (a !== a || b !== b) return NaN;
    if (a === 1) return 1;
    if (a > 0) return exp2(b * log2(a));
    if (a === 0) return b > 0 ? 0 : Infinity;
    if (Math.floor(b) === b) {
      const r = exp2(b * log2(-a));
      return (b % 2 !== 0) ? -r : r;
    }
    return NaN;
  }
  function tanh(x) {
    if (x !== x) return NaN;
    if (x > 20) return 1;
    if (x < -20) return -1;
    const ax = x < 0 ? -x : x;
    if (ax < 0.01) {
      const x2 = x * x;
      return x * (1 + x2 * (-1 / 3 + x2 * (2 / 15 + x2 * (-17 / 315))));
    }
    const e = exp2(2 * x * LOG2E);
    return (e - 1) / (e + 1);
  }

  const M = Object.freeze({
    PI, TWO_PI, HALF_PI, LN2, LOG2E,
    sin, cos, tan, exp, exp2, log, log2, log10, pow, tanh
  });

  // ------------------------------------------------------------------------------------------------
  // Levels, pitch, shaping
  // ------------------------------------------------------------------------------------------------
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

  function dbToGain(db) {
    if (db !== db) return NaN;
    if (db === -Infinity) return 0;
    return exp2(db * (LOG2_10 / 20));
  }
  function gainToDb(g) {
    const a = g < 0 ? -g : g;
    if (!(a > 1e-6)) return -120;
    const db = log2(a) * (20 / LOG2_10);
    return db < -120 ? -120 : db;
  }

  const HZ = new Float64Array(128);
  for (let m = 0; m < 128; m++) HZ[m] = 440 * exp2((m - 69) / 12);
  function midiToHz(m) {
    if (m >= 0 && m <= 127 && Math.floor(m) === m) return HZ[m];
    return 440 * exp2((m - 69) / 12);
  }

  function softClip(x) {
    if (x <= -3) return -1;
    if (x >= 3) return 1;
    const x2 = x * x;
    return x * (27 + x2) / (27 + 9 * x2);
  }
  function hardClip(x, t) {
    const th = t === undefined ? 1 : t;
    return x > th ? th : x < -th ? -th : x;
  }

  function velAmp(v) {
    const x = v < 0 ? 0 : v > 1 ? 1 : (v === v ? v : 0);
    return 0.15 + 0.85 * x * Math.sqrt(x);
  }

  // ------------------------------------------------------------------------------------------------
  // Noise and hashing
  // ------------------------------------------------------------------------------------------------
  const INV_2_31 = 1 / 2147483648;
  function makeNoise(seed) {
    let s = seed | 0;
    if (s === 0) s = 0x9E3779B9 | 0;
    return {
      next() {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        return s * INV_2_31;
      },
      get s() { return s; }
    };
  }

  function fmix(h) {
    h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B);
    h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35);
    h ^= h >>> 16;
    return h;
  }
  function hash32(a, b, c) {
    let h = fmix(((a | 0) + 0x9E3779B9) | 0);
    h = fmix(((h ^ (b | 0)) + 0x7F4A7C15) | 0);
    h = fmix(((h ^ (c | 0)) + 0x6A09E667) | 0);
    return h >>> 0;
  }

  // ------------------------------------------------------------------------------------------------
  // Filters
  // ------------------------------------------------------------------------------------------------
  const BQ_TYPES = { lp: 1, hp: 1, bp: 1, notch: 1, peak: 1, lowshelf: 1, highshelf: 1, allpass: 1 };
  function biquad(type, f, q, gainDb, sr) {
    if (!BQ_TYPES[type]) throw new Error('DSP.biquad: tipo desconhecido "' + type + '"');
    const fs = sr > 0 ? sr : 44100;
    const fc = clamp(f > 0 ? f : 1000, 1, 0.499 * fs);
    const Q = clamp(q > 0 ? q : 0.7071, 0.01, 100);
    const w0 = TWO_PI * fc / fs;
    const cw = cos(w0), sw = sin(w0);
    const alpha = sw / (2 * Q);
    const A = exp2((gainDb || 0) * (LOG2_10 / 40));
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
      case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'bp': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'notch': b0 = 1; b1 = -2 * cw; b2 = 1; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'allpass': b0 = 1 - alpha; b1 = -2 * cw; b2 = 1 + alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'peak':
        b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A;
        a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
      case 'lowshelf': {
        const sa = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) - (A - 1) * cw + sa); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - sa);
        a0 = (A + 1) + (A - 1) * cw + sa; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - sa; break;
      }
      default: { // highshelf
        const sa = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) + (A - 1) * cw + sa); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - sa);
        a0 = (A + 1) - (A - 1) * cw + sa; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - sa;
      }
    }
    const ia = 1 / a0;
    return { b0: b0 * ia, b1: b1 * ia, b2: b2 * ia, a1: a1 * ia, a2: a2 * ia };
  }
  function biquadMag(c, f, sr) {
    const w = TWO_PI * f / (sr > 0 ? sr : 44100);
    const c1 = cos(w), s1 = sin(w), c2 = cos(2 * w), s2 = sin(2 * w);
    const nr = c.b0 + c.b1 * c1 + c.b2 * c2, ni = -(c.b1 * s1 + c.b2 * s2);
    const dr = 1 + c.a1 * c1 + c.a2 * c2, di = -(c.a1 * s1 + c.a2 * s2);
    return Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di));
  }
  function onePoleCoef(fc, sr) {
    if (!(fc > 0)) return 0;
    const c = 1 - exp(-TWO_PI * fc / (sr > 0 ? sr : 44100));
    return c > 1 ? 1 : c;
  }
  function timeCoef(sec, sr) {
    if (!(sec > 0)) return 1;
    return 1 - exp(-1 / (sec * (sr > 0 ? sr : 44100)));
  }
  function svfCoef(fc, q, sr, out) {
    const fs = sr > 0 ? sr : 44100;
    const f = clamp(fc > 0 ? fc : 1000, 5, 0.49 * fs);
    const g = tan(PI * f / fs);
    const k = 1 / clamp(q > 0 ? q : 0.7071, 0.025, 100);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const o = out || {};
    o.g = g; o.k = k; o.a1 = a1; o.a2 = a2; o.a3 = a3;
    return o;
  }

  // ------------------------------------------------------------------------------------------------
  // Sine table and band-limited wavetables
  // ------------------------------------------------------------------------------------------------
  const SN = 4096;
  const SIN = new Float64Array(SN + 1);
  for (let i = 0; i <= 1024; i++) SIN[i] = i === 1024 ? 1 : sin(TWO_PI * i / SN);
  for (let i = 1; i < 1024; i++) SIN[2048 - i] = SIN[i];
  SIN[2048] = 0;
  for (let i = 1; i < 2048; i++) SIN[2048 + i] = -SIN[i];
  SIN[4096] = 0;

  const TABLE_SIZE = 2048;
  const MAX_H = 512;                       // table holds 2048 points: keep h/N <= 1/4 for clean reads
  const BASE_HZ = 8.175798915643707;       // MIDI 0: octave bins aligned to C
  const SHAPES = { saw: 1, square: 1, tri: 1, pulse25: 1, pulse12: 1 };
  const tableCache = new Map();

  function harmonicCount(hz, sr) {
    const fs = sr > 0 ? sr : 44100;
    const f = hz > BASE_HZ ? hz : BASE_HZ;
    const k = Math.floor(log2(f / BASE_HZ) + 1e-12);
    const top = BASE_HZ * exp2(k + 1);
    let H = Math.floor(0.45 * fs / top);
    if (H > MAX_H) H = MAX_H;
    if (H < 1) H = 1;
    return H;
  }

  function buildTable(shape, H) {
    const N = TABLE_SIZE;
    const acc = new Float64Array(N);
    const taperStart = H >= 8 ? 0.75 * H : H + 1;
    for (let h = 1; h <= H; h++) {
      let a = 0, b = 0;        // a: sine amplitude, b: cosine amplitude
      switch (shape) {
        case 'saw': a = ((h & 1) ? 2 : -2) / (PI * h); break;
        case 'square': a = (h & 1) ? 4 / (PI * h) : 0; break;
        case 'tri': a = (h & 1) ? ((((h - 1) >> 1) & 1) ? -8 : 8) / (PI * PI * h * h) : 0; break;
        default: {
          const d = shape === 'pulse25' ? 0.25 : 0.125;
          // Zero-mean pulse with the rising edge at phase 0: (4/(pi h)) sin(pi h d) cos(h (x - pi d)).
          const amp = 4 / (PI * h) * sin(PI * h * d);
          b = amp * cos(PI * h * d); a = amp * sin(PI * h * d);
        }
      }
      if (a === 0 && b === 0) continue;
      if (h > taperStart) {
        const x = (h - taperStart) / (H + 1 - taperStart);
        const t = 0.5 + 0.5 * cos(PI * x);
        a *= t; b *= t;
      }
      const step = 2 * h;           // SIN has 4096 points per cycle, the table 2048
      let is = 0, ic = 1024;
      for (let n = 0; n < N; n++) {
        acc[n] += a * SIN[is] + b * SIN[ic];
        is = (is + step) & 4095; ic = (ic + step) & 4095;
      }
    }
    const t = new Float32Array(N + 1);
    for (let n = 0; n < N; n++) t[n] = acc[n];
    t[N] = t[0];
    return t;
  }

  function getTable(shape, hz, sr) {
    if (!SHAPES[shape]) throw new Error('DSP.getTable: forma desconhecida "' + shape + '"');
    const H = harmonicCount(hz, sr);
    const key = shape + ':' + H;
    let t = tableCache.get(key);
    if (!t) { t = buildTable(shape, H); tableCache.set(key, t); }
    return t;
  }

  return Object.freeze({
    M,
    FLUSH, TABLE_SIZE, BLOCK: 128, CTRL: 32, SR: 44100,
    clamp, dbToGain, gainToDb, HZ, midiToHz, softClip, hardClip, velAmp,
    makeNoise, hash32,
    biquad, biquadMag, onePoleCoef, timeCoef, svfCoef,
    SIN, getTable, harmonicCount
  });
});
