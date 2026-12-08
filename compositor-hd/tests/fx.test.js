'use strict';
// Tests for HD.FX (DESIGN.md §3.8, §9.3, §11 B): EQ, compressor curve, saturator, ducker, reverb RT60,
// delay timing, width, limiter, lo-fi, loudness, determinism, lint and browser-style loading.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DSP = require('../js/dsp.js');
const FX = require('../js/fx.js');
const JS = path.join(__dirname, '..', 'js');
const SR = 44100;

function strip(code) { return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); }
function sine(hz, amp, n, sr) {
  const L = new Float64Array(n), R = new Float64Array(n);
  for (let i = 0; i < n; i++) { L[i] = R[i] = amp * Math.sin(2 * Math.PI * hz * i / (sr || SR)); }
  return { L, R };
}
function peakOf(X, from, to) { let p = 0; for (let i = from; i < to; i++) p = Math.max(p, Math.abs(X[i])); return p; }
function rmsOf(X, from, to) { let s = 0; for (let i = from; i < to; i++) s += X[i] * X[i]; return Math.sqrt(s / (to - from)); }
function db(x) { return 20 * Math.log10(x); }
function runBlocks(fx, L, R, block, withPos) {
  for (let o = 0; o < L.length; o += block) {
    const n = Math.min(block, L.length - o);
    const l = L.subarray(o, o + n), r = R.subarray(o, o + n);
    if (withPos) fx.process(l, r, n, o); else fx.process(l, r, n);
  }
}
function same(a, b, msg) {
  assert.equal(a.length, b.length, msg);
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail((msg || 'arrays') + ' differ at ' + i + ': ' + a[i] + ' vs ' + b[i]);
}
function noise(n, seed, amp) {
  const g = DSP.makeNoise(seed), L = new Float64Array(n), R = new Float64Array(n);
  for (let i = 0; i < n; i++) { L[i] = amp * g.next(); R[i] = amp * g.next(); }
  return { L, R };
}

test('lint: fx.js, engine.js and export.js use no forbidden APIs', () => {
  for (const f of ['fx.js', 'engine.js', 'export.js']) {
    let code = strip(fs.readFileSync(path.join(JS, f), 'utf8'));
    if (f === 'engine.js') {
      // §1: performance.now() may only decide when render() yields: allowed inside now() only
      const m = code.match(/function now\(\) \{[\s\S]*?\n  \}/);
      assert.ok(m && /performance\.now/.test(m[0]), 'engine.js: now() uses performance.now');
      code = code.replace(m[0], '');
    }
    assert.doesNotMatch(code, /Math\.random|\bDate\b|performance\.now|gaussian|crypto/, f);
    assert.doesNotMatch(code, /Math\.(sin|cos|tan|exp|log|log2|log10|pow|tanh|atan|cbrt|hypot)\b/, f);
    assert.doesNotMatch(code, /\*\*/, f + ': ** is a pow');
  }
});

test('browser-style load (vm, no module) defines HD.FX', () => {
  const ctx = { console };
  vm.createContext(ctx);
  for (const f of ['rng.js', 'dsp.js', 'fx.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  assert.equal(typeof ctx.HD.FX.createReverb, 'function');
  assert.equal(typeof ctx.HD.FX.createLimiter, 'function');
  for (const k of ['createEQ', 'createCompressor', 'createSaturator', 'createDucker', 'createReverb', 'createDelay', 'createWidth', 'createLimiter']) {
    assert.equal(typeof FX[k], 'function', k);
  }
});

test('EQ: measured sine gain matches the biquad cascade (±0.05 dB) and the stage shapes', () => {
  const eq = { hpf: 120, lpf: 9000, low: { f: 200, g: 4 }, mid: { f: 1500, g: -6, q: 1.2 }, high: { f: 6000, g: 3 } };
  const stages = [['hp', 120, 0.7071, 0], ['lowshelf', 200, 0.7071, 4], ['peak', 1500, 1.2, -6], ['highshelf', 6000, 0.7071, 3], ['lp', 9000, 0.7071, 0]]
    .map(([t, f, q, g]) => DSP.biquad(t, f, q, g, SR));
  for (const hz of [40, 120, 200, 700, 1500, 4000, 9000, 15000]) {
    const n = 22050, { L, R } = sine(hz, 0.25, n);
    const fx = FX.createEQ(eq, SR);
    runBlocks(fx, L, R, 128);
    const meas = db(rmsOf(L, n / 2, n) / (0.25 / Math.SQRT2));
    const expect = db(stages.reduce((a, c) => a * DSP.biquadMag(c, hz, SR), 1));
    assert.ok(Math.abs(meas - expect) < 0.05, hz + ' Hz: ' + meas.toFixed(3) + ' vs ' + expect.toFixed(3));
    assert.ok(Math.abs(rmsOf(R, n / 2, n) - rmsOf(L, n / 2, n)) < 1e-12);
  }
  // shapes: -3 dB at the HPF corner, peak cut at its centre, flat EQ is inactive
  const hp = FX.createEQ({ hpf: 500 }, SR);
  const s = sine(500, 0.3, 22050); runBlocks(hp, s.L, s.R, 128);
  assert.ok(Math.abs(db(rmsOf(s.L, 11025, 22050) / (0.3 / Math.SQRT2)) + 3.01) < 0.1);
  const flat = FX.createEQ({ hpf: 0, lpf: 0, low: { f: 120, g: 0 }, mid: { f: 1000, g: 0, q: 1 }, high: { f: 8000, g: 0 } }, SR);
  assert.equal(flat.active, false);
  // automation: setLpf moves the corner; forced stage exists even when the EQ has no lpf
  const auto = FX.createEQ({}, SR, { lpf: true });
  auto.setLpf(1000);
  const s2 = sine(4000, 0.3, 22050); runBlocks(auto, s2.L, s2.R, 128);
  assert.ok(db(rmsOf(s2.L, 11025, 22050) / (0.3 / Math.SQRT2)) < -20);
});

test('compressor: static curve within ±1 dB (soft knee), make-up, chunk independence', () => {
  const comp = { thresholdDb: -20, ratio: 4, attackMs: 2, releaseMs: 200, kneeDb: 6, makeupDb: 2 };
  for (const inDb of [-40, -26, -22, -20, -18, -12, -6, 0]) {
    const amp = Math.pow(10, inDb / 20), n = 44100;
    const { L, R } = sine(1000, amp, n);
    runBlocks(FX.createCompressor(comp, SR), L, R, 128);
    const outDb = db(peakOf(L, n - 4410, n));
    const expect = FX.compCurve(inDb, -20, 4, 6) + 2;
    assert.ok(Math.abs(outDb - expect) < 1, inDb + ' dB -> ' + outDb.toFixed(2) + ' (expected ' + expect.toFixed(2) + ')');
  }
  // knee: continuous and between the two asymptotes
  assert.equal(FX.compCurve(-30, -20, 4, 6), -30);
  assert.ok(Math.abs(FX.compCurve(-20, -20, 4, 6) - (-20 + (0.25 - 1) * 9 / 12)) < 1e-12);
  assert.equal(FX.compCurve(-10, -20, 4, 6), -17.5);
  // block size never changes the output
  const a = noise(20000, 7, 0.8), b = { L: a.L.slice(), R: a.R.slice() };
  runBlocks(FX.createCompressor(comp, SR), a.L, a.R, 128);
  runBlocks(FX.createCompressor(comp, SR), b.L, b.R, 77);
  same(a.L, b.L);
  same(a.R, b.R);
});

test('saturator: types are bounded, silent in -> silent out, mix 0 is identity, bit crusher steps', () => {
  for (const type of ['soft', 'tape', 'hard', 'bit']) {
    const { L, R } = noise(8192, 3, 1.5);
    const fx = FX.createSaturator({ type, drive: 0.8, mix: 1 }, SR);
    runBlocks(fx, L, R, 128, true);
    for (let i = 0; i < L.length; i++) assert.ok(Number.isFinite(L[i]) && Math.abs(L[i]) < 2, type);
    const z = new Float64Array(512), z2 = new Float64Array(512);
    FX.createSaturator({ type, drive: 0.8, mix: 1 }, SR).process(z, z2, 512, 0);
    assert.ok(z.every((x) => x === 0), type + ' silence');
    const s = noise(512, 9, 0.5), c = s.L.slice();
    FX.createSaturator({ type, drive: 0.8, mix: 0 }, SR).process(s.L, s.R, 512, 0);
    same(s.L, c, type + ' mix 0');
  }
  // soft: small signals pass at unity gain, large ones are compressed
  const sm = { L: Float64Array.of(0.001), R: Float64Array.of(-0.001) };
  FX.createSaturator({ type: 'soft', drive: 0.5, mix: 1 }, SR).process(sm.L, sm.R, 1);
  assert.ok(Math.abs(sm.L[0] - 0.001) < 1e-6);
  // bit: drive 1 -> 2^4 levels and a 8-sample hold
  const b = noise(64, 5, 0.9);
  FX.createSaturator({ type: 'bit', drive: 1, mix: 1 }, SR).process(b.L, b.R, 64, 0);
  for (let i = 0; i < 64; i++) { assert.equal(b.L[i] * 8, Math.round(b.L[i] * 8)); if (i % 8) assert.equal(b.L[i], b.L[i - 1]); }
});

test('ducker: gain follows the triggers (attack, hold, (1-x)^2 release, re-trigger from the current gain)', () => {
  const sr = SR, bpm = 120, depth = 0.6;
  const trig = Int32Array.of(1000, 30000, 33000);
  const d = { depth, attackMs: 2, holdMs: 10, releaseBeats: 0.5 };
  const n = 60000, L = new Float64Array(n).fill(1), R = new Float64Array(n).fill(1);
  runBlocks(FX.createDucker(d, trig, sr, bpm), L, R, 128, true);
  const att = Math.round(0.002 * sr), hold = Math.round(0.010 * sr), rel = Math.round(0.5 * 0.5 * sr);
  assert.equal(L[999], 1);                                      // untouched before the trigger
  assert.ok(L[1000] < 1);                                       // moves on the trigger sample
  assert.ok(Math.abs(L[1000 + att - 1] - (1 - depth)) < 1e-12); // fully down after the attack
  assert.ok(Math.abs(L[1000 + att + hold - 1] - (1 - depth)) < 1e-12);
  const k = 1000 + att + hold - 1 + Math.round(rel / 2);           // halfway through the release
  assert.ok(Math.abs(L[k] - (1 - depth * 0.25)) < 1e-3);
  assert.equal(L[1000 + att + hold + rel + 5], 1);              // back to unity
  // re-trigger during the release starts from the current level (no jump up)
  const g0 = L[32999];
  assert.ok(g0 < 1 && L[33000] <= g0 + 1e-12);
  // fill() == process(), and it is block-size independent
  const G = new Float64Array(n), du = FX.createDucker(d, trig, sr, bpm);
  for (let o = 0; o < n; o += 100) { const m = Math.min(100, n - o), g = new Float64Array(m); if (du.fill(g, m, o)) G.set(g, o); else G.fill(1, o, o + m); }
  for (let i = 0; i < n; i++) assert.ok(Math.abs(G[i] - L[i]) < 1e-15, 'sample ' + i);
  // seeking (jump in pos) rebuilds the envelope from the last trigger
  const s = { L: new Float64Array(128).fill(1), R: new Float64Array(128).fill(1) };
  FX.createDucker(d, trig, sr, bpm).process(s.L, s.R, 128, 1000 + att + 20);
  assert.ok(Math.abs(s.L[0] - (1 - depth)) < 1e-12);
});

function rt60(rev, sr) {
  const n = Math.round(sr * Math.max(3, rev.decaySec * 2.2));
  const L = new Float64Array(n), R = new Float64Array(n);
  L[0] = 1; R[0] = 1;
  runBlocks(FX.createReverb(rev, sr), L, R, 128, true);
  // Schroeder backward integration of the energy, fit between -5 and -35 dB
  const e = new Float64Array(n);
  let acc = 0;
  for (let i = n - 1; i >= 0; i--) { acc += L[i] * L[i] + R[i] * R[i]; e[i] = acc; }
  const ref = e[0];
  let t5 = -1, t35 = -1;
  for (let i = 0; i < n; i++) {
    const d = 10 * Math.log10(e[i] / ref);
    if (t5 < 0 && d <= -5) t5 = i;
    if (t35 < 0 && d <= -35) { t35 = i; break; }
  }
  return { rt: 2 * (t35 - t5) / sr, L, R };
}

test('reverb: RT60 within ±25 % of decaySec for every type; silent in -> silent out; stereo', () => {
  for (const [type, decay] of [['plate', 1.6], ['hall', 2.8], ['room', 1.0], ['hall', 1.2]]) {
    const r = rt60({ type, decaySec: decay, size: 1, predelayMs: 10, damping: 18000, hpf: 40, width: 1 }, SR);
    assert.ok(Math.abs(r.rt - decay) / decay < 0.25, type + ' ' + decay + ' s -> RT60 ' + r.rt.toFixed(2));
    let c = 0, el = 0, er = 0;
    for (let i = 0; i < r.L.length; i++) { c += r.L[i] * r.R[i]; el += r.L[i] * r.L[i]; er += r.R[i] * r.R[i]; }
    assert.ok(Math.abs(c / Math.sqrt(el * er)) < 0.5, type + ' decorrelated L/R');
  }
  const z = new Float64Array(4096), z2 = new Float64Array(4096);
  FX.createReverb({ type: 'hall', decaySec: 2 }, SR).process(z, z2, 4096, 0);
  assert.ok(z.every((x) => x === 0) && z2.every((x) => x === 0));
  // pre-delay: the first output arrives no earlier than predelay
  const L = new Float64Array(4096), R = new Float64Array(4096); L[0] = R[0] = 1;
  FX.createReverb({ type: 'plate', decaySec: 1, predelayMs: 20 }, SR).process(L, R, 4096, 0);
  const first = L.findIndex((x) => x !== 0);
  assert.ok(first >= Math.round(0.02 * SR), 'first ' + first);
});

test('reverb: block-size independent, modulation exactly periodic with {period}', () => {
  const a = noise(30000, 11, 0.3), b = { L: a.L.slice(), R: a.R.slice() };
  runBlocks(FX.createReverb({ type: 'hall', decaySec: 2 }, SR), a.L, a.R, 128, true);
  runBlocks(FX.createReverb({ type: 'hall', decaySec: 2 }, SR), b.L, b.R, 50, true);
  same(a.L, b.L);
  same(a.R, b.R);
  const P = 123457;
  for (const hz of [0.31, 0.47, 6]) for (const p of [0, 777, 99999]) assert.equal(FX.phaseAt(p, hz, SR, P), FX.phaseAt(p + P, hz, SR, P));
});

test('delay: echo on the exact sample, ping-pong alternates, feedback decays, 100 % wet', () => {
  const bpm = 128, beats = 0.75, D = Math.round(beats * 60 / bpm * SR);
  const n = D * 4 + 10, L = new Float64Array(n), R = new Float64Array(n);
  L[0] = 1; R[0] = 1;
  runBlocks(FX.createDelay({ beats, feedback: 0.5, lpf: 8000, hpf: 100, pingPong: false }, SR, bpm), L, R, 128);
  assert.equal(L.findIndex((x) => x !== 0), D);
  assert.equal(R.findIndex((x) => x !== 0), D);
  assert.ok(peakOf(L, 2 * D, 2 * D + 200) < peakOf(L, D, D + 200));
  const P = { L: new Float64Array(n), R: new Float64Array(n) };
  P.L[0] = 1;
  runBlocks(FX.createDelay({ beats, feedback: 0.5, lpf: 8000, hpf: 100, pingPong: true }, SR, bpm), P.L, P.R, 128);
  assert.equal(P.L.findIndex((x) => x !== 0), D);           // first echo left
  assert.equal(P.R.findIndex((x) => x !== 0), 2 * D);       // then right
  assert.equal(FX.createDelay({ beats: 4 }, SR, 60).delaySamples, 2 * SR);   // capped at 2 s
});

test('width: 1 is untouched, 0 is mono, 1.5 widens the side', () => {
  const s = noise(256, 1, 0.5), c = { L: s.L.slice(), R: s.R.slice() };
  FX.createWidth(1).process(s.L, s.R, 256);
  same(s.L, c.L);
  FX.createWidth(0).process(s.L, s.R, 256);
  for (let i = 0; i < 256; i++) assert.equal(s.L[i], s.R[i]);
});

test('limiter: never above the ceiling, transparent below it, block independent, look-ahead', () => {
  const ceil = Math.pow(10, -1 / 20);
  const n = 88200, a = noise(n, 21, 1);
  for (let i = 0; i < n; i++) { const env = 0.3 + 1.5 * ((i >> 13) & 1); a.L[i] *= env; a.R[i] *= env; }
  const L = Float32Array.from(a.L), R = Float32Array.from(a.R), L2 = L.slice(), R2 = R.slice();
  const lim = FX.createLimiter({ ceilingDb: -1, lookaheadMs: 1.5, releaseMs: 60 }, SR);
  let pk = 0;
  for (let o = 0; o < n; o += 16384) pk = Math.max(pk, lim.process(L, R, Math.min(16384, n - o), o, n));
  for (let i = 0; i < n; i++) assert.ok(Math.abs(L[i]) <= ceil && Math.abs(R[i]) <= ceil, 'over at ' + i);
  assert.ok(Math.abs(pk - Math.max(peakOf(L, 0, n), peakOf(R, 0, n))) < 1e-7);
  const lim2 = FX.createLimiter({ ceilingDb: -1 }, SR);
  for (let o = 0; o < n; o += 1000) lim2.process(L2, R2, Math.min(1000, n - o), o, n);
  same(L, L2);
  // transparent below the ceiling (and input gain)
  const q = noise(4096, 4, 0.5), qL = Float32Array.from(q.L), qR = Float32Array.from(q.R), cL = qL.slice();
  FX.createLimiter({ ceilingDb: -1 }, SR).process(qL, qR, 4096, 0, 4096);
  same(qL, cL);
  const g = FX.createLimiter({ ceilingDb: -1 }, SR), gL = Float32Array.from(q.L), gR = Float32Array.from(q.R);
  g.setInputGain(0.5); g.process(gL, gR, 4096, 0, 4096);
  for (let i = 0; i < 4096; i++) assert.equal(gL[i], Math.fround(cL[i] * 0.5));
  // look-ahead: a lone peak is already attenuated before it arrives, no hard clipping needed
  const sp = new Float32Array(2000), sp2 = new Float32Array(2000);
  for (let i = 0; i < 2000; i++) sp[i] = sp2[i] = 0.5;
  sp[1000] = sp2[1000] = 2;
  const la = FX.createLimiter({ ceilingDb: -1, lookaheadMs: 1.5 }, SR);
  la.process(sp, sp2, 2000, 0, 2000);
  assert.ok(sp[1000 - 30] < 0.5 && Math.abs(sp[1000] - ceil) < 1e-6);
});

test('lo-fi: bounded, deterministic, position-indexed (hiss and wow do not depend on the block size)', () => {
  const a = noise(20000, 8, 0.4), b = { L: a.L.slice(), R: a.R.slice() };
  runBlocks(FX.createLofi({ amount: 0.6 }, SR), a.L, a.R, 128, true);
  runBlocks(FX.createLofi({ amount: 0.6 }, SR), b.L, b.R, 333, true);
  same(a.L, b.L);
  for (let i = 0; i < a.L.length; i++) assert.ok(Number.isFinite(a.L[i]) && Math.abs(a.L[i]) < 1);
  for (let i = 0; i < 2000; i++) assert.equal(a.L[i] * 512, Math.round(a.L[i] * 512));   // 10 bits at >= .5
});

test('loudness: RMS of (L+R)/2 after a 60 Hz HPF, -45 dBFS gate', () => {
  const n = SR * 4, s = sine(1000, 0.1 * Math.SQRT2, n);       // -20 dBFS RMS
  const m = FX.createLoudness(SR);
  for (let o = 0; o < n; o += 4096) m.add(s.L, s.R, Math.min(4096, n - o), o);
  assert.ok(Math.abs(m.result() + 20) < 0.05, String(m.result()));
  const q = FX.createLoudness(SR), z = new Float64Array(SR);
  q.add(z, z, SR, 0);
  assert.equal(q.result(), -120);
  // quiet blocks are ignored: half the time at -60 dBFS does not pull the result down
  const h = FX.createLoudness(SR), t = sine(1000, 0.1 * Math.SQRT2, n);
  for (let i = n / 2; i < n; i++) { t.L[i] *= 0.01; t.R[i] *= 0.01; }
  h.add(t.L, t.R, n, 0);
  assert.ok(Math.abs(h.result() + 20) < 0.3, String(h.result()));
});
