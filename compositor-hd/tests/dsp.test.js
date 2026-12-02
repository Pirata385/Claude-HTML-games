'use strict';
// Tests for HD.DSP (DESIGN.md §3.6, §11 C): deterministic math, levels, noise, filters, tables.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DSP = require('../js/dsp.js');
const { M } = DSP;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'dsp.js'), 'utf8');

function maxErr(f, g, xs, rel) {
  let worst = 0, at = 0;
  for (const x of xs) {
    const a = f(x), b = g(x);
    const e = rel ? Math.abs(a - b) / Math.max(Math.abs(b), 1e-300) : Math.abs(a - b);
    if (e > worst) { worst = e; at = x; }
  }
  return { worst, at };
}
function range(lo, hi, n) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(lo + (hi - lo) * i / n);
  return out;
}

test('lint: dsp.js uses no forbidden APIs', () => {
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /Math\.random|Date\b|performance\.now|gaussian/);
  assert.doesNotMatch(code, /Math\.(sin|cos|tan|exp|log|log2|log10|pow|tanh|atan|cbrt|hypot|expm1|log1p|sinh|cosh|asin|acos)\b/);
});

test('M.sin / M.cos match Math within 2e-9 (wide range)', () => {
  const xs = range(-50, 50, 20011).concat(range(-1e5, 1e5, 4001), [0, -0, Math.PI, Math.PI / 2, 1e-12, -1e-9]);
  for (const [name, f, g] of [['sin', M.sin, Math.sin], ['cos', M.cos, Math.cos]]) {
    const { worst, at } = maxErr(f, g, xs, false);
    assert.ok(worst <= 2e-9, `${name} err ${worst} at ${at}`);
  }
  assert.ok(Number.isNaN(M.sin(Infinity)) && Number.isNaN(M.cos(NaN)));
});

test('M.tan matches Math (away from poles)', () => {
  const xs = range(-1.5, 1.5, 3001);
  const { worst } = maxErr(M.tan, Math.tan, xs, true);
  assert.ok(worst <= 2e-9, 'tan rel err ' + worst);
});

test('M.exp2 / M.exp / M.pow match Math (relative 2e-9)', () => {
  const xs = range(-60, 60, 12007).concat([0, 1, -1, 0.5, 1023.5, -1060, 1e-9]);
  let r = maxErr(M.exp2, (x) => Math.pow(2, x), xs, true);
  assert.ok(r.worst <= 2e-9, 'exp2 ' + r.worst + ' @' + r.at);
  r = maxErr(M.exp, Math.exp, range(-40, 40, 8009), true);
  assert.ok(r.worst <= 2e-9, 'exp ' + r.worst + ' @' + r.at);
  assert.equal(M.exp2(0), 1);
  assert.equal(M.exp2(10), 1024);
  assert.equal(M.exp2(-3), 0.125);
  assert.equal(M.exp2(2000), Infinity);
  assert.equal(M.exp2(-2000), 0);
  for (const [a, b] of [[10, 0.3], [2, 10], [0.5, 3.7], [7.3, -2.2], [440, 1 / 12], [1e-3, 0.5], [-2, 3], [-2, 2]]) {
    const e = Math.abs(M.pow(a, b) - Math.pow(a, b)) / Math.abs(Math.pow(a, b));
    assert.ok(e <= 2e-9, `pow(${a},${b}) err ${e}`);
  }
  assert.equal(M.pow(5, 0), 1);
  assert.equal(M.pow(0, 2), 0);
  assert.ok(Number.isNaN(M.pow(-2, 0.5)));
});

test('M.log2 / M.log / M.log10 match Math (absolute 2e-9 or relative)', () => {
  const xs = [];
  for (let i = 0; i < 6000; i++) xs.push(Math.pow(10, -30 + 60 * i / 6000));
  xs.push(1, 2, 0.5, 1 + 1e-12, 1 - 1e-12, 5e-324, 1.7e308, Math.SQRT2, Math.SQRT1_2);
  for (const [name, f, g] of [['log2', M.log2, Math.log2], ['log', M.log, Math.log], ['log10', M.log10, Math.log10]]) {
    let worst = 0;
    for (const x of xs) {
      const a = f(x), b = g(x);
      const e = Math.abs(a - b) / Math.max(1, Math.abs(b));
      if (e > worst) worst = e;
    }
    assert.ok(worst <= 2e-9, name + ' err ' + worst);
  }
  assert.equal(M.log2(1024), 10);
  assert.equal(M.log2(0), -Infinity);
  assert.ok(Number.isNaN(M.log2(-1)));
});

test('M.tanh matches Math', () => {
  const { worst } = maxErr(M.tanh, Math.tanh, range(-25, 25, 10007).concat([1e-9, -1e-5, 0.009, 0.011]), false);
  assert.ok(worst <= 2e-9, 'tanh ' + worst);
  assert.equal(M.tanh(0), 0);
  assert.equal(M.tanh(100), 1);
});

test('M functions are bit-for-bit reproducible', () => {
  const xs = range(-10, 10, 997);
  for (const f of [M.sin, M.cos, M.exp2, M.tanh]) {
    const a = xs.map(f), b = xs.map(f);
    assert.deepEqual(a, b);
  }
  // Known exact anchors that do not depend on any engine.
  assert.equal(M.sin(0), 0);
  assert.equal(M.exp2(1), 2);
});

test('dbToGain / gainToDb', () => {
  assert.equal(DSP.dbToGain(0), 1);
  assert.ok(Math.abs(DSP.dbToGain(-6) - 0.501187) < 1e-6);
  assert.ok(Math.abs(DSP.dbToGain(20) - 10) < 1e-9);
  assert.equal(DSP.dbToGain(-Infinity), 0);
  assert.equal(DSP.gainToDb(0), -120);
  assert.equal(DSP.gainToDb(1e-9), -120);
  assert.ok(Math.abs(DSP.gainToDb(0.5) - (-6.0206)) < 1e-4);
  assert.ok(Math.abs(DSP.gainToDb(-0.5) - (-6.0206)) < 1e-4);
  for (let db = -100; db <= 24; db += 3.7) assert.ok(Math.abs(DSP.gainToDb(DSP.dbToGain(db)) - db) < 1e-9);
});

test('midiToHz: table and fractional', () => {
  assert.equal(DSP.midiToHz(69), 440);
  assert.ok(Math.abs(DSP.midiToHz(60) - 261.6255653) < 1e-6);
  assert.ok(Math.abs(DSP.midiToHz(81) - 880) < 1e-9);
  assert.ok(Math.abs(DSP.midiToHz(69.5) - 440 * Math.pow(2, 0.5 / 12)) < 1e-7);
  assert.equal(DSP.HZ.length, 128);
  assert.equal(DSP.midiToHz(60), DSP.HZ[60]);
  assert.ok(Math.abs(DSP.midiToHz(-12) - 440 * Math.pow(2, -81 / 12)) < 1e-9);
});

test('softClip, hardClip, velAmp, clamp', () => {
  assert.equal(DSP.softClip(0), 0);
  assert.equal(DSP.softClip(3), 1);
  assert.equal(DSP.softClip(-7), -1);
  assert.ok(Math.abs(DSP.softClip(1) - 28 / 36) < 1e-15);
  let prev = -2;
  for (let x = -4; x <= 4; x += 0.01) { const y = DSP.softClip(x); assert.ok(y >= prev - 1e-15); prev = y; }
  assert.equal(DSP.hardClip(2), 1);
  assert.equal(DSP.hardClip(-0.7, 0.5), -0.5);
  assert.equal(DSP.hardClip(0.3, 0.5), 0.3);
  assert.equal(DSP.velAmp(0), 0.15);
  assert.equal(DSP.velAmp(1), 1);
  assert.ok(Math.abs(DSP.velAmp(0.8) - (0.15 + 0.85 * Math.pow(0.8, 1.5))) < 1e-12);
  assert.equal(DSP.clamp(5, 0, 1), 1);
});

test('makeNoise: xorshift32, range, determinism, seed 0', () => {
  const a = DSP.makeNoise(12345), b = DSP.makeNoise(12345);
  let mn = 1, mx = -1, sum = 0, sq = 0;
  for (let i = 0; i < 100000; i++) {
    const x = a.next();
    assert.equal(x, b.next());
    if (x < mn) mn = x; if (x > mx) mx = x;
    sum += x; sq += x * x;
  }
  assert.ok(mn >= -1 && mx < 1);
  assert.ok(Math.abs(sum / 100000) < 0.01);
  assert.ok(Math.abs(sq / 100000 - 1 / 3) < 0.01);
  // reference xorshift32 13/17/5
  let s = 12345 | 0;
  const c = DSP.makeNoise(12345);
  for (let i = 0; i < 10; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; assert.equal(c.next(), s / 2147483648); }
  const z = DSP.makeNoise(0), g = DSP.makeNoise(0x9E3779B9);
  for (let i = 0; i < 10; i++) assert.equal(z.next(), g.next());
  const detached = DSP.makeNoise(7).next;
  assert.ok(Number.isFinite(detached()));
});

test('hash32: deterministic, uint32, sensitive to each argument', () => {
  const h = DSP.hash32(1, 2, 3);
  assert.equal(h, DSP.hash32(1, 2, 3));
  assert.ok(Number.isInteger(h) && h >= 0 && h < 4294967296);
  assert.notEqual(DSP.hash32(1, 2, 3), DSP.hash32(1, 2, 4));
  assert.notEqual(DSP.hash32(1, 2, 3), DSP.hash32(1, 3, 3));
  assert.notEqual(DSP.hash32(1, 2, 3), DSP.hash32(2, 2, 3));
  assert.equal(DSP.hash32(4294967295, 0, 0), DSP.hash32(-1, 0, 0));
  // low bits roughly uniform
  const counts = new Array(16).fill(0);
  for (let i = 0; i < 16000; i++) counts[DSP.hash32(77, i, 0) & 15]++;
  for (const c of counts) assert.ok(c > 850 && c < 1150, 'bucket ' + c);
});

test('biquad: RBJ responses', () => {
  const sr = 44100;
  const lp = DSP.biquad('lp', 1000, Math.SQRT1_2, 0, sr);
  assert.ok(Math.abs(DSP.biquadMag(lp, 1, sr) - 1) < 1e-6);
  assert.ok(Math.abs(DSP.gainToDb(DSP.biquadMag(lp, 1000, sr)) + 3.0103) < 0.01);
  assert.ok(DSP.biquadMag(lp, 10000, sr) < 0.02);
  const hp = DSP.biquad('hp', 200, Math.SQRT1_2, 0, sr);
  assert.ok(DSP.biquadMag(hp, 20, sr) < 0.02 && Math.abs(DSP.biquadMag(hp, 10000, sr) - 1) < 1e-3);
  const pk = DSP.biquad('peak', 2000, 1, 6, sr);
  assert.ok(Math.abs(DSP.gainToDb(DSP.biquadMag(pk, 2000, sr)) - 6) < 0.01);
  assert.ok(Math.abs(DSP.biquadMag(pk, 20, sr) - 1) < 0.01);
  const ls = DSP.biquad('lowshelf', 100, Math.SQRT1_2, -4, sr);
  assert.ok(Math.abs(DSP.gainToDb(DSP.biquadMag(ls, 10, sr)) + 4) < 0.05);
  assert.ok(Math.abs(DSP.gainToDb(DSP.biquadMag(ls, 10000, sr))) < 0.05);
  const hs = DSP.biquad('highshelf', 8000, Math.SQRT1_2, 3, sr);
  assert.ok(Math.abs(DSP.gainToDb(DSP.biquadMag(hs, 20000, sr)) - 3) < 0.1);
  const bp = DSP.biquad('bp', 1000, 2, 0, sr);
  assert.ok(Math.abs(DSP.biquadMag(bp, 1000, sr) - 1) < 1e-6);
  const nt = DSP.biquad('notch', 1000, 2, 0, sr);
  assert.ok(DSP.biquadMag(nt, 1000, sr) < 1e-6);
  const ap = DSP.biquad('allpass', 1000, 1, 0, sr);
  for (const f of [50, 1000, 9000]) assert.ok(Math.abs(DSP.biquadMag(ap, f, sr) - 1) < 1e-9);
  assert.throws(() => DSP.biquad('xx', 1000, 1, 0, sr), /DSP\.biquad/);
  // run a sine through the lp filter: steady state amplitude equals |H|
  const c = DSP.biquad('lp', 500, 0.7071, 0, sr);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, peak = 0;
  for (let n = 0; n < 20000; n++) {
    const x = M.sin(2 * Math.PI * 2000 * n / sr);
    const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    if (n > 10000) peak = Math.max(peak, Math.abs(y));
  }
  assert.ok(Math.abs(peak - DSP.biquadMag(c, 2000, sr)) < 2e-3);
});

test('onePoleCoef, timeCoef, svfCoef', () => {
  const sr = 44100;
  assert.ok(Math.abs(DSP.onePoleCoef(1000, sr) - (1 - Math.exp(-2 * Math.PI * 1000 / sr))) < 1e-12);
  assert.equal(DSP.onePoleCoef(0, sr), 0);
  assert.ok(Math.abs(DSP.timeCoef(0.01, sr) - (1 - Math.exp(-1 / (0.01 * sr)))) < 1e-12);
  assert.equal(DSP.timeCoef(0, sr), 1);
  const c = DSP.svfCoef(1000, 0.7071, sr);
  assert.ok(Math.abs(c.g - Math.tan(Math.PI * 1000 / sr)) < 1e-12);
  assert.ok(Math.abs(c.k - 1 / 0.7071) < 1e-12);
  const o = {};
  assert.equal(DSP.svfCoef(500, 2, sr, o), o);
  // SVF low-pass: unity at DC, -3 dB at fc for q = 0.7071
  function svfGain(f) {
    const cc = DSP.svfCoef(1000, Math.SQRT1_2, sr);
    let ic1 = 0, ic2 = 0, peak = 0;
    for (let n = 0; n < 30000; n++) {
      const x = M.sin(2 * Math.PI * f * n / sr);
      const v3 = x - ic2, v1 = cc.a1 * ic1 + cc.a2 * v3, v2 = ic2 + cc.a2 * ic1 + cc.a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      if (n > 15000) peak = Math.max(peak, Math.abs(v2));
    }
    return peak;
  }
  assert.ok(Math.abs(svfGain(20) - 1) < 2e-3);
  assert.ok(Math.abs(DSP.gainToDb(svfGain(1000)) + 3.01) < 0.05);
  assert.equal(DSP.FLUSH, 1e-20);
});

test('SIN table: one cycle + guard, exact quadrants', () => {
  assert.equal(DSP.SIN.length, 4097);
  assert.equal(DSP.SIN[0], 0);
  assert.equal(DSP.SIN[1024], 1);
  assert.equal(DSP.SIN[2048], 0);
  assert.equal(DSP.SIN[3072], -1);
  assert.equal(DSP.SIN[4096], 0);
  for (let i = 0; i < 4096; i += 7) assert.ok(Math.abs(DSP.SIN[i] - Math.sin(2 * Math.PI * i / 4096)) < 2e-9);
});

function dftMag(t, h) {
  const N = 2048;
  let re = 0, im = 0;
  for (let n = 0; n < N; n++) { const a = 2 * Math.PI * h * n / N; re += t[n] * Math.cos(a); im += t[n] * Math.sin(a); }
  return 2 * Math.sqrt(re * re + im * im) / N;
}

test('getTable: band-limited mip-maps per octave', () => {
  const sr = 44100;
  for (const shape of ['saw', 'square', 'tri', 'pulse25', 'pulse12']) {
    for (const hz of [30, 110, 440, 1000, 3000, 9000]) {
      const t = DSP.getTable(shape, hz, sr);
      assert.ok(t instanceof Float32Array && t.length === 2049);
      assert.equal(t[2048], t[0]);
      const H = DSP.harmonicCount(hz, sr);
      assert.ok(H * hz < 0.45 * sr || H === 1, `${shape} ${hz}: ${H} harmonics`);
      // no energy above H (check a few harmonics past the limit)
      for (let h = H + 1; h <= Math.min(H + 6, 1000); h++) assert.ok(dftMag(t, h) < 1e-5, `${shape} ${hz} h${h}`);
      let mean = 0;
      for (let n = 0; n < 2048; n++) mean += t[n];
      assert.ok(Math.abs(mean / 2048) < 1e-6, shape + ' DC');
    }
  }
  // same octave -> same (cached) table; fundamental amplitude follows the ideal shape
  assert.equal(DSP.getTable('saw', 440, sr), DSP.getTable('saw', 450, sr));
  assert.ok(Math.abs(dftMag(DSP.getTable('saw', 220, sr), 1) - 2 / Math.PI) < 1e-4);
  assert.ok(Math.abs(dftMag(DSP.getTable('square', 220, sr), 1) - 4 / Math.PI) < 1e-4);
  assert.ok(dftMag(DSP.getTable('square', 220, sr), 2) < 1e-6);
  assert.throws(() => DSP.getTable('noise', 440, sr), /DSP\.getTable/);
  // sample rate changes the harmonic count
  assert.ok(DSP.harmonicCount(1000, 22050) < DSP.harmonicCount(1000, 44100));
});

test('browser-style load (vm, no module) defines HD.DSP', () => {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'dsp.js' });
  assert.ok(ctx.HD && ctx.HD.DSP && typeof ctx.HD.DSP.M.sin === 'function');
  assert.equal(ctx.HD.DSP.M.sin(1.234), M.sin(1.234));
  assert.equal(ctx.HD.DSP.midiToHz(57), 220);
});

test('DSP object is frozen', () => {
  assert.ok(Object.isFrozen(DSP) && Object.isFrozen(DSP.M));
});
