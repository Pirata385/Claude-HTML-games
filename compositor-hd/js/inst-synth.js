/*
 * Compositor HD — synthesizers, pads, keys, synth basses, vocal chop and sound effects.
 *
 * Registers into HD.Instruments (DESIGN.md §8). All voices follow the §3.7 contract via
 * Instruments.lib.BaseVoice: control every 32 samples of voice age, per-sample envelopes, noise and
 * phases seeded by note.seed, only HD.DSP.M for transcendental math (and only at control rate).
 *
 * Calibration: every instrument's `gain` puts a sustained mid-range note at vel .8 near -18 dBFS RMS
 * per channel (measured as the loudest 400 ms window), see tests/instruments.test.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js'), require('./instruments.js'));
  else factory(root.HD.DSP, root.HD.Instruments);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP, Instruments) {
  'use strict';
  const M = DSP.M;
  const L = Instruments.lib;
  const { BaseVoice, TabSel, CTRL, k60, kTau, INV31 } = L;
  const SIN = DSP.SIN;
  const TN = 2048;
  const FLUSH = DSP.FLUSH;
  // Calibration: per-instrument output level (see the calibration notes in the file header).
  const LEVEL = {
    supersaw: 2.33, sawLead: 1.017, squareLead: 0.826, pluck: 0.918, padWarm: 0.968, padAir: 0.882,
    strings: 1.269, brass: 0.808, synthBass: 0.723, reese: 0.982, epianoFM: 1.536, bells: 1.203, fmBass: 0.91,
    piano: 1.78, organ: 0.463, mallet: 1.379, choirPad: 0.234, vocalChop: 0.254, sub: 1.285, acid: 1.902,
    riser: 1.294, downlifter: 1.217, impact: 0.74, noiseSweep: 1.325, reverseCrash: 2.133, vinyl: 2.363,
    rain: 2.39
  };
  function reg(def) { if (LEVEL[def.key] !== undefined) def.level = LEVEL[def.key]; return Instruments.register(def); }

  // A plain sine as a 2048-point table (same reading code as the band-limited shapes).
  const SINE_T = new Float32Array(TN + 1);
  for (let i = 0; i <= TN; i++) SINE_T[i] = SIN[(2 * i) & 4095];
  function selFor(shape, sr) {
    if (shape === 'sine') return { get() { return SINE_T; } };
    return new TabSel(shape === 'pwm' ? 'saw' : shape, sr);
  }
  function centsRatio(c) { return M.exp2(c / 1200); }
  function seedPhase(seed, j) { return (DSP.hash32(seed, j, 77) / 4294967296) * TN; }

  function P(def, min, max) { return { def, min, max }; }
  const GLIDE = P(60, 0, 1000);

  // ------------------------------------------------------------------------------------------------
  // Generic virtual-analog voice: N table oscillators -> (noise) -> SVF LP (2/4-pole) with envelope
  // -> optional HPF at the fundamental -> drive -> amp ADSR. Covers supersaw, leads, pads, strings,
  // brass, pluck and synth basses through a config object.
  // ------------------------------------------------------------------------------------------------
  //  cfg = {
  //    osc: [{shape, det (cents), oct (semitones), gain, pan, phase: 'seed'|0..1, drift: [rateHz, cents]}],
  //    pwm: {rate, depth, width} (for shape 'pwm'),
  //    noise: {gain, f, q} (band-passed white noise following the amp envelope),
  //    lp: {cutoff, kt (keytrack 0..1), q, poles 2|4, env: {amt (octaves), a, tau, s}, vel (octaves)},
  //    hpFund: q | 0  (2-pole high-pass tracking the fundamental),
  //    drive: 0..,  amp: [a, d, s, r, sd], vib: [depth, rate, delay], scoop: [semis, sec], gain,
  //    stereo: bool }
  class VAVoice extends BaseVoice {
    constructor(env, cfg) {
      super(env);
      this.cfg = cfg;
      const n = cfg.osc.length;
      this.nOsc = n;
      this.ph = new Float64Array(n); this.inc = new Float64Array(n); this.ratio = new Float64Array(n);
      this.og = new Float64Array(n); this.gl = new Float64Array(n); this.gr = new Float64Array(n);
      this.dRate = new Float64Array(n); this.dDepth = new Float64Array(n); this.dPh = new Float64Array(n);
      this.oPhase = new Float64Array(n); this.oSeed = new Uint8Array(n); this.pwmOsc = new Uint8Array(n);
      this.pw = 0;
      this.sel = []; this.tabs = [];
      let stereo = !!cfg.stereo, anyPwm = false;
      for (let j = 0; j < n; j++) {
        const o = cfg.osc[j];
        this.sel.push(selFor(o.shape, env.sr)); this.tabs.push(SINE_T);
        this.ratio[j] = M.exp2(((o.oct || 0) * 100 + (o.det || 0)) / 1200);
        this.og[j] = o.gain === undefined ? 1 : o.gain;
        const pg = L.panGains(o.pan || 0);
        this.gl[j] = this.og[j] * pg[0]; this.gr[j] = this.og[j] * pg[1];
        if (o.pan) stereo = true;
        if (o.drift) { this.dRate[j] = o.drift[0]; this.dDepth[j] = o.drift[1]; }
        this.oSeed[j] = o.phase === 'seed' ? 1 : 0; this.oPhase[j] = typeof o.phase === 'number' ? o.phase : 0;
        if (o.shape === 'pwm') { this.pwmOsc[j] = 1; anyPwm = true; }
      }
      this.stereo = stereo; this.anyPwm = anyPwm;
      this.headroom = cfg.headroom || 1.02;
      // flattened config (keeps the hot code monomorphic across instruments)
      const lp = cfg.lp || null, e = lp && lp.env ? lp.env : null;
      this.lpOn = !!lp; this.four = !!(lp && lp.poles === 4);
      this.lpCut = lp ? lp.cutoff : 1000; this.lpKt = lp ? (lp.kt || 0) : 0; this.lpQ = lp ? (lp.q || 0.7071) : 0.7071;
      this.lpVel = lp ? (lp.vel || 0) : 0; this.lpUseParam = !!(lp && lp.useParam);
      this.eOn = !!e; this.eAmt = e ? e.amt : 0; this.eA = e ? e.a : 0; this.eS = e ? (e.s || 0) : 0;
      this.eK = e ? M.exp2(-M.LOG2E * CTRL / (e.tau * env.sr)) : 1;
      this.hpQ = cfg.hpFund || 0;
      this.nzOn = !!cfg.noise; this.nzGain = cfg.noise ? cfg.noise.gain : 0;
      this.nzF = cfg.noise ? cfg.noise.f : 1000; this.nzQ = cfg.noise ? cfg.noise.q : 1;
      this.pwmRate = cfg.pwm ? cfg.pwm.rate : 0; this.pwmDepth = cfg.pwm ? cfg.pwm.depth : 0; this.pwmWidth = cfg.pwm ? cfg.pwm.width : 0.5;
      this.scoopSemi = cfg.scoop ? cfg.scoop[0] : 0; this.scoopSec = cfg.scoop ? cfg.scoop[1] : 0;
      this.vibD = cfg.vib ? cfg.vib[0] : 0; this.vibR = cfg.vib ? cfg.vib[1] : 5.5; this.vibDl = cfg.vib ? cfg.vib[2] : 0;
      this.gain = cfg.gain;
      this.bL = new Float64Array(CTRL); this.bR = new Float64Array(CTRL);
      this.s = new Float64Array(8);
      this.c = { g: 0, a1: 0, a2: 0, a3: 0, k: 0 }; this.c2 = { g: 0, a1: 0, a2: 0, a3: 0, k: 0 };
      this.a1 = 0; this.a2 = 0; this.a3 = 0; this.b1 = 0; this.b2 = 0; this.b3 = 0;
      this.da1 = 0; this.da2 = 0; this.da3 = 0; this.db1 = 0; this.db2 = 0; this.db3 = 0;
      this.hp = new Float64Array(4); this.hc = { g: 0, a1: 0, a2: 0, a3: 0, k: 0 };
      this.fe = 0; this.feStage = 0; this.lastFc = -1; this.lastHp = -1;
      this.nz = { g: 0, a1: 0, a2: 0, a3: 0, k: 0 }; this.ns = 1; this.n1 = 0; this.n2 = 0;
      this.amp = 0; this.first = true; this.scoopT = 0; this.pwPh = 0;
      this.brightness = (env.params.brightness !== undefined ? env.params.brightness : 1);
      this.cutoffP = env.params.cutoff !== undefined ? env.params.cutoff : this.lpCut;
      this.tailSamples = Math.round(((cfg.amp && cfg.amp[3]) || 0.3) * 2 * env.sr) + CTRL;
      this.drv = cfg.drive || 0; this.dn = this.drv > 0 ? 1 / DSP.softClip(this.drv) : 1;
      this.dcb = this.drv > 0; this.dcR = 1 - M.TWO_PI * 8 / env.sr; this.dc = new Float64Array(4);
    }
    onStart(note) {
      const a = this.cfg.amp;
      this.setADSR(a[0], a[1], a[2], a[3], a[4] || 0);
      for (let j = 0; j < this.nOsc; j++) {
        this.ph[j] = this.oSeed[j] ? seedPhase(this.seed, j) : this.oPhase[j] * TN;
        this.dPh[j] = (DSP.hash32(this.seed, j, 99) & 1023) / 1024;
      }
      this.s.fill(0); this.hp.fill(0); this.dc.fill(0); this.n1 = 0; this.n2 = 0;
      this.ns = (this.seed ^ 0x5bd1e995) | 0 || 1;
      this.fe = this.eOn && this.eA > 0 ? 0 : 1; this.feStage = this.fe === 0 ? 0 : 1;
      this.amp = this.gain * DSP.velAmp(note.vel);
      if (this.vibD > 0) {
        if (this.vibD > this.vibDepth) this.vibDepth = this.vibD;
        this.vibRate = this.vibR; this.vibDelay = Math.round(this.vibDl * this.sr);
      }
      this.scoopT = this.scoopSec * this.sr;
      this.pitchOfs = this.scoopSemi;
      this.pwPh = (DSP.hash32(this.seed, 5, 5) & 1023) / 1024;
      this.pw = this.pwmWidth * TN;
      if (this.nzOn) L.svf(this.nzF, this.nzQ, this.sr, this.nz);
      this.first = true; this.lastFc = -1; this.lastHp = -1;
    }
    onLegato(note) { this.amp = this.gain * DSP.velAmp(note.vel); }
    onPitch() { this.setIncs(); }
    setIncs() {
      const hz = this.hz, k = TN * this.invSr, hr = this.headroom;
      for (let j = 0; j < this.nOsc; j++) {
        let r = this.ratio[j];
        if (this.dDepth[j] > 0) r *= 1 + this.dDepth[j] * 0.000578 * this.lfo(this.dPh[j]);
        const f = hz * r;
        this.inc[j] = f * k;
        this.tabs[j] = this.sel[j].get(f * hr);
      }
    }
    onControl() {
      const dt = CTRL * this.invSr;
      if (this.scoopT > 0) {
        const t = this.noteAge, x = 1 - t / this.scoopT;
        this.pitchOfs = t < this.scoopT ? this.scoopSemi * x * x : 0;
        if (t >= this.scoopT) this.scoopT = 0;
        this.updatePitch();
      }
      for (let j = 0; j < this.nOsc; j++) if (this.dRate[j] > 0) this.dPh[j] += this.dRate[j] * dt;
      if (this.anyPwm) {
        this.pwPh += this.pwmRate * dt;
        this.pw = (this.pwmWidth + this.pwmDepth * this.lfo(this.pwPh)) * TN;
      }
      this.setIncs();
      if (this.lpOn) this.updateFilter(dt);
      if (this.hpQ > 0) {
        const f = this.hz * 0.9;
        if (f !== this.lastHp) { L.svf(f, this.hpQ, this.sr, this.hc); this.lastHp = f; }
      }
    }
    updateFilter(dt) {
      if (this.eOn) {
        if (this.feStage === 0) {
          this.fe += dt / this.eA;
          if (this.fe >= 1) { this.fe = 1; this.feStage = 1; }
        } else {
          const s = this.eS;
          this.fe = s + (this.fe - s) * this.eK;
        }
      }
      const base = (this.lpUseParam ? this.cutoffP : this.lpCut) * this.brightness;
      let oct = this.lpKt * (this.semis - 60) / 12;
      if (this.eOn) oct += this.eAmt * this.fe * (1 - this.lpVel + this.lpVel * this.vel);
      let fc = base * M.exp2(oct);
      const top = 0.45 * this.sr;
      if (fc > top) fc = top;
      if (fc < 20) fc = 20;
      if (!this.first) {      // the previous ramp ended exactly on its target
        this.a1 = this.c.a1; this.a2 = this.c.a2; this.a3 = this.c.a3;
        this.b1 = this.c2.a1; this.b2 = this.c2.a2; this.b3 = this.c2.a3;
      }
      if (!this.first && Math.abs(fc - this.lastFc) < 1e-3 * fc) {
        this.da1 = 0; this.da2 = 0; this.da3 = 0; this.db1 = 0; this.db2 = 0; this.db3 = 0;
        return;
      }
      this.lastFc = fc;
      const q = this.lpQ, c = this.c, c2 = this.c2;
      if (this.four) {
        L.svf(fc, 0.5412, this.sr, c);
        L.svf(fc, q > 1.3066 ? q : 1.3066, this.sr, c2);
      } else L.svf(fc, q, this.sr, c);
      if (this.first) {
        this.a1 = c.a1; this.a2 = c.a2; this.a3 = c.a3; this.b1 = c2.a1; this.b2 = c2.a2; this.b3 = c2.a3;
        this.first = false;
      }
      const inv = 1 / CTRL;
      this.da1 = (c.a1 - this.a1) * inv; this.da2 = (c.a2 - this.a2) * inv; this.da3 = (c.a3 - this.a3) * inv;
      this.db1 = (c2.a1 - this.b1) * inv; this.db2 = (c2.a2 - this.b2) * inv; this.db3 = (c2.a3 - this.b3) * inv;
    }
    // one 2-pole TPT low-pass pass over buf, coefficients ramped per sample; state in S[o], S[o+1]
    static lp2(buf, len, S, o, A1, A2, A3, da1, da2, da3, ph) {
      let z1 = S[o], z2 = S[o + 1];
      for (let k = 0; k < len; k++) {
        const t = ph + k + 1, a1 = A1 + da1 * t, a2 = A2 + da2 * t, a3 = A3 + da3 * t;
        const v3 = buf[k] - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
        z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
        buf[k] = v2;
      }
      S[o] = z1; S[o + 1] = z2;
    }
    render(outL, outR, off, len) {
      const bL = this.bL, bR = this.bR, stereo = this.stereo;
      for (let k = 0; k < len; k++) bL[k] = 0;
      if (stereo) for (let k = 0; k < len; k++) bR[k] = 0;
      for (let j = 0; j < this.nOsc; j++) {
        const t = this.tabs[j], inc = this.inc[j], gl = this.gl[j], gr = this.gr[j];
        let p = this.ph[j];
        if (this.pwmOsc[j] === 1) {
          const w = this.pw;
          for (let k = 0; k < len; k++) {
            const i0 = p | 0, f0 = p - i0;
            let q = p + w; if (q >= TN) q -= TN;
            const i1 = q | 0, f1 = q - i1;
            const s = (t[i0] + f0 * (t[i0 + 1] - t[i0])) - (t[i1] + f1 * (t[i1 + 1] - t[i1]));
            bL[k] += s * gl; if (stereo) bR[k] += s * gr;
            p += inc; if (p >= TN) p -= TN;
          }
        } else if (stereo) {
          for (let k = 0; k < len; k++) {
            const i = p | 0, s = t[i] + (p - i) * (t[i + 1] - t[i]);
            bL[k] += s * gl; bR[k] += s * gr;
            p += inc; if (p >= TN) p -= TN;
          }
        } else {
          for (let k = 0; k < len; k++) {
            const i = p | 0;
            bL[k] += gl * (t[i] + (p - i) * (t[i + 1] - t[i]));
            p += inc; if (p >= TN) p -= TN;
          }
        }
        this.ph[j] = p;
      }
      if (this.nzOn) {
        const c = this.nz, g = this.nzGain;
        let s = this.ns, z1 = this.n1, z2 = this.n2;
        for (let k = 0; k < len; k++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const v3 = s * INV31 - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          const y = v1 * g;
          bL[k] += y; if (stereo) bR[k] += y;
        }
        this.ns = s; this.n1 = z1; this.n2 = z2;
      }
      const S = this.s;
      if (this.lpOn) {
        // a1..a3 / b1..b3 hold the coefficients at the last control tick; ramp by offset inside the tick
        const ph = this.age & 31;
        const a1 = this.a1, a2 = this.a2, a3 = this.a3, da1 = this.da1, da2 = this.da2, da3 = this.da3;
        VAVoice.lp2(bL, len, S, 0, a1, a2, a3, da1, da2, da3, ph);
        if (stereo) VAVoice.lp2(bR, len, S, 4, a1, a2, a3, da1, da2, da3, ph);
        if (this.four) {
          const b1 = this.b1, b2 = this.b2, b3 = this.b3, db1 = this.db1, db2 = this.db2, db3 = this.db3;
          VAVoice.lp2(bL, len, S, 2, b1, b2, b3, db1, db2, db3, ph);
          if (stereo) VAVoice.lp2(bR, len, S, 6, b1, b2, b3, db1, db2, db3, ph);
        }
      }
      if (this.hpQ > 0) {
        const c = this.hc, H = this.hp, a1 = c.a1, a2 = c.a2, a3 = c.a3, kk = c.k;
        let z1 = H[0], z2 = H[1];
        for (let k = 0; k < len; k++) {
          const x = bL[k], v3 = x - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          bL[k] = x - kk * v1 - v2;
        }
        H[0] = z1; H[1] = z2;
        if (stereo) {
          z1 = H[2]; z2 = H[3];
          for (let k = 0; k < len; k++) {
            const x = bR[k], v3 = x - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
            z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
            bR[k] = x - kk * v1 - v2;
          }
          H[2] = z1; H[3] = z2;
        }
      }
      const eb = this.eb, amp = this.amp, drv = this.drv;
      if (drv > 0) {
        const dn = this.dn, R = this.dcR, D = this.dc;
        let xl = D[0], yl = D[1], xr = D[2], yr = D[3];
        for (let k = 0; k < len; k++) {
          let x = bL[k] * drv; x = (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x)) * dn;
          yl = x - xl + R * yl; xl = x; bL[k] = yl;
          if (stereo) {
            x = bR[k] * drv; x = (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x)) * dn;
            yr = x - xr + R * yr; xr = x; bR[k] = yr;
          }
        }
        D[0] = xl; D[1] = yl; D[2] = xr; D[3] = yr;
      }
      if (stereo) {
        for (let k = 0; k < len; k++) { const g = eb[k] * amp; outL[off + k] += bL[k] * g; outR[off + k] += bR[k] * g; }
      } else {
        for (let k = 0; k < len; k++) { const y = bL[k] * eb[k] * amp; outL[off + k] += y; outR[off + k] += y; }
      }
      if (((this.age + len) & 31) === 0) {
        for (let i = 0; i < 8; i++) if (S[i] < FLUSH && S[i] > -FLUSH) S[i] = 0;
        const H = this.hp; for (let i = 0; i < 4; i++) if (H[i] < FLUSH && H[i] > -FLUSH) H[i] = 0;
      }
    }
  }

  function vaDef(key, label, family, range, voiceMode, maxVoices, gm, params, cfgFn, tailSec, extra) {
    const def = {
      key, label, family, kind: 'melodic', voiceMode, range, maxVoices, tailSec, midiProgram: gm,
      params,
      createVoice(env) { return new VAVoice(env, cfgFn(env.params)); }
    };
    if (extra) Object.assign(def, extra);
    reg(def);
  }

  // Supersaw: JP-8000 detune curve and mix law (A. Szabo, "How to emulate the super saw", 2010).
  const SS_OFS = [-0.11002313, -0.06288439, -0.01952356, 0, 0.01991221, 0.06216538, 0.10745242];
  const SS_PAN = [-0.95, 0.75, -0.45, 0, 0.45, -0.75, 0.95];
  function ssDetune(x) {
    return ((((((((((10028.7312891634 * x - 50818.8652045924) * x + 111363.4808729368) * x -
      138150.6761080548) * x + 106649.6679158292) * x - 53046.9642751875) * x + 17019.9518580080) * x -
      3425.0836591318) * x + 404.2703938388) * x - 24.1878824391) * x + 0.6717417634) * x + 0.0030115596;
  }
  const ssCache = new Map();
  function supersawCfg(p) {
    const key = p.detune + ':' + p.mix + ':' + p.width;
    if (ssCache.has(key)) return ssCache.get(key);
    const D = ssDetune(DSP.clamp(p.detune, 0, 1));
    const m = DSP.clamp(p.mix, 0, 1);
    const gc = -0.55366 * m + 0.99785, gs = -0.73764 * m * m + 1.2841 * m + 0.044372;
    const osc = [];
    for (let j = 0; j < 7; j++) {
      const ratio = 1 + SS_OFS[j] * D;
      osc.push({ shape: 'saw', det: 1200 * M.log2(ratio), gain: j === 3 ? gc : gs, pan: SS_PAN[j] * p.width, phase: 'seed' });
    }
    const cfg = { osc, headroom: 1 + 0.11 * D + 0.02, hpFund: 0.7071,
      lp: { cutoff: 7500, kt: 0.25, q: 0.8, env: { amt: 0.8, a: 0, tau: 0.35, s: 0 }, vel: 0.5 },
      amp: [0.004, 0.8, 0.82, 0.32], gain: 0.4 * 0.62 / (gc + 6 * gs * 0.55), stereo: true };
    ssCache.set(key, cfg);
    return cfg;
  }
  vaDef('supersaw', 'Supersaw', 'synth', [48, 96], 'poly', 6, 81,
    { detune: P(0.42, 0, 1), mix: P(0.78, 0, 1), width: P(1, 0, 1), brightness: P(1, 0.25, 3) },
    supersawCfg, 0.8, { cost: 'heavy' });

  const sawLeadCfg = { osc: [{ shape: 'saw', det: -7, phase: 'seed' }, { shape: 'saw', det: 7, phase: 'seed' },
    { shape: 'square', oct: -12, gain: 0.32 }],
  lp: { cutoff: 1900, kt: 0.55, q: 1.05, env: { amt: 2.2, a: 0, tau: 0.22, s: 0.15 }, vel: 0.5 },
  amp: [0.005, 0.5, 0.86, 0.16], vib: [0.13, 5.4, 0.28], gain: 0.205 };
  vaDef('sawLead', 'Lead Serra', 'synth', [55, 96], 'mono', 1, 81,
    { glideMs: GLIDE, brightness: P(1, 0.25, 3) }, () => sawLeadCfg, 0.5, { cost: 'medium' });

  const sqLeadCfg = { osc: [{ shape: 'pwm', det: -4, phase: 'seed' }, { shape: 'pwm', det: 4, phase: 'seed' }],
    pwm: { rate: 0.35, depth: 0.18, width: 0.5 },
    lp: { cutoff: 2600, kt: 0.5, q: 0.85, env: { amt: 1.3, a: 0, tau: 0.18, s: 0.2 }, vel: 0.4 },
    amp: [0.004, 0.4, 0.85, 0.13], vib: [0.1, 5.6, 0.3], gain: 0.16 };
  vaDef('squareLead', 'Lead Quadrado', 'synth', [55, 96], 'mono', 1, 80,
    { glideMs: GLIDE, brightness: P(1, 0.25, 3) }, () => sqLeadCfg, 0.45, { cost: 'medium' });

  const pluckCfg = { osc: [{ shape: 'saw', gain: 0.75, phase: 'seed' }, { shape: 'square', det: 6, gain: 0.5, phase: 'seed' }],
    lp: { cutoff: 260, kt: 0.65, q: 1.15, env: { amt: 5.4, a: 0, tau: 0.15, s: 0 }, vel: 0.5 },
    amp: [0.0015, 1.1, 0, 0.3], gain: 0.5 };
  vaDef('pluck', 'Pluck', 'synth', [48, 96], 'poly', 8, 84, { brightness: P(1, 0.25, 3) }, () => pluckCfg, 0.5, { cost: 'medium' });

  const padWarmCfg = { osc: [{ shape: 'saw', det: -11, pan: -0.75, phase: 'seed', drift: [0.23, 4] },
    { shape: 'saw', det: 0, phase: 'seed', drift: [0.31, 3] }, { shape: 'saw', det: 11, pan: 0.75, phase: 'seed', drift: [0.19, 4] }],
  lp: { cutoff: 1200, kt: 0.3, q: 0.85, env: { amt: 0.7, a: 0.5, tau: 1.2, s: 0.3 } },
  amp: [0.4, 1.2, 0.9, 1.0], gain: 0.17, stereo: true };
  vaDef('padWarm', 'Pad Quente', 'synth', [36, 88], 'poly', 6, 89, { brightness: P(1, 0.25, 3) }, () => padWarmCfg, 1.6, { cost: 'medium' });

  const padAirCfg = { osc: [{ shape: 'tri', det: -7, pan: -0.6, phase: 'seed', drift: [0.17, 3] },
    { shape: 'tri', det: 7, pan: 0.6, phase: 'seed', drift: [0.27, 3] }, { shape: 'sine', oct: 12, gain: 0.3, phase: 'seed' },
    { shape: 'sine', oct: 0, gain: 0.45, phase: 'seed' }],
  noise: { gain: 0.14, f: 5200, q: 0.9 },
  amp: [0.8, 1.5, 0.92, 1.2], gain: 0.2, stereo: true };
  vaDef('padAir', 'Pad Etéreo', 'synth', [48, 96], 'poly', 6, 88, { brightness: P(1, 0.25, 3) }, () => padAirCfg, 1.9, { cost: 'medium' });

  const stringsCfg = { osc: [{ shape: 'saw', det: -12, pan: -0.8, phase: 'seed', drift: [0.29, 3] },
    { shape: 'saw', det: 1, phase: 'seed', drift: [0.37, 3] }, { shape: 'saw', det: 12, pan: 0.8, phase: 'seed', drift: [0.23, 3] }],
  lp: { cutoff: 4200, kt: 0.25, q: 0.75, env: { amt: 0.5, a: 0.25, tau: 0.8, s: 0.4 } },
  hpFund: 0.5,
  amp: [0.25, 1.0, 0.95, 0.45], vib: [0.14, 5.2, 0.3], gain: 0.185, stereo: true };
  vaDef('strings', 'Cordas', 'synth', [36, 96], 'poly', 8, 48, { brightness: P(1, 0.25, 3) }, () => stringsCfg, 0.8, { cost: 'medium' });

  const brassCfg = { osc: [{ shape: 'saw', det: -5, phase: 'seed' }, { shape: 'saw', det: 5, phase: 'seed' },
    { shape: 'pulse25', gain: 0.35, phase: 'seed' }],
  lp: { cutoff: 520, kt: 0.6, q: 1.1, env: { amt: 3.2, a: 0.07, tau: 0.35, s: 0.45 }, vel: 0.6 },
  scoop: [-1, 0.07], amp: [0.025, 0.6, 0.85, 0.2], vib: [0.08, 5.0, 0.35], gain: 0.25 };
  vaDef('brass', 'Metais', 'synth', [48, 84], 'poly', 6, 61, { brightness: P(1, 0.25, 3) }, () => brassCfg, 0.45, { cost: 'medium' });

  const synthBassCfg = { osc: [{ shape: 'saw', gain: 0.8 }, { shape: 'square', gain: 0.5, det: -3 }],
    lp: { cutoff: 230, kt: 0.5, q: 1.3, env: { amt: 3.8, a: 0, tau: 0.12, s: 0.12 }, vel: 0.5 },
    amp: [0.002, 0.7, 0.75, 0.08], gain: 0.29 };
  vaDef('synthBass', 'Baixo Synth', 'bass', [28, 60], 'mono', 1, 38,
    { glideMs: GLIDE, brightness: P(1, 0.25, 3) }, () => synthBassCfg, 0.25, { cost: 'medium' });

  const reeseCfg = { osc: [{ shape: 'saw', det: -12, drift: [0.13, 3] }, { shape: 'saw', det: 12, drift: [0.17, 3] },
    { shape: 'sine', gain: 0.75 }],
  lp: { cutoff: 900, kt: 0.15, q: 1.6, poles: 4, useParam: true },
  drive: 1.6, amp: [0.006, 0.5, 1, 0.12], gain: 0.19 };
  vaDef('reese', 'Reese', 'bass', [24, 55], 'legato', 1, 39,
    { glideMs: GLIDE, cutoff: P(900, 80, 8000), brightness: P(1, 0.25, 3) }, () => reeseCfg, 0.3, { cost: 'medium' });

  // ------------------------------------------------------------------------------------------------
  // FM (two 2-operator pairs, sine table): epianoFM, bells, fmBass
  // ------------------------------------------------------------------------------------------------
  const SOFF = 4096 * 256;
  const TO_SIN = 4096 / M.TWO_PI;
  //  cfg = {pairs: [{c, m, det, i0, i1, tau, amp, ampTau}], velIdx, keyHz, amp: ADSR, gain,
  //         trem: [rateHz, depth] (stereo autopan)}
  class FMVoice extends BaseVoice {
    constructor(env, cfg) {
      super(env);
      this.cfg = cfg;
      this.np = cfg.pairs.length;
      this.pc = new Float64Array(2); this.pm = new Float64Array(2);
      this.ic = new Float64Array(2); this.im = new Float64Array(2);
      this.rc = new Float64Array(2); this.rm = new Float64Array(2);
      this.idx = new Float64Array(2); this.dIdx = new Float64Array(2); this.iDec = new Float64Array(2); this.iSus = new Float64Array(2);
      this.iK = new Float64Array(2);
      this.pa = new Float64Array(2); this.dPa = new Float64Array(2); this.paT = new Float64Array(2); this.paK = new Float64Array(2);
      for (let j = 0; j < this.np; j++) {
        const pr = cfg.pairs[j], d = M.exp2((pr.det || 0) / 1200);
        this.rc[j] = pr.c * d; this.rm[j] = pr.m * d;
        this.iK[j] = M.exp2(-M.LOG2E * CTRL / (pr.tau * env.sr));
        this.paK[j] = pr.ampTau ? M.exp2(-M.LOG2E * CTRL / (pr.ampTau * env.sr)) : 1;
      }
      this.amp = 0; this.gL = 1; this.gR = 1; this.dgL = 0; this.dgR = 0; this.tPh = 0;
      this.tailSamples = Math.round(cfg.amp[3] * 1.6 * env.sr) + CTRL;
    }
    onStart(note) {
      const cfg = this.cfg, a = cfg.amp;
      this.setADSR(a[0], a[1], a[2], a[3], a[4] || 0);
      const vs = 1 - cfg.velIdx + cfg.velIdx * note.vel * (cfg.velPow ? note.vel : 1);
      const f = this.hz;
      const ks = cfg.keyHz ? Math.min(1.25, Math.sqrt(cfg.keyHz / (440 * M.exp2((note.midi - 69) / 12)))) : 1;
      for (let j = 0; j < this.np; j++) {
        const pr = cfg.pairs[j];
        const s = vs * ks * TO_SIN;
        this.iSus[j] = pr.i1 * s; this.iDec[j] = (pr.i0 - pr.i1) * s;
        this.idx[j] = pr.i0 * s; this.dIdx[j] = 0;
        this.pa[j] = pr.amp; this.paT[j] = pr.amp; this.dPa[j] = 0;
        this.pc[j] = 0; this.pm[j] = 0;
      }
      this.amp = cfg.gain * DSP.velAmp(note.vel);
      this.tPh = (DSP.hash32(this.seed, 3, 1) & 1023) / 1024;
      this.gL = 1; this.gR = 1; this.dgL = 0; this.dgR = 0;
      void f;
    }
    onLegato(note) { this.amp = this.cfg.gain * DSP.velAmp(note.vel); }
    onPitch() {
      const k = 4096 * this.invSr * this.hz;
      for (let j = 0; j < this.np; j++) { this.ic[j] = k * this.rc[j]; this.im[j] = k * this.rm[j]; }
    }
    onControl() {
      this.onPitch();
      const inv = 1 / CTRL;
      for (let j = 0; j < this.np; j++) {
        this.iDec[j] *= this.iK[j];
        this.dIdx[j] = (this.iSus[j] + this.iDec[j] - this.idx[j]) * inv;
        this.paT[j] *= this.paK[j];
        this.dPa[j] = (this.paT[j] - this.pa[j]) * inv;
      }
      const tr = this.cfg.trem;
      if (tr) {
        this.tPh += tr[0] * CTRL * this.invSr;
        const s = tr[1] * this.lfo(this.tPh);
        this.dgL = (1 + s - this.gL) * inv; this.dgR = (1 - s - this.gR) * inv;
      }
    }
    render(outL, outR, off, len) {
      const eb = this.eb, amp = this.amp;
      let pcA = this.pc[0], pmA = this.pm[0], iA = this.idx[0], aA = this.pa[0];
      const icA = this.ic[0], imA = this.im[0], diA = this.dIdx[0], daA = this.dPa[0];
      let pcB = this.pc[1], pmB = this.pm[1], iB = this.idx[1], aB = this.pa[1];
      const icB = this.ic[1], imB = this.im[1], diB = this.dIdx[1], daB = this.dPa[1];
      const two = this.np > 1;
      let gL = this.gL, gR = this.gR;
      const dgL = this.dgL, dgR = this.dgR;
      for (let k = 0; k < len; k++) {
        let x = pmA + SOFF, xi = x | 0, fr = x - xi; xi &= 4095;
        const mA = SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]);
        x = pcA + iA * mA + SOFF; xi = x | 0; fr = x - xi; xi &= 4095;
        let out = aA * (SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]));
        pmA += imA; if (pmA >= 4096) pmA -= 4096; pcA += icA; if (pcA >= 4096) pcA -= 4096;
        iA += diA; aA += daA;
        if (two) {
          x = pmB + SOFF; xi = x | 0; fr = x - xi; xi &= 4095;
          const mB = SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]);
          x = pcB + iB * mB + SOFF; xi = x | 0; fr = x - xi; xi &= 4095;
          out += aB * (SIN[xi] + fr * (SIN[xi + 1] - SIN[xi]));
          pmB += imB; if (pmB >= 4096) pmB -= 4096; pcB += icB; if (pcB >= 4096) pcB -= 4096;
          iB += diB; aB += daB;
        }
        const y = out * eb[k] * amp;
        outL[off + k] += y * gL; outR[off + k] += y * gR;
        gL += dgL; gR += dgR;
      }
      this.pc[0] = pcA; this.pm[0] = pmA; this.idx[0] = iA; this.pa[0] = aA;
      this.pc[1] = pcB; this.pm[1] = pmB; this.idx[1] = iB; this.pa[1] = aB;
      this.gL = gL; this.gR = gR;
    }
  }
  function fmDef(key, label, family, range, voiceMode, maxVoices, gm, params, cfg, tailSec, cost) {
    reg({ key, label, family, kind: 'melodic', voiceMode, range, maxVoices, tailSec, midiProgram: gm,
      params, cost, createVoice(env) { return new FMVoice(env, cfg); } });
  }
  // DX7-style e-piano: 1:1 pair (index decays, vel -> index: "bark") + 14:1 tine pair at the attack.
  fmDef('epianoFM', 'Piano Elétrico', 'keys', [36, 96], 'poly', 8, 4, {}, {
    pairs: [{ c: 1, m: 1, i0: 2.1, i1: 0.32, tau: 0.42, amp: 1 },
      { c: 1, m: 14, det: 2, i0: 1.6, i1: 0, tau: 0.035, amp: 0.38, ampTau: 0.22 }],
    velIdx: 0.85, velPow: true, keyHz: 330, amp: [0.0015, 0.9, 0.42, 0.32, 6.5], trem: [4.2, 0.22], gain: 0.27
  }, 0.6, 'medium');
  fmDef('bells', 'Sinos', 'keys', [60, 108], 'poly', 8, 14, {}, {
    pairs: [{ c: 1, m: 3.5, i0: 2.6, i1: 0.35, tau: 0.3, amp: 1 },
      { c: 2, m: 1, det: 4, i0: 0.8, i1: 0.1, tau: 0.25, amp: 0.25, ampTau: 0.4 }],
    velIdx: 0.6, keyHz: 900, amp: [0.0012, 1.5, 0, 0.6], trem: [0.9, 0.12], gain: 0.37
  }, 1.1, 'medium');
  fmDef('fmBass', 'Baixo FM', 'bass', [28, 60], 'mono', 1, 39, { glideMs: GLIDE }, {
    pairs: [{ c: 1, m: 1, i0: 3.6, i1: 0.75, tau: 0.055, amp: 1 },
      { c: 1, m: 2, i0: 1.2, i1: 0.1, tau: 0.03, amp: 0.3 }],
    velIdx: 0.6, amp: [0.002, 0.7, 0.72, 0.08], gain: 0.29
  }, 0.2, 'medium');

  // ------------------------------------------------------------------------------------------------
  // Piano: modal synthesis. 12 inharmonic partials f_n = n f0 sqrt(1 + B n^2) as rotating phasors,
  // two-stage decay (prompt + aftersound), hammer noise (5 ms), velocity -> brightness, a fast
  // "string buzz" layer above the 12th partial for low notes, dampers on noteOff.
  // ------------------------------------------------------------------------------------------------
  const NP = 12;
  class PianoVoice extends BaseVoice {
    constructor(env) {
      super(env);
      this.u = new Float64Array(NP); this.v = new Float64Array(NP); this.c = new Float64Array(NP); this.s = new Float64Array(NP);
      this.A = new Float64Array(NP); this.g1 = new Float64Array(NP); this.g2 = new Float64Array(NP);
      this.k1 = new Float64Array(NP); this.k2 = new Float64Array(NP); this.a = new Float64Array(NP); this.da = new Float64Array(NP);
      this.n = 0; this.acc = new Float64Array(CTRL);
      this.hamN = 0; this.hamA = 0; this.hamK = 0; this.hamLp = 0; this.hamC = 0; this.ns = 1;
      this.bz = { a1: 0, a2: 0, a3: 0, k: 0 }; this.bzOn = false; this.bzA = 0; this.bzK = 0; this.bzP = 0; this.bzInc = 0;
      this.bzT = null; this.bzSel = new TabSel('saw', env.sr); this.b1 = 0; this.b2 = 0;
      this.gl = 1; this.gr = 1; this.damp = 1; this.amp = 0;
      this.tailSamples = Math.round(1.0 * env.sr);
    }
    onStart(note) {
      this.setADSR(0.0002, 0, 1, 30, 0);
      const sr = this.sr, f0 = this.hz, vel = note.vel;
      const B = 4e-4;
      const T2 = DSP.clamp(3.2 * M.pow(261.6 / f0, 0.62), 0.5, 9);      // aftersound e-folding (s)
      const tilt = 0.36 - 0.26 * vel;                                     // dB/partial-ish brightness
      let n = 0;
      for (let h = 1; h <= NP; h++) {
        const fh = h * f0 * Math.sqrt(1 + B * h * h);
        if (fh > 0.42 * sr) break;
        const w = M.TWO_PI * fh / sr;
        this.c[n] = M.cos(w); this.s[n] = M.sin(w);
        this.u[n] = 1; this.v[n] = 0;
        // hammer at 1/8 of the string: comb on the partial amplitudes; spectral tilt by velocity
        const comb = 0.35 + 0.65 * Math.abs(M.sin(M.PI * h * 0.125)) ;
        let amp = comb * M.exp2(-(h - 1) * tilt) / M.pow(h, 0.55);
        if (fh > 0.32 * sr) amp *= (0.42 * sr - fh) / (0.1 * sr);
        this.A[n] = amp;
        const t2 = T2 / M.pow(h, 0.75), t1 = Math.max(0.05, t2 / 7);
        this.k1[n] = M.exp2(-M.LOG2E * CTRL / (t1 * sr)); this.k2[n] = M.exp2(-M.LOG2E * CTRL / (t2 * sr));
        this.g1[n] = 0.72; this.g2[n] = 0.28; this.a[n] = 0; this.da[n] = 0;
        n++;
      }
      this.n = n;
      this.damp = 1;
      // hammer noise burst
      this.ns = (this.seed ^ 0x2545F491) | 0 || 7;
      this.hamN = Math.round(0.005 * sr); this.hamA = 0.25 * (0.3 + 0.7 * vel); this.hamK = kTau(0.0015, sr);
      this.hamC = DSP.onePoleCoef(1200 + 5000 * vel, sr); this.hamLp = 0;
      // buzz layer for notes whose 12 partials stop low
      this.bzOn = 12 * f0 < 5000;
      if (this.bzOn) {
        L.svf(Math.min(11 * f0, 0.4 * sr), 0.7, sr, this.bz);
        this.bzT = this.bzSel.get(f0 * 1.02); this.bzInc = f0 * TN / sr; this.bzP = 0;
        this.bzA = 0.55 * (0.25 + 0.75 * vel * vel); this.bzK = M.exp2(-M.LOG2E * CTRL / (0.22 * sr));
        this.b1 = 0; this.b2 = 0;
      }
      const pan = DSP.clamp((note.midi - 64) / 48, -0.55, 0.55), pg = L.panGains(pan);
      this.gl = pg[0]; this.gr = pg[1];
      this.amp = 0.21 * DSP.velAmp(vel);
    }
    onRelease() { this.damp = M.exp2(-M.LOG2E * CTRL / (0.09 * this.sr)); }
    onControl() {
      let tot = 0;
      const inv = 1 / CTRL, d = this.damp;
      for (let j = 0; j < this.n; j++) {
        // renormalize the phasor at control ticks (exact rotation drifts by ~1e-16 per step)
        const u = this.u[j], v = this.v[j], r = 1.5 - 0.5 * (u * u + v * v);
        this.u[j] = u * r; this.v[j] = v * r;
        this.g1[j] *= this.k1[j] * d; this.g2[j] *= this.k2[j] * d;
        const t = this.A[j] * (this.g1[j] + this.g2[j]);
        this.da[j] = (t - this.a[j]) * inv;
        tot += t;
      }
      if (this.bzOn) { this.bzA *= this.bzK * d; if (this.bzA < 1e-5) this.bzA = 0; }
      if (tot < 2e-5 && this.age > this.hamN) this.on = false;
    }
    render(outL, outR, off, len) {
      const acc = this.acc;
      for (let k = 0; k < len; k++) acc[k] = 0;
      for (let j = 0; j < this.n; j++) {
        let u = this.u[j], v = this.v[j], a = this.a[j];
        const c = this.c[j], s = this.s[j], da = this.da[j];
        for (let k = 0; k < len; k++) {
          const nu = u * c - v * s; v = u * s + v * c; u = nu;
          acc[k] += v * a; a += da;
        }
        this.u[j] = u; this.v[j] = v; this.a[j] = a;
      }
      if (this.age < this.hamN) {
        let s = this.ns, lp = this.hamLp, ha = this.hamA;
        const hk = this.hamK, hc = this.hamC;
        const n = Math.min(len, this.hamN - this.age);
        for (let k = 0; k < n; k++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          lp += hc * (s * INV31 - lp);
          acc[k] += lp * ha * (k + this.age < 8 ? (k + this.age) / 8 : 1);
          ha *= hk;
        }
        this.ns = s; this.hamLp = lp; this.hamA = ha;
      }
      if (this.bzOn && this.bzA > 0) {
        const t = this.bzT, inc = this.bzInc, c = this.bz;
        let p = this.bzP, z1 = this.b1, z2 = this.b2;
        const ba = this.bzA;
        for (let k = 0; k < len; k++) {
          const i = p | 0, x = t[i] + (p - i) * (t[i + 1] - t[i]);
          p += inc; if (p >= TN) p -= TN;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          acc[k] += (x - c.k * v1 - v2) * ba;
        }
        this.bzP = p; this.b1 = z1; this.b2 = z2;
      }
      const eb = this.eb, gl = this.gl * this.amp, gr = this.gr * this.amp;
      for (let k = 0; k < len; k++) { const y = acc[k] * eb[k]; outL[off + k] += y * gl; outR[off + k] += y * gr; }
    }
  }
  reg({ key: 'piano', label: 'Piano', family: 'keys', kind: 'melodic', voiceMode: 'poly', range: [21, 108],
    maxVoices: 10, tailSec: 1.0, midiProgram: 0, params: {}, cost: 'heavy',
    createVoice(env) { return new PianoVoice(env); } });

  // ------------------------------------------------------------------------------------------------
  // Organ: 9 drawbars (additive table built at f0/2 so 16' is harmonic 1), percussion, key click;
  // insert = Leslie (crossover 800 Hz, horn and drum rotors: AM + modulated delay, 0.8 / 6.7 Hz).
  // ------------------------------------------------------------------------------------------------
  // drawbars 16' 5 1/3' 8' 4' 2 2/3' 2' 1 3/5' 1 1/3' 1'  ->  harmonics (of f0/2) 1 3 2 4 6 8 10 12 16
  const DB_H = [1, 3, 2, 4, 6, 8, 10, 12, 16];
  const DB_SET = [8, 8, 8, 6, 0, 0, 0, 0, 3];
  const ORGAN_AMPS = new Float64Array(17);
  for (let i = 0; i < 9; i++) if (DB_SET[i] > 0) ORGAN_AMPS[DB_H[i]] += M.exp2(-(8 - DB_SET[i]) * 3 / 6.0206);
  function organTable(f, sr) { return L.additiveTable('organ', ORGAN_AMPS, f, sr); }
  class OrganVoice extends BaseVoice {
    constructor(env) {
      super(env);
      this.sel = new TabSel('organ', env.sr, organTable); this.t = null; this.p = 0; this.inc = 0;
      this.pp = 0; this.pinc = 0; this.pa = 0; this.pk = 0;
      this.ck = 0; this.cA = 0; this.ns = 1; this.cz1 = 0; this.cz2 = 0; this.cc = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.amp = 0; this.tailSamples = Math.round(0.15 * env.sr);
    }
    onStart(note) {
      this.setADSR(0.004, 0, 1, 0.06, 0);
      this.p = 0; this.pp = 0;
      this.pa = 0.32 * (0.5 + 0.5 * note.vel); this.pk = kTau(0.22, this.sr);
      this.cA = 0.22 * (0.4 + 0.6 * note.vel); this.ck = kTau(0.0025, this.sr);
      this.ns = (this.seed ^ 0x68E31DA4) | 0 || 3; this.cz1 = 0; this.cz2 = 0;
      L.svf(2600, 0.9, this.sr, this.cc);
      this.amp = 0.16 * (0.7 + 0.3 * DSP.velAmp(note.vel));
    }
    onRelease() { this.cA = Math.max(this.cA, 0.08); }
    onPitch() {
      this.t = this.sel.get(this.hz * 0.5);
      this.inc = 0.5 * this.hz * TN * this.invSr;
      this.pinc = 3 * this.hz * TN * this.invSr;      // percussion on the 3rd harmonic (2 2/3')
    }
    onControl() { this.onPitch(); }
    render(outL, outR, off, len) {
      const t = this.t, inc = this.inc, eb = this.eb, amp = this.amp, pinc = this.pinc, c = this.cc;
      let p = this.p, pp = this.pp, pa = this.pa, ca = this.cA, s = this.ns, z1 = this.cz1, z2 = this.cz2;
      const kg = this.kGain * this.level;
      const pk = this.pk, ck = this.ck;
      for (let k = 0; k < len; k++) {
        let i = p | 0;
        let y = t[i] + (p - i) * (t[i + 1] - t[i]);
        p += inc; if (p >= TN) p -= TN;
        if (pa > 1e-5) {
          i = pp | 0;
          y += pa * (SINE_T[i] + (pp - i) * (SINE_T[i + 1] - SINE_T[i]));
          pp += pinc; if (pp >= TN) pp -= TN;
          pa *= pk;
        }
        let out = y * eb[k];
        if (ca > 1e-5) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          if (eb[k] > 0) out += v1 * ca * kg;
          ca *= ck;
        }
        out *= amp;
        outL[off + k] += out; outR[off + k] += out;
      }
      this.p = p; this.pp = pp; this.pa = pa; this.cA = ca; this.ns = s; this.cz1 = z1; this.cz2 = z2;
    }
  }
  function createLeslie(env) {
    const sr = env.sr, fast = (env.params.leslie || 0) >= 0.5;
    const hornHz = fast ? 6.7 : 0.8, drumHz = fast ? 5.8 : 0.67;
    const N = 2048, MASK = N - 1;
    const bufH = new Float64Array(N), bufD = new Float64Array(N);
    const xo = L.svf(800, 0.7071, sr), xa1 = xo.a1, xa2 = xo.a2, xa3 = xo.a3;
    const hBase = 0.0025 * sr, hDep = 0.00044 * sr, dBase = 0.003 * sr, dDep = 0.0006 * sr;
    // state: 0 z1, 1 z2, 2 hPh, 3 dPh, 4..11 hdl hdr ddl ddr hal har dal dar, 12 w, 13 n
    const st = new Float64Array(14);
    st[2] = 0.13; st[3] = 0.61; st[4] = hBase; st[5] = hBase; st[6] = dBase; st[7] = dBase;
    st[8] = 1; st[9] = 1; st[10] = 1; st[11] = 1;
    const dt = 32 / sr, inv = 1 / 32;
    return {
      tailSec: 0.1,
      process(Lb, Rb, len) {
        let z1 = st[0], z2 = st[1], hPh = st[2], dPh = st[3];
        let hdl = st[4], hdr = st[5], ddl = st[6], ddr = st[7], hal = st[8], har = st[9], dal = st[10], dar = st[11];
        let w = st[12] | 0, n = st[13];
        let k = 0;
        while (k < len) {
          const ph = n % 32;
          let dhdl = 0, dhdr = 0, dddl = 0, dddr = 0, dhal = 0, dhar = 0, ddal = 0, ddar = 0;
          // ramp targets for this 32-sample tick (recomputed identically for a partial tick)
          {
            const t0 = n - ph;
            const hp = 0.13 + hornHz * dt * (t0 / 32 + 1), dp = 0.61 + drumHz * dt * (t0 / 32 + 1);
            hPh = hp; dPh = dp;
            let x = (hp - Math.floor(hp)) * 4096, i = x | 0; const hs = SIN[i] + (x - i) * (SIN[i + 1] - SIN[i]);
            x = (hp + 0.25 - Math.floor(hp + 0.25)) * 4096; i = x | 0; const hc = SIN[i] + (x - i) * (SIN[i + 1] - SIN[i]);
            x = (dp - Math.floor(dp)) * 4096; i = x | 0; const ds = SIN[i] + (x - i) * (SIN[i + 1] - SIN[i]);
            x = (dp + 0.25 - Math.floor(dp + 0.25)) * 4096; i = x | 0; const dc = SIN[i] + (x - i) * (SIN[i + 1] - SIN[i]);
            const rem = 32 - ph, ir = 1 / rem;
            dhdl = (hBase + hDep * hs - hdl) * ir; dhdr = (hBase - hDep * hs - hdr) * ir;
            dddl = (dBase + dDep * ds - ddl) * ir; dddr = (dBase - dDep * ds - ddr) * ir;
            dhal = (1 + 0.32 * hc - hal) * ir; dhar = (1 - 0.32 * hc - har) * ir;
            ddal = (1 + 0.14 * dc - dal) * ir; ddar = (1 - 0.14 * dc - dar) * ir;
          }
          const seg = Math.min(len - k, 32 - ph);
          for (let j = 0; j < seg; j++, k++) {
            const x = 0.5 * (Lb[k] + Rb[k]);
            const v3 = x - z2, v1 = xa1 * z1 + xa2 * v3, v2 = z2 + xa2 * z1 + xa3 * v3;
            z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
            bufH[w] = x - v2; bufD[w] = v2;
            hdl += dhdl; hdr += dhdr; ddl += dddl; ddr += dddr; hal += dhal; har += dhar; dal += ddal; dar += ddar;
            // fractional delay reads (positions kept positive: w + N - delay)
            let pos = w + N - hdl, ip = pos | 0, f = pos - ip, i0 = ip & MASK;
            let yl = (bufH[i0] + f * (bufH[(ip + 1) & MASK] - bufH[i0])) * hal;
            pos = w + N - ddl; ip = pos | 0; f = pos - ip; i0 = ip & MASK;
            yl += (bufD[i0] + f * (bufD[(ip + 1) & MASK] - bufD[i0])) * dal;
            pos = w + N - hdr; ip = pos | 0; f = pos - ip; i0 = ip & MASK;
            let yr = (bufH[i0] + f * (bufH[(ip + 1) & MASK] - bufH[i0])) * har;
            pos = w + N - ddr; ip = pos | 0; f = pos - ip; i0 = ip & MASK;
            yr += (bufD[i0] + f * (bufD[(ip + 1) & MASK] - bufD[i0])) * dar;
            w = (w + 1) & MASK;
            Lb[k] = yl; Rb[k] = yr;
          }
          n += seg;
        }
        if (z1 < FLUSH && z1 > -FLUSH) z1 = 0;
        if (z2 < FLUSH && z2 > -FLUSH) z2 = 0;
        st[0] = z1; st[1] = z2; st[2] = hPh; st[3] = dPh;
        st[4] = hdl; st[5] = hdr; st[6] = ddl; st[7] = ddr; st[8] = hal; st[9] = har; st[10] = dal; st[11] = dar;
        st[12] = w; st[13] = n;
      }
    };
  }
  reg({ key: 'organ', label: 'Órgão', family: 'keys', kind: 'melodic', voiceMode: 'poly', range: [36, 96],
    maxVoices: 8, tailSec: 0.15, midiProgram: 16, params: { leslie: P(0, 0, 1) }, cost: 'light',
    createVoice(env) { return new OrganVoice(env); }, createInsert: createLeslie });

  // ------------------------------------------------------------------------------------------------
  // Modal voice (mallet): a few decaying sinusoids + noise attack.
  // ------------------------------------------------------------------------------------------------
  class MalletVoice extends BaseVoice {
    constructor(env) {
      super(env);
      this.u = new Float64Array(3); this.v = new Float64Array(3); this.c = new Float64Array(3); this.s = new Float64Array(3);
      this.a = new Float64Array(3); this.k = new Float64Array(3); this.n = 0;
      this.ns = 1; this.na = 0; this.nk = 0; this.z1 = 0; this.z2 = 0; this.bc = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.amp = 0; this.tailSamples = Math.round(0.3 * env.sr); this.acc = new Float64Array(CTRL); this.nOn = false;
    }
    onStart(note) {
      this.setADSR(0.0005, 0, 1, 0.25, 0);
      const f0 = this.hz, sr = this.sr, vel = note.vel;
      const ratios = [1, 3.9, 10.7], amps = [1, 0.32 * (0.4 + 0.6 * vel), 0.12 * vel];
      const t60 = DSP.clamp(1.5 * M.pow(220 / f0, 0.5), 0.35, 2.4);
      const decs = [t60, t60 * 0.28, t60 * 0.08];
      let n = 0;
      for (let j = 0; j < 3; j++) {
        const f = f0 * ratios[j];
        if (f > 0.42 * sr) continue;
        const w = M.TWO_PI * f / sr;
        this.c[n] = M.cos(w); this.s[n] = M.sin(w); this.u[n] = 1; this.v[n] = 0;
        this.a[n] = amps[j]; this.k[n] = k60(decs[j], sr); n++;
      }
      this.n = n;
      this.ns = (this.seed ^ 0x1B873593) | 0 || 5;
      this.na = 0.35 * vel; this.nk = kTau(0.003, sr); this.z1 = 0; this.z2 = 0;
      L.svf(Math.min(2500 + 2 * f0, 0.4 * sr), 1.2, sr, this.bc);
      this.amp = 0.4 * DSP.velAmp(vel);
    }
    onControl() {
      const U = this.u, V = this.v;
      for (let j = 0; j < this.n; j++) { const r = 1.5 - 0.5 * (U[j] * U[j] + V[j] * V[j]); U[j] *= r; V[j] *= r; }
      this.nOn = this.na > 1e-6;
      if (this.a[0] < 2e-5 && this.age > 1000) this.on = false;
    }
    render(outL, outR, off, len) {
      const eb = this.eb, amp = this.amp, acc = this.acc;
      for (let k = 0; k < len; k++) acc[k] = 0;
      for (let j = 0; j < this.n; j++) {
        let u = this.u[j], v = this.v[j], a = this.a[j];
        const c = this.c[j], s = this.s[j], kk = this.k[j];
        for (let k = 0; k < len; k++) {
          const nu = u * c - v * s; v = u * s + v * c; u = nu;
          acc[k] += v * a; a *= kk;
        }
        this.u[j] = u; this.v[j] = v; this.a[j] = a;
      }
      if (this.nOn) {
        const c = this.bc, nk = this.nk;
        let s = this.ns, na = this.na, z1 = this.z1, z2 = this.z2;
        for (let k = 0; k < len; k++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const x = s * INV31;
          const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
          z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
          acc[k] += v1 * na; na *= nk;
        }
        this.ns = s; this.na = na; this.z1 = z1; this.z2 = z2;
      }
      for (let k = 0; k < len; k++) { const o = acc[k] * eb[k] * amp; outL[off + k] += o; outR[off + k] += o; }
    }
  }
  reg({ key: 'mallet', label: 'Marimba', family: 'keys', kind: 'melodic', voiceMode: 'poly', range: [48, 96],
    maxVoices: 8, tailSec: 0.4, midiProgram: 12, params: {}, cost: 'light',
    createVoice(env) { return new MalletVoice(env); } });

  // ------------------------------------------------------------------------------------------------
  // Formant voices: choirPad (2 detuned saws, each through 3 band-pass formants morphing a <-> o)
  // and vocalChop (saw with jitter -> 3 formants per vowel, breath noise, formant / pitch params).
  // ------------------------------------------------------------------------------------------------
  const VOWELS = [[800, 1150, 2900], [400, 1700, 2600], [300, 2200, 3000], [450, 800, 2830], [325, 700, 2530]];
  const VGAIN = [[1, 0.55, 0.22], [1, 0.45, 0.3], [1, 0.35, 0.32], [1, 0.6, 0.18], [1, 0.4, 0.14]];
  function bw(f) { return Math.max(70, 0.09 * f + 40); }

  class FormantVoice extends BaseVoice {
    constructor(env, cfg) {
      super(env);
      this.cfg = cfg;
      this.sel = new TabSel('saw', env.sr); this.sel2 = new TabSel('saw', env.sr);
      this.t1 = null; this.t2 = null; this.p1 = 0; this.p2 = 0; this.i1 = 0; this.i2 = 0;
      this.ca = new Float64Array(9); this.cb = new Float64Array(9); this.cc = new Float64Array(9);
      this.fs = new Float64Array(12);           // filter states (3 formants x 2 states x 2 channels)
      this.fg = new Float64Array(3);
      this.tmp = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.bL = new Float64Array(CTRL); this.bR = new Float64Array(CTRL);
      this.ns = 1; this.jit = 0; this.jitT = 0; this.mPh = 0; this.amp = 0;
      this.formant = M.exp2((env.params.formant || 0) / 12);
      this.tailSamples = Math.round(cfg.amp[3] * 1.6 * env.sr) + CTRL;
    }
    setVowelCoefs(dst, vi, shift) {
      const F = VOWELS[vi];
      for (let j = 0; j < 3; j++) {
        const f = Math.min(F[j] * shift, 0.42 * this.sr);
        L.svf(f, f / bw(f), this.sr, this.tmp);
        dst[3 * j] = this.tmp.a1; dst[3 * j + 1] = this.tmp.a2; dst[3 * j + 2] = this.tmp.a3;
      }
    }
    onStart(note) {
      const cfg = this.cfg, a = cfg.amp;
      this.setADSR(a[0], a[1], a[2], a[3], a[4] || 0);
      this.pitchOfs = this.envr.params.pitch || 0;
      this.fs.fill(0);
      this.p1 = seedPhase(this.seed, 1); this.p2 = seedPhase(this.seed, 2);
      this.ns = (this.seed ^ 0x27D4EB2F) | 0 || 9;
      this.mPh = (DSP.hash32(this.seed, 9, 9) & 1023) / 1024;
      if (cfg.choir) {
        this.setVowelCoefs(this.ca, 0, this.formant); this.setVowelCoefs(this.cb, 3, this.formant);
      } else {
        this.setVowelCoefs(this.ca, note.vowel | 0, this.formant); this.cb.set(this.ca);
      }
      this.cc.set(this.ca);
      const g = VGAIN[cfg.choir ? 0 : note.vowel | 0];
      for (let j = 0; j < 3; j++) this.fg[j] = g[j];
      this.amp = cfg.gain * DSP.velAmp(note.vel);
      if (cfg.vib) { this.vibDepth = Math.max(this.vibDepth, cfg.vib[0]); this.vibRate = cfg.vib[1]; this.vibDelay = Math.round(cfg.vib[2] * this.sr); }
      this.jit = 0; this.jitT = 0;
    }
    onLegato(note) {
      this.amp = this.cfg.gain * DSP.velAmp(note.vel);
      if (!this.cfg.choir) { this.setVowelCoefs(this.ca, note.vowel | 0, this.formant); this.cc.set(this.ca); }
    }
    onPitch() {
      const det = this.cfg.det ? M.exp2(this.cfg.det / 1200) : 1;
      const f1 = this.hz / det, f2 = this.hz * det;
      this.t1 = this.sel.get(f1 * 1.03); this.t2 = this.sel2.get(f2 * 1.03);
      this.i1 = f1 * TN * this.invSr; this.i2 = f2 * TN * this.invSr;
    }
    onControl() {
      const cfg = this.cfg;
      if (cfg.jitter) {
        // smoothed random pitch wander (+-cents) at control rate
        let s = this.ns; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.ns = s;
        this.jitT += 0.02 * (s * INV31 - this.jitT);
        this.jit += 0.05 * (this.jitT - this.jit);
        this.pitchOfs = (this.envr.params.pitch || 0) + this.jit * cfg.jitter * 0.3;
        this.updatePitch();
      }
      if (cfg.choir) {
        this.mPh += 0.09 * CTRL * this.invSr;
        const m = 0.5 + 0.5 * this.lfo(this.mPh);
        for (let i = 0; i < 9; i++) this.cc[i] = this.ca[i] + m * (this.cb[i] - this.ca[i]);
      }
      this.onPitch();
    }
    render(outL, outR, off, len) {
      const bL = this.bL, bR = this.bR, cfg = this.cfg, two = !!cfg.choir;
      const t1 = this.t1, t2 = this.t2, i1 = this.i1, i2 = this.i2;
      let p1 = this.p1, p2 = this.p2, s = this.ns;
      const breath = cfg.breath || 0;
      for (let k = 0; k < len; k++) {
        let i = p1 | 0;
        let x1 = t1[i] + (p1 - i) * (t1[i + 1] - t1[i]);
        p1 += i1; if (p1 >= TN) p1 -= TN;
        i = p2 | 0;
        const x2 = t2[i] + (p2 - i) * (t2[i + 1] - t2[i]);
        p2 += i2; if (p2 >= TN) p2 -= TN;
        if (breath > 0) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; x1 += breath * s * INV31; }
        if (two) { bL[k] = x1; bR[k] = x2; } else bL[k] = 0.5 * (x1 + x2);
      }
      this.p1 = p1; this.p2 = p2; if (breath > 0) this.ns = s;
      const C = this.cc, F = this.fs, G = this.fg;
      for (let ch = 0; ch < (two ? 2 : 1); ch++) {
        const b = ch === 0 ? bL : bR, o = ch * 6;
        let z0 = F[o], z1 = F[o + 1], z2 = F[o + 2], z3 = F[o + 3], z4 = F[o + 4], z5 = F[o + 5];
        const a0 = C[0], a1 = C[1], a2 = C[2], b0 = C[3], b1 = C[4], b2 = C[5], c0 = C[6], c1 = C[7], c2 = C[8];
        const g0 = G[0], g1 = G[1], g2 = G[2];
        for (let k = 0; k < len; k++) {
          const x = b[k];
          let v3 = x - z1, v1 = a0 * z0 + a1 * v3, v2 = z1 + a1 * z0 + a2 * v3;
          z0 = 2 * v1 - z0; z1 = 2 * v2 - z1;
          let y = v1 * g0;
          v3 = x - z3; v1 = b0 * z2 + b1 * v3; v2 = z3 + b1 * z2 + b2 * v3;
          z2 = 2 * v1 - z2; z3 = 2 * v2 - z3;
          y += v1 * g1;
          v3 = x - z5; v1 = c0 * z4 + c1 * v3; v2 = z5 + c1 * z4 + c2 * v3;
          z4 = 2 * v1 - z4; z5 = 2 * v2 - z5;
          b[k] = y + v1 * g2;
        }
        F[o] = z0; F[o + 1] = z1; F[o + 2] = z2; F[o + 3] = z3; F[o + 4] = z4; F[o + 5] = z5;
      }
      if (((this.age + len) & 31) === 0) { for (let i = 0; i < 12; i++) if (F[i] < FLUSH && F[i] > -FLUSH) F[i] = 0; }   // flush only on control ticks (slice-independent)
      const eb = this.eb, amp = this.amp;
      if (two) for (let k = 0; k < len; k++) { const g = eb[k] * amp; outL[off + k] += bL[k] * g; outR[off + k] += bR[k] * g; }
      else for (let k = 0; k < len; k++) { const y = bL[k] * eb[k] * amp; outL[off + k] += y; outR[off + k] += y; }
    }
  }
  const choirCfg = { choir: true, det: 9, amp: [0.6, 1.5, 0.95, 1.0], vib: [0.1, 4.8, 0.4], gain: 0.62, breath: 0.04 };
  reg({ key: 'choirPad', label: 'Coral', family: 'vox', kind: 'melodic', voiceMode: 'poly', range: [43, 84],
    maxVoices: 6, tailSec: 1.6, midiProgram: 52, params: { formant: P(0, -12, 12) }, cost: 'medium',
    createVoice(env) { return new FormantVoice(env, choirCfg); } });
  const chopCfg = { choir: false, det: 3, jitter: 1, amp: [0.004, 0.35, 0.85, 0.07], gain: 0.75, breath: 0.07 };
  reg({ key: 'vocalChop', label: 'Vocal Chop', family: 'vox', kind: 'melodic', voiceMode: 'mono', range: [48, 84],
    maxVoices: 1, tailSec: 0.15, midiProgram: 54,
    params: { formant: P(0, -12, 12), pitch: P(0, -24, 24), glideMs: GLIDE }, cost: 'medium',
    createVoice(env) { return new FormantVoice(env, chopCfg); } });

  // ------------------------------------------------------------------------------------------------
  // cowbellPhonk: 2 squares (f, 1.48 f) -> BP at 2f (Q 3) -> two-stage decay -> drive.
  // ------------------------------------------------------------------------------------------------
  class CowbellVoice extends BaseVoice {
    constructor(env) {
      super(env);
      this.s1 = new TabSel('square', env.sr); this.s2 = new TabSel('square', env.sr);
      this.t1 = null; this.t2 = null; this.p1 = 0; this.p2 = 0; this.i1 = 0; this.i2 = 0;
      this.bp = { a1: 0, a2: 0, a3: 0, k: 0 }; this.z1 = 0; this.z2 = 0;
      this.drv = 1 + 5 * (env.params.drive !== undefined ? env.params.drive : 0.5);
      this.dn = 1 / DSP.softClip(this.drv * 0.6);
      this.decay = env.params.decay !== undefined ? env.params.decay : 0.35;
      this.amp = 0; this.tailSamples = Math.round(0.4 * env.sr);
    }
    onStart(note) {
      // fast initial drop then the tail: decay to 0.4 in decay/4, tail T60 = decay
      this.setADSR(0.0004, this.decay * 0.22, 0.4, 0.06, this.decay);
      this.p1 = 0; this.p2 = 0; this.z1 = 0; this.z2 = 0;
      this.amp = 0.489 * DSP.velAmp(note.vel) * (note.accent ? 1.25 : 1);
    }
    onPitch() {
      const f = this.hz;
      this.t1 = this.s1.get(f); this.t2 = this.s2.get(f * 1.48);
      this.i1 = f * TN * this.invSr; this.i2 = 1.48 * f * TN * this.invSr;
      L.svf(Math.min(2 * f, 0.4 * this.sr), 3, this.sr, this.bp);
    }
    onControl() { if (this.noteAge < 64 || this.hz !== this.lastHz) { this.onPitch(); this.lastHz = this.hz; } }
    render(outL, outR, off, len) {
      const t1 = this.t1, t2 = this.t2, i1 = this.i1, i2 = this.i2, c = this.bp, eb = this.eb, amp = this.amp;
      const drv = this.drv, dn = this.dn;
      let p1 = this.p1, p2 = this.p2, z1 = this.z1, z2 = this.z2;
      for (let k = 0; k < len; k++) {
        let i = p1 | 0;
        let x = t1[i] + (p1 - i) * (t1[i + 1] - t1[i]);
        i = p2 | 0;
        x += t2[i] + (p2 - i) * (t2[i + 1] - t2[i]);
        p1 += i1; if (p1 >= TN) p1 -= TN; p2 += i2; if (p2 >= TN) p2 -= TN;
        const v3 = x - z2, v1 = c.a1 * z1 + c.a2 * v3, v2 = z2 + c.a2 * z1 + c.a3 * v3;
        z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
        let y = (v1 * 0.8 + x * 0.12) * eb[k] * drv;
        y = y <= -3 ? -1 : y >= 3 ? 1 : y * (27 + y * y) / (27 + 9 * y * y);
        y *= dn * amp;
        outL[off + k] += y; outR[off + k] += y;
      }
      this.p1 = p1; this.p2 = p2; this.z1 = z1; this.z2 = z2;
    }
  }
  reg({ key: 'cowbellPhonk', label: 'Cowbell Phonk', family: 'synth', kind: 'melodic', voiceMode: 'poly',
    range: [60, 96], maxVoices: 4, tailSec: 0.5, midiProgram: 113,
    params: { decay: P(0.35, 0.15, 0.6), drive: P(0.5, 0, 1) }, cost: 'medium',
    createVoice(env) { return new CowbellVoice(env); } });

  // ------------------------------------------------------------------------------------------------
  // 808: sine with a +12 st -> 0 pitch drop in 40 ms, long exponential decay (`decay`, T60 s),
  // `drive` (softClip, loudness compensated), `dist` (hard clip + LP), glide; a legato note without
  // glide re-punches the pitch drop phase-continuously (no click). Also `sub`.
  // ------------------------------------------------------------------------------------------------
  const normCache = new Map();
  function clipNorm(kind, g, lpMix) {
    const key = kind + ':' + g + ':' + (lpMix || 0);
    let v = normCache.get(key);
    if (v !== undefined) return v;
    let e0 = 0, e1 = 0;
    for (let i = 0; i < 1024; i++) {
      const x = SIN[i * 4];
      const y = kind === 'soft' ? DSP.softClip(g * x) : DSP.hardClip(g * x, 1);
      e0 += x * x; e1 += y * y;
    }
    v = Math.sqrt(e0 / e1);
    normCache.set(key, v);
    return v;
  }
  class Bass808Voice extends BaseVoice {
    constructor(env, sub) {
      super(env);
      this.isSub = !!sub;
      const p = env.params;
      this.decay = p.decay !== undefined ? p.decay : 1.6;
      this.drive = p.drive !== undefined ? p.drive : 0.25;
      this.dist = p.dist !== undefined ? p.dist : 0;
      this.dg = 1 + 5 * this.drive; this.dnorm = clipNorm('soft', this.dg);
      this.xg = 1 + 9 * this.dist; this.xnorm = clipNorm('hard', this.xg) * 1.15;
      this.lpc = DSP.onePoleCoef(2400, env.sr); this.lp = 0;
      this.p = 0; this.inc = 0; this.dinc = 0; this.p2 = 0; this.punchT = 0; this.punch = 0;
      this.amp = 0; this.tailSamples = Math.round(0.25 * env.sr);
    }
    onStart(note) {
      if (this.isSub) this.setADSR(0.003, 0, 1, 0.07, 0);
      else this.setADSR(0.0012, 0, 1, 0.08, this.decay);
      this.p = 0; this.p2 = 0; this.lp = 0; this.dinc = 0; this.inc = 0;
      this.punchT = this.isSub ? 0 : Math.round(0.04 * this.sr);
      this.amp = (this.isSub ? 0.18 : 0.333) * DSP.velAmp(note.vel);
      this.firstInc = true;
    }
    onLegato(note) {
      this.amp = (this.isSub ? 0.18 : 0.333) * DSP.velAmp(note.vel);
      if (!this.isSub && !(note.glideSamples > 0)) {
        // re-punch: restart the pitch drop and lift the level back to full in 3 ms (phase-continuous)
        this.punchT = Math.round(0.04 * this.sr); this.noteAge = 0;
        this.stage = L.ST_ATK; this.atkInc = 1 / (0.003 * this.sr); this.sus = 1;
      }
    }
    onControl() {
      if (!this.isSub && this.stage === L.ST_DEC) this.atkInc = 1 / (0.0012 * this.sr);
      let semis = 0;
      if (this.punchT > 0 && this.noteAge < this.punchT) {
        const x = 1 - this.noteAge / this.punchT;
        semis = 12 * x * x * x;
      }
      if (semis !== this.punch) { this.punch = semis; this.pitchOfs = semis; this.updatePitch(); }
      const target = this.hz * 4096 * this.invSr;
      if (this.firstInc) { this.inc = target; this.firstInc = false; this.dinc = 0; }
      else this.dinc = (target - this.inc) / CTRL;
    }
    render(outL, outR, off, len) {
      const eb = this.eb, amp = this.amp;
      let p = this.p, inc = this.inc, lp = this.lp;
      const dinc = this.dinc;
      if (this.isSub) {
        let p2 = this.p2;
        for (let k = 0; k < len; k++) {
          let i = p | 0;
          let y = SIN[i] + (p - i) * (SIN[i + 1] - SIN[i]);
          i = p2 | 0;
          y += 0.12 * (SIN[i] + (p2 - i) * (SIN[i + 1] - SIN[i]));
          p += inc; if (p >= 4096) p -= 4096;
          p2 += 2 * inc; if (p2 >= 4096) p2 -= 4096;
          inc += dinc;
          y *= eb[k] * amp;
          outL[off + k] += y; outR[off + k] += y;
        }
        this.p2 = p2;
      } else {
        const dg = this.dg, dn = this.dnorm, xg = this.xg, xn = this.xnorm, dist = this.dist, lpc = this.lpc;
        for (let k = 0; k < len; k++) {
          const i = p | 0;
          let y = (SIN[i] + (p - i) * (SIN[i + 1] - SIN[i])) * eb[k];
          p += inc; if (p >= 4096) p -= 4096;
          inc += dinc;
          let x = y * dg;
          y = (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x)) * dn;
          if (dist > 0) {
            x = y * xg; x = x > 1 ? 1 : x < -1 ? -1 : x;
            lp += lpc * (x - lp);
            y += dist * (lp * xn - y);
          }
          y *= amp;
          outL[off + k] += y; outR[off + k] += y;
        }
      }
      if (((this.age + len) & 31) === 0) { if (lp < FLUSH && lp > -FLUSH) lp = 0; }   // flush only on control ticks (slice-independent)
      this.p = p; this.inc = inc; this.lp = lp;
    }
  }
  reg({ key: 'bass808', label: '808', family: 'bass', kind: 'melodic', voiceMode: 'legato', range: [24, 55],
    maxVoices: 1, tailSec: 0.3, midiProgram: 38,
    params: { decay: P(1.6, 0.1, 8), drive: P(0.25, 0, 1), dist: P(0, 0, 1), glideMs: GLIDE }, cost: 'light',
    createVoice(env) { return new Bass808Voice(env, false); } });
  reg({ key: 'sub', label: 'Sub', family: 'bass', kind: 'melodic', voiceMode: 'legato', range: [24, 55],
    maxVoices: 1, tailSec: 0.2, midiProgram: 38, params: { glideMs: GLIDE }, cost: 'light',
    createVoice(env) { return new Bass808Voice(env, true); } });

  // ------------------------------------------------------------------------------------------------
  // Acid 303: saw/square -> 4-pole zero-delay-feedback ladder with saturation in the loop,
  // filter envelope (re-triggered unless the note slides), accent (+env, +vol, shorter decay).
  // ------------------------------------------------------------------------------------------------
  class AcidVoice extends BaseVoice {
    constructor(env) {
      super(env);
      const p = env.params;
      this.cut = p.cutoff !== undefined ? p.cutoff : 380;
      this.res = p.reso !== undefined ? p.reso : 0.78;
      this.envMod = p.envMod !== undefined ? p.envMod : 0.65;
      this.dec = p.decay !== undefined ? p.decay : 0.22;
      this.wave = p.wave !== undefined ? p.wave : 0;
      this.ss = new TabSel('saw', env.sr); this.sq = new TabSel('square', env.sr);
      this.ts = null; this.tq = null; this.p = 0; this.inc = 0;
      this.s1 = 0; this.s2 = 0; this.s3 = 0; this.s4 = 0; this.G = 0; this.dG = 0;
      this.fe = 0; this.acc = 0; this.amp = 0; this.firstG = true; this.dx = 0; this.dy = 0;
      this.dcR = 1 - M.TWO_PI * 8 / env.sr;
      this.tailSamples = Math.round(0.15 * env.sr);
    }
    trigger(note) {
      this.fe = 1; this.acc = note.accent ? 1 : 0;
      this.feK = M.exp2(-M.LOG2E * CTRL / ((note.accent ? 0.5 : 1) * this.dec * this.sr));
      this.amp = 0.18 * DSP.velAmp(note.vel) * (note.accent ? 1.45 : 1);
    }
    onStart(note) {
      this.setADSR(0.003, 0, 1, 0.025, 0);
      this.p = 0; this.s1 = 0; this.s2 = 0; this.s3 = 0; this.s4 = 0; this.firstG = true; this.dx = 0; this.dy = 0;
      this.trigger(note);
    }
    onLegato(note) { if (!(note.glideSamples > 0)) this.trigger(note); else { this.acc = note.accent ? 1 : 0; } }
    onPitch() {
      this.ts = this.ss.get(this.hz * 1.02); this.tq = this.sq.get(this.hz * 1.02);
      this.inc = this.hz * TN * this.invSr;
    }
    onControl() {
      this.onPitch();
      this.fe *= this.feK;
      const amt = this.envMod * (1 + 0.7 * this.acc);
      let fc = this.cut * M.exp2(4.2 * amt * this.fe + 0.25 * (this.semis - 48) / 12);
      if (fc > 0.42 * this.sr) fc = 0.42 * this.sr;
      const g = M.tan(M.PI * fc * this.invSr), G = g / (1 + g);
      if (this.firstG) { this.G = G; this.dG = 0; this.firstG = false; } else this.dG = (G - this.G) / CTRL;
    }
    render(outL, outR, off, len) {
      const ts = this.ts, tq = this.tq, inc = this.inc, eb = this.eb, amp = this.amp, wv = this.wave;
      const kfb = 3.9 * this.res, comp = 1 + 0.55 * kfb;
      let p = this.p, s1 = this.s1, s2 = this.s2, s3 = this.s3, s4 = this.s4, G = this.G, dx = this.dx, dy = this.dy;
      const dG = this.dG, dR = this.dcR;
      for (let k = 0; k < len; k++) {
        const i = p | 0, f = p - i;
        let x = ts[i] + f * (ts[i + 1] - ts[i]);
        if (wv > 0) x += wv * ((tq[i] + f * (tq[i + 1] - tq[i])) * 0.8 - x);
        p += inc; if (p >= TN) p -= TN;
        G += dG;
        const G2 = G * G, G4 = G2 * G2, b = 1 - G;
        const S = b * (G2 * G * s1 + G2 * s2 + G * s3 + s4);
        const y4e = (G4 * x + S) / (1 + kfb * G4);
        let u = x - kfb * y4e;
        u = u <= -3 ? -1 : u >= 3 ? 1 : u * (27 + u * u) / (27 + 9 * u * u);
        let v = (u - s1) * G; const y1 = v + s1; s1 = y1 + v;
        v = (y1 - s2) * G; const y2 = v + s2; s2 = y2 + v;
        v = (y2 - s3) * G; const y3 = v + s3; s3 = y3 + v;
        v = (y3 - s4) * G; const y4 = v + s4; s4 = y4 + v;
        const yo = y4 * comp;
        dy = yo - dx + dR * dy; dx = yo;
        const o = dy * eb[k] * amp;
        outL[off + k] += o; outR[off + k] += o;
      }
      this.dx = dx; this.dy = dy;
      if (((this.age + len) & 31) === 0) { if (s1 < FLUSH && s1 > -FLUSH) s1 = 0; if (s2 < FLUSH && s2 > -FLUSH) s2 = 0; }   // flush only on control ticks (slice-independent)
      if (((this.age + len) & 31) === 0) { if (s3 < FLUSH && s3 > -FLUSH) s3 = 0; if (s4 < FLUSH && s4 > -FLUSH) s4 = 0; }   // flush only on control ticks (slice-independent)
      this.p = p; this.s1 = s1; this.s2 = s2; this.s3 = s3; this.s4 = s4; this.G = G;
    }
  }
  reg({ key: 'acid', label: 'Acid 303', family: 'bass', kind: 'melodic', voiceMode: 'legato', range: [36, 60],
    maxVoices: 1, tailSec: 0.15, midiProgram: 87,
    params: { cutoff: P(380, 60, 4000), reso: P(0.78, 0, 1), envMod: P(0.65, 0, 1), decay: P(0.22, 0.05, 1.5),
      wave: P(0, 0, 1), glideMs: GLIDE }, cost: 'medium',
    createVoice(env) { return new AcidVoice(env); } });

  // ------------------------------------------------------------------------------------------------
  // Sound effects: riser, downlifter, impact, noiseSweep, reverseCrash; textures: vinyl, rain.
  // Timing follows the note: sweeps span the gate, `bend` sets the pitch travel.
  // ------------------------------------------------------------------------------------------------
  const HAT_HZ = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
  class FxVoice extends BaseVoice {
    constructor(env, kind) {
      super(env);
      this.kind = kind;
      this.bp = { a1: 0, a2: 0, a3: 0, k: 0 }; this.lpC = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.z = new Float64Array(8);
      this.sl = new TabSel('saw', env.sr); this.t = null; this.p = 0; this.inc = 0;
      this.sA = 1; this.sB = 2; this.cur = 0; this.dcur = 0; this.amp = 0;
      this.mph = new Int32Array(6); this.minc = new Int32Array(6);
      this.sp = 0; this.sinc = 0; this.sdinc = 0; this.nA = 0; this.nK = 0; this.lp1 = 0; this.lp2 = 0;
      this.tailSamples = Math.round((kind === 'impact' ? 3.2 : 0.4) * env.sr);
    }
    onStart(note) {
      const k = this.kind, sr = this.sr;
      this.z.fill(0); this.p = 0; this.sp = 0; this.lp1 = 0; this.lp2 = 0;
      this.sA = (this.seed ^ 0x6C8E9CF5) | 0 || 11; this.sB = (this.seed ^ 0x7FEB352D) | 0 || 13;
      this.cur = 0; this.dcur = 0;
      this.amp = DSP.velAmp(note.vel);
      if (k === 'impact') {
        this.setADSR(0.0006, 0, 1, 2.5, 2.5);
        this.nA = 1; this.nK = kTau(0.12, sr);
      } else if (k === 'riser') {
        this.setADSR(0.002, 0, 1, 0.06, 0);
        this.bend = note.bend || 12;
      } else if (k === 'downlifter') {
        this.setADSR(0.006, 0, 1, 0.08, 0);
        this.bend = note.bend || -24;
      } else if (k === 'reverseCrash') {
        this.setADSR(0.004, 0, 1, 0.012, 0);
        for (let j = 0; j < 6; j++) {
          this.minc[j] = Math.round(HAT_HZ[j] * 2.7 / sr * 4294967296) | 0;
          this.mph[j] = DSP.hash32(this.seed, j, 4) | 0;
        }
        L.svf(5200, 0.8, sr, this.bp);
      } else {
        this.setADSR(0.004, 0, 1, 0.06, 0);
      }
    }
    onPitch() {
      this.t = this.sl.get(this.hz * 1.03);
      this.inc = this.hz * TN * this.invSr;
    }
    onControl() {
      const k = this.kind, sr = this.sr;
      const x = Math.min(1, this.age / this.gate);
      let c = 1;
      if (k === 'riser') {
        c = x * x * (0.25 + 0.75 * x);
        const f = 300 * M.exp2(4.737 * x);                     // 300 -> 8000 Hz
        L.svf(f, 2.2, sr, this.bp);
        L.svf(Math.min(f * 1.6, 0.42 * sr), 0.9, sr, this.lpC);
        this.onPitch();
      } else if (k === 'downlifter') {
        const y = 1 - x;
        c = y * Math.sqrt(y) * (x < 0.02 ? x / 0.02 : 1);
        const f = 8000 * M.exp2(-5.32 * x);                    // 8000 -> 200 Hz
        L.svf(f, 2.0, sr, this.bp);
        L.svf(Math.min(f * 1.4, 0.42 * sr), 0.9, sr, this.lpC);
        this.onPitch();
      } else if (k === 'noiseSweep') {
        const up = (this.note.bend || 0) >= 0;
        const f = up ? 250 * M.exp2(5.3 * x) : 9000 * M.exp2(-5.3 * x);
        c = x < 0.85 ? Math.sqrt(x / 0.85) : (1 - x) / 0.15;
        L.svf(f, 1.6, sr, this.bp);
      } else if (k === 'reverseCrash') {
        const tau = Math.max(0.06, 0.2 * this.gate / sr) * sr;
        c = M.exp2(M.LOG2E * (this.age - this.gate) / tau);
        if (c > 1) c = 1;
      } else if (k === 'impact') {
        const t = this.age / sr;
        const f = 35 + 25 * M.exp2(-M.LOG2E * t / 0.12);
        const target = f * 4096 / sr;
        if (this.age === 0) this.sinc = target;
        this.sdinc = (target - this.sinc) / CTRL;
        L.svf(300 + 4200 * M.exp2(-M.LOG2E * t / 0.08), 0.7, sr, this.lpC);
      }
      if (this.age === 0) this.cur = c;
      this.dcur = (c - this.cur) / CTRL;
    }
    render(outL, outR, off, len) {
      const k = this.kind, eb = this.eb, Z = this.z;
      let a = this.sA, b = this.sB, cur = this.cur;
      const dcur = this.dcur;
      if (k === 'riser' || k === 'downlifter') {
        const c = this.bp, d = this.lpC, t = this.t, inc = this.inc, g = this.amp * (k === 'riser' ? 0.3 : 0.32);
        let z0 = Z[0], z1 = Z[1], z2 = Z[2], z3 = Z[3], z4 = Z[4], z5 = Z[5], p = this.p;
        for (let i = 0; i < len; i++) {
          a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
          b ^= b << 13; b ^= b >>> 17; b ^= b << 5;
          let x = a * INV31;
          let v3 = x - z1, v1 = c.a1 * z0 + c.a2 * v3, v2 = z1 + c.a2 * z0 + c.a3 * v3;
          z0 = 2 * v1 - z0; z1 = 2 * v2 - z1; const nl = v1;
          x = b * INV31;
          v3 = x - z3; v1 = c.a1 * z2 + c.a2 * v3; v2 = z3 + c.a2 * z2 + c.a3 * v3;
          z2 = 2 * v1 - z2; z3 = 2 * v2 - z3; const nr = v1;
          const ip = p | 0;
          x = t[ip] + (p - ip) * (t[ip + 1] - t[ip]);
          p += inc; if (p >= TN) p -= TN;
          v3 = x - z5; v1 = d.a1 * z4 + d.a2 * v3; v2 = z5 + d.a2 * z4 + d.a3 * v3;
          z4 = 2 * v1 - z4; z5 = 2 * v2 - z5;
          const s = v2 * 0.42, e = eb[i] * cur * g;
          outL[off + i] += (nl + s) * e; outR[off + i] += (nr + s) * e;
          cur += dcur;
        }
        Z[0] = z0; Z[1] = z1; Z[2] = z2; Z[3] = z3; Z[4] = z4; Z[5] = z5; this.p = p;
      } else if (k === 'noiseSweep') {
        const c = this.bp, g = this.amp * 0.36;
        let z0 = Z[0], z1 = Z[1], z2 = Z[2], z3 = Z[3];
        for (let i = 0; i < len; i++) {
          a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
          b ^= b << 13; b ^= b >>> 17; b ^= b << 5;
          let x = a * INV31;
          let v3 = x - z1, v1 = c.a1 * z0 + c.a2 * v3, v2 = z1 + c.a2 * z0 + c.a3 * v3;
          z0 = 2 * v1 - z0; z1 = 2 * v2 - z1; const nl = v1;
          x = b * INV31;
          v3 = x - z3; v1 = c.a1 * z2 + c.a2 * v3; v2 = z3 + c.a2 * z2 + c.a3 * v3;
          z2 = 2 * v1 - z2; z3 = 2 * v2 - z3;
          const e = eb[i] * cur * g;
          outL[off + i] += nl * e; outR[off + i] += v1 * e;
          cur += dcur;
        }
        Z[0] = z0; Z[1] = z1; Z[2] = z2; Z[3] = z3;
      } else if (k === 'reverseCrash') {
        const c = this.bp, g = this.amp * 0.33, MP = this.mph, MI = this.minc;
        let z0 = Z[0], z1 = Z[1];
        let q0 = MP[0], q1 = MP[1], q2 = MP[2], q3 = MP[3], q4 = MP[4], q5 = MP[5];
        for (let i = 0; i < len; i++) {
          q0 = (q0 + MI[0]) | 0; q1 = (q1 + MI[1]) | 0; q2 = (q2 + MI[2]) | 0;
          q3 = (q3 + MI[3]) | 0; q4 = (q4 + MI[4]) | 0; q5 = (q5 + MI[5]) | 0;
          a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
          const sq = ((q0 >> 31 | 1) + (q1 >> 31 | 1) + (q2 >> 31 | 1) + (q3 >> 31 | 1) + (q4 >> 31 | 1) + (q5 >> 31 | 1)) * 0.25;
          const x = sq + a * INV31;
          const v3 = x - z1, v1 = c.a1 * z0 + c.a2 * v3, v2 = z1 + c.a2 * z0 + c.a3 * v3;
          z0 = 2 * v1 - z0; z1 = 2 * v2 - z1;
          const hp = x - c.k * v1 - v2;
          const e = eb[i] * cur * g;
          outL[off + i] += (hp * 0.6 + v1 * 0.5) * e; outR[off + i] += (hp * 0.5 + v1 * 0.6) * e;
          cur += dcur;
        }
        MP[0] = q0; MP[1] = q1; MP[2] = q2; MP[3] = q3; MP[4] = q4; MP[5] = q5;
        Z[0] = z0; Z[1] = z1;
      } else { // impact
        const d = this.lpC, g = this.amp * 0.45;
        let z0 = Z[0], z1 = Z[1], sp = this.sp, sinc = this.sinc, nA = this.nA, l1 = this.lp1, l2 = this.lp2;
        const sdinc = this.sdinc, nK = this.nK, lc = 0.004;
        for (let i = 0; i < len; i++) {
          a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
          const x = a * INV31;
          const v3 = x - z1, v1 = d.a1 * z0 + d.a2 * v3, v2 = z1 + d.a2 * z0 + d.a3 * v3;
          z0 = 2 * v1 - z0; z1 = 2 * v2 - z1;
          l1 += lc * (x - l1); l2 += lc * (l1 - l2);           // rumble tail
          const ip = sp | 0;
          const s = SIN[ip] + (sp - ip) * (SIN[ip + 1] - SIN[ip]);
          sp += sinc; if (sp >= 4096) sp -= 4096; sinc += sdinc;
          const y = (s * 1.1 + v2 * nA * 0.9 + l2 * 6) * eb[i] * g;
          outL[off + i] += y; outR[off + i] += y;
          nA *= nK;
        }
        Z[0] = z0; Z[1] = z1; this.sp = sp; this.sinc = sinc; this.nA = nA; this.lp1 = l1; this.lp2 = l2;
      }
      if (((this.age + len) & 31) === 0) { for (let i = 0; i < 8; i++) if (Z[i] < FLUSH && Z[i] > -FLUSH) Z[i] = 0; }   // flush only on control ticks (slice-independent)
      this.sA = a; this.sB = b; this.cur = cur;
    }
  }
  function fxDef(key, label, gm, tailSec) {
    reg({ key, label, family: 'fx', kind: 'melodic', voiceMode: 'poly', range: [0, 127], maxVoices: 2,
      tailSec, midiProgram: gm, params: {}, cost: 'medium', createVoice(env) { return new FxVoice(env, key); } });
  }
  fxDef('riser', 'Riser', 98, 0.2);
  fxDef('downlifter', 'Downlifter', 98, 0.2);
  fxDef('impact', 'Impacto', 118, 3.3);
  fxDef('noiseSweep', 'Varredura', 98, 0.2);
  fxDef('reverseCrash', 'Prato Reverso', 119, 0.1);

  // Textures (continuous, one long note).
  class TextureVoice extends BaseVoice {
    constructor(env, kind) {
      super(env);
      this.kind = kind;
      this.z = new Float64Array(24);
      this.rc = []; for (let j = 0; j < 4; j++) this.rc.push({ a1: 0, a2: 0, a3: 0, k: 0 });
      this.rg = new Float64Array(8); this.rr = 0;
      this.cB = { a1: 0, a2: 0, a3: 0, k: 0 };
      this.sA = 1; this.sB = 2; this.sE = 3; this.amp = 0;
      this.tailSamples = Math.round(0.8 * env.sr);
    }
    onStart(note) {
      this.setADSR(0.08, 0, 1, 0.4, 0);
      this.z.fill(0); this.rg.fill(0); this.rr = 0;
      this.sA = (this.seed ^ 0x3C6EF372) | 0 || 1; this.sB = (this.seed ^ 0xA54FF53A) | 0 || 2; this.sE = (this.seed ^ 0x510E527F) | 0 || 3;
      this.amp = DSP.velAmp(note.vel);
      const sr = this.sr;
      L.svf(3200, 0.7, sr, this.cB);
      for (let j = 0; j < 4; j++) L.svf(1500 + 700 * j, 14, sr, this.rc[j]);
      this.hissC = DSP.onePoleCoef(4500, sr); this.hpC = DSP.onePoleCoef(this.kind === 'vinyl' ? 250 : 40, sr);
      this.popC = DSP.onePoleCoef(900, sr); this.lp3 = DSP.onePoleCoef(3000, sr);
      this.pSmall = 420 / sr; this.pBig = 3 / sr; this.pDrop = 28 / sr;
    }
    // event random numbers come from a separate stream so the per-sample noise stays the same
    rnd() { let s = this.sE; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.sE = s; return (s >>> 0) / 4294967296; }
    render(outL, outR, off, len) {
      const Z = this.Z || this.z, eb = this.eb, g = this.amp;
      let a = this.sA, b = this.sB;
      if (this.kind === 'vinyl') {
        const hc = this.hissC, hp = this.hpC, pc = this.popC, cB = this.cB, pS = this.pSmall, pB = this.pBig;
        let h1 = Z[0], h2 = Z[1], c0 = Z[2], c1 = Z[3], c2 = Z[4], c3 = Z[5], pl = Z[6], pr = Z[7];
        for (let i = 0; i < len; i++) {
          a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
          const x = a * INV31;
          h1 += hc * (x - h1); h2 += hp * (h1 - h2);
          const hiss = (h1 - h2) * 0.16;
          b ^= b << 13; b ^= b >>> 17; b ^= b << 5;
          const u = (b >>> 0) / 4294967296;
          let il = 0, ir = 0, ql = 0, qr = 0;
          if (u < pS) {
            const r = this.rnd(), amp = (0.1 + 0.9 * r * r * r) * (this.rnd() < 0.5 ? -1 : 1) * 1.3;
            const side = this.rnd();
            il = amp * (side < 0.6 ? 1 : 0.3); ir = amp * (side > 0.4 ? 1 : 0.3);
          } else if (u < pS + pB) {
            const amp = (0.4 + 0.6 * this.rnd()) * (this.rnd() < 0.5 ? -1 : 1) * 1.2;
            ql = amp; qr = amp * (0.6 + 0.4 * this.rnd());
          }
          // clicks: band-pass ringing; pops: one-pole low-pass "thump"
          let v3 = il - c1, v1 = cB.a1 * c0 + cB.a2 * v3, v2 = c1 + cB.a2 * c0 + cB.a3 * v3;
          c0 = 2 * v1 - c0; c1 = 2 * v2 - c1; const cl = v1;
          v3 = ir - c3; v1 = cB.a1 * c2 + cB.a2 * v3; v2 = c3 + cB.a2 * c2 + cB.a3 * v3;
          c2 = 2 * v1 - c2; c3 = 2 * v2 - c3; const cr = v1;
          pl += pc * (ql - pl); pr += pc * (qr - pr);
          const e = eb[i] * g;
          outL[off + i] += (hiss + cl + pl * 3) * e; outR[off + i] += (hiss * 0.9 + cr + pr * 3) * e;
        }
        Z[0] = h1; Z[1] = h2; Z[2] = c0; Z[3] = c1; Z[4] = c2; Z[5] = c3; Z[6] = pl; Z[7] = pr;
      } else { // rain
        const lc = this.lp3, pD = this.pDrop, RC = this.rc, RG = this.rg;
        let b0 = Z[0], b1 = Z[1], b2 = Z[2], d0 = Z[3], d1 = Z[4], d2 = Z[5];
        let l1 = Z[6], l2 = Z[7], r1 = Z[8], r2 = Z[9], hl = Z[18], hr = Z[19];
        const hc = this.hpC;
        for (let i = 0; i < len; i++) {
          a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
          let x = a * INV31;
          b0 = 0.99765 * b0 + x * 0.0990460; b1 = 0.96300 * b1 + x * 0.2965164; b2 = 0.57000 * b2 + x * 1.0526913;
          const pkl = b0 + b1 + b2 + x * 0.1848;
          b ^= b << 13; b ^= b >>> 17; b ^= b << 5;
          x = b * INV31;
          d0 = 0.99765 * d0 + x * 0.0990460; d1 = 0.96300 * d1 + x * 0.2965164; d2 = 0.57000 * d2 + x * 1.0526913;
          const pkr = d0 + d1 + d2 + x * 0.1848;
          l1 += lc * (pkl - l1); l2 += lc * (l1 - l2);
          r1 += lc * (pkr - r1); r2 += lc * (r1 - r2);
          hl += hc * (l2 - hl); hr += hc * (r2 - hr);
          let dl = (l2 - hl) * 0.057, dr = (r2 - hr) * 0.057;
          // drops: impulses into 4 round-robin resonators with random pitch and pan
          const u = (b >>> 0) / 4294967296;
          let imp = -1;
          if (u < pD) {
            imp = this.rr; this.rr = (this.rr + 1) & 3;
            L.svf(1100 + 3800 * this.rnd(), 10 + 18 * this.rnd(), this.sr, RC[imp]);
            const pan = this.rnd();
            RG[2 * imp] = 1 - 0.8 * pan; RG[2 * imp + 1] = 0.2 + 0.8 * pan;
          }
          for (let j = 0; j < 4; j++) {
            const c = RC[j], o = 10 + 2 * j;
            const xin = j === imp ? (0.18 + 0.4 * this.rnd()) : 0;
            const z0 = Z[o], z1 = Z[o + 1];
            const v3 = xin - z1, v1 = c.a1 * z0 + c.a2 * v3, v2 = z1 + c.a2 * z0 + c.a3 * v3;
            Z[o] = 2 * v1 - z0; Z[o + 1] = 2 * v2 - z1;
            dl += v1 * RG[2 * j]; dr += v1 * RG[2 * j + 1];
          }
          const e = eb[i] * g;
          outL[off + i] += dl * e; outR[off + i] += dr * e;
        }
        Z[0] = b0; Z[1] = b1; Z[2] = b2; Z[3] = d0; Z[4] = d1; Z[5] = d2; Z[6] = l1; Z[7] = l2; Z[8] = r1; Z[9] = r2;
        Z[18] = hl; Z[19] = hr;
      }
      if (((this.age + len) & 31) === 0) { for (let i = 0; i < Z.length; i++) if (Z[i] < FLUSH && Z[i] > -FLUSH) Z[i] = 0; }   // flush only on control ticks (slice-independent)
      this.sA = a; this.sB = b;
    }
  }
  function texDef(key, label, gm) {
    reg({ key, label, family: 'fx', kind: 'melodic', voiceMode: 'poly', range: [0, 127], maxVoices: 1,
      tailSec: 0.8, midiProgram: gm, params: {}, cost: 'medium', createVoice(env) { return new TextureVoice(env, key); } });
  }
  texDef('vinyl', 'Vinil', 96);
  texDef('rain', 'Chuva', 96);
});
