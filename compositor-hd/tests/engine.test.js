'use strict';
// Tests for HD.Engine (DESIGN.md §3.5, §3.7, §4, §9, §11 B), using a stub instrument registry passed in
// opts.instruments (no dependency on the real instrument library).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DSP = require('../js/dsp.js');
const FX = require('../js/fx.js');
const E = require('../js/engine.js');
const JS = path.join(__dirname, '..', 'js');
const SIN = DSP.SIN;

// ------------------------------------------------------------------------------------------------
// Stub instruments (contract §3.7). DC voices output vel/2 while gated and log every call with the
// voice age; sine voices are cheap, seed-independent tones; the kit plays short decaying thumps.
// ------------------------------------------------------------------------------------------------
function makeStub(log) {
  const defs = new Map();
  const rec = (e) => { if (log) log.push(e); };
  class DC {
    constructor(env, key) { this.env = env; this.key = key; }
    start(note) { this.note = note; this.age = 0; this.on = true; this.k = 1; this.ks = 0; this.dead = false; rec({ t: 'start', key: this.key, midi: note.midi, index: note.index, gate: note.gate, glideFrom: note.glideFrom, glideSamples: note.glideSamples, vowel: note.vowel, seed: note.seed, v: this }); }
    process(L, R, off, n) {
      if (this.dead) return false;
      for (let i = 0; i < n; i++) {
        if (this.ks > 0) { this.k -= this.ks; if (this.k <= 0) { this.k = 0; this.dead = true; } }
        const v = this.on ? this.note.vel * 0.5 * this.k : 0;
        L[off + i] += v; R[off + i] += v; this.age++;
        if (this.dead) return false;
      }
      if (!this.on) { this.dead = true; return false; }
      return true;
    }
    noteOff() { rec({ t: 'off', key: this.key, index: this.note.index, age: this.age, v: this }); this.on = false; }
    kill(s) { rec({ t: 'kill', key: this.key, index: this.note.index, age: this.age, s, v: this }); this.ks = 1 / s; }
    legato(note) { rec({ t: 'legato', key: this.key, midi: note.midi, index: note.index, age: this.age, glideSamples: note.glideSamples, glideFrom: note.glideFrom, gate: note.gate, v: this }); this.note = note; }
  }
  class Sine {
    constructor(env) { this.sr = env.sr; }
    start(note) {
      this.ph = 0; this.amp = 0; this.rel = false; this.k = 1; this.ks = 0; this.atk = 1 / Math.round(0.005 * this.sr);
      this.relK = 1 - 1 / (0.08 * this.sr); this.inc = DSP.midiToHz(note.midi) / this.sr; this.vel = 0.177 * DSP.velAmp(note.vel) / DSP.velAmp(0.8);
    }
    process(L, R, off, n) {
      let ph = this.ph, amp = this.amp, k = this.k;
      for (let i = 0; i < n; i++) {
        if (this.rel) amp *= this.relK; else if (amp < 1) { amp += this.atk; if (amp > 1) amp = 1; }
        if (this.ks > 0) { k -= this.ks; if (k < 0) k = 0; }
        ph += this.inc; if (ph >= 1) ph -= 1;
        const x = ph * 4096, j = x | 0;
        const v = (SIN[j] + (x - j) * (SIN[j + 1] - SIN[j])) * amp * k * this.vel;
        L[off + i] += v; R[off + i] += v;
      }
      this.ph = ph; this.amp = amp; this.k = k;
      return !((this.ks > 0 && k <= 0) || (this.rel && amp < 1e-4));
    }
    noteOff() { this.rel = true; }
    kill(s) { this.ks = 1 / s; }
    legato(note) { this.inc = DSP.midiToHz(note.midi) / this.sr; this.rel = false; }
  }
  class Thump {
    constructor(env) { this.sr = env.sr; }
    start(note) { this.age = 0; this.k = 1; this.ks = 0; this.len = Math.round(0.25 * this.sr); this.amp = 0.5 * note.vel; this.ph = 0; this.inc = (note.midi < 40 ? 55 : 190) / this.sr; this.ns = (note.midi * 2654435761) | 0 || 1; this.nz = note.midi < 40 ? 0.1 : 0.6; }
    process(L, R, off, n) {
      for (let i = 0; i < n; i++) {
        if (this.age >= this.len) return false;
        if (this.ks > 0) { this.k -= this.ks; if (this.k <= 0) return false; }
        const e = 1 - this.age / this.len;
        this.ph += this.inc; if (this.ph >= 1) this.ph -= 1;
        let s = this.ns; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.ns = s;
        const v = (SIN[(this.ph * 4096) | 0] * (1 - this.nz) + this.nz * s / 2147483648) * e * e * this.amp * this.k;
        L[off + i] += v; R[off + i] += v; this.age++;
      }
      return true;
    }
    noteOff() {}
    kill(s) { this.ks = 1 / s; }
    legato() {}
  }
  const reg = (d) => defs.set(d.key, Object.freeze(d));
  const glide = { glideMs: { def: 60, min: 0, max: 1000 } };
  const base = { label: 'stub', range: [0, 127], tailSec: 0, params: {} };
  reg({ ...base, key: 'dcPoly', family: 'synth', kind: 'melodic', voiceMode: 'poly', maxVoices: 4, createVoice: (env) => new DC(env, 'dcPoly') });
  reg({ ...base, key: 'dcMono', family: 'synth', kind: 'melodic', voiceMode: 'mono', maxVoices: 1, params: glide, createVoice: (env) => new DC(env, 'dcMono') });
  reg({ ...base, key: 'dcLegato', family: 'bass', kind: 'melodic', voiceMode: 'legato', maxVoices: 1, params: glide, createVoice: (env) => new DC(env, 'dcLegato') });
  reg({ ...base, key: 'dcKit', family: 'drums', kind: 'drums', voiceMode: 'poly', maxVoices: 16, choke: [[42, 44], [46]], createVoice: (env) => new DC(env, 'dcKit') });
  reg({ ...base, key: 'dcWide', family: 'synth', kind: 'melodic', voiceMode: 'poly', maxVoices: 200, createVoice: (env) => new DC(env, 'dcWide') });
  reg({ ...base, key: 'sine', family: 'synth', kind: 'melodic', voiceMode: 'poly', maxVoices: 8, tailSec: 1, createVoice: (env) => new Sine(env) });
  reg({ ...base, key: 'sineMono', family: 'synth', kind: 'melodic', voiceMode: 'mono', maxVoices: 1, tailSec: 1, params: glide, createVoice: (env) => new Sine(env) });
  reg({ ...base, key: 'sineBass', family: 'bass', kind: 'melodic', voiceMode: 'legato', maxVoices: 1, tailSec: 1, params: glide, createVoice: (env) => new Sine(env) });
  reg({ ...base, key: 'kit', family: 'drums', kind: 'drums', voiceMode: 'poly', maxVoices: 16, tailSec: 0.3, choke: [[42, 44], [46]], createVoice: (env) => new Thump(env) });
  return { get: (k) => defs.get(k) || null, has: (k) => defs.has(k), list: () => [...defs.values()], fallback: (role) => (role === 'drums' || role === 'perc' ? 'kit' : 'sine') };
}

// ------------------------------------------------------------------------------------------------
// Song builders
// ------------------------------------------------------------------------------------------------
const FLAT = () => ({ hpf: 0, lpf: 0, low: { f: 120, g: 0 }, mid: { f: 1000, g: 0, q: 1 }, high: { f: 8000, g: 0 } });
const DRY = (o) => Object.assign({ volumeDb: 0, pan: 0, width: 1, sends: { reverb: 0, delay: 0 }, eq: FLAT(), drive: null, comp: null, duck: null }, o || {});
function bareSong(tracks, o) {
  const opt = Object.assign({ bpm: 125, totalTicks: 96 * 16 }, o || {});
  const bus = () => ({ volumeDb: 0, eq: FLAT(), comp: null, drive: null, duck: null });
  return {
    format: 'hd-song', version: 2, seed: 'test', bpm: opt.bpm, ticksPerBeat: 96, timeSig: [4, 4], totalTicks: opt.totalTicks,
    loop: opt.loop || null, tracks, automation: opt.automation || [],
    buses: { drums: bus(), bass: bus(), music: bus(), lead: bus(), fx: bus() },
    fx: { reverb: opt.reverb || null, delay: opt.delay || null },
    master: Object.assign({ eq: null, glue: null, tape: null, lofi: null, width: 1, targetRmsDb: -10, ceilingDb: -1 }, opt.master || {})
  };
}
function track(id, role, instrument, notes, mix, extra) { return Object.assign({ id, name: id, role, instrument, params: {}, bus: E.ROLE_BUS[role], mix: DRY(mix), notes }, extra || {}); }

// a dense, realistic stub song (12 tracks) with or without nonlinear processing
function denseSong(o) {
  const op = Object.assign({ bars: 24, bpm: 125, nonlinear: true, duck: 0.5, loop: [4, 20] }, o || {});
  const bar = 384, total = op.bars * bar, prog = [0, 5, 7, 3];
  const drums = [], bass = [], pad = [], arp = [], lead = [], tex = [];
  for (let b = 0; b < op.bars; b++) {
    for (let s = 0; s < 16; s++) {
      const t = b * bar + s * 24;
      if (s % 4 === 0) drums.push({ tick: t, dur: 24, midi: 36, vel: 0.95 });
      if (s === 4 || s === 12) drums.push({ tick: t, dur: 24, midi: 38, vel: 0.9 });
      drums.push({ tick: t, dur: 24, midi: s % 4 === 2 ? 46 : 42, vel: 0.55 });
      arp.push({ tick: t, dur: 22, midi: 72 + prog[b % 4] + [0, 4, 7, 12][s % 4], vel: 0.6 });
    }
    // legato bass: touching notes form one voice per bar (the gliding last note ends early)
    for (let s = 0; s < 8; s++) bass.push({ tick: b * bar + s * 48, dur: s === 7 ? 40 : 48, midi: 36 + prog[b % 4] + (s === 7 ? 12 : 0), vel: 0.8, glide: s === 7 || undefined });
    for (const iv of [0, 7, 12, 16]) pad.push({ tick: b * bar, dur: bar, midi: 48 + prog[b % 4] + iv, vel: 0.6 });
    for (let s = 0; s < 8; s++) lead.push({ tick: b * bar + s * 48, dur: 40, midi: 76 + [0, 2, 4, 7, 9, 7, 4, 2][s] + prog[b % 4], vel: 0.8 });
  }
  drums.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  pad.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const ls = op.loop ? op.loop[0] * bar : 0, le = op.loop ? op.loop[1] * bar : total;
  if (op.loop) tex.push({ tick: 0, dur: ls, midi: 84, vel: 0.5 }, { tick: ls, dur: le - ls, midi: 84, vel: 0.5 }, { tick: le, dur: total - le, midi: 84, vel: 0.5 });
  const duck = op.duck ? { source: 'drums', notes: [35, 36], depth: op.duck, attackMs: 2, holdMs: 10, releaseBeats: 0.5 } : null;
  const comp = (t) => (op.nonlinear ? { thresholdDb: t, ratio: 3, attackMs: 8, releaseMs: 100, kneeDb: 6, makeupDb: 1 } : null);
  const eq = (h, l) => Object.assign(FLAT(), { hpf: h, lpf: l || 0 });
  const tracks = [
    track('drums', 'drums', 'kit', drums, { comp: comp(-14), sends: { reverb: 0.08, delay: 0 } }),
    track('bass', 'bass', 'sineBass', bass, { volumeDb: -3, eq: eq(0, 5000), duck }),
    track('pad', 'pad', 'sine', pad, { volumeDb: -12, width: 1.3, sends: { reverb: 0.35, delay: 0 }, eq: eq(150), duck }),
    track('arp', 'arp', 'sine', arp, { volumeDb: -11, pan: 0.35, sends: { reverb: 0.3, delay: 0.3 }, eq: eq(160) }),
    track('lead', 'lead', 'sineMono', lead, { volumeDb: -5, sends: { reverb: 0.25, delay: 0.25 }, eq: eq(150), drive: op.nonlinear ? { type: 'soft', drive: 0.3, mix: 0.5 } : null, comp: comp(-16) }),
    track('texture', 'texture', 'sine', tex, { volumeDb: -18, eq: eq(200) })
  ];
  const s = bareSong(tracks, {
    bpm: op.bpm, totalTicks: total, loop: op.loop ? { startTick: ls, endTick: le } : null,
    reverb: { type: 'hall', decaySec: 2.2, size: 1, predelayMs: 25, damping: 6000, hpf: 200, width: 1, returnDb: -6, duck: op.duck ? { source: 'drums', notes: [36], depth: 0.3, attackMs: 2, holdMs: 10, releaseBeats: 0.5 } : null },
    delay: { beats: 0.75, feedback: 0.35, lpf: 5000, hpf: 300, pingPong: true, returnDb: -8 },
    master: { eq: { low: { f: 80, g: 1 }, high: { f: 10000, g: 1 } }, glue: op.nonlinear ? { thresholdDb: -14, ratio: 2, attackMs: 30, releaseMs: 200, kneeDb: 6, makeupDb: 0 } : null,
      tape: op.nonlinear ? { drive: 0.2 } : null, width: 1, targetRmsDb: -10, ceilingDb: -1 }
  });
  s.buses.drums.comp = comp(-10);
  return s;
}

function same(a, b, msg) {
  assert.equal(a.length, b.length, msg + ' length');
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail(msg + ' differ at ' + i + ': ' + a[i] + ' vs ' + b[i]);
}
function errDb(ref, got, from, to) { let e = 0, p = 0; for (let i = from; i < to; i++) { e += (ref[i] - got[i]) ** 2; p += ref[i] ** 2; } return 10 * Math.log10(e / p); }
const REG = makeStub();

// ------------------------------------------------------------------------------------------------
test('API: constants, time helpers and browser-style load', () => {
  assert.equal(E.SAMPLE_RATE, 44100);
  assert.equal(E.BLOCK, 128);
  for (const k of ['renderSync', 'render', 'tickToSec', 'secToTick', 'tickToSample']) assert.equal(typeof E[k], 'function');
  const song = { bpm: 120, ticksPerBeat: 96 };
  assert.equal(E.tickToSec(song, 96), 0.5);
  assert.equal(E.secToTick(song, 0.5), 96);
  for (const t of [0, 1, 37, 96, 12345]) assert.equal(E.tickToSample(song, t, 44100), Math.round(t * 60 * 44100 / (120 * 96)));
  const ctx = { console };
  vm.createContext(ctx);
  for (const f of ['rng.js', 'dsp.js', 'fx.js', 'engine.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  assert.equal(typeof ctx.HD.Engine.renderSync, 'function');
  const r = ctx.HD.Engine.renderSync(bareSong([track('a', 'lead', 'dcPoly', [{ tick: 0, dur: 96, midi: 60, vel: 0.8 }])]), { instruments: REG, tailSec: 0.1 });
  assert.ok(r.length > 0 && r.left instanceof vm.runInContext('Float32Array', ctx));
  assert.throws(() => E.renderSync(null), /^Error: Engine\.renderSync: música inválida/);
});

test('RenderResult shape, no NaN, peak under the ceiling, meters', () => {
  const song = denseSong({ bars: 8, loop: [2, 6] });
  const r = E.renderSync(song, { instruments: REG });
  for (const k of ['sampleRate', 'length', 'durationSec', 'left', 'right', 'peak', 'rmsDb', 'makeupDb', 'loopStartSample', 'loopEndSample', 'loopSeam', 'meters', 'stem']) assert.ok(k in r, k);
  assert.equal(r.length, E.tickToSample(song, song.totalTicks, 44100) + 3 * 44100);
  assert.equal(r.durationSec, r.length / 44100);
  assert.equal(r.left.length, r.length);
  assert.equal(r.stem, null);
  const ceil = Math.pow(10, -1 / 20);
  let pk = 0;
  for (let i = 0; i < r.length; i++) {
    assert.ok(Number.isFinite(r.left[i]) && Number.isFinite(r.right[i]), 'finite at ' + i);
    pk = Math.max(pk, Math.abs(r.left[i]), Math.abs(r.right[i]));
  }
  assert.ok(pk <= ceil + 1e-7 && Math.abs(pk - r.peak) < 1e-9);
  assert.equal(r.loopStartSample, E.tickToSample(song, 2 * 384, 44100));
  assert.equal(r.meters.hop, 1024);
  assert.deepEqual(Object.keys(r.meters.tracks), song.tracks.map((t) => t.id));
  for (const id in r.meters.tracks) assert.equal(r.meters.tracks[id].length, Math.ceil(r.length / 1024));
  assert.ok(Math.max(...r.meters.tracks.drums) > 150);
  assert.equal(r.meters.tracks.drums[r.meters.tracks.drums.length - 1], 0);   // silent tail
});

test('determinism: renderSync = render (async) = any _chunkSamples, seam included', async () => {
  const song = denseSong({ bars: 10, loop: [2, 8] });
  song.automation = [{ target: 'bus:music.lpf', points: [[0, 400], [384 * 2, 18000]], curve: 'exp' },
    { target: 'track:pad.volumeDb', points: [[384 * 8, -12], [384 * 10, -52]], curve: 'lin' }];
  song.master.lofi = { amount: 0.6 };
  const a = E.renderSync(song, { instruments: REG });
  const b = E.renderSync(song, { instruments: REG, _chunkSamples: 128 * 5 });
  const c = await E.render(song, { instruments: REG, _chunkSamples: 1000 });
  for (const [x, nm] of [[b, 'chunk 640'], [c, 'async']]) {
    same(a.left, x.left, nm + ' L'); same(a.right, x.right, nm + ' R');
    same(a.loopSeam.left, x.loopSeam.left, nm + ' seam');
    assert.equal(a.makeupDb, x.makeupDb);
  }
  let prog = [];
  await E.render(song, { instruments: REG, onProgress: (f) => prog.push(f) });
  assert.ok(prog.length > 2 && prog[prog.length - 1] === 1);
  for (let i = 1; i < prog.length; i++) assert.ok(prog[i] >= prog[i - 1]);
});

test('stub voice: start and gate on the exact sample (tickToSample), vel and NoteEvent fields', () => {
  const log = [];
  const reg = makeStub(log);
  const notes = [{ tick: 7, dur: 50, midi: 60, vel: 0.8 }, { tick: 200, dur: 1, midi: 64, vel: 0.4, vowel: 3.4, accent: true }];
  const song = bareSong([track('a', 'lead', 'dcPoly', notes)], { bpm: 121 });
  const r = E.renderSync(song, { instruments: reg, makeupDb: 0, tailSec: 0.2 });
  for (const n of notes) {
    const s = E.tickToSample(song, n.tick, 44100), e = E.tickToSample(song, n.tick + n.dur, 44100);
    assert.equal(r.left[s - 1], 0, 'silent before ' + n.tick);
    assert.equal(r.left[s], Math.fround(n.vel * 0.5), 'starts at ' + s);
    assert.equal(r.left[e - 1], Math.fround(n.vel * 0.5), 'held to ' + (e - 1));
    assert.equal(r.left[e], 0, 'stops at ' + e);
    const st = log.find((x) => x.t === 'start' && x.index === notes.indexOf(n));
    assert.equal(st.gate, e - s);
    assert.equal(log.find((x) => x.t === 'off' && x.index === notes.indexOf(n)).age, e - s);
  }
  const st1 = log.find((x) => x.t === 'start' && x.index === 1);
  assert.equal(st1.vowel, 3);
  const RNG = require('../js/rng.js');
  assert.equal(st1.seed, DSP.hash32(RNG.hashString('test::a')[0], 1, 0));
});

test('poly: retriggered pitch gets noteOff on the exact sample; maxVoices steals released first, then oldest', () => {
  const log = [];
  const reg = makeStub(log);
  // 5 overlapping notes on a 4-voice instrument; note 2 repeats the pitch of note 0
  const notes = [
    { tick: 0, dur: 400, midi: 60, vel: 0.5 }, { tick: 10, dur: 30, midi: 62, vel: 0.5 }, { tick: 20, dur: 400, midi: 60, vel: 0.5 },
    { tick: 60, dur: 400, midi: 64, vel: 0.5 }, { tick: 70, dur: 400, midi: 65, vel: 0.5 }, { tick: 80, dur: 400, midi: 67, vel: 0.5 }];
  const song = bareSong([track('a', 'chords', 'dcPoly', notes)]);
  E.renderSync(song, { instruments: reg, makeupDb: 0, tailSec: 0.1 });
  const smp = (t) => E.tickToSample(song, t, 44100);
  const off0 = log.find((x) => x.t === 'off' && x.index === 0);
  assert.equal(off0.age, smp(20) - smp(0), 'same pitch -> noteOff at the new note');
  // at tick 80 the voices alive are #2, #3, #4 (+#0 and #1 already gone): no steal needed yet; add one more
  const notes2 = notes.concat([{ tick: 90, dur: 100, midi: 69, vel: 0.5 }]);
  const log2 = [];
  E.renderSync(bareSong([track('a', 'chords', 'dcPoly', notes2)]), { instruments: makeStub(log2), makeupDb: 0, tailSec: 0.1 });
  const kill = log2.find((x) => x.t === 'kill');
  assert.ok(kill, 'a voice was stolen');
  assert.equal(kill.index, 2, 'oldest held voice stolen');
  assert.equal(kill.age, smp(90) - smp(20));
  assert.equal(kill.s, Math.round(0.003 * 44100));
  // released voices are stolen before held ones
  const log3 = [];
  const n3 = [{ tick: 0, dur: 400, midi: 60, vel: 0.5 }, { tick: 5, dur: 400, midi: 61, vel: 0.5 }, { tick: 10, dur: 400, midi: 62, vel: 0.5 },
    { tick: 15, dur: 20, midi: 63, vel: 0.5 }, { tick: 50, dur: 100, midi: 64, vel: 0.5 }];
  const reg3 = makeStub(log3);
  const slowRelease = Object.assign({}, reg3.get('dcPoly'), { createVoice: (env) => { const v = reg3.get('dcPoly').createVoice(env); const p = v.process.bind(v); v.process = (L, R, o, n) => { if (!v.on && !v.dead) { for (let i = 0; i < n; i++) L[o + i] += 1e-3; return true; } return p(L, R, o, n); }; return v; } });
  const reg3b = { get: (k) => (k === 'slow' ? slowRelease : reg3.get(k)), fallback: reg3.fallback };
  E.renderSync(bareSong([track('a', 'chords', 'slow', n3)]), { instruments: reg3b, makeupDb: 0, tailSec: 0.1 });
  assert.equal(log3.find((x) => x.t === 'kill').index, 3, 'released voice stolen first');
});

test('mono: new note kills the previous; glide with the previous in gate -> legato with glideSamples', () => {
  const log = [];
  const notes = [{ tick: 0, dur: 96, midi: 60, vel: 0.8 }, { tick: 96, dur: 96, midi: 62, vel: 0.8 }, { tick: 192, dur: 96, midi: 67, vel: 0.8, glide: true },
    { tick: 400, dur: 50, midi: 65, vel: 0.8, glide: true }];
  const song = bareSong([track('a', 'lead', 'dcMono', notes)]);
  E.renderSync(song, { instruments: makeStub(log), makeupDb: 0, tailSec: 0.1 });
  const smp = (t) => E.tickToSample(song, t, 44100);
  const k0 = log.find((x) => x.t === 'kill' && x.index === 0);
  assert.equal(k0.age, smp(96) - smp(0));
  const lg = log.find((x) => x.t === 'legato');
  assert.equal(lg.index, 2);
  assert.equal(lg.glideSamples, Math.round(0.06 * 44100));
  assert.equal(lg.glideFrom, 62);
  assert.equal(log.filter((x) => x.t === 'start').length, 3, 'legato did not start a voice');
  // glide after a gap: new voice gliding from the previous pitch
  const st3 = log.find((x) => x.t === 'start' && x.index === 3);
  assert.equal(st3.glideFrom, 67);
  assert.equal(st3.glideSamples, Math.round(0.06 * 44100));
  // the legato-extended voice gets its noteOff at the end of the new note
  assert.equal(log.find((x) => x.t === 'off' && x.v === lg.v).age, smp(288) - smp(96));
});

test('legato: overlapping/touching notes -> legato (glide only with glide); a gap -> new voice', () => {
  const log = [];
  const notes = [{ tick: 0, dur: 96, midi: 40, vel: 0.8 }, { tick: 96, dur: 96, midi: 43, vel: 0.8 }, { tick: 150, dur: 96, midi: 47, vel: 0.8, glide: true },
    { tick: 400, dur: 96, midi: 40, vel: 0.8 }];
  const song = bareSong([track('bass', 'bass', 'dcLegato', notes)]);
  E.renderSync(song, { instruments: makeStub(log), makeupDb: 0, tailSec: 0.1 });
  const lg = log.filter((x) => x.t === 'legato');
  assert.equal(lg.length, 2);
  assert.equal(lg[0].index, 1); assert.equal(lg[0].glideSamples, 0);
  assert.equal(lg[1].index, 2); assert.equal(lg[1].glideSamples, Math.round(0.06 * 44100));
  assert.deepEqual(log.filter((x) => x.t === 'start').map((x) => x.index), [0, 3]);
});

test('drums: same piece kills, cymbals ring (max 3), hi-hat choke, 1 voice per hit', () => {
  const log = [];
  const notes = [{ tick: 0, dur: 24, midi: 38, vel: 1 }, { tick: 24, dur: 24, midi: 38, vel: 1 },
    { tick: 0, dur: 24, midi: 46, vel: 1 }, { tick: 48, dur: 24, midi: 42, vel: 1 },
    { tick: 0, dur: 24, midi: 49, vel: 1 }, { tick: 6, dur: 24, midi: 49, vel: 1 }, { tick: 12, dur: 24, midi: 49, vel: 1 }, { tick: 18, dur: 24, midi: 49, vel: 1 }];
  notes.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const song = bareSong([track('drums', 'drums', 'dcKit', notes)]);
  E.renderSync(song, { instruments: makeStub(log), makeupDb: 0, tailSec: 0.1 });
  const smp = (t) => E.tickToSample(song, t, 44100);
  const idx = (tick, midi) => notes.findIndex((n) => n.tick === tick && n.midi === midi);
  // DC voices end at their gate; check kills that happen before that
  const kills = log.filter((x) => x.t === 'kill');
  assert.ok(kills.some((k) => k.index === idx(0, 38) && k.age === smp(24)), 'snare re-hit kills');
  assert.ok(kills.some((k) => k.index === idx(0, 49) && k.age === smp(18)), '4th crash kills the oldest');
  assert.ok(!kills.some((k) => k.index === idx(6, 49)), 'crashes ring up to 3');
  assert.equal(log.filter((x) => x.t === 'start').length, notes.length);
  // choke: open hat (gate 24 ticks) is still gated at 48? no -> use a long open hat
  const log2 = [];
  const n2 = [{ tick: 0, dur: 96, midi: 46, vel: 1 }, { tick: 30, dur: 24, midi: 42, vel: 1 }];
  E.renderSync(bareSong([track('drums', 'drums', 'dcKit', n2)]), { instruments: makeStub(log2), makeupDb: 0, tailSec: 0.1 });
  const ck = log2.find((x) => x.t === 'kill' && x.index === 0);
  assert.ok(ck && ck.age === smp(30), 'closed hat chokes the open hat');
});

test('global ceiling of 64 voices', () => {
  const log = [];
  const notes = [];
  for (let i = 0; i < 80; i++) notes.push({ tick: i, dur: 2000, midi: 20 + i, vel: 0.1 });
  E.renderSync(bareSong([track('a', 'pad', 'dcWide', notes)], { totalTicks: 2200 }), { instruments: makeStub(log), makeupDb: -20, tailSec: 0.1 });
  const kills = log.filter((x) => x.t === 'kill');
  assert.equal(kills.length, 16);
  assert.deepEqual(kills.map((k) => k.index), [...Array(16).keys()]);
});

test('mutes, only and trackOverrides are linear (linear chain, fixed make-up)', () => {
  const song = denseSong({ bars: 6, nonlinear: false, loop: null });
  const o = { instruments: REG, makeupDb: -6, loopSeam: false };
  const all = E.renderSync(song, o);
  const a = E.renderSync(song, Object.assign({ mutes: { pad: true } }, o));
  const ids = song.tracks.map((t) => t.id).filter((x) => x !== 'pad');
  const b = E.renderSync(song, Object.assign({ mutes: Object.fromEntries(ids.map((x) => [x, true])) }, o));
  const sum = new Float32Array(all.length);
  for (let i = 0; i < sum.length; i++) sum[i] = a.left[i] + b.left[i];
  assert.ok(errDb(all.left, sum, 0, all.length) < -100, 'mute(pad) + mute(others) = all');
  assert.equal(a.meters.tracks.pad.reduce((x, y) => x + y, 0), 0);
  // only = the same track alone (no glue/limiter in a linear chain anyway); result.stem
  const c = E.renderSync(song, Object.assign({ only: ['pad'] }, o));
  assert.deepEqual(c.stem, ['pad']);
  assert.ok(errDb(b.left, c.left, 0, all.length) < -100, 'only(pad) = everything else muted');
  // ducking still follows the drums when the drums are muted
  const d = E.renderSync(song, Object.assign({ only: ['bass'] }, o));
  const e = E.renderSync(song, Object.assign({ only: ['bass'] }, o, { mutes: { drums: true } }));
  same(d.left, e.left, 'duck triggers ignore mutes');
  // trackOverrides: +6 dB on the pad alone doubles it
  const f = E.renderSync(song, Object.assign({ only: ['pad'], trackOverrides: { pad: { volumeDb: -6 } } }, o));
  const g = E.renderSync(song, Object.assign({ only: ['pad'] }, o));
  let num = 0, den = 0;
  for (let i = 0; i < g.length; i++) { num += f.left[i] * g.left[i]; den += g.left[i] * g.left[i]; }
  assert.ok(Math.abs(num / den - Math.pow(10, 6 / 20)) < 1e-3, String(num / den));
});

test('automation: absolute track volume lanes, master fade, filter lanes, smoothing', () => {
  const notes = [{ tick: 0, dur: 96 * 16, midi: 69, vel: 0.8 }];
  const mk = (auto, mix) => bareSong([track('a', 'lead', 'sine', notes, mix || { volumeDb: -6 })], { automation: auto });
  const o = { instruments: REG, makeupDb: 0, tailSec: 0.1, loopSeam: false };
  const sr = 44100, ref = E.renderSync(mk([]), o);
  const lvl = (r, t) => { const s = E.tickToSample(mk([]), t, sr); let p = 0; for (let i = s; i < s + 2000; i++) p = Math.max(p, Math.abs(r.left[i])); return 20 * Math.log10(p); };
  // the lane value is the volumeDb itself (as the composer writes it): -6 -> -46 between beats 8 and 12
  const v = E.renderSync(mk([{ target: 'track:a.volumeDb', points: [[96 * 8, -6], [96 * 12, -46]], curve: 'lin' }]), o);
  assert.ok(Math.abs(lvl(v, 96 * 4) - lvl(ref, 96 * 4)) < 0.01, 'unchanged before the lane');
  assert.ok(Math.abs(lvl(v, 96 * 10) - lvl(ref, 96 * 10) + 20) < 1, 'halfway: -20 dB');
  assert.ok(Math.abs(lvl(v, 96 * 14) - lvl(ref, 96 * 14) + 40) < 1, 'end: -40 dB, constant after');
  // a mixer override still moves the automated track (delta on top of the lane)
  const vo = E.renderSync(mk([{ target: 'track:a.volumeDb', points: [[96 * 8, -6], [96 * 12, -46]], curve: 'lin' }]), Object.assign({ trackOverrides: { a: { volumeDb: -12 } } }, o));
  assert.ok(Math.abs(lvl(vo, 96 * 4) - lvl(ref, 96 * 4) + 6) < 0.01);
  // master fade
  const m = E.renderSync(mk([{ target: 'master.volumeDb', points: [[96 * 8, 0], [96 * 12, -40]], curve: 'lin' }]), o);
  assert.ok(Math.abs(lvl(m, 96 * 14) - lvl(ref, 96 * 14) + 40) < 1);
  // low-pass lane on a bus (exp curve): a 1760 Hz tone is cut when the filter is at 400 Hz
  const hi = [{ tick: 0, dur: 96 * 16, midi: 93, vel: 0.8 }];
  const songF = bareSong([track('a', 'lead', 'sine', hi, { volumeDb: -6 })], { automation: [{ target: 'bus:lead.lpf', points: [[96 * 8, 400], [96 * 9, 18000]], curve: 'exp' }] });
  const f = E.renderSync(songF, o);
  assert.ok(lvl(f, 96 * 4) < lvl(f, 96 * 12) - 15);
  // smoothing: a step lane does not produce a jump bigger than one block's worth of ramp
  const st = E.renderSync(mk([{ target: 'track:a.volumeDb', points: [[96 * 8, -6], [96 * 8 + 1, -40]], curve: 'lin' }]), o);
  const s8 = E.tickToSample(mk([]), 96 * 8, sr);
  let maxStep = 0;
  for (let i = s8 - 256; i < s8 + 2048; i++) maxStep = Math.max(maxStep, Math.abs(st.left[i] - st.left[i - 1]));
  assert.ok(maxStep < 0.05, 'no click: ' + maxStep);
});

test('make-up: output loudness within ±1 dB of targetRmsDb (and reported rmsDb matches)', () => {
  for (const target of [-9, -11, -13]) {
    const song = denseSong({ bars: 16, loop: null });
    song.master.targetRmsDb = target;
    for (const t of song.tracks) t.mix.volumeDb += 9;    // a louder pre-mix: makeup not clamped
    const r = E.renderSync(song, { instruments: REG, loopSeam: false });
    const m = FX.createLoudness(44100);
    m.add(r.left, r.right, r.length, 0);
    assert.ok(Math.abs(m.result() - r.rmsDb) < 1e-6);
    assert.ok(r.makeupDb > -6 && r.makeupDb < 9, 'makeup ' + r.makeupDb);
    assert.ok(Math.abs(r.rmsDb - target) < 1, target + ': ' + r.rmsDb.toFixed(2));
  }
});

test('loopSeam: exact in a linear chain, < -40 dB with compressors/tape/glue/limiter', () => {
  // 125 BPM at 48 kHz: one tick = 240 samples, so a song with the loop body unrolled is a sample-exact
  // reference of what a loop player must output after the jump (stub voices are seed-independent).
  const SR = 48000;
  function unroll(song) {
    const s = JSON.parse(JSON.stringify(song)), ls = song.loop.startTick, le = song.loop.endTick, Lt = le - ls;
    for (const t of s.tracks) {
      const out = [];
      for (const n of t.notes) { if (n.tick < le) out.push(n); if (n.tick >= ls && n.tick < le) out.push(Object.assign({}, n, { tick: n.tick + Lt })); }
      out.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
      t.notes = out;
    }
    s.totalTicks = le + Lt;
    return s;
  }
  for (const [nonlinear, limit] of [[false, -100], [true, -40]]) {
    const song = denseSong({ bars: 24, nonlinear, loop: [4, 20] });
    const o = { instruments: REG, sampleRate: SR };
    if (!nonlinear) o.makeupDb = -6;
    const r = E.renderSync(song, o);
    const q = E.renderSync(unroll(song), Object.assign({}, o, { makeupDb: r.makeupDb, loopSeam: false }));
    const ls = r.loopStartSample, le = r.loopEndSample, T = r.loopSeam.left.length;
    assert.equal(r.loopSeam.startSample, ls);
    assert.equal(T, 6 * SR);
    let e = 0, p = 0, e0 = 0;
    for (let k = 0; k < T; k++) {
      for (const [a, b, s] of [[r.left, q.left, r.loopSeam.left], [r.right, q.right, r.loopSeam.right]]) {
        const ref = b[le + k];
        e += (ref - (a[ls + k] + s[k])) ** 2; e0 += (ref - a[ls + k]) ** 2; p += ref * ref;
      }
    }
    const err = 10 * Math.log10(e / p), raw = 10 * Math.log10(e0 / p);
    assert.ok(err < limit, (nonlinear ? 'nonlinear' : 'linear') + ' seam error ' + err.toFixed(1) + ' dB (without seam ' + raw.toFixed(1) + ')');
    assert.ok(raw > -60, 'the seam corrects something');
  }
  assert.equal(E.renderSync(denseSong({ bars: 6, loop: [1, 5] }), { instruments: REG, loopSeam: false }).loopSeam, null);
  assert.equal(E.renderSync(denseSong({ bars: 6, loop: null }), { instruments: REG }).loopSeam, null);
});

test('unknown instrument -> fallback(role) with one console.warn; invalid notes ignored', () => {
  const warns = [];
  const orig = console.warn;
  console.warn = (m) => warns.push(String(m));
  try {
    const notes = [{ tick: 0, dur: 96, midi: 60, vel: 0.8 }, { tick: -5, dur: 10, midi: 60, vel: 1 }, { tick: 10, dur: 0, midi: 60, vel: 1 },
      { tick: 10, dur: 10, midi: 200, vel: 1 }, { tick: 10, dur: 10, midi: 60, vel: 0 }, { tick: 'x', dur: 10, midi: 60 }, null, { tick: 50000, dur: 10, midi: 60 }];
    const song = bareSong([track('a', 'lead', 'nope', notes), track('b', 'lead', 'nope', notes)]);
    const r = E.renderSync(song, { instruments: REG, makeupDb: 0, tailSec: 0.5 });
    assert.equal(warns.length, 1, warns.join('\n'));
    assert.match(warns[0], /^Engine: instrumento desconhecido "nope"/);
    assert.ok(r.peak > 0.01);
    for (let i = 0; i < r.length; i++) assert.ok(Number.isFinite(r.left[i]));
  } finally { console.warn = orig; }
});

test('render(): cancel rejects with Error("cancelled")', async () => {
  const cancel = { cancelled: false };
  const p = E.render(denseSong({ bars: 16 }), { instruments: REG, cancel, onProgress: (f) => { if (f > 0.05) cancel.cancelled = true; } });
  await assert.rejects(p, (e) => e instanceof Error && e.message === 'cancelled');
  const c2 = { cancelled: true };
  await assert.rejects(E.render(denseSong({ bars: 4 }), { instruments: REG, cancel: c2 }), /cancelled/);
});

test('performance: a dense 3-minute song renders in < 15 s in Node', () => {
  const song = denseSong({ bars: 94, bpm: 125, loop: [4, 90] });
  // densify: add chords and counter lines so ~10 tracks play all the time
  const ch = [];
  for (let b = 0; b < 94; b++) for (let s = 0; s < 4; s++) for (const iv of [0, 4, 7, 11]) ch.push({ tick: b * 384 + s * 96, dur: 90, midi: 60 + [0, 5, 7, 3][b % 4] + iv, vel: 0.7 });
  song.tracks.push(track('chords', 'chords', 'sine', ch, { volumeDb: -7, pan: -0.25, sends: { reverb: 0.2, delay: 0.1 }, eq: Object.assign(FLAT(), { hpf: 150 }) }));
  song.tracks.push(track('chords2', 'chords', 'sine', ch.map((n) => Object.assign({}, n, { midi: n.midi - 12 })), { volumeDb: -7, pan: 0.25, sends: { reverb: 0.2, delay: 0 }, eq: Object.assign(FLAT(), { hpf: 150 }) }));
  const t0 = process.hrtime.bigint();
  const r = E.renderSync(song, { instruments: REG });
  const sec = Number(process.hrtime.bigint() - t0) / 1e9;
  assert.ok(r.durationSec > 180);
  assert.ok(sec < 15, 'rendered in ' + sec.toFixed(2) + ' s');
  console.log('# dense 3-min stub render: ' + sec.toFixed(2) + ' s (' + r.durationSec.toFixed(0) + ' s of audio, rms ' + r.rmsDb.toFixed(2) + ' dB, makeup ' + r.makeupDb.toFixed(2) + ' dB)');
});
