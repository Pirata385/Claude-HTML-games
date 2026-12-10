'use strict';
// Tests for HD.Export (DESIGN.md §3.9, §9.5, §11 B): WAV, CRC-32, stored ZIP (re-read in JS and by an
// external tool when available), stem groups and renderStems (names, LEIA-ME, mutes, sum ≈ mix).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const cp = require('node:child_process');

const DSP = require('../js/dsp.js');
const E = require('../js/engine.js');
const X = require('../js/export.js');
const JS = path.join(__dirname, '..', 'js');

// ------------------------------------------------------------------------------------------------
// A small seed-independent stub registry (contract §3.7): sine tones and a decaying "thump" kit
// ------------------------------------------------------------------------------------------------
function makeStub() {
  const SIN = DSP.SIN;
  class Sine {
    constructor(env) { this.sr = env.sr; }
    start(note) { this.ph = 0; this.amp = 0; this.rel = false; this.k = 1; this.ks = 0; this.inc = DSP.midiToHz(note.midi) / this.sr; this.v = 0.15 * note.vel; this.rk = 1 - 1 / (0.05 * this.sr); }
    process(L, R, off, n) {
      for (let i = 0; i < n; i++) {
        if (this.rel) this.amp *= this.rk; else if (this.amp < 1) this.amp = Math.min(1, this.amp + 0.005);
        if (this.ks > 0) { this.k -= this.ks; if (this.k < 0) this.k = 0; }
        this.ph += this.inc; if (this.ph >= 1) this.ph -= 1;
        const v = SIN[(this.ph * 4096) | 0] * this.amp * this.k * this.v;
        L[off + i] += v; R[off + i] += v * 0.8;
      }
      return !((this.ks > 0 && this.k <= 0) || (this.rel && this.amp < 1e-4));
    }
    noteOff() { this.rel = true; }
    kill(s) { this.ks = 1 / s; }
    legato(note) { this.inc = DSP.midiToHz(note.midi) / this.sr; }
  }
  class Thump {
    constructor(env) { this.sr = env.sr; }
    start(note) { this.age = 0; this.len = Math.round(0.2 * this.sr); this.ph = 0; this.inc = (note.midi < 40 ? 60 : 200) / this.sr; this.a = 0.4 * note.vel; this.k = 1; this.ks = 0; }
    process(L, R, off, n) {
      for (let i = 0; i < n; i++) {
        if (this.age >= this.len) return false;
        if (this.ks > 0) { this.k -= this.ks; if (this.k <= 0) return false; }
        const e = 1 - this.age / this.len;
        this.ph += this.inc; if (this.ph >= 1) this.ph -= 1;
        const v = SIN[(this.ph * 4096) | 0] * e * e * this.a * this.k;
        L[off + i] += v; R[off + i] += v; this.age++;
      }
      return true;
    }
    noteOff() {}
    kill(s) { this.ks = 1 / s; }
    legato() {}
  }
  const defs = new Map();
  const base = { label: 'stub', range: [0, 127], tailSec: 0.5, params: {} };
  defs.set('sine', Object.freeze({ ...base, key: 'sine', family: 'synth', kind: 'melodic', voiceMode: 'poly', maxVoices: 8, createVoice: (env) => new Sine(env) }));
  defs.set('kit', Object.freeze({ ...base, key: 'kit', family: 'drums', kind: 'drums', voiceMode: 'poly', maxVoices: 16, choke: [[42, 44], [46]], createVoice: (env) => new Thump(env) }));
  return { get: (k) => defs.get(k) || null, has: (k) => defs.has(k), list: () => [...defs.values()], fallback: (role) => (role === 'drums' || role === 'perc' ? 'kit' : 'sine') };
}
const REG = makeStub();

const FLAT = () => ({ hpf: 0, lpf: 0, low: { f: 120, g: 0 }, mid: { f: 1000, g: 0, q: 1 }, high: { f: 8000, g: 0 } });
function mixOf(o) { return Object.assign({ volumeDb: 0, pan: 0, width: 1, sends: { reverb: 0, delay: 0 }, eq: FLAT(), drive: null, comp: null, duck: null }, o || {}); }
function song4(o) {
  const op = Object.assign({ bars: 4, nonlinear: false }, o || {});
  const bar = 384, drums = [], bass = [], pad = [], lead = [], perc = [];
  for (let b = 0; b < op.bars; b++) {
    for (let s = 0; s < 4; s++) drums.push({ tick: b * bar + s * 96, dur: 24, midi: s % 2 ? 38 : 36, vel: 0.9 });
    for (let s = 0; s < 8; s++) perc.push({ tick: b * bar + s * 48 + 24, dur: 12, midi: 42, vel: 0.5 });
    bass.push({ tick: b * bar, dur: 360, midi: 36 + (b % 2) * 5, vel: 0.8 });
    for (const iv of [0, 4, 7]) pad.push({ tick: b * bar, dur: bar, midi: 60 + iv, vel: 0.6 });
    for (let s = 0; s < 4; s++) lead.push({ tick: b * bar + s * 96, dur: 80, midi: 72 + [0, 2, 4, 7][s], vel: 0.7 });
  }
  pad.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const comp = op.nonlinear ? { thresholdDb: -18, ratio: 3, attackMs: 5, releaseMs: 80, kneeDb: 6, makeupDb: 0 } : null;
  const tr = (id, name, role, instrument, notes, mix) => ({ id, name, role, instrument, params: {}, bus: E.ROLE_BUS[role], mix: mixOf(mix), notes });
  const bus = () => ({ volumeDb: 0, eq: FLAT(), comp: null, drive: null, duck: null });
  return {
    format: 'hd-song', version: 2, seed: 'stems-ção', title: 'Canção de Teste', genre: 'house', mood: 'feliz', vibe: 'festa',
    labels: { genre: 'House', mood: 'Feliz', vibe: 'Festa' }, keyName: 'C ionian',
    bpm: 120, ticksPerBeat: 96, timeSig: [4, 4], totalTicks: op.bars * bar, loop: { startTick: bar, endTick: 3 * bar }, automation: [],
    tracks: [
      tr('drums', 'Bateria', 'drums', 'kit', drums, { comp, sends: { reverb: 0.1, delay: 0 } }),
      tr('perc', 'Percussão', 'perc', 'kit', perc, { volumeDb: -8, pan: 0.2 }),
      tr('bass', 'Baixo', 'bass', 'sine', bass, { volumeDb: -3, duck: { source: 'drums', notes: [36], depth: 0.4, attackMs: 2, holdMs: 10, releaseBeats: 0.5 } }),
      tr('pad', 'Pad Quente', 'pad', 'sine', pad, { volumeDb: -10, width: 1.2, sends: { reverb: 0.4, delay: 0 } }),
      tr('lead', 'Melodia Ação', 'lead', 'sine', lead, { volumeDb: -5, pan: -0.3, sends: { reverb: 0.2, delay: 0.3 }, comp })
    ],
    buses: { drums: bus(), bass: bus(), music: bus(), lead: bus(), fx: bus() },
    fx: {
      reverb: { type: 'plate', decaySec: 1.4, size: 1, predelayMs: 12, damping: 7000, hpf: 200, width: 1, returnDb: -6, duck: null },
      delay: { beats: 0.75, feedback: 0.3, lpf: 5000, hpf: 300, pingPong: true, returnDb: -9 }
    },
    master: { eq: null, glue: op.nonlinear ? { thresholdDb: -14, ratio: 2, attackMs: 30, releaseMs: 200, kneeDb: 6, makeupDb: 0 } : null,
      tape: null, lofi: null, width: 1, targetRmsDb: -10, ceilingDb: -1 }
  };
}

// ------------------------------------------------------------------------------------------------
// Readers
// ------------------------------------------------------------------------------------------------
function readWav(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const s = (o, n) => String.fromCharCode(...b.subarray(o, o + n));
  const h = {
    riff: s(0, 4), riffSize: dv.getUint32(4, true), wave: s(8, 4), fmt: s(12, 4), fmtSize: dv.getUint32(16, true),
    format: dv.getUint16(20, true), channels: dv.getUint16(22, true), sampleRate: dv.getUint32(24, true),
    byteRate: dv.getUint32(28, true), blockAlign: dv.getUint16(32, true), bits: dv.getUint16(34, true),
    data: s(36, 4), dataSize: dv.getUint32(40, true)
  };
  const n = h.dataSize / 4, L = new Int16Array(n), R = new Int16Array(n);
  for (let i = 0; i < n; i++) { L[i] = dv.getInt16(44 + 4 * i, true); R[i] = dv.getInt16(46 + 4 * i, true); }
  return { h, n, L, R };
}
function readZip(z) {
  const dv = new DataView(z.buffer, z.byteOffset, z.byteLength);
  const dec = new TextDecoder('utf-8', { fatal: true });
  let e = z.length - 22;
  assert.equal(dv.getUint32(e, true), 0x06054B50, 'EOCD signature');
  const count = dv.getUint16(e + 10, true), cdSize = dv.getUint32(e + 12, true), cdOff = dv.getUint32(e + 16, true);
  assert.equal(dv.getUint16(e + 8, true), count);
  assert.equal(cdOff + cdSize, e, 'central directory ends at the EOCD');
  const out = [];
  let p = cdOff;
  for (let i = 0; i < count; i++) {
    assert.equal(dv.getUint32(p, true), 0x02014B50, 'central header signature');
    const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), time = dv.getUint16(p + 12, true), date = dv.getUint16(p + 14, true);
    const crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(z.subarray(p + 46, p + 46 + nlen));
    // local header
    assert.equal(dv.getUint32(off, true), 0x04034B50, 'local header signature');
    assert.equal(dv.getUint16(off + 6, true), flags);
    assert.equal(dv.getUint16(off + 8, true), method);
    assert.equal(dv.getUint32(off + 14, true), crc);
    assert.equal(dv.getUint32(off + 18, true), csize);
    const lnl = dv.getUint16(off + 26, true), lxl = dv.getUint16(off + 28, true);
    assert.equal(dec.decode(z.subarray(off + 30, off + 30 + lnl)), name);
    const data = z.subarray(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize);
    out.push({ name, flags, method, time, date, crc, csize, usize, data });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}
function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'hd-export-')); }
function errDb(ref, got) { let e = 0, p = 0; for (let i = 0; i < ref.length; i++) { e += (ref[i] - got[i]) ** 2; p += ref[i] * ref[i]; } return 10 * Math.log10(e / p); }

// ------------------------------------------------------------------------------------------------
test('browser-style load (vm, no module) defines HD.Export', () => {
  const ctx = { console };
  vm.createContext(ctx);
  for (const f of ['rng.js', 'dsp.js', 'fx.js', 'engine.js', 'export.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  for (const k of ['toWAV', 'crc32', 'zipStored', 'stemGroups', 'renderStems', 'slug', 'utf8']) assert.equal(typeof ctx.HD.Export[k], 'function', k);
  assert.equal(ctx.HD.Export.crc32(ctx.HD.Export.utf8('123456789')), 0xCBF43926);
});

test('crc32 test vector and utf8 encoder', () => {
  assert.equal(X.crc32('123456789'), 0xCBF43926);
  assert.equal(X.crc32(new Uint8Array(0)), 0);
  assert.equal(X.crc32(new TextEncoder().encode('The quick brown fox jumps over the lazy dog')), 0x414FA339);
  for (const s of ['', 'abc', 'Ação ♪ — 01', 'emoji 🎵 ok', 'ñ€𝄞']) assert.deepEqual([...X.utf8(s)], [...Buffer.from(s, 'utf8')], s);
  assert.deepEqual([...X.utf8('a\uD800b')], [0x61, 0xEF, 0xBF, 0xBD, 0x62], 'lone surrogate -> U+FFFD');
});

test('toWAV: header, round(x*32767) clamped to ±32767, NaN -> 0, AudioBuffer-like input', () => {
  const left = Float32Array.from([0, 0.5, -0.5, 1, -1, 1.5, -2, NaN, 1 / 32767, 0.25]);
  const right = Float32Array.from([0.1, -0.1, 0, 0, 0, 0, 0, 0, -1 / 32767, -0.25]);
  const buf = X.toWAV({ left, right, length: left.length, sampleRate: 44100 });
  assert.ok(buf instanceof ArrayBuffer);
  assert.equal(buf.byteLength, 44 + left.length * 4);
  const w = readWav(buf);
  assert.deepEqual(w.h, { riff: 'RIFF', riffSize: 36 + left.length * 4, wave: 'WAVE', fmt: 'fmt ', fmtSize: 16, format: 1, channels: 2,
    sampleRate: 44100, byteRate: 44100 * 4, blockAlign: 4, bits: 16, data: 'data', dataSize: left.length * 4 });
  const exp = (x) => (x !== x ? 0 : Math.max(-32767, Math.min(32767, Math.round(x * 32767))));
  for (let i = 0; i < left.length; i++) {
    assert.equal(w.L[i], exp(left[i]), 'L ' + i);
    assert.equal(w.R[i], exp(right[i]), 'R ' + i);
  }
  // AudioBuffer-like: same bytes; mono buffers are duplicated
  const ab = { numberOfChannels: 2, length: left.length, sampleRate: 44100, getChannelData: (c) => (c ? right : left) };
  assert.deepEqual(new Uint8Array(X.toWAV(ab)), new Uint8Array(buf));
  const mono = readWav(X.toWAV({ numberOfChannels: 1, length: 3, sampleRate: 48000, getChannelData: () => Float32Array.from([0.5, -0.5, 0]) }));
  assert.equal(mono.h.sampleRate, 48000);
  assert.deepEqual([...mono.L], [...mono.R]);
  assert.throws(() => X.toWAV(null), /Export\.toWAV/);
});

test('zipStored: re-read in JS (CRC, sizes, UTF-8 names, flag 11, method 0, DOS 1980-01-01) and by an external tool', () => {
  const big = new Uint8Array(70000);
  for (let i = 0; i < big.length; i++) big[i] = (i * 31 + (i >> 7)) & 255;
  const entries = [
    { name: '01-bateria.wav', data: big },
    { name: 'Ação ♪ — notas.txt', data: 'Olá, música!\r\nçãõ 🎵' },
    { name: 'vazio.bin', data: new Uint8Array(0) },
    { name: 'pasta/arquivo.dat', data: new Uint16Array([1, 2, 3]).buffer }
  ];
  const z = X.zipStored(entries);
  assert.ok(z instanceof Uint8Array);
  const files = readZip(z);
  assert.equal(files.length, entries.length);
  for (let i = 0; i < entries.length; i++) {
    const f = files[i], d = typeof entries[i].data === 'string' ? Buffer.from(entries[i].data, 'utf8') : new Uint8Array(entries[i].data.buffer ? entries[i].data.buffer : entries[i].data);
    assert.equal(f.name, entries[i].name);
    assert.equal(f.flags & 0x0800, 0x0800, 'UTF-8 flag');
    assert.equal(f.method, 0, 'stored');
    assert.equal(f.time, 0);
    assert.equal(f.date, (0 << 9) | (1 << 5) | 1, '1980-01-01');
    assert.equal(f.csize, d.length);
    assert.equal(f.usize, d.length);
    assert.deepEqual([...f.data], [...d]);
    assert.equal(f.crc, X.crc32(d));
  }
  assert.deepEqual(X.zipStored(entries), z, 'deterministic');
  assert.throws(() => X.zipStored([{ name: '', data: 'x' }]), /Export\.zipStored/);
  // external check: python zipfile and/or unzip -t
  const dir = tmpDir(), zp = path.join(dir, 't.zip');
  fs.writeFileSync(zp, z);
  let checked = 0;
  try {
    const py = 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint("\\n".join(i.filename+"|"+str(i.file_size)+"|"+str(i.compress_type)+"|"+str(i.date_time[:3]) for i in z.infolist()))';
    const out = cp.execFileSync('python3', ['-I', '-c', py, zp], { encoding: 'utf8' }).trim().split('\n');
    assert.deepEqual(out, entries.map((e, i) => e.name + '|' + files[i].usize + '|0|(1980, 1, 1)'));
    checked++;
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  try {
    const out = cp.execFileSync('unzip', ['-t', zp], { encoding: 'utf8' });
    assert.match(out, /No errors detected/);
    checked++;
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  fs.rmSync(dir, { recursive: true, force: true });
  if (!checked) console.log('# no python3/unzip available: ZIP checked in JS only');
});

test('stemGroups: role -> group, chords* -> Harmonia, bus fallback, mutes left out, empty groups omitted', () => {
  const song = { tracks: [
    { id: 'd', role: 'drums' }, { id: 'p', role: 'perc' }, { id: 'b', role: 'bass' }, { id: 'c', role: 'chords' }, { id: 'c2', role: 'chords2' },
    { id: 'pad', role: 'pad' }, { id: 'a', role: 'arp' }, { id: 'l', role: 'lead' }, { id: 'ct', role: 'counter' }, { id: 'v', role: 'vox' },
    { id: 'f', role: 'fx' }, { id: 't', role: 'texture' }, { id: 'x', role: 'weird', bus: 'lead' }, { id: 'y', role: 'weird' }] };
  song.tracks[4].role = 'chords';                      // chords2 is a track id in the composer, role 'chords'
  const g = X.stemGroups(song);
  assert.deepEqual(g.map((x) => [x.id, x.label, x.tracks]), [
    ['drums', 'Bateria', ['d', 'p']], ['bass', 'Baixo', ['b']], ['harmony', 'Harmonia', ['c', 'c2', 'pad', 'a', 'y']],
    ['melody', 'Melodia', ['l', 'ct', 'v', 'x']], ['fx', 'FX', ['f', 't']]]);
  const g2 = X.stemGroups(song, { b: true, f: true, t: true });
  assert.deepEqual(g2.map((x) => x.id), ['drums', 'harmony', 'melody']);
  assert.equal(X.slug('Harmonia 2'), 'harmonia-2');
  assert.equal(X.slug('  Ação! Percussão  '), 'acao-percussao');
  assert.equal(X.slug('♪♪'), 'faixa');
});

test('renderStems (per track): NN-slug.wav + LEIA-ME.txt, mutes excluded, equal lengths, valid zip, progress', async () => {
  const song = song4({ nonlinear: true });
  let prog = [];
  const res = await X.renderStems(song, { instruments: REG, mutes: { perc: true }, onProgress: (f) => prog.push(f) });
  assert.deepEqual(res.files.map((f) => f.name), ['01-bateria.wav', '02-baixo.wav', '03-pad-quente.wav', '04-melodia-acao.wav', 'LEIA-ME.txt']);
  const len = E.tickToSample(song, song.totalTicks, 44100) + 3 * 44100;
  for (const f of res.files.slice(0, -1)) {
    const w = readWav(f.data);
    assert.equal(w.h.sampleRate, 44100);
    assert.equal(w.n, len, f.name);
    let pk = 0;
    for (let i = 0; i < w.n; i++) pk = Math.max(pk, Math.abs(w.L[i]));
    assert.ok(pk > 100, f.name + ' not silent');
  }
  const txt = new TextDecoder().decode(res.files[res.files.length - 1].data);
  assert.ok(txt.includes('\r\n') && !/[^\r]\n/.test(txt), 'CRLF line ends');
  for (const s of ['Canção de Teste', 'House', 'Feliz', 'Festa', 'C ionian', 'BPM: 120', 'Semente: stems-ção', 'A soma dos stems ≈ mix sem limitador', '04-melodia-acao.wav'])
    assert.ok(txt.includes(s), 'LEIA-ME has ' + s);
  assert.ok(!txt.includes('Percussão'), 'muted track not listed');
  const z = readZip(res.zip);
  assert.deepEqual(z.map((f) => f.name), res.files.map((f) => f.name));
  for (let i = 0; i < z.length; i++) assert.equal(z[i].crc, X.crc32(res.files[i].data));
  assert.ok(prog.length >= 5 && prog[prog.length - 1] === 1);
  for (let i = 1; i < prog.length; i++) assert.ok(prog[i] >= prog[i - 1] - 1e-12, 'monotonic progress');
  // grouped
  const gr = await X.renderStems(song, { instruments: REG, grouped: true, makeupDb: -3 });
  assert.deepEqual(gr.files.map((f) => f.name), ['01-bateria.wav', '02-baixo.wav', '03-harmonia.wav', '04-melodia.wav', 'LEIA-ME.txt']);
  assert.match(new TextDecoder().decode(gr.files[4].data), /01-bateria\.wav — Bateria \(drums, perc\)/);
});

test('stems sum to the mix before the limiter (linear chain, same make-up), 16-bit decoded', async () => {
  const song = song4({ nonlinear: false, bars: 6 });
  const makeupDb = -4;
  const mix = E.renderSync(song, { instruments: REG, makeupDb, loopSeam: false });
  assert.ok(mix.peak < Math.pow(10, -1 / 20) * 0.97, 'mix below the ceiling: limiter transparent');
  const m = readWav(X.toWAV(mix));
  for (const grouped of [false, true]) {
    const res = await X.renderStems(song, { instruments: REG, makeupDb, grouped });
    const sumL = new Float64Array(m.n), sumR = new Float64Array(m.n);
    for (const f of res.files) {
      if (!f.name.endsWith('.wav')) continue;
      const w = readWav(f.data);
      assert.equal(w.n, m.n);
      for (let i = 0; i < w.n; i++) { sumL[i] += w.L[i]; sumR[i] += w.R[i]; }
    }
    const e = Math.max(errDb(Float64Array.from(m.L), sumL), errDb(Float64Array.from(m.R), sumR));
    assert.ok(e < -60, (grouped ? 'grouped' : 'per track') + ': stem sum vs mix ' + e.toFixed(1) + ' dB');
  }
  // without makeupDb the mix make-up is computed first and used for every stem
  const auto = await X.renderStems(song, { instruments: REG });
  const r = E.renderSync(song, { instruments: REG, loopSeam: false });
  assert.match(new TextDecoder().decode(auto.files[auto.files.length - 1].data), new RegExp('make-up: ' + String(Math.round(r.makeupDb * 100) / 100).replace('.', '\\.') + ' dB'));
});

test('renderStems: cancel rejects with Error("cancelled"); invalid song rejects', async () => {
  const cancel = { cancelled: false };
  const p = X.renderStems(song4(), { instruments: REG, makeupDb: 0, cancel, onProgress: (f) => { if (f > 0.3) cancel.cancelled = true; } });
  await assert.rejects(p, (e) => e instanceof Error && e.message === 'cancelled');
  await assert.rejects(X.renderStems(null, {}), /Export\.renderStems/);
});
