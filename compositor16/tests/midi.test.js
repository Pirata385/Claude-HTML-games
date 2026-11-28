// Tests for js/midi.js (Standard MIDI File export). Run: node --test tests/midi.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MIDI = require('../js/midi.js');

/** Minimal SMF parser: returns { format, ntrks, division, tracks: [[{tick, status, data, meta?}]] } */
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

function fixtureSong() {
  return {
    format: 'c16-song', version: 1, seed: 'teste', title: 'Ruínas de Cristal',
    params: { seed: 'teste', style: 'dungeon', tonic: 2, mode: 'dorian', bpm: 125, length: 'short', complexity: 0.5 },
    style: 'dungeon', tonic: 2, mode: 'dorian', keyName: 'D Dórico', bpm: 125, timeSig: [3, 4],
    ticksPerBeat: 48, ticksPerBar: 144, swing: 0, totalTicks: 576, durationSec: 576 / 48 * 60 / 125,
    loop: { startTick: 144, endTick: 576 }, echo: { delayMs: 96, feedback: 0.3, mix: 0.2 },
    sections: [
      { id: 's0', name: 'intro', label: 'Introdução', startTick: 0, lengthTicks: 144, tonic: 2, mode: 'dorian', chords: [] },
      { id: 's1', name: 'A', label: 'Tema A', startTick: 144, lengthTicks: 432, tonic: 2, mode: 'dorian', chords: [] },
    ],
    channels: [
      { id: 'lead', name: 'Melodia', role: 'lead', instrument: 'square50', volume: 0.8, pan: 0, echo: 0.2,
        notes: [
          { tick: 0, dur: 48, midi: 74, vel: 0.9 },
          { tick: 48, dur: 96, midi: 76, vel: 0.7, vibrato: 0.5 },
          { tick: 96, dur: 48, midi: 76, vel: 0.7 },            // overlaps the previous same pitch
          { tick: 144, dur: 432, midi: 77, vel: 1, slide: -2 },
        ] },
      { id: 'harmony', name: 'Harmonia', role: 'harmony', instrument: 'strings', volume: 0.5, pan: -0.5, echo: 0.4,
        notes: [
          { tick: 0, dur: 144, midi: 62, vel: 0.5 }, { tick: 0, dur: 144, midi: 65, vel: 0.5 }, { tick: 0, dur: 144, midi: 69, vel: 0.5 },
          { tick: 144, dur: 144, midi: 62, vel: 0.5 }, { tick: 144, dur: 144, midi: 67, vel: 0.5 },
        ] },
      { id: 'drums', name: 'Bateria', role: 'drums', instrument: 'kit', volume: 0.7, pan: 0, echo: 0,
        notes: [{ tick: 0, dur: 12, midi: 36, vel: 1 }, { tick: 48, dur: 12, midi: 38, vel: 0.8 }, { tick: 48, dur: 12, midi: 42, vel: 0.5 }] },
    ],
  };
}

test('header: MThd, format 1, one track per channel + conductor, division 48', () => {
  const song = fixtureSong();
  const bytes = MIDI.fromSong(song);
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual(Array.from(bytes.slice(0, 14)), [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 4, 0, 48]);
  const smf = parseSMF(bytes);
  assert.equal(smf.format, 1);
  assert.equal(smf.ntrks, song.channels.length + 1);
  assert.equal(smf.division, 48);
});

test('conductor track: tempo, time signature, key signature, markers', () => {
  const smf = parseSMF(MIDI.fromSong(fixtureSong()));
  const cond = smf.tracks[0];
  const tempo = cond.find((e) => e.meta === 0x51);
  assert.ok(tempo, 'tempo meta present');
  assert.equal(tempo.tick, 0);
  const us = tempo.data[0] << 16 | tempo.data[1] << 8 | tempo.data[2];
  assert.equal(us, Math.round(60000000 / 125));
  const tsig = cond.find((e) => e.meta === 0x58);
  assert.deepEqual(tsig.data, [3, 2, 24, 8]);
  const ksig = cond.find((e) => e.meta === 0x59);
  assert.deepEqual(ksig.data, [0, 0], 'D dorian uses the C major signature');
  const markers = cond.filter((e) => e.meta === 0x06).map((e) => [e.tick, Buffer.from(e.data).toString('utf8')]);
  assert.deepEqual(markers, [[0, 'Introdução'], [144, 'Tema A'], [144, 'loopStart'], [576, 'loopEnd']]);
  const name = cond.find((e) => e.meta === 0x03);
  assert.equal(Buffer.from(name.data).toString('utf8'), 'Ruínas de Cristal');
});

test('notes: every note-on has a matching later note-off, drums on channel 10', () => {
  const song = fixtureSong();
  const smf = parseSMF(MIDI.fromSong(song));
  song.channels.forEach((ch, idx) => {
    const tr = smf.tracks[idx + 1];
    const name = tr.find((e) => e.meta === 0x03);
    assert.equal(Buffer.from(name.data).toString('utf8'), ch.name);
    const voice = tr.filter((e) => e.status < 0xf0 && (e.status & 0xf0) !== 0xb0 && (e.status & 0xf0) !== 0xc0);
    const chans = new Set(voice.map((e) => e.status & 0x0f));
    assert.equal(chans.size, 1, 'one MIDI channel per track');
    const mc = [...chans][0];
    if (ch.role === 'drums') assert.equal(mc, 9); else assert.notEqual(mc, 9);
    const active = new Map();
    let ons = 0;
    for (const e of voice) {
      const kind = e.status & 0xf0;
      const key = e.data[0];
      if (kind === 0x90 && e.data[1] > 0) {
        assert.ok(!active.get(key), `pitch ${key} retriggered while still on (track ${ch.id}, tick ${e.tick})`);
        active.set(key, e.tick);
        ons++;
      } else if (kind === 0x80 || (kind === 0x90 && e.data[1] === 0)) {
        assert.ok(active.has(key), `note-off without note-on (track ${ch.id}, pitch ${key})`);
        assert.ok(e.tick > active.get(key), 'note-off after its note-on');
        active.delete(key);
      }
    }
    assert.equal(active.size, 0, 'all notes released');
    assert.equal(ons, ch.notes.length, 'one note-on per song note');
  });
});

test('overlapping same-pitch notes are cut, velocities scaled, notes start on their tick', () => {
  const smf = parseSMF(MIDI.fromSong(fixtureSong()));
  const lead = smf.tracks[1].filter((e) => (e.status & 0xf0) === 0x90 || (e.status & 0xf0) === 0x80);
  const on76 = lead.filter((e) => (e.status & 0xf0) === 0x90 && e.data[0] === 76).map((e) => e.tick);
  const off76 = lead.filter((e) => (e.status & 0xf0) === 0x80 && e.data[0] === 76).map((e) => e.tick);
  assert.deepEqual(on76, [48, 96]);
  assert.deepEqual(off76, [96, 144]);
  const first = lead.find((e) => (e.status & 0xf0) === 0x90);
  assert.equal(first.tick, 0);
  assert.equal(first.data[1], Math.round(0.9 * 127));
});

test('program changes and controllers per track; deterministic bytes', () => {
  const song = fixtureSong();
  const a = MIDI.fromSong(song);
  const b = MIDI.fromSong(JSON.parse(JSON.stringify(song)));
  assert.deepEqual(Array.from(a), Array.from(b));
  const smf = parseSMF(a);
  const prog = (tr) => tr.find((e) => (e.status & 0xf0) === 0xc0).data[0];
  assert.equal(prog(smf.tracks[1]), MIDI.PROGRAMS.square50);
  assert.equal(prog(smf.tracks[2]), MIDI.PROGRAMS.strings);
  assert.equal(prog(smf.tracks[3]), MIDI.KIT_PROGRAMS.kit);
  const pan = smf.tracks[2].find((e) => (e.status & 0xf0) === 0xb0 && e.data[0] === 10);
  assert.equal(pan.data[1], Math.round(64 - 0.5 * 63));
});

test('works with a song from the real composer when available', (t) => {
  let Composer;
  try { Composer = require('../js/composer.js'); } catch (e) { t.skip('js/composer.js not available'); return; }
  const song = Composer.compose({ seed: 'midi-teste', length: 'short' });
  const smf = parseSMF(MIDI.fromSong(song));
  assert.equal(smf.ntrks, song.channels.length + 1);
  let ons = 0;
  smf.tracks.slice(1).forEach((tr) => tr.forEach((e) => { if ((e.status & 0xf0) === 0x90 && e.data[1] > 0) ons++; }));
  assert.ok(ons > 0 && ons <= song.channels.reduce((s, c) => s + c.notes.length, 0));
});
