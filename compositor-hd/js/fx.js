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

  // Table log2 / exp2 for control-rate gain math (built with M; linear interpolation over 1024 steps:
  // |err| < 2e-7 in log2, < 6e-8 relative in exp2 — far below 0.001 dB).
  const LT = new Float64Array(1026), ET = new Float64Array(1026), P2 = new Float64Array(129);
  for (let i = 0; i < 1026; i++) { LT[i] = M.log2(1 + i / 1024); ET[i] = M.exp2(i / 1024); }
  for (let i = 0; i < 129; i++) P2[i] = M.exp2(i - 64);
  function flog2(x) {
    if (!(x > 1e-30)) return -100;
    let e = 0;
    if (x < 1) { while (x < 0.00390625) { x *= 256; e -= 8; } while (x < 1) { x *= 2; e--; } }
    else { while (x >= 256) { x *= 0.00390625; e += 8; } while (x >= 2) { x *= 0.5; e++; } }
    const t = (x - 1) * 1024, i = t | 0, f = t - i;
    return e + LT[i] + f * (LT[i + 1] - LT[i]);
  }
  function fexp2(y) {
    let n = Math.floor(y);
    if (n < -64) return 0;
    if (n > 63) n = 63;
    const t = (y - n) * 1024, i = t | 0, f = t - i;
    return (ET[i] + f * (ET[i + 1] - ET[i])) * P2[n + 64];
  }

  // ------------------------------------------------------------------------------------------------
  // Biquad (DF1, stereo) — coefficients in c[0..4] = b0 b1 b2 a1 a2, state s[0..7]
  // ------------------------------------------------------------------------------------------------
  function setBiquad(c, type, f, q, g, sr) {
    const k = DSP.biquad(type, f, q, g, sr);
    c[0] = k.b0; c[1] = k.b1; c[2] = k.b2; c[3] = k.a1; c[4] = k.a2;
  }
  function runBiquad(c, s, L, R, n) {
    const b0 = c[0], b1 = c[1], b2 = c[2], a1 = c[3], a2 = c[4];
    let x1 = s[0], x2 = s[1], y1 = s[2], y2 = s[3], u1 = s[4], u2 = s[5], v1 = s[6], v2 = s[7];
    for (let i = 0; i < n; i++) {
      const x = L[i], u = R[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      const v = b0 * u + b1 * u1 + b2 * u2 - a1 * v1 - a2 * v2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; u2 = u1; u1 = u; v2 = v1; v1 = v;
      L[i] = y; R[i] = v;
    }
    if (y1 < FLUSH && y1 > -FLUSH) y1 = 0;
    if (y2 < FLUSH && y2 > -FLUSH) y2 = 0;
    if (v1 < FLUSH && v1 > -FLUSH) v1 = 0;
    if (v2 < FLUSH && v2 > -FLUSH) v2 = 0;
    s[0] = x1; s[1] = x2; s[2] = y1; s[3] = y2; s[4] = u1; s[5] = u2; s[6] = v1; s[7] = v2;
  }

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
    const iDb = 1 / DB_LOG2;
    let env = 0, ga = mkG, gb = mkG, inc = 0, k = 0;
    function target(e) {
      if (e <= envFloor) return mkG;
      const x = DB_LOG2 * flog2(e);
      return fexp2((compCurve(x, T, R, W) - x + mk) * iDb);
    }
    // Gain: the target is computed from the detector at the first sample of every group of 16
    // (groups counted from the first processed sample) and reached linearly over the group.
    function run(L, Rr, n) {
      let e = env, i = 0, kk = k, a = ga, b = gb, d = inc;
      while (i < n) {
        if (kk === 0) {
          const l = L[i], r = Rr[i], al = l < 0 ? -l : l, ar = r < 0 ? -r : r, x = al > ar ? al : ar;
          const dx = x - e; e += Math.max(aA * dx, aR * dx);
          a = b; b = target(e); d = (b - a) * 0.0625;
          const g = a + d;
          L[i] = l * g; Rr[i] = r * g;
          kk = 1; i++;
        }
        const stop = Math.min(n, i + 16 - kk);
        for (; i < stop; i++) {
          const l = L[i], r = Rr[i], al = l < 0 ? -l : l, ar = r < 0 ? -r : r, x = al > ar ? al : ar;
          const dx = x - e; e += Math.max(aA * dx, aR * dx);
          kk++;
          const g = a + d * kk;
          L[i] = l * g; Rr[i] = r * g;
        }
        if (kk >= 16) kk = 0;
      }
      if (e < FLUSH) e = 0;
      env = e; k = kk; ga = a; gb = b; inc = d;
    }
    return {
      process: run,
      reset: function () { env = 0; ga = mkG; gb = mkG; inc = 0; k = 0; },
      /** current gain reduction in dB (<= 0, excluding make-up), for meters/tests */
      reductionDb: function () { return DB_LOG2 * flog2(gb / mkG); }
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
    const mix = clamp(num(drive.mix, 1), 0, 1), dry = 1 - mix;
    const g = dbToGain(24 * d), ig = 1 / g;
    // tape: pre-emphasis / de-emphasis shelves around 2.5 kHz, asymmetric bias, DC blocker
    const tg = dbToGain(18 * d), itg = 1 / tg;
    const emph = 0.6 * d, deK = emph / (1 + emph);
    const cEm = DSP.onePoleCoef(2500, sr), cDc = DSP.onePoleCoef(8, sr);
    const bias = 0.25 * d, bias0 = sclip(bias);
    // bit: 2^(16-12d) levels, sample-hold 1+7d
    const q = 0.5 * M.exp2(16 - 12 * d), iq = 1 / q;
    const hold = Math.max(1, Math.round(1 + 7 * d));
    const st = new Float64Array(8);   // tape: preL preR deL deR dcL dcR ; bit: heldL heldR (6, 7)
    let cnt = 0;
    const off = mix <= 0 || (d <= 0 && type !== 'bit');

    function processTape(L, R, n) {
      let pl = st[0], pr = st[1], dl = st[2], dr = st[3], cl = st[4], cr = st[5];
      for (let i = 0; i < n; i++) {
        const x = L[i], z = R[i];
        pl += cEm * (x - pl); pr += cEm * (z - pr);
        let u = tg * (x + emph * (x - pl)) + bias, w = tg * (z + emph * (z - pr)) + bias;
        u = u <= -3 ? -1 : u >= 3 ? 1 : u * (27 + u * u) / (27 + 9 * u * u);
        w = w <= -3 ? -1 : w >= 3 ? 1 : w * (27 + w * w) / (27 + 9 * w * w);
        const vl = (u - bias0) * itg, vr = (w - bias0) * itg;
        dl += cEm * (vl - dl); dr += cEm * (vr - dr);
        const ol = vl - deK * (vl - dl), or = vr - deK * (vr - dr);
        cl += cDc * (ol - cl); cr += cDc * (or - cr);
        L[i] = dry * x + mix * (ol - cl); R[i] = dry * z + mix * (or - cr);
      }
      if (pl < FLUSH && pl > -FLUSH) pl = 0;
      if (pr < FLUSH && pr > -FLUSH) pr = 0;
      if (dl < FLUSH && dl > -FLUSH) dl = 0;
      if (dr < FLUSH && dr > -FLUSH) dr = 0;
      if (cl < FLUSH && cl > -FLUSH) cl = 0;
      if (cr < FLUSH && cr > -FLUSH) cr = 0;
      st[0] = pl; st[1] = pr; st[2] = dl; st[3] = dr; st[4] = cl; st[5] = cr;
    }

    return {
      type: type,
      process: function (L, R, n, pos) {
        if (off) return;
        if (type === 'soft') {
          for (let i = 0; i < n; i++) {
            const l = L[i], r = R[i];
            L[i] = dry * l + mix * (sclip(g * l) * ig);
            R[i] = dry * r + mix * (sclip(g * r) * ig);
          }
        } else if (type === 'hard') {
          for (let i = 0; i < n; i++) {
            const l = L[i], r = R[i];
            let a = g * l; a = a > 1 ? 1 : a < -1 ? -1 : a;
            let b = g * r; b = b > 1 ? 1 : b < -1 ? -1 : b;
            L[i] = dry * l + mix * (a * ig);
            R[i] = dry * r + mix * (b * ig);
          }
        } else if (type === 'tape') {
          processTape(L, R, n);
        } else {
          let c = typeof pos === 'number' ? ((pos % hold) + hold) % hold : cnt;
          let hl = st[6], hr = st[7];
          for (let i = 0; i < n; i++) {
            const l = L[i], r = R[i];
            if (c === 0) { hl = Math.round(l * q) * iq; hr = Math.round(r * q) * iq; }
            if (++c >= hold) c = 0;
            L[i] = dry * l + mix * hl;
            R[i] = dry * r + mix * hr;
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
    let G = new Float64Array(128);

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
        else if (age < att + hold + rel) { phase = D_REL; cnt = age - att - hold; const x = 1 - cnt * iRel; s = x * x; }
      }
    }
    /** Writes the gains of [pos, pos+n) into out[0..n); returns false (and leaves out untouched)
     *  when every gain is exactly 1. On a trigger sample the attack already moves (cnt = 1). */
    function fill(out, n, pos) {
      const p0 = typeof pos === 'number' ? pos : (expect < 0 ? 0 : expect);
      if (p0 !== expect) seek(p0);
      expect = p0 + n;
      if (phase === D_IDLE && (idx >= trig.length || trig[idx] >= p0 + n)) return false;
      let i = 0;
      while (i < n) {
        if (idx < trig.length && trig[idx] - p0 === i) {
          phase = D_ATK; cnt = 0; s0 = s;
          while (idx < trig.length && trig[idx] - p0 <= i) idx++;
        }
        const e = idx < trig.length && trig[idx] - p0 < n ? trig[idx] - p0 : n;
        if (phase === D_IDLE) { for (; i < e; i++) out[i] = 1; continue; }
        if (phase === D_ATK) {
          const stop = Math.min(e, i + att - cnt), k0 = cnt - i, span = 1 - s0;
          for (; i < stop; i++) out[i] = 1 - depth * (s0 + span * (k0 + i + 1) * iAtt);
          cnt = k0 + i;
          if (cnt >= att) { s = 1; phase = hold > 0 ? D_HOLD : D_REL; cnt = 0; } else s = s0 + span * cnt * iAtt;
        } else if (phase === D_HOLD) {
          const stop = Math.min(e, i + hold - cnt), g = 1 - depth;
          cnt += stop - i;
          for (; i < stop; i++) out[i] = g;
          if (cnt >= hold) { phase = D_REL; cnt = 0; }
        } else {
          const stop = Math.min(e, i + rel - cnt), k0 = cnt - i;
          for (; i < stop; i++) { const x = 1 - (k0 + i + 1) * iRel; out[i] = 1 - depth * x * x; }
          cnt = k0 + i;
          if (cnt >= rel) { s = 0; phase = D_IDLE; cnt = 0; } else { const x = 1 - cnt * iRel; s = x * x; }
        }
      }
      return true;
    }
    return {
      fill: fill,
      process: function (L, R, n, pos) {
        if (G.length < n) G = new Float64Array(n);
        if (!fill(G, n, pos)) return;
        for (let i = 0; i < n; i++) { const g = G[i]; L[i] *= g; R[i] *= g; }
      },
      reset: function () { s = 0; phase = D_IDLE; cnt = 0; s0 = 0; idx = 0; expect = -1; },
      level: function () { return s; }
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
    if (type === 'hall') { size *= 1.3; preMs = Math.max(preMs, 25); }
    if (type === 'plate') damp = Math.max(damp, 7000);
    const decay = clamp(num(rev.decaySec, 1.6), 0.1, 30);
    const hpf = clamp(num(rev.hpf, 150), 10, 4000);
    const width = clamp(num(rev.width, 1), 0, 1);
    const ratio = sr / SR0;
    const modDepth = 6 * ratio;

    // FDN lines: odd lengths, one power-of-two size (shared mask) for all eight
    const len = new Int32Array(8), gain = new Float64Array(8);
    let maxLen = 0;
    for (let i = 0; i < 8; i++) {
      let L = Math.round(REV_LINES_MS[i] * size * sr / 1000);
      if ((L & 1) === 0) L++;
      len[i] = L;
      if (L > maxLen) maxLen = L;
      // 10^(-3 len/(decay sr)) = 2^(-3 log2(10) len/(decay sr)); the Hadamard 1/sqrt(8) is folded in
      gain[i] = M.exp2(-3 * 3.321928094887362 * L / (decay * sr)) * 0.35355339059327373;
    }
    const SZ = pow2Above(maxLen + Math.ceil(modDepth) + 4), MK = SZ - 1;
    const d0 = new Float64Array(SZ), d1 = new Float64Array(SZ), d2 = new Float64Array(SZ), d3 = new Float64Array(SZ),
      d4 = new Float64Array(SZ), d5 = new Float64Array(SZ), d6 = new Float64Array(SZ), d7 = new Float64Array(SZ);
    // allpass diffusers (shared mask)
    const P0 = Math.max(1, Math.round(REV_AP[0] * ratio)), P1 = Math.max(1, Math.round(REV_AP[1] * ratio)),
      P2a = Math.max(1, Math.round(REV_AP[2] * ratio)), P3 = Math.max(1, Math.round(REV_AP[3] * ratio));
    const ASZ = pow2Above(Math.max(P0, P1, P2a, P3) + 2), AM = ASZ - 1;
    const A0 = new Float64Array(ASZ), A1 = new Float64Array(ASZ), A2 = new Float64Array(ASZ), A3 = new Float64Array(ASZ);
    // pre-delay (+ early-reflection taps)
    const pd = Math.round(preMs * sr / 1000);
    const er = REV_ER_MS.map(function (ms) { return Math.round(ms * size * sr / 1000); });
    const PSZ = pow2Above(pd + er[er.length - 1] + 4), PM = PSZ - 1;
    const pdL = new Float64Array(PSZ), pdR = new Float64Array(PSZ);
    const useER = type === 'room';
    const e0 = pd + er[0], e1 = pd + er[1], e2 = pd + er[2], e3 = pd + er[3], e4 = pd + er[4], e5 = pd + er[5];
    const eg0 = REV_ER_G[0], eg1 = REV_ER_G[1], eg2 = REV_ER_G[2], eg3 = REV_ER_G[3], eg4 = REV_ER_G[4], eg5 = REV_ER_G[5];
    const cHp = DSP.onePoleCoef(hpf, sr), cD = DSP.onePoleCoef(damp, sr);
    const st = new Float64Array(10);                  // hp L/R, damping LP x8
    const WM = Math.max(SZ, ASZ, PSZ) - 1;
    const ko = REV_OUT * 2.8284271247461903;          // undo the folded 1/sqrt(8) on the taps
    const D0 = len[0], D1 = len[1], D2 = len[2], D3 = len[3], D4 = len[4], D5 = len[5], D6 = len[6], D7 = len[7];
    const g0 = gain[0], g1 = gain[1], g2 = gain[2], g3 = gain[3], g4 = gain[4], g5 = gain[5], g6 = gain[6], g7 = gain[7];
    let w = 0, expect = -1;

    function modAt(k, p) { return modDepth * M.sin(TWO_PI * phaseAt(p, REV_MOD_HZ[k], sr, period)); }

    function run(L, R, o, n, pos) {
      // modulation: linear between the values at the surrounding multiples of SUB (absolute position)
      const g0p = pos - (((pos % SUB) + SUB) % SUB), off = pos - g0p;
      const ma0 = modAt(0, g0p), mb0 = modAt(1, g0p);
      const dma = (modAt(0, g0p + SUB) - ma0) / SUB, dmb = (modAt(1, g0p + SUB) - mb0) / SUB;

      let h0 = st[0], h1 = st[1];
      let f0 = st[2], f1 = st[3], f2 = st[4], f3 = st[5], f4 = st[6], f5 = st[7], f6 = st[8], f7 = st[9];
      let j = w;
      for (let i = 0; i < n; i++, j++) {
        const xl = L[o + i], xr = R[o + i];
        h0 += cHp * (xl - h0); h1 += cHp * (xr - h1);
        const pj = j & PM;
        pdL[pj] = xl - h0; pdR[pj] = xr - h1;
        let al = pdL[(j - pd) & PM], ar = pdR[(j - pd) & PM];
        let el = 0, err = 0;
        if (useER) {
          el = eg0 * pdL[(j - e0) & PM] + eg2 * pdR[(j - e2) & PM] + eg4 * pdL[(j - e4) & PM];
          err = eg1 * pdR[(j - e1) & PM] + eg3 * pdL[(j - e3) & PM] + eg5 * pdR[(j - e5) & PM];
        }
        // diffusers: two allpasses per channel, g = .7
        const aj = j & AM;
        let bo = A0[(j - P0) & AM], v = al + 0.7 * bo; A0[aj] = v; al = bo - 0.7 * v;
        bo = A1[(j - P1) & AM]; v = al + 0.7 * bo; A1[aj] = v; al = bo - 0.7 * v;
        bo = A2[(j - P2a) & AM]; v = ar + 0.7 * bo; A2[aj] = v; ar = bo - 0.7 * v;
        bo = A3[(j - P3) & AM]; v = ar + 0.7 * bo; A3[aj] = v; ar = bo - 0.7 * v;
        // FDN: read (lines 0 and 5 with modulated fractional delay), damp, gain
        const dl0 = D0 + ma0 + dma * (off + i), i0 = Math.floor(dl0), fr0 = dl0 - i0, q0 = j - i0;
        const dl5 = D5 + mb0 + dmb * (off + i), i5 = Math.floor(dl5), fr5 = dl5 - i5, q5 = j - i5;
        const r0 = d0[q0 & MK], r5 = d5[q5 & MK];
        f0 += cD * (r0 + fr0 * (d0[(q0 - 1) & MK] - r0) - f0);
        f1 += cD * (d1[(j - D1) & MK] - f1);
        f2 += cD * (d2[(j - D2) & MK] - f2);
        f3 += cD * (d3[(j - D3) & MK] - f3);
        f4 += cD * (d4[(j - D4) & MK] - f4);
        f5 += cD * (r5 + fr5 * (d5[(q5 - 1) & MK] - r5) - f5);
        f6 += cD * (d6[(j - D6) & MK] - f6);
        f7 += cD * (d7[(j - D7) & MK] - f7);
        const a0 = g0 * f0, a1 = g1 * f1, a2 = g2 * f2, a3 = g3 * f3, a4 = g4 * f4, a5 = g5 * f5, a6 = g6 * f6, a7 = g7 * f7;
        L[o + i] = (a0 + a2 + a4 + a6) * ko + el;
        R[o + i] = (a1 + a3 + a5 + a7) * ko + err;
        const s0 = a0 + a1, s1 = a0 - a1, s2 = a2 + a3, s3 = a2 - a3, s4 = a4 + a5, s5 = a4 - a5, s6 = a6 + a7, s7 = a6 - a7;
        const t0 = s0 + s2, t2 = s0 - s2, t1 = s1 + s3, t3 = s1 - s3, t4 = s4 + s6, t6 = s4 - s6, t5 = s5 + s7, t7 = s5 - s7;
        const k = j & MK;
        d0[k] = t0 + t4 + al; d1[k] = t1 + t5 + ar; d2[k] = t2 + t6 + al; d3[k] = t3 + t7 + ar;
        d4[k] = t0 - t4 + al; d5[k] = t1 - t5 + ar; d6[k] = t2 - t6 + al; d7[k] = t3 - t7 + ar;
      }
      if (h0 < FLUSH && h0 > -FLUSH) h0 = 0;
      if (h1 < FLUSH && h1 > -FLUSH) h1 = 0;
      st[0] = h0; st[1] = h1;
      st[2] = f0 < FLUSH && f0 > -FLUSH ? 0 : f0; st[3] = f1 < FLUSH && f1 > -FLUSH ? 0 : f1;
      st[4] = f2 < FLUSH && f2 > -FLUSH ? 0 : f2; st[5] = f3 < FLUSH && f3 > -FLUSH ? 0 : f3;
      st[6] = f4 < FLUSH && f4 > -FLUSH ? 0 : f4; st[7] = f5 < FLUSH && f5 > -FLUSH ? 0 : f5;
      st[8] = f6 < FLUSH && f6 > -FLUSH ? 0 : f6; st[9] = f7 < FLUSH && f7 > -FLUSH ? 0 : f7;
      w = j & WM;
      if (width !== 1) {
        const hw = 0.5 * width;
        for (let i = 0; i < n; i++) {
          const l = L[o + i], r = R[o + i], mm = 0.5 * (l + r), ss = hw * (l - r);
          L[o + i] = mm + ss; R[o + i] = mm - ss;
        }
      }
    }

    function reset() {
      d0.fill(0); d1.fill(0); d2.fill(0); d3.fill(0); d4.fill(0); d5.fill(0); d6.fill(0); d7.fill(0);
      A0.fill(0); A1.fill(0); A2.fill(0); A3.fill(0); pdL.fill(0); pdR.fill(0); st.fill(0);
    }
    return {
      process: function (L, R, n, pos) {
        let p = typeof pos === 'number' ? pos : (expect < 0 ? 0 : expect);
        let o = 0;
        while (o < n) {                    // never cross a multiple of SUB in absolute position
          const m = Math.min(n - o, SUB - (((p % SUB) + SUB) % SUB));
          run(L, R, o, m, p);
          o += m; p += m;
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
          bL[j & m] = lpL - hpL; bR[j & m] = lpR - hpR;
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
  const LIM_SUB = 4096;
  function createLimiter(o, sr) {
    sr = srOf(sr);
    o = o || {};
    const ceil = dbToGain(clamp(num(o.ceilingDb, -1), -24, 0));
    const la = Math.max(1, Math.round(clamp(num(o.lookaheadMs, 1.5), 0.05, 20) * sr / 1000));
    const W = la + 1;                        // window [i, i + la]; van Herk / Gil-Werman blocks of W
    const rel = DSP.timeCoef(clamp(num(o.releaseMs, 60), 1, 5000) / 1000, sr);
    const ringA = new Float64Array(la);
    const iLa = 1 / la;
    let rqA = new Float64Array(0), sufA = rqA, preA = rqA, HA = rqA;
    let rk = 0, sum = la, g = 1, t = 0, inG = 1, ones = la;
    ringA.fill(1);

    return {
      lookahead: la,
      ceiling: ceil,
      setInputGain: function (x) { inG = num(x, 1); },
      process: function (L, R, n, offset, end) {
        const o0 = offset > 0 ? offset : 0;
        const stop = typeof end === 'number' ? Math.min(end, L.length) : L.length;
        let pk = 0;
        for (let d = 0; d < n; d += LIM_SUB) {      // cache-sized pieces
          const p = run(L, R, Math.min(LIM_SUB, n - d), o0 + d, stop);
          if (p > pk) pk = p;
        }
        return pk;                           // peak of the processed output
      },
      reset: function () { rk = 0; sum = la; g = 1; t = 0; ones = la; ringA.fill(1); },
      gain: function () { return g; }
    };
    function run(L, R, n, off, stop) {
        const c = ceil, ig = inG;
        // 1) required gain r = min(1, c/|x|) for stream positions [t, t + n + la] (array k = off + q)
        const m = n + la + 1;
        if (rqA.length < m) { rqA = new Float64Array(m); sufA = new Float64Array(m); preA = new Float64Array(m); HA = new Float64Array(m); }
        const avail = Math.min(m, stop - off);
        const rq = rqA, suf = sufA, pre = preA, H = HA, ring = ringA;
        let any = false;
        for (let q = 0; q < avail; q++) {
          const l = L[off + q] * ig, r = R[off + q] * ig;
          const al = l < 0 ? -l : l, ar = r < 0 ? -r : r, a = al > ar ? al : ar;
          if (a > c) { rq[q] = c / a; any = true; } else rq[q] = 1;
        }
        for (let q = avail; q < m; q++) rq[q] = 1;
        // 2) sliding minimum over [i, i + la]: prefix / suffix mins inside blocks of W anchored at
        //    absolute multiples of W (exact, so chunking never matters)
        if (any) {
          const ph = t % W;                  // stream position of q = 0 within its block
          for (let q = 0; q < m;) {
            const bend = Math.min(m, q + W - ((ph + q) % W));
            let mn = 1;
            for (let k = q; k < bend; k++) { const v = rq[k]; if (v < mn) mn = v; pre[k] = mn; }
            mn = 1;
            for (let k = bend - 1; k >= q; k--) { const v = rq[k]; if (v < mn) mn = v; suf[k] = mn; }
            q = bend;
          }
          for (let q = 0; q < n; q++) { const x = suf[q], y = pre[q + la]; H[q] = x < y ? x : y; }
        } else H.fill(1, 0, n);
        // 3) box average of h over the last la samples (so the gain is down when the peak arrives),
        //    one-pole release, clamp at the ceiling
        let gg = g, s1 = sum, r1 = rk, on = ones, pk = 0;
        for (let q = 0; q < n; q++) {
          const i = off + q, h = H[q];
          if (h === 1) {
            if (on < la) { on++; s1 += 1 - ring[r1]; ring[r1] = 1; if (++r1 === la) r1 = 0; if (on === la) s1 = la; }
          } else { on = 0; s1 += h - ring[r1]; ring[r1] = h; if (++r1 === la) r1 = 0; }
          const sm = s1 * iLa;
          if (sm < gg) gg = sm;
          else if (gg !== 1) { gg += (sm - gg) * rel; if (gg > 0.999999999) gg = 1; }
          const mg = ig * gg;
          let l = L[i] * mg, r = R[i] * mg;
          if (l > c) l = c; else if (l < -c) l = -c;
          if (r > c) r = c; else if (r < -c) r = -c;
          L[i] = l; R[i] = r;
          const al = l < 0 ? -l : l, ar = r < 0 ? -r : r;
          if (al > pk) pk = al;
          if (ar > pk) pk = ar;
        }
        g = gg; sum = s1; rk = r1; ones = on;
        t += n;
        return pk;
    }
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
    const hiss = 0.001 * amt * 4.656612873077393e-10;   // -60 dB·amount, xorshift scaled to [-1, 1)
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
        // wow / flutter: delay at control points every 32 samples of absolute position, linear between
        let i = 0, j = w;
        while (i < n) {
          const p = p0 + i, c0 = Math.floor(p / 32) * 32;
          const da = dAt(c0), dd = (dAt(c0 + 32) - da) / 32;
          const e = Math.min(n, i + (c0 + 32 - p));
          let dl = da + dd * (p - c0);
          for (; i < e; i++, j++, dl += dd) {
            const k0 = j & msk;
            bL[k0] = L[i]; bR[k0] = R[i];
            const di = Math.floor(dl), fr = dl - di, k = j - di;
            const l0 = bL[k & msk], r0 = bR[k & msk];
            L[i] = l0 + fr * (bL[(k - 1) & msk] - l0); R[i] = r0 + fr * (bR[(k - 1) & msk] - r0);
          }
        }
        w = j & msk;
        // hiss: xorshift32 re-seeded at every 128-sample block of absolute position
        i = 0;
        while (i < n) {
          const p = p0 + i, b = Math.floor(p / 128), e = Math.min(n, i + (b + 1) * 128 - p);
          let s = DSP.hash32(0x51A5, b, 7) | 0;
          if (s === 0) s = 0x9E3779B9 | 0;
          for (let q = p - b * 128; q > 0; q--) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; }
          for (; i < e; i++) {
            s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
            const nz = s * hiss;
            L[i] += nz; R[i] -= nz;
          }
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
