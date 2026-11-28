/*
 * Compositor 16-bit — Standard MIDI File export.
 *
 * C16.MIDI.fromSong(song) -> Uint8Array (SMF format 1)
 *   track 0      : conductor (title, tempo, time signature, key signature, section/loop markers)
 *   track 1..n   : one track per song channel (name, program, volume, pan, echo send, notes)
 * Drums go to MIDI channel 10 (index 9); melodic channels use 1..9, 11..16 in order.
 * Division = song.ticksPerBeat (48 ticks per quarter note), so song ticks map 1:1.
 * Pure function of the song: the same song always yields the same bytes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.C16 = root.C16 || {}; root.C16.MIDI = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DRUM_CHANNEL = 9;

  // General MIDI program (0-based) for each synth instrument key.
  const PROGRAMS = {
    square50: 80, square25: 80, square12: 80, sawlead: 81, fmlead: 87, brass: 61, flute: 73,
    strings: 48, choir: 52, organ: 16, epiano: 4, bell: 8, marimba: 12, harp: 46, guitar: 29,
    pizzicato: 45, pad: 89, fmbass: 38, synthbass: 39, tribass: 33, acbass: 32,
  };
  // GS drum-kit programs on channel 10 (standard, power, brush).
  const KIT_PROGRAMS = { kit: 0, kitRock: 16, kitSoft: 40 };

  // Semitones from a mode's tonic down to its parent major tonic (for the key signature).
  const MODE_TO_MAJOR = {
    ionian: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, aeolian: 9, locrian: 11,
    harmonicMinor: 9, melodicMinor: 9, phrygianDominant: 4,
    majorPentatonic: 0, minorPentatonic: 9, blues: 9,
  };
  const MINOR_KEYS = { aeolian: 1, harmonicMinor: 1, melodicMinor: 1, minorPentatonic: 1, blues: 1 };
  // Sharps (+) / flats (-) of the major key on each pitch class, conventional spelling.
  const MAJOR_SF = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];

  function clampInt(v, lo, hi) {
    v = Math.round(Number(v) || 0);
    return v < lo ? lo : v > hi ? hi : v;
  }

  function vlq(n) {
    n = Math.max(0, Math.floor(n));
    const bytes = [n & 0x7f];
    n = Math.floor(n / 128);
    while (n > 0) { bytes.unshift((n & 0x7f) | 0x80); n = Math.floor(n / 128); }
    return bytes;
  }

  function textBytes(str) {
    // Meta text as UTF-8 (most DAWs display it correctly; pt-BR names have accents).
    const bytes = Array.from(new TextEncoder().encode(String(str)));
    if (bytes.length <= 255) return bytes;
    let cut = 255;
    while (cut > 0 && (bytes[cut] & 0xc0) === 0x80) cut--; // never split a UTF-8 sequence
    return bytes.slice(0, cut);
  }

  function metaEvent(type, data) { return [0xff, type].concat(vlq(data.length), data); }

  /** Serializes absolute-tick events ({tick, order, bytes}) into an MTrk chunk. */
  function buildTrack(events, endTick) {
    events.sort((a, b) => a.tick - b.tick || a.order - b.order || a.seq - b.seq);
    const data = [];
    let last = 0;
    for (const ev of events) {
      data.push.apply(data, vlq(ev.tick - last));
      data.push.apply(data, ev.bytes);
      last = ev.tick;
    }
    data.push.apply(data, vlq(Math.max(0, endTick - last)));
    data.push(0xff, 0x2f, 0x00);
    const len = data.length;
    return [0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff].concat(data);
  }

  function keySignature(tonic, mode) {
    const toMajor = MODE_TO_MAJOR[mode] != null ? MODE_TO_MAJOR[mode] : 0;
    const majorPc = ((Number(tonic) - toMajor) % 12 + 12) % 12;
    return { sf: MAJOR_SF[majorPc], mi: MINOR_KEYS[mode] ? 1 : 0 };
  }

  /**
   * Notes of one channel with same-pitch overlaps resolved: a note that would still be
   * sounding when the same pitch starts again is cut at the new start, so every note-on
   * has exactly one matching note-off and no note-off ever silences a later note.
   */
  function cleanNotes(notes) {
    const list = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const tick = Math.max(0, Math.round(Number(n.tick) || 0));
      const dur = Math.max(1, Math.round(Number(n.dur) || 1));
      list.push({ tick, end: tick + dur, midi: clampInt(n.midi, 0, 127), vel: clampInt((n.vel == null ? 0.8 : n.vel) * 127, 1, 127), i });
    }
    list.sort((a, b) => a.tick - b.tick || a.i - b.i);
    const lastByPitch = {};
    const out = [];
    for (const n of list) {
      const prev = lastByPitch[n.midi];
      if (prev && prev.end > n.tick) {
        if (prev.tick >= n.tick) prev.dead = true; // same start: keep only the later one
        else prev.end = n.tick;
      }
      lastByPitch[n.midi] = n;
      out.push(n);
    }
    return out.filter((n) => !n.dead);
  }

  function fromSong(song) {
    if (!song || !Array.isArray(song.channels)) throw new Error('MIDI.fromSong: song inválida');
    const tpq = clampInt(song.ticksPerBeat || 48, 1, 0x7fff);
    const channels = song.channels.slice(0, 15);
    let endTick = Math.max(0, Math.round(song.totalTicks || 0));
    channels.forEach((ch) => (ch.notes || []).forEach((n) => { endTick = Math.max(endTick, Math.round(n.tick + n.dur)); }));

    const tracks = [];
    let seq = 0;
    const ev = (tick, order, bytes) => ({ tick: Math.max(0, Math.round(tick)), order, seq: seq++, bytes });

    // ---- Conductor track ----
    const cond = [];
    cond.push(ev(0, 0, metaEvent(0x03, textBytes(song.title || 'Compositor 16-bit'))));
    cond.push(ev(0, 0, metaEvent(0x01, textBytes('Compositor 16-bit — semente: ' + (song.seed || '')))));
    const usPerQuarter = clampInt(60000000 / (Number(song.bpm) || 120), 1, 0xffffff);
    cond.push(ev(0, 1, metaEvent(0x51, [(usPerQuarter >>> 16) & 0xff, (usPerQuarter >>> 8) & 0xff, usPerQuarter & 0xff])));
    const ts = Array.isArray(song.timeSig) ? song.timeSig : [4, 4];
    const num = clampInt(ts[0], 1, 255);
    const den = clampInt(ts[1], 1, 64);
    const denPow = Math.max(0, Math.round(Math.log2(den)));
    const compound = den === 8 && num % 3 === 0 && num > 3;
    cond.push(ev(0, 1, metaEvent(0x58, [num, denPow, compound ? 36 : 24, 8])));
    if (song.tonic != null && song.mode) {
      const ks = keySignature(song.tonic, song.mode);
      cond.push(ev(0, 1, metaEvent(0x59, [ks.sf & 0xff, ks.mi])));
    }
    (song.sections || []).forEach((s) => {
      cond.push(ev(s.startTick, 2, metaEvent(0x06, textBytes(s.label || s.name || 'Seção'))));
    });
    if (song.loop) {
      cond.push(ev(song.loop.startTick, 3, metaEvent(0x06, textBytes('loopStart'))));
      cond.push(ev(song.loop.endTick, 3, metaEvent(0x06, textBytes('loopEnd'))));
    }
    tracks.push(buildTrack(cond, endTick));

    // ---- One track per channel ----
    let nextMelodic = 0;
    channels.forEach((ch) => {
      const isDrum = ch.role === 'drums' || /^kit/.test(ch.instrument || '');
      let mc;
      if (isDrum) mc = DRUM_CHANNEL;
      else {
        if (nextMelodic === DRUM_CHANNEL) nextMelodic++;
        mc = Math.min(15, nextMelodic++);
      }
      const evs = [];
      evs.push(ev(0, 0, metaEvent(0x03, textBytes(ch.name || ch.id || 'Canal'))));
      const program = isDrum ? (KIT_PROGRAMS[ch.instrument] || 0) : (PROGRAMS[ch.instrument] != null ? PROGRAMS[ch.instrument] : 80);
      evs.push(ev(0, 1, [0xc0 | mc, program]));
      evs.push(ev(0, 1, [0xb0 | mc, 7, clampInt((ch.volume == null ? 0.8 : ch.volume) * 127, 0, 127)]));
      evs.push(ev(0, 1, [0xb0 | mc, 10, clampInt(64 + (Number(ch.pan) || 0) * 63, 0, 127)]));
      evs.push(ev(0, 1, [0xb0 | mc, 91, clampInt((Number(ch.echo) || 0) * 127, 0, 127)]));
      cleanNotes(ch.notes || []).forEach((n) => {
        // order 2 = note-off, 3 = note-on: at equal ticks offs come first.
        evs.push(ev(n.end, 2, [0x80 | mc, n.midi, 0x40]));
        evs.push(ev(n.tick, 3, [0x90 | mc, n.midi, n.vel]));
      });
      tracks.push(buildTrack(evs, endTick));
    });

    const ntrks = tracks.length;
    const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, (ntrks >>> 8) & 0xff, ntrks & 0xff, (tpq >>> 8) & 0x7f, tpq & 0xff];
    let total = header.length;
    tracks.forEach((t) => { total += t.length; });
    const out = new Uint8Array(total);
    out.set(header, 0);
    let off = header.length;
    tracks.forEach((t) => { out.set(t, off); off += t.length; });
    return out;
  }

  return { fromSong, PROGRAMS, KIT_PROGRAMS, DRUM_CHANNEL };
});
