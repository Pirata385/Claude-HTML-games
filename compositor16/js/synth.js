/*
 * Compositor 16-bit — software synthesizer (C16.Synth).
 *
 * Renders a Song object (see the interface contract) offline to stereo PCM quantized to 16-bit steps,
 * in the spirit of the SNES S-DSP — 32 kHz, sample-based voices (procedural single-cycle "BRR-like"
 * wavetables, mip-mapped so they stay band-limited) read with 4-point Gaussian-like interpolation,
 * ADSR envelopes, pitch modulation, LFSR noise and an 8-tap FIR echo with feedback — blended with
 * Mega Drive YM2612-style 2-op FM colour.
 *
 * Engines:   WT  wavetable oscillators (pulse, saw, triangle, organ, strings, choir, pads, basses)
 *            FM  two parallel 2-operator stacks with operator feedback and index envelopes
 *            KS  Karplus-Strong plucked strings with a fractional (Catmull-Rom) delay read
 *            DR  synthesized drum pieces (pitch-swept sines, filtered noise, metallic square banks)
 *
 * Determinism: no Math.random / Date / performance.now. Every voice is a per-sample state machine
 * whose control updates happen every CB samples counted from the voice's own start, and the master
 * chain (echo, DC blocker, limiter) runs sample by sample. Chunk boundaries only decide when render()
 * yields to the event loop, so they never change a single output sample.
 *
 * API (see the contract):
 *   Synth.SAMPLE_RATE, Synth.INSTRUMENTS { key: { label, family } }
 *   Synth.renderSync(song, opts) -> RenderResult ; Synth.render(song, opts) -> Promise<RenderResult>
 *     opts: { sampleRate?, mutes?: { [channelId]: true }, onProgress?(0..1), tailSec? (2.0), cancel?: { cancelled } }
 *   RenderResult = { sampleRate, length, durationSec, left: Float32Array, right: Float32Array, peak,
 *                    loopStartSample, loopEndSample,        // null when song.loop is null
 *                    loopSeam }                             // see below; null when there is no loop
 *   Synth.toWAV(result) -> ArrayBuffer (the plain linear render; loopSeam is not applied)
 *   Synth.tickToSec(song, tick)
 *
 * result.loopSeam = { startSample, left: Float32Array, right: Float32Array } (startSample ===
 * loopStartSample, length <= 6 s and <= the loop length). It is the correction to add to the samples
 * at loopStartSample when playback jumps from loopEndSample back to loopStartSample: the linear render
 * carries the intro's release/echo tails there, while after a jump the tails of the loop's last bars
 * must sound. A loop player should play original[0, loopEnd) once and then repeat
 *   original[loopStart + k] + (k < loopSeam.length ? loopSeam[k] : 0),  k = 0 .. loopEnd - loopStart - 1
 * which makes every wrap seamless (exact up to tails older than ~6 s). Values are on the 16-bit grid.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.C16 = root.C16 || {}; root.C16.Synth = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ------------------------------------------------------------------------------------------------
  // Constants and shared lookup tables
  // ------------------------------------------------------------------------------------------------
  const SAMPLE_RATE = 32000;
  const CB = 32;                       // control block length in samples (1 ms at 32 kHz)
  const TN = 2048;                     // wavetable cycle length
  const SN = 4096, SMASK = SN - 1;     // sine table length (FM, LFOs, drum tones)
  const SOFF = SN * 256;               // offset keeping modulated phases positive before truncation
  const TWO_PI = 2 * Math.PI;
  const DEAD = 1e-4;                   // envelope level treated as silence
  const LN1000 = Math.log(1000);       // time constants below are "time to fall 60 dB"
  const MAX_SEMIS_UP = 48;
  const MASTER_GAIN = 1.0;
  const LIMIT_T = 0.8;                 // soft limiter threshold (linear below)
  const INV_2_31 = 1 / 2147483648;
  const TINY = 1e-25;                  // flush-to-zero threshold (denormals are very slow on x86)

  const SIN = new Float64Array(SN + 2);
  for (let i = 0; i < SN + 2; i++) SIN[i] = Math.sin(TWO_PI * i / SN);

  // 4-point Gaussian-like interpolation kernel (cubic B-spline weights, 512 fractional steps like the
  // SNES gaussian table). Smooth, always positive, sums to 1 — softens the very top a little.
  const GW = 512;
  const GT = new Float64Array(GW * 4);     // interleaved weights [w0 w1 w2 w3] per fractional step
  for (let k = 0; k < GW; k++) {
    const t = k / GW, t2 = t * t, t3 = t2 * t, u = 1 - t;
    GT[4 * k] = u * u * u / 6;
    GT[4 * k + 1] = (3 * t3 - 6 * t2 + 4) / 6;
    GT[4 * k + 2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
    GT[4 * k + 3] = t3 / 6;
  }

  // Scratch buffers for one control block (render is synchronous inside a block, so sharing is safe).
  const TMP0 = new Float64Array(CB), TMP1 = new Float64Array(CB);

  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function num(x, dflt) { return (typeof x === 'number' && isFinite(x)) ? x : dflt; }
  function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function perBlock(t60, fs) { return t60 > 0 ? Math.exp(-CB * LN1000 / (t60 * fs)) : 0; }
  function perSample(tau, fs) { return tau > 0 ? Math.exp(-1 / (tau * fs)) : 0; }

  // Deterministic 32-bit seed for a note (depends only on channel index, note index and a salt).
  function seedFor(ch, idx, salt) {
    let h = Math.imul(ch + 1, 0x9E3779B1) ^ Math.imul(idx + 7, 0x85EBCA77) ^ Math.imul(salt + 3, 0xC2B2AE3D);
    h = Math.imul(h ^ (h >>> 16), 0x7FEB352D);
    h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
    h ^= h >>> 16;
    return (h | 0) || 0x1234567;
  }

  // ------------------------------------------------------------------------------------------------
  // Procedural band-limited wavetables ("BRR-like samples"), mip-mapped by harmonic count
  // ------------------------------------------------------------------------------------------------
  const HMAX = 256;
  const LADDER = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 112,
    128, 160, 192, 224, 256];
  const GEN_SIN = new Float64Array(TN);
  for (let i = 0; i < TN; i++) GEN_SIN[i] = Math.sin(TWO_PI * i / TN);

  function pickH(fmax, fcut) {
    const h = Math.floor(fcut / Math.max(fmax, 1));
    let best = 1;
    for (let i = 0; i < LADDER.length; i++) if (LADDER[i] <= h) best = LADDER[i];
    return best;
  }

  // Harmonic spectra: s[h] sine terms, c[h] cosine terms.
  function makeSpectrum(shape) {
    const s = new Float64Array(HMAX + 1), c = new Float64Array(HMAX + 1);
    let h;
    switch (shape) {
      case 'p50': case 'p25': case 'p12': {
        const d = shape === 'p50' ? 0.5 : shape === 'p25' ? 0.25 : 0.125;
        for (h = 1; h <= HMAX; h++) c[h] = 4 / (Math.PI * h) * Math.sin(Math.PI * h * d);
        if (d === 0.5) for (h = 2; h <= HMAX; h += 2) c[h] = 0;
        break;
      }
      case 'saw':
        for (h = 1; h <= HMAX; h++) s[h] = (h & 1 ? 2 : -2) / (Math.PI * h);
        break;
      case 'str':      // slightly darker saw for the ensemble strings
        for (h = 1; h <= HMAX; h++) s[h] = (h & 1 ? 1 : -1) / Math.pow(h, 1.15);
        break;
      case 'tri':
        for (h = 1; h <= HMAX; h += 2) s[h] = (((h - 1) >> 1) & 1 ? -8 : 8) / (Math.PI * Math.PI * h * h);
        break;
      case 'warm':     // between triangle and saw, plus a soft triangle one octave up: round pad tone
        for (h = 1; h <= HMAX; h++) s[h] = 1 / Math.pow(h, 1.75);
        for (h = 1; 2 * h <= HMAX; h += 2) s[2 * h] += 0.22 * (((h - 1) >> 1) & 1 ? -1 : 1) / (h * h);
        break;
      case 'flute':
        s[1] = 1; s[2] = 0.14; s[3] = 0.075; s[4] = 0.03; s[5] = 0.012;
        break;
      case 'organ':    // drawbars 8' 4' 2 2/3' 2' 1 3/5' 1 1/3' 1' (harmonics 1 2 3 4 5 6 8)
        s[1] = 1; s[2] = 0.72; s[3] = 0.42; s[4] = 0.5; s[5] = 0.08; s[6] = 0.24; s[8] = 0.3;
        break;
      default:
        s[1] = 1;
    }
    let e = 0;
    for (h = 1; h <= HMAX; h++) e += (s[h] * s[h] + c[h] * c[h]) / 2;
    return { s, c, norm: 0.5 / Math.sqrt(e) };   // full-band RMS 0.5 for every shape
  }

  // Fixed pseudo-random harmonic phases (integer LCG, deterministic): same timbre, lower crest
  // factor for the formant-shaped choir spectrum.
  const RND_PHASE = new Float64Array(HMAX + 1);
  for (let h = 0, x = 12345; h <= HMAX; h++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; RND_PHASE[h] = x / 4294967296 * TWO_PI; }
  function scramble(s, c) {
    for (let h = 1; h <= HMAX; h++) {
      const a = Math.sqrt(s[h] * s[h] + c[h] * c[h]);
      s[h] = a * Math.cos(RND_PHASE[h]); c[h] = a * Math.sin(RND_PHASE[h]);
    }
  }

  function buildTable(s, c, H, norm) {
    const acc = new Float64Array(TN);
    const M = TN - 1;
    const top = H >= 6 ? 0.72 * H : H + 1;     // raised-cosine taper over the top harmonics (less Gibbs)
    for (let h = 1; h <= H; h++) {
      let a = s[h], b = c[h];
      if (a === 0 && b === 0) continue;
      let tp = 1;
      if (h > top) { const x = (h - top) / (H + 1 - top); tp = Math.cos(x * Math.PI / 2); tp *= tp; }
      a *= tp * norm; b *= tp * norm;
      let is = 0, ic = TN >> 2;
      for (let n = 0; n < TN; n++) {
        acc[n] += a * GEN_SIN[is] + b * GEN_SIN[ic];
        is = (is + h) & M; ic = (ic + h) & M;
      }
    }
    // Guarded layout for the 4-point read: t[j] = wave[j - 1].
    const t = new Float32Array(TN + 3);
    for (let j = 0; j < TN + 3; j++) t[j] = acc[(j - 1 + TN) & M];
    return t;
  }

  const specCache = new Map();
  const tableCache = new Map();
  function getTable(shape, H) {
    const key = shape + ':' + H;
    let t = tableCache.get(key);
    if (!t) {
      let sp = specCache.get(shape);
      if (!sp) { sp = makeSpectrum(shape); specCache.set(shape, sp); }
      t = buildTable(sp.s, sp.c, H, sp.norm);
      tableCache.set(key, t);
    }
    return t;
  }

  // Choir: harmonic amplitudes follow a fixed vocal-formant envelope ('oo'/'ah' blend), so the
  // table depends on the note's pitch (cached per MIDI note and harmonic count).
  const FORMANTS = [[560, 130, 1.0], [960, 150, 0.55], [2450, 240, 0.2], [3350, 300, 0.09]];
  function getChoirTable(midi, H) {
    const key = 'choir:' + midi + ':' + H;
    let t = tableCache.get(key);
    if (!t) {
      const f0 = midiFreq(midi);
      const s = new Float64Array(HMAX + 1), c = new Float64Array(HMAX + 1);
      let e = 0;
      for (let h = 1; h <= H; h++) {
        const f = h * f0;
        let g = 0.1;
        for (let k = 0; k < FORMANTS.length; k++) {
          const F = FORMANTS[k], x = (f - F[0]) / (F[1] * 0.5);
          g += F[2] / (1 + x * x);
        }
        s[h] = g / Math.sqrt(h);
        e += s[h] * s[h] / 2;
      }
      scramble(s, c);
      t = buildTable(s, c, H, 0.5 / Math.sqrt(e));
      tableCache.set(key, t);
    }
    return t;
  }

  // ------------------------------------------------------------------------------------------------
  // Instrument definitions
  // ------------------------------------------------------------------------------------------------
  const ENG_WT = 0, ENG_FM = 1, ENG_KS = 2, ENG_DR = 3;

  // Envelope fields: a = attack (s, linear), d = decay (s to fall 60 dB toward s), s = sustain level,
  // sd = sustain decay (s to fall 60 dB while held, 0 = none), r = release (s to fall 60 dB).
  const DEFS = {
    square50: { label: 'Pulso 50%', family: 'pulse', eng: ENG_WT, gain: 0.374,
      osc: [{ w: 'p50' }], fcut: 14000, a: 0.002, d: 0.4, s: 0.72, r: 0.07 },
    square25: { label: 'Pulso 25%', family: 'pulse', eng: ENG_WT, gain: 0.375,
      osc: [{ w: 'p25' }], fcut: 14000, a: 0.002, d: 0.4, s: 0.72, r: 0.07 },
    square12: { label: 'Pulso 12,5%', family: 'pulse', eng: ENG_WT, gain: 0.379,
      osc: [{ w: 'p12' }], fcut: 14000, a: 0.002, d: 0.4, s: 0.72, r: 0.07 },
    sawlead: { label: 'Serra', family: 'synth', eng: ENG_WT, gain: 0.405,
      osc: [{ w: 'saw', det: -7, g: 0.62 }, { w: 'saw', det: 7, g: 0.62, ph: 0.37 }], fcut: 11000,
      a: 0.004, d: 0.5, s: 0.8, r: 0.1 },
    fmlead: { label: 'Lead FM', family: 'fm', eng: ENG_FM, gain: 0.383, velIdx: 0.5, ks: 900,
      ops: [{ c: 1, m: 1, det: -2, i0: 2.4, i1: 1.35, tau: 0.18, fb: 0.55, amp: 0.85 },
        { c: 1, m: 3, det: 5, i0: 1.0, i1: 0.35, tau: 0.12, fb: 0, amp: 0.35 }],
      a: 0.003, d: 0.6, s: 0.8, r: 0.1 },
    brass: { label: 'Metais FM', family: 'fm', eng: ENG_FM, gain: 0.346, velIdx: 0.6, ks: 1000, idxEnv: 0.7,
      bend: -0.3, bendTau: 0.035,
      ops: [{ c: 1, m: 1, det: -3, i0: 0.4, i1: 2.3, tau: 0.07, fb: 0.3, amp: 0.8 },
        { c: 1, m: 1, det: 5, i0: 0.3, i1: 1.7, tau: 0.09, fb: 0, amp: 0.5 }],
      a: 0.035, d: 0.35, s: 0.85, r: 0.12 },
    flute: { label: 'Flauta', family: 'wind', eng: ENG_WT, gain: 0.334,
      osc: [{ w: 'flute' }], noise: { level: 0.07, chiff: 0.22, tau: 0.045, lp: 3200 },
      a: 0.04, d: 0.3, s: 0.85, r: 0.09 },
    strings: { label: 'Cordas', family: 'strings', eng: ENG_WT, gain: 0.324, stereo: true,
      osc: [{ w: 'str', det: -12, pan: -0.7, g: 0.6 }, { w: 'str', det: 1, pan: 0, g: 0.6, ph: 0.31 },
        { w: 'str', det: 12, pan: 0.7, g: 0.6, ph: 0.67 }], fcut: 7500,
      a: 0.16, d: 0.3, s: 1, r: 0.35 },
    choir: { label: 'Coral', family: 'choir', eng: ENG_WT, gain: 0.352, stereo: true,
      osc: [{ w: 'choir', det: -9, pan: -0.6, g: 0.6 }, { w: 'choir', det: 1, pan: 0.1, g: 0.6, ph: 0.29 },
        { w: 'choir', det: 9, pan: 0.6, g: 0.6, ph: 0.61 }], fcut: 6000,
      a: 0.22, d: 0.3, s: 1, r: 0.45 },
    organ: { label: 'Órgão', family: 'organ', eng: ENG_WT, gain: 0.28,
      osc: [{ w: 'organ' }], fcut: 12000, trem: { rate: 6.3, depth: 0.1 },
      a: 0.004, d: 0.1, s: 1, r: 0.06 },
    epiano: { label: 'Piano Elétrico', family: 'keys', eng: ENG_FM, gain: 0.371, velIdx: 0.7, ks: 700, idxEnv: 0.3,
      ops: [{ c: 1, m: 1, i0: 1.5, i1: 0.22, tau: 0.6, fb: 0, amp: 1 },
        { c: 1, m: 14, i0: 0.8, i1: 0, tau: 0.03, fb: 0, amp: 0.3, ampTau: 0.25 }],
      a: 0.002, d: 3.0, s: 0, r: 0.25 },
    bell: { label: 'Sinos', family: 'mallet', eng: ENG_FM, gain: 0.35, velIdx: 0.5, ks: 1000,
      ops: [{ c: 1, m: 1, i0: 1.3, i1: 0.12, tau: 0.25, fb: 0, amp: 1 },
        { c: 2.76, m: 3.5, i0: 0.8, i1: 0.05, tau: 0.08, fb: 0, amp: 0.4, ampTau: 0.45 }],
      a: 0.002, d: 3.5, s: 0, r: 1.0 },
    marimba: { label: 'Marimba', family: 'mallet', eng: ENG_FM, gain: 0.46, velIdx: 0.5, ks: 1200,
      ops: [{ c: 1, m: 4, i0: 1.6, i1: 0.03, tau: 0.02, fb: 0, amp: 1 },
        { c: 3.93, m: 1, i0: 0.3, i1: 0, tau: 0.01, fb: 0, amp: 0.35, ampTau: 0.07 }],
      a: 0.001, d: 0.9, s: 0, r: 0.08 },
    harp: { label: 'Harpa', family: 'pluck', eng: ENG_KS, gain: 0.5,
      ks: { b: 0.07, t60: 3.0, ref: 220, track: 0.5, bright: 0.5, pos: 0.17, noise: 0.15 },
      a: 0.001, d: 0, s: 1, sd: 6, r: 0.7 },
    guitar: { label: 'Guitarra Distorcida', family: 'guitar', eng: ENG_WT, gain: 0.208,
      osc: [{ w: 'saw', det: -6, g: 0.6 }, { w: 'saw', det: 6, g: 0.6, ph: 0.4 }, { w: 'p50', g: 0.3, ph: 0.15 }],
      fcut: 5000, drive: { pre: 5, pluck: 0.6, pluckTau: 0.3, lp1: 3600, lp2: 5200 },
      a: 0.003, d: 0.8, s: 0.75, r: 0.1 },
    pizzicato: { label: 'Pizzicato', family: 'pluck', eng: ENG_KS, gain: 0.75,
      ks: { b: 0.15, t60: 0.75, ref: 330, track: 0.3, bright: 0.4, pos: 0.22, noise: 0.25 },
      a: 0.001, d: 0, s: 1, sd: 0.9, r: 0.1 },
    pad: { label: 'Pad Suave', family: 'pad', eng: ENG_WT, gain: 0.473, stereo: true,
      osc: [{ w: 'warm', det: -8, pan: -0.6, g: 0.75 }, { w: 'warm', det: 8, pan: 0.6, g: 0.75, ph: 0.5 }], fcut: 4500,
      a: 0.35, d: 0.5, s: 1, r: 0.7 },
    fmbass: { label: 'Baixo FM', family: 'bass', eng: ENG_FM, gain: 0.327, velIdx: 0.6, ks: 600,
      ops: [{ c: 1, m: 1, i0: 4.5, i1: 1.1, tau: 0.035, fb: 0.35, amp: 0.85 },
        { c: 2, m: 1, i0: 1.5, i1: 0.2, tau: 0.05, fb: 0, amp: 0.3 }],
      a: 0.001, d: 0.9, s: 0.55, r: 0.06 },
    synthbass: { label: 'Baixo Sintetizado', family: 'bass', eng: ENG_WT, gain: 0.431,
      osc: [{ w: 'saw', g: 0.8 }, { w: 'p25', g: 0.45, ph: 0.2 }], fcut: 12000,
      svf: { base: 2.4, env: 11, tau: 0.1, q: 1.6 },
      a: 0.002, d: 0.5, s: 0.7, r: 0.05 },
    tribass: { label: 'Baixo Triangular', family: 'bass', eng: ENG_WT, gain: 0.284,
      osc: [{ w: 'tri' }], fcut: 6000, a: 0.003, d: 0.2, s: 1, r: 0.05 },
    acbass: { label: 'Baixo Acústico', family: 'bass', eng: ENG_KS, gain: 0.55,
      ks: { b: 0.25, t60: 1.8, ref: 110, track: 0.3, bright: 0.22, pos: 0.25, noise: 0.1 },
      a: 0.002, d: 0, s: 1, sd: 4, r: 0.14 },
    kit: { label: 'Bateria', family: 'drums', eng: ENG_DR, gain: 0.5, kit: 'kit' },
    kitRock: { label: 'Bateria Rock', family: 'drums', eng: ENG_DR, gain: 0.5, kit: 'kitRock' },
    kitSoft: { label: 'Bateria Suave', family: 'drums', eng: ENG_DR, gain: 0.5, kit: 'kitSoft' }
  };

  const INSTRUMENTS = {};
  Object.keys(DEFS).forEach(function (k) {
    INSTRUMENTS[k] = Object.freeze({ label: DEFS[k].label, family: DEFS[k].family });
  });
  Object.freeze(INSTRUMENTS);

  // ------------------------------------------------------------------------------------------------
  // Drum kits
  // ------------------------------------------------------------------------------------------------
  // Pieces
  const KICK = 0, SNARE = 1, STICK = 2, CLAP = 3, CHH = 4, PHH = 5, OHH = 6, CRASH = 7, RIDE = 8,
    TOM1 = 9, TOM2 = 10, TOM3 = 11, TOM4 = 12, TOM5 = 13, TOM6 = 14, COWBELL = 15, TAMB = 16;
  const N_PIECES = 17;

  // GM percussion number -> piece (explicit table, nearest entry for everything else).
  const GM_EXPLICIT = [
    [27, STICK], [28, SNARE], [29, CLAP], [30, CLAP], [31, STICK], [32, STICK], [33, STICK], [34, RIDE],
    [35, KICK], [36, KICK], [37, STICK], [38, SNARE], [39, CLAP], [40, SNARE], [41, TOM1], [42, CHH],
    [43, TOM2], [44, PHH], [45, TOM3], [46, OHH], [47, TOM4], [48, TOM5], [49, CRASH], [50, TOM6],
    [51, RIDE], [52, CRASH], [53, RIDE], [54, TAMB], [55, CRASH], [56, COWBELL], [57, CRASH], [58, TAMB],
    [59, RIDE], [60, TOM6], [61, TOM5], [62, TOM6], [63, TOM5], [64, TOM3], [65, TOM6], [66, TOM4],
    [67, COWBELL], [68, COWBELL], [69, TAMB], [70, PHH], [71, RIDE], [72, RIDE], [73, TAMB], [74, TAMB],
    [75, STICK], [76, STICK], [77, STICK], [78, TOM6], [79, TOM5], [80, CHH], [81, RIDE]
  ];
  const GM_MAP = new Int8Array(128);
  for (let n = 0; n < 128; n++) {
    let best = 0, bd = 1e9;
    for (let i = 0; i < GM_EXPLICIT.length; i++) {
      const d = Math.abs(GM_EXPLICIT[i][0] - n);
      if (d < bd) { bd = d; best = GM_EXPLICIT[i][1]; }
    }
    GM_MAP[n] = best;
  }
  function drumPiece(midi) { return GM_MAP[clamp(Math.round(midi), 0, 127)]; }

  const HAT_FREQS = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
  const COW_FREQS = [540, 800];
  const NM_LP = 0, NM_BP = 1, NM_HP = 2;

  // Piece parameters:
  //  (all tau values are e-folding time constants in seconds)
  //  t1: [fStart, fEnd, pitchTau, amp, ampTau]  pitch-swept sine     t2: [freq, amp, ampTau] fixed sine
  //  n: [mode, fc, q, amp, tau] filtered noise   click: [amp, tau] extra fast noise burst
  //  burst: [count, gapSec, amp, tau] repeated noise bursts (clap/tambourine), tail: noise tail delay (s)
  //  m: [freqScale, mode, fc, q, amp, tau, cow?] metallic square bank   mf: [amp, tau] fast metal part
  //  drive: soft saturation pre-gain, pan: offset inside the drum channel, g: piece gain
  function tom(base, g, tau, drive, pan) {
    return { g: g, pan: pan, t1: [base * 1.75, base, 0.05, 1, tau], n: [NM_LP, 2600, 0.7, 0.14, 0.03], drive: drive };
  }
  function makeKit(kind) {
    const P = [];
    if (kind === 'kitRock') {
      P[KICK] = { g: 1.15, t1: [215, 52, 0.032, 1, 0.15], n: [NM_BP, 3000, 1.0, 0, 0.003], click: [0.55, 0.004], drive: 1.9 };
      P[SNARE] = { g: 1.05, t1: [215, 168, 0.02, 0.6, 0.07], t2: [335, 0.28, 0.05], n: [NM_BP, 3000, 0.5, 1, 0.11], drive: 1.3 };
      P[STICK] = { g: 0.8, t1: [820, 780, 0.01, 0.45, 0.02], n: [NM_BP, 2300, 1.6, 0.6, 0.012] };
      P[CLAP] = { g: 0.95, n: [NM_BP, 1150, 1.2, 0.7, 0.075], burst: [3, 0.0095, 0.95, 0.0045], tail: 0.019 };
      P[CHH] = { g: 0.75, pan: 0.3, n: [NM_HP, 7800, 0.8, 0.38, 0.024], m: [1.05, NM_HP, 7200, 0.8, 0.38, 0.026] };
      P[PHH] = { g: 0.65, pan: 0.3, n: [NM_HP, 7000, 0.8, 0.26, 0.016], m: [1.05, NM_HP, 6500, 0.8, 0.26, 0.018] };
      P[OHH] = { g: 0.75, pan: 0.3, n: [NM_HP, 7200, 0.8, 0.32, 0.22], m: [1.05, NM_HP, 6800, 0.8, 0.32, 0.2] };
      P[CRASH] = { g: 0.95, pan: -0.35, atk: 0.002, n: [NM_HP, 3600, 0.7, 0.46, 0.65], m: [1.2, NM_HP, 4300, 0.7, 0.34, 0.5] };
      P[RIDE] = { g: 0.8, pan: 0.35, t1: [3150, 3150, 1, 0.1, 0.3], t2: [4710, 0.05, 0.2], n: [NM_HP, 6000, 0.7, 0.15, 0.32], m: [1.6, NM_HP, 5000, 0.7, 0.24, 0.38] };
      P[TOM1] = tom(72, 1, 0.2, 1.3, -0.45); P[TOM2] = tom(85, 1, 0.19, 1.3, -0.3); P[TOM3] = tom(98, 1, 0.18, 1.3, -0.15);
      P[TOM4] = tom(115, 1, 0.17, 1.3, 0.05); P[TOM5] = tom(132, 1, 0.16, 1.3, 0.2); P[TOM6] = tom(160, 1, 0.15, 1.3, 0.35);
      P[COWBELL] = { g: 0.7, pan: 0.2, m: [1, NM_BP, 1000, 1.4, 0.5, 0.1, 1], mf: [0.6, 0.012] };
      P[TAMB] = { g: 0.7, pan: -0.25, n: [NM_HP, 8000, 0.8, 0.22, 0.08], burst: [3, 0.013, 0.5, 0.01], m: [1.9, NM_HP, 9000, 0.8, 0.22, 0.085] };
    } else if (kind === 'kitSoft') {
      P[KICK] = { g: 0.9, t1: [112, 46, 0.026, 1, 0.11] };
      P[SNARE] = { g: 0.8, atk: 0.006, t1: [205, 182, 0.02, 0.16, 0.045], n: [NM_BP, 2700, 0.45, 0.75, 0.12] };
      P[STICK] = { g: 0.6, t1: [760, 730, 0.01, 0.4, 0.018], n: [NM_BP, 2000, 1.4, 0.45, 0.01] };
      P[CLAP] = { g: 0.7, n: [NM_BP, 1050, 1.1, 0.6, 0.065], burst: [3, 0.011, 0.8, 0.005], tail: 0.022 };
      P[CHH] = { g: 0.55, pan: 0.3, n: [NM_HP, 5800, 0.8, 0.34, 0.024], m: [0.95, NM_HP, 6200, 0.8, 0.14, 0.022] };
      P[PHH] = { g: 0.5, pan: 0.3, n: [NM_HP, 5500, 0.8, 0.26, 0.016], m: [0.95, NM_HP, 6000, 0.8, 0.1, 0.015] };
      P[OHH] = { g: 0.55, pan: 0.3, n: [NM_HP, 5600, 0.8, 0.3, 0.2], m: [0.95, NM_HP, 6000, 0.8, 0.12, 0.17] };
      P[CRASH] = { g: 0.65, pan: -0.35, atk: 0.004, n: [NM_HP, 3000, 0.7, 0.42, 0.7], m: [1.1, NM_HP, 4000, 0.7, 0.18, 0.55] };
      P[RIDE] = { g: 0.6, pan: 0.35, t1: [3000, 3000, 1, 0.08, 0.28], n: [NM_HP, 5200, 0.7, 0.16, 0.32], m: [1.5, NM_HP, 4800, 0.7, 0.14, 0.36] };
      P[TOM1] = tom(88, 0.75, 0.15, 0, -0.45); P[TOM2] = tom(100, 0.75, 0.145, 0, -0.3); P[TOM3] = tom(114, 0.75, 0.14, 0, -0.15);
      P[TOM4] = tom(132, 0.75, 0.135, 0, 0.05); P[TOM5] = tom(150, 0.75, 0.13, 0, 0.2); P[TOM6] = tom(178, 0.75, 0.12, 0, 0.35);
      P[COWBELL] = { g: 0.5, pan: 0.2, m: [1, NM_BP, 950, 1.4, 0.5, 0.09, 1], mf: [0.5, 0.012] };
      P[TAMB] = { g: 0.55, pan: -0.25, n: [NM_HP, 7000, 0.8, 0.22, 0.08], burst: [3, 0.014, 0.45, 0.012], m: [1.8, NM_HP, 8500, 0.8, 0.14, 0.08] };
    } else {
      P[KICK] = { g: 1, t1: [150, 48, 0.03, 1, 0.13], n: [NM_BP, 2800, 1.0, 0, 0.003], click: [0.35, 0.003] };
      P[SNARE] = { g: 0.95, t1: [230, 175, 0.016, 0.5, 0.06], t2: [345, 0.24, 0.045], n: [NM_BP, 3500, 0.5, 0.85, 0.09] };
      P[STICK] = { g: 0.75, t1: [800, 760, 0.01, 0.45, 0.02], n: [NM_BP, 2300, 1.6, 0.6, 0.012] };
      P[CLAP] = { g: 0.9, n: [NM_BP, 1150, 1.2, 0.7, 0.07], burst: [3, 0.0095, 0.9, 0.004], tail: 0.019 };
      P[CHH] = { g: 0.7, pan: 0.3, n: [NM_HP, 7400, 0.8, 0.36, 0.022], m: [1, NM_HP, 7000, 0.8, 0.34, 0.024] };
      P[PHH] = { g: 0.6, pan: 0.3, n: [NM_HP, 7000, 0.8, 0.25, 0.015], m: [1, NM_HP, 6500, 0.8, 0.24, 0.016] };
      P[OHH] = { g: 0.7, pan: 0.3, n: [NM_HP, 7000, 0.8, 0.3, 0.2], m: [1, NM_HP, 6500, 0.8, 0.3, 0.18] };
      P[CRASH] = { g: 0.85, pan: -0.35, atk: 0.002, n: [NM_HP, 3800, 0.7, 0.42, 0.55], m: [1.2, NM_HP, 4500, 0.7, 0.3, 0.42] };
      P[RIDE] = { g: 0.72, pan: 0.35, t1: [2950, 2950, 1, 0.1, 0.28], t2: [4430, 0.05, 0.2], n: [NM_HP, 6000, 0.7, 0.14, 0.3], m: [1.6, NM_HP, 5000, 0.7, 0.22, 0.36] };
      P[TOM1] = tom(80, 0.9, 0.17, 0, -0.45); P[TOM2] = tom(94, 0.9, 0.165, 0, -0.3); P[TOM3] = tom(108, 0.9, 0.16, 0, -0.15);
      P[TOM4] = tom(126, 0.9, 0.155, 0, 0.05); P[TOM5] = tom(144, 0.9, 0.15, 0, 0.2); P[TOM6] = tom(172, 0.9, 0.14, 0, 0.35);
      P[COWBELL] = { g: 0.6, pan: 0.2, m: [1, NM_BP, 1000, 1.4, 0.5, 0.1, 1], mf: [0.6, 0.012] };
      P[TAMB] = { g: 0.65, pan: -0.25, n: [NM_HP, 8000, 0.8, 0.24, 0.08], burst: [3, 0.013, 0.5, 0.01], m: [1.9, NM_HP, 9000, 0.8, 0.24, 0.085] };
    }
    return P;
  }
  const KITS = { kit: makeKit('kit'), kitRock: makeKit('kitRock'), kitSoft: makeKit('kitSoft') };

  // ------------------------------------------------------------------------------------------------
  // Voice
  // ------------------------------------------------------------------------------------------------
  const ST_ATK = 0, ST_DEC = 1, ST_REL = 2, ST_KILL = 3;

  function Voice() {
    this.dead = false; this.ch = 0; this.eng = 0; this.def = null;
    this.start = 0; this.age = 0; this.nextCtl = 0; this.gateLen = 0; this.killAge = 0; this.maxAge = 0;
    this.fs = SAMPLE_RATE; this.fadeBlocks = 4;
    // envelope
    this.stage = 0; this.level = 0; this.effPrev = 0; this.env = 0; this.dEnv = 0;
    this.atkStep = 1; this.dK = 0; this.susL = 0; this.sK = 1; this.rK = 0; this.killStep = 0;
    this.gain = 0; this.gl = 1; this.gr = 1; this.vel = 1;
    // pitch modulation
    this.freq = 440; this.pmod = false; this.slide = 0; this.slideLen = 1;
    this.vibDepth = 0; this.vibDelay = 0; this.vibRamp = 1; this.vibInc = 0;
    this.arp = null; this.arpN = 0; this.arpStep = 1; this.bend = 0; this.bendK = 1;
    this.semis = 0; this.pmul = 1; this.fmaxRatio = 1;
    // wavetable engine
    this.nOsc = 0; this.stereo = false; this.tabs = [null, null, null];
    this.ph = new Float64Array(3); this.baseInc = new Float64Array(3); this.inc = new Float64Array(3);
    this.ogl = new Float64Array(3); this.ogr = new Float64Array(3);
    this.filt = false; this.fBase = 0; this.fEnv = 0; this.fK = 1; this.fQ = 1;
    this.ic1 = 0; this.ic2 = 0; this.a1 = 0; this.a2 = 0; this.a3 = 0;
    this.drive = false; this.pre = 0; this.dPre = 0; this.preBase = 0; this.prePl = 0; this.prePlK = 1;
    this.lp1 = 0; this.lp2 = 0; this.lpA = 0; this.lpB = 0; this.hpX = 0; this.hpY = 0;
    this.noise = false; this.nLev = 0; this.dNLev = 0; this.nBase = 0; this.nChiff = 0; this.nChiffK = 1;
    this.nLp = 0; this.nLpA = 0; this.rng = 1;
    this.trem = false; this.tremPh = 0; this.tremInc = 0; this.tremDepth = 0;
    // FM engine
    this.nOps = 0; this.incC = new Float64Array(2); this.incM = new Float64Array(2);
    this.baseIncC = new Float64Array(2); this.baseIncM = new Float64Array(2);
    this.pc = new Float64Array(2); this.pm = new Float64Array(2);
    this.idx = new Float64Array(2); this.dIdx = new Float64Array(2);
    this.iDec = new Float64Array(2); this.iSus = new Float64Array(2); this.iK = new Float64Array(2);
    this.opAmp = new Float64Array(2); this.dOpAmp = new Float64Array(2); this.opAmpT = new Float64Array(2);
    this.opAmpK = new Float64Array(2); this.fb = new Float64Array(2);
    this.m1 = new Float64Array(2); this.m2 = new Float64Array(2); this.idxEnv = 0;
    // Karplus-Strong engine
    this.ksBuf = null; this.ksExc = null; this.ksExcLen = 0; this.ksMask = 0; this.ksW = 0; this.ksD = 3;
    this.ksRho = 0; this.ksB = 0; this.ksC = 1; this.ksX1 = 0; this.ksX2 = 0; this.ksOff = 0;
    // drum engine
    this.fInc = 0;
    this.t1Ph = 0; this.t1F = 0; this.t1Fend = 0; this.t1Fk = 0; this.t1A = 0; this.t1Ak = 0;
    this.t2Ph = 0; this.t2Inc = 0; this.t2A = 0; this.t2Ak = 0;
    this.nA = 0; this.nAmp = 0; this.nAk = 0; this.cA = 0; this.cAk = 0; this.bA = 0; this.bAk = 0;
    this.bAmp = 0; this.bLeft = 0; this.bGap = 1; this.bNext = 0; this.tailAt = 0;
    this.na1 = 0; this.na2 = 0; this.na3 = 0; this.nk = 0; this.nic1 = 0; this.nic2 = 0;
    this.nwL = 0; this.nwB = 0; this.nwH = 0;
    this.mA = 0; this.mAk = 0; this.mA2 = 0; this.mA2k = 0; this.mN = 0; this.mNorm = 0;
    this.mPh = new Float64Array(6); this.mInc = new Float64Array(6);
    this.ma1 = 0; this.ma2 = 0; this.ma3 = 0; this.mk = 0; this.mic1 = 0; this.mic2 = 0;
    this.mwB = 0; this.mwH = 0; this.dDrive = 0; this.dDriveN = 1;
  }

  function svfCoefs(fc, q, fs) {
    const g = Math.tan(Math.PI * clamp(fc, 20, fs * 0.45) / fs);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    return [a1, g * a1, g * g * a1, k];
  }

  // ------------------------------------------------------------------------------------------------
  // Voice setup
  // ------------------------------------------------------------------------------------------------
  function setupVoice(v, ev, R) {
    const def = ev.def, fs = R.fs;
    v.dead = false; v.ch = ev.ch; v.def = def; v.eng = def.eng; v.fs = fs;
    v.start = ev.start; v.age = 0; v.nextCtl = 0; v.gateLen = ev.gateLen; v.killAge = ev.killAge;
    v.fadeBlocks = R.fadeBlocks;
    v.stage = ST_ATK; v.level = 0; v.effPrev = 0; v.env = 0; v.dEnv = 0;
    v.vel = ev.vel;
    v.gain = def.gain * ev.vel;
    v.gl = 1; v.gr = 1;
    v.maxAge = (ev.gateLen < 1e12 ? ev.gateLen : 0) + Math.ceil(12 * fs);

    if (def.eng === ENG_DR) { setupDrum(v, ev, R); return; }

    // envelope
    const aS = (def.a || 0) * fs;
    v.atkStep = aS > CB ? CB / aS : 1;
    v.dK = perBlock(def.d || 0, fs);
    v.susL = def.s === undefined ? 1 : def.s;
    v.sK = def.sd ? perBlock(def.sd, fs) : 1;
    v.rK = perBlock(Math.max(def.r || 0.02, 0.005), fs);
    v.killStep = 0;

    // pitch & modulation
    const midi = ev.midi;
    v.freq = midiFreq(midi);
    v.slide = ev.slide;
    v.slideLen = Math.max(CB, Math.min(ev.gateLen / 8, 0.06 * fs));
    v.vibDepth = ev.vib * 0.4;
    v.vibDelay = Math.round(0.15 * fs); v.vibRamp = Math.round(0.15 * fs);
    v.vibInc = 5.5 / fs * SN;
    v.arp = ev.arp; v.arpN = ev.arp ? ev.arp.length : 0; v.arpStep = R.arpStep;
    v.bend = def.bend || 0; v.bendK = def.bend ? perSampleBlock(def.bendTau, fs) : 1;
    v.pmod = v.slide !== 0 || v.vibDepth > 0 || v.arpN > 0 || v.bend !== 0;
    v.semis = 0; v.pmul = 1;
    let up = Math.max(0, v.slide) + 0.45;
    if (v.arpN) { let mx = 0; for (let i = 0; i < v.arpN; i++) if (v.arp[i] > mx) mx = v.arp[i]; up += mx; }
    v.fmaxRatio = Math.pow(2, Math.min(up, MAX_SEMIS_UP) / 12);

    if (def.eng === ENG_WT) setupWT(v, ev, R, midi);
    else if (def.eng === ENG_FM) setupFM(v, ev, R);
    else setupKS(v, ev, R);
  }

  // per-block factor for a time constant tau (seconds, e-folding)
  function perSampleBlock(tau, fs) { return Math.exp(-CB / (tau * fs)); }

  function setupWT(v, ev, R, midi) {
    const def = v.def, fs = v.fs, osc = def.osc;
    const fcut = Math.min(def.fcut || 14000, 0.46 * fs);
    v.nOsc = osc.length; v.stereo = !!def.stereo;
    for (let j = 0; j < 3; j++) {
      if (j >= osc.length) { v.tabs[j] = null; continue; }
      const o = osc[j];
      const ratio = (o.ratio || 1) * Math.pow(2, (o.det || 0) / 1200);
      const H = pickH(v.freq * ratio * v.fmaxRatio, fcut);
      v.tabs[j] = o.w === 'choir' ? getChoirTable(midi, H) : getTable(o.w, H);
      v.baseInc[j] = v.freq * ratio * TN / fs;
      v.inc[j] = v.baseInc[j];
      v.ph[j] = (o.ph || 0) * TN;
      const g = o.g === undefined ? 1 : o.g;
      if (v.stereo) {
        const p = o.pan || 0, ang = (p + 1) * Math.PI / 4;
        v.ogl[j] = g * Math.cos(ang) * Math.SQRT2; v.ogr[j] = g * Math.sin(ang) * Math.SQRT2;
      } else { v.ogl[j] = g; v.ogr[j] = g; }
    }
    // resonant filter with envelope (synthbass)
    v.filt = !!def.svf;
    if (v.filt) {
      v.fBase = def.svf.base; v.fEnv = def.svf.env * (0.35 + 0.65 * v.vel); v.fK = perSampleBlock(def.svf.tau, fs);
      v.fQ = def.svf.q; v.ic1 = 0; v.ic2 = 0;
    }
    // overdrive (guitar)
    v.drive = !!def.drive;
    if (v.drive) {
      const d = def.drive;
      v.preBase = d.pre * (0.6 + 0.4 * v.vel); v.prePl = d.pluck; v.prePlK = perSampleBlock(d.pluckTau, fs);
      v.pre = v.preBase * (1 + v.prePl); v.dPre = 0;
      v.lpA = 1 - Math.exp(-TWO_PI * d.lp1 / fs); v.lpB = 1 - Math.exp(-TWO_PI * d.lp2 / fs);
      v.lp1 = 0; v.lp2 = 0; v.hpX = 0; v.hpY = 0;
    }
    // breath noise (flute)
    v.noise = !!def.noise;
    if (v.noise) {
      const nz = def.noise;
      v.nBase = nz.level; v.nChiff = nz.chiff; v.nChiffK = perSampleBlock(nz.tau, fs);
      v.nLev = 0; v.dNLev = 0; v.nLp = 0; v.nLpA = 1 - Math.exp(-TWO_PI * nz.lp / fs);
      v.rng = seedFor(ev.ch, ev.idx, 11);
    }
    v.trem = !!def.trem;
    if (v.trem) { v.tremPh = 0; v.tremInc = def.trem.rate * CB / fs * SN; v.tremDepth = def.trem.depth; }
  }

  function setupFM(v, ev, R) {
    const def = v.def, fs = v.fs, ops = def.ops;
    v.nOps = ops.length;
    const velS = 1 - (def.velIdx || 0) + (def.velIdx || 0) * v.vel;
    const ksS = def.ks ? Math.min(1, Math.sqrt(def.ks / v.freq)) : 1;
    const toUnits = SN / TWO_PI;
    v.idxEnv = def.idxEnv || 0;
    for (let j = 0; j < 2; j++) {
      if (j >= ops.length) { v.opAmp[j] = 0; continue; }
      const op = ops[j];
      const det = Math.pow(2, (op.det || 0) / 1200);
      v.baseIncC[j] = v.freq * op.c * det * SN / fs;
      v.baseIncM[j] = v.freq * op.m * det * SN / fs;
      v.incC[j] = v.baseIncC[j]; v.incM[j] = v.baseIncM[j];
      v.pc[j] = 0; v.pm[j] = 0; v.m1[j] = 0; v.m2[j] = 0;
      const s = velS * ksS * toUnits;
      v.iSus[j] = op.i1 * s; v.iDec[j] = (op.i0 - op.i1) * s;
      v.iK[j] = perSampleBlock(op.tau, fs);
      v.idx[j] = op.i0 * s * (1 - v.idxEnv); v.dIdx[j] = 0;
      v.fb[j] = (op.fb || 0) * toUnits * 0.5;
      v.opAmpT[j] = op.amp; v.opAmp[j] = op.amp; v.dOpAmp[j] = 0;
      v.opAmpK[j] = op.ampTau ? perSampleBlock(op.ampTau, fs) : 1;
    }
  }

  function setupKS(v, ev, R) {
    const def = v.def, fs = v.fs, p = def.ks;
    const f = v.freq;
    const P = fs / f;
    // pooled delay line + excitation buffers
    v.ksBuf = R.takeKS();
    v.ksMask = v.ksBuf.length - 1;
    v.ksOff = (v.ksMask + 1) * 4;
    v.ksExc = R.takeExc();
    const L = Math.min(Math.ceil(P), v.ksExc.length);
    v.ksExcLen = L;
    // excitation (one period): plucked-string displacement shape (triangle peaking at the pluck
    // position) blended with LFSR noise and low-passed by brightness/velocity. It is injected for
    // ceil(P) samples while the loop recirculates after P, so both ends must be exactly zero with
    // zero slope (Tukey window) — otherwise the overlapping samples add up to a one-sample spike that
    // returns every period. Zero mean is obtained by subtracting a scaled copy of the window, which
    // keeps the ends at zero; then the RMS is normalized.
    let rng = seedFor(ev.ch, ev.idx, 23);
    const a = clamp(p.bright * (0.55 + 0.45 * v.vel), 0.02, 1);
    const e = v.ksExc, nm = p.noise;
    const pd = clamp(Math.round(p.pos * L), 1, L - 1);
    const T = Math.max(2, Math.round(0.2 * L));
    let lp = 0, sw = 0, se = 0;
    for (let n = 0; n < L; n++) {
      rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5;
      const tri = n < pd ? n / pd : (L - n) / (L - pd);
      lp += a * ((1 - nm) * tri + nm * (rng | 0) * INV_2_31 - lp);
      const m = Math.min(n, L - 1 - n);
      const win = m >= T ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * m / T);
      e[n] = lp * win;
      se += e[n]; sw += win;
    }
    const mean = sw > 0 ? se / sw : 0;
    let en = 0;
    for (let n = 0; n < L; n++) {
      const m = Math.min(n, L - 1 - n);
      const win = m >= T ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * m / T);
      e[n] -= mean * win;
      en += e[n] * e[n];
    }
    const sc = en > 0 ? 0.5 / Math.sqrt(en / L) : 0;
    for (let n = 0; n < L; n++) e[n] *= sc;
    // loop filter (3-tap symmetric FIR, delay exactly 1 sample) and loop gain for the wanted T60
    v.ksB = p.b; v.ksC = 1 - 2 * p.b;
    const t60 = p.t60 * Math.pow(p.ref / f, p.track);
    const w = TWO_PI * f / fs;
    const hmag = Math.abs(v.ksC + 2 * v.ksB * Math.cos(w));
    v.ksRho = Math.min(0.99995, Math.pow(10, -3 / (f * t60)) / Math.max(hmag, 0.05));
    v.ksD = Math.max(3, P - 1);
    v.ksW = 0; v.ksX1 = 0; v.ksX2 = 0;
  }

  function setupDrum(v, ev, R) {
    const fs = v.fs, def = v.def;
    const P = KITS[def.kit][ev.piece];
    v.gateLen = 1e15;                       // drums are one-shots (only chokes stop them)
    v.atkStep = P.atk ? Math.min(1, CB / (P.atk * fs)) : 1;
    v.susL = 1; v.dK = 0; v.sK = 1; v.rK = 0;
    v.gain = def.gain * P.g * ev.vel;
    const pan = (P.pan || 0), ang = (pan + 1) * Math.PI / 4;
    v.gl = Math.cos(ang) * Math.SQRT2; v.gr = Math.sin(ang) * Math.SQRT2;
    v.fInc = SN / fs;
    let life = 0;
    function lifeOf(amp, tau) { return amp > DEAD && tau > 0 ? tau * Math.log(amp / DEAD) : 0; }
    // tones
    if (P.t1) {
      v.t1Ph = 0; v.t1F = P.t1[0]; v.t1Fend = P.t1[1]; v.t1Fk = perSample(P.t1[2], fs);
      v.t1A = P.t1[3]; v.t1Ak = perSample(P.t1[4], fs); life = Math.max(life, lifeOf(P.t1[3], P.t1[4]));
    } else { v.t1A = 0; v.t1Ak = 0; v.t1F = 0; v.t1Fend = 0; v.t1Fk = 0; v.t1Ph = 0; }
    if (P.t2) {
      v.t2Ph = 0; v.t2Inc = P.t2[0] * SN / fs; v.t2A = P.t2[1]; v.t2Ak = perSample(P.t2[2], fs);
      life = Math.max(life, lifeOf(P.t2[1], P.t2[2]));
    } else { v.t2A = 0; v.t2Ak = 0; v.t2Inc = 0; v.t2Ph = 0; }
    // noise
    v.rng = seedFor(ev.ch, ev.idx, 37);
    v.nA = 0; v.nAmp = 0; v.nAk = 0; v.cA = 0; v.cAk = 0; v.bA = 0; v.bAk = 0; v.bLeft = 0; v.bNext = 0;
    v.bGap = 1; v.bAmp = 0; v.tailAt = 0; v.nic1 = 0; v.nic2 = 0;
    v.nwL = 0; v.nwB = 0; v.nwH = 0; v.na1 = 0; v.na2 = 0; v.na3 = 0; v.nk = 0;
    if (P.n) {
      const c = svfCoefs(P.n[1], P.n[2], fs);
      v.na1 = c[0]; v.na2 = c[1]; v.na3 = c[2]; v.nk = c[3];
      v.nwL = P.n[0] === NM_LP ? 1 : 0; v.nwB = P.n[0] === NM_BP ? 1 : 0; v.nwH = P.n[0] === NM_HP ? 1 : 0;
      v.nAmp = P.n[3]; v.nAk = perSample(P.n[4], fs);
      v.tailAt = P.tail ? Math.round(P.tail * fs) : 0;
      life = Math.max(life, (P.tail || 0) + lifeOf(P.n[3], P.n[4]));
      if (P.click) { v.cA = P.click[0]; v.cAk = perSample(P.click[1], fs); life = Math.max(life, lifeOf(P.click[0], P.click[1])); }
      if (P.burst) {
        v.bLeft = P.burst[0]; v.bGap = Math.max(1, Math.round(P.burst[1] * fs)); v.bNext = 0;
        v.bAmp = P.burst[2]; v.bAk = perSample(P.burst[3], fs);
        life = Math.max(life, P.burst[0] * P.burst[1] + lifeOf(P.burst[2], P.burst[3]));
      }
    }
    // metallic square bank
    v.mA = 0; v.mAk = 0; v.mA2 = 0; v.mA2k = 0; v.mN = 0; v.mic1 = 0; v.mic2 = 0;
    v.ma1 = 0; v.ma2 = 0; v.ma3 = 0; v.mk = 0; v.mwB = 0; v.mwH = 0; v.mNorm = 0;
    if (P.m) {
      const freqs = P.m[6] ? COW_FREQS : HAT_FREQS;
      v.mN = freqs.length;
      for (let j = 0; j < 6; j++) {
        if (j < v.mN) { v.mInc[j] = Math.round(freqs[j] * P.m[0] / fs * 4294967296) | 0; v.mPh[j] = Math.round(((j * 0.137) % 1) * 4294967296) | 0; }
        else { v.mInc[j] = 0; v.mPh[j] = (j & 1) ? -1 : 0; }   // constant +1/-1 pairs cancel out
      }
      const c = svfCoefs(P.m[2], P.m[3], fs);
      v.ma1 = c[0]; v.ma2 = c[1]; v.ma3 = c[2]; v.mk = c[3];
      v.mwB = P.m[1] === NM_BP ? 1 : 0; v.mwH = P.m[1] === NM_HP ? 1 : 0;
      v.mNorm = 1 / Math.sqrt(v.mN);
      v.mA = P.m[4]; v.mAk = perSample(P.m[5], fs); life = Math.max(life, lifeOf(P.m[4], P.m[5]));
      if (P.mf) { v.mA2 = P.mf[0]; v.mA2k = perSample(P.mf[1], fs); }
    }
    v.dDrive = P.drive || 0;
    v.dDriveN = v.dDrive > 0 ? 1 / softClip(v.dDrive) : 1;
    v.maxAge = Math.ceil(life * fs) + CB;
  }

  function softClip(x) {
    if (x <= -3) return -1;
    if (x >= 3) return 1;
    const x2 = x * x;
    return x * (27 + x2) / (27 + 9 * x2);
  }

  // ------------------------------------------------------------------------------------------------
  // Control-rate update (every CB samples of voice age)
  // ------------------------------------------------------------------------------------------------
  function control(v) {
    const age = v.age;
    if (age >= v.maxAge) { v.dead = true; return; }

    // envelope stage transitions
    if (v.stage !== ST_KILL && age >= v.killAge) {
      v.stage = ST_KILL; v.killStep = v.level / v.fadeBlocks;
    } else if (v.stage < ST_REL && age >= v.gateLen) {
      v.stage = ST_REL;
    }
    let lv = v.level;
    if ((v.stage >= ST_REL) && lv === 0 && v.effPrev === 0) { v.dead = true; return; }
    switch (v.stage) {
      case ST_ATK:
        lv += v.atkStep;
        if (lv >= 1) { lv = 1; v.stage = ST_DEC; }
        break;
      case ST_DEC:
        v.susL *= v.sK; if (v.susL < 1e-9) v.susL = 0;
        lv = v.susL + (lv - v.susL) * v.dK;
        if (lv < DEAD && v.susL < DEAD) { lv = 0; v.stage = ST_REL; }
        break;
      case ST_REL:
        lv *= v.rK;
        if (lv < DEAD) lv = 0;
        break;
      default: // ST_KILL
        lv -= v.killStep;
        if (lv < 1e-9) lv = 0;
    }
    v.level = lv;

    let mod = 1;
    const eng = v.eng;
    if (eng === ENG_DR) {
      if (age > v.tailAt && v.bLeft === 0 &&
          v.t1A + v.t2A + v.nA + v.cA + v.bA + v.mA + v.mA2 < DEAD) { v.dead = true; return; }
    } else {
      // pitch modulation
      if (v.pmod) {
        let s = 0;
        if (v.slide !== 0 && age < v.slideLen) s += v.slide * (1 - age / v.slideLen);
        if (v.vibDepth > 0 && age >= v.vibDelay) {
          const t = age - v.vibDelay;
          const r = t < v.vibRamp ? t / v.vibRamp : 1;
          const x = (t * v.vibInc) % SN, xi = x | 0;
          s += v.vibDepth * r * (SIN[xi] + (x - xi) * (SIN[xi + 1] - SIN[xi]));
        }
        if (v.arpN > 0) s += v.arp[((age / v.arpStep) | 0) % v.arpN];
        if (v.bend !== 0) { s += v.bend; v.bend *= v.bendK; if (Math.abs(v.bend) < 1e-4) v.bend = 0; }
        if (s !== v.semis) {
          v.semis = s;
          let pm = Math.pow(2, s / 12);
          const fmax = v.fs * 0.45;
          if (v.freq * pm > fmax) pm = fmax / v.freq;
          v.pmul = pm;
          if (eng === ENG_WT) { for (let j = 0; j < v.nOsc; j++) v.inc[j] = v.baseInc[j] * pm; }
          else if (eng === ENG_FM) {
            for (let j = 0; j < v.nOps; j++) { v.incC[j] = v.baseIncC[j] * pm; v.incM[j] = v.baseIncM[j] * pm; }
          } else v.ksD = Math.max(3, v.fs / (v.freq * pm) - 1);
        }
      }
      if (eng === ENG_WT) {
        if (v.filt) {
          v.fEnv *= v.fK; if (v.fEnv < 1e-9) v.fEnv = 0;
          const fc = v.freq * v.pmul * (v.fBase + v.fEnv);
          const c = svfCoefs(Math.max(fc, 40), v.fQ, v.fs);
          v.a1 = c[0]; v.a2 = c[1]; v.a3 = c[2];
        }
        if (v.drive) {
          v.prePl *= v.prePlK; if (v.prePl < 1e-9) v.prePl = 0;
          const target = v.preBase * (1 + v.prePl);
          v.dPre = (target - v.pre) / CB;
        }
        if (v.noise) {
          v.nChiff *= v.nChiffK; if (v.nChiff < 1e-9) v.nChiff = 0;
          const target = (v.nBase + v.nChiff) * lv;
          v.dNLev = (target - v.nLev) / CB;
        }
        if (v.trem) {
          v.tremPh = (v.tremPh + v.tremInc) % SN;
          const xi = v.tremPh | 0;
          mod = 1 + v.tremDepth * (SIN[xi] + (v.tremPh - xi) * (SIN[xi + 1] - SIN[xi]));
        }
      } else if (eng === ENG_FM) {
        const follow = v.idxEnv;
        for (let j = 0; j < v.nOps; j++) {
          v.iDec[j] *= v.iK[j]; if (v.iDec[j] < 1e-9 && v.iDec[j] > -1e-9) v.iDec[j] = 0;
          let target = v.iSus[j] + v.iDec[j];
          if (follow) target *= (1 - follow) + follow * lv;
          const di = (target - v.idx[j]) / CB;
          v.dIdx[j] = (di < 1e-12 && di > -1e-12) ? 0 : di;
          v.opAmpT[j] *= v.opAmpK[j]; if (v.opAmpT[j] < 1e-9) v.opAmpT[j] = 0;
          const da = (v.opAmpT[j] - v.opAmp[j]) / CB;
          v.dOpAmp[j] = (da < 1e-15 && da > -1e-15) ? 0 : da;
        }
      }
    }
    const end = lv * mod;
    v.env = v.effPrev;
    const de = (end - v.effPrev) / CB;
    v.dEnv = (de < 1e-15 && de > -1e-15) ? 0 : de;   // env is re-anchored every block, no drift
    v.effPrev = end;
  }

  // ------------------------------------------------------------------------------------------------
  // Per-engine block renderers: render n samples into the channel bus at offset off
  // ------------------------------------------------------------------------------------------------
  // Fused fast paths for the common cases (one loop, all state in locals).
  function wtMono1(v, bL, bR, off, n) {
    const t = v.tabs[0], inc = v.inc[0], g = v.gain * v.ogl[0], dEnv = v.dEnv;
    let p = v.ph[0], env = v.env;
    for (let k = 0; k < n; k++) {
      const ip = p | 0, w = (((p - ip) * GW) | 0) << 2;
      const s = (GT[w] * t[ip] + GT[w + 1] * t[ip + 1] + GT[w + 2] * t[ip + 2] + GT[w + 3] * t[ip + 3]) * env * g;
      bL[off + k] += s; bR[off + k] += s;
      p += inc; if (p >= TN) p -= TN;
      env += dEnv;
    }
    v.ph[0] = p; v.env = env;
  }

  function wtMono2(v, bL, bR, off, n) {
    const t0 = v.tabs[0], t1 = v.tabs[1], i0 = v.inc[0], i1 = v.inc[1], g0 = v.ogl[0], g1 = v.ogl[1];
    const g = v.gain, dEnv = v.dEnv;
    let p0 = v.ph[0], p1 = v.ph[1], env = v.env;
    for (let k = 0; k < n; k++) {
      let ip = p0 | 0, w = (((p0 - ip) * GW) | 0) << 2;
      const s0 = GT[w] * t0[ip] + GT[w + 1] * t0[ip + 1] + GT[w + 2] * t0[ip + 2] + GT[w + 3] * t0[ip + 3];
      ip = p1 | 0; w = (((p1 - ip) * GW) | 0) << 2;
      const s1 = GT[w] * t1[ip] + GT[w + 1] * t1[ip + 1] + GT[w + 2] * t1[ip + 2] + GT[w + 3] * t1[ip + 3];
      const s = (s0 * g0 + s1 * g1) * env * g;
      bL[off + k] += s; bR[off + k] += s;
      p0 += i0; if (p0 >= TN) p0 -= TN;
      p1 += i1; if (p1 >= TN) p1 -= TN;
      env += dEnv;
    }
    v.ph[0] = p0; v.ph[1] = p1; v.env = env;
  }

  function wtStereo3(v, bL, bR, off, n) {
    const t0 = v.tabs[0], t1 = v.tabs[1], t2 = v.tabs[2], i0 = v.inc[0], i1 = v.inc[1], i2 = v.inc[2];
    const g = v.gain, dEnv = v.dEnv;
    const l0 = v.ogl[0] * g, l1 = v.ogl[1] * g, l2 = v.ogl[2] * g, r0 = v.ogr[0] * g, r1 = v.ogr[1] * g, r2 = v.ogr[2] * g;
    let p0 = v.ph[0], p1 = v.ph[1], p2 = v.ph[2], env = v.env;
    for (let k = 0; k < n; k++) {
      let ip = p0 | 0, w = (((p0 - ip) * GW) | 0) << 2;
      const s0 = GT[w] * t0[ip] + GT[w + 1] * t0[ip + 1] + GT[w + 2] * t0[ip + 2] + GT[w + 3] * t0[ip + 3];
      ip = p1 | 0; w = (((p1 - ip) * GW) | 0) << 2;
      const s1 = GT[w] * t1[ip] + GT[w + 1] * t1[ip + 1] + GT[w + 2] * t1[ip + 2] + GT[w + 3] * t1[ip + 3];
      ip = p2 | 0; w = (((p2 - ip) * GW) | 0) << 2;
      const s2 = GT[w] * t2[ip] + GT[w + 1] * t2[ip + 1] + GT[w + 2] * t2[ip + 2] + GT[w + 3] * t2[ip + 3];
      bL[off + k] += (s0 * l0 + s1 * l1 + s2 * l2) * env;
      bR[off + k] += (s0 * r0 + s1 * r1 + s2 * r2) * env;
      p0 += i0; if (p0 >= TN) p0 -= TN;
      p1 += i1; if (p1 >= TN) p1 -= TN;
      p2 += i2; if (p2 >= TN) p2 -= TN;
      env += dEnv;
    }
    v.ph[0] = p0; v.ph[1] = p1; v.ph[2] = p2; v.env = env;
  }

  function wtStereo2(v, bL, bR, off, n) {
    const t0 = v.tabs[0], t1 = v.tabs[1], i0 = v.inc[0], i1 = v.inc[1];
    const g = v.gain, dEnv = v.dEnv;
    const l0 = v.ogl[0] * g, l1 = v.ogl[1] * g, r0 = v.ogr[0] * g, r1 = v.ogr[1] * g;
    let p0 = v.ph[0], p1 = v.ph[1], env = v.env;
    for (let k = 0; k < n; k++) {
      let ip = p0 | 0, w = (((p0 - ip) * GW) | 0) << 2;
      const s0 = GT[w] * t0[ip] + GT[w + 1] * t0[ip + 1] + GT[w + 2] * t0[ip + 2] + GT[w + 3] * t0[ip + 3];
      ip = p1 | 0; w = (((p1 - ip) * GW) | 0) << 2;
      const s1 = GT[w] * t1[ip] + GT[w + 1] * t1[ip + 1] + GT[w + 2] * t1[ip + 2] + GT[w + 3] * t1[ip + 3];
      bL[off + k] += (s0 * l0 + s1 * l1) * env;
      bR[off + k] += (s0 * r0 + s1 * r1) * env;
      p0 += i0; if (p0 >= TN) p0 -= TN;
      p1 += i1; if (p1 >= TN) p1 -= TN;
      env += dEnv;
    }
    v.ph[0] = p0; v.ph[1] = p1; v.env = env;
  }

  // Generic path: oscillators into scratch buffers, then noise / filter / drive post-processing.
  function wtBlock(v, bL, bR, off, n) {
    const plain = !v.noise && !v.filt && !v.drive;
    if (plain) {
      if (v.stereo) {
        if (v.nOsc === 3) { wtStereo3(v, bL, bR, off, n); return; }
        if (v.nOsc === 2) { wtStereo2(v, bL, bR, off, n); return; }
      }
      else if (v.nOsc === 1) { wtMono1(v, bL, bR, off, n); return; }
      else if (v.nOsc === 2) { wtMono2(v, bL, bR, off, n); return; }
    }
    const T0 = TMP0, T1 = TMP1, stereo = v.stereo;
    for (let k = 0; k < n; k++) T0[k] = 0;
    if (stereo) for (let k = 0; k < n; k++) T1[k] = 0;
    for (let j = 0; j < v.nOsc; j++) {
      const tab = v.tabs[j], inc = v.inc[j], gl = v.ogl[j];
      let ph = v.ph[j];
      if (stereo) {
        const gr = v.ogr[j];
        for (let k = 0; k < n; k++) {
          const ip = ph | 0, w = (((ph - ip) * GW) | 0) << 2;
          const s = GT[w] * tab[ip] + GT[w + 1] * tab[ip + 1] + GT[w + 2] * tab[ip + 2] + GT[w + 3] * tab[ip + 3];
          T0[k] += s * gl; T1[k] += s * gr;
          ph += inc; if (ph >= TN) ph -= TN;
        }
      } else {
        for (let k = 0; k < n; k++) {
          const ip = ph | 0, w = (((ph - ip) * GW) | 0) << 2;
          T0[k] += gl * (GT[w] * tab[ip] + GT[w + 1] * tab[ip + 1] + GT[w + 2] * tab[ip + 2] + GT[w + 3] * tab[ip + 3]);
          ph += inc; if (ph >= TN) ph -= TN;
        }
      }
      v.ph[j] = ph;
    }
    let env = v.env;
    const dEnv = v.dEnv, g = v.gain;
    if (v.noise) {          // flute: tone * envelope + breath noise (its level already follows the envelope)
      let rng = v.rng, lp = v.nLp, nl = v.nLev;
      const a = v.nLpA, dn = v.dNLev;
      for (let k = 0; k < n; k++) {
        rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5;
        lp += a * ((rng | 0) * INV_2_31 - lp);
        const s = (T0[k] * env + lp * nl) * g;
        bL[off + k] += s; bR[off + k] += s;
        nl += dn; env += dEnv;
      }
      v.rng = rng; v.nLp = lp; v.nLev = nl;
    } else if (stereo) {
      for (let k = 0; k < n; k++) {
        const e = env * g;
        bL[off + k] += T0[k] * e; bR[off + k] += T1[k] * e;
        env += dEnv;
      }
    } else if (v.filt) {
      let ic1 = v.ic1, ic2 = v.ic2;
      const a1 = v.a1, a2 = v.a2, a3 = v.a3;
      for (let k = 0; k < n; k++) {
        const x = T0[k];
        const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        const s = v2 * env * g;
        bL[off + k] += s; bR[off + k] += s;
        env += dEnv;
      }
      v.ic1 = ic1; v.ic2 = ic2;
    } else if (v.drive) {
      let pre = v.pre, lp1 = v.lp1, lp2 = v.lp2, hx = v.hpX, hy = v.hpY;
      const dPre = v.dPre, la = v.lpA, lb = v.lpB;
      for (let k = 0; k < n; k++) {
        let x = T0[k] * pre;
        x = x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x);
        lp1 += la * (x - lp1); lp2 += lb * (lp1 - lp2);
        const y = lp2 - hx + 0.995 * hy; hx = lp2; hy = y;      // remove drive DC
        const s = y * env * g;
        bL[off + k] += s; bR[off + k] += s;
        env += dEnv; pre += dPre;
      }
      v.pre = pre; v.lp1 = lp1; v.lp2 = lp2; v.hpX = hx; v.hpY = hy;
    } else {
      for (let k = 0; k < n; k++) {
        const s = T0[k] * env * g;
        bL[off + k] += s; bR[off + k] += s;
        env += dEnv;
      }
    }
    v.env = env;
  }

  function fmBlock(v, bL, bR, off, n) {
    let env = v.env;
    const dEnv = v.dEnv, g = v.gain;
    let pcA = v.pc[0], pmA = v.pm[0], iA = v.idx[0], aA = v.opAmp[0], m1A = v.m1[0], m2A = v.m2[0];
    const icA = v.incC[0], imA = v.incM[0], diA = v.dIdx[0], daA = v.dOpAmp[0], fbA = v.fb[0];
    if (v.nOps > 1) {
      let pcB = v.pc[1], pmB = v.pm[1], iB = v.idx[1], aB = v.opAmp[1], m1B = v.m1[1], m2B = v.m2[1];
      const icB = v.incC[1], imB = v.incM[1], diB = v.dIdx[1], daB = v.dOpAmp[1], fbB = v.fb[1];
      for (let k = 0; k < n; k++) {
        let x = pmA + fbA * (m1A + m2A) + SOFF, xi = x | 0, fr = x - xi; xi &= SMASK;
        const mA = SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]);
        m2A = m1A; m1A = mA;
        x = pcA + iA * mA + SOFF; xi = x | 0; fr = x - xi; xi &= SMASK;
        let out = aA * (SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]));
        x = pmB + fbB * (m1B + m2B) + SOFF; xi = x | 0; fr = x - xi; xi &= SMASK;
        const mB = SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]);
        m2B = m1B; m1B = mB;
        x = pcB + iB * mB + SOFF; xi = x | 0; fr = x - xi; xi &= SMASK;
        out += aB * (SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]));
        pmA += imA; if (pmA >= SN) pmA -= SN; pcA += icA; if (pcA >= SN) pcA -= SN;
        pmB += imB; if (pmB >= SN) pmB -= SN; pcB += icB; if (pcB >= SN) pcB -= SN;
        iA += diA; aA += daA; iB += diB; aB += daB;
        const s = out * env * g;
        bL[off + k] += s; bR[off + k] += s;
        env += dEnv;
      }
      v.pc[1] = pcB; v.pm[1] = pmB; v.idx[1] = iB; v.opAmp[1] = aB; v.m1[1] = m1B; v.m2[1] = m2B;
    } else {
      for (let k = 0; k < n; k++) {
        let x = pmA + fbA * (m1A + m2A) + SOFF, xi = x | 0, fr = x - xi; xi &= SMASK;
        const mA = SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]);
        m2A = m1A; m1A = mA;
        x = pcA + iA * mA + SOFF; xi = x | 0; fr = x - xi; xi &= SMASK;
        const out = aA * (SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]));
        pmA += imA; if (pmA >= SN) pmA -= SN; pcA += icA; if (pcA >= SN) pcA -= SN;
        iA += diA; aA += daA;
        const s = out * env * g;
        bL[off + k] += s; bR[off + k] += s;
        env += dEnv;
      }
    }
    v.pc[0] = pcA; v.pm[0] = pmA; v.idx[0] = iA; v.opAmp[0] = aA; v.m1[0] = m1A; v.m2[0] = m2A;
    v.env = env;
  }

  function ksBlock(v, bL, bR, off, n) {
    const buf = v.ksBuf, M = v.ksMask, exc = v.ksExc, eLen = v.ksExcLen;
    const D = v.ksD, rho = v.ksRho, b = v.ksB, c = v.ksC, OFF = v.ksOff;
    let w = v.ksW, x1 = v.ksX1, x2 = v.ksX2, age = v.age, env = v.env;
    const dEnv = v.dEnv, g = v.gain;
    for (let k = 0; k < n; k++) {
      const rp = w - D + OFF, ip = rp | 0, t = rp - ip;
      const y0 = buf[(ip - 1) & M], y1 = buf[ip & M], y2 = buf[(ip + 1) & M], y3 = buf[(ip + 2) & M];
      const xx = y1 + 0.5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0)));
      let y = rho * (b * (xx + x2) + c * x1);
      x2 = x1; x1 = xx;
      if (age < eLen) y += exc[age];
      buf[w] = y;
      w = (w + 1) & M; age++;
      const s = y * env * g;
      bL[off + k] += s; bR[off + k] += s;
      env += dEnv;
    }
    v.ksW = w; v.ksX1 = x1; v.ksX2 = x2; v.env = env;
  }

  function drBlock(v, bL, bR, off, n) {
    let env = v.env;
    const dEnv = v.dEnv, gl = v.gain * v.gl, gr = v.gain * v.gr, fInc = v.fInc;
    let t1Ph = v.t1Ph, t1F = v.t1F, t1A = v.t1A, t2Ph = v.t2Ph, t2A = v.t2A;
    const t1Fend = v.t1Fend, t1Fk = v.t1Fk, t1Ak = v.t1Ak, t2Inc = v.t2Inc, t2Ak = v.t2Ak;
    let nA = v.nA, cA = v.cA, bA = v.bA, bLeft = v.bLeft, bNext = v.bNext, rng = v.rng, nic1 = v.nic1, nic2 = v.nic2;
    const nAk = v.nAk, cAk = v.cAk, bAk = v.bAk, bGap = v.bGap, bAmp = v.bAmp, tailAt = v.tailAt, nAmp = v.nAmp;
    const na1 = v.na1, na2 = v.na2, na3 = v.na3, nk = v.nk, nwL = v.nwL, nwB = v.nwB, nwH = v.nwH;
    let mA = v.mA, mA2 = v.mA2, mic1 = v.mic1, mic2 = v.mic2;
    const mAk = v.mAk, mA2k = v.mA2k, mNorm = v.mNorm, MI = v.mInc, MP = v.mPh;
    // metallic bank: up to 6 square oscillators as 32-bit integer phase accumulators (sign = square)
    let q0 = MP[0] | 0, q1 = MP[1] | 0, q2 = MP[2] | 0, q3 = MP[3] | 0, q4 = MP[4] | 0, q5 = MP[5] | 0;
    const u0 = MI[0] | 0, u1 = MI[1] | 0, u2 = MI[2] | 0, u3 = MI[3] | 0, u4 = MI[4] | 0, u5 = MI[5] | 0;
    const ma1 = v.ma1, ma2 = v.ma2, ma3 = v.ma3, mk = v.mk, mwB = v.mwB, mwH = v.mwH;
    const drive = v.dDrive, driveN = v.dDriveN;
    let age = v.age;
    for (let k = 0; k < n; k++, age++) {
      let s = 0;
      if (t1A > 1e-6) {
        const xi = t1Ph | 0;
        s += t1A * (SIN[xi] + (t1Ph - xi) * (SIN[xi + 1] - SIN[xi]));
        t1Ph += t1F * fInc; if (t1Ph >= SN) t1Ph -= SN;
        t1F = t1Fend + (t1F - t1Fend) * t1Fk; t1A *= t1Ak;
      }
      if (t2A > 1e-6) {
        const xi = t2Ph | 0;
        s += t2A * (SIN[xi] + (t2Ph - xi) * (SIN[xi + 1] - SIN[xi]));
        t2Ph += t2Inc; if (t2Ph >= SN) t2Ph -= SN;
        t2A *= t2Ak;
      }
      if (bLeft > 0 && age === bNext) { bA = bAmp; bLeft--; bNext += bGap; }
      if (age === tailAt) nA = nAmp;
      const na = nA + cA + bA;
      if (na > 1e-6) {
        rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5;
        const x = (rng | 0) * INV_2_31;
        const v3 = x - nic2, v1 = na1 * nic1 + na2 * v3, v2 = nic2 + na2 * nic1 + na3 * v3;
        nic1 = 2 * v1 - nic1; nic2 = 2 * v2 - nic2;
        s += na * (nwL * v2 + nwB * v1 + nwH * (x - nk * v1 - v2));
        nA *= nAk; cA *= cAk; bA *= bAk;
      }
      const ma = mA + mA2;
      if (ma > 1e-6) {
        q0 = (q0 + u0) | 0; q1 = (q1 + u1) | 0; q2 = (q2 + u2) | 0;
        q3 = (q3 + u3) | 0; q4 = (q4 + u4) | 0; q5 = (q5 + u5) | 0;
        const sq = ((q0 >> 31 | 1) + (q1 >> 31 | 1) + (q2 >> 31 | 1) + (q3 >> 31 | 1) + (q4 >> 31 | 1) + (q5 >> 31 | 1)) * mNorm;
        const v3 = sq - mic2, v1 = ma1 * mic1 + ma2 * v3, v2 = mic2 + ma2 * mic1 + ma3 * v3;
        mic1 = 2 * v1 - mic1; mic2 = 2 * v2 - mic2;
        s += ma * (mwB * v1 + mwH * (sq - mk * v1 - v2));
        mA *= mAk; mA2 *= mA2k;
      }
      if (drive > 0) s = softClip(s * drive) * driveN;
      s *= env; env += dEnv;
      bL[off + k] += s * gl; bR[off + k] += s * gr;
    }
    v.env = env; v.t1Ph = t1Ph; v.t1F = t1F; v.t1A = t1A; v.t2Ph = t2Ph; v.t2A = t2A;
    v.nA = nA; v.cA = cA; v.bA = bA; v.bLeft = bLeft; v.bNext = bNext; v.rng = rng; v.nic1 = nic1; v.nic2 = nic2;
    v.mA = mA; v.mA2 = mA2; v.mic1 = mic1; v.mic2 = mic2;
    MP[0] = q0; MP[1] = q1; MP[2] = q2; MP[3] = q3; MP[4] = q4; MP[5] = q5;
  }

  function renderVoice(v, bL, bR, from, to) {
    let i = from;
    while (i < to) {
      if (v.age === v.nextCtl) {
        control(v);
        if (v.dead) return;
        v.nextCtl += CB;
      }
      const n = Math.min(to - i, v.nextCtl - v.age);
      switch (v.eng) {
        case ENG_WT: wtBlock(v, bL, bR, i, n); break;
        case ENG_FM: fmBlock(v, bL, bR, i, n); break;
        case ENG_KS: ksBlock(v, bL, bR, i, n); break;
        default: drBlock(v, bL, bR, i, n);
      }
      i += n; v.age += n;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Song -> events
  // ------------------------------------------------------------------------------------------------
  const MONO_ROLES = { lead: 1, counter: 1, bass: 1, arp: 1 };
  const NO_SHIFT = [0];
  const warned = new Set();
  function warnOnce(key, msg) {
    if (warned.has(key)) return;
    warned.add(key);
    if (typeof console !== 'undefined' && console.warn) console.warn(msg);
  }

  function resolveDef(ch) {
    const key = ch.instrument;
    const role = ch.role;
    if (typeof key === 'string' && Object.prototype.hasOwnProperty.call(DEFS, key)) {
      const d = DEFS[key];
      if (role === 'drums' && d.eng !== ENG_DR) return DEFS.kit;
      return d;
    }
    const fb = role === 'drums' ? 'kit' : role === 'bass' ? 'tribass' :
      (role === 'pad' || role === 'harmony') ? 'strings' : 'square50';
    warnOnce('inst:' + String(key), '[C16.Synth] instrumento desconhecido "' + String(key) +
      '" — usando "' + fb + '".');
    return DEFS[fb];
  }

  function tickToSec(song, tick) {
    const tpb = song && song.ticksPerBeat > 0 ? song.ticksPerBeat : 48;
    const bpm = song && song.bpm > 0 ? song.bpm : 120;
    return tick / tpb * 60 / bpm;
  }

  function songEndTick(song, channels) {
    if (typeof song.totalTicks === 'number' && isFinite(song.totalTicks) && song.totalTicks > 0) return song.totalTicks;
    let end = 0;
    for (let c = 0; c < channels.length; c++) {
      const notes = channels[c] && Array.isArray(channels[c].notes) ? channels[c].notes : [];
      for (let i = 0; i < notes.length; i++) {
        const nt = notes[i];
        if (nt && isFinite(nt.tick) && isFinite(nt.dur)) end = Math.max(end, nt.tick + nt.dur);
      }
    }
    return end;
  }

  // sel (optional, used by the loop-seam renders): array of { s0, s1, shift, heldMin } in samples. A note is
  // taken when its start is in [s0, s1), or (heldMin !== null) it starts in [heldMin, s0) and is still
  // gated at s0; it is then moved by -shift samples. A note matching several ranges yields one event per
  // range. Original note indices are kept, so per-note noise seeds match the full render.
  function buildEvents(song, fs, chanInfo, sel) {
    const channels = Array.isArray(song.channels) ? song.channels : [];
    const tpb = song.ticksPerBeat > 0 ? song.ticksPerBeat : 48;
    const bpm = song.bpm > 0 ? song.bpm : 120;
    const spt = 60 / bpm / tpb * fs;
    const endTick = songEndTick(song, channels);
    const events = [];
    for (let c = 0; c < channels.length; c++) {
      const ch = channels[c];
      if (!ch || typeof ch !== 'object') continue;
      const info = chanInfo[c];
      if (!info || info.muted) continue;
      const def = info.def;
      const drums = def.eng === ENG_DR;
      const mono = !drums && MONO_ROLES[ch.role] === 1;
      const src = Array.isArray(ch.notes) ? ch.notes : [];
      let list = [];
      for (let i = 0; i < src.length; i++) {
        const nt = src[i];
        if (!nt || typeof nt !== 'object') continue;
        const tick = Number(nt.tick), dur = Number(nt.dur), midi = Number(nt.midi);
        if (!isFinite(tick) || !isFinite(dur) || !isFinite(midi)) continue;
        if (tick < 0 || dur <= 0 || tick >= endTick) continue;
        const vel = clamp(num(nt.vel, 0.8), 0, 1);
        if (vel <= 0) continue;
        const endT = Math.min(tick + dur, endTick);
        const start0 = Math.round(tick * spt);
        const gateLen = Math.max(1, Math.round(endT * spt) - start0);
        let shifts = NO_SHIFT;
        if (sel) {
          shifts = [];
          for (let k = 0; k < sel.length; k++) {
            const r = sel[k];
            if ((start0 >= r.s0 && start0 < r.s1) ||
                (r.heldMin !== null && start0 >= r.heldMin && start0 < r.s0 && start0 + gateLen > r.s0)) shifts.push(r.shift);
          }
          if (!shifts.length) continue;
        }
        for (let k = 0; k < shifts.length; k++) {
        const ev = {
          start: start0 - shifts[k], gateLen: gateLen, killAge: Infinity, ch: c, idx: i, def: def, vel: vel,
          midi: drums ? Math.round(midi) : clamp(Math.round(midi), 12, 120),
          slide: 0, vib: 0, arp: null, piece: 0
        };
        if (drums) ev.piece = drumPiece(midi);
        else {
          ev.slide = clamp(Math.round(num(nt.slide, 0)), -24, 24);
          ev.vib = clamp(num(nt.vibrato, 0), 0, 1);
          if (Array.isArray(nt.arp) && nt.arp.length > 0) {
            const a = [];
            for (let k = 0; k < nt.arp.length && k < 16; k++) {
              const o = Number(nt.arp[k]);
              if (isFinite(o)) a.push(clamp(Math.round(o), -36, 36));
            }
            if (a.length > 1 || (a.length === 1 && a[0] !== 0)) ev.arp = a;
          }
        }
        list.push(ev);
        }
      }
      list.sort(function (a, b) { return a.start - b.start || a.idx - b.idx; });

      if (mono) {
        // one note per start time (highest for melodic roles, lowest for the bass), then steal
        const keepLow = ch.role === 'bass';
        const out = [];
        for (let i = 0; i < list.length; i++) {
          const e = list[i], last = out.length ? out[out.length - 1] : null;
          if (last && last.start === e.start) {
            if (keepLow ? e.midi < last.midi : e.midi > last.midi) out[out.length - 1] = e;
          } else out.push(e);
        }
        for (let i = 0; i + 1 < out.length; i++) out[i].killAge = out[i + 1].start - out[i].start;
        list = out;
      } else if (drums) {
        const lastByPiece = new Array(N_PIECES).fill(null);
        const out = [];
        for (let i = 0; i < list.length; i++) {
          const e = list[i], p = e.piece, prev = lastByPiece[p];
          if (prev && prev.start === e.start) {           // duplicate hit: keep the louder one
            if (e.vel > prev.vel) { prev.vel = e.vel; }
            continue;
          }
          if (prev && p !== CRASH && p !== RIDE) prev.killAge = Math.min(prev.killAge, e.start - prev.start);
          if (p === CHH || p === PHH) {                   // hi-hat choke
            const oh = lastByPiece[OHH];
            if (oh && oh.start < e.start) oh.killAge = Math.min(oh.killAge, e.start - oh.start);
          }
          lastByPiece[p] = e;
          out.push(e);
        }
        list = out;
      } else {
        // polyphonic: a retriggered pitch ends its own previous voice (no phasing build-up). Fast
        // attacks steal it with a short fade; slow attacks let it release naturally (no level dip).
        const slow = (def.a || 0) >= 0.03;
        const lastByMidi = new Array(128).fill(null);
        const out = [];
        for (let i = 0; i < list.length; i++) {
          const e = list[i], prev = lastByMidi[e.midi];
          if (prev && prev.start === e.start) continue;  // duplicate note
          if (prev) {
            const d = e.start - prev.start;
            if (slow) prev.gateLen = Math.min(prev.gateLen, d);
            else prev.killAge = Math.min(prev.killAge, d);
          }
          lastByMidi[e.midi] = e;
          out.push(e);
        }
        list = out;
      }
      for (let i = 0; i < list.length; i++) events.push(list[i]);
    }
    events.sort(function (a, b) { return a.start - b.start || a.ch - b.ch || a.idx - b.idx; });
    return events;
  }

  // ------------------------------------------------------------------------------------------------
  // Echo FIRs (SNES-style 8-tap, coefficients /128, unity DC gain, low-pass)
  // ------------------------------------------------------------------------------------------------
  const FIR_L = [12, 33, 43, 43, 19, -2, -13, -7].map(function (c) { return c / 128; });
  const FIR_R = [8, 30, 44, 42, 22, 0, -10, -8].map(function (c) { return c / 128; });
  const ECHO_CROSS = 0.3;


  // ------------------------------------------------------------------------------------------------
  // Master chain: SNES-style echo (8-tap FIR in the feedback path, cross-fed L/R), DC blocker, gentle
  // output low-pass, fixed gain, deterministic soft limiter and 16-bit quantization. All state lives in
  // the Float64Array S so the per-sample loop works on locals only.
  // ------------------------------------------------------------------------------------------------
  const MS_DCXL = 0, MS_DCYL = 1, MS_DCXR = 2, MS_DCYR = 3, MS_LPL = 4, MS_LPR = 5, MS_EP = 6, MS_DCR = 7,
    MS_HL = 8, MS_HR = 16, MS_SIZE = 24;

  function limit(x) {
    if (x > LIMIT_T) return LIMIT_T + (1 - LIMIT_T) * Math.tanh((x - LIMIT_T) / (1 - LIMIT_T));
    if (x < -LIMIT_T) return -LIMIT_T - (1 - LIMIT_T) * Math.tanh((-x - LIMIT_T) / (1 - LIMIT_T));
    return x;
  }

  function masterBlock(S, ebL, ebR, fb, wet, dryL, dryR, ecL, ecR, n, left, right, cs, peak) {
    let dcxL = S[MS_DCXL], dcyL = S[MS_DCYL], dcxR = S[MS_DCXR], dcyR = S[MS_DCYR], lpL = S[MS_LPL], lpR = S[MS_LPR];
    const DCR = S[MS_DCR];
    if (ebL !== null) {
      const eLen = ebL.length;
      let ep = S[MS_EP] | 0;
      let l0 = S[MS_HL], l1 = S[MS_HL + 1], l2 = S[MS_HL + 2], l3 = S[MS_HL + 3], l4 = S[MS_HL + 4], l5 = S[MS_HL + 5], l6 = S[MS_HL + 6], l7 = S[MS_HL + 7];
      let r0 = S[MS_HR], r1 = S[MS_HR + 1], r2 = S[MS_HR + 2], r3 = S[MS_HR + 3], r4 = S[MS_HR + 4], r5 = S[MS_HR + 5], r6 = S[MS_HR + 6], r7 = S[MS_HR + 7];
      const a0 = FIR_L[0], a1 = FIR_L[1], a2 = FIR_L[2], a3 = FIR_L[3], a4 = FIR_L[4], a5 = FIR_L[5], a6 = FIR_L[6], a7 = FIR_L[7];
      const b0 = FIR_R[0], b1 = FIR_R[1], b2 = FIR_R[2], b3 = FIR_R[3], b4 = FIR_R[4], b5 = FIR_R[5], b6 = FIR_R[6], b7 = FIR_R[7];
      const fs = fb * (1 - ECHO_CROSS), fx = fb * ECHO_CROSS;
      for (let i = 0; i < n; i++) {
        l7 = l6; l6 = l5; l5 = l4; l4 = l3; l3 = l2; l2 = l1; l1 = l0; l0 = ebL[ep];
        r7 = r6; r6 = r5; r5 = r4; r4 = r3; r3 = r2; r2 = r1; r1 = r0; r0 = ebR[ep];
        const fl = a0 * l0 + a1 * l1 + a2 * l2 + a3 * l3 + a4 * l4 + a5 * l5 + a6 * l6 + a7 * l7;
        const fr = b0 * r0 + b1 * r1 + b2 * r2 + b3 * r3 + b4 * r4 + b5 * r5 + b6 * r6 + b7 * r7;
        let wl = ecL[i] + fs * fl + fx * fr, wr = ecR[i] + fs * fr + fx * fl;
        if (wl < TINY && wl > -TINY) wl = 0;          // flush to zero: no denormals in long tails
        if (wr < TINY && wr > -TINY) wr = 0;
        ebL[ep] = wl; ebR[ep] = wr;
        if (++ep >= eLen) ep = 0;
        const l = dryL[i] + fl * wet, r = dryR[i] + fr * wet;
        let yl = l - dcxL + DCR * dcyL; if (yl < TINY && yl > -TINY) yl = 0; dcxL = l; dcyL = yl;
        let yr = r - dcxR + DCR * dcyR; if (yr < TINY && yr > -TINY) yr = 0; dcxR = r; dcyR = yr;
        let ol = (0.9 * yl + 0.1 * lpL) * MASTER_GAIN; lpL = yl;
        let or = (0.9 * yr + 0.1 * lpR) * MASTER_GAIN; lpR = yr;
        if (ol > LIMIT_T || ol < -LIMIT_T) ol = limit(ol);
        if (or > LIMIT_T || or < -LIMIT_T) or = limit(or);
        ol = (Math.round(ol * 32767) + 0) / 32767; if (ol > 1) ol = 1; else if (ol < -1) ol = -1;   // +0: no -0
        or = (Math.round(or * 32767) + 0) / 32767; if (or > 1) or = 1; else if (or < -1) or = -1;
        left[cs + i] = ol; right[cs + i] = or;
        if (ol > peak) peak = ol; else if (-ol > peak) peak = -ol;
        if (or > peak) peak = or; else if (-or > peak) peak = -or;
      }
      S[MS_EP] = ep;
      S[MS_HL] = l0; S[MS_HL + 1] = l1; S[MS_HL + 2] = l2; S[MS_HL + 3] = l3; S[MS_HL + 4] = l4; S[MS_HL + 5] = l5; S[MS_HL + 6] = l6; S[MS_HL + 7] = l7;
      S[MS_HR] = r0; S[MS_HR + 1] = r1; S[MS_HR + 2] = r2; S[MS_HR + 3] = r3; S[MS_HR + 4] = r4; S[MS_HR + 5] = r5; S[MS_HR + 6] = r6; S[MS_HR + 7] = r7;
    } else {
      for (let i = 0; i < n; i++) {
        const l = dryL[i], r = dryR[i];
        let yl = l - dcxL + DCR * dcyL; if (yl < TINY && yl > -TINY) yl = 0; dcxL = l; dcyL = yl;
        let yr = r - dcxR + DCR * dcyR; if (yr < TINY && yr > -TINY) yr = 0; dcxR = r; dcyR = yr;
        let ol = (0.9 * yl + 0.1 * lpL) * MASTER_GAIN; lpL = yl;
        let or = (0.9 * yr + 0.1 * lpR) * MASTER_GAIN; lpR = yr;
        if (ol > LIMIT_T || ol < -LIMIT_T) ol = limit(ol);
        if (or > LIMIT_T || or < -LIMIT_T) or = limit(or);
        ol = (Math.round(ol * 32767) + 0) / 32767; if (ol > 1) ol = 1; else if (ol < -1) ol = -1;   // +0: no -0
        or = (Math.round(or * 32767) + 0) / 32767; if (or > 1) or = 1; else if (or < -1) or = -1;
        left[cs + i] = ol; right[cs + i] = or;
        if (ol > peak) peak = ol; else if (-ol > peak) peak = -ol;
        if (or > peak) peak = or; else if (-or > peak) peak = -or;
      }
    }
    S[MS_DCXL] = dcxL; S[MS_DCYL] = dcyL; S[MS_DCXR] = dcxR; S[MS_DCYR] = dcyR; S[MS_LPL] = lpL; S[MS_LPR] = lpR;
    return peak;
  }

  // ------------------------------------------------------------------------------------------------
  // Renderer
  // ------------------------------------------------------------------------------------------------
  // win (optional, internal): { sel, s1 } renders only the selected notes, from silence, over
  // [min(first event start, sel[0].s0), s1) in song sample coordinates.
  function createRenderer(song, opts, win) {
    if (!song || typeof song !== 'object') throw new Error('C16.Synth: song inválida');
    opts = opts || {};
    let fs = Math.round(num(opts.sampleRate, SAMPLE_RATE));
    if (!(fs >= 8000 && fs <= 192000)) fs = SAMPLE_RATE;
    const tailSec = clamp(num(opts.tailSec, 2.0), 0, 60);
    const mutes = opts.mutes && typeof opts.mutes === 'object' ? opts.mutes : null;
    const channels = Array.isArray(song.channels) ? song.channels : [];
    const nCh = channels.length;

    const songSec = tickToSec(song, songEndTick(song, channels));
    const length = Math.max(1, Math.ceil((songSec + tailSec) * fs));

    // channel strips
    const chanInfo = [];
    for (let c = 0; c < nCh; c++) {
      const ch = channels[c];
      if (!ch || typeof ch !== 'object') { chanInfo.push(null); continue; }
      const def = resolveDef(ch);
      const vol = clamp(num(ch.volume, 0.8), 0, 1);
      const pan = clamp(num(ch.pan, 0), -1, 1);
      const send = clamp(num(ch.echo, 0), 0, 1);
      const ang = (pan + 1) * Math.PI / 4;
      const muted = !!(mutes && ch.id !== undefined && mutes[ch.id]);
      chanInfo.push({ def: def, muted: muted, aL: vol * Math.cos(ang), aR: vol * Math.sin(ang), send: send });
    }

    const tpb = song.ticksPerBeat > 0 ? song.ticksPerBeat : 48;
    const bpm = song.bpm > 0 ? song.bpm : 120;
    const arpStep = Math.round(clamp(60 / bpm / 16, 0.015, 0.05) * fs);   // ~1/64 note
    const fadeBlocks = Math.max(2, Math.ceil(0.004 * fs / CB));
    const events = buildEvents(song, fs, chanInfo, win ? win.sel : null);
    const spt = 60 / bpm / tpb * fs;
    let base = 0, end = length;                    // rendered span in song sample coordinates
    if (win) {
      base = win.sel[0].s0;
      if (events.length && events[0].start < base) base = events[0].start;
      end = Math.max(base + 1, win.s1);
    }
    const span = end - base;

    // echo
    const echo = song.echo && typeof song.echo === 'object' ? song.echo : null;
    const eDelay = echo ? clamp(num(echo.delayMs, 0), 0, 480) : 0;
    const eFb = echo ? clamp(num(echo.feedback, 0), 0, 0.75) : 0;
    const eMix = echo ? clamp(num(echo.mix, 0), 0, 0.5) : 0;
    let anySend = false;
    for (let c = 0; c < nCh; c++) if (chanInfo[c] && chanInfo[c].send > 0) anySend = true;
    const echoOn = eDelay > 0 && eMix > 0 && anySend;
    const eLen = echoOn ? Math.max(1, Math.round(eDelay * fs / 1000)) : 1;
    const ebL = new Float64Array(eLen), ebR = new Float64Array(eLen);

    // loop points
    let loopStartSample = null, loopEndSample = null;
    if (song.loop && typeof song.loop === 'object' && isFinite(song.loop.startTick) && isFinite(song.loop.endTick) &&
        song.loop.endTick > song.loop.startTick) {
      // same rounding as note starts, so the seam renders line up sample-exactly
      loopStartSample = clamp(Math.round(song.loop.startTick * spt), 0, length);
      loopEndSample = clamp(Math.round(song.loop.endTick * spt), 0, length);
    }

    const chunkReq = opts._chunkSamples > 0 ? opts._chunkSamples : 0.5 * fs;
    const CHUNK = Math.max(CB, Math.round(chunkReq / CB) * CB);
    const left = new Float32Array(span), right = new Float32Array(span);
    const busL = [], busR = [], busUsed = new Uint8Array(nCh);
    for (let c = 0; c < nCh; c++) { busL.push(new Float64Array(CHUNK)); busR.push(new Float64Array(CHUNK)); }
    const dryL = new Float64Array(CHUNK), dryR = new Float64Array(CHUNK);
    const ecL = new Float64Array(CHUNK), ecR = new Float64Array(CHUNK);

    // pools
    const voicePool = [], ksPool = [], excPool = [];
    let ksSize = 1; while (ksSize < fs / 16 + 8) ksSize <<= 1;
    const R = {
      fs: fs, fadeBlocks: fadeBlocks, arpStep: arpStep,
      takeKS: function () { const b = ksPool.pop(); if (b) { b.fill(0); return b; } return new Float32Array(ksSize); },
      takeExc: function () { return excPool.pop() || new Float32Array(ksSize); }
    };

    const active = [];
    let evIdx = 0, pos = base, peak = 0;
    const MS = new Float64Array(MS_SIZE);          // master chain state (DC blocker, filters, FIR, echo pos)
    MS[MS_DCR] = 1 - TWO_PI * 5 / fs;
    const wet = eMix;

    function step() {
      if (pos >= end) return true;
      const cs = pos, ce = Math.min(pos + CHUNK, end), n = ce - cs;
      while (evIdx < events.length && events[evIdx].start < ce) {
        const v = voicePool.pop() || new Voice();
        setupVoice(v, events[evIdx++], R);
        active.push(v);
      }
      for (let c = 0; c < nCh; c++) {
        if (busUsed[c]) { busL[c].fill(0, 0, CHUNK); busR[c].fill(0, 0, CHUNK); busUsed[c] = 0; }
      }
      let w = 0;
      for (let k = 0; k < active.length; k++) {
        const v = active[k];
        const from = v.start > cs ? v.start - cs : 0;
        if (from < n) { busUsed[v.ch] = 1; renderVoice(v, busL[v.ch], busR[v.ch], from, n); }
        if (v.dead) {
          if (v.ksBuf) { ksPool.push(v.ksBuf); excPool.push(v.ksExc); v.ksBuf = null; v.ksExc = null; }
          v.def = null; v.arp = null;
          voicePool.push(v);
        } else active[w++] = v;
      }
      active.length = w;

      dryL.fill(0, 0, n); dryR.fill(0, 0, n);
      if (echoOn) { ecL.fill(0, 0, n); ecR.fill(0, 0, n); }
      for (let c = 0; c < nCh; c++) {
        if (!busUsed[c]) continue;
        const info = chanInfo[c], bl = busL[c], br = busR[c], aL = info.aL, aR = info.aR;
        for (let i = 0; i < n; i++) { dryL[i] += bl[i] * aL; dryR[i] += br[i] * aR; }
        if (echoOn && info.send > 0) {
          const eL = aL * info.send, eR = aR * info.send;
          for (let i = 0; i < n; i++) { ecL[i] += bl[i] * eL; ecR[i] += br[i] * eR; }
        }
      }

      peak = masterBlock(MS, echoOn ? ebL : null, ebR, eFb, wet, dryL, dryR, ecL, ecR, n, left, right, cs - base, peak);
      pos = ce;
      return pos >= end;
    }

    return {
      length: length, base: base, span: span, fs: fs, spt: spt, left: left, right: right,
      loopStartSample: loopStartSample, loopEndSample: loopEndSample,
      step: step,
      done: function () { return pos >= end; },
      worked: function () { return pos - base; },
      result: function () {
        return {
          sampleRate: fs, length: length, durationSec: length / fs, left: left, right: right, peak: Math.fround(peak),
          loopStartSample: loopStartSample, loopEndSample: loopEndSample
        };
      }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Loop seam correction
  //
  // A game loop is played by jumping from loopEnd back to loopStart. In the linear render, the samples
  // after loopStart carry the release/echo tails of the intro, while after a jump they should carry the
  // tails of the loop's last bars. Two short renders from silence model both situations:
  //   X = notes starting in [loopStart - PRE, loopStart + T) (as in the linear render)
  //   Y = notes starting in [loopEnd - PRE, loopEnd) moved back by (loopEnd - loopStart),
  //       plus the notes starting in [loopStart, loopStart + T)
  // (notes still held at the start of a pre-roll are included too). The body-start notes are in both,
  // so monophonic voice stealing at the seam is modelled. diff = Y - X over [loopStart, loopStart + T),
  // faded to 0 over its last SEAM_FADE seconds; playing original[loopStart + k] + diff[k] after a jump
  // makes the wrap seamless. The correction is linear, so it composes with the linear render.
  // ------------------------------------------------------------------------------------------------
  const SEAM_PRE = 6, SEAM_T = 6, SEAM_HOLD = 20, SEAM_FADE = 0.2;

  function createJob(song, opts) {
    const main = createRenderer(song, opts, null);
    const fs = main.fs, ls = main.loopStartSample, le = main.loopEndSample;
    const parts = [main];
    let X = null, Y = null, TS = 0;
    if (ls !== null && le !== null && le - ls >= Math.round(0.25 * fs) && le <= main.length) {
      TS = Math.min(Math.round(SEAM_T * fs), le - ls);
      const pre = Math.round(SEAM_PRE * fs), hold = Math.round(SEAM_HOLD * fs);
      X = createRenderer(song, opts, { s1: ls + TS, sel: [
        { s0: ls - pre, s1: ls + TS, shift: 0, heldMin: ls - pre - hold }] });
      Y = createRenderer(song, opts, { s1: ls + TS, sel: [
        { s0: Math.max(ls, le - pre), s1: le, shift: le - ls, heldMin: Math.max(ls, le - pre - hold) },
        { s0: ls, s1: ls + TS, shift: 0, heldMin: null }] });
      parts.push(X, Y);
    }
    let total = 0;
    for (let i = 0; i < parts.length; i++) total += parts[i].span;
    let cur = 0;
    return {
      step: function () {            // one chunk of work; true when everything is done
        while (cur < parts.length && parts[cur].done()) cur++;
        if (cur >= parts.length) return true;
        parts[cur].step();
        while (cur < parts.length && parts[cur].done()) cur++;
        return cur >= parts.length;
      },
      progress: function () {
        let w = 0;
        for (let i = 0; i < parts.length; i++) w += parts[i].worked();
        return w / total;
      },
      result: function () {
        const res = main.result();
        res.loopSeam = null;
        if (X) {
          const left = new Float32Array(TS), right = new Float32Array(TS);
          const ox = ls - X.base, oy = ls - Y.base;
          const fade = Math.max(1, Math.min(Math.round(SEAM_FADE * fs), TS >> 2));
          for (let k = 0; k < TS; k++) {
            let g = 1;
            if (k >= TS - fade) g = 0.5 + 0.5 * Math.cos(Math.PI * (k - (TS - fade) + 1) / fade);
            left[k] = (Math.round((Y.left[oy + k] - X.left[ox + k]) * g * 32767) + 0) / 32767;
            right[k] = (Math.round((Y.right[oy + k] - X.right[ox + k]) * g * 32767) + 0) / 32767;
          }
          res.loopSeam = { startSample: ls, left: left, right: right };
        }
        return res;
      }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------------------------------------
  function renderSync(song, opts) {
    const job = createJob(song, opts);
    const onProgress = opts && typeof opts.onProgress === 'function' ? opts.onProgress : null;
    while (!job.step()) if (onProgress) onProgress(job.progress());
    if (onProgress) onProgress(1);
    return job.result();
  }

  function render(song, opts) {
    return new Promise(function (resolve, reject) {
      let job;
      const onProgress = opts && typeof opts.onProgress === 'function' ? opts.onProgress : null;
      const cancel = opts && opts.cancel && typeof opts.cancel === 'object' ? opts.cancel : null;
      function tick() {
        try {
          if (cancel && cancel.cancelled) { reject(new Error('cancelled')); return; }
          if (!job) job = createJob(song, opts);
          const done = job.step();
          if (onProgress) onProgress(done ? 1 : job.progress());
          if (done) resolve(job.result());
          else setTimeout(tick, 0);
        } catch (err) { reject(err); }
      }
      setTimeout(tick, 0);
    });
  }

  function toWAV(result) {
    const L = result.left, Rr = result.right || result.left;
    const n = Math.min(result.length !== undefined ? result.length : L.length, L.length, Rr.length);
    const sr = Math.round(result.sampleRate || SAMPLE_RATE);
    const buf = new ArrayBuffer(44 + n * 4);
    const dv = new DataView(buf);
    function str(o, s) { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVE');
    str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, n * 4, true);
    const pcm = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) {
      let a = Math.round(L[i] * 32767), b = Math.round(Rr[i] * 32767);
      pcm[2 * i] = a > 32767 ? 32767 : a < -32767 ? -32767 : a;
      pcm[2 * i + 1] = b > 32767 ? 32767 : b < -32767 ? -32767 : b;
    }
    const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
    if (littleEndian) new Int16Array(buf, 44, n * 2).set(pcm);
    else for (let i = 0; i < n * 2; i++) dv.setInt16(44 + 2 * i, pcm[i], true);
    return buf;
  }

  return {
    SAMPLE_RATE: SAMPLE_RATE,
    INSTRUMENTS: INSTRUMENTS,
    renderSync: renderSync,
    render: render,
    toWAV: toWAV,
    tickToSec: tickToSec
  };
});
