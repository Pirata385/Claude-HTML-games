/*
 * Compositor HD — synthesized drum kits (kind 'drums', DESIGN.md §8).
 *
 * One voice per hit. A piece is a recipe of components, each with its own exponential envelope:
 *   t / t2  pitched sines with an exponential pitch sweep (kick, toms, snare body, congas, bells)
 *   n       filtered noise (LP/BP/HP SVF) with optional start delay, hold (gated snare), filter sweep
 *   c       click: short band-passed noise burst (beater, stick)
 *   b / b2  noise bursts (claps: several quick hits through a band-pass)
 *   m       metallic bank: 6 square oscillators (808 hat ratios, or 540/800 Hz cowbell) -> BP/HP
 *   sc      scratch: band-pass noise swept back and forth ("wiki-wiki")
 * then drive (softClip), post low-pass, pan. Velocity scales level (and brightness on acoustic kits),
 * `accent` adds +.15 velocity. Acoustic-family kits vary pitch slightly per hit (seeded round robin).
 * Kit inserts: short room (acoustic, metal), saturation + LP 7 kHz (lo-fi), smash + air (breakbeat).
 * Every kit answers 29, 31, 35-57, 62-64, 70, 82; other notes use the nearest mapped note.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js'), require('./instruments.js'));
  else factory(root.HD.DSP, root.HD.Instruments);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP, Instruments) {
  'use strict';
  const M = DSP.M;
  const L = Instruments.lib;
  const { BaseVoice, CTRL, INV31 } = L;
  const SIN = DSP.SIN;
  const FLUSH = DSP.FLUSH;
  const LOG2_1000 = 9.965784284662087;

  // GM note -> piece name
  const GM_EXPLICIT = [[29, 'scratch'], [31, 'sticks'], [35, 'kick2'], [36, 'kick'], [37, 'rim'], [38, 'snare'],
    [39, 'clap'], [40, 'snare2'], [41, 'tom1'], [42, 'chh'], [43, 'tom2'], [44, 'phh'], [45, 'tom3'], [46, 'ohh'],
    [47, 'tom4'], [48, 'tom5'], [49, 'crash'], [50, 'tom6'], [51, 'ride'], [52, 'china'], [53, 'bell'], [54, 'tamb'],
    [55, 'splash'], [56, 'cowbell'], [57, 'crash2'], [62, 'congaMute'], [63, 'congaOpen'], [64, 'congaLow'],
    [70, 'shaker'], [82, 'shaker2']];
  const GM_MAP = [];
  for (let n = 0; n < 128; n++) {
    let best = GM_EXPLICIT[0], bd = 1e9;
    for (const e of GM_EXPLICIT) { const d = Math.abs(e[0] - n); if (d < bd) { bd = d; best = e; } }
    GM_MAP.push(best[1]);
  }
  const PIECES = {};
  for (const e of GM_EXPLICIT) PIECES[e[0]] = e[1];
  const HAT = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
  const COW = [540, 800];
  const NT = { lp: 0, bp: 1, hp: 2 };

  // ------------------------------------------------------------------------------------------------
  // Piece recipes (helpers keep the kit tables short)
  //   t:  [f0, f1, pitchTau, amp, t60]       n: [type, f, q, amp, t60, start, hold, fEnd, fTau]
  //   c:  [amp, tau, f, q]                     b: [count, gap, amp, tau, f, q]
  //   m:  [scale, type, f, q, amp, t60, cow]   sc: [rateHz, baseHz, octaves, amp, t60]
  //   g gain, pan, d drive, lp post low-pass Hz, atk attack s, vs velocity->brightness, rr round robin
  // ------------------------------------------------------------------------------------------------
  function tom(f, o) {
    const p = Object.assign({ g: 1, pan: 0, sw: 1.45, ptau: 0.07, t60: 0.55, noise: 0.12, nf: 2600 }, o || {});
    return { g: p.g, pan: p.pan, t: [f * p.sw, f, p.ptau, 1, p.t60], t2: [f * 1.5 * p.sw, f * 1.5, p.ptau, 0.18, p.t60 * 0.5],
      n: ['lp', p.nf, 0.7, p.noise, 0.12], d: p.d || 0, vs: p.vs || 0, rr: p.rr || 0 };
  }
  function toms(base, o) {
    // 41 low floor .. 50 high: 6 GM toms, kits with "3 toms" share pitches in pairs
    const r = o && o.three ? [1, 1, 1.32, 1.32, 1.75, 1.75] : [1, 1.17, 1.36, 1.6, 1.85, 2.2];
    const pans = [-0.45, -0.3, -0.12, 0.05, 0.2, 0.35];
    const names = ['tom1', 'tom2', 'tom3', 'tom4', 'tom5', 'tom6'];
    const out = {};
    for (let i = 0; i < 6; i++) out[names[i]] = tom(base * r[i], Object.assign({ pan: pans[i] }, o || {}));
    return out;
  }
  const conga808 = {
    congaMute: { g: 0.7, pan: 0.25, t: [395, 370, 0.006, 1, 0.12] },
    congaOpen: { g: 0.75, pan: 0.15, t: [345, 330, 0.008, 1, 0.32] },
    congaLow: { g: 0.8, pan: -0.15, t: [235, 220, 0.01, 1, 0.38] }
  };
  const congaAc = {
    congaMute: { g: 0.6, pan: 0.25, t: [420, 380, 0.004, 1, 0.08], n: ['bp', 2500, 1.2, 0.4, 0.04], vs: 0.5, rr: 1 },
    congaOpen: { g: 0.65, pan: 0.15, t: [360, 335, 0.006, 1, 0.28], n: ['bp', 1800, 1.0, 0.25, 0.05], vs: 0.5, rr: 1 },
    congaLow: { g: 0.7, pan: -0.15, t: [250, 225, 0.008, 1, 0.34], n: ['bp', 1400, 1.0, 0.2, 0.05], vs: 0.5, rr: 1 }
  };
  const common = {
    scratch: { g: 0.6, sc: [7, 650, 2.0, 1, 0.22], lp: 6000 },
    sticks: { g: 0.5, t: [2600, 2500, 0.01, 0.5, 0.03], n: ['bp', 3200, 2.2, 0.8, 0.035], c: [0.6, 0.0006, 4500, 1] },
    cowbell: { g: 0.5, pan: 0.2, m: [1, 'bp', 900, 1.6, 1, 0.42, 1], c: [0.25, 0.0015, 2200, 1.5] },
    tamb: { g: 0.45, pan: -0.25, b: [3, 0.012, 0.6, 0.01, 7500, 0.8], m: [2.9, 'hp', 8000, 0.8, 0.5, 0.2], n: ['hp', 8500, 0.8, 0.35, 0.18] },
    shaker: { g: 0.4, pan: 0.3, atk: 0.012, n: ['hp', 6500, 0.9, 1, 0.13] },
    shaker2: { g: 0.4, pan: -0.3, atk: 0.01, n: ['hp', 7000, 0.9, 1, 0.11] }
  };
  function hats808(scale, t60c, t60o, bright) {
    const f = bright || 7500;
    return {
      chh: { g: 0.5, pan: 0.3, m: [scale, 'hp', f, 0.8, 1, t60c], n: ['hp', f + 1500, 0.7, 0.35, t60c * 0.8] },
      phh: { g: 0.38, pan: 0.3, m: [scale, 'hp', f, 0.8, 1, t60c * 0.6], n: ['hp', f + 1500, 0.7, 0.3, t60c * 0.5] },
      ohh: { g: 0.45, pan: 0.3, m: [scale, 'hp', f - 500, 0.8, 1, t60o], n: ['hp', f + 1000, 0.7, 0.35, t60o * 0.8] }
    };
  }
  function cymbals(o) {
    const p = Object.assign({ scale: 2.4, f: 4200, t60: 2.0, g: 0.48 }, o || {});
    return {
      crash: { g: p.g, pan: -0.35, atk: 0.0015, n: ['hp', p.f, 0.7, 0.7, p.t60], m: [p.scale, 'hp', p.f + 500, 0.7, 0.6, p.t60 * 0.8] },
      crash2: { g: p.g, pan: 0.4, atk: 0.0015, n: ['hp', p.f * 1.1, 0.7, 0.7, p.t60 * 0.9], m: [p.scale * 1.08, 'hp', p.f + 700, 0.7, 0.6, p.t60 * 0.75] },
      splash: { g: p.g * 0.85, pan: 0.25, atk: 0.001, n: ['hp', p.f * 1.4, 0.7, 0.7, p.t60 * 0.45], m: [p.scale * 1.25, 'hp', p.f * 1.5, 0.7, 0.6, p.t60 * 0.4] },
      china: { g: p.g, pan: -0.5, atk: 0.001, n: ['bp', 3600, 1.1, 0.75, p.t60 * 0.75], m: [p.scale * 0.85, 'bp', 3000, 1.5, 0.9, p.t60 * 0.7] },
      ride: { g: p.g * 0.75, pan: 0.35, t: [3150, 3150, 1, 0.12, p.t60 * 0.8], m: [p.scale * 1.1, 'bp', 6000, 0.6, 0.55, p.t60 * 0.9],
        n: ['hp', 6500, 0.7, 0.22, p.t60 * 0.7], c: [0.35, 0.0015, 5000, 1.2] },
      bell: { g: p.g * 0.75, pan: 0.35, t: [2450, 2450, 1, 0.6, p.t60 * 0.6], t2: [3680, 3680, 1, 0.3, p.t60 * 0.45],
        m: [p.scale * 1.2, 'bp', 5200, 0.8, 0.35, p.t60 * 0.6] }
    };
  }

  // Kits ---------------------------------------------------------------------------------------------
  const KITS = {};
  KITS.kit808 = Object.assign({}, common, conga808, toms(85, { sw: 1.25, ptau: 0.08, t60: 0.7, noise: 0.05 }), hats808(1, 0.11, 0.75),
    cymbals({ scale: 2.2, f: 5200, t60: 2.4 }), {
      kick: { g: 0.6, t: [125, 48, 0.038, 1, 1.0], c: [0.12, 0.001, 1800, 1], d: 1.25 },
      kick2: { g: 0.6, t: [110, 44, 0.045, 1, 1.4], d: 1.2 },
      snare: { g: 0.5, t: [238, 232, 0.05, 0.6, 0.18], t2: [476, 468, 0.05, 0.32, 0.11], n: ['hp', 1900, 0.7, 0.6, 0.24] },
      snare2: { g: 0.5, t: [250, 244, 0.05, 0.55, 0.15], t2: [500, 490, 0.05, 0.3, 0.1], n: ['hp', 2300, 0.7, 0.7, 0.2] },
      rim: { g: 0.45, t: [1667, 1667, 1, 0.6, 0.03], t2: [455, 455, 1, 0.45, 0.04], n: ['hp', 3000, 0.8, 0.3, 0.025] },
      clap: { g: 0.55, b: [4, 0.0095, 1, 0.006, 1100, 1.2], n: ['bp', 1100, 1.0, 0.65, 0.33, 0.03] }
    });
  KITS.kit909 = Object.assign({}, common, conga808, toms(90, { sw: 1.6, ptau: 0.05, t60: 0.45, noise: 0.15, d: 1.2 }),
    cymbals({ scale: 2.6, f: 4600, t60: 1.8 }), {
      kick: { g: 0.6, t: [235, 52, 0.022, 1, 0.38], c: [0.55, 0.0016, 3400, 1.1], d: 2.2, lp: 9000 },
      kick2: { g: 0.6, t: [210, 48, 0.025, 1, 0.48], c: [0.4, 0.0015, 3000, 1.1], d: 1.9, lp: 8000 },
      snare: { g: 0.5, t: [205, 182, 0.03, 0.6, 0.16], t2: [330, 318, 0.03, 0.28, 0.1], n: ['hp', 2600, 0.6, 0.9, 0.27], d: 1.2 },
      snare2: { g: 0.5, t: [220, 196, 0.03, 0.55, 0.13], t2: [350, 338, 0.03, 0.25, 0.09], n: ['hp', 3200, 0.6, 0.95, 0.22], d: 1.2 },
      rim: { g: 0.45, t: [500, 500, 1, 0.6, 0.03], t2: [1700, 1700, 1, 0.4, 0.02], n: ['bp', 2500, 1.5, 0.5, 0.03] },
      clap: { g: 0.55, b: [3, 0.0105, 1, 0.005, 1200, 1.1], n: ['bp', 1200, 1.0, 0.6, 0.3, 0.025] },
      chh: { g: 0.45, pan: 0.3, m: [1.6, 'hp', 8500, 0.8, 0.75, 0.09], n: ['hp', 9000, 0.7, 0.5, 0.075] },
      phh: { g: 0.36, pan: 0.3, m: [1.6, 'hp', 8500, 0.8, 0.75, 0.055], n: ['hp', 9000, 0.7, 0.45, 0.045] },
      ohh: { g: 0.42, pan: 0.3, m: [1.6, 'hp', 8000, 0.8, 0.75, 0.55], n: ['hp', 8500, 0.7, 0.5, 0.45] }
    });
  KITS.kitTrap = Object.assign({}, KITS.kit808, hats808(1.9, 0.05, 0.4, 9500), {
    kick: { g: 0.6, t: [180, 50, 0.026, 1, 0.48], c: [0.35, 0.0011, 4000, 1.2], d: 1.7 },
    kick2: { g: 0.6, t: [140, 46, 0.035, 1, 0.9], c: [0.15, 0.001, 3000, 1], d: 1.4 },
    snare: { g: 0.5, t: [205, 188, 0.025, 0.55, 0.14], n: ['hp', 3000, 0.7, 0.95, 0.22], c: [0.3, 0.001, 5000, 1], d: 1.35 },
    snare2: { g: 0.5, t: [225, 205, 0.025, 0.5, 0.12], n: ['hp', 3600, 0.7, 1, 0.2], d: 1.3 },
    clap: { g: 0.55, b: [4, 0.0075, 1, 0.005, 1350, 1.3], b2: [3, 0.011, 0.7, 0.007, 2300, 1.6],
      n: ['bp', 1000, 0.8, 0.55, 0.28, 0.025], c: [0.3, 0.002, 6000, 0.8] }
  });
  const acoustic = Object.assign({}, common, congaAc, toms(82, { three: true, sw: 1.38, ptau: 0.09, t60: 0.65, noise: 0.14, vs: 0.6, rr: 1, d: 1.1 }),
    cymbals({ scale: 3.0, f: 4000, t60: 2.2 }), {
      kick: { g: 0.6, t: [112, 58, 0.03, 1, 0.34], t2: [180, 75, 0.02, 0.25, 0.12], c: [0.5, 0.0018, 3000, 1.1],
        n: ['lp', 1100, 0.7, 0.15, 0.08], d: 1.3, vs: 0.6, rr: 1 },
      kick2: { g: 0.6, t: [100, 54, 0.035, 1, 0.4], c: [0.4, 0.0018, 2600, 1.1], n: ['lp', 900, 0.7, 0.15, 0.08], d: 1.2, vs: 0.6, rr: 1 },
      snare: { g: 0.5, t: [192, 176, 0.02, 0.5, 0.13], t2: [332, 320, 0.02, 0.25, 0.08], n: ['bp', 4800, 0.45, 0.95, 0.28],
        c: [0.35, 0.0012, 2600, 1.2], d: 1.15, vs: 0.8, rr: 1 },
      snare2: { g: 0.5, t: [205, 188, 0.02, 0.45, 0.11], t2: [350, 338, 0.02, 0.22, 0.07], n: ['bp', 5500, 0.45, 1, 0.24],
        c: [0.4, 0.001, 3000, 1.2], d: 1.2, vs: 0.8, rr: 1 },
      rim: { g: 0.45, t: [1750, 1700, 0.01, 0.5, 0.035], n: ['bp', 2200, 2.0, 0.7, 0.04], c: [0.5, 0.0006, 4000, 1], vs: 0.5, rr: 1 },
      clap: { g: 0.5, b: [3, 0.011, 1, 0.006, 1300, 1.1], n: ['bp', 1300, 1.0, 0.5, 0.2, 0.03] },
      chh: { g: 0.42, pan: 0.3, m: [1.25, 'hp', 7500, 0.9, 0.55, 0.07], n: ['hp', 7000, 0.7, 0.6, 0.07], vs: 0.7, rr: 1 },
      phh: { g: 0.34, pan: 0.3, m: [1.25, 'hp', 7000, 0.9, 0.5, 0.05], n: ['hp', 6500, 0.7, 0.5, 0.045], c: [0.2, 0.002, 1500, 1], vs: 0.6, rr: 1 },
      ohh: { g: 0.42, pan: 0.3, m: [1.25, 'hp', 7000, 0.9, 0.55, 0.9], n: ['hp', 6500, 0.7, 0.6, 0.8], vs: 0.7, rr: 1 }
    });
  KITS.kitAcoustic = acoustic;
  KITS.kitMetal = Object.assign({}, acoustic, cymbals({ scale: 3.1, f: 4200, t60: 1.8, g: 0.5 }), {
    kick: { g: 0.6, t: [150, 62, 0.018, 1, 0.17], c: [0.9, 0.0012, 4000, 1.2], n: ['lp', 1500, 0.7, 0.1, 0.05], d: 1.5, vs: 0.4, rr: 1 },
    kick2: { g: 0.6, t: [150, 62, 0.018, 1, 0.17], c: [0.9, 0.0012, 4000, 1.2], n: ['lp', 1500, 0.7, 0.1, 0.05], d: 1.5, vs: 0.4, rr: 1 },
    snare: { g: 0.5, t: [232, 214, 0.015, 0.55, 0.1], n: ['hp', 3400, 0.6, 0.95, 0.19], c: [0.55, 0.001, 3000, 1.2], d: 1.6, vs: 0.6, rr: 1 },
    china: { g: 0.5, pan: -0.5, atk: 0.001, n: ['bp', 3800, 1.2, 0.55, 1.3], m: [2.1, 'bp', 3200, 1.6, 1, 1.5] }
  }, toms(78, { three: true, sw: 1.3, ptau: 0.06, t60: 0.5, noise: 0.2, d: 1.3, vs: 0.5, rr: 1 }));
  KITS.kitLofi = Object.assign({}, acoustic, hats808(1.1, 0.08, 0.5, 6500), {
    kick: { g: 0.6, t: [105, 50, 0.035, 1, 0.42], c: [0.2, 0.002, 1800, 1], n: ['lp', 700, 0.7, 0.12, 0.06], d: 1.7, rr: 1 },
    kick2: { g: 0.6, t: [118, 47, 0.04, 1, 0.6], d: 1.6 },
    snare: { g: 0.5, t: [185, 172, 0.02, 0.5, 0.15], n: ['bp', 3500, 0.5, 0.85, 0.26], c: [0.25, 0.0015, 2000, 1], d: 1.6, vs: 0.6, rr: 1 },
    rim: { g: 0.45, t: [1600, 1550, 0.01, 0.45, 0.04], n: ['bp', 2000, 1.8, 0.6, 0.045], d: 1.3, rr: 1 },
    clap: { g: 0.5, b: [3, 0.0115, 1, 0.006, 1000, 1.0], n: ['bp', 1000, 1.0, 0.5, 0.25, 0.03], d: 1.4 },
    shaker: { g: 0.4, pan: 0.3, atk: 0.012, n: ['bp', 4200, 0.8, 1, 0.13] },
    shaker2: { g: 0.4, pan: -0.3, atk: 0.01, n: ['bp', 4600, 0.8, 1, 0.11] }
  });
  KITS.kitBreak = Object.assign({}, acoustic, {
    kick: { g: 0.6, t: [125, 56, 0.026, 1, 0.3], c: [0.6, 0.0015, 3600, 1.1], n: ['lp', 1400, 0.7, 0.18, 0.07], d: 1.6, vs: 0.5, rr: 1 },
    snare: { g: 0.5, t: [210, 190, 0.018, 0.5, 0.12], t2: [350, 335, 0.018, 0.25, 0.08], n: ['hp', 2600, 0.55, 1, 0.3],
      c: [0.45, 0.001, 3500, 1.2], d: 1.5, vs: 0.7, rr: 1 },
    chh: { g: 0.42, pan: 0.3, m: [1.35, 'hp', 8500, 0.9, 0.55, 0.06], n: ['hp', 8500, 0.7, 0.65, 0.06], vs: 0.6, rr: 1 },
    ride: { g: 0.38, pan: 0.35, t: [3300, 3300, 1, 0.14, 1.4], m: [3.3, 'bp', 6500, 0.6, 0.6, 1.6], n: ['hp', 7000, 0.7, 0.3, 1.2],
      c: [0.4, 0.0015, 5500, 1.2] }
  });
  KITS.kitFunk = Object.assign({}, KITS.kit808, conga808, toms(110, { sw: 1.2, ptau: 0.06, t60: 0.6, noise: 0.03 }), {
    kick: { g: 0.6, t: [118, 44, 0.045, 1, 1.25], c: [0.1, 0.001, 1500, 1], d: 1.35 },
    kick2: { g: 0.6, t: [105, 41, 0.05, 1, 1.6], d: 1.3 },
    clap: { g: 0.55, b: [3, 0.008, 1, 0.004, 1300, 1.3], n: ['bp', 1300, 1.1, 0.5, 0.12, 0.02] },
    rim: { g: 0.45, t: [1667, 1667, 1, 0.6, 0.035], t2: [455, 455, 1, 0.5, 0.045], n: ['hp', 3000, 0.8, 0.3, 0.025] },
    tamb: { g: 0.45, pan: -0.25, b: [2, 0.013, 0.7, 0.01, 7500, 0.8], m: [2.8, 'hp', 8000, 0.8, 0.55, 0.19], n: ['hp', 8000, 0.8, 0.35, 0.16] }
  });
  KITS.kitSynthwave = Object.assign({}, common, conga808, toms(95, { sw: 2.2, ptau: 0.09, t60: 0.55, noise: 0.08 }),
    cymbals({ scale: 2.6, f: 4800, t60: 2.2 }), hats808(1.4, 0.08, 0.5, 8000), {
      kick: { g: 0.6, t: [140, 54, 0.032, 1, 0.33], c: [0.3, 0.0015, 2500, 1], d: 1.35 },
      kick2: { g: 0.6, t: [125, 50, 0.036, 1, 0.42], c: [0.25, 0.0015, 2200, 1], d: 1.3 },
      // gated snare: dense noise held ~250 ms then cut
      snare: { g: 0.5, t: [188, 178, 0.02, 0.5, 0.25], n: ['bp', 4200, 0.45, 0.9, 1.6, 0, 0.25], c: [0.3, 0.0012, 2500, 1], d: 1.25 },
      snare2: { g: 0.5, t: [200, 190, 0.02, 0.45, 0.2], n: ['bp', 4800, 0.45, 0.95, 1.6, 0, 0.22], d: 1.25 },
      rim: { g: 0.45, t: [1667, 1667, 1, 0.55, 0.03], t2: [455, 455, 1, 0.45, 0.04], n: ['hp', 3000, 0.8, 0.3, 0.025] },
      clap: { g: 0.55, b: [4, 0.011, 1, 0.006, 1000, 1.0], n: ['bp', 1000, 1.0, 0.6, 0.32, 0.035] }
    });

  // Calibrated per-piece output factors: CAL[kit][piece] = TARGET / measured peak at vel 1 (no insert).
  const TARGET = { kick: 0.62, kick2: 0.62, snare: 0.58, snare2: 0.56, clap: 0.55, rim: 0.42, sticks: 0.4,
    chh: 0.36, phh: 0.28, ohh: 0.38, crash: 0.45, crash2: 0.45, splash: 0.4, china: 0.45, ride: 0.33, bell: 0.36,
    tom1: 0.55, tom2: 0.55, tom3: 0.55, tom4: 0.52, tom5: 0.52, tom6: 0.5, cowbell: 0.4, tamb: 0.36,
    shaker: 0.26, shaker2: 0.26, congaMute: 0.45, congaOpen: 0.48, congaLow: 0.5, scratch: 0.4 };
  const CAL = {
    kit808: { scratch: 0.6394, sticks: 0.6843, kick2: 1.039, kick: 1.038, rim: 0.9023, snare: 0.8423, clap: 1.694, snare2: 0.8417, tom1: 0.3842, chh: 0.9206, tom2: 0.4083, phh: 0.9961, tom3: 0.4528, ohh: 0.751, tom4: 0.4468, tom5: 0.3975, crash: 0.6203, tom6: 0.3576, ride: 0.7503, china: 0.4628, bell: 0.6843, tamb: 0.8827, splash: 0.879, cowbell: 0.3366, crash2: 0.6357, congaMute: 0.5671, congaOpen: 0.5854, congaLow: 0.5738, shaker: 0.8172, shaker2: 0.8229 },
    kit909: { scratch: 0.6394, sticks: 0.6843, kick2: 1.023, kick: 1.027, rim: 1.09, snare: 1.027, clap: 1.738, snare2: 0.9939, tom1: 0.4126, chh: 0.8858, tom2: 0.4331, phh: 0.9044, tom3: 0.4743, ohh: 0.851, tom4: 0.4726, tom5: 0.432, crash: 0.6678, tom6: 0.3916, ride: 0.7503, china: 0.4813, bell: 0.7623, tamb: 0.8827, splash: 0.7566, cowbell: 0.3366, crash2: 0.6934, congaMute: 0.5671, congaOpen: 0.5854, congaLow: 0.5738, shaker: 0.8172, shaker2: 0.8229 },
    kitTrap: { scratch: 0.6394, sticks: 0.6843, kick2: 1.031, kick: 1.023, rim: 0.9023, snare: 1.058, clap: 0.9656, snare2: 1.012, tom1: 0.3842, chh: 0.8215, tom2: 0.4083, phh: 0.8851, tom3: 0.4528, ohh: 0.6948, tom4: 0.4468, tom5: 0.3975, crash: 0.6203, tom6: 0.3576, ride: 0.7503, china: 0.4628, bell: 0.6843, tamb: 0.8827, splash: 0.879, cowbell: 0.3366, crash2: 0.6357, congaMute: 0.5671, congaOpen: 0.5854, congaLow: 0.5738, shaker: 0.8172, shaker2: 0.8229 },
    kitAcoustic: { scratch: 0.6394, sticks: 0.6843, kick2: 1.024, kick: 0.9637, rim: 1.058, snare: 1.236, clap: 1.603, snare2: 1.198, tom1: 0.4052, chh: 1.056, tom2: 0.4315, phh: 1.174, tom3: 0.4813, ohh: 0.8971, tom4: 0.4775, tom5: 0.4225, crash: 0.585, tom6: 0.3767, ride: 0.6917, china: 0.3931, bell: 0.7248, tamb: 0.8827, splash: 0.7062, cowbell: 0.3366, crash2: 0.588, congaMute: 0.6223, congaOpen: 0.6432, congaLow: 0.6245, shaker: 0.8172, shaker2: 0.8229 },
    kitMetal: { scratch: 0.6394, sticks: 0.6843, kick2: 0.9605, kick: 0.9605, rim: 1.058, snare: 1.107, clap: 1.603, snare2: 1.198, tom1: 0.4135, chh: 1.056, tom2: 0.4404, phh: 1.174, tom3: 0.4876, ohh: 0.8971, tom4: 0.4837, tom5: 0.4308, crash: 0.5573, tom6: 0.3841, ride: 0.6641, china: 0.4168, bell: 0.6799, tamb: 0.8827, splash: 0.71, cowbell: 0.3366, crash2: 0.5575, congaMute: 0.6223, congaOpen: 0.6432, congaLow: 0.6245, shaker: 0.8172, shaker2: 0.8229 },
    kitLofi: { scratch: 0.6394, sticks: 0.6843, kick2: 1.04, kick: 1.033, rim: 1.242, snare: 1.331, clap: 1.684, snare2: 1.198, tom1: 0.4052, chh: 0.9418, tom2: 0.4315, phh: 1.069, tom3: 0.4813, ohh: 0.7327, tom4: 0.4775, tom5: 0.4225, crash: 0.585, tom6: 0.3767, ride: 0.6917, china: 0.3931, bell: 0.7248, tamb: 0.8827, splash: 0.7062, cowbell: 0.3366, crash2: 0.588, congaMute: 0.6223, congaOpen: 0.6432, congaLow: 0.6245, shaker: 1.417, shaker2: 1.619 },
    kitBreak: { scratch: 0.6394, sticks: 0.6843, kick2: 1.024, kick: 0.9995, rim: 1.058, snare: 1.089, clap: 1.603, snare2: 1.198, tom1: 0.4052, chh: 1.081, tom2: 0.4315, phh: 1.174, tom3: 0.4813, ohh: 0.8971, tom4: 0.4775, tom5: 0.4225, crash: 0.585, tom6: 0.3767, ride: 0.5723, china: 0.3931, bell: 0.7248, tamb: 0.8827, splash: 0.7062, cowbell: 0.3366, crash2: 0.588, congaMute: 0.6223, congaOpen: 0.6432, congaLow: 0.6245, shaker: 0.8172, shaker2: 0.8229 },
    kitFunk: { scratch: 0.6394, sticks: 0.6843, kick2: 1.038, kick: 1.036, rim: 0.8568, snare: 0.8423, clap: 1.165, snare2: 0.8417, tom1: 0.3857, chh: 0.9206, tom2: 0.4089, phh: 0.9961, tom3: 0.4489, ohh: 0.751, tom4: 0.4414, tom5: 0.4022, crash: 0.6203, tom6: 0.3606, ride: 0.7503, china: 0.4628, bell: 0.6843, tamb: 0.7769, splash: 0.879, cowbell: 0.3366, crash2: 0.6357, congaMute: 0.5671, congaOpen: 0.5854, congaLow: 0.5738, shaker: 0.8172, shaker2: 0.8229 },
    kitSynthwave: { scratch: 0.6394, sticks: 0.6843, kick2: 1.034, kick: 1.022, rim: 0.9406, snare: 1.332, clap: 1.902, snare2: 1.284, tom1: 0.3725, chh: 0.7413, tom2: 0.4026, phh: 0.8842, tom3: 0.4509, ohh: 0.7391, tom4: 0.4567, tom5: 0.4066, crash: 0.646, tom6: 0.3604, ride: 0.7503, china: 0.4554, bell: 0.7608, tamb: 0.8827, splash: 0.7466, cowbell: 0.3366, crash2: 0.6839, congaMute: 0.5671, congaOpen: 0.5854, congaLow: 0.5738, shaker: 0.8172, shaker2: 0.8229 }
  };

  // ------------------------------------------------------------------------------------------------
  // Drum voice
  // ------------------------------------------------------------------------------------------------
  function svfSet(o, f, q, sr) { return L.svf(f, q, sr, o); }
  class DrumVoice extends BaseVoice {
    constructor(env, kit, kitKey) {
      super(env);
      this.kit = kit; this.kitKey = kitKey;
      this.acc = new Float64Array(CTRL);
      // tones
      this.tp = new Float64Array(2); this.tf = new Float64Array(2); this.tfe = new Float64Array(2); this.tk = new Float64Array(2);
      this.ta = new Float64Array(2); this.tak = new Float64Array(2); this.nt = 0;
      // noise
      this.nc = { a1: 0, a2: 0, a3: 0, k: 0 }; this.nOn = false; this.nType = 0; this.na = 0; this.nak = 1; this.nAmp = 0;
      this.nStart = 0; this.nHold = 0; this.nCut = 1; this.nF = 0; this.nFe = 0; this.nFk = 1; this.nQ = 1; this.n1 = 0; this.n2 = 0;
      // click
      this.cc = { a1: 0, a2: 0, a3: 0, k: 0 }; this.ca = 0; this.cak = 0; this.c1 = 0; this.c2 = 0;
      // bursts (two sets)
      this.bc = [{ a1: 0, a2: 0, a3: 0, k: 0 }, { a1: 0, a2: 0, a3: 0, k: 0 }];
      this.bLeft = new Float64Array(2); this.bNext = new Float64Array(2); this.bGap = new Float64Array(2);
      this.bAmp = new Float64Array(2); this.bA = new Float64Array(2); this.bK = new Float64Array(2); this.bz = new Float64Array(4);
      // metal
      this.mph = new Int32Array(6); this.minc = new Int32Array(6); this.mN = 0; this.mc = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.mType = 0; this.ma = 0; this.mak = 1; this.m1 = 0; this.m2 = 0; this.mNorm = 1; this.mCow = false;
      this.mT0 = DSP.getTable('square', 540, env.sr); this.mT1 = this.mT0;
      // scratch
      this.scOn = false; this.scRate = 0; this.scBase = 0; this.scOct = 0; this.sz1 = 0; this.sz2 = 0; this.sc = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.on0 = false; this.on1 = false; this.cOn = false; this.mOn = false; this.sOn = false; this.bOn0 = false; this.bOn1 = false;
      this.ns = 1; this.cs = 1; this.ss = 1; this.bs = new Int32Array(2); this.drive = 0; this.dn = 1; this.lpC = 1; this.lp = 0; this.gl = 1; this.gr = 1; this.amp = 0;
      this.tailSamples = Math.round(4 * env.sr);
    }
    noteOff() { /* one-shot: only kill() / choke stop a hit */ }
    onStart(note) {
      const sr = this.sr;
      const name = GM_MAP[DSP.clamp(Math.round(note.midi), 0, 127)];
      const p = this.kit[name];
      this.piece = name;
      this.setADSR(p.atk || 0, 0, 1, 1, 0);
      const vel = DSP.clamp(note.vel + (note.accent ? 0.15 : 0), 0, 1);
      const vs = p.vs || 0, bright = 1 - vs * 0.45 * (1 - vel);
      let rr = 1;
      if (p.rr) rr = 1 + 0.014 * ((DSP.hash32(this.seed, 1, 1) & 1023) / 1023 - 0.5);
      const t60k = (t) => M.exp2(-LOG2_1000 / (Math.max(t, 0.002) * sr));
      const tauk = (t) => M.exp2(-M.LOG2E / (Math.max(t, 0.0002) * sr));
      this.nt = 0;
      for (const key of ['t', 't2']) {
        const t = p[key];
        if (!t) continue;
        const j = this.nt++;
        this.tp[j] = 0; this.tf[j] = t[0] * rr; this.tfe[j] = t[1] * rr; this.tk[j] = tauk(t[2]);
        this.ta[j] = t[3]; this.tak[j] = t60k(t[4]);
      }
      this.ns = (this.seed ^ 0x4F1BBCDC) | 0 || 17;
      this.cs = (this.seed ^ 0x1D872B41) | 0 || 19; this.ss = (this.seed ^ 0x5A17C3E9) | 0 || 23;
      this.bs[0] = (this.seed ^ 0x2E0F3A57) | 0 || 29; this.bs[1] = (this.seed ^ 0x6B4E1D93) | 0 || 31;
      const n = p.n;
      this.nOn = !!n;
      if (n) {
        this.nType = NT[n[0]]; this.nAmp = n[3] * bright; this.na = 0; this.nak = t60k(n[4]);
        this.nStart = Math.round((n[5] || 0) * sr); this.nHold = Math.round((n[6] || 0) * sr);
        this.nCut = t60k(0.03);
        this.nF = n[1] * (vs ? (0.75 + 0.25 * vel) : 1); this.nQ = n[2];
        this.nFe = n[7] || 0; this.nFk = n[7] ? M.exp2(-M.LOG2E * CTRL / (n[8] * sr)) : 1;
        svfSet(this.nc, this.nF, this.nQ, sr);
        if (this.nStart === 0) this.na = this.nAmp;
        this.n1 = 0; this.n2 = 0;
      }
      const c = p.c;
      this.ca = c ? c[0] * bright : 0; this.cak = c ? tauk(c[1]) : 0; this.c1 = 0; this.c2 = 0;
      if (c) svfSet(this.cc, Math.min(c[2], 0.42 * sr), c[3], sr);
      for (let i = 0; i < 2; i++) {
        const b = i === 0 ? p.b : p.b2;
        this.bLeft[i] = b ? b[0] : 0; this.bNext[i] = 0; this.bA[i] = 0;
        if (b) {
          this.bGap[i] = Math.max(1, Math.round(b[1] * sr)); this.bAmp[i] = b[2]; this.bK[i] = tauk(b[3]);
          svfSet(this.bc[i], b[4], b[5], sr);
        }
      }
      this.bz.fill(0);
      const m = p.m;
      this.mN = 0; this.ma = 0;
      if (m) {
        const fr = m[6] ? COW : HAT;
        this.mN = fr.length;
        for (let j = 0; j < 6; j++) {
          if (j < this.mN) {
            this.minc[j] = Math.round(fr[j] * m[0] * rr / sr * 4294967296) | 0;
            this.mph[j] = DSP.hash32(this.seed, j, 21) | 0;
          } else { this.minc[j] = 0; this.mph[j] = (j & 1) ? -1 : 0; }
        }
        this.mCow = !!m[6];
        if (this.mCow) {     // tonal cowbell: band-limited squares (table index = top 11 phase bits)
          this.mT0 = DSP.getTable('square', COW[0] * m[0] * rr, sr); this.mT1 = DSP.getTable('square', COW[1] * m[0] * rr, sr);
        }
        this.mType = NT[m[1]];
        svfSet(this.mc, Math.min(m[2], 0.45 * sr), m[3], sr);
        this.ma = m[4] * bright; this.mak = t60k(m[5]); this.mNorm = 1 / Math.sqrt(this.mN);
        this.m1 = 0; this.m2 = 0;
      }
      const s = p.sc;
      this.scOn = !!s;
      if (s) {
        this.scRate = s[0]; this.scBase = s[1]; this.scOct = s[2]; this.scA = s[3]; this.scK = t60k(s[4]);
        this.sz1 = 0; this.sz2 = 0;
      }
      this.drive = p.d || 0;
      this.dn = this.drive > 0 ? 1 / DSP.softClip(this.drive) : 1;
      this.lpC = p.lp ? DSP.onePoleCoef(p.lp, sr) : 1; this.lp = 0;
      const pg = L.panGains(p.pan || 0);
      this.gl = pg[0]; this.gr = pg[1];
      const cal = CAL[this.kitKey] && CAL[this.kitKey][name] !== undefined ? CAL[this.kitKey][name] : 1;
      this.amp = (p.g || 1) * cal * DSP.velAmp(vel);
    }
    onControl() {
      const sr = this.sr;
      if (this.nOn && this.nFe) {
        this.nF = this.nFe + (this.nF - this.nFe) * this.nFk;
        svfSet(this.nc, this.nF, this.nQ, sr);
      }
      if (this.scOn) {
        const t = this.age * this.invSr;
        const x = this.scRate * t, w = Math.abs(this.lfo(x * 0.5));
        svfSet(this.sc, Math.min(this.scBase * M.exp2(this.scOct * w), 0.42 * sr), 2.5, sr);
      }
      // component activity is decided here, on control ticks, so rendering is slice-independent
      this.on0 = this.nt > 0 && this.ta[0] >= 1e-6; this.on1 = this.nt > 1 && this.ta[1] >= 1e-6;
      this.cOn = this.ca > 1e-6; this.mOn = this.ma > 1e-6; this.sOn = this.scOn && this.scA > 1e-6;
      this.bOn0 = this.bLeft[0] > 0 || this.bA[0] >= 1e-6; this.bOn1 = this.bLeft[1] > 0 || this.bA[1] >= 1e-6;
      // finished?
      let live = this.nt > 0 && (this.ta[0] > 1e-4 || (this.nt > 1 && this.ta[1] > 1e-4));
      if (this.nOn && (this.na > 1e-4 || this.age < this.nStart)) live = true;
      if (this.ca > 1e-4 || this.ma > 1e-4 || this.bLeft[0] > 0 || this.bLeft[1] > 0 || this.bA[0] > 1e-4 || this.bA[1] > 1e-4) live = true;
      if (this.scOn && this.scA > 1e-4) live = true;
      if (!live && this.age > 64) this.on = false;
    }
    render(outL, outR, off, len) {
      const acc = this.acc;
      for (let k = 0; k < len; k++) acc[k] = 0;
      const sr = this.sr, ksr = 4096 / sr;
      for (let j = 0; j < this.nt; j++) {
        if (j === 0 ? !this.on0 : !this.on1) continue;
        let ph = this.tp[j], f = this.tf[j], a = this.ta[j];
        const fe = this.tfe[j], fk = this.tk[j], ak = this.tak[j];
        for (let k = 0; k < len; k++) {
          const i = ph | 0;
          acc[k] += a * (SIN[i] + (ph - i) * (SIN[i + 1] - SIN[i]));
          ph += f * ksr; if (ph >= 4096) ph -= 4096;
          f = fe + (f - fe) * fk; a *= ak;
        }
        this.tp[j] = ph; this.tf[j] = f; this.ta[j] = a;
      }
      const age0 = this.age;
      if (this.nOn) {
        let s = this.ns;
        const c = this.nc, type = this.nType, ak = this.nak, hold = this.nHold, cut = this.nCut, start = this.nStart;
        let a = this.na, z1 = this.n1, z2 = this.n2;
        for (let k = 0; k < len; k++) {
          const age = age0 + k;
          if (age === start && start > 0) a = this.nAmp;
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          const y = type === 0 ? v2 : type === 1 ? v1 : x - c.k * v1 - v2;
          acc[k] += y * a;
          a *= (hold > 0 && age >= start + hold) ? cut : ak;
        }
        if (((this.age + len) & 31) === 0) { if (z1 < FLUSH && z1 > -FLUSH) z1 = 0; if (z2 < FLUSH && z2 > -FLUSH) z2 = 0; }   // flush only on control ticks (slice-independent)
        this.na = a; this.n1 = z1; this.n2 = z2; this.ns = s;
      }
      if (this.cOn) {
        const c = this.cc, ak = this.cak;
        let a = this.ca, z1 = this.c1, z2 = this.c2, s = this.cs;
        for (let k = 0; k < len; k++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          acc[k] += v1 * a * 2; a *= ak;
        }
        this.ca = a; this.c1 = z1; this.c2 = z2; this.cs = s;
      }
      for (let i = 0; i < 2; i++) {
        if (i === 0 ? !this.bOn0 : !this.bOn1) continue;
        const c = this.bc[i], ak = this.bK[i], gap = this.bGap[i], amp = this.bAmp[i];
        let a = this.bA[i], left = this.bLeft[i], next = this.bNext[i], z1 = this.bz[2 * i], z2 = this.bz[2 * i + 1], s = this.bs[i];
        for (let k = 0; k < len; k++) {
          if (left > 0 && age0 + k === next) { a = amp; left--; next += gap; }
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          acc[k] += v1 * a * 1.6; a *= ak;
        }
        this.bA[i] = a; this.bLeft[i] = left; this.bNext[i] = next; this.bz[2 * i] = z1; this.bz[2 * i + 1] = z2; this.bs[i] = s;
      }
      if (this.mOn) {
        const c = this.mc, ak = this.mak, MI = this.minc, MP = this.mph, norm = this.mNorm, bp = this.mType === 1;
        let a = this.ma, z1 = this.m1, z2 = this.m2;
        let q0 = MP[0], q1 = MP[1], q2 = MP[2], q3 = MP[3], q4 = MP[4], q5 = MP[5];
        const u0 = MI[0], u1 = MI[1], u2 = MI[2], u3 = MI[3], u4 = MI[4], u5 = MI[5];
        const cow = this.mCow, T0 = this.mT0, T1 = this.mT1;
        for (let k = 0; k < len; k++) {
          q0 = (q0 + u0) | 0; q1 = (q1 + u1) | 0; q2 = (q2 + u2) | 0; q3 = (q3 + u3) | 0; q4 = (q4 + u4) | 0; q5 = (q5 + u5) | 0;
          const x = cow ? (T0[q0 >>> 21] + T1[q1 >>> 21]) * norm
            : ((q0 >> 31 | 1) + (q1 >> 31 | 1) + (q2 >> 31 | 1) + (q3 >> 31 | 1) + (q4 >> 31 | 1) + (q5 >> 31 | 1)) * norm;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          acc[k] += (bp ? v1 : x - c.k * v1 - v2) * a; a *= ak;
        }
        MP[0] = q0; MP[1] = q1; MP[2] = q2; MP[3] = q3; MP[4] = q4; MP[5] = q5;
        this.ma = a; this.m1 = z1; this.m2 = z2;
      }
      if (this.sOn) {
        const c = this.sc, ak = this.scK;
        let a = this.scA, z1 = this.sz1, z2 = this.sz2, s = this.ss;
        for (let k = 0; k < len; k++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          acc[k] += v1 * a * 2.5; a *= ak;
        }
        this.scA = a; this.sz1 = z1; this.sz2 = z2; this.ss = s;
      }
      const eb = this.eb, drive = this.drive, dn = this.dn, lpC = this.lpC;
      const gl = this.gl * this.amp, gr = this.gr * this.amp;
      let lp = this.lp;
      for (let k = 0; k < len; k++) {
        let y = acc[k];
        if (drive > 0) { const x = y * drive; y = (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x)) * dn; }
        lp += lpC * (y - lp);
        y = lp * eb[k];
        outL[off + k] += y * gl; outR[off + k] += y * gr;
      }
      if (((this.age + len) & 31) === 0) { if (lp < FLUSH && lp > -FLUSH) lp = 0; }   // flush only on control ticks (slice-independent)
      this.lp = lp;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Kit inserts
  // ------------------------------------------------------------------------------------------------
  function biq(type, f, q, g, sr) { const c = DSP.biquad(type, f, q, g, sr); return [c.b0, c.b1, c.b2, c.a1, c.a2]; }
  function runBq(c, st, o, x, len) {
    let x1 = st[o], x2 = st[o + 1], y1 = st[o + 2], y2 = st[o + 3];
    for (let k = 0; k < len; k++) {
      const xx = x[k], y = c[0] * xx + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
      x2 = x1; x1 = xx; y2 = y1; y1 = y; x[k] = y;
    }
    if (y1 < FLUSH && y1 > -FLUSH) y1 = 0; if (y2 < FLUSH && y2 > -FLUSH) y2 = 0;
    if (x1 < FLUSH && x1 > -FLUSH) x1 = 0; if (x2 < FLUSH && x2 > -FLUSH) x2 = 0;
    st[o] = x1; st[o + 1] = x2; st[o + 2] = y1; st[o + 3] = y2;
  }
  // Short room: early reflections from a mono send, alternating sides, low-passed.
  function createRoom(env, mix, scale) {
    const sr = env.sr, N = 4096, MASK = N - 1;
    const buf = new Float64Array(N);
    const tapsMs = [6.1, 9.7, 13.3, 17.9, 23.4, 29.1, 37.3, 44.9];
    const taps = tapsMs.map((t) => Math.round(t * scale * 0.001 * sr));
    const gains = tapsMs.map((t, i) => mix * (0.9 - 0.08 * i));
    const lpC = DSP.onePoleCoef(5500, sr);
    const t0 = taps[0], t1 = taps[1], t2 = taps[2], t3 = taps[3], t4 = taps[4], t5 = taps[5], t6 = taps[6], t7 = taps[7];
    const g0 = gains[0], g1 = gains[1], g2 = gains[2], g3 = gains[3], g4 = gains[4], g5 = gains[5], g6 = gains[6], g7 = gains[7];
    const st = new Float64Array(3);   // w, lpl, lpr
    return {
      tailSec: 0.1,
      process(Lb, Rb, len) {
        let w = st[0] | 0, lpl = st[1], lpr = st[2];
        for (let k = 0; k < len; k++) {
          buf[w] = 0.5 * (Lb[k] + Rb[k]);
          const el = buf[(w - t0) & MASK] * g0 + buf[(w - t2) & MASK] * g2 + buf[(w - t4) & MASK] * g4 + buf[(w - t6) & MASK] * g6;
          const er = buf[(w - t1) & MASK] * g1 + buf[(w - t3) & MASK] * g3 + buf[(w - t5) & MASK] * g5 + buf[(w - t7) & MASK] * g7;
          w = (w + 1) & MASK;
          lpl += lpC * (el - lpl); lpr += lpC * (er - lpr);
          Lb[k] += lpl; Rb[k] += lpr;
        }
        if (lpl < FLUSH && lpl > -FLUSH) lpl = 0; if (lpr < FLUSH && lpr > -FLUSH) lpr = 0;
        st[0] = w; st[1] = lpl; st[2] = lpr;
      }
    };
  }
  // Saturation + tone (lo-fi: LP 7 kHz; breakbeat: smash + air).
  function createColor(env, drive, specs, makeup) {
    const sr = env.sr, cs = specs.map((s) => biq(s[0], s[1], s[2], s[3] || 0, sr));
    const stL = new Float64Array(4 * cs.length), stR = new Float64Array(4 * cs.length);
    const dn = makeup / drive;        // unity gain for small signals, peaks compressed
    return {
      tailSec: 0.05,
      process(Lb, Rb, len) {
        for (let k = 0; k < len; k++) {
          let x = Lb[k] * drive; Lb[k] = (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x)) * dn;
          x = Rb[k] * drive; Rb[k] = (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x)) * dn;
        }
        for (let i = 0; i < cs.length; i++) { runBq(cs[i], stL, 4 * i, Lb, len); runBq(cs[i], stR, 4 * i, Rb, len); }
      }
    };
  }
  const INSERTS = {
    kitAcoustic: (env) => createRoom(env, 0.22, 1),
    kitMetal: (env) => createRoom(env, 0.16, 0.8),
    kitLofi: (env) => createColor(env, 1.8, [['lp', 7000, 0.7071], ['lp', 7000, 0.7071], ['lowshelf', 120, 0.7071, 1.5]], 1.1),
    kitBreak: (env) => createColor(env, 2.0, [['highshelf', 6000, 0.7071, 2.5], ['hp', 30, 0.7071]], 1.05)
  };

  const LABELS = { kit808: 'Kit 808', kit909: 'Kit 909', kitTrap: 'Kit Trap', kitAcoustic: 'Bateria Acústica',
    kitMetal: 'Bateria Metal', kitLofi: 'Kit Lo-fi', kitBreak: 'Kit Breakbeat', kitFunk: 'Kit Funk Carioca',
    kitSynthwave: 'Kit Synthwave' };
  const GS = { kitAcoustic: 0, kitBreak: 0, kitFunk: 0, kitMetal: 16, kit909: 24, kitSynthwave: 24, kit808: 25, kitTrap: 25, kitLofi: 25 };
  for (const key of Object.keys(KITS)) {
    const kit = Object.freeze(KITS[key]);
    const def = { key, label: LABELS[key], family: 'drums', kind: 'drums', voiceMode: 'poly', range: [0, 127], maxVoices: 64,
      tailSec: 4, midiProgram: GS[key], params: {}, cost: 'medium', pieces: PIECES, choke: [[42, 44], [46]],
      createVoice(env) { return new DrumVoice(env, kit, key); } };
    if (INSERTS[key]) def.createInsert = INSERTS[key];
    Instruments.register(def);
  }

  return { GM_MAP, PIECES, KITS, TARGET, CAL };
});
