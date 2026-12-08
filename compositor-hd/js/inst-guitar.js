/*
 * Compositor HD — guitars, acoustic guitar and electric basses (Karplus–Strong) with amp/cab inserts.
 *
 * Voice: extended Karplus–Strong string. Delay line + 3-tap linear-phase loop filter (delay 1) +
 * first-order Thiran allpass for the fractional part of the period (exact tuning), loop gain from
 * the wanted T60 at the fundamental. The excitation is one period of seeded noise shaped by the pick
 * position (comb), low-passed by velocity and windowed (Tukey, zero mean) so that the overlap between
 * the injected burst and the recirculating loop never produces a periodic click. Palm mute (`pm`):
 * heavy loop damping, short T60, darker pick, output low-pass. Dead note (`dead`): very short "chk".
 *
 * Inserts (process the track sum, mono in -> same signal on L and R): clean amp + cab; crunch drive
 * (2x oversampled) + cab; high-gain two-stage drive (2x) + tone stack (`gain tone scoop tight`) + cab;
 * acoustic body (110 / 220 Hz); light bass drive. Biquads only (RBJ from HD.DSP), flush-to-zero so
 * silence in gives exact zeros out.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js'), require('./instruments.js'));
  else factory(root.HD.DSP, root.HD.Instruments);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP, Instruments) {
  'use strict';
  const M = DSP.M;
  const L = Instruments.lib;
  const { BaseVoice, CTRL, INV31 } = L;
  const FLUSH = DSP.FLUSH;
  // Calibration: per-instrument output level (see the calibration notes in the file header).
  const LEVEL = {
    gtrAcoustic: 2.487, bassFinger: 1.432
  };
  function reg(def) { if (LEVEL[def.key] !== undefined) def.level = LEVEL[def.key]; return Instruments.register(def); }
  const BUF = 2048, MASK = BUF - 1;
  function P(def, min, max) { return { def, min, max }; }

  //  cfg: t60 (s at ref Hz), ref, track, b (loop filter 0..0.25), pos (pick position 0..0.5),
  //       bright (pick low-pass 0..1), noise (noise vs displacement shape), atk (s), rel (T60 s),
  //       click (pick click level), gain
  class StringVoice extends BaseVoice {
    constructor(env, cfg) {
      super(env);
      this.cfg = cfg;
      this.buf = new Float64Array(BUF); this.exc = new Float64Array(BUF);
      this.w = 0; this.N = 2; this.eta = 0; this.rho = 0.99; this.bb = 0; this.cc = 1;
      this.r1 = 0; this.r2 = 0; this.ax = 0; this.ay = 0; this.excLen = 0;
      this.lp = 0; this.lpC = 1; this.amp = 0; this.curSemis = -1;
      this.ck = 0; this.cA = 0; this.ns = 1; this.ch1 = 0; this.cOn = false;
      this.mode = 0; // 0 normal, 1 palm mute, 2 dead
      this.t60 = 1;
      this.tailSamples = Math.round((cfg.rel * 1.6 + 0.05) * env.sr);
    }
    onStart(note) {
      const cfg = this.cfg, sr = this.sr;
      this.mode = note.dead ? 2 : note.pm ? 1 : 0;
      this.setADSR(cfg.atk, 0, 1, this.mode === 2 ? 0.03 : cfg.rel, 0);
      this.buf.fill(0); this.w = 0; this.r1 = 0; this.r2 = 0; this.ax = 0; this.ay = 0; this.lp = 0;
      const f = Math.max(25, this.hz);
      const vel = note.vel;
      // loop filter and decay
      this.bb = this.mode === 0 ? cfg.b : 0.25;
      this.cc = 1 - 2 * this.bb;
      this.t60 = this.mode === 2 ? 0.035 : this.mode === 1 ? cfg.pmT60 : cfg.t60 * M.pow(cfg.ref / f, cfg.track);
      this.curSemis = -1;
      this.tune();
      // output low-pass for palm mutes / dead notes
      this.lpC = this.mode === 0 ? 1 : DSP.onePoleCoef(this.mode === 1 ? cfg.pmLp * (0.7 + 0.5 * vel) : 700, sr);
      // excitation: one period of shaped noise
      const D = sr / f;
      const Lx = Math.min(Math.ceil(D), BUF);
      this.excLen = Lx;
      let rng = (this.seed ^ 0x2C1B3C6D) | 0 || 1;
      const a = DSP.clamp(cfg.bright * (0.45 + 0.55 * vel) * (this.mode === 0 ? 1 : 0.35), 0.02, 1);
      const e = this.exc, nm = cfg.noise;
      const pd = Math.max(1, Math.min(Lx - 1, Math.round(cfg.pos * Lx)));
      const tri = Math.max(1, Math.round(0.5 * Lx));
      let lp = 0, lp2 = 0;
      for (let n = 0; n < Lx; n++) {
        rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5;
        const shape = n < tri ? n / tri : (Lx - n) / (Lx - tri);
        lp += a * ((1 - nm) * shape + nm * rng * INV31 - lp);
        lp2 += a * (lp - lp2);
        e[n] = lp2;
      }
      // pick position comb: x[n] - x[n - pd]
      for (let n = Lx - 1; n >= pd; n--) e[n] -= e[n - pd];
      const T = Math.max(2, Math.round(0.18 * Lx));
      let sw = 0, se = 0;
      for (let n = 0; n < Lx; n++) {
        const m = Math.min(n, Lx - 1 - n);
        const win = m >= T ? 1 : 0.5 - 0.5 * M.cos(M.PI * m / T);
        e[n] *= win; se += e[n]; sw += win;
      }
      const mean = sw > 0 ? se / sw : 0;
      let en = 0;
      for (let n = 0; n < Lx; n++) {
        const m = Math.min(n, Lx - 1 - n);
        const win = m >= T ? 1 : 0.5 - 0.5 * M.cos(M.PI * m / T);
        e[n] -= mean * win; en += e[n] * e[n];
      }
      const sc = en > 0 ? 0.5 / Math.sqrt(en / Lx) : 0;
      for (let n = 0; n < Lx; n++) e[n] *= sc;
      // pick click (bass pick)
      this.ns = rng | 0 || 1; this.ch1 = 0;
      this.cA = cfg.click * (0.4 + 0.6 * vel); this.ck = M.exp2(-M.LOG2E / (0.0012 * sr));
      const mg = this.mode === 1 ? cfg.pmGain : this.mode === 2 ? 0.6 : 1;
      this.amp = cfg.gain * DSP.velAmp(vel) * mg;
    }
    tune() {
      const sr = this.sr;
      const f = Math.max(25, this.hz);
      let D = sr / f;
      if (D > BUF - 4) D = BUF - 4;
      if (D < 4) D = 4;
      const N = Math.floor(D - 1.5);
      const d = D - 1 - N;                       // allpass delay in [0.5, 1.5)
      this.N = N; this.eta = (1 - d) / (1 + d);
      const w = M.TWO_PI * f / sr;
      const hm = Math.abs(this.cc + 2 * this.bb * M.cos(w));
      let rho = M.exp2(-9.965784284662087 / (f * this.t60)) / Math.max(hm, 0.05);
      if (rho > 0.99999) rho = 0.99999;
      this.rho = rho;
      this.curSemis = this.semis;
    }
    onControl() { this.cOn = this.cA > 1e-5; if (this.semis !== this.curSemis) this.tune(); }
    render(outL, outR, off, len) {
      const buf = this.buf, exc = this.exc, eLen = this.excLen, eb = this.eb, amp = this.amp;
      const N = this.N, eta = this.eta, rho = this.rho, b = this.bb, c = this.cc, lpC = this.lpC;
      let w = this.w, r1 = this.r1, r2 = this.r2, ax = this.ax, ay = this.ay, lp = this.lp;
      let age = this.age;
      for (let k = 0; k < len; k++) {
        const r = buf[(w - N) & MASK];
        const f = rho * (b * (r + r2) + c * r1);
        r2 = r1; r1 = r;
        let y = eta * f + ax - eta * ay;
        ax = f; ay = y;
        if (age < eLen) y += exc[age];
        buf[w] = y;
        w = (w + 1) & MASK; age++;
        lp += lpC * (y - lp);
        const o = lp * eb[k] * amp;
        outL[off + k] += o; outR[off + k] += o;
      }
      if (this.cOn) {
        let s = this.ns, ca = this.cA, h = this.ch1;
        const ck = this.ck, g = amp;
        for (let k = 0; k < len; k++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31, hp = x - h; h = x;
          const o = hp * ca * eb[k] * g;
          outL[off + k] += o; outR[off + k] += o;
          ca *= ck;
        }
        this.ns = s; this.cA = ca; this.ch1 = h;
      }
      if (((this.age + len) & 31) === 0) { if (ay < FLUSH && ay > -FLUSH) ay = 0; }   // flush only on control ticks (slice-independent)
      if (((this.age + len) & 31) === 0) { if (lp < FLUSH && lp > -FLUSH) lp = 0; }   // flush only on control ticks (slice-independent)
      this.w = w; this.r1 = r1; this.r2 = r2; this.ax = ax; this.ay = ay; this.lp = lp;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Insert building blocks
  // ------------------------------------------------------------------------------------------------
  // Biquad chain on a mono Float64Array, in place. Coefficients packed [b0 b1 b2 a1 a2] per stage.
  function chain(specs, sr) {
    const n = specs.length;
    const C = new Float64Array(5 * n), S = new Float64Array(4 * n);
    for (let i = 0; i < n; i++) {
      const s = specs[i];
      const c = DSP.biquad(s[0], s[1], s[2], s[3] || 0, sr);
      C[5 * i] = c.b0; C[5 * i + 1] = c.b1; C[5 * i + 2] = c.b2; C[5 * i + 3] = c.a1; C[5 * i + 4] = c.a2;
    }
    return {
      C, S, n,
      run(x, len) {
        for (let i = 0; i < n; i++) {
          const o = 5 * i, q = 4 * i;
          const b0 = C[o], b1 = C[o + 1], b2 = C[o + 2], a1 = C[o + 3], a2 = C[o + 4];
          let x1 = S[q], x2 = S[q + 1], y1 = S[q + 2], y2 = S[q + 3];
          for (let k = 0; k < len; k++) {
            const xx = x[k];
            const y = b0 * xx + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1; x1 = xx; y2 = y1; y1 = y;
            x[k] = y;
          }
          if (y1 < FLUSH && y1 > -FLUSH) y1 = 0; if (y2 < FLUSH && y2 > -FLUSH) y2 = 0;
          if (x1 < FLUSH && x1 > -FLUSH) x1 = 0; if (x2 < FLUSH && x2 > -FLUSH) x2 = 0;
          S[q] = x1; S[q + 1] = x2; S[q + 2] = y1; S[q + 3] = y2;
        }
      }
    };
  }
  function sc(x) { return x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x); }

  //  amp cfg: pre (biquad specs at 1x), stages [{gain, bias}], inter (specs at 2x between stages),
  //           post (specs at 1x: tone stack + cab), out (output gain), os (true = 2x oversampling)
  function createAmp(env, cfg) {
    const sr = env.sr, sr2 = 2 * sr;
    const pre = chain(cfg.pre, sr), post = chain(cfg.post, sr);
    const inter = cfg.inter ? chain(cfg.inter, sr2) : null;
    const up = cfg.os ? chain([['lp', 0.42 * sr, 0.7071]], sr2) : null;
    const down = cfg.os ? chain([['lp', 0.42 * sr, 0.7071]], sr2) : null;
    const stages = cfg.stages;
    const offs = new Float64Array(stages.map((s) => sc(s.bias || 0)));
    const gains = new Float64Array(stages.map((s) => s.gain)), biases = new Float64Array(stages.map((s) => s.bias || 0));
    const nst = stages.length;
    let xs = new Float64Array(256), x2s = new Float64Array(512);
    const out = cfg.out;
    return {
      tailSec: 0.08,
      process(Lb, Rb, len) {
        if (xs.length < len) { xs = new Float64Array(len); x2s = new Float64Array(2 * len); }
        const x = xs, x2 = x2s;
        for (let k = 0; k < len; k++) x[k] = 0.5 * (Lb[k] + Rb[k]);
        pre.run(x, len);
        if (cfg.os) {
          const n2 = 2 * len;
          for (let k = 0; k < len; k++) { x2[2 * k] = 2 * x[k]; x2[2 * k + 1] = 0; }
          up.run(x2, n2);
          for (let si = 0; si < nst; si++) {
            const g = gains[si], bias = biases[si], o = offs[si];
            for (let k = 0; k < n2; k++) {
              const v = x2[k] * g + bias;
              x2[k] = (v <= -3 ? -1 : v >= 3 ? 1 : v * (27 + v * v) / (27 + 9 * v * v)) - o;
            }
            if (si === 0 && inter) inter.run(x2, n2);
          }
          down.run(x2, n2);
          for (let k = 0; k < len; k++) x[k] = x2[2 * k];
        } else {
          for (let si = 0; si < nst; si++) {
            const g = gains[si], bias = biases[si], o = offs[si];
            for (let k = 0; k < len; k++) {
              const v = x[k] * g + bias;
              x[k] = (v <= -3 ? -1 : v >= 3 ? 1 : v * (27 + v * v) / (27 + 9 * v * v)) - o;
            }
          }
        }
        post.run(x, len);
        for (let k = 0; k < len; k++) { const y = x[k] * out; Lb[k] = y; Rb[k] = y; }
      }
    };
  }

  const CAB = [['hp', 80, 0.7071], ['peak', 115, 1.1, 2.5], ['peak', 2400, 1.2, 3],
    ['lp', 5000, 0.5412], ['lp', 5000, 1.3066]];

  function cleanAmp(env) {
    return createAmp(env, {
      pre: [['hp', 70, 0.7071], ['lowshelf', 200, 0.7071, 1.5]],
      stages: [{ gain: 1.4, bias: 0.05 }], os: false,
      post: [['hp', 75, 0.7071], ['peak', 120, 1, 1.5], ['peak', 2600, 1.1, 2.5], ['lp', 6500, 0.5412], ['lp', 6500, 1.3066]],
      out: 1.452
    });
  }
  function crunchAmp(env) {
    return createAmp(env, {
      pre: [['hp', 110, 0.7071], ['peak', 850, 0.9, 5]],
      stages: [{ gain: 9, bias: 0.18 }], os: true,
      post: [['lowshelf', 120, 0.7071, 1]].concat(CAB),
      out: 0.232
    });
  }
  function distAmp(env) {
    const p = env.params;
    const gain = p.gain, tone = p.tone, scoop = p.scoop, tight = p.tight;
    return createAmp(env, {
      pre: [['hp', 50 + 650 * tight, 0.7071], ['peak', 1100, 0.8, 6]],
      stages: [{ gain: 6 + 40 * gain, bias: 0.22 }, { gain: 1.6 + 5 * gain, bias: 0 }], os: true,
      post: [['lowshelf', 110, 0.7071, 3.5], ['peak', 600, 0.7, -2 - 11 * scoop], ['highshelf', 2800, 0.7071, (tone - 0.5) * 12]]
        .concat(CAB.filter((c) => c[0] !== 'peak' || c[1] !== 115)),
      out: 0.152
    });
  }
  function bodyInsert(env) {
    const sr = env.sr;
    const hp = chain([['hp', 70, 0.7071]], sr);
    const r1 = chain([['bp', 110, 4]], sr), r2 = chain([['bp', 220, 3]], sr), pr = chain([['peak', 2600, 0.9, 2.5], ['highshelf', 7000, 0.7071, -3]], sr);
    let x = new Float64Array(256), a = new Float64Array(256), b = new Float64Array(256);
    return {
      tailSec: 0.15,
      process(Lb, Rb, len) {
        if (x.length < len) { x = new Float64Array(len); a = new Float64Array(len); b = new Float64Array(len); }
        for (let k = 0; k < len; k++) { x[k] = 0.5 * (Lb[k] + Rb[k]); a[k] = x[k]; b[k] = x[k]; }
        hp.run(x, len); r1.run(a, len); r2.run(b, len);
        for (let k = 0; k < len; k++) x[k] += 1.6 * a[k] + 0.9 * b[k];
        pr.run(x, len);
        for (let k = 0; k < len; k++) { Lb[k] = x[k]; Rb[k] = x[k]; }
      }
    };
  }
  function bassDrive(env) {
    return createAmp(env, {
      pre: [['hp', 35, 0.7071]],
      stages: [{ gain: 1.9, bias: 0.06 }], os: false,
      post: [['peak', 900, 0.8, 2], ['lp', 4200, 0.7071]],
      out: 1.120
    });
  }

  function gtrDef(key, label, family, range, voiceMode, maxVoices, gm, params, cfg, insert, tailSec) {
    const def = { key, label, family, kind: 'melodic', voiceMode, range, maxVoices, tailSec, midiProgram: gm,
      params, cost: 'light', createVoice(env) { return new StringVoice(env, cfg); } };
    if (insert) def.createInsert = insert;
    reg(def);
  }
  const elec = { ref: 110, track: 0.55, pos: 0.16, noise: 0.55, atk: 0, rel: 0.09, click: 0, pmT60: 0.16, pmLp: 900, pmGain: 1.3 };
  gtrDef('gtrClean', 'Guitarra Limpa', 'guitar', [40, 88], 'poly', 6, 27, {},
    Object.assign({}, elec, { t60: 4.5, b: 0.07, bright: 0.75, gain: 0.33 }), cleanAmp, 0.3);
  gtrDef('gtrCrunch', 'Guitarra Crunch', 'guitar', [40, 88], 'poly', 6, 29, {},
    Object.assign({}, elec, { t60: 5, b: 0.09, bright: 0.6, gain: 0.3 }), crunchAmp, 0.3);
  gtrDef('gtrDist', 'Guitarra Distorcida', 'guitar', [35, 88], 'poly', 6, 30,
    { gain: P(0.7, 0, 1), tone: P(0.5, 0, 1), scoop: P(0.3, 0, 1), tight: P(0.5, 0, 1) },
    Object.assign({}, elec, { t60: 6, b: 0.11, bright: 0.5, gain: 0.3, pmGain: 1.6 }), distAmp, 0.3);
  gtrDef('gtrAcoustic', 'Violão', 'guitar', [40, 88], 'poly', 6, 25, {},
    { t60: 3.4, ref: 110, track: 0.5, b: 0.045, pos: 0.12, bright: 0.85, noise: 0.6, atk: 0, rel: 0.12, click: 0,
      pmT60: 0.2, pmLp: 1200, pmGain: 1.2, gain: 0.3 }, bodyInsert, 0.4);
  gtrDef('bassFinger', 'Baixo (dedo)', 'bass', [28, 60], 'mono', 1, 33, { glideMs: P(60, 0, 1000) },
    { t60: 2.6, ref: 55, track: 0.3, b: 0.2, pos: 0.28, bright: 0.18, noise: 0.25, atk: 0.004, rel: 0.08, click: 0,
      pmT60: 0.25, pmLp: 500, pmGain: 1.2, gain: 0.38 }, null, 0.25);
  gtrDef('bassPick', 'Baixo (palheta)', 'bass', [28, 60], 'mono', 1, 34, { glideMs: P(60, 0, 1000) },
    { t60: 2.2, ref: 55, track: 0.3, b: 0.11, pos: 0.1, bright: 0.6, noise: 0.6, atk: 0, rel: 0.07, click: 0.25,
      pmT60: 0.2, pmLp: 700, pmGain: 1.25, gain: 0.33 }, bassDrive, 0.3);

  return {};
});
