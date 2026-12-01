'use strict';
// Tests for C16.Synth (js/synth.js). Run: cd compositor16 && node --test tests/synth.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Synth = require('../js/synth.js');

const SR = 32000;
const CONTRACT_KEYS = ['square50', 'square25', 'square12', 'sawlead', 'fmlead', 'brass', 'flute', 'strings', 'choir',
  'organ', 'epiano', 'bell', 'marimba', 'harp', 'guitar', 'pizzicato', 'pad', 'fmbass', 'synthbass', 'tribass',
  'acbass', 'kit', 'kitRock', 'kitSoft'];
const MELODIC = CONTRACT_KEYS.filter(k => !k.startsWith('kit'));
const BASSES = ['fmbass', 'synthbass', 'tribass', 'acbass'];

// ---------------------------------------------------------------------------------------------- fixtures
function makeSong(opts) {
  const bpm = opts.bpm || 120, tpb = 48;
  const channels = opts.channels.map((c, i) => Object.assign({
    id: 'ch' + i, name: 'Canal ' + i, role: 'lead', instrument: 'square50', volume: 1, pan: 0, echo: 0, notes: []
  }, c));
  let end = opts.totalTicks || 0;
  if (!end) for (const c of channels) for (const n of c.notes) end = Math.max(end, n.tick + n.dur);
  return {
    format: 'c16-song', version: 1, seed: 'teste', params: {}, title: 'Teste', style: 'overworld', tonic: 0,
    mode: 'ionian', keyName: 'C Maior', bpm, timeSig: [4, 4], ticksPerBeat: tpb, ticksPerBar: 192, swing: 0,
    totalTicks: end, durationSec: end / tpb * 60 / bpm, loop: opts.loop === undefined ? null : opts.loop,
    echo: opts.echo || { delayMs: 0, feedback: 0, mix: 0 }, sections: [], channels
  };
}
function one(instrument, notes, extra) {
  return makeSong(Object.assign({ channels: [{ instrument, role: BASSES.includes(instrument) ? 'bass' : 'lead', notes }] }, extra || {}));
}

// Dense multi-channel song (chords, 16th drums/arps): ~67 notes per bar.
function denseSong(bars, volScale) {
  const bar = 192, bpm = 120, vs = volScale || 1;
  const prog = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]];
  const scale = [0, 2, 4, 5, 7, 9, 11];
  let x = 987654321; const rnd = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
  const ch = (id, role, instrument, volume, pan, echo) => ({ id, name: id, role, instrument, volume: volume * vs, pan, echo, notes: [] });
  const L = ch('lead', 'lead', 'square25', 0.75, 0.1, 0.4), C = ch('counter', 'counter', 'fmlead', 0.55, -0.3, 0.3),
    H = ch('harmony', 'harmony', 'strings', 0.5, 0.2, 0.3), A = ch('arp', 'arp', 'square12', 0.4, -0.5, 0.5),
    B = ch('bass', 'bass', 'fmbass', 0.8, 0, 0), D = ch('drums', 'drums', 'kit', 0.7, 0, 0.1), P = ch('pad', 'pad', 'pad', 0.45, 0, 0.4);
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar, chord = prog[b % 4];
    for (let i = 0; i < 8;) {
      const long = rnd() < 0.2 && i < 6, deg = Math.floor(rnd() * 10);
      const n = { tick: t0 + i * 24, dur: long ? 72 : 24, midi: 72 + scale[deg % 7] + 12 * Math.floor(deg / 7), vel: 0.7 + 0.3 * rnd() };
      if (long) n.vibrato = 0.6;
      if (rnd() < 0.1) n.slide = -2;
      L.notes.push(n); i += long ? 3 : 1;
    }
    for (let i = 0; i < 4; i++) C.notes.push({ tick: t0 + i * 48, dur: 46, midi: 64 + chord[(i + b) % 4] % 12, vel: 0.8 });
    for (let h = 0; h < 2; h++) for (const o of chord) H.notes.push({ tick: t0 + h * 96, dur: 96, midi: 55 + (o % 12) + (o % 12 < 5 ? 12 : 0), vel: 0.75 });
    for (let i = 0; i < 16; i++) A.notes.push({ tick: t0 + i * 12, dur: 12, midi: 72 + chord[i % 4], vel: 0.7 });
    for (let i = 0; i < 8; i++) B.notes.push({ tick: t0 + i * 24, dur: 22, midi: 36 + chord[0] % 12 + (i % 4 === 3 ? 7 : 0), vel: 0.9 });
    for (let i = 0; i < 16; i++) {
      const t = t0 + i * 12;
      D.notes.push({ tick: t, dur: 6, midi: (i % 8 === 6) ? 46 : 42, vel: i % 2 ? 0.55 : 0.8 });
      if (i % 8 === 0 || i === 10) D.notes.push({ tick: t, dur: 6, midi: 36, vel: 1 });
      if (i % 8 === 4) D.notes.push({ tick: t, dur: 6, midi: 38, vel: 0.95 });
    }
    if (b % 8 === 0) D.notes.push({ tick: t0, dur: 6, midi: 49, vel: 0.9 });
    if (b % 8 === 7) for (const [k, m] of [[0, 50], [1, 48], [2, 45], [3, 41]]) D.notes.push({ tick: t0 + 96 + k * 24, dur: 6, midi: m, vel: 0.85 });
    for (const o of chord.slice(0, 3)) P.notes.push({ tick: t0, dur: bar, midi: 48 + o, vel: 0.7 });
  }
  const channels = [L, C, H, A, B, D, P];
  for (const c of channels) c.notes.sort((a, b) => a.tick - b.tick);
  const s = makeSong({ channels, totalTicks: bars * bar, bpm, loop: { startTick: bar * 2, endTick: bars * bar },
    echo: { delayMs: 160, feedback: 0.4, mix: 0.3 } });
  return s;
}

// ---------------------------------------------------------------------------------------------- analysis helpers
function mono(r) { const m = new Float64Array(r.length); for (let i = 0; i < r.length; i++) m[i] = r.left[i] + r.right[i]; return m; }
function rms(a, s = 0, e = a.length) { let x = 0; for (let i = s; i < e; i++) x += a[i] * a[i]; return Math.sqrt(x / Math.max(1, e - s)); }
function stereoRms(r) { let x = 0; for (let i = 0; i < r.length; i++) x += (r.left[i] ** 2 + r.right[i] ** 2) / 2; return Math.sqrt(x / r.length); }
function db(x) { return 20 * Math.log10(x); }
function cents(f, ref) { return 1200 * Math.log2(f / ref); }
// Fundamental by normalized autocorrelation (first peak >= 85% of max) with parabolic refinement.
function pitch(a, s, e, fmin = 40, fmax = 2000) {
  const N = e - s; let m = 0; for (let i = s; i < e; i++) m += a[i]; m /= N;
  const y = new Float64Array(N); for (let i = 0; i < N; i++) y[i] = a[s + i] - m;
  const lmin = Math.floor(SR / fmax), lmax = Math.ceil(SR / fmin), r = new Float64Array(lmax + 2);
  for (let L = lmin; L <= lmax + 1; L++) {
    let acc = 0, e1 = 0, e2 = 0;
    for (let i = 0; i + L < N; i++) { acc += y[i] * y[i + L]; e1 += y[i] * y[i]; e2 += y[i + L] * y[i + L]; }
    r[L] = acc / Math.sqrt(e1 * e2 + 1e-30);
  }
  let mx = 0; for (let L = lmin; L <= lmax; L++) mx = Math.max(mx, r[L]);
  for (let L = lmin + 1; L <= lmax; L++) {
    if (r[L] > 0.85 * mx && r[L] >= r[L - 1] && r[L] >= r[L + 1]) {
      const d = 0.5 * (r[L - 1] - r[L + 1]) / (r[L - 1] - 2 * r[L] + r[L + 1]);
      return SR / (L + d);
    }
  }
  return NaN;
}
function powerSpectrum(a, s, N) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (a[s + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a0 = i + k, b0 = a0 + len / 2;
        const br = re[b0] * cr - im[b0] * ci, bi = re[b0] * ci + im[b0] * cr;
        re[b0] = re[a0] - br; im[b0] = im[a0] - bi; re[a0] += br; im[a0] += bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  const p = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i];
  return p;
}
function centroid(a, s, N) {
  const p = powerSpectrum(a, s, N); let num = 0, den = 0;
  for (let i = 1; i < p.length; i++) { num += i * SR / N * p[i]; den += p[i]; }
  return num / den;
}
function identical(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a.left[i], b.left[i]) || !Object.is(a.right[i], b.right[i])) return false;
  return true;
}

// ---------------------------------------------------------------------------------------------- API
test('API surface matches the contract', () => {
  assert.equal(Synth.SAMPLE_RATE, 32000);
  for (const f of ['renderSync', 'render', 'toWAV', 'tickToSec']) assert.equal(typeof Synth[f], 'function', f);
  assert.deepEqual(Object.keys(Synth.INSTRUMENTS).sort(), CONTRACT_KEYS.slice().sort());
  for (const k of CONTRACT_KEYS) {
    const i = Synth.INSTRUMENTS[k];
    assert.equal(typeof i.label, 'string'); assert.ok(i.label.length > 2, k);
    assert.equal(typeof i.family, 'string'); assert.ok(i.family.length > 0, k);
  }
  assert.equal(Synth.INSTRUMENTS.square50.label, 'Pulso 50%');
  assert.equal(Synth.INSTRUMENTS.strings.label, 'Cordas');
  assert.equal(Synth.INSTRUMENTS.fmbass.label, 'Baixo FM');
  assert.equal(Synth.INSTRUMENTS.kitRock.label, 'Bateria Rock');
  assert.equal(new Set(CONTRACT_KEYS.map(k => Synth.INSTRUMENTS[k].label)).size, CONTRACT_KEYS.length, 'labels unique');
});

test('tickToSec', () => {
  assert.equal(Synth.tickToSec({ bpm: 120, ticksPerBeat: 48 }, 48), 0.5);
  assert.equal(Synth.tickToSec({ bpm: 90, ticksPerBeat: 48 }, 192), 192 / 48 * 60 / 90);
  assert.equal(Synth.tickToSec({ bpm: 120, ticksPerBeat: 48 }, 0), 0);
});

test('RenderResult shape, length, loop points and sample-rate option', () => {
  // 120 bpm, 48 ticks per quarter: 96 ticks = 1 s
  const s = one('square50', [{ tick: 0, dur: 96, midi: 69, vel: 1 }], { totalTicks: 96, loop: { startTick: 24, endTick: 96 } });
  const r = Synth.renderSync(s, { tailSec: 0.5 });
  assert.equal(r.sampleRate, SR);
  assert.equal(r.length, Math.ceil((1 + 0.5) * SR));
  assert.ok(r.left instanceof Float32Array && r.right instanceof Float32Array);
  assert.equal(r.left.length, r.length); assert.equal(r.right.length, r.length);
  assert.equal(r.durationSec, r.length / SR);
  assert.equal(r.loopStartSample, 0.25 * SR); assert.equal(r.loopEndSample, SR);
  let pk = 0; for (let i = 0; i < r.length; i++) pk = Math.max(pk, Math.abs(r.left[i]), Math.abs(r.right[i]));
  assert.equal(r.peak, pk); assert.ok(pk > 0.05);
  const d = Synth.renderSync(one('square50', [{ tick: 0, dur: 96, midi: 69, vel: 1 }]));
  assert.equal(d.length, 3 * SR, 'default tail 2 s');
  assert.equal(d.loopStartSample, null); assert.equal(d.loopEndSample, null);
  const r44 = Synth.renderSync(s, { sampleRate: 44100, tailSec: 0 });
  assert.equal(r44.loopStartSample, 11025);
  assert.equal(r44.sampleRate, 44100); assert.equal(r44.length, 44100);
  const f = pitch(mono(r44).map(x => x), 0.2 * 44100 | 0, 0.2 * 44100 + 8000 | 0);
  assert.ok(Math.abs(cents(f * 44100 / SR, 440)) < 3, 'pitch at 44.1 kHz: ' + f);
});

test('output is quantized to 16-bit steps and within [-1, 1]', () => {
  const r = Synth.renderSync(denseSong(2));
  for (let i = 0; i < r.length; i += 7) {
    for (const x of [r.left[i], r.right[i]]) {
      assert.ok(x >= -1 && x <= 1);
      const k = x * 32767;
      assert.ok(Math.abs(k - Math.round(k)) < 1e-3, 'off grid ' + x);
    }
  }
});

// ---------------------------------------------------------------------------------------------- determinism
test('determinism: identical input gives identical samples, independent of chunk size', () => {
  const s = denseSong(3);
  const a = Synth.renderSync(s), b = Synth.renderSync(JSON.parse(JSON.stringify(s)));
  assert.ok(identical(a, b), 'two renders');
  assert.ok(identical(a, Synth.renderSync(s, { _chunkSamples: 1024 })), 'small chunks');
  assert.ok(identical(a, Synth.renderSync(s, { _chunkSamples: 32 * 777 })), 'odd chunks');
});

test('render() resolves to the same samples as renderSync, reports progress and yields', async () => {
  const s = denseSong(3);
  const ref = Synth.renderSync(s);
  const prog = [];
  let ticks = 0; const iv = setInterval(() => ticks++, 0);
  const r = await Synth.render(s, { onProgress: p => prog.push(p) });
  clearInterval(iv);
  assert.ok(identical(ref, r));
  assert.ok(prog.length >= 3, 'several progress callbacks');
  for (let i = 1; i < prog.length; i++) assert.ok(prog[i] >= prog[i - 1]);
  assert.equal(prog[prog.length - 1], 1);
  assert.ok(ticks > 0, 'event loop ran during render');
});

test('render() rejects with Error("cancelled") when cancelled', async () => {
  const cancel = { cancelled: false };
  const p = Synth.render(denseSong(8), { cancel, onProgress: f => { if (f > 0.2) cancel.cancelled = true; } });
  await assert.rejects(p, err => err instanceof Error && err.message === 'cancelled');
  const pre = { cancelled: true };
  await assert.rejects(Synth.render(denseSong(1), { cancel: pre }), /cancelled/);
});

// ---------------------------------------------------------------------------------------------- tuning
test('pitch accuracy: A4 on melodic instruments, A2 on basses (autocorrelation)', () => {
  for (const inst of MELODIC) {
    if (inst === 'bell') continue;      // inharmonic partials: checked by FFT below
    const bass = BASSES.includes(inst), midi = bass ? 45 : 69, target = bass ? 110 : 440;
    const r = Synth.renderSync(one(inst, [{ tick: 0, dur: 144, midi, vel: 1 }]), { tailSec: 0 });
    const f = pitch(mono(r), 0.3 * SR | 0, 0.8 * SR | 0, bass ? 40 : 100);
    assert.ok(Math.abs(cents(f, target)) < 5, inst + ' measured ' + f.toFixed(2) + ' Hz');
  }
});

test('pitch accuracy: bell fundamental (FFT peak) and plucked strings across octaves', () => {
  const r = Synth.renderSync(one('bell', [{ tick: 0, dur: 144, midi: 69, vel: 1 }]), { tailSec: 0 });
  const N = 16384, p = powerSpectrum(mono(r), 1000, N);
  const lo = Math.floor(400 * N / SR), hi = Math.ceil(480 * N / SR); let k = lo;
  for (let i = lo; i <= hi; i++) if (p[i] > p[k]) k = i;
  const a = Math.log(p[k - 1]), b = Math.log(p[k]), c = Math.log(p[k + 1]);
  const f = (k + 0.5 * (a - c) / (a - 2 * b + c)) * SR / N;
  assert.ok(Math.abs(cents(f, 440)) < 5, 'bell ' + f);
  for (const inst of ['harp', 'pizzicato', 'acbass']) {
    for (const midi of inst === 'acbass' ? [33, 57] : [57, 81]) {
      const t = 440 * Math.pow(2, (midi - 69) / 12);
      const rr = Synth.renderSync(one(inst, [{ tick: 0, dur: 96, midi, vel: 1 }]), { tailSec: 0 });
      const ff = pitch(mono(rr), 0.1 * SR | 0, 0.4 * SR | 0, 40);
      assert.ok(Math.abs(cents(ff, t)) < 5, inst + ' ' + midi + ' measured ' + ff);
    }
  }
});

// ---------------------------------------------------------------------------------------------- loudness
test('loudness balance: every melodic instrument within ±6 dB of the median', () => {
  const lv = {};
  for (const inst of MELODIC) {
    const base = BASSES.includes(inst) ? 36 : 60;
    const half = [0, 4, 7, 12].map((o, i) => ({ tick: i * 96, dur: 96, midi: base + o, vel: 1 }));
    const eighth = [0, 4, 7, 12, 7, 4, 0, 7, 0, 4, 7, 12, 7, 4, 0, 7].map((o, i) => ({ tick: i * 24, dur: 24, midi: base + o, vel: 1 }));
    const a = db(stereoRms(Synth.renderSync(one(inst, half), { tailSec: 0 })));
    const b = db(stereoRms(Synth.renderSync(one(inst, eighth), { tailSec: 0 })));
    lv[inst] = (a + b) / 2;
  }
  const sorted = Object.values(lv).sort((x, y) => x - y), med = sorted[sorted.length >> 1];
  for (const k of MELODIC) assert.ok(Math.abs(lv[k] - med) <= 6, k + ' ' + lv[k].toFixed(1) + ' dB vs median ' + med.toFixed(1));
  assert.ok(med > -26 && med < -14, 'sensible absolute level ' + med);
});

test('velocity scales the level', () => {
  const loud = Synth.renderSync(one('square50', [{ tick: 0, dur: 96, midi: 69, vel: 1 }]), { tailSec: 0 });
  const soft = Synth.renderSync(one('square50', [{ tick: 0, dur: 96, midi: 69, vel: 0.5 }]), { tailSec: 0 });
  const d = db(rms(soft.left) / rms(loud.left));
  assert.ok(d < -4 && d > -8, 'vel 0.5 -> ' + d.toFixed(2) + ' dB');
});

// ---------------------------------------------------------------------------------------------- clicks / DC
test('no clicks: monophonic voice stealing and note onsets are smooth', () => {
  const maxDelta = r => { let m = 0; for (let i = 1; i < r.length; i++) m = Math.max(m, Math.abs(r.left[i] - r.left[i - 1]), Math.abs(r.right[i] - r.right[i - 1])); return m; };
  for (const inst of MELODIC) {
    const bass = BASSES.includes(inst), base = bass ? 40 : 64;
    const rapid = []; for (let i = 0; i < 24; i++) rapid.push({ tick: i * 12, dur: 12, midi: base + (i % 3) * 2, vel: 1 });
    const r1 = Synth.renderSync(one(inst, rapid), { tailSec: 0.3 });
    const r2 = Synth.renderSync(one(inst, [{ tick: 0, dur: 384, midi: base + 4, vel: 1 }]), { tailSec: 0.3 });
    const ratio = maxDelta(r1) / maxDelta(r2);
    assert.ok(ratio < 2, inst + ' steal/sustain derivative ratio ' + ratio.toFixed(2));
    assert.ok(Math.abs(r2.left[0]) < 0.05 * r2.peak && Math.abs(r2.left[1]) < 0.1 * r2.peak, inst + ' onset');
  }
});

test('no DC offset on a dense mix', () => {
  const r = Synth.renderSync(denseSong(8));
  let ml = 0, mr = 0; for (let i = 0; i < r.length; i++) { ml += r.left[i]; mr += r.right[i]; }
  ml /= r.length; mr /= r.length;
  assert.ok(Math.abs(ml) < 1e-3 && Math.abs(mr) < 1e-3, 'mean ' + ml + ' ' + mr);
  assert.ok(rms(r.left) > 0.05);
});

// ---------------------------------------------------------------------------------------------- drums
test('drums: distinct spectra (kick << snare << closed hat), toms ascend, all kits', () => {
  const hit = (kit, midi) => mono(Synth.renderSync(makeSong({ channels: [{ instrument: kit, role: 'drums', notes: [{ tick: 0, dur: 6, midi, vel: 1 }] }], totalTicks: 96 }), { tailSec: 0.3 }));
  for (const kit of ['kit', 'kitRock', 'kitSoft']) {
    const ck = centroid(hit(kit, 36), 0, 4096), cs = centroid(hit(kit, 38), 0, 4096), ch = centroid(hit(kit, 42), 0, 4096);
    assert.ok(ck * 4 < cs && cs * 2 < ch, kit + ' centroids ' + [ck, cs, ch].map(Math.round));
    const toms = [41, 45, 48, 50].map(m => centroid(hit(kit, m), 0, 4096));
    for (let i = 1; i < toms.length; i++) assert.ok(toms[i] > toms[i - 1], kit + ' toms ' + toms.map(Math.round));
    for (const m of [37, 39, 44, 46, 49, 51, 54, 56, 35, 40, 60, 75, 0, 127]) assert.ok(rms(hit(kit, m)) > 1e-3, kit + ' ' + m + ' audible');
  }
});

test('drums: closed hat chokes the open hat; same input same hit', () => {
  const s1 = makeSong({ channels: [{ instrument: 'kit', role: 'drums', notes: [{ tick: 0, dur: 6, midi: 46, vel: 1 }] }], totalTicks: 96 });
  const s2 = makeSong({ channels: [{ instrument: 'kit', role: 'drums', notes: [{ tick: 0, dur: 6, midi: 46, vel: 1 }, { tick: 24, dur: 6, midi: 42, vel: 0.01 }] }], totalTicks: 96 });
  const a = Synth.renderSync(s1, { tailSec: 0.5 }), b = Synth.renderSync(s2, { tailSec: 0.5 });
  const s0 = Math.round(0.26 * SR), e0 = s0 + 3200;
  assert.ok(db(rms(b.left, s0, e0)) < db(rms(a.left, s0, e0)) - 20, 'choke');
});

// ---------------------------------------------------------------------------------------------- echo / mixing
test('echo: delayed copies at delayMs with feedback; no echo without send', () => {
  const mk = send => makeSong({ channels: [{ instrument: 'marimba', echo: send, notes: [{ tick: 0, dur: 6, midi: 72, vel: 1 }] }], totalTicks: 192, echo: { delayMs: 160, feedback: 0.3, mix: 0.5 } });
  const dry = Synth.renderSync(mk(0)), wet = Synth.renderSync(mk(1));
  const noEcho = Synth.renderSync(makeSong({ channels: [{ instrument: 'marimba', notes: [{ tick: 0, dur: 6, midi: 72, vel: 1 }] }], totalTicks: 192 }));
  assert.ok(identical(dry, noEcho), 'send 0 == no echo');
  const diff = new Float64Array(wet.length); for (let i = 0; i < wet.length; i++) diff[i] = wet.left[i] - dry.left[i];
  const N = Math.round(0.1 * SR);
  const xc = (from, to) => { let best = 0, bl = 0; for (let lag = from; lag < to; lag++) { let acc = 0; for (let i = 0; i < N; i++) acc += dry.left[i] * diff[i + lag]; if (acc > best) { best = acc; bl = lag; } } return [bl, best]; };
  const [l1, v1] = xc(0, 0.25 * SR), [l2, v2] = xc(0.25 * SR, 0.4 * SR);
  assert.ok(Math.abs(l1 / SR * 1000 - 160) < 1, 'first echo at ' + l1 / SR * 1000);
  assert.ok(Math.abs(l2 / SR * 1000 - 320) < 1.5, 'second echo at ' + l2 / SR * 1000);
  assert.ok(v2 / v1 > 0.15 && v2 / v1 < 0.5, 'feedback ratio ' + v2 / v1);
});

test('mutes remove exactly that channel (linear, no mute-dependent normalization)', () => {
  const s = denseSong(4, 0.5);
  const full = Synth.renderSync(s), muted = Synth.renderSync(s, { mutes: { arp: true } });
  const others = {}; for (const c of s.channels) if (c.id !== 'arp') others[c.id] = true;
  const solo = Synth.renderSync(s, { mutes: others });
  assert.ok(full.peak < 0.8, 'limiter idle at this level: ' + full.peak);
  let md = 0;
  for (let i = 0; i < full.length; i++) md = Math.max(md, Math.abs(full.left[i] - muted.left[i] - solo.left[i]), Math.abs(full.right[i] - muted.right[i] - solo.right[i]));
  assert.ok(md * 32767 <= 2.01, 'max deviation ' + (md * 32767).toFixed(2) + ' LSB');
  assert.ok(rms(solo.left) > 1e-3);
  const all = {}; for (const c of s.channels) all[c.id] = true;
  assert.equal(Synth.renderSync(s, { mutes: all }).peak, 0);
});

test('constant-power pan and per-channel volume', () => {
  const r = p => Synth.renderSync(makeSong({ channels: [{ instrument: 'organ', pan: p, notes: [{ tick: 0, dur: 96, midi: 60, vel: 1 }] }] }), { tailSec: 0 });
  const c = r(0), L = r(-1);
  assert.ok(Math.abs(db(rms(c.left) / rms(c.right))) < 0.01);
  assert.ok(rms(L.right) < 1e-4 && Math.abs(db(rms(L.left) / rms(c.left)) - 3.01) < 0.1, 'hard left = +3 dB in left');
  const half = Synth.renderSync(makeSong({ channels: [{ instrument: 'organ', volume: 0.5, notes: [{ tick: 0, dur: 96, midi: 60, vel: 1 }] }] }), { tailSec: 0 });
  assert.ok(Math.abs(db(rms(half.left) / rms(c.left)) + 6.02) < 0.1);
});

test('limiter: extreme load stays within [-1, 1]; normal levels are untouched', () => {
  const ch = [];
  const inst = ['sawlead', 'strings', 'organ', 'guitar', 'fmlead', 'pad', 'brass', 'square12'];
  for (let c = 0; c < 8; c++) {
    const notes = []; for (let b = 0; b < 3; b++) for (const o of [0, 4, 7, 12]) notes.push({ tick: b * 96, dur: 96, midi: 48 + o + c, vel: 1 });
    ch.push({ id: 'c' + c, instrument: inst[c], role: 'harmony', volume: 1, notes });
  }
  const r = Synth.renderSync(makeSong({ channels: ch }), { tailSec: 0.2 });
  for (let i = 0; i < r.length; i++) assert.ok(Math.abs(r.left[i]) <= 1 && Math.abs(r.right[i]) <= 1);
  assert.ok(r.peak > 0.8, 'limiter engaged');
  // one instrument at normal level: output == linear (scaled) version within quantization
  const a = Synth.renderSync(one('square50', [{ tick: 0, dur: 96, midi: 69, vel: 1 }]), { tailSec: 0 });
  const b = Synth.renderSync(makeSong({ channels: [{ instrument: 'square50', volume: 0.5, notes: [{ tick: 0, dur: 96, midi: 69, vel: 1 }] }] }), { tailSec: 0 });
  let md = 0; for (let i = 0; i < a.length; i++) md = Math.max(md, Math.abs(a.left[i] * 0.5 - b.left[i]));
  assert.ok(md * 32767 <= 1.01, 'linear below threshold');
});

test('aliasing: high pulse leads keep non-harmonic energy very low', () => {
  for (const [inst, midi] of [['square12', 96], ['square25', 100], ['square50', 103], ['tribass', 84]]) {
    const r = Synth.renderSync(one(inst, [{ tick: 0, dur: 192, midi, vel: 1 }]), { tailSec: 0 });
    const N = 16384, p = powerSpectrum(mono(r), 8000, N), f0 = 440 * Math.pow(2, (midi - 69) / 12);
    let harm = 0, non = 0;
    for (let i = 2; i < p.length; i++) {
      const h = i * SR / N / f0;
      if (Math.abs(h - Math.round(h)) * f0 < 40 && Math.round(h) >= 1) harm += p[i]; else non += p[i];
    }
    const d = 10 * Math.log10(non / (harm + non));
    assert.ok(d < -50, inst + ' ' + midi + ' non-harmonic ' + d.toFixed(1) + ' dB');
  }
});

// ---------------------------------------------------------------------------------------------- note features
test('note features: slide, vibrato and arpeggio', () => {
  const sl = Synth.renderSync(one('flute', [{ tick: 0, dur: 96, midi: 69, vel: 1, slide: 3 }]), { tailSec: 0 });
  const f0 = pitch(sl.left, 0, 320, 200), fEnd = pitch(sl.left, 0.1 * SR | 0, 0.1 * SR + 640 | 0, 200);
  assert.ok(cents(f0, 440) > 200, 'slide starts ~3 semitones up: ' + cents(f0, 440));
  assert.ok(Math.abs(cents(fEnd, 440)) < 3, 'slide settles by 100 ms');
  const vb = Synth.renderSync(one('flute', [{ tick: 0, dur: 192, midi: 69, vel: 1, vibrato: 1 }]), { tailSec: 0 });
  let mn = 1e9, mx = -1e9;
  for (let t = 0.5; t < 1.2; t += 0.01) { const c = cents(pitch(vb.left, t * SR | 0, t * SR + 384 | 0, 200), 440); mn = Math.min(mn, c); mx = Math.max(mx, c); }
  assert.ok(mx > 30 && mx < 50 && mn < -30 && mn > -50, 'vibrato depth ' + mn.toFixed(1) + '..' + mx.toFixed(1));
  const early = cents(pitch(vb.left, 0.05 * SR | 0, 0.05 * SR + 1600 | 0, 200), 440);
  assert.ok(Math.abs(early) < 3, 'vibrato onset is delayed');
  const ar = Synth.renderSync(makeSong({ channels: [{ instrument: 'square50', role: 'arp', notes: [{ tick: 0, dur: 96, midi: 69, vel: 1, arp: [0, 4, 7] }] }] }), { tailSec: 0 });
  const seen = new Set();
  for (let t = 0.002; t < 0.2; t += 0.005) { const c = Math.round(cents(pitch(ar.left, t * SR | 0, t * SR + 100 | 0, 200), 440) / 100); seen.add(c); }
  for (const s of [0, 4, 7]) assert.ok(seen.has(s), 'arp step ' + s + ' in ' + [...seen]);
});

// ---------------------------------------------------------------------------------------------- robustness
test('robustness: bad values, unknown instrument (warns once), empty channels, no loop/echo', () => {
  const warns = [], orig = console.warn; console.warn = m => warns.push(String(m));
  try {
    const s = makeSong({ channels: [
      { instrument: 'naoExiste', role: 'lead', notes: [{ tick: 0, dur: 48, midi: 200, vel: 2 }, { tick: 10, dur: 0, midi: 60, vel: 1 },
        { tick: -5, dur: 10, midi: 60 }, { tick: 20, dur: 30, midi: NaN }, { tick: 30, dur: 40, midi: 5, vel: 0.5, arp: [0, 'x', 99], slide: 999, vibrato: 7 },
        { tick: 9999, dur: 10, midi: 60, vel: 1 }, null] },
      { instrument: 'naoExiste', role: 'counter', notes: [{ tick: 0, dur: 48, midi: 60, vel: 1 }] },
      { instrument: 'square50', role: 'pad', notes: [] },
      { instrument: 'kit', role: 'drums', notes: [{ tick: 0, dur: 1, midi: 0, vel: 1 }, { tick: 12, dur: 1, midi: 127, vel: 1 }] },
      { id: 'semNotas' }
    ], totalTicks: 192 });
    delete s.echo; s.loop = null;
    const r = Synth.renderSync(s, { tailSec: 0.5 });
    assert.equal(r.length, 2.5 * SR);
    const s2 = structuredClone(s); s2.channels[0].notes.splice(5, 1);   // drop the note beyond totalTicks
    assert.ok(identical(r, Synth.renderSync(s2, { tailSec: 0.5 })), 'notes beyond totalTicks are ignored');
    for (let i = 0; i < r.length; i++) assert.ok(Number.isFinite(r.left[i]) && Number.isFinite(r.right[i]));
    assert.ok(r.peak > 0.01 && r.peak <= 1);
    assert.equal(warns.filter(w => w.includes('naoExiste')).length, 1, 'warned once');
    const e = Synth.renderSync({ channels: [] });
    assert.equal(e.length, 2 * SR); assert.equal(e.peak, 0);
  } finally { console.warn = orig; }
  assert.throws(() => Synth.renderSync(null));
});

// ---------------------------------------------------------------------------------------------- KS spikes
test('plucked strings (Karplus-Strong): no isolated one-sample spikes', () => {
  // Each sample-to-sample jump vs the local derivative envelope over more than one string period
  // (+-4..700 samples). A spike (e.g. excitation overlap returning every period) gives ratios >> 1.
  const walk = [39, 43, 46, 48, 51, 50, 46, 43, 41, 45, 48, 52, 33, 36, 40, 43];
  for (const inst of ['acbass', 'harp', 'pizzicato']) {
    const up = inst === 'acbass' ? 0 : 24;
    const notes = walk.map((m, i) => ({ tick: i * 24, dur: 22, midi: m + up, vel: 0.6 + 0.4 * ((i * 7) % 5) / 4 }));
    const r = Synth.renderSync(one(inst, notes), { tailSec: 0.3 });
    for (const x of [r.left, r.right]) {
      const n = x.length, d = new Float64Array(n);
      for (let i = 1; i < n; i++) d[i] = Math.abs(x[i] - x[i - 1]);
      let worst = 0;
      for (let i = 704; i < n - 704; i++) {
        if (d[i] < 2e-4) continue;
        let env = 0;
        for (let k = 4; k <= 700; k++) { if (d[i - k] > env) env = d[i - k]; if (d[i + k] > env) env = d[i + k]; }
        worst = Math.max(worst, d[i] / Math.max(env, 1e-4));
      }
      assert.ok(worst < 1.8, inst + ' spike ratio ' + worst.toFixed(2));
    }
  }
});

// ---------------------------------------------------------------------------------------------- loop seam
// Fixture with an intro (held pad chord, epiano hit) and a 4-bar loop body whose last note and echo
// tails cross the loop end. Only noise-free instruments, so a linear render of the body played twice
// gives the exact "after the jump" signal to compare with.
function seamFixture(twice) {
  const bar = 192, ls = 2 * bar, le = 6 * bar;
  const ch = (id, role, instrument, volume, pan, echo) => ({ id, name: id, role, instrument, volume, pan, echo, notes: [] });
  const P = ch('pad', 'pad', 'pad', 0.6, 0, 0.5), L = ch('lead', 'lead', 'square50', 0.6, 0.2, 0.6),
    E = ch('ep', 'harmony', 'epiano', 0.5, -0.3, 0.4), B = ch('bass', 'bass', 'fmbass', 0.7, 0, 0);
  for (const m of [48, 55, 64]) P.notes.push({ tick: 0, dur: ls, midi: m, vel: 0.8 });
  E.notes.push({ tick: ls - 48, dur: 48, midi: 76, vel: 1 });
  const body = [];
  for (let b = 0; b < 4; b++) {
    const t0 = ls + b * bar;
    for (const m of [50, 57, 65]) body.push([P, { tick: t0, dur: bar, midi: m + (b % 2) * 2, vel: 0.7 }]);
    for (let i = 0; i < 8; i++) body.push([L, { tick: t0 + i * 24, dur: 20, midi: 72 + ((i * 5 + b) % 7), vel: 0.8 }]);
    body.push([B, { tick: t0, dur: 90, midi: 38 + b, vel: 0.9 }]);
    body.push([E, { tick: t0 + 144, dur: 40, midi: 79 - b, vel: 0.9 }]);
  }
  body.push([L, { tick: le - 24, dur: 24, midi: 84, vel: 1, vibrato: 0.5 }]);
  for (const [c, n] of body) c.notes.push(n);
  if (twice) for (const [c, n] of body) c.notes.push(Object.assign({}, n, { tick: n.tick + (le - ls) }));
  const channels = [P, L, E, B];
  for (const c of channels) c.notes.sort((a, b) => a.tick - b.tick);
  return makeSong({ channels, totalTicks: twice ? le + (le - ls) : le, loop: { startTick: ls, endTick: le },
    echo: { delayMs: 192, feedback: 0.5, mix: 0.35 } });
}

test('loopSeam: shape, null without loop, WAV stays the plain render', () => {
  const r = Synth.renderSync(seamFixture(false));
  const z = r.loopSeam;
  assert.ok(z && z.left instanceof Float32Array && z.right instanceof Float32Array);
  assert.equal(z.startSample, r.loopStartSample);
  assert.equal(z.left.length, z.right.length);
  assert.ok(z.left.length > 0 && z.left.length <= 6 * SR && z.left.length <= r.loopEndSample - r.loopStartSample);
  assert.ok(Math.abs(z.left[z.left.length - 1]) < 1e-4 && Math.abs(z.right[z.right.length - 1]) < 1e-4, 'faded out');
  for (let k = 0; k < z.left.length; k += 11) { const q = z.left[k] * 32767; assert.ok(Math.abs(q - Math.round(q)) < 1e-3); }
  assert.equal(Synth.renderSync(one('square50', [{ tick: 0, dur: 48, midi: 60, vel: 1 }])).loopSeam, null);
  assert.equal(Synth.toWAV(r).byteLength, 44 + r.length * 4);
});

test('loopSeam: patched loop head equals the true signal after a jump; the wrap is seamless', () => {
  const A = Synth.renderSync(seamFixture(false));
  const B = Synth.renderSync(seamFixture(true), { tailSec: 0 });     // body played twice, linearly
  const ls = A.loopStartSample, le = A.loopEndSample, z = A.loopSeam;
  let errPatched = 0, errRaw = 0;
  for (let k = 0; k < z.left.length; k++) {
    for (const [a, b, d] of [[A.left, B.left, z.left], [A.right, B.right, z.right]]) {
      errPatched = Math.max(errPatched, Math.abs(a[ls + k] + d[k] - b[le + k]));
      errRaw = Math.max(errRaw, Math.abs(a[ls + k] - b[le + k]));
    }
  }
  assert.ok(errRaw > 0.05, 'fixture has real tails at the seam (raw error ' + errRaw.toFixed(3) + ')');
  assert.ok(errPatched * 32767 <= 2.01, 'patched error ' + (errPatched * 32767).toFixed(2) + ' LSB');
  // wrap jump: last loop sample -> patched first sample, vs the normal derivative around the seam
  for (const [x, d] of [[A.left, z.left], [A.right, z.right]]) {
    const dx = [];
    for (let i = le - 3200; i < le; i++) dx.push(Math.abs(x[i] - x[i - 1]));
    for (let i = ls + 1; i < ls + 3200; i++) dx.push(Math.abs(x[i] + (d[i - ls] || 0) - x[i - 1] - (d[i - 1 - ls] || 0)));
    dx.sort((p, q) => p - q);
    const p99 = dx[Math.floor(dx.length * 0.99)];
    const jumpPatched = Math.abs(x[ls] + d[0] - x[le - 1]), jumpRaw = Math.abs(x[ls] - x[le - 1]);
    assert.ok(jumpPatched <= p99, 'patched wrap jump ' + jumpPatched.toFixed(4) + ' vs p99 ' + p99.toFixed(4));
    assert.ok(jumpRaw > 2 * jumpPatched, 'raw wrap jump ' + jumpRaw.toFixed(4) + ' is worse');
  }
});

test('loopSeam: deterministic, chunk-independent, render() == renderSync(), respects mutes', async () => {
  const s = seamFixture(false);
  const a = Synth.renderSync(s), b = Synth.renderSync(s, { _chunkSamples: 32 * 333 }), c = await Synth.render(s);
  const same = (x, y) => x.length === y.length && x.every((v, i) => Object.is(v, y[i]));
  for (const r of [b, c]) {
    assert.ok(identical(a, r));
    assert.equal(r.loopSeam.startSample, a.loopSeam.startSample);
    assert.ok(same(r.loopSeam.left, a.loopSeam.left) && same(r.loopSeam.right, a.loopSeam.right));
  }
  // muting the channel whose tails cross the seam changes the correction
  const m = Synth.renderSync(s, { mutes: { lead: true, pad: true, ep: true } });
  assert.ok(!same(m.loopSeam.left, a.loopSeam.left));
});

// ---------------------------------------------------------------------------------------------- WAV
test('toWAV writes a valid RIFF/WAVE PCM 16-bit stereo file', () => {
  const r = Synth.renderSync(denseSong(1), { tailSec: 0.1 });
  const buf = Synth.toWAV(r);
  assert.ok(buf instanceof ArrayBuffer);
  assert.equal(buf.byteLength, 44 + r.length * 4);
  const dv = new DataView(buf), str = (o, n) => String.fromCharCode(...new Uint8Array(buf, o, n));
  assert.equal(str(0, 4), 'RIFF'); assert.equal(dv.getUint32(4, true), 36 + r.length * 4);
  assert.equal(str(8, 4), 'WAVE'); assert.equal(str(12, 4), 'fmt '); assert.equal(dv.getUint32(16, true), 16);
  assert.equal(dv.getUint16(20, true), 1); assert.equal(dv.getUint16(22, true), 2);
  assert.equal(dv.getUint32(24, true), SR); assert.equal(dv.getUint32(28, true), SR * 4);
  assert.equal(dv.getUint16(32, true), 4); assert.equal(dv.getUint16(34, true), 16);
  assert.equal(str(36, 4), 'data'); assert.equal(dv.getUint32(40, true), r.length * 4);
  for (let i = 0; i < r.length; i += 13) {
    assert.equal(dv.getInt16(44 + 4 * i, true), Math.round(r.left[i] * 32767) + 0);
    assert.equal(dv.getInt16(46 + 4 * i, true), Math.round(r.right[i] * 32767) + 0);
  }
});

// ---------------------------------------------------------------------------------------------- browser / perf
test('UMD: attaches C16.Synth to globalThis in a browser-like context', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'synth.js'), 'utf8');
  const ctx = { console, C16: { RNG: {} } }; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  assert.equal(typeof ctx.C16.Synth.renderSync, 'function');
  assert.equal(ctx.C16.Synth.SAMPLE_RATE, 32000);
  assert.ok(ctx.C16.RNG, 'existing namespace kept');
  const r = ctx.C16.Synth.renderSync(one('square50', [{ tick: 0, dur: 24, midi: 60, vel: 1 }]), { tailSec: 0 });
  assert.ok(r.peak > 0);
});

test('performance: dense 3-minute song (7 channels, ~6000 notes)', () => {
  const s = denseSong(90);
  const notes = s.channels.reduce((a, c) => a + c.notes.length, 0);
  assert.ok(notes > 3000 && s.durationSec === 180);
  const t = process.hrtime.bigint();
  const r = Synth.renderSync(s);
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  console.log('  [perf] ' + notes + ' notes, ' + s.durationSec + ' s song rendered in ' + ms.toFixed(0) + ' ms (peak ' + r.peak.toFixed(3) + ')');
  assert.equal(r.length, Math.ceil(182 * SR));
  assert.ok(ms < 10000, 'render took ' + ms + ' ms');
});
