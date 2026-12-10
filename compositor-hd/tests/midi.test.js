// Tests for js/midi.js (Standard MIDI File export of a Song v2). Run: node --test tests/midi.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const MIDI = require('../js/midi.js');

const SRC = path.join(__dirname, '..', 'js', 'midi.js');

/** Minimal SMF parser: { format, ntrks, division, tracks: [[{tick, status, meta?, data}]] }. */
function parseSMF(bytes) {
  let p = 0;
  const u32 = () => { const v = (bytes[p] << 24 | bytes[p + 1] << 16 | bytes[p + 2] << 8 | bytes[p + 3]) >>> 0; p += 4; return v; };
  const u16 = () => { const v = bytes[p] << 8 | bytes[p + 1]; p += 2; return v; };
  const str4 = () => { const s = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]); p += 4; return s; };
  const vlq = () => { let v = 0, b; do { b = bytes[p++]; v = v * 128 + (b & 0x7f); } while (b & 0x80); return v; };
  assert.equal(str4(), 'MThd');
  assert.equal(u32(), 6);
  const format = u16(), ntrks = u16(), division = u16();
  const tracks = [];
  for (let t = 0; t < ntrks; t++) {
    assert.equal(str4(), 'MTrk', 'track ' + t + ' header');
    const len = u32();
    const end = p + len;
    const events = [];
    let tick = 0, running = 0;
    while (p < end) {
      tick += vlq();
      let status = bytes[p];
      if (status & 0x80) p++; else status = running;
      if (status === 0xff) {
        const type = bytes[p++];
        const l = vlq();
        events.push({ tick, status, meta: type, data: Array.from(bytes.slice(p, p + l)) });
        p += l;
      } else {
        running = status;
        const n = (status & 0xf0) === 0xc0 || (status & 0xf0) === 0xd0 ? 1 : 2;
        events.push({ tick, status, data: Array.from(bytes.slice(p, p + n)) });
        p += n;
      }
    }
    assert.equal(p, end, 'track ' + t + ' length matches its content');
    const last = events[events.length - 1];
    assert.equal(last.meta, 0x2f, 'track ' + t + ' ends with End Of Track');
    tracks.push(events);
  }
  assert.equal(p, bytes.length, 'no trailing bytes');
  return { format, ntrks, division, tracks };
}

const text = (e) => Buffer.from(e.data).toString('utf8');
const cc = (tr, num) => tr.filter((e) => (e.status & 0xf0) === 0xb0 && e.data[0] === num).map((e) => e.data[1]);

function mix(volumeDb, pan, reverb, delay) {
  return { volumeDb, pan, width: 1, sends: { reverb, delay }, eq: { hpf: 0, lpf: 0, low: { f: 100, g: 0 }, mid: { f: 1000, g: 0, q: 1 }, high: { f: 8000, g: 0 } }, drive: null, comp: null, duck: null };
}

function fixtureSong() {
  const TPB = 96, BAR = 384;
  return {
    format: 'hd-song', version: 2, generator: 'compositor-hd/1', seed: 'neon-garoa-42',
    params: { seed: 'neon-garoa-42', genre: 'trap', mood: 'sombrio', vibe: 'noite', tonic: 6, mode: 'aeolian', bpm: 142, length: 'short', energy: 0.7, complexity: 0.5 },
    title: 'Garoa de Néon', genre: 'trap', mood: 'sombrio', vibe: 'noite', labels: { genre: 'Trap', mood: 'Sombrio', vibe: 'Noite na cidade' },
    tonic: 6, mode: 'aeolian', keyName: 'F# Menor', bpm: 142, timeSig: [4, 4], ticksPerBeat: TPB, ticksPerBar: BAR, stepsPerBar: 16,
    swing: { amount: 0, unit: 16 }, totalTicks: 4 * BAR, durationSec: 4 * BAR / TPB * 60 / 142,
    loop: { startTick: BAR, endTick: 3 * BAR },
    energyCurve: [{ tick: 0, energy: 0.3 }, { tick: BAR, energy: 0.8 }, { tick: 3 * BAR, energy: 0.3 }, { tick: 4 * BAR, energy: 0.3 }],
    sections: [
      { id: 'intro', type: 'intro', label: 'Intro', index: 0, startTick: 0, lengthTicks: BAR, bars: 1, energy: 0.3, tonic: 6, mode: 'aeolian', transitionIn: 'none', chords: [] },
      { id: 'chorus1', type: 'chorus', label: 'Refrão 1', index: 0, startTick: BAR, lengthTicks: 2 * BAR, bars: 2, energy: 0.8, tonic: 6, mode: 'aeolian', transitionIn: 'riser', chords: [] },
      { id: 'outro', type: 'outro', label: 'Outro', index: 0, startTick: 3 * BAR, lengthTicks: BAR, bars: 1, energy: 0.3, tonic: 6, mode: 'aeolian', transitionIn: 'none', chords: [] },
    ],
    tracks: [
      { id: 'drums', name: 'Bateria', role: 'drums', instrument: 'kitTrap', params: {}, bus: 'drums', mix: mix(0, 0, 0.08, 0),
        notes: [{ tick: 0, dur: 24, midi: 36, vel: 1 }, { tick: 96, dur: 24, midi: 42, vel: 0.5, accent: true }, { tick: 192, dur: 24, midi: 39, vel: 0.9 }] },
      { id: 'bass', name: 'Baixo', role: 'bass', instrument: 'bass808', params: { drive: 0.3 }, bus: 'bass', mix: mix(-6, 0, 0, 0),
        notes: [{ tick: 0, dur: 192, midi: 30, vel: 0.9 }, { tick: 96, dur: 96, midi: 30, vel: 0.8, glide: true }, { tick: 384, dur: 384, midi: 42, vel: 0.85, bend: -12 }] },
      { id: 'chords', name: 'Harmonia', role: 'chords', instrument: 'piano', params: {}, bus: 'music', mix: mix(-7, -0.25, 0.2, 0),
        notes: [{ tick: 0, dur: 384, midi: 54, vel: 0.6 }, { tick: 0, dur: 384, midi: 57, vel: 0.6 }, { tick: 0, dur: 384, midi: 61, vel: 0.6 }] },
      { id: 'lead', name: 'Lead', role: 'lead', instrument: 'bells', params: {}, bus: 'lead', mix: mix(-5, 1, 0.25, 0.5),
        notes: [{ tick: 384, dur: 96, midi: 78, vel: 1, accent: true }, { tick: 480, dur: 48, midi: 76, vel: 0.7 }] },
      { id: 'perc', name: 'Percussão', role: 'perc', instrument: 'kit808', params: {}, bus: 'drums', mix: mix(-8, 0.2, 0, 0),
        notes: [{ tick: 48, dur: 24, midi: 56, vel: 0.6 }] },
      { id: 'texture', name: 'Textura', role: 'texture', instrument: 'vinyl', params: {}, bus: 'fx', mix: mix(-18, 0, 0, 0),
        notes: [{ tick: 0, dur: 1536, midi: 60, vel: 0.5 }] },
    ],
    automation: [], buses: {}, fx: {}, master: {}, stats: {},
  };
}

test('header: MThd, format 1, conductor + one track per song track, division 96', () => {
  const song = fixtureSong();
  const bytes = MIDI.fromSong(song);
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual(Array.from(bytes.slice(0, 14)), [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, song.tracks.length + 1, 0, 96]);
  const smf = parseSMF(bytes);
  assert.equal(smf.format, 1);
  assert.equal(smf.ntrks, song.tracks.length + 1);
  assert.equal(smf.division, 96);
});

test('conductor track: title, seed text, tempo, time signature, key signature, section and loop markers', () => {
  const song = fixtureSong();
  const cond = parseSMF(MIDI.fromSong(song)).tracks[0];
  assert.equal(text(cond.find((e) => e.meta === 0x03)), 'Garoa de Néon');
  assert.equal(text(cond.find((e) => e.meta === 0x01)), 'Compositor HD — semente: neon-garoa-42');
  const tempo = cond.find((e) => e.meta === 0x51);
  assert.equal(tempo.tick, 0);
  assert.equal(tempo.data[0] << 16 | tempo.data[1] << 8 | tempo.data[2], Math.round(60000000 / 142));
  assert.deepEqual(cond.find((e) => e.meta === 0x58).data, [4, 2, 24, 8]);
  // F# aeolian -> A major signature (3 sharps), minor flag
  assert.deepEqual(cond.find((e) => e.meta === 0x59).data, [3, 1]);
  const markers = cond.filter((e) => e.meta === 0x06).map((e) => [e.tick, text(e)]);
  assert.deepEqual(markers, [[0, 'Intro'], [384, 'Refrão 1'], [384, 'loopStart'], [1152, 'Outro'], [1152, 'loopEnd']]);
  // every track ends at the same tick (song end)
  const smf = parseSMF(MIDI.fromSong(song));
  smf.tracks.forEach((tr, i) => assert.equal(tr[tr.length - 1].tick, song.totalTicks, 'track ' + i + ' end'));
});

test('time and key signatures: 6/8 compound, 12/8, 3/4, flats and modes', () => {
  const s = fixtureSong();
  s.timeSig = [6, 8];
  assert.deepEqual(parseSMF(MIDI.fromSong(s)).tracks[0].find((e) => e.meta === 0x58).data, [6, 3, 36, 8]);
  s.timeSig = [12, 8];
  assert.deepEqual(parseSMF(MIDI.fromSong(s)).tracks[0].find((e) => e.meta === 0x58).data, [12, 3, 36, 8]);
  s.timeSig = [3, 4];
  assert.deepEqual(parseSMF(MIDI.fromSong(s)).tracks[0].find((e) => e.meta === 0x58).data, [3, 2, 24, 8]);
  const ks = (tonic, mode) => { s.tonic = tonic; s.mode = mode; return parseSMF(MIDI.fromSong(s)).tracks[0].find((e) => e.meta === 0x59).data; };
  assert.deepEqual(ks(0, 'ionian'), [0, 0]);
  assert.deepEqual(ks(2, 'dorian'), [0, 0], 'D dorian = C major signature');
  assert.deepEqual(ks(5, 'ionian'), [0xff, 0], 'F major = 1 flat');
  assert.deepEqual(ks(4, 'phrygian'), [0, 0], 'E phrygian = C major signature');
  assert.deepEqual(ks(0, 'aeolian'), [(-3) & 0xff, 1], 'C minor = 3 flats');
  assert.deepEqual(ks(9, 'harmonicMinor'), [0, 1]);
});

test('tracks: names, programs (§8), drums and perc kits on channel 10 with GS programs', () => {
  const song = fixtureSong();
  const smf = parseSMF(MIDI.fromSong(song));
  const expectedProgram = { drums: 25, bass: 38, chords: 0, lead: 14, perc: 25, texture: 96 };
  const usedMelodic = new Set();
  song.tracks.forEach((t, i) => {
    const tr = smf.tracks[i + 1];
    assert.equal(text(tr.find((e) => e.meta === 0x03)), t.name);
    const voice = tr.filter((e) => e.status < 0xf0);
    const chans = new Set(voice.map((e) => e.status & 0x0f));
    assert.equal(chans.size, 1, 'one MIDI channel per track');
    const mc = [...chans][0];
    if (t.role === 'drums' || t.role === 'perc') assert.equal(mc, 9, t.id + ' on channel 10');
    else { assert.notEqual(mc, 9); assert.ok(!usedMelodic.has(mc), 'melodic channels are unique'); usedMelodic.add(mc); }
    const pc = tr.find((e) => (e.status & 0xf0) === 0xc0);
    assert.equal(pc.tick, 0);
    assert.equal(pc.data[0], expectedProgram[t.id], t.id + ' program');
  });
});

test('program table matches DESIGN.md §8 and every kit has a GS program', () => {
  const P = MIDI.PROGRAMS;
  const expected = { supersaw: 81, sawLead: 81, squareLead: 80, pluck: 84, padWarm: 89, padAir: 88, choirPad: 52, strings: 48, brass: 61, epianoFM: 4, piano: 0, organ: 16, bells: 14, mallet: 12, gtrClean: 27, gtrCrunch: 29, gtrDist: 30, gtrAcoustic: 25, bassFinger: 33, bassPick: 34, bass808: 38, sub: 38, reese: 39, acid: 87, synthBass: 38, fmBass: 39, cowbellPhonk: 113, vocalChop: 54, riser: 98, downlifter: 98, impact: 118, noiseSweep: 98, reverseCrash: 119, vinyl: 96, rain: 96 };
  assert.deepEqual(P, expected);
  assert.deepEqual(MIDI.KIT_PROGRAMS, { kitAcoustic: 0, kitBreak: 0, kitFunk: 0, kitMetal: 16, kit909: 24, kitSynthwave: 24, kit808: 25, kitTrap: 25, kitLofi: 25 });
});

test('controllers: CC7 = round(127·√dbToGain(volumeDb)), CC10 pan, CC91 reverb, CC94 delay', () => {
  const song = fixtureSong();
  const smf = parseSMF(MIDI.fromSong(song));
  song.tracks.forEach((t, i) => {
    const tr = smf.tracks[i + 1];
    const expVol = Math.round(127 * Math.sqrt(Math.pow(10, t.mix.volumeDb / 20)));
    assert.deepEqual(cc(tr, 7), [expVol], t.id + ' CC7');
    assert.deepEqual(cc(tr, 10), [Math.max(0, Math.min(127, Math.round(64 + t.mix.pan * 63)))], t.id + ' CC10');
    assert.deepEqual(cc(tr, 91), [Math.round(t.mix.sends.reverb * 127)], t.id + ' CC91');
    assert.deepEqual(cc(tr, 94), [Math.round(t.mix.sends.delay * 127)], t.id + ' CC94');
  });
  assert.equal(MIDI.volumeCC(0), 127);
  assert.equal(MIDI.volumeCC(-6), 90);
  assert.equal(MIDI.volumeCC(-18), 45);
  assert.equal(MIDI.volumeCC(12), 127, 'clamped');
  assert.equal(MIDI.volumeCC(-200), 0);
  assert.equal(MIDI.volumeCC(undefined), 127, 'missing volume = 0 dB');
  for (let db = -60; db <= 12; db += 0.5) {
    assert.ok(Math.abs(MIDI.dbToGain(db) - Math.pow(10, db / 20)) <= 1e-12 * Math.pow(10, db / 20) + 1e-15, 'dbToGain ' + db);
  }
});

test('notes: every note-on has one later note-off, overlaps cut, accent adds .15 velocity', () => {
  const song = fixtureSong();
  const smf = parseSMF(MIDI.fromSong(song));
  song.tracks.forEach((t, i) => {
    const tr = smf.tracks[i + 1];
    const active = new Map();
    let ons = 0;
    tr.forEach((e) => {
      const type = e.status & 0xf0;
      if (type === 0x90 && e.data[1] > 0) {
        assert.ok(!active.has(e.data[0]), t.id + ': no double note-on for pitch ' + e.data[0] + ' at ' + e.tick);
        active.set(e.data[0], e.tick);
        ons++;
      } else if (type === 0x80 || (type === 0x90 && e.data[1] === 0)) {
        assert.ok(active.has(e.data[0]), t.id + ': note-off without note-on');
        assert.ok(e.tick > active.get(e.data[0]), 'note-off after its note-on');
        active.delete(e.data[0]);
      }
    });
    assert.equal(active.size, 0, t.id + ': all notes closed');
    assert.ok(ons >= 1 && ons <= t.notes.length);
  });
  // bass: overlapping same pitch at 96 cuts the first note there
  const bass = smf.tracks[2].filter((e) => (e.status & 0xf0) === 0x80 || (e.status & 0xf0) === 0x90).map((e) => [e.tick, e.status & 0xf0, e.data[0], e.data[1]]);
  assert.deepEqual(bass.slice(0, 4), [[0, 0x90, 30, Math.round(0.9 * 127)], [96, 0x80, 30, 64], [96, 0x90, 30, Math.round(0.8 * 127)], [192, 0x80, 30, 64]]);
  // lead: accented note velocity = round((1 + .15)·127) clamped to 127; drums accent 0.5 -> 0.65
  const leadOn = smf.tracks[4].filter((e) => (e.status & 0xf0) === 0x90).map((e) => e.data[1]);
  assert.deepEqual(leadOn, [127, Math.round(0.7 * 127)]);
  const drumOn = smf.tracks[1].filter((e) => (e.status & 0xf0) === 0x90).map((e) => [e.data[0], e.data[1]]);
  assert.deepEqual(drumOn, [[36, 127], [42, Math.round(0.65 * 127)], [39, Math.round(0.9 * 127)]]);
});

test('same start, same pitch keeps only the later note; offs precede ons at equal ticks', () => {
  const song = fixtureSong();
  song.tracks = [{ id: 'lead', name: 'Lead', role: 'lead', instrument: 'sawLead', mix: mix(0, 0, 0, 0),
    notes: [{ tick: 0, dur: 96, midi: 72, vel: 0.5 }, { tick: 0, dur: 48, midi: 72, vel: 0.9 }, { tick: 48, dur: 48, midi: 74, vel: 0.7 }, { tick: 96, dur: 96, midi: 74, vel: 0.7 }] }];
  const tr = parseSMF(MIDI.fromSong(song)).tracks[1];
  const notes = tr.filter((e) => (e.status & 0xf0) === 0x80 || (e.status & 0xf0) === 0x90).map((e) => [e.tick, e.status & 0xf0, e.data[0]]);
  assert.deepEqual(notes, [[0, 0x90, 72], [48, 0x80, 72], [48, 0x90, 74], [96, 0x80, 74], [96, 0x90, 74], [192, 0x80, 74]]);
  const firstOn = tr.find((e) => (e.status & 0xf0) === 0x90);
  assert.equal(firstOn.data[1], Math.round(0.9 * 127), 'the later of two same-start notes wins');
});

test('limits: at most 15 tracks, melodic channels skip 10, unknown instruments get a fallback program', () => {
  const song = fixtureSong();
  const base = song.tracks[2];
  song.tracks = [];
  for (let i = 0; i < 18; i++) song.tracks.push(Object.assign({}, base, { id: 'chords' + i, name: 'Faixa ' + i, instrument: i === 3 ? 'desconhecido' : 'piano' }));
  const smf = parseSMF(MIDI.fromSong(song));
  assert.equal(smf.ntrks, 16);
  const chans = smf.tracks.slice(1).map((tr) => tr.find((e) => (e.status & 0xf0) === 0xc0).status & 0x0f);
  assert.ok(!chans.includes(9));
  assert.equal(new Set(chans).size, 15);
  assert.equal(smf.tracks[4].find((e) => (e.status & 0xf0) === 0xc0).data[0], 80);
});

test('deterministic bytes, no mutation of the song, and invalid input throws a pt-BR error', () => {
  const song = fixtureSong();
  const before = JSON.stringify(song);
  const a = MIDI.fromSong(song);
  const b = MIDI.fromSong(JSON.parse(before));
  assert.deepEqual(Array.from(a), Array.from(b));
  assert.equal(JSON.stringify(song), before);
  assert.throws(() => MIDI.fromSong(null), /^Error: MIDI\.fromSong: song inválida$/);
  assert.throws(() => MIDI.fromSong({ channels: [] }), /MIDI\.fromSong/);
  // empty song still produces a valid file
  const smf = parseSMF(MIDI.fromSong({ tracks: [], bpm: 120 }));
  assert.equal(smf.ntrks, 1);
});

test('long UTF-8 names are cut on a character boundary; song without loop has no loop markers', () => {
  const song = fixtureSong();
  song.title = 'Ação '.repeat(80);
  song.loop = null;
  const cond = parseSMF(MIDI.fromSong(song)).tracks[0];
  const t = cond.find((e) => e.meta === 0x03);
  assert.ok(t.data.length <= 255);
  assert.ok(!text(t).includes('�'));
  assert.equal(cond.filter((e) => e.meta === 0x06 && /^loop/.test(text(e))).length, 0);
});

test('browser-style load: vm context without module defines HD.MIDI with the same output', () => {
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx, { filename: 'midi.js' });
  assert.ok(ctx.HD && ctx.HD.MIDI && typeof ctx.HD.MIDI.fromSong === 'function');
  const song = fixtureSong();
  assert.deepEqual(Array.from(ctx.HD.MIDI.fromSong(song)), Array.from(MIDI.fromSong(song)));
  // keeps an existing HD namespace
  const ctx2 = { HD: { RNG: {} } };
  vm.createContext(ctx2);
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx2);
  assert.ok(ctx2.HD.RNG && ctx2.HD.MIDI);
});

test('lint: midi.js uses no forbidden APIs (DESIGN.md §1/§11)', () => {
  const src = fs.readFileSync(SRC, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /Math\.random|\bDate\b|performance\.now|gaussian|crypto/);
  assert.doesNotMatch(src, /Math\.(sin|cos|tan|exp|log|log2|pow|tanh|atan|cbrt|hypot)\b/);
  assert.doesNotMatch(src, /TextEncoder|document|window\./, 'pure module');
});
