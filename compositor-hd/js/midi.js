/*
 * Compositor HD — Standard MIDI File export (fork of the Compositor 16-bit writer for Song v2).
 *
 * HD.MIDI.fromSong(song) -> Uint8Array (SMF format 1, division = song.ticksPerBeat = 96)
 *   track 0    : conductor — title, "Compositor HD — semente: …", tempo, time signature, key signature,
 *                one marker per section and loopStart / loopEnd markers
 *   track 1..n : one per song track (max. 15) — name, program (PROGRAMS, DESIGN.md §8), CC7 volume
 *                round(127·√dbToGain(volumeDb)), CC10 pan, CC91 reverb send, CC94 delay send, notes
 * Kits (drums / perc) go to MIDI channel 10 (index 9) with a GS kit program; melodic tracks take channels
 * 1..9, 11..16 in order. Same-pitch overlaps are cut like the 16-bit writer; `accent` adds .15 to the velocity.
 * Pure and deterministic: the same song always yields the same bytes. No transcendental Math functions
 * (dbToGain uses an exact power of two times a polynomial) and no environment APIs (own UTF-8 encoder).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.HD = root.HD || {}; root.HD.MIDI = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DRUM_CHANNEL = 9;
  const MAX_TRACKS = 15;

  // General MIDI program (0-based) per instrument key — DESIGN.md §8, column "GM", copied literally.
  const PROGRAMS = {
    supersaw: 81, sawLead: 81, squareLead: 80, pluck: 84, padWarm: 89, padAir: 88, choirPad: 52, strings: 48,
    brass: 61, epianoFM: 4, piano: 0, organ: 16, bells: 14, mallet: 12, gtrClean: 27, gtrCrunch: 29, gtrDist: 30,
    gtrAcoustic: 25, bassFinger: 33, bassPick: 34, bass808: 38, sub: 38, reese: 39, acid: 87, synthBass: 38,
    fmBass: 39, cowbellPhonk: 113, vocalChop: 54, riser: 98, downlifter: 98, impact: 118, noiseSweep: 98,
    reverseCrash: 119, vinyl: 96, rain: 96,
  };
  // GS drum-kit programs on channel 10 — DESIGN.md §8 ("GS no MIDI").
  const KIT_PROGRAMS = {
    kitAcoustic: 0, kitBreak: 0, kitFunk: 0, kitMetal: 16, kit909: 24, kitSynthwave: 24, kit808: 25, kitTrap: 25,
    kitLofi: 25,
  };

  // Semitones from a mode's tonic down to its parent major tonic (key signature), as in the 16-bit writer.
  const MODE_TO_MAJOR = {
    ionian: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, aeolian: 9, locrian: 11,
    harmonicMinor: 9, melodicMinor: 9, phrygianDominant: 4,
    majorPentatonic: 0, minorPentatonic: 9, blues: 9,
  };
  const MINOR_KEYS = { aeolian: 1, harmonicMinor: 1, melodicMinor: 1, minorPentatonic: 1, blues: 1 };
  // Sharps (+) / flats (-) of the major key on each pitch class, conventional spelling.
  const MAJOR_SF = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];

  const LN2 = 0.6931471805599453;
  const LOG2_10 = 3.321928094887362;

  function clampInt(v, lo, hi) {
    v = Math.round(Number(v) || 0);
    return v < lo ? lo : v > hi ? hi : v;
  }

  /** 2^x with an exact power of two times a Taylor polynomial of e^(f·ln2), f ∈ [0, 1). */
  function exp2(x) {
    if (!(x > -1000)) return 0;
    if (x > 1000) return Infinity;
    let i = Math.floor(x);
    const y = (x - i) * LN2;
    let term = 1;
    let sum = 1;
    for (let k = 1; k <= 16; k++) { term = term * y / k; sum += term; }
    let p = 1;
    for (; i > 0; i--) p *= 2;
    for (; i < 0; i++) p /= 2;
    return sum * p;
  }

  function dbToGain(db) {
    const d = Number(db);
    if (!Number.isFinite(d)) return d === Infinity ? Infinity : 0;
    return exp2(d / 20 * LOG2_10);
  }

  /** CC7 for a track volume in dB: round(127·√dbToGain(volumeDb)), clamped to 0..127. */
  function volumeCC(volumeDb) {
    const db = volumeDb == null ? 0 : Number(volumeDb);
    if (!Number.isFinite(db)) return db === Infinity ? 127 : 0;
    return clampInt(127 * Math.sqrt(dbToGain(db < -120 ? -120 : db > 24 ? 24 : db)), 0, 127);
  }

  function vlq(n) {
    n = Math.max(0, Math.floor(n));
    const bytes = [n & 0x7f];
    n = Math.floor(n / 128);
    while (n > 0) { bytes.unshift((n & 0x7f) | 0x80); n = Math.floor(n / 128); }
    return bytes;
  }

  /** UTF-8 bytes of a string (pt-BR names have accents; most DAWs display UTF-8 meta text correctly). */
  function utf8(str) {
    const out = [];
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        const d = s.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
      }
      if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd; // lone surrogate
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function textBytes(str) {
    const bytes = utf8(str);
    if (bytes.length <= 255) return bytes;
    let cut = 255;
    while (cut > 0 && (bytes[cut] & 0xc0) === 0x80) cut--; // never split a UTF-8 sequence
    return bytes.slice(0, cut);
  }

  function metaEvent(type, data) { return [0xff, type].concat(vlq(data.length), data); }

  /** Serializes absolute-tick events ({tick, order, seq, bytes}) into an MTrk chunk. */
  function buildTrack(events, endTick) {
    events.sort((a, b) => a.tick - b.tick || a.order - b.order || a.seq - b.seq);
    const data = [];
    let last = 0;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const d = vlq(ev.tick - last);
      for (let k = 0; k < d.length; k++) data.push(d[k]);
      for (let k = 0; k < ev.bytes.length; k++) data.push(ev.bytes[k]);
      last = ev.tick;
    }
    const d = vlq(Math.max(0, endTick - last));
    for (let k = 0; k < d.length; k++) data.push(d[k]);
    data.push(0xff, 0x2f, 0x00);
    const len = data.length;
    return [0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff].concat(data);
  }

  function keySignature(tonic, mode) {
    const toMajor = MODE_TO_MAJOR[mode] != null ? MODE_TO_MAJOR[mode] : 0;
    const majorPc = (((Math.round(Number(tonic)) || 0) - toMajor) % 12 + 12) % 12;
    return { sf: MAJOR_SF[majorPc], mi: MINOR_KEYS[mode] ? 1 : 0 };
  }

  /** log2 of a power-of-two denominator without Math.log2 (non powers fall to the nearest lower one). */
  function denPower(den) {
    let p = 0;
    let d = Math.max(1, Math.floor(den));
    while (d > 1 && p < 7) { d = Math.floor(d / 2); p++; }
    return p;
  }

  function isDrumTrack(t) {
    const inst = String(t.instrument || '');
    if (/^kit/.test(inst)) return true;
    return (t.role === 'drums' || t.role === 'perc') && PROGRAMS[inst] == null;
  }

  /**
   * Notes of one track with same-pitch overlaps resolved: a note still sounding when the same pitch starts again
   * is cut at the new start, so every note-on has exactly one matching later note-off.
   */
  function cleanNotes(notes) {
    const list = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (!n) continue;
      const tick = Math.max(0, Math.round(Number(n.tick) || 0));
      const dur = Math.max(1, Math.round(Number(n.dur) || 1));
      const vel = (n.vel == null ? 0.8 : Number(n.vel) || 0) + (n.accent ? 0.15 : 0);
      list.push({ tick, end: tick + dur, midi: clampInt(n.midi, 0, 127), vel: clampInt(vel * 127, 1, 127), i });
    }
    list.sort((a, b) => a.tick - b.tick || a.i - b.i);
    const lastByPitch = {};
    const out = [];
    for (let k = 0; k < list.length; k++) {
      const n = list[k];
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
    if (!song || typeof song !== 'object' || !Array.isArray(song.tracks)) throw new Error('MIDI.fromSong: song inválida');
    const tpq = clampInt(song.ticksPerBeat || 96, 1, 0x7fff);
    const tracksIn = song.tracks.slice(0, MAX_TRACKS);
    let endTick = Math.max(0, Math.round(Number(song.totalTicks) || 0));
    tracksIn.forEach((t) => (t.notes || []).forEach((n) => {
      endTick = Math.max(endTick, Math.round((Number(n.tick) || 0) + Math.max(1, Number(n.dur) || 1)));
    }));

    const chunks = [];
    let seq = 0;
    const ev = (tick, order, bytes) => ({ tick: Math.max(0, Math.round(Number(tick) || 0)), order, seq: seq++, bytes });

    // ---- Conductor track ----
    const cond = [];
    cond.push(ev(0, 0, metaEvent(0x03, textBytes(song.title || 'Compositor HD'))));
    cond.push(ev(0, 0, metaEvent(0x01, textBytes('Compositor HD — semente: ' + (song.seed != null ? song.seed : '')))));
    const usPerQuarter = clampInt(60000000 / (Number(song.bpm) || 120), 1, 0xffffff);
    cond.push(ev(0, 1, metaEvent(0x51, [(usPerQuarter >>> 16) & 0xff, (usPerQuarter >>> 8) & 0xff, usPerQuarter & 0xff])));
    const ts = Array.isArray(song.timeSig) ? song.timeSig : [4, 4];
    const num = clampInt(ts[0], 1, 255);
    const den = clampInt(ts[1], 1, 64);
    const compound = den === 8 && num % 3 === 0 && num > 3;
    cond.push(ev(0, 1, metaEvent(0x58, [num, denPower(den), compound ? 36 : 24, 8])));
    if (song.tonic != null && song.mode) {
      const ks = keySignature(song.tonic, song.mode);
      cond.push(ev(0, 1, metaEvent(0x59, [ks.sf & 0xff, ks.mi])));
    }
    (song.sections || []).forEach((s) => {
      cond.push(ev(s.startTick, 2, metaEvent(0x06, textBytes(s.label || s.type || s.id || 'Seção'))));
    });
    if (song.loop && song.loop.endTick > song.loop.startTick) {
      cond.push(ev(song.loop.startTick, 3, metaEvent(0x06, textBytes('loopStart'))));
      cond.push(ev(song.loop.endTick, 3, metaEvent(0x06, textBytes('loopEnd'))));
    }
    chunks.push(buildTrack(cond, endTick));

    // ---- One track per song track ----
    let nextMelodic = 0;
    tracksIn.forEach((t) => {
      const drum = isDrumTrack(t);
      let mc;
      if (drum) mc = DRUM_CHANNEL;
      else {
        if (nextMelodic === DRUM_CHANNEL) nextMelodic++;
        mc = Math.min(15, nextMelodic++);
      }
      const mix = t.mix || {};
      const sends = mix.sends || {};
      const evs = [];
      evs.push(ev(0, 0, metaEvent(0x03, textBytes(t.name || t.id || 'Faixa'))));
      const program = drum ? (KIT_PROGRAMS[t.instrument] != null ? KIT_PROGRAMS[t.instrument] : 0)
        : (PROGRAMS[t.instrument] != null ? PROGRAMS[t.instrument] : 80);
      evs.push(ev(0, 1, [0xc0 | mc, program]));
      evs.push(ev(0, 1, [0xb0 | mc, 7, volumeCC(mix.volumeDb)]));
      evs.push(ev(0, 1, [0xb0 | mc, 10, clampInt(64 + (Number(mix.pan) || 0) * 63, 0, 127)]));
      evs.push(ev(0, 1, [0xb0 | mc, 91, clampInt((Number(sends.reverb) || 0) * 127, 0, 127)]));
      evs.push(ev(0, 1, [0xb0 | mc, 94, clampInt((Number(sends.delay) || 0) * 127, 0, 127)]));
      cleanNotes(t.notes || []).forEach((n) => {
        // order 2 = note-off, 3 = note-on: at equal ticks the offs come first.
        evs.push(ev(n.end, 2, [0x80 | mc, n.midi, 0x40]));
        evs.push(ev(n.tick, 3, [0x90 | mc, n.midi, n.vel]));
      });
      chunks.push(buildTrack(evs, endTick));
    });

    const ntrks = chunks.length;
    const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, (ntrks >>> 8) & 0xff, ntrks & 0xff, (tpq >>> 8) & 0x7f, tpq & 0xff];
    let total = header.length;
    chunks.forEach((c) => { total += c.length; });
    const out = new Uint8Array(total);
    out.set(header, 0);
    let off = header.length;
    chunks.forEach((c) => { out.set(c, off); off += c.length; });
    return out;
  }

  return { fromSong, PROGRAMS, KIT_PROGRAMS, DRUM_CHANNEL, MAX_TRACKS, volumeCC, dbToGain, keySignature };
});
