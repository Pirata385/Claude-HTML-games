'use strict';
// Tests for HD.Instruments and the melodic catalog (DESIGN.md §3.7, §8, §11 C).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DSP = require('../js/dsp.js');
const I = require('../js/instruments.js');
const JS = path.join(__dirname, '..', 'js');
const SR = 44100;
const FILES = ['dsp.js', 'instruments.js', 'inst-synth.js', 'inst-guitar.js', 'drums.js'];

// §8 table: key, family, range, mode, maxVoices, GM program
const TABLE = [
  ['supersaw', 'synth', [48, 96], 'poly', 6, 81], ['sawLead', 'synth', [55, 96], 'mono', 1, 81],
  ['squareLead', 'synth', [55, 96], 'mono', 1, 80], ['pluck', 'synth', [48, 96], 'poly', 8, 84],
  ['padWarm', 'synth', [36, 88], 'poly', 6, 89], ['padAir', 'synth', [48, 96], 'poly', 6, 88],
  ['choirPad', 'vox', [43, 84], 'poly', 6, 52], ['strings', 'synth', [36, 96], 'poly', 8, 48],
  ['brass', 'synth', [48, 84], 'poly', 6, 61], ['epianoFM', 'keys', [36, 96], 'poly', 8, 4],
  ['piano', 'keys', [21, 108], 'poly', 10, 0], ['organ', 'keys', [36, 96], 'poly', 8, 16],
  ['bells', 'keys', [60, 108], 'poly', 8, 14], ['mallet', 'keys', [48, 96], 'poly', 8, 12],
  ['gtrClean', 'guitar', [40, 88], 'poly', 6, 27], ['gtrCrunch', 'guitar', [40, 88], 'poly', 6, 29],
  ['gtrDist', 'guitar', [35, 88], 'poly', 6, 30], ['gtrAcoustic', 'guitar', [40, 88], 'poly', 6, 25],
  ['bassFinger', 'bass', [28, 60], 'mono', 1, 33], ['bassPick', 'bass', [28, 60], 'mono', 1, 34],
  ['bass808', 'bass', [24, 55], 'legato', 1, 38], ['sub', 'bass', [24, 55], 'legato', 1, 38],
  ['reese', 'bass', [24, 55], 'legato', 1, 39], ['acid', 'bass', [36, 60], 'legato', 1, 87],
  ['synthBass', 'bass', [28, 60], 'mono', 1, 38], ['fmBass', 'bass', [28, 60], 'mono', 1, 39],
  ['cowbellPhonk', 'synth', [60, 96], 'poly', 4, 113], ['vocalChop', 'vox', [48, 84], 'mono', 1, 54],
  ['riser', 'fx', null, 'poly', 2, 98], ['downlifter', 'fx', null, 'poly', 2, 98], ['impact', 'fx', null, 'poly', 2, 118],
  ['noiseSweep', 'fx', null, 'poly', 2, 98], ['reverseCrash', 'fx', null, 'poly', 2, 119],
  ['vinyl', 'fx', null, 'poly', 1, 96], ['rain', 'fx', null, 'poly', 1, 96]
];
const MELODIC = TABLE.map((r) => r[0]);
const KITS = ['kit808', 'kit909', 'kitTrap', 'kitAcoustic', 'kitMetal', 'kitLofi', 'kitBreak', 'kitFunk', 'kitSynthwave'];
const isFx = (k) => I.get(k).family === 'fx';
const midMidi = (k) => (isFx(k) ? 60 : Math.round((I.get(k).range[0] + I.get(k).range[1]) / 2));
// pitched instruments whose waveform period is legitimately an octave lower (sub oscillator, 16' drawbar, FM 7:2)
const OCTAVE_OK = { sawLead: 1, organ: 1, bells: 1, vocalChop: 1 };   // vocalChop: formants favour harmonic 2
const UNPITCHED = { cowbellPhonk: 1 };

// ---------------------------------------------------------------------------------------------------
function rmsMax(x, win) {
  const W = Math.round(win * SR);
  let e = 0, best = 0;
  for (let i = 0; i < x.length; i++) {
    e += x[i] * x[i];
    if (i >= W) e -= x[i - W] * x[i - W];
    if (i >= W - 1 || i === x.length - 1) best = Math.max(best, e / Math.min(W, i + 1));
  }
  return Math.sqrt(best);
}
const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr0 = Math.cos(ang), wi0 = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
        const t = wr * wr0 - wi * wi0; wi = wr * wi0 + wi * wr0; wr = t;
      }
    }
  }
}
function yin(x, start, N, fmin, fmax) {
  const tMin = Math.floor(SR / fmax), tMax = Math.ceil(SR / fmin);
  const d = new Float64Array(tMax + 2), cm = new Float64Array(tMax + 2);
  for (let t = 1; t <= tMax + 1; t++) {
    let s = 0;
    for (let i = 0; i < N; i++) { const v = x[start + i] - x[start + i + t]; s += v * v; }
    d[t] = s;
  }
  let run = 0; cm[0] = 1;
  for (let t = 1; t <= tMax + 1; t++) { run += d[t]; cm[t] = d[t] * t / (run || 1); }
  let tau = -1;
  for (let t = Math.max(2, tMin); t <= tMax; t++) {
    if (cm[t] < 0.15) { while (t + 1 <= tMax && cm[t + 1] < cm[t]) t++; tau = t; break; }
  }
  if (tau < 0) { let b = 1e9; for (let t = Math.max(2, tMin); t <= tMax; t++) if (cm[t] < b) { b = cm[t]; tau = t; } }
  const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1], den = a - 2 * b + c;
  return SR / (tau + (den !== 0 ? 0.5 * (a - c) / den : 0));
}
const cents = (f, midi) => 1200 * Math.log2(f / (440 * Math.pow(2, (midi - 69) / 12)));
function centsErr(k, c) {
  if (OCTAVE_OK[k]) { const m = ((c % 1200) + 1800) % 1200 - 600; return Math.abs(m); }
  return Math.abs(c);
}
// Manual voice loop with arbitrary slicing; returns {L, R, endAge}
function runVoice(key, noteP, opts) {
  const o = opts || {};
  const def = I.get(key);
  const env = I.makeEnv(def, { params: o.params });
  const note = I.makeNote(def, noteP, env);
  const v = def.createVoice(env);
  v.start(note);
  const total = o.total;
  const L = new Float64Array(total), R = new Float64Array(total);
  let pos = 0, alive = true, endAge = -1, sliceI = 0, offDone = false;
  const slices = o.slices || [128];
  while (pos < total && alive) {
    let n = Math.min(slices[sliceI++ % slices.length], total - pos, 128);
    if (!offDone && note.gate > pos && note.gate < pos + n) n = note.gate - pos;
    if (!offDone && note.gate === pos) { v.noteOff(); offDone = true; }
    if (o.killAt !== undefined && pos === o.killAt) v.kill(o.killSamples);
    if (o.killAt !== undefined && o.killAt > pos && o.killAt < pos + n) n = o.killAt - pos;
    alive = v.process(L, R, pos, n);
    pos += n;
    if (!alive) endAge = pos;
  }
  return { L, R, endAge, note, def };
}

// ---------------------------------------------------------------------------------------------------
test('lint: instrument files use no forbidden APIs', () => {
  for (const f of FILES) {
    const code = fs.readFileSync(path.join(JS, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Math\.random|\bDate\b|performance\.now|gaussian/, f);
    assert.doesNotMatch(code, /Math\.(sin|cos|tan|exp|log|log2|log10|pow|tanh|atan|cbrt|hypot|expm1|log1p|sinh|cosh)\b/, f);
  }
});

test('registry: the whole §8 catalog is registered with the specified data', () => {
  for (const [key, family, range, mode, maxV, gm] of TABLE) {
    const d = I.get(key);
    assert.ok(d, 'missing ' + key);
    assert.equal(d.family, family, key);
    assert.equal(d.kind, 'melodic', key);
    assert.equal(d.voiceMode, mode, key);
    assert.equal(d.maxVoices, maxV, key);
    assert.equal(d.midiProgram, gm, key);
    if (range) assert.deepEqual(Array.from(d.range), range, key);
    assert.ok(Object.isFrozen(d) && Object.isFrozen(d.params) && Object.isFrozen(d.range), key + ' frozen');
    assert.equal(typeof d.createVoice, 'function');
    assert.ok(d.tailSec > 0 && typeof d.label === 'string');
    for (const n of Object.keys(d.params)) { const p = d.params[n]; assert.ok(p.min <= p.def && p.def <= p.max); }
  }
  for (const k of KITS) assert.equal(I.get(k).kind, 'drums', k);
  assert.equal(I.list().length, I.keys().length);
  assert.ok(I.keys().length >= MELODIC.length + KITS.length);
  const catKeys = I.CATALOG.map((c) => c.key);
  for (const k of MELODIC.concat(KITS)) assert.ok(catKeys.includes(k), 'CATALOG ' + k);
  for (const c of I.CATALOG) {
    const d = I.get(c.key);
    assert.ok(d, 'CATALOG entry registered: ' + c.key);
    assert.equal(d.midiProgram, c.midiProgram, c.key);
    assert.equal(d.family, c.family);
  }
  // glide-capable mono/legato instruments expose glideMs (engine reads params.glideMs)
  for (const k of ['sawLead', 'squareLead', 'bass808', 'sub', 'reese', 'acid', 'synthBass', 'fmBass', 'vocalChop']) {
    assert.equal(I.get(k).params.glideMs.def, 60, k);
  }
  assert.deepEqual(Object.keys(I.get('gtrDist').params).sort(), ['gain', 'scoop', 'tight', 'tone']);
  for (const p of ['decay', 'drive', 'dist']) assert.ok(I.get('bass808').params[p], p);
  assert.ok(I.get('reese').params.cutoff && I.get('vocalChop').params.formant && I.get('vocalChop').params.pitch);
});

test('registry: get/has/fallback and validation errors', () => {
  assert.equal(I.get('nope'), null);
  assert.equal(I.has('piano'), true);
  assert.equal(I.has('nope'), false);
  const fb = { drums: 'kit909', perc: 'kit808', bass: 'synthBass', pad: 'padWarm', chords: 'padWarm', fx: 'riser',
    texture: 'vinyl', lead: 'sawLead', counter: 'sawLead', arp: 'sawLead', vox: 'sawLead' };
  for (const r of Object.keys(fb)) { assert.equal(I.fallback(r), fb[r], r); assert.ok(I.has(I.fallback(r))); }
  const ok = { key: 'x_test', label: 'X', family: 'synth', kind: 'melodic', voiceMode: 'poly', range: [40, 80],
    maxVoices: 2, tailSec: 0.1, midiProgram: 0, params: {}, createVoice() { return null; } };
  assert.throws(() => I.register(Object.assign({}, ok, { key: 'piano' })), /duplicado/);
  assert.throws(() => I.register(Object.assign({}, ok, { family: 'xx' })), /Instruments\.register/);
  assert.throws(() => I.register(Object.assign({}, ok, { range: [80, 40] })), /range/);
  assert.throws(() => I.register(Object.assign({}, ok, { params: { a: { def: 5, min: 0, max: 1 } } })), /parâmetro/);
  assert.throws(() => I.register(Object.assign({}, ok, { createVoice: 3 })), /createVoice/);
  assert.throws(() => I.register(null), /Instruments\.register/);
  assert.throws(() => I.renderNote('nope', {}), /desconhecido/);
});

test('helpers: makeParams clamps, makeEnv / makeNote follow §3.7', () => {
  const d = I.get('bass808');
  const p = I.makeParams(d, { drive: 9, decay: -1, bogus: 3 });
  assert.equal(p.drive, 1); assert.equal(p.decay, d.params.decay.min); assert.equal(p.bogus, undefined);
  const env = I.makeEnv(d, { bpm: 140 });
  assert.equal(env.sr, 44100); assert.equal(env.block, 128); assert.equal(env.trackSeed, 1);
  assert.ok(Math.abs(env.beatSec - 60 / 140) < 1e-12);
  const n = I.makeNote(d, { midi: 36, index: 5, glideFrom: 31 }, env);
  assert.equal(n.seed, DSP.hash32(1, 5, 0));
  assert.equal(n.glideSamples, Math.round(0.06 * 44100));
  assert.equal(n.vel, 0.8);
});

test('every melodic instrument: starts at 0, no NaN/Inf, ends after gate + tailSec', () => {
  for (const k of MELODIC) {
    const def = I.get(k);
    const gate = Math.round(0.4 * SR);
    const total = gate + Math.ceil(def.tailSec * SR) + 4096;
    const r = runVoice(k, { midi: midMidi(k), vel: 0.9, gate }, { total });
    assert.equal(r.L[0], 0, k + ' first L');
    assert.equal(r.R[0], 0, k + ' first R');
    for (let i = 0; i < total; i++) assert.ok(Number.isFinite(r.L[i]) && Number.isFinite(r.R[i]), k + ' finite @' + i);
    assert.ok(r.endAge > 0 && r.endAge <= gate + Math.ceil(def.tailSec * SR) + 128, `${k} ended at ${r.endAge}`);
    // the last 2 ms before the voice ended are quiet (no cut-off click)
    let tailPk = 0;
    for (let i = r.endAge - 88; i < r.endAge; i++) tailPk = Math.max(tailPk, Math.abs(r.L[i]), Math.abs(r.R[i]));
    assert.ok(tailPk < 2e-3, `${k} tail peak ${tailPk}`);
  }
});

test('calibration: mid-range note at vel .8 -> about -18 dBFS RMS per channel (+-4 dB)', () => {
  for (const k of MELODIC) {
    const r = I.renderNote(k, { midi: midMidi(k), vel: 0.8, gate: Math.round((isFx(k) ? 2 : 1.5) * SR) });
    for (const ch of [r.left, r.right]) {
      const d = db(rmsMax(ch, 0.4));
      assert.ok(d > -22 && d < -14, `${k}: ${d.toFixed(1)} dBFS`);
    }
    let pk = 0;
    for (let i = 0; i < r.left.length; i++) pk = Math.max(pk, Math.abs(r.left[i]), Math.abs(r.right[i]));
    assert.ok(pk < 1, k + ' peak ' + pk);
  }
});

test('tuning: pitched instruments within +-10 cents (low, mid, high)', () => {
  for (const k of MELODIC) {
    if (isFx(k) || UNPITCHED[k]) continue;
    const d = I.get(k);
    const lo = d.range[0], hi = d.range[1];
    const notes = [Math.round(lo + (hi - lo) * 0.2), midMidi(k), Math.round(lo + (hi - lo) * 0.8)];
    for (const m of notes) {
      const r = I.renderNote(k, { midi: m, vel: 0.8, gate: SR });
      const start = k.startsWith('pad') || k === 'choirPad' || k === 'strings' ? Math.round(0.6 * SR) : Math.round(0.15 * SR);
      const f = yin(r.left, start, 4096, 20, 4500);
      const c = cents(f, m);
      assert.ok(centsErr(k, c) <= 10, `${k} midi ${m}: ${c.toFixed(1)} cents`);
    }
  }
});

test('cowbellPhonk: spectral components at f and 1.48 f', () => {
  const m = 76, f = 440 * Math.pow(2, (m - 69) / 12);
  const r = I.renderNote('cowbellPhonk', { midi: m, gate: SR });
  const N = 8192;
  const mag = (hz) => {
    let re = 0, im = 0;
    for (let i = 0; i < N; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); const a = 2 * Math.PI * hz * i / SR; re += r.left[i] * w * Math.cos(a); im += r.left[i] * w * Math.sin(a); }
    return Math.hypot(re, im);
  };
  const ref = mag(f * 1.23);
  assert.ok(mag(f) > 4 * ref && mag(1.48 * f) > 4 * ref);
});

test('velocity: louder with higher velocity (monotonic)', () => {
  for (const k of MELODIC) {
    if (k === 'vinyl' || k === 'rain') continue;
    const lv = [0.25, 0.55, 0.9].map((v) => rmsMax(I.renderNote(k, { midi: midMidi(k), vel: v, gate: SR }).left, 0.3));
    assert.ok(lv[0] < lv[1] && lv[1] < lv[2], `${k}: ${lv.map((x) => db(x).toFixed(1)).join(' ')}`);
  }
});

test('glide and legato: pitch reaches the target, no restart gap', () => {
  for (const k of ['bass808', 'sub', 'reese', 'acid', 'sawLead', 'synthBass', 'fmBass', 'squareLead']) {
    const d = I.get(k);
    const a = d.range[0] + 4, b = a + 7;
    const evs = [{ start: 0, gate: Math.round(0.5 * SR), midi: a, vel: 0.8 },
      { start: Math.round(0.45 * SR), gate: Math.round(0.6 * SR), midi: b, vel: 0.8, glide: true }];
    const r = I.renderSequence(k, evs, { params: { glideMs: 60 } });
    const f = yin(r.left, Math.round(0.8 * SR), 4096, 20, 3000);
    const c = cents(f, b);
    assert.ok(centsErr(k, c) <= 10, `${k} glide end ${c.toFixed(1)} cents`);
    // continuity around the legato point: no near-silent gap
    const s0 = Math.round(0.45 * SR);
    assert.ok(rmsMax(r.left.subarray(s0, s0 + 2205), 0.02) > 0.3 * rmsMax(r.left.subarray(s0 - 4410, s0), 0.02), k + ' gap');
  }
  // start() with glideFrom glides from that pitch
  const r = I.renderNote('sawLead', { midi: 72, glideFrom: 60, glideSamples: Math.round(0.3 * SR), gate: SR });
  const early = yin(r.left, Math.round(0.02 * SR), 2048, 50, 3000), late = yin(r.left, Math.round(0.6 * SR), 4096, 50, 3000);
  assert.ok(early < late * 0.9, 'starts lower');
});

test('bend: 808 dive reaches -12 semitones at the end of the gate', () => {
  const r = I.renderNote('bass808', { midi: 48, bend: -12, gate: SR, vel: 0.9 }, { params: { decay: 6 } });
  const s0 = Math.round(0.9 * SR) - 2048, tc = (s0 + 1024) / SR;      // window centre
  const f = yin(r.left, s0, 2048, 20, 1000);
  const c = cents(f, 48 - 12 * tc);
  assert.ok(Math.abs(c) < 25, 'dive ' + c.toFixed(0));
});

test('determinism and block/slice independence', () => {
  for (const k of MELODIC) {
    const total = Math.round(0.7 * SR);
    const note = { midi: midMidi(k), vel: 0.8, gate: Math.round(0.35 * SR) + 17, index: 3 };
    const a = runVoice(k, note, { total });
    const b = runVoice(k, note, { total, slices: [1, 5, 128, 31, 64, 77, 3, 128, 2] });
    for (let i = 0; i < total; i++) {
      if (a.L[i] !== b.L[i] || a.R[i] !== b.R[i]) assert.fail(`${k} differs at ${i}: ${a.L[i]} vs ${b.L[i]}`);
    }
  }
  const x = I.renderNote('supersaw', { midi: 60 }), y = I.renderNote('supersaw', { midi: 60 });
  assert.deepEqual(x.left, y.left);
  const z = I.renderNote('supersaw', { midi: 60, index: 1 });
  assert.notDeepEqual(x.left, z.left, 'seed changes the phases');
});

test('kill(round(.003 sr)): silent after 3 ms and process -> false', () => {
  const ks = Math.round(0.003 * SR);
  for (const k of MELODIC) {
    const killAt = Math.round(0.2 * SR);
    const total = killAt + ks + 2048;
    const r = runVoice(k, { midi: midMidi(k), vel: 0.9, gate: SR }, { total, killAt, killSamples: ks });
    assert.ok(r.endAge > 0 && r.endAge <= killAt + ks + 128, `${k} ended at ${r.endAge}`);
    for (let i = killAt + ks; i < total; i++) assert.equal(r.L[i], 0, `${k} not silent at ${i}`);
    // the fade is gradual: the first kill sample is not louder than the samples before it
    let before = 0;
    for (let i = killAt - 441; i < killAt; i++) before = Math.max(before, Math.abs(r.L[i]));
    for (let i = killAt; i < killAt + ks; i++) assert.ok(Math.abs(r.L[i]) <= before * 1.2 + 1e-9, k + ' fade');
  }
});

test('inserts: stable, zeros in -> exact zeros out after the tail', () => {
  for (const k of I.keys()) {
    const d = I.get(k);
    if (!d.createInsert) continue;
    const env = I.makeEnv(d, {});
    const ins = d.createInsert(env);
    assert.ok(typeof ins.process === 'function' && ins.tailSec >= 0, k);
    const Lb = new Float64Array(128), Rb = new Float64Array(128);
    const noise = DSP.makeNoise(9);
    for (let b = 0; b < 200; b++) {
      for (let i = 0; i < 128; i++) { Lb[i] = noise.next() * 0.9; Rb[i] = noise.next() * 0.9; }
      ins.process(Lb, Rb, 128);
      for (let i = 0; i < 128; i++) assert.ok(Number.isFinite(Lb[i]) && Math.abs(Lb[i]) < 4, k + ' bounded');
    }
    const tailBlocks = Math.ceil((ins.tailSec + 0.6) * SR / 128);
    for (let b = 0; b < tailBlocks; b++) { Lb.fill(0); Rb.fill(0); ins.process(Lb, Rb, 128); }
    Lb.fill(0); Rb.fill(0); ins.process(Lb, Rb, 128);
    for (let i = 0; i < 128; i++) assert.ok(Lb[i] === 0 && Rb[i] === 0, k + ' exact zeros');
  }
});

test('guitars: Karplus-Strong periods without clicks, palm mute is shorter and darker', () => {
  for (const k of ['gtrClean', 'gtrAcoustic', 'bassFinger', 'gtrDist']) {
    const d = I.get(k);
    const m = Math.round((d.range[0] + d.range[1]) / 2) - 5;
    const r = I.renderNote(k, { midi: m, vel: 0.9, gate: SR });
    // high-pass residual crest factor in 20 ms windows over 0.05..0.8 s: a click that returns every
    // period (bad excitation overlap) would make it spiky; a clean plucked string stays around 2..5
    const x = r.left, W = Math.round(0.02 * SR);
    let crest = 0;
    for (let s0 = Math.round(0.05 * SR); s0 + W < 0.8 * SR; s0 += W) {
      let pk = 0, e = 0;
      for (let i = s0; i < s0 + W; i++) { const h = x[i] - 2 * x[i - 1] + x[i - 2]; pk = Math.max(pk, Math.abs(h)); e += h * h; }
      crest = Math.max(crest, pk / Math.sqrt(e / W + 1e-30));
    }
    assert.ok(crest < 7, `${k} HF crest ${crest.toFixed(1)}`);
  }
  const open = I.renderNote('gtrClean', { midi: 52, vel: 0.9, gate: SR });
  const pm = I.renderNote('gtrClean', { midi: 52, vel: 0.9, gate: SR, pm: true });
  const late = (s) => rmsMax(s.left.subarray(Math.round(0.4 * SR), Math.round(0.7 * SR)), 0.1);
  assert.ok(late(pm) < 0.1 * late(open), 'palm mute decays faster');
});

test('aliasing: band-limited table oscillator keeps fold-back energy far below the signal', () => {
  const f = 3520, N = 16384;
  const t = DSP.getTable('saw', f, SR);
  const x = new Float64Array(N);
  let p = 0;
  const inc = f * 2048 / SR;
  for (let i = 0; i < N; i++) { const ip = p | 0; x[i] = t[ip] + (p - ip) * (t[ip + 1] - t[ip]); p += inc; if (p >= 2048) p -= 2048; }
  // FFT (Blackman-Harris) energy near harmonics vs everything else
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = 2 * Math.PI * i / N;
    re[i] = x[i] * (0.35875 - 0.48829 * Math.cos(a) + 0.14128 * Math.cos(2 * a) - 0.01168 * Math.cos(3 * a));
  }
  fft(re, im);
  let harm = 0, rest = 0;
  for (let bin = 2; bin < N / 2; bin++) {
    const hz = bin * SR / N, kH = Math.round(hz / f), e = re[bin] * re[bin] + im[bin] * im[bin];
    if (kH >= 1 && Math.abs(hz - kH * f) <= 12) harm += e; else rest += e;
  }
  assert.ok(10 * Math.log10(rest / harm) < -50, 'alias ratio ' + (10 * Math.log10(rest / harm)).toFixed(1) + ' dB');
});

// Cost is measured in a fresh Node process per instrument (best of several runs, retried up to 3 times):
// inside this long test process the JIT state and the other agents' load make timings meaningless.
const { execFileSync } = require('node:child_process');
const BENCH = `
const I = require(process.argv[1]); const k = process.argv[2]; const d = I.get(k); const env = I.makeEnv(d, {});
const DSP = require(process.argv[3]);
const m = d.kind === 'drums' ? 38 : d.family === 'fx' ? 60 : Math.round((d.range[0] + d.range[1]) / 2);
const nt = I.makeNote(d, { midi: m, gate: 1e9 }, env); const L = new Float64Array(128), R = new Float64Array(128);
const v = d.createVoice(env); let best = 1e9;
for (let r = 0; r < 8; r++) { v.start(nt); const t = process.hrtime.bigint();
  let n = 0; for (let b = 0; b < 250; b++) { if (!v.process(L, R, 0, 128)) break; n++; }
  const ns = Number(process.hrtime.bigint() - t) / Math.max(1, n * 128); if (r > 1) best = Math.min(best, ns); }
let ins = 0;
if (d.createInsert) { const x = d.createInsert(env); const nz = DSP.makeNoise(3); ins = 1e9;
  const NB = new Float64Array(2048); for (let i = 0; i < 2048; i++) NB[i] = nz.next() * 0.3;
  for (let r = 0; r < 6; r++) { const t = process.hrtime.bigint();
    for (let b = 0; b < 200; b++) { L.set(NB.subarray((b & 15) * 128, (b & 15) * 128 + 128)); R.set(L); x.process(L, R, 128); }
    const ns = Number(process.hrtime.bigint() - t) / (200 * 128); if (r > 1) ins = Math.min(ins, ns); } }
process.stdout.write(JSON.stringify({ voice: best, insert: ins }));`;
function bench(key) {
  const out = execFileSync(process.execPath, ['-e', BENCH, path.join(JS, 'instruments.js'), key, path.join(JS, 'dsp.js')],
    { encoding: 'utf8', timeout: 60000 });
  return JSON.parse(out);
}
test('cost per voice (and insert) within 2x the §3.7 budget', () => {
  const BUDGET = { light: 10, medium: 25, heavy: 60 };
  const fails = [];
  for (const k of MELODIC.concat(['kit909', 'kitAcoustic'])) {
    const d = I.get(k), budget = BUDGET[d.cost || 'medium'];
    let r = bench(k);
    // retry (machine load; node --test also runs the other test files concurrently)
    for (let t = 0; t < 3 && (r.voice > 2 * budget || r.insert > 80); t++) r = bench(k);
    if (r.voice > 2 * budget) fails.push(`${k}: ${r.voice.toFixed(1)} ns/sample (budget ${budget})`);
    if (r.insert > 80) fails.push(`${k} insert: ${r.insert.toFixed(1)} ns/sample (budget 40)`);
  }
  assert.deepEqual(fails, []);
});

test('renderNote harness: shape, seconds, insert applied', () => {
  const r = I.renderNote('organ', { midi: 60, gate: 4410 }, { seconds: 0.5 });
  assert.equal(r.sampleRate, 44100);
  assert.ok(r.left instanceof Float32Array && r.right instanceof Float32Array);
  assert.equal(r.left.length, 22050);
  // the Leslie insert makes the organ stereo
  let diff = 0;
  for (let i = 0; i < r.left.length; i++) diff += Math.abs(r.left[i] - r.right[i]);
  assert.ok(diff > 1);
  const s = I.renderNote('sub', { midi: 40 }, { sr: 22050 });
  assert.equal(s.sampleRate, 22050);
});

test('browser-style load (vm, no module): all files register into HD.Instruments', () => {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['rng.js'].concat(FILES)) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  const Ib = ctx.HD.Instruments;
  assert.ok(Ib && typeof Ib.renderNote === 'function');
  assert.deepEqual(Array.from(Ib.keys()), I.keys());
  const a = Ib.renderNote('epianoFM', { midi: 60 }), b = I.renderNote('epianoFM', { midi: 60 });
  assert.deepEqual(Array.from(a.left.subarray(0, 4000)), Array.from(b.left.subarray(0, 4000)));
});
