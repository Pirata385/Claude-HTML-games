/*
 * Compositor HD — audio effects (HD.FX).
 *
 * Every factory returns an object with process(L, R, n[, pos]) working IN PLACE on [0, n) of two
 * Float64Arrays (or Float32Arrays) and reset(). Only + - * / and Math.sqrt/floor/round/abs/min/max are
 * used on the audio path; every transcendental goes through HD.DSP.M, so the output is bit-identical
 * in every browser. State lives in the instance, so feeding a signal in chunks of any size gives the
 * same samples as feeding it at once. Time-varying parts (LFOs, noise) are indexed by the absolute
 * sample position `pos` (the engine always passes it), never by how many calls were made.
 *
 * API (DESIGN.md §3.8, §9.3):
 *   createEQ(eq, sr[, {hpf, lpf}])  EQ = {hpf, lpf, low:{f,g}, mid:{f,g,q}, high:{f,g}} (g dB; 0 = off).
 *                                   RBJ biquads, only the active stages. setHpf(hz)/setLpf(hz) (automation;
 *                                   the optional third argument forces those stages to exist).
 *   createCompressor(comp, sr)      comp = {thresholdDb, ratio, attackMs, releaseMs, kneeDb, makeupDb}.
 *                                   Stereo-linked peak detector (one-pole attack/release), gain computed
 *                                   every 16 samples in dB (M.log2/exp2), soft knee, linear interpolation.
 *   createSaturator(drive[, sr])    drive = {type: soft|tape|hard|bit, drive 0..1, mix 0..1}.
 *                                   process(L, R, n[, pos]) (pos aligns the bit-crusher sample-hold).
 *   createDucker(duck, triggers, sr, bpm)  duck = {depth, attackMs, holdMs, releaseBeats}; triggers =
 *                                   sorted Int32Array of absolute sample positions. process(L, R, n, pos).
 *                                   Gain 1 - depth*s; s: linear attack to 1 from its current value, hold,
 *                                   release (1-x)^2 over releaseBeats*beatSec.
 *   createReverb(reverb, sr[, {period}])  FDN-8 (see §9.3), 100 % wet. process(L, R, n, pos).
 *                                   period (samples, e.g. the loop length) makes the modulation exactly
 *                                   periodic so a loop wrap sees the same modulation phase.
 *   createDelay(delay, sr, bpm)     tempo-synced, LP/HP in the loop, ping-pong; 100 % wet.
 *   createWidth(w)                  M/S width (1 = identity, untouched).
 *   createLimiter({ceilingDb, lookaheadMs, releaseMs}, sr)  look-ahead limiter that READS AHEAD in the
 *                                   arrays it is given (no added latency): process(L, R, n, offset=0,
 *                                   end=L.length) processes [offset, offset+n) and may read up to `end`.
 *                                   setInputGain(g) applies a pre-gain (the engine's make-up).
 *   Extras used by the engine: createLofi(lofi, sr[, {period}]) (master lo-fi: LP 12->6 kHz, wow/flutter,
 *   10 bits >= .5, hiss), createLoudness(sr) (RMS of (L+R)/2, HPF 60 Hz, 400 ms blocks gated at
 *   -45 dBFS), compCurve(xDb, T, R, W), phaseAt(pos, hz, sr, period).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js'));
  else { root.HD = root.HD || {}; root.HD.FX = factory(root.HD.DSP); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP) {
  'use strict';
  if (!DSP || !DSP.M) throw new Error('FX: HD.DSP não carregado (carregue dsp.js antes de fx.js)');
  const M = DSP.M;
  const FLUSH = DSP.FLUSH > 0 ? DSP.FLUSH : 1e-20;
  const TWO_PI = M.TWO_PI;
  const DB_LOG2 = 6.020599913279624;          // 20·log10(2): dB = DB_LOG2 · log2(gain)
  const SR0 = 44100;

  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function dbToGain(db) { return M.exp2(db / DB_LOG2); }
  function srOf(sr) { return sr > 0 ? sr : SR0; }
  function pow2Above(n) { let s = 1; while (s < n) s <<= 1; return s; }

  /** Phase in [0,1) of an LFO of `hz` at absolute sample `pos`. With `period` (samples) the frequency is
   *  rounded to a whole number of cycles per period and computed with exact integer arithmetic, so
   *  phaseAt(pos + period) === phaseAt(pos). */
  function phaseAt(pos, hz, sr, period) {
    if (period > 0) {
      const P = Math.round(period);
      const cyc = Math.max(1, Math.round(hz * P / sr));
      let p = pos % P; if (p < 0) p += P;
      return ((p * cyc) % P) / P;
    }
    const x = pos * hz / sr;
    return x - Math.floor(x);
  }

  // ------------------------------------------------------------------------------------------------
  // Biquad (DF1, stereo) — coefficients in c[0..4] = b0 b1 b2 a1 a2, state s[0..7]
  // ------------------------------------------------------------------------------------------------
  function setBiquad(c, type, f, q, g, sr) {
    const k = DSP.biquad(type, f, q, g, sr);
    c[0] = k.b0; c[1] = k.b1; c[2] = k.b2; c[3] = k.a1; c[4] = k.a2;
  }
  function runBiquadCh(c, s, o, X, n) {
    const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4];
    let x1 = s[o], x2 = s[o + 1], y1 = s[o + 2], y2 = s[o + 3];
    for (let i = 0; i < n; i++) {
      const x = X[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      X[i] = y;
    }
    if (y1 < FLUSH && y1 > -FLUSH) y1 = 0;
    if (y2 < FLUSH && y2 > -FLUSH) y2 = 0;
    s[o] = x1; s[o + 1] = x2; s[o + 2] = y1; s[o + 3] = y2;
  }
  function runBiquad(c, s, L, R, n) { runBiquadCh(c, s, 0, L, n); runBiquadCh(c, s, 4, R, n); }

  // ------------------------------------------------------------------------------------------------
  // EQ
  // ------------------------------------------------------------------------------------------------
  function createEQ(eq, sr, force) {
    sr = srOf(sr);
    eq = eq && typeof eq === 'object' ? eq : {};
    force = force || {};
    const nyq = 0.45 * sr;
    const stages = [];
    let hp = null, lp = null;
    function add(type, f, q, g) {
      const st = { type: type, f: f, q: q, g: g, c: new Float64Array(5), s: new Float64Array(8) };
      setBiquad(st.c, type, f, q, g, sr);
      stages.push(st);
      return st;
    }
    const hpf = num(eq.hpf, 0);
    if (hpf > 0 || force.hpf) hp = add('hp', clamp(hpf > 0 ? hpf : 20, 10, nyq), 0.7071, 0);
    const lo = eq.low, mid = eq.mid, hi = eq.high;
    if (lo && Math.abs(num(lo.g, 0)) >= 0.01) add('lowshelf', clamp(num(lo.f, 120), 20, nyq), 0.7071, clamp(lo.g, -24, 24));
    if (mid && Math.abs(num(mid.g, 0)) >= 0.01) add('peak', clamp(num(mid.f, 1000), 20, nyq), clamp(num(mid.q, 1), 0.1, 18), clamp(mid.g, -24, 24));
    if (hi && Math.abs(num(hi.g, 0)) >= 0.01) add('highshelf', clamp(num(hi.f, 8000), 20, nyq), 0.7071, clamp(hi.g, -24, 24));
    const lpf = num(eq.lpf, 0);
    if ((lpf > 0 && lpf < nyq) || force.lpf) lp = add('lp', clamp(lpf > 0 ? lpf : nyq, 20, nyq), 0.7071, 0);

    function retune(st, hz) {
      if (!st) return;
      const f = clamp(num(hz, st.f), 10, nyq);
      if (f === st.f) return;
      st.f = f;
      setBiquad(st.c, st.type, f, st.q, 0, sr);
    }
    return {
      active: stages.length > 0,
      stages: stages,
      process: function (L, R, n) { for (let k = 0; k < stages.length; k++) runBiquad(stages[k].c, stages[k].s, L, R, n); },
      setHpf: function (hz) { retune(hp, hz); },
      setLpf: function (hz) { retune(lp, hz); },
      reset: function () { for (let k = 0; k < stages.length; k++) stages[k].s.fill(0); }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Compressor
  // ------------------------------------------------------------------------------------------------
  /** Static curve with soft knee: output level (dB) for input level x (dB). */
  function compCurve(x, T, R, W) {
    const d = x - T;
    if (2 * d < -W) return x;
    if (W > 0 && 2 * d <= W) { const t = d + W / 2; return x + (1 / R - 1) * t * t / (2 * W); }
    return T + d / R;
  }

  function createCompressor(comp, sr) {
    sr = srOf(sr);
    comp = comp && typeof comp === 'object' ? comp : {};
    const T = clamp(num(comp.thresholdDb, -18), -80, 0);
    const R = clamp(num(comp.ratio, 2), 1, 100);
    const W = clamp(num(comp.kneeDb, 6), 0, 36);
    const mk = clamp(num(comp.makeupDb, 0), -24, 24);
    const aA = DSP.timeCoef(clamp(num(comp.attackMs, 10), 0.01, 2000) / 1000, sr);
    const aR = DSP.timeCoef(clamp(num(comp.releaseMs, 120), 1, 5000) / 1000, sr);
    const mkG = dbToGain(mk);
    const envFloor = dbToGain(T - W / 2);       // below: only make-up
    let env = 0, gs = mkG, ge = mkG, gi = 0, k = 0;
    function target(e) {
      if (e <= envFloor) return mkG;
      const x = DB_LOG2 * M.log2(e);
      return M.exp2((compCurve(x, T, R, W) - x + mk) / DB_LOG2);
    }
    return {
      process: function (L, Rr, n) {
        let e = env, a = gs, b = ge, inc = gi, kk = k;
        for (let i = 0; i < n; i++) {
          const l = L[i], r = Rr[i];
          const al = l < 0 ? -l : l, ar = r < 0 ? -r : r;
          const x = al > ar ? al : ar;
          e += (x > e ? aA : aR) * (x - e);
          if (kk === 0) { a = b; b = target(e); inc = (b - a) * 0.0625; }
          const g = a + inc * (kk + 1);
          L[i] = l * g; Rr[i] = r * g;
          kk = (kk + 1) & 15;
        }
        if (e < FLUSH) e = 0;
        env = e; gs = a; ge = b; gi = inc; k = kk;
      },
      reset: function () { env = 0; gs = mkG; ge = mkG; gi = 0; k = 0; },
      /** current gain reduction in dB (<= 0, excluding make-up), for meters/tests */
      get reductionDb() { return DB_LOG2 * M.log2(ge / mkG); }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Saturator
  // ------------------------------------------------------------------------------------------------
  function sclip(x) {
    if (x <= -3) return -1;
    if (x >= 3) return 1;
    const x2 = x * x;
    return x * (27 + x2) / (27 + 9 * x2);
  }

  function createSaturator(drive, sr) {
    sr = srOf(sr);
    drive = drive && typeof drive === 'object' ? drive : {};
    const type = drive.type === 'tape' || drive.type === 'hard' || drive.type === 'bit' ? drive.type : 'soft';
    const d = clamp(num(drive.drive, 0.3), 0, 1);
    const mix = clamp(num(drive.mix, 1), 0, 1);
    const g = dbToGain(24 * d), ig = 1 / g;
    // tape: pre-emphasis / de-emphasis shelves around 2.5 kHz, asymmetric bias, DC blocker
    const tg = dbToGain(18 * d), itg = 1 / tg;
    const emph = 0.6 * d, deK = emph / (1 + emph);
    const cEm = DSP.onePoleCoef(2500, sr), cDc = DSP.onePoleCoef(8, sr);
    const bias = 0.25 * d, bias0 = sclip(bias);
    // bit: 2^(16-12d) levels, sample-hold 1+7d
    const q = 0.5 * M.exp2(16 - 12 * d), iq = 1 / q;
    const hold = Math.max(1, Math.round(1 + 7 * d));
    const st = new Float64Array(8);   // tape: preL preR deL deR dcL dcR ; bit: heldL heldR
    let cnt = 0;
    const off = mix <= 0 || (d <= 0 && type !== 'bit');

    function processTape(X, n, o) {
      let pre = st[o], de = st[o + 2], dc = st[o + 4];
      for (let i = 0; i < n; i++) {
        const x = X[i];
        pre += cEm * (x - pre);
        const u = x + emph * (x - pre);
        const v = (sclip(tg * u + bias) - bias0) * itg;
        de += cEm * (v - de);
        const w = v - deK * (v - de);
        dc += cDc * (w - dc);
        const y = w - dc;
        X[i] = x + mix * (y - x);
      }
      if (pre < FLUSH && pre > -FLUSH) pre = 0;
      if (de < FLUSH && de > -FLUSH) de = 0;
      if (dc < FLUSH && dc > -FLUSH) dc = 0;
      st[o] = pre; st[o + 2] = de; st[o + 4] = dc;
    }

    return {
      type: type,
      process: function (L, R, n, pos) {
        if (off) return;
        if (type === 'soft') {
          for (let i = 0; i < n; i++) {
            const l = L[i], r = R[i];
            L[i] = l + mix * (sclip(g * l) * ig - l);
            R[i] = r + mix * (sclip(g * r) * ig - r);
          }
        } else if (type === 'hard') {
          for (let i = 0; i < n; i++) {
            const l = L[i], r = R[i];
            let a = g * l; a = a > 1 ? 1 : a < -1 ? -1 : a;
            let b = g * r; b = b > 1 ? 1 : b < -1 ? -1 : b;
            L[i] = l + mix * (a * ig - l);
            R[i] = r + mix * (b * ig - r);
          }
        } else if (type === 'tape') {
          processTape(L, n, 0); processTape(R, n, 1);
        } else {
          let c = typeof pos === 'number' ? ((pos % hold) + hold) % hold : cnt;
          let hl = st[6], hr = st[7];
          for (let i = 0; i < n; i++) {
            const l = L[i], r = R[i];
            if (c === 0) { hl = Math.round(l * q) * iq; hr = Math.round(r * q) * iq; }
            if (++c >= hold) c = 0;
            L[i] = l + mix * (hl - l);
            R[i] = r + mix * (hr - r);
          }
          st[6] = hl; st[7] = hr; cnt = c;
        }
      },
      reset: function () { st.fill(0); cnt = 0; }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Ducker (sidechain by note triggers)
  // ------------------------------------------------------------------------------------------------
  const D_IDLE = 0, D_ATK = 1, D_HOLD = 2, D_REL = 3;

  function createDucker(duck, triggers, sr, bpm) {
    sr = srOf(sr);
    duck = duck && typeof duck === 'object' ? duck : {};
    const trig = triggers instanceof Int32Array ? triggers : Int32Array.from(triggers || []);
    const depth = clamp(num(duck.depth, 0.5), 0, 1);
    const tempo = bpm > 0 ? bpm : 120;
    const att = Math.max(1, Math.round(clamp(num(duck.attackMs, 2), 0, 200) * sr / 1000));
    const hold = Math.max(0, Math.round(clamp(num(duck.holdMs, 10), 0, 2000) * sr / 1000));
    const rel = Math.max(1, Math.round(clamp(num(duck.releaseBeats, 0.5), 0.01, 8) * 60 / tempo * sr));
    const iAtt = 1 / att, iRel = 1 / rel;
    let s = 0, phase = D_IDLE, cnt = 0, s0 = 0, idx = 0, expect = -1;

    function firstAtOrAfter(p) {           // binary search: first trigger >= p
      let lo = 0, hi = trig.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (trig[m] < p) lo = m + 1; else hi = m; }
      return lo;
    }
    // Jumped to a new position: rebuild the envelope as if the last trigger before p fired from s = 0.
    function seek(p) {
      idx = firstAtOrAfter(p);
      phase = D_IDLE; s = 0; cnt = 0;
      if (idx > 0) {
        const age = p - trig[idx - 1];
        if (age < att) { phase = D_ATK; s0 = 0; cnt = age; s = age * iAtt; }
        else if (age < att + hold) { phase = D_HOLD; cnt = age - att; s = 1; }
        else if (age < att + hold + rel) { phase = D_REL; cnt = age - att - hold; const x = cnt * iRel; s = (1 - x) * (1 - x); }
      }
    }
    return {
      process: function (L, R, n, pos) {
        const p0 = typeof pos === 'number' ? pos : (expect < 0 ? 0 : expect);
        if (p0 !== expect) seek(p0);
        expect = p0 + n;
        let nextT = idx < trig.length ? trig[idx] - p0 : Infinity;
        if (phase === D_IDLE && nextT >= n) {          // nothing to do in this block
          while (idx < trig.length && trig[idx] < p0 + n) idx++;
          return;
        }
        for (let i = 0; i < n; i++) {
          if (i === nextT) {
            phase = D_ATK; cnt = 0; s0 = s;
            while (idx < trig.length && trig[idx] - p0 <= i) idx++;
            nextT = idx < trig.length ? trig[idx] - p0 : Infinity;
          }
          if (phase === D_ATK) {
            cnt++;
            s = s0 + (1 - s0) * cnt * iAtt;
            if (cnt >= att) { s = 1; phase = hold > 0 ? D_HOLD : D_REL; cnt = 0; }
          } else if (phase === D_HOLD) {
            if (++cnt >= hold) { phase = D_REL; cnt = 0; }
          } else if (phase === D_REL) {
            cnt++;
            if (cnt >= rel) { s = 0; phase = D_IDLE; cnt = 0; }
            else { const x = 1 - cnt * iRel; s = x * x; }
          }
          if (s !== 0) { const g = 1 - depth * s; L[i] *= g; R[i] *= g; }
        }
      },
      reset: function () { s = 0; phase = D_IDLE; cnt = 0; s0 = 0; idx = 0; expect = -1; },
      get level() { return s; }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Reverb — FDN-8
  // ------------------------------------------------------------------------------------------------
  const REV_LINES_MS = [29.7, 37.1, 41.1, 43.7, 53.9, 59.3, 67.1, 73.3];
  const REV_AP = [142, 379, 107, 277];                 // L: 142 -> 379, R: 107 -> 277 (at 44.1 kHz)
  const REV_ER_MS = [4.3, 7.9, 11.3, 15.7, 19.1, 23.9];
  const REV_ER_G = [0.42, 0.36, 0.30, 0.25, 0.20, 0.16];
  const REV_MOD_HZ = [0.31, 0.47];
  const REV_OUT = 0.38;                                 // output calibration (see tests)
  const SUB = 128;

  function createReverb(rev, sr, opts) {
    sr = srOf(sr);
    rev = rev && typeof rev === 'object' ? rev : {};
    opts = opts || {};
    const period = opts.period > 0 ? Math.round(opts.period) : 0;
    const type = rev.type === 'room' || rev.type === 'hall' ? rev.type : 'plate';
    let size = clamp(num(rev.size, 1), 0.5, 1.6);
    let preMs = clamp(num(rev.predelayMs, 10), 0, 200);
    let damp = clamp(num(rev.damping, 8000), 500, 20000);
    if (type === 'hall') { size *= 1.3; preMs += 25; }
    if (type === 'plate') damp = Math.max(damp, 7000);
    const decay = clamp(num(rev.decaySec, 1.6), 0.1, 30);
    const hpf = clamp(num(rev.hpf, 150), 10, 4000);
    const width = clamp(num(rev.width, 1), 0, 1);
    const ratio = sr / SR0;

    // FDN lines
    const len = new Int32Array(8), mask = new Int32Array(8), gain = new Float64Array(8);
    const lines = [];
    for (let i = 0; i < 8; i++) {
      let L = Math.round(REV_LINES_MS[i] * size * sr / 1000);
      if ((L & 1) === 0) L++;
      len[i] = L;
      const sz = pow2Above(L + 16);
      mask[i] = sz - 1;
      lines.push(new Float64Array(sz));
      // 10^(-3 len/(decay sr)) = 2^(-3 log2(10) len/(decay sr)); 1/sqrt(8) of the Hadamard folded in
      gain[i] = M.exp2(-3 * 3.321928094887362 * L / (decay * sr)) * 0.35355339059327373;
    }
    const minLen = Math.min(len[0], len[1], len[2], len[3], len[4], len[5], len[6], len[7]);
    const modDepth = 6 * ratio;
    const subN = Math.min(SUB, minLen - Math.ceil(modDepth) - 2);
    // allpass diffusers
    const apLen = REV_AP.map(function (x) { return Math.max(1, Math.round(x * ratio)); });
    const apBuf = apLen.map(function (x) { return new Float64Array(pow2Above(x + 1)); });
    const apMask = apBuf.map(function (b) { return b.length - 1; });
    // pre-delay (+ early reflections tap space)
    const pd = Math.round(preMs * sr / 1000);
    const erLen = REV_ER_MS.map(function (ms) { return Math.round(ms * size * sr / 1000); });
    const pdSize = pow2Above(pd + erLen[erLen.length - 1] + SUB + 2);
    const pdL = new Float64Array(pdSize), pdR = new Float64Array(pdSize), pdMask = pdSize - 1;
    const useER = type === 'room';
    const cHp = DSP.onePoleCoef(hpf, sr), cDamp = DSP.onePoleCoef(damp, sr);
    const st = new Float64Array(2 + 8);                  // hp states, damping LP states
    const tmpL = new Float64Array(SUB), tmpR = new Float64Array(SUB);
    const Y = []; for (let i = 0; i < 8; i++) Y.push(new Float64Array(SUB));
    let w = 0, apw = 0, pdw = 0, expect = -1;
    const mod0 = [0, 0];

    function modAt(k, p) { return modDepth * M.sin(TWO_PI * phaseAt(p, REV_MOD_HZ[k], sr, period)); }

    function run(L, R, o, n, pos) {
      // 1) input HPF -> pre-delay buffer
      let h0 = st[0], h1 = st[1];
      for (let i = 0; i < n; i++) {
        const xl = L[o + i], xr = R[o + i];
        h0 += cHp * (xl - h0); h1 += cHp * (xr - h1);
        pdL[(pdw + i) & pdMask] = xl - h0; pdR[(pdw + i) & pdMask] = xr - h1;
      }
      if (h0 < FLUSH && h0 > -FLUSH) h0 = 0;
      if (h1 < FLUSH && h1 > -FLUSH) h1 = 0;
      st[0] = h0; st[1] = h1;
      for (let i = 0; i < n; i++) { tmpL[i] = pdL[(pdw + i - pd) & pdMask]; tmpR[i] = pdR[(pdw + i - pd) & pdMask]; }
      // 2) diffusers: two allpasses per channel (g = .7)
      for (let a = 0; a < 4; a++) {
        const X = a < 2 ? tmpL : tmpR, buf = apBuf[a], m = apMask[a], D = apLen[a];
        for (let i = 0; i < n; i++) {
          const bo = buf[(apw + i - D) & m];
          const v = X[i] + 0.7 * bo;
          buf[(apw + i) & m] = v;
          X[i] = bo - 0.7 * v;
        }
      }
      // 3) FDN: read every line (delays >= subN, so the block only reads older samples), damp, gain
      const m0a = modAt(0, pos), m0b = modAt(0, pos + n), m5a = modAt(1, pos), m5b = modAt(1, pos + n);
      const in_ = 1 / n;
      for (let li = 0; li < 8; li++) {
        const buf = lines[li], m = mask[li], D = len[li], g = gain[li], yv = Y[li];
        let f = st[2 + li];
        if (li === 0 || li === 5) {
          const ma = li === 0 ? m0a : m5a, mb = li === 0 ? m0b : m5b, dm = (mb - ma) * in_;
          for (let i = 0; i < n; i++) {
            const dl = D + ma + dm * i;
            const di = Math.floor(dl), fr = dl - di;
            const j = w + i - di;
            const a0 = buf[j & m], a1 = buf[(j - 1) & m];
            f += cDamp * (a0 + fr * (a1 - a0) - f);
            yv[i] = g * f;
          }
        } else {
          for (let i = 0; i < n; i++) { f += cDamp * (buf[(w + i - D) & m] - f); yv[i] = g * f; }
        }
        if (f < FLUSH && f > -FLUSH) f = 0;
        st[2 + li] = f;
      }
      // 4) outputs (L = even lines, R = odd lines) + early reflections, then Hadamard feedback
      const y0 = Y[0], y1 = Y[1], y2 = Y[2], y3 = Y[3], y4 = Y[4], y5 = Y[5], y6 = Y[6], y7 = Y[7];
      const d0 = lines[0], d1 = lines[1], d2 = lines[2], d3 = lines[3], d4 = lines[4], d5 = lines[5], d6 = lines[6], d7 = lines[7];
      const k0 = mask[0], k1 = mask[1], k2 = mask[2], k3 = mask[3], k4 = mask[4], k5 = mask[5], k6 = mask[6], k7 = mask[7];
      const ko = REV_OUT * 2.8284271247461903;           // undo the folded 1/sqrt(8) on the taps
      for (let i = 0; i < n; i++) {
        const a0 = y0[i], a1 = y1[i], a2 = y2[i], a3 = y3[i], a4 = y4[i], a5 = y5[i], a6 = y6[i], a7 = y7[i];
        let ol = (a0 + a2 + a4 + a6) * ko, or = (a1 + a3 + a5 + a7) * ko;
        if (useER) {
          const b = pdw + i - pd;
          ol += REV_ER_G[0] * pdL[(b - erLen[0]) & pdMask] + REV_ER_G[2] * pdR[(b - erLen[2]) & pdMask] + REV_ER_G[4] * pdL[(b - erLen[4]) & pdMask];
          or += REV_ER_G[1] * pdR[(b - erLen[1]) & pdMask] + REV_ER_G[3] * pdL[(b - erLen[3]) & pdMask] + REV_ER_G[5] * pdR[(b - erLen[5]) & pdMask];
        }
        const s0 = a0 + a1, s1 = a0 - a1, s2 = a2 + a3, s3 = a2 - a3, s4 = a4 + a5, s5 = a4 - a5, s6 = a6 + a7, s7 = a6 - a7;
        const t0 = s0 + s2, t2 = s0 - s2, t1 = s1 + s3, t3 = s1 - s3, t4 = s4 + s6, t6 = s4 - s6, t5 = s5 + s7, t7 = s5 - s7;
        const xl = tmpL[i], xr = tmpR[i], j = w + i;
        d0[j & k0] = t0 + t4 + xl; d1[j & k1] = t1 + t5 + xr;
        d2[j & k2] = t2 + t6 + xl; d3[j & k3] = t3 + t7 + xr;
        d4[j & k4] = t0 - t4 + xl; d5[j & k5] = t1 - t5 + xr;
        d6[j & k6] = t2 - t6 + xl; d7[j & k7] = t3 - t7 + xr;
        L[o + i] = ol; R[o + i] = or;
      }
      if (width !== 1) {
        const hw = 0.5 * width;
        for (let i = 0; i < n; i++) {
          const l = L[o + i], r = R[o + i], mm = 0.5 * (l + r), ss = hw * (l - r);
          L[o + i] = mm + ss; R[o + i] = mm - ss;
        }
      }
      w = (w + n) | 0; apw = (apw + n) | 0; pdw = (pdw + n) | 0;
      if (w > 0x3fffffff) { w &= 0xffffff; apw &= 0xffffff; pdw &= 0xffffff; }  // masks are <= 2^24
    }

    function reset() {
      for (let i = 0; i < 8; i++) lines[i].fill(0);
      for (let a = 0; a < 4; a++) apBuf[a].fill(0);
      pdL.fill(0); pdR.fill(0); st.fill(0);
    }
    return {
      process: function (L, R, n, pos) {
        let p = typeof pos === 'number' ? pos : (expect < 0 ? 0 : expect);
        for (let o = 0; o < n; o += subN) {
          const m = Math.min(subN, n - o);
          run(L, R, o, m, p);
          p += m;
        }
        expect = p;
      },
      reset: reset,
      info: { type: type, size: size, predelaySamples: pd, damping: damp, decaySec: decay, lengths: len, gains: gain }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Delay — tempo-synced, filtered feedback loop, optional ping-pong; 100 % wet
  // ------------------------------------------------------------------------------------------------
  function createDelay(delay, sr, bpm) {
    sr = srOf(sr);
    delay = delay && typeof delay === 'object' ? delay : {};
    const tempo = bpm > 0 ? bpm : 120;
    const beats = clamp(num(delay.beats, 0.5), 0.0625, 4);
    const D = clamp(Math.round(beats * 60 / tempo * sr), 1, Math.round(2 * sr));
    const fb = clamp(num(delay.feedback, 0.35), 0, 0.7);
    const cLp = DSP.onePoleCoef(clamp(num(delay.lpf, 6000), 200, 0.45 * sr), sr);
    const cHp = DSP.onePoleCoef(clamp(num(delay.hpf, 200), 10, 5000), sr);
    const ping = !!delay.pingPong;
    const size = pow2Above(D + 1), m = size - 1;
    const bL = new Float64Array(size), bR = new Float64Array(size);
    const st = new Float64Array(4);      // lpL lpR hpL hpR
    let w = 0;
    return {
      delaySamples: D,
      process: function (L, R, n) {
        let lpL = st[0], lpR = st[1], hpL = st[2], hpR = st[3];
        for (let i = 0; i < n; i++) {
          const j = w + i;
          const rl = bL[(j - D) & m], rr = bR[(j - D) & m];
          let il, ir;
          if (ping) { il = 0.5 * (L[i] + R[i]) + fb * rr; ir = fb * rl; }
          else { il = L[i] + fb * rl; ir = R[i] + fb * rr; }
          lpL += cLp * (il - lpL); lpR += cLp * (ir - lpR);
          hpL += cHp * (lpL - hpL); hpR += cHp * (lpR - hpR);
          let vl = lpL - hpL, vr = lpR - hpR;
          if (vl < FLUSH && vl > -FLUSH) vl = 0;
          if (vr < FLUSH && vr > -FLUSH) vr = 0;
          bL[j & m] = vl; bR[j & m] = vr;
          L[i] = rl; R[i] = rr;
        }
        if (lpL < FLUSH && lpL > -FLUSH) lpL = 0;
        if (lpR < FLUSH && lpR > -FLUSH) lpR = 0;
        if (hpL < FLUSH && hpL > -FLUSH) hpL = 0;
        if (hpR < FLUSH && hpR > -FLUSH) hpR = 0;
        st[0] = lpL; st[1] = lpR; st[2] = hpL; st[3] = hpR;
        w = (w + n) & m;
      },
      reset: function () { bL.fill(0); bR.fill(0); st.fill(0); w = 0; }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Width (M/S)
  // ------------------------------------------------------------------------------------------------
  function createWidth(wv) {
    const w = clamp(num(wv, 1), 0, 2), hw = 0.5 * w;
    return {
      width: w,
      process: function (L, R, n) {
        if (w === 1) return;
        for (let i = 0; i < n; i++) {
          const l = L[i], r = R[i], m = 0.5 * (l + r), s = hw * (l - r);
          L[i] = m + s; R[i] = m - s;
        }
      },
      reset: function () {}
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Limiter — look-ahead read from the arrays (no latency), linear attack ramp over the look-ahead,
  // one-pole release, hard clamp at the ceiling.
  //   r_j = min(1, c / |x_j|);  h_i = min r over [i, i+la];  s_i = mean(h over the last la samples)
  //   (so s_i <= r_i: the gain is already down when the peak arrives); g_i = s_i when falling, else a
  //   one-pole rise towards s_i (g_i <= s_i always).
  // ------------------------------------------------------------------------------------------------
  function createLimiter(o, sr) {
    sr = srOf(sr);
    o = o || {};
    const ceil = dbToGain(clamp(num(o.ceilingDb, -1), -24, 0));
    const la = Math.max(1, Math.round(clamp(num(o.lookaheadMs, 1.5), 0.05, 20) * sr / 1000));
    const rel = DSP.timeCoef(clamp(num(o.releaseMs, 60), 1, 5000) / 1000, sr);
    const cap = la + 2;
    const qIdx = new Float64Array(cap), qVal = new Float64Array(cap);
    const ring = new Float64Array(la);
    let qh = 0, qt = 0, qn = 0;             // deque head, tail (next free), count
    let rk = 0, sum = la, g = 1, t = 0, ahead = 0, inG = 1;
    ring.fill(1);

    return {
      lookahead: la,
      ceiling: ceil,
      setInputGain: function (x) { inG = num(x, 1); },
      process: function (L, R, n, offset, end) {
        const off = offset > 0 ? offset : 0;
        const stop = typeof end === 'number' ? Math.min(end, L.length) : L.length;
        const base = t - off;               // stream index of array element k is base + k
        const c = ceil, ig = inG;
        for (let i = off; i < off + n; i++) {
          const ti = base + i;
          // push samples up to ti + la
          const lim = Math.min(ti + la, base + stop - 1);
          while (ahead <= lim) {
            const k = ahead - base;
            const l = L[k] * ig, r = R[k] * ig;
            const al = l < 0 ? -l : l, ar = r < 0 ? -r : r;
            const a = al > ar ? al : ar;
            const req = a > c ? c / a : 1;
            while (qn > 0) {                // pop back while >= req
              const bt = qt === 0 ? cap - 1 : qt - 1;
              if (qVal[bt] >= req) { qt = bt; qn--; } else break;
            }
            qIdx[qt] = ahead; qVal[qt] = req; qt = qt + 1 === cap ? 0 : qt + 1; qn++;
            ahead++;
          }
          while (qn > 0 && qIdx[qh] < ti) { qh = qh + 1 === cap ? 0 : qh + 1; qn--; }
          const h = qn > 0 ? qVal[qh] : 1;
          sum += h - ring[rk]; ring[rk] = h;
          if (++rk === la) {                // exact re-sum once per window: no drift
            rk = 0; let s2 = 0; for (let q = 0; q < la; q++) s2 += ring[q]; sum = s2;
          }
          const s = sum / la;
          if (s < g) g = s; else g += (s - g) * rel;
          let l = L[i] * ig * g, r = R[i] * ig * g;
          if (l > c) l = c; else if (l < -c) l = -c;
          if (r > c) r = c; else if (r < -c) r = -c;
          L[i] = l; R[i] = r;
        }
        t = base + off + n;
        if (ahead < t) ahead = t;
      },
      reset: function () {
        qh = qt = qn = 0; rk = 0; sum = la; g = 1; t = 0; ahead = 0; ring.fill(1);
      },
      get gain() { return g; }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Lo-fi (master): wow/flutter (modulated delay ±1.5 ms·amount at 0.5 and 6 Hz) -> hiss (-60 dB·amount)
  // -> LP (12 kHz -> 6 kHz with amount) -> 10-bit quantization when amount >= .5
  // ------------------------------------------------------------------------------------------------
  function createLofi(lofi, sr, opts) {
    sr = srOf(sr);
    lofi = lofi && typeof lofi === 'object' ? lofi : {};
    opts = opts || {};
    const period = opts.period > 0 ? Math.round(opts.period) : 0;
    const amt = clamp(num(lofi.amount, 0), 0, 1);
    const depth = 0.0015 * amt * sr;
    const baseD = depth + 2;
    const size = pow2Above(Math.ceil(baseD + depth) + 4);
    const msk = size - 1;
    const bL = new Float64Array(size), bR = new Float64Array(size);
    const lpC = new Float64Array(5), lpS = new Float64Array(8);
    setBiquad(lpC, 'lp', 12000 - 6000 * amt, 0.7071, 0, sr);
    const hiss = 0.001 * amt;
    const bits = amt >= 0.5;
    let w = 0, expect = -1;
    function dAt(p) {
      return baseD + depth * (0.7 * M.sin(TWO_PI * phaseAt(p, 0.5, sr, period)) +
                              0.3 * M.sin(TWO_PI * phaseAt(p, 6, sr, period)));
    }
    return {
      process: function (L, R, n, pos) {
        if (amt <= 0) return;
        const p0 = typeof pos === 'number' ? pos : (expect < 0 ? 0 : expect);
        expect = p0 + n;
        // wow / flutter: control points every 32 samples of absolute position, linear in between
        let i = 0;
        while (i < n) {
          const p = p0 + i, c0 = Math.floor(p / 32) * 32;
          const da = dAt(c0), db = dAt(c0 + 32), dd = (db - da) / 32;
          const e = Math.min(n, i + (c0 + 32 - p));
          for (; i < e; i++) {
            const j = w + i;
            bL[j & msk] = L[i]; bR[j & msk] = R[i];
            const dl = da + dd * (p0 + i - c0);
            const di = Math.floor(dl), fr = dl - di;
            const k = j - di;
            const l0 = bL[k & msk], l1 = bL[(k - 1) & msk], r0 = bR[k & msk], r1 = bR[(k - 1) & msk];
            L[i] = l0 + fr * (l1 - l0); R[i] = r0 + fr * (r1 - r0);
          }
        }
        w = (w + n) & msk;
        // hiss: xorshift32 reseeded from the absolute block index (position-indexed noise)
        let s = 0, blk = -1;
        for (let k = 0; k < n; k++) {
          const p = p0 + k, b = Math.floor(p / 128);
          if (b !== blk) { blk = b; s = DSP.hash32(0x51A5, b, 7) | 0; if (s === 0) s = 0x9E3779B9 | 0; for (let q = p - b * 128; q > 0; q--) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; } }
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const nz = s * 4.656612873077393e-10 * hiss;
          L[k] += nz; R[k] -= nz;
        }
        runBiquad(lpC, lpS, L, R, n);
        if (bits) for (let k = 0; k < n; k++) { L[k] = Math.round(L[k] * 512) / 512; R[k] = Math.round(R[k] * 512) / 512; }
      },
      reset: function () { bL.fill(0); bR.fill(0); lpS.fill(0); w = 0; expect = -1; }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Loudness: RMS of (L+R)/2 after a 60 Hz HPF, 400 ms blocks from sample 0, blocks under -45 dBFS
  // ignored; result in dBFS (RMS).
  // ------------------------------------------------------------------------------------------------
  function createLoudness(sr) {
    sr = srOf(sr);
    const c = new Float64Array(5), s = new Float64Array(4);
    setBiquad(c, 'hp', 60, 0.7071, 0, sr);
    const blk = Math.max(1, Math.round(0.4 * sr));
    const gate = 3.1622776601683795e-5;    // (-45 dBFS)^2
    let acc = 0, cnt = 0, tot = 0, totN = 0;
    function close() {
      if (cnt > 0 && acc / cnt >= gate) { tot += acc; totN += cnt; }
      acc = 0; cnt = 0;
    }
    return {
      add: function (L, R, n, offset) {
        const o = offset > 0 ? offset : 0;
        const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4];
        let x1 = s[0], x2 = s[1], y1 = s[2], y2 = s[3], a = acc, k = cnt;
        for (let i = o; i < o + n; i++) {
          const x = 0.5 * (L[i] + R[i]);
          const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
          x2 = x1; x1 = x; y2 = y1; y1 = y;
          a += y * y;
          if (++k === blk) { acc = a; cnt = k; close(); a = 0; k = 0; }
        }
        if (y1 < FLUSH && y1 > -FLUSH) y1 = 0;
        if (y2 < FLUSH && y2 > -FLUSH) y2 = 0;
        s[0] = x1; s[1] = x2; s[2] = y1; s[3] = y2; acc = a; cnt = k;
      },
      /** loudness so far (closes the partial block) in dBFS; -120 when everything was gated */
      result: function () {
        let t2 = tot, n2 = totN;
        if (cnt > 0 && acc / cnt >= gate) { t2 += acc; n2 += cnt; }
        if (!(n2 > 0) || !(t2 > 0)) return -120;
        return 3.010299956639812 * M.log2(t2 / n2);
      }
    };
  }

  return Object.freeze({
    createEQ: createEQ,
    createCompressor: createCompressor,
    createSaturator: createSaturator,
    createDucker: createDucker,
    createReverb: createReverb,
    createDelay: createDelay,
    createWidth: createWidth,
    createLimiter: createLimiter,
    createLofi: createLofi,
    createLoudness: createLoudness,
    compCurve: compCurve,
    phaseAt: phaseAt
  });
});
