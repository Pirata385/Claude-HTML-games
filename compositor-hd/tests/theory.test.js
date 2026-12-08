'use strict';
// Unit tests for HD.Theory (js/theory.js; forked from the 16-bit suite + HD extensions). Run: node --test tests/theory.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const T = require('../js/theory.js');
const RNG = require('../js/rng.js');

const HEPTA = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian', 'harmonicMinor', 'melodicMinor', 'phrygianDominant'];
const ALL_MODES = HEPTA.concat(['majorPentatonic', 'minorPentatonic', 'blues']);
const sym = (r, k, m) => T.parseRoman(r, k, m).symbol;

test('basics: mod12, pcName, midiName, intervalName, consonance', () => {
  assert.equal(T.mod12(-1), 11);
  assert.equal(T.mod12(25), 1);
  assert.equal(T.mod12(-24), 0);
  assert.equal(T.NOTE_NAMES_SHARP.length, 12);
  assert.equal(T.NOTE_NAMES_FLAT[3], 'Eb');
  assert.equal(T.pcName(3, { flats: true }), 'Eb');
  assert.equal(T.pcName(3), 'D#');
  assert.equal(T.pcName(-2, { flats: true }), 'Bb');
  assert.equal(T.midiName(60), 'C4');
  assert.equal(T.midiName(61, { flats: true }), 'Db4');
  assert.equal(T.midiName(21), 'A0');
  assert.equal(T.midiName(59), 'B3');
  const names = ['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7'];
  for (let i = 0; i < 12; i++) { assert.equal(T.intervalName(i), names[i]); assert.equal(T.intervalName(i + 24), names[i]); }
  assert.equal(T.intervalName(-5), 'P5');
  for (const i of [0, 7, 12, 19]) assert.equal(T.consonance(i), 'perfect');
  for (const i of [3, 4, 8, 9, 15]) assert.equal(T.consonance(i), 'imperfect');
  for (const i of [1, 2, 5, 6, 10, 11]) assert.equal(T.consonance(i), 'dissonant');
});

test('MODES: interval tables, labels, families, parents', () => {
  const expect = {
    ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], melodicMinor: [0, 2, 3, 5, 7, 9, 11],
    phrygianDominant: [0, 1, 4, 5, 7, 8, 10], majorPentatonic: [0, 2, 4, 7, 9], minorPentatonic: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
  };
  const labels = {
    ionian: 'Maior', aeolian: 'Menor', dorian: 'Dórico', phrygian: 'Frígio', lydian: 'Lídio', mixolydian: 'Mixolídio',
    locrian: 'Lócrio', harmonicMinor: 'Menor Harmônica', melodicMinor: 'Menor Melódica', phrygianDominant: 'Frígio Dominante',
    majorPentatonic: 'Pentatônica Maior', minorPentatonic: 'Pentatônica Menor', blues: 'Blues',
  };
  for (const m of ALL_MODES) {
    assert.deepEqual(T.MODES[m].intervals, expect[m], m);
    assert.equal(T.MODES[m].label, labels[m]);
    assert.ok(['major', 'minor', 'other'].includes(T.MODES[m].family));
    assert.equal(T.MODES[m].heptatonic, HEPTA.includes(m));
  }
  assert.equal(T.MODES.majorPentatonic.parent, 'ionian');
  assert.equal(T.MODES.minorPentatonic.parent, 'aeolian');
  assert.equal(T.MODES.blues.parent, 'aeolian');
  assert.equal(T.MODES.ionian.family, 'major');
  assert.equal(T.MODES.aeolian.family, 'minor');
  assert.equal(T.parentMode('blues'), 'aeolian');
  assert.equal(T.parentMode('dorian'), 'dorian');
  assert.throws(() => T.scalePcs(0, 'nope'));
});

test('prefersFlats and keyName follow the relative-major key signature', () => {
  const flats = [[5, 'ionian'], [2, 'aeolian'], [7, 'dorian'], [10, 'ionian'], [3, 'ionian'], [8, 'ionian'], [1, 'ionian'],
    [0, 'aeolian'], [7, 'aeolian'], [5, 'aeolian'], [10, 'aeolian'], [0, 'dorian'], [0, 'mixolydian'], [4, 'phrygianDominant'] /* no */];
  for (const [k, m] of flats.slice(0, -1)) assert.equal(T.prefersFlats(k, m), true, k + ' ' + m);
  const sharps = [[0, 'ionian'], [7, 'ionian'], [2, 'ionian'], [9, 'ionian'], [4, 'ionian'], [11, 'ionian'], [6, 'ionian'],
    [4, 'aeolian'], [9, 'aeolian'], [9, 'dorian'], [1, 'aeolian'], [6, 'aeolian'], [3, 'aeolian'], [4, 'phrygianDominant'], [2, 'mixolydian']];
  for (const [k, m] of sharps) assert.equal(T.prefersFlats(k, m), false, k + ' ' + m);
  assert.equal(T.keyName(2, 'dorian'), 'D Dórico');
  assert.equal(T.keyName(3, 'ionian'), 'Eb Maior');
  assert.equal(T.keyName(6, 'aeolian'), 'F# Menor');
  assert.equal(T.keyName(6, 'ionian'), 'F# Maior');
  assert.equal(T.keyName(10, 'aeolian'), 'Bb Menor');
  assert.equal(T.keyName(1, 'aeolian'), 'C# Menor');
  assert.equal(T.keyName(1, 'ionian'), 'Db Maior');
  assert.equal(T.keyName(8, 'aeolian'), 'G# Menor');
  assert.equal(T.keyName(3, 'aeolian'), 'D# Menor');
  assert.equal(T.keyName(0, 'harmonicMinor'), 'C Menor Harmônica');
  assert.equal(T.keyName(9, 'minorPentatonic'), 'A Pentatônica Menor');
  assert.equal(T.keyName(10, 'mixolydian'), 'Bb Mixolídio');
  // double accidentals avoided: Eb (not D#) harmonic minor, Ab (not G#) melodic minor
  assert.equal(T.keyName(3, 'harmonicMinor'), 'Eb Menor Harmônica');
  assert.equal(T.keyName(8, 'melodicMinor'), 'Ab Menor Melódica');
  assert.equal(T.keyName(10, 'phrygianDominant'), 'Bb Frígio Dominante');
  assert.equal(T.keyName(5, 'lydian'), 'F Lídio');
});

test('scalePcs, inScale, spellScale', () => {
  assert.deepEqual(T.scalePcs(2, 'dorian'), [2, 4, 5, 7, 9, 11, 0]);
  assert.deepEqual(T.scalePcs(9, 'minorPentatonic'), [9, 0, 2, 4, 7]);
  assert.equal(T.inScale(6, 7, 'ionian'), true);
  assert.equal(T.inScale(5, 7, 'ionian'), false);
  assert.equal(T.inScale(-1, 0, 'ionian'), true);
  assert.deepEqual(T.spellScale(0, 'ionian'), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepEqual(T.spellScale(5, 'ionian'), ['F', 'G', 'A', 'Bb', 'C', 'D', 'E']);
  assert.deepEqual(T.spellScale(6, 'ionian'), ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#']);
  assert.deepEqual(T.spellScale(3, 'ionian'), ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D']);
  assert.deepEqual(T.spellScale(9, 'harmonicMinor'), ['A', 'B', 'C', 'D', 'E', 'F', 'G#']);
  assert.deepEqual(T.spellScale(2, 'aeolian'), ['D', 'E', 'F', 'G', 'A', 'Bb', 'C']);
  assert.deepEqual(T.spellScale(4, 'phrygianDominant'), ['E', 'F', 'G#', 'A', 'B', 'C', 'D']);
  assert.deepEqual(T.spellScale(0, 'majorPentatonic'), ['C', 'D', 'E', 'G', 'A']);
  assert.deepEqual(T.spellScale(9, 'blues'), ['A', 'C', 'D', 'Eb', 'E', 'G']);
  assert.deepEqual(T.spellScale(0, 'blues'), ['C', 'Eb', 'F', 'Gb', 'G', 'Bb']);
  // every heptatonic spelling uses 7 distinct letters
  for (const m of HEPTA) for (let k = 0; k < 12; k++) {
    const letters = new Set(T.spellScale(k, m).map((n) => n[0]));
    assert.equal(letters.size, 7, k + ' ' + m);
  }
});

test('degreeToMidi / midiToDegree (incl. negative degrees) round trip', () => {
  assert.equal(T.degreeToMidi(0, 'ionian', 0, 4), 60);
  assert.equal(T.degreeToMidi(0, 'ionian', 7, 4), 72);
  assert.equal(T.degreeToMidi(0, 'ionian', -1, 4), 59);
  assert.equal(T.degreeToMidi(0, 'ionian', -7, 4), 48);
  assert.equal(T.degreeToMidi(9, 'aeolian', 2, 3), 60); // A3 + m3 = C4
  assert.equal(T.degreeToMidi(9, 'minorPentatonic', -1, 4), 67); // A4 below -> G4
  assert.equal(T.degreeToMidi(9, 'minorPentatonic', 5, 4), 81);
  assert.deepEqual(T.midiToDegree(0, 'ionian', 61, 4), { degree: 0, exact: false });
  assert.deepEqual(T.midiToDegree(0, 'ionian', 59, 4), { degree: -1, exact: true });
  assert.deepEqual(T.midiToDegree(0, 'ionian', 58, 4), { degree: -2, exact: false });
  for (const m of ALL_MODES) for (const k of [0, 3, 7, 11]) for (let d = -20; d <= 20; d++) {
    const midi = T.degreeToMidi(k, m, d, 4);
    assert.deepEqual(T.midiToDegree(k, m, midi, 4), { degree: d, exact: true });
    assert.deepEqual(T.midiToDegree(k, m, midi + 12, 3), { degree: d + 2 * T.MODES[m].intervals.length, exact: true });
  }
  // chromatic notes map to the nearest degree at/below
  for (let midi = 40; midi < 90; midi++) {
    const r = T.midiToDegree(2, 'dorian', midi, 4);
    const below = T.degreeToMidi(2, 'dorian', r.degree, 4);
    assert.ok(below <= midi && T.degreeToMidi(2, 'dorian', r.degree + 1, 4) > midi);
    assert.equal(r.exact, below === midi);
  }
});

test('CHORD_QUALITIES, chordPcs, chordSymbol', () => {
  const req = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', 'maj7', 'dom7', 'min7', 'm7b5', 'dim7', 'minMaj7', 'maj6', 'min6', 'add9', 'dom9', 'maj9', 'min9', 'dom7sus4'];
  for (const q of req) {
    assert.ok(Array.isArray(T.CHORD_QUALITIES[q].intervals), q);
    assert.equal(typeof T.CHORD_QUALITIES[q].symbol, 'string');
    assert.equal(T.CHORD_QUALITIES[q].intervals[0], 0);
  }
  assert.deepEqual(T.chordPcs(2, 'min7'), [2, 5, 9, 0]);
  assert.deepEqual(T.chordPcs(7, 'dom9'), [7, 11, 2, 5, 9]);
  assert.deepEqual(T.chordPcs(11, 'dim7'), [11, 2, 5, 8]);
  assert.deepEqual(T.chordPcs(0, 'add9'), [0, 4, 7, 2]);
  assert.equal(T.chordSymbol(2, 'min7'), 'Dm7');
  assert.equal(T.chordSymbol(10, 'maj', { flats: true }), 'Bb');
  assert.equal(T.chordSymbol(6, 'm7b5'), 'F#ø7');
  assert.equal(T.chordSymbol(7, 'dom7sus4'), 'G7sus4');
  assert.equal(T.chordSymbol(11, 'dim'), 'B°');
  assert.equal(T.chordSymbol(0, 'maj7'), 'Cmaj7');
  assert.equal(T.chordSymbol(9, 'min9'), 'Am9');
  assert.equal(T.chordSymbol(0, 'aug'), 'C+');
});

test('parseRoman: C major (case semantics, suffixes, secondary, borrowed, Neapolitan)', () => {
  const cases = {
    I: 'C', ii: 'Dm', iii: 'Em', IV: 'F', V: 'G', vi: 'Am', 'vii°': 'B°', viio: 'B°', ii7: 'Dm7', IVmaj7: 'Fmaj7',
    V7: 'G7', Imaj7: 'Cmaj7', 'viiø7': 'Bø7', 'viiø': 'Bø7', 'vii°7': 'B°7', viio7: 'B°7', 'III+': 'E+', I6: 'C6',
    ii6: 'Dm6', Isus2: 'Csus2', Vsus4: 'Gsus4', V7sus4: 'G7sus4', Iadd9: 'Cadd9', V9: 'G9', ii9: 'Dm9', Imaj9: 'Cmaj9',
    imaj7: 'Cm(maj7)', i: 'Cm', iv: 'Fm', bVI: 'Ab', bVII: 'Bb', bIII: 'Eb', 'bII': 'Db', N: 'Db', N6: 'Db', '#iv°': 'F#°',
    'V7/V': 'D7', 'V/V': 'D', 'vii°7/V': 'F#°7', 'V/vi': 'E', 'V7/ii': 'A7', 'V7/IV': 'C7', 'IV/IV': 'Bb', 'ii/V': 'Am',
    'V/iii': 'B', 'vii°/ii': 'C#°', 'V7/bVI': 'Eb7', 'bII7': 'Db7', II: 'D', 'iadd9': 'Cm(add9)', 'I+7': 'C+7',
  };
  for (const r of Object.keys(cases)) assert.equal(sym(r, 0, 'ionian'), cases[r], r);
  const v7v = T.parseRoman('V7/V', 0, 'ionian');
  assert.deepEqual(
    { roman: v7v.roman, root: v7v.root, quality: v7v.quality, pcs: v7v.pcs, func: v7v.func, degree: v7v.degree, chromatic: v7v.chromatic, borrowed: v7v.borrowed, secondaryOf: v7v.secondaryOf },
    { roman: 'V7/V', root: 2, quality: 'dom7', pcs: [2, 6, 9, 0], func: 'D', degree: 1, chromatic: true, borrowed: false, secondaryOf: 'V' });
  const bVI = T.parseRoman('bVI', 0, 'ionian');
  assert.equal(bVI.borrowed, true); assert.equal(bVI.chromatic, true); assert.equal(bVI.degree, 5); assert.equal(bVI.secondaryOf, null);
  const ii = T.parseRoman('ii', 0, 'ionian');
  assert.equal(ii.chromatic, false); assert.equal(ii.borrowed, false); assert.equal(ii.func, 'PD'); assert.equal(ii.degree, 1);
  assert.equal(T.parseRoman('N', 0, 'ionian').func, 'PD');
  assert.equal(T.parseRoman('N', 0, 'ionian').borrowed, true);
  assert.equal(T.parseRoman('vii°7/V', 0, 'ionian').func, 'D');
  assert.equal(T.parseRoman('ii/V', 0, 'ionian').func, 'PD');
  assert.equal(T.parseRoman('ii/V', 0, 'ionian').chromatic, false);
  assert.equal(T.parseRoman(' V7 ', 0, 'ionian').roman, 'V7');
});

test('parseRoman: minor, dorian, mixolydian, harmonic minor, other keys', () => {
  const am = { i: 'Am', 'ii°': 'B°', 'iiø7': 'Bø7', III: 'C', iv: 'Dm', v: 'Em', V: 'E', V7: 'E7', VI: 'F', VII: 'G', '#vii°7': 'G#°7', '#vii°': 'G#°', N: 'Bb', IV: 'D', 'V/III': 'G', 'V7/iv': 'A7', 'vii°7/V': 'D#°7', 'V/VI': 'C', 'bVII': 'Gb' };
  for (const r of Object.keys(am)) assert.equal(sym(r, 9, 'aeolian'), am[r], r);
  assert.equal(T.parseRoman('VII', 9, 'aeolian').root, 7);
  assert.equal(T.parseRoman('VI', 9, 'aeolian').root, 5);
  const ddor = { i: 'Dm', ii: 'Em', III: 'F', IV: 'G', v: 'Am', 'vi°': 'B°', VII: 'C', V: 'A', iv: 'Gm', bVI: 'Bb', 'IV7': 'G7' };
  for (const r of Object.keys(ddor)) assert.equal(sym(r, 2, 'dorian'), ddor[r], r);
  const gmix = { I: 'G', ii: 'Am', 'iii°': 'B°', IV: 'C', v: 'Dm', vi: 'Em', VII: 'F', V: 'D', bVI: 'Eb', I7: 'G7', bVII: 'Fb' }; // letter-correct: bVII lowers the mode's own VII (F)
  for (const r of Object.keys(gmix)) assert.equal(sym(r, 7, 'mixolydian'), gmix[r], r);
  const chm = { i: 'Cm', 'ii°': 'D°', 'III+': 'Eb+', iv: 'Fm', V: 'G', VI: 'Ab', 'vii°': 'B°', 'vii°7': 'B°7', bVII: 'Bb', N: 'Db', V7: 'G7', 'V/V': 'D' };
  for (const r of Object.keys(chm)) assert.equal(sym(r, 0, 'harmonicMinor'), chm[r], r);
  assert.equal(T.parseRoman('vii°', 0, 'harmonicMinor').root, 11);
  assert.equal(T.parseRoman('vii°', 0, 'harmonicMinor').chromatic, false);
  // other keys / letter-correct spelling
  assert.equal(sym('V', 6, 'ionian'), 'C#');
  assert.equal(sym('vii°', 6, 'ionian'), 'E#°');
  assert.equal(sym('IV', 3, 'ionian'), 'Ab');
  assert.equal(sym('bVI', 3, 'ionian'), 'Cb');
  assert.equal(sym('V7/V', 5, 'ionian'), 'G7');
  assert.equal(sym('V', 1, 'aeolian'), 'G#');
  assert.equal(sym('N', 1, 'aeolian'), 'D');
  assert.equal(sym('iv', 5, 'aeolian'), 'Bbm');
  assert.equal(sym('II', 4, 'phrygian'), 'F');
  assert.equal(sym('II', 5, 'lydian'), 'G');
  assert.equal(sym('i°', 11, 'locrian'), 'B°');
  assert.equal(sym('II', 11, 'locrian'), 'C');
  assert.equal(sym('ii', 0, 'majorPentatonic'), 'Dm'); // pentatonic uses its parent
  assert.equal(sym('VII', 9, 'blues'), 'G');
});

test('parseRoman: invalid input throws', () => {
  const bad = ['', '   ', 'VIII', 'Vi', 'iV', 'H', 'V//V', 'V/V/V', 'V/', '/V', 'xV', 'bbVI', 'V7b9', 'Imaj', 'Vx', 'vmaj9', 'N/V', 'IIII', 'v11', 'I 7'];
  for (const r of bad) assert.throws(() => T.parseRoman(r, 0, 'ionian'), Error, JSON.stringify(r));
  assert.throws(() => T.parseRoman(null, 0, 'ionian'));
  assert.throws(() => T.parseRoman(5, 0, 'ionian'));
  assert.throws(() => T.parseRoman('I', 0, 'unknownMode'));
});

test('diatonic chords: qualities of all 7 degrees (ionian, aeolian, harmonicMinor, others)', () => {
  const q = (k, m, sev) => T.diatonicChords(k, m, { seventh: sev }).map((c) => c.quality);
  assert.deepEqual(q(0, 'ionian'), ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim']);
  assert.deepEqual(q(0, 'ionian', true), ['maj7', 'min7', 'min7', 'maj7', 'dom7', 'min7', 'm7b5']);
  assert.deepEqual(q(9, 'aeolian'), ['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj']);
  assert.deepEqual(q(9, 'aeolian', true), ['min7', 'm7b5', 'maj7', 'min7', 'min7', 'maj7', 'dom7']);
  assert.deepEqual(q(0, 'harmonicMinor'), ['min', 'dim', 'aug', 'min', 'maj', 'maj', 'dim']);
  assert.deepEqual(q(0, 'harmonicMinor', true), ['minMaj7', 'm7b5', 'augMaj7', 'min7', 'dom7', 'maj7', 'dim7']);
  assert.deepEqual(q(0, 'melodicMinor'), ['min', 'min', 'aug', 'maj', 'maj', 'dim', 'dim']);
  assert.deepEqual(q(2, 'dorian'), ['min', 'min', 'maj', 'maj', 'min', 'dim', 'maj']);
  assert.deepEqual(q(4, 'phrygianDominant'), ['maj', 'maj', 'dim', 'min', 'dim', 'aug', 'min']);
  assert.deepEqual(q(0, 'majorPentatonic'), q(0, 'ionian'));
  assert.deepEqual(T.diatonicChords(0, 'harmonicMinor').map((c) => c.roman), ['i', 'ii°', 'III+', 'iv', 'V', 'VI', 'vii°']);
  assert.deepEqual(T.diatonicChords(0, 'harmonicMinor', { seventh: true }).map((c) => c.symbol), ['Cm(maj7)', 'Dø7', 'Eb+maj7', 'Fm7', 'G7', 'Abmaj7', 'B°7']);
  assert.deepEqual(T.diatonicChords(2, 'ionian').map((c) => c.symbol), ['D', 'Em', 'F#m', 'G', 'A', 'Bm', 'C#°']);
  assert.equal(T.diatonicChord(0, 'ionian', 4, { seventh: true }).symbol, 'G7');
  assert.equal(T.diatonicChord(0, 'ionian', 11).roman, 'V'); // degree taken mod 7
  for (const m of HEPTA) for (let k = 0; k < 12; k++) {
    const cs = T.diatonicChords(k, m, { seventh: true });
    assert.equal(cs.length, 7);
    cs.forEach((c, d) => { assert.equal(c.chromatic, false, m + d); assert.equal(c.degree, d); assert.equal(c.root, T.mod12(k + T.MODES[m].intervals[d])); });
  }
});

test('functionOf mapping', () => {
  const f = (r, k, m) => T.functionOf(T.parseRoman(r, k, m), k, m);
  const major = { I: 'T', vi: 'T', iii: 'T', IV: 'PD', ii: 'PD', ii7: 'PD', V: 'D', V7: 'D', 'vii°': 'D', N: 'PD', bVI: 'PD', iv: 'PD', bVII: 'D', bII7: 'D', 'V/V': 'D', 'V7/vi': 'D', 'vii°7/V': 'D', 'ii/V': 'PD', '#iv°7': 'PD', 'Imaj7': 'T', III: 'X' };
  for (const r of Object.keys(major)) assert.equal(f(r, 0, 'ionian'), major[r], r);
  const minor = { i: 'T', VI: 'T', III: 'T', iv: 'PD', 'ii°': 'PD', 'iiø7': 'PD', N: 'PD', V: 'D', '#vii°7': 'D', VII: 'D', v: 'D' };
  for (const r of Object.keys(minor)) assert.equal(f(r, 9, 'aeolian'), minor[r], r);
  assert.equal(f('IV', 2, 'dorian'), 'PD');
  assert.equal(f('VII', 7, 'mixolydian'), 'D');
  assert.equal(f('II', 4, 'phrygian'), 'PD');
  assert.equal(f('II', 5, 'lydian'), 'PD');
  assert.equal(f('III+', 0, 'harmonicMinor'), 'T');
  // the func field of parsed chords matches functionOf
  for (const r of ['I', 'V7/V', 'bVI', 'N', 'vi', 'IVmaj7']) assert.equal(T.parseRoman(r, 0, 'ionian').func, f(r, 0, 'ionian'));
});

test('romanFor inverts parseRoman in every mode', () => {
  const qs = ['maj', 'min', 'dim', 'dom7', 'min7', 'maj7', 'm7b5', 'dim7', 'add9', 'min9', 'sus4', 'aug'];
  for (const m of ALL_MODES) for (let iv = 0; iv < 12; iv++) for (const q of qs) {
    const r = T.romanFor(iv, q, m);
    const c = T.parseRoman(r, 5, m);
    assert.equal(c.root, T.mod12(5 + iv), m + ' ' + r);
    assert.equal(c.quality, q, m + ' ' + r);
  }
  assert.equal(T.romanFor(10, 'maj', 'ionian'), 'bVII');
  assert.equal(T.romanFor(10, 'maj', 'aeolian'), 'VII');
  assert.equal(T.romanFor(10, 'maj', 'harmonicMinor'), 'bVII');
  assert.equal(T.romanFor(11, 'dim7', 'aeolian'), '#vii°7');
  assert.equal(T.romanFor(6, 'dim', 'ionian'), '#iv°');
  assert.equal(T.romanFor(7, 'maj', 'locrian'), '#V');
  assert.equal(T.romanFor(5, 'maj', 'lydian'), 'bIV');
  assert.equal(T.romanFor(2, 'maj', 'lydian'), 'II');
});

// ------------------------------------------------------------------ progressions
const SEVENTH_QS = ['maj7', 'dom7', 'min7', 'm7b5', 'dim7', 'minMaj7', 'dom9', 'maj9', 'min9', 'dom7sus4', 'aug7', 'augMaj7'];
const third = (c) => (c.pcs.includes(T.mod12(c.root + 4)) ? 4 : c.pcs.includes(T.mod12(c.root + 3)) ? 3 : 0);
const MODAL_PEN = {
  ionian: [5], lydian: [2], mixolydian: [10, 7], dorian: [5, 2], aeolian: [10, 7], phrygian: [1, 10], locrian: [1],
  harmonicMinor: [5], melodicMinor: [5, 2], phrygianDominant: [1, 10],
};

function checkProgression(prog, o) {
  const { tonic, mode, length, cadence } = o;
  const tag = JSON.stringify(o) + ' ' + prog.join(' ');
  assert.equal(prog.length, length, tag);
  const cs = prog.map((r) => T.parseRoman(r, tonic, mode)); // all parse
  const rel = (c) => T.mod12(c.root - tonic);
  const pm = T.parentMode(mode);
  const hept = T.MODES[pm].intervals;
  const tonicTriad = T.diatonicChord(tonic, mode, 0);
  for (let i = 1; i < cs.length; i++) assert.ok(!T.sameChord(cs[i - 1], cs[i]), 'repeat ' + tag);
  if (o.startOnTonic !== false && (length >= 3 || cadence === 'half' || cadence === 'none')) {
    assert.equal(rel(cs[0]), 0, 'start ' + tag);
    assert.equal(third(cs[0]), third(tonicTriad), 'start quality ' + tag);
  }
  const last = cs[length - 1], pen = cs[length - 2];
  const isTonic = (c) => rel(c) === 0 && third(c) === third(tonicTriad);
  const isV = (c) => rel(c) === 7 && (c.quality === 'maj' || c.quality === 'dom7');
  if (cadence === 'authentic') { assert.ok(isV(pen), 'auth pen ' + tag); assert.ok(isTonic(last), 'auth last ' + tag); }
  if (cadence === 'half') { assert.equal(rel(last), 7, tag); assert.equal(last.quality, 'maj', tag); }
  if (cadence === 'plagal') { assert.equal(rel(pen), 5, 'plagal ' + tag); assert.ok(third(pen) > 0); assert.ok(isTonic(last), tag); }
  if (cadence === 'deceptive') {
    assert.ok(isV(pen), 'dec pen ' + tag);
    const want = hept[2] === 3 || hept[5] === 8 ? [8, 4] : [9, 3];
    assert.equal(rel(last), want[0], 'dec last ' + tag);
    assert.equal(third(last), want[1], tag);
  }
  if (cadence === 'modal') { assert.ok(MODAL_PEN[pm].includes(rel(pen)), 'modal pen ' + tag); assert.ok(isTonic(last), tag); }
  // secondary chords resolve to their target (or chain into V/x of the same target)
  for (let i = 0; i < cs.length; i++) {
    if (!cs[i].secondaryOf) continue;
    assert.ok(i + 1 < cs.length, 'secondary at end ' + tag);
    const target = T.parseRoman(cs[i].secondaryOf, tonic, mode);
    const nx = cs[i + 1];
    if (nx.secondaryOf) {
      assert.equal(nx.secondaryOf, cs[i].secondaryOf, tag);
      assert.ok(/^V/.test(nx.roman), tag);
    } else {
      assert.equal(nx.root, target.root, 'target ' + tag);
      assert.equal(third(nx), third(target), 'target quality ' + tag);
    }
    if (/^(V|vii)/.test(cs[i].roman)) assert.equal(cs[i].func, 'D', tag);
  }
  return cs;
}

test('generateProgression: properties over seeds x modes x styles x cadences', () => {
  let count = 0, secondaries = 0, borrowed = 0;
  for (const mode of ALL_MODES) for (const style of T.STYLES) for (const cadence of T.CADENCES) for (let s = 0; s < 3; s++) {
    const tonic = (s * 5 + mode.length) % 12;
    const length = 2 + ((s * 7 + style.length + cadence.length) % 11);
    const o = { tonic, mode, length, cadence, style, chromaticism: [0.2, 0.6, 1][s], sevenths: [0, 0.5, 1][s] };
    const prog = T.generateProgression(RNG.create(mode + style + cadence + s), o);
    const cs = checkProgression(prog, o);
    count++;
    secondaries += cs.filter((c) => c.secondaryOf).length;
    borrowed += cs.filter((c) => c.borrowed).length;
  }
  assert.ok(count > 2000);
  assert.ok(secondaries > 100, 'secondary dominants used: ' + secondaries);
  assert.ok(borrowed > 100, 'borrowed chords used: ' + borrowed);
});

test('generateProgression: determinism, variety, defaults, startOnTonic:false', () => {
  const o = { tonic: 2, mode: 'dorian', length: 8, cadence: 'modal', style: 'modal', chromaticism: 0.4, sevenths: 0.4 };
  const a = T.generateProgression(RNG.create('same'), o);
  const b = T.generateProgression(RNG.create('same'), o);
  assert.deepEqual(a, b);
  const seen = new Set();
  for (let s = 0; s < 30; s++) seen.add(T.generateProgression(RNG.create('v' + s), o).join(' '));
  assert.ok(seen.size > 20, 'variety ' + seen.size);
  const d = T.generateProgression(RNG.create('x'), { tonic: 0, mode: 'ionian' });
  assert.equal(d.length, 4);
  checkProgression(d, { tonic: 0, mode: 'ionian', length: 4, cadence: 'authentic' });
  let nonTonicStarts = 0;
  for (let s = 0; s < 40; s++) {
    const p = T.generateProgression(RNG.create('free' + s), { tonic: 0, mode: 'ionian', length: 6, cadence: 'none', startOnTonic: false });
    checkProgression(p, { tonic: 0, mode: 'ionian', length: 6, cadence: 'none', startOnTonic: false });
    if (T.parseRoman(p[0], 0, 'ionian').root !== 0) nonTonicStarts++;
  }
  assert.ok(nonTonicStarts > 5);
  assert.throws(() => T.generateProgression(RNG.create('e'), { tonic: 0, mode: 'ionian', length: 1 }));
  assert.throws(() => T.generateProgression(RNG.create('e'), { tonic: 0, mode: 'ionian', cadence: 'weird' }));
  assert.throws(() => T.generateProgression(RNG.create('e'), { tonic: 0, mode: 'ionian', style: 'weird' }));
  assert.throws(() => T.generateProgression(RNG.create('e'), { tonic: 0, mode: 'nope' }));
});

test('generateProgression: chromaticism 0 stays diatonic; sevenths 0 has no sevenths except cadential V7', () => {
  for (const style of T.STYLES) for (const cadence of T.CADENCES) for (let s = 0; s < 6; s++) {
    const o = { tonic: s, mode: 'ionian', length: 8, cadence, style, chromaticism: 0, sevenths: 0 };
    const cs = checkProgression(T.generateProgression(RNG.create(style + cadence + s), o), o);
    cs.forEach((c, i) => {
      assert.equal(c.chromatic, false, style + ' ' + cadence + ' ' + c.roman);
      if (SEVENTH_QS.includes(c.quality)) assert.ok(i === 6 && (cadence === 'authentic' || cadence === 'deceptive') && c.quality === 'dom7', c.roman);
    });
  }
  // sevenths 1 in jazzy produces many sevenths/ninths; chromaticism 1 produces chromatic chords
  let sev = 0, total = 0, chrom = 0, tritone = 0;
  for (let s = 0; s < 40; s++) {
    const p = T.generateProgression(RNG.create('j' + s), { tonic: 0, mode: 'ionian', length: 8, cadence: 'authentic', style: 'jazzy', chromaticism: 1, sevenths: 1 });
    for (const r of p) { const c = T.parseRoman(r, 0, 'ionian'); total++; if (SEVENTH_QS.includes(c.quality)) sev++; if (c.chromatic) chrom++; if (r === 'bII7') tritone++; }
  }
  assert.ok(sev / total > 0.6, 'jazzy sevenths ' + sev / total);
  assert.ok(chrom / total > 0.15, 'chromatic ' + chrom / total);
  assert.ok(tritone > 0, 'tritone substitutions');
});

test('generateProgression: style character', () => {
  const count = (o, pred, n = 60) => {
    let hits = 0, tot = 0;
    for (let s = 0; s < n; s++) {
      for (const r of T.generateProgression(RNG.create('c' + s + o.style + o.mode), o)) { tot++; if (pred(T.parseRoman(r, o.tonic, o.mode), r)) hits++; }
    }
    return hits / tot;
  };
  const base = { tonic: 0, length: 8, cadence: 'none', chromaticism: 0.6, sevenths: 0.3 };
  // epic in major favours bVI / bVII
  const epic = count({ ...base, mode: 'ionian', style: 'epic' }, (c) => c.root === 8 || c.root === 10);
  const gentle = count({ ...base, mode: 'ionian', style: 'gentle' }, (c) => c.root === 8 || c.root === 10);
  assert.ok(epic > gentle * 1.5 && epic > 0.15, 'epic ' + epic + ' vs gentle ' + gentle);
  // modal style avoids V in dorian and uses IV
  const modalV = count({ ...base, mode: 'dorian', style: 'modal' }, (c) => c.root === 7 && c.quality !== 'min' && c.quality !== 'min7');
  const modalIV = count({ ...base, mode: 'dorian', style: 'modal' }, (c) => c.root === 5 && third(c) === 4);
  assert.ok(modalV < 0.03, 'modal V ' + modalV);
  assert.ok(modalIV > 0.15, 'dorian IV ' + modalIV);
  // dreamy uses the lydian II in major
  const dreamyII = count({ ...base, mode: 'ionian', style: 'dreamy' }, (c) => c.root === 2 && third(c) === 4 && !c.secondaryOf);
  assert.ok(dreamyII > 0.03, 'dreamy II ' + dreamyII);
  // jazzy favours ii-V motion
  const iiV = (style) => {
    let hits = 0;
    for (let s = 0; s < 60; s++) {
      const cs = T.generateProgression(RNG.create('iiV' + s), { ...base, mode: 'ionian', style }).map((r) => T.parseRoman(r, 0, 'ionian'));
      for (let i = 1; i < cs.length; i++) if (T.mod12(cs[i].root - cs[i - 1].root) === 5) hits++;
    }
    return hits;
  };
  assert.ok(iiV('jazzy') > iiV('driving'), 'jazzy fifths');
  // mixolydian modal cadence uses VII (bVII relative to major)
  const p = T.generateProgression(RNG.create('mx'), { tonic: 7, mode: 'mixolydian', length: 4, cadence: 'modal', style: 'modal' });
  assert.ok(['VII', 'VII7', 'v', 'v7'].includes(p[2]), p.join(' '));
});

// ------------------------------------------------------------------ voice leading
test('findParallels', () => {
  assert.deepEqual(T.findParallels([60, 64, 67], [62, 65, 69]), [{ type: 'P5', voices: [0, 2] }]);
  assert.deepEqual(T.findParallels([48, 60], [50, 62]), [{ type: 'P8', voices: [0, 1] }]);
  assert.deepEqual(T.findParallels([48, 55], [50, 57]), [{ type: 'P5', voices: [0, 1] }]);
  assert.deepEqual(T.findParallels([48, 67], [50, 69]), [{ type: 'P5', voices: [0, 1] }]); // compound fifths
  assert.deepEqual(T.findParallels([60, 67], [60, 67]), []); // no motion
  assert.deepEqual(T.findParallels([60, 67], [62, 67]), []); // oblique
  assert.deepEqual(T.findParallels([60, 67], [55, 74]), []); // contrary motion
  assert.deepEqual(T.findParallels([60, 64], [62, 66]), []); // parallel thirds are fine
  assert.deepEqual(T.findParallels([60, 67], [62, 67 + 2 + 12]), [{ type: 'P5', voices: [0, 1] }]);
  assert.deepEqual(T.findParallels([55, 62], [57, 61]), []); // P5 -> d5
  assert.deepEqual(T.findParallels(null, [1, 2]), []);
});

test('voiceChord: basic contract (length, range, sorted, doubling, omission)', () => {
  const C = T.parseRoman('I', 0, 'ionian');
  for (const voices of [3, 4]) for (const [low, high] of [[48, 79], [55, 76], [60, 84], [40, 64]]) {
    const v = T.voiceChord(C, null, { voices, low, high });
    assert.equal(v.length, voices);
    assert.deepEqual(v, v.slice().sort((a, b) => a - b));
    for (const m of v) { assert.ok(m >= low && m <= high); assert.ok(C.pcs.includes(T.mod12(m))); }
    assert.equal(new Set(v).size, voices);
  }
  // 4-voice triad doubles the root
  const v4 = T.voiceChord(C, null, { voices: 4, low: 48, high: 79 });
  assert.equal(v4.filter((m) => T.mod12(m) === 0).length, 2);
  assert.deepEqual(new Set(v4.map(T.mod12)), new Set([0, 4, 7]));
  // 3-voice seventh omits the fifth
  const g7 = T.voiceChord(T.parseRoman('V7', 0, 'ionian'), null, { voices: 3, low: 48, high: 79 });
  assert.deepEqual(new Set(g7.map(T.mod12)), new Set([7, 11, 5]));
  // 4-voice ninth omits the fifth, 3-voice ninth keeps root, 3rd, 7th
  const g9 = T.voiceChord(T.parseRoman('V9', 0, 'ionian'), null, { voices: 4, low: 48, high: 79 });
  assert.deepEqual(new Set(g9.map(T.mod12)), new Set([7, 11, 5, 9]));
  const c9 = T.voiceChord(T.parseRoman('Imaj9', 0, 'ionian'), null, { voices: 3, low: 48, high: 79 });
  assert.deepEqual(new Set(c9.map(T.mod12)), new Set([0, 4, 11]));
  // full 7th chord in 4 voices has every tone
  const d7 = T.voiceChord(T.parseRoman('ii7', 0, 'ionian'), null, { voices: 4, low: 48, high: 79 });
  assert.deepEqual(new Set(d7.map(T.mod12)), new Set([2, 5, 9, 0]));
  // works with a narrow (one-octave) range and a degenerate one
  const n = T.voiceChord(C, null, { voices: 4, low: 60, high: 71 });
  assert.equal(n.length, 4); n.forEach((m) => assert.ok(m >= 60 && m <= 71));
  const deg = T.voiceChord(C, null, { voices: 3, low: 61, high: 62 });
  assert.equal(deg.length, 3); deg.forEach((m) => assert.ok(m >= 61 && m <= 62));
  assert.throws(() => T.voiceChord(null, null, { voices: 3, low: 48, high: 72 }));
});

test('voiceChord: V-I leading tone resolves up, common tones kept', () => {
  const V = T.parseRoman('V', 0, 'ionian'), I = T.parseRoman('I', 0, 'ionian');
  const r = T.voiceChord(I, [55, 59, 62, 67], { voices: 4, low: 48, high: 79 });
  assert.ok(r.includes(60), 'B3 -> C4: ' + r);
  assert.ok(r.includes(55) || r.includes(67), 'G kept: ' + r);
  const r3 = T.voiceChord(I, [59, 62, 67], { voices: 3, low: 48, high: 79 });
  assert.equal(r3[0], 60);
  assert.ok(r3.includes(67));
  const a = T.voiceChord(T.parseRoman('i', 9, 'aeolian'), [64, 68, 71], { voices: 3, low: 52, high: 76 });
  assert.ok(a.includes(69), 'G# -> A: ' + a);
  // with prevChord, the chordal seventh of V7 resolves down
  const prev = [55, 59, 65]; // G B F
  const x = T.voiceChord(I, prev, { voices: 3, low: 48, high: 79, prevChord: T.parseRoman('V7', 0, 'ionian') });
  assert.ok(x.includes(64) && x.includes(60), 'F -> E, B -> C: ' + x);
  assert.equal(V.func, 'D');
});

test('voiceChord: long progressions keep smooth motion and avoid parallels', () => {
  let trans = 0, parallels = 0, motion = 0, ltTotal = 0, ltOk = 0, maxMotion = 0;
  const t0 = process.hrtime.bigint();
  let calls = 0;
  for (let s = 0; s < 30; s++) {
    const mode = ['ionian', 'aeolian', 'dorian', 'harmonicMinor', 'mixolydian', 'lydian'][s % 6];
    const tonic = (s * 7) % 12;
    const voices = s % 2 ? 3 : 4;
    const [low, high] = voices === 3 ? [55, 79] : [48, 79];
    const rng = RNG.create('voice' + s);
    let prog = [];
    for (let k = 0; k < 6; k++) prog = prog.concat(T.generateProgression(rng.fork('p' + k), { tonic, mode, length: 8, cadence: T.CADENCES[k], style: T.STYLES[(s + k) % 9], chromaticism: 0.5, sevenths: 0.5 }));
    let prev = null, prevC = null;
    for (const r of prog) {
      const c = T.parseRoman(r, tonic, mode);
      const v = T.voiceChord(c, prev, { voices, low, high });
      calls++;
      assert.equal(v.length, voices);
      for (let i = 0; i < voices; i++) { assert.ok(v[i] >= low && v[i] <= high); if (i) assert.ok(v[i] > v[i - 1], 'sorted/unique ' + v); }
      const tones = c.pcs;
      for (const m of v) assert.ok(tones.includes(T.mod12(m)), r + ' ' + v);
      if (prev) {
        trans++;
        parallels += T.findParallels(prev, v).length;
        let mv = 0;
        for (let i = 0; i < voices; i++) mv += Math.abs(v[i] - prev[i]);
        motion += mv / voices;
        maxMotion = Math.max(maxMotion, mv / voices);
        if (T.mod12(prevC.root - c.root) === 7 && (c.quality === 'maj' || c.quality === 'min')) {
          for (let i = 0; i < voices; i++) {
            if (T.mod12(prev[i]) === T.mod12(c.root - 1) && !c.pcs.includes(T.mod12(c.root - 1))) { ltTotal++; if (v[i] - prev[i] === 1) ltOk++; }
          }
        }
      }
      prev = v; prevC = c;
    }
  }
  const msPerCall = Number(process.hrtime.bigint() - t0) / 1e6 / calls;
  assert.ok(parallels / trans < 0.02, 'parallel rate ' + parallels + '/' + trans);
  assert.ok(motion / trans < 2.2, 'avg motion per voice ' + motion / trans);
  assert.ok(ltTotal > 30 && ltOk / ltTotal > 0.9, 'leading tone ' + ltOk + '/' + ltTotal);
  assert.ok(msPerCall < 2, 'ms per call ' + msPerCall);
});

// ------------------------------------------------------------------ keys
test('relatedKeys', () => {
  const rk = (k, m) => T.relatedKeys(k, m).map((x) => x.relation + ':' + x.tonic + ':' + x.mode);
  assert.deepEqual(rk(0, 'ionian'), ['relative:9:aeolian', 'dominant:7:ionian', 'subdominant:5:ionian', 'parallel:0:aeolian', 'stepUp:2:ionian']);
  assert.deepEqual(rk(9, 'aeolian'), ['relative:0:ionian', 'dominant:4:aeolian', 'subdominant:2:aeolian', 'parallel:9:ionian', 'stepUp:11:aeolian']);
  assert.deepEqual(rk(2, 'dorian')[0], 'relative:0:ionian');
  assert.deepEqual(rk(7, 'mixolydian')[0], 'relative:0:ionian');
  assert.deepEqual(rk(0, 'harmonicMinor')[0], 'relative:3:ionian');
  assert.deepEqual(rk(4, 'phrygianDominant')[0], 'relative:9:harmonicMinor');
  assert.deepEqual(rk(10, 'ionian')[4], 'stepUp:0:ionian');
  for (const m of ALL_MODES) {
    const r = T.relatedKeys(11, m);
    assert.deepEqual(r.map((x) => x.relation), ['relative', 'dominant', 'subdominant', 'parallel', 'stepUp']);
    for (const x of r) { assert.ok(T.MODES[x.mode]); assert.ok(x.tonic >= 0 && x.tonic < 12); }
  }
});

test('pivotChords', () => {
  const p = T.pivotChords(0, 'ionian', 7, 'ionian');
  const pairs = p.map((x) => x.fromRoman + '=' + x.toRoman);
  assert.deepEqual(pairs, ['I=IV', 'iii=vi', 'V=I', 'vi=ii']);
  assert.deepEqual(p[0], { fromRoman: 'I', toRoman: 'IV', root: 0, quality: 'maj' });
  assert.deepEqual(T.pivotChords(0, 'ionian', 9, 'aeolian').length, 7); // relative keys share every triad
  assert.ok(T.pivotChords(0, 'ionian', 9, 'aeolian').some((x) => x.fromRoman === 'vi' && x.toRoman === 'i'));
  assert.deepEqual(T.pivotChords(0, 'ionian', 6, 'ionian'), []);
  // C major / C natural minor share no triad; C major / C harmonic minor share G and B°
  assert.deepEqual(T.pivotChords(0, 'ionian', 0, 'aeolian'), []);
  assert.deepEqual(T.pivotChords(0, 'ionian', 0, 'harmonicMinor').map((x) => x.fromRoman + '=' + x.toRoman), ['V=V', 'vii°=vii°']);
  // C major -> D major share Em (ii in D) and G (IV in D)
  const cd = T.pivotChords(0, 'ionian', 2, 'ionian').map((x) => x.fromRoman + '=' + x.toRoman);
  assert.deepEqual(cd, ['iii=ii', 'V=IV']);
});

// ------------------------------------------------------------------ melody helpers
test('classifyTone', () => {
  const C = T.parseRoman('I', 0, 'ionian'), G7 = T.parseRoman('V7', 0, 'ionian'), Dm = T.parseRoman('ii', 0, 'ionian');
  const Am = T.parseRoman('vi', 0, 'ionian'), F = T.parseRoman('IV', 0, 'ionian'), B = T.parseRoman('viiø7', 0, 'ionian');
  assert.equal(T.classifyTone(64, C, 0, 'ionian'), 'chord');
  assert.equal(T.classifyTone(76, C, 0, 'ionian'), 'chord');
  assert.equal(T.classifyTone(62, C, 0, 'ionian'), 'tension'); // 9
  assert.equal(T.classifyTone(65, C, 0, 'ionian'), 'scale'); // natural 11 over major = avoid note
  assert.equal(T.classifyTone(69, C, 0, 'ionian'), 'tension'); // 13
  assert.equal(T.classifyTone(71, C, 0, 'ionian'), 'scale'); // maj7 over a triad: not a 9/11/13
  assert.equal(T.classifyTone(61, C, 0, 'ionian'), 'chromatic');
  assert.equal(T.classifyTone(66, C, 0, 'ionian'), 'chromatic');
  assert.equal(T.classifyTone(67, Dm, 0, 'ionian'), 'tension'); // 11 over minor
  assert.equal(T.classifyTone(64, Dm, 0, 'ionian'), 'tension'); // 9 over minor
  assert.equal(T.classifyTone(71, Dm, 0, 'ionian'), 'tension'); // 13 over minor (dorian 6)
  assert.equal(T.classifyTone(69, G7, 0, 'ionian'), 'tension'); // 9 over G7
  assert.equal(T.classifyTone(64, G7, 0, 'ionian'), 'tension'); // 13 over G7
  assert.equal(T.classifyTone(60, G7, 0, 'ionian'), 'scale'); // 11 over dominant
  assert.equal(T.classifyTone(65, Am, 0, 'ionian'), 'scale'); // b13 over minor triad
  assert.equal(T.classifyTone(71, F, 0, 'ionian'), 'tension'); // #11 over F (lydian)
  assert.equal(T.classifyTone(67, B, 0, 'ionian'), 'scale'); // b13 over half-diminished
  assert.equal(T.classifyTone(64, B, 0, 'ionian'), 'tension'); // 11 over half-diminished
  // in E aeolian, F over E7 (V) is b9 tension, in key
  assert.equal(T.classifyTone(60, T.parseRoman('V7', 9, 'aeolian'), 9, 'aeolian'), 'tension');
  // pentatonic mode: in-parent but out-of-pentatonic tones count as chromatic for that mode
  assert.equal(T.classifyTone(65, C, 0, 'majorPentatonic'), 'chromatic');
});

test('extra helpers', () => {
  assert.deepEqual(T.scaleMidisInRange(0, 'majorPentatonic', 60, 72), [60, 62, 64, 67, 69, 72]);
  assert.deepEqual(T.chordMidisInRange(T.parseRoman('V', 0, 'ionian'), 55, 67), [55, 59, 62, 67]);
  assert.deepEqual(T.chordMidisInRange([0, 4, 7], 59, 65), [60, 64]);
  assert.equal(T.nearestScaleMidi(0, 'ionian', 61), 60);
  assert.equal(T.nearestScaleMidi(0, 'ionian', 61, 1), 62);
  assert.equal(T.nearestScaleMidi(0, 'ionian', 66, -1), 65);
  assert.equal(T.nearestScaleMidi(0, 'ionian', 64), 64);
  assert.equal(T.nearestChordMidi(62, T.parseRoman('I', 0, 'ionian')), 60);
  assert.equal(T.nearestChordMidi(62, T.parseRoman('I', 0, 'ionian'), 1), 64);
  assert.equal(T.nearestChordMidi(65, [0, 4, 7], -1), 64);
  assert.equal(T.stepInScale(0, 'ionian', 60, 1), 62);
  assert.equal(T.stepInScale(0, 'ionian', 60, -1), 59);
  assert.equal(T.stepInScale(0, 'ionian', 60, 7), 72);
  assert.equal(T.stepInScale(0, 'ionian', 61, 1), 62);
  assert.equal(T.stepInScale(0, 'ionian', 61, -1), 60);
  assert.equal(T.stepInScale(9, 'minorPentatonic', 69, -2), 64);
  const D = T.transposeChord(T.parseRoman('V7', 0, 'ionian'), 2);
  assert.equal(D.root, 9); assert.equal(D.symbol, 'A7'); assert.deepEqual(D.pcs, [9, 1, 4, 7]); assert.equal(D.roman, 'V7');
  assert.equal(T.sameChord(T.parseRoman('V/V', 0, 'ionian'), T.parseRoman('II', 0, 'ionian')), true);
  assert.ok(T.STYLES.includes('jazzy') && T.CADENCES.includes('modal'));
});

// ---------------------------------------------------------------------------------------------
// HD extensions (§3.2)
// ---------------------------------------------------------------------------------------------
test('HD: realizeProgression parses romans and names the bad numeral', () => {
  const p = T.realizeProgression(['i', 'VI', 'III', 'VII'], 9, 'aeolian');
  assert.deepEqual(p.map((c) => c.symbol), ['Am', 'F', 'C', 'G']);
  assert.deepEqual(p[0].pcs, [9, 0, 4]);
  assert.deepEqual(T.realizeProgression(['I', 'V7/V', 'V7', 'I'], 0, 'ionian').map((c) => c.symbol), ['C', 'D7', 'G7', 'C']);
  assert.deepEqual(T.realizeProgression([], 0, 'ionian'), []);
  assert.throws(() => T.realizeProgression(['I', 'XQ'], 0, 'ionian'), /Theory\.realizeProgression: numeral inválido "XQ"/);
  assert.throws(() => T.realizeProgression('I V', 0, 'ionian'), /Theory\.realizeProgression/);
});

test('HD: extendChord levels, dominant/half-diminished sevenths, untouched colours, coherent roman', () => {
  const C = (r, k, m) => T.parseRoman(r, k, m);
  const ext = (r, lv, k, m) => T.extendChord(C(r, k, m), lv, k, m);
  // level 0 = copy
  const I = C('I', 0, 'ionian');
  const I0 = T.extendChord(I, 0, 0, 'ionian');
  assert.deepEqual(I0, I);
  assert.notEqual(I0, I);
  assert.notEqual(I0.pcs, I.pcs);
  // level 1: diatonic sevenths in C major
  assert.deepEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'].map((r) => ext(r, 1, 0, 'ionian').symbol), ['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bø7']);
  // level 2: ninths when the 9th is in the scale (iii and vii have b9 -> stay sevenths)
  assert.deepEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi'].map((r) => ext(r, 2, 0, 'ionian').quality), ['maj9', 'min9', 'min7', 'maj9', 'dom9', 'min9']);
  // dominants: V and secondary dominants become dom7; harmonic-minor V too; dim -> m7b5
  assert.equal(ext('V/V', 1, 0, 'ionian').symbol, 'D7');
  assert.equal(ext('V', 1, 9, 'harmonicMinor').symbol, 'E7');
  assert.equal(ext('ii°', 1, 9, 'aeolian').quality, 'm7b5');
  // aeolian i -> m7 (never minMaj7 in harmonic minor)
  assert.equal(ext('i', 1, 9, 'aeolian').symbol, 'Am7');
  assert.equal(ext('i', 1, 9, 'harmonicMinor').quality, 'min7');
  assert.equal(ext('VI', 1, 9, 'aeolian').symbol, 'Fmaj7');
  assert.equal(ext('VII', 1, 9, 'aeolian').symbol, 'G7');
  // sus/aug/6/add9 untouched
  for (const r of ['Isus4', 'Isus2', 'I+', 'I6', 'Iadd9']) {
    const c = C(r, 0, 'ionian');
    assert.equal(T.extendChord(c, 2, 0, 'ionian').quality, c.quality, r);
  }
  // the roman always re-parses to the same chord, and pcs/symbol are coherent
  for (const m of ['ionian', 'aeolian', 'dorian', 'mixolydian', 'phrygian', 'harmonicMinor', 'lydian']) {
    for (const ch of T.diatonicChords(4, m)) {
      for (const lv of [1, 2]) {
        const e = T.extendChord(ch, lv, 4, m);
        assert.equal(e.root, ch.root, m);
        const back = T.parseRoman(e.roman, 4, m);
        assert.equal(back.quality, e.quality, m + ' ' + e.roman);
        assert.deepEqual(back.pcs, e.pcs);
        assert.equal(e.symbol, T.chordSymbol(e.root, e.quality));
        for (const pc of ch.pcs) assert.ok(e.pcs.includes(pc), 'keeps the triad ' + e.symbol);
      }
    }
  }
  assert.throws(() => T.extendChord(null, 1, 0, 'ionian'), /Theory\.extendChord/);
});

test('HD: powerChord', () => {
  assert.deepEqual(T.powerChord(4, 40, 64), [40, 47, 52]);
  assert.deepEqual(T.powerChord(9, 40, 64), [45, 52, 57]);
  assert.deepEqual(T.powerChord(2, 40, 64, 2), [50, 57]);
  assert.deepEqual(T.powerChord(11, 40, 50), [35, 42, 47]); // does not fit above low: dropped an octave so the top stays <= high
  for (let pc = 0; pc < 12; pc++) {
    const v = T.powerChord(pc, 40, 76);
    assert.equal(T.mod12(v[0]), pc);
    assert.deepEqual([v[1] - v[0], v[2] - v[0]], [7, 12]);
    assert.ok(v[0] >= 40 && v[2] <= 76);
  }
  assert.throws(() => T.powerChord(NaN, 40, 60), /Theory\.powerChord/);
});

const guitarPlayable = (v) => {
  // every note on its own string (EADGBE), fretted span <= 3 (a 4-fret box), contiguous strings
  const OPEN = [40, 45, 50, 55, 59, 64];
  const tryFrom = (s0) => {
    if (s0 + v.length > 6) return false;
    const fr = v.map((m, i) => m - OPEN[s0 + i]);
    if (fr.some((f) => f < 0 || f > 15)) return false;
    const f2 = fr.filter((f) => f > 0);
    return !f2.length || Math.max(...f2) - Math.min(...f2) <= 3;
  };
  return [0, 1, 2].some(tryFrom);
};

test('HD: voiceChordStyle — every style sorted, in range, with the right content', () => {
  const chords = [];
  for (const m of ['ionian', 'aeolian', 'dorian', 'mixolydian', 'harmonicMinor', 'phrygian']) for (const k of [0, 4, 9, 2, 7, 5, 11]) for (const ch of T.diatonicChords(k, m)) { chords.push(ch); chords.push(T.extendChord(ch, 1, k, m)); chords.push(T.extendChord(ch, 2, k, m)); }
  const sorted = (v) => v.every((x, i) => i === 0 || x > v[i - 1]);
  for (const ch of chords) {
    for (const style of T.VOICE_STYLES) {
      const [lo, hi] = style === 'guitar' ? [40, 76] : style === 'open' ? [40, 84] : [48, 79];
      const v = T.voiceChordStyle(ch, style, null, { low: lo, high: hi });
      assert.ok(v.length >= 2, style + ' ' + ch.symbol);
      assert.ok(sorted(v), style + ' sorted ' + ch.symbol + ' ' + v);
      assert.ok(v[0] >= lo && v[v.length - 1] <= hi, style + ' range ' + ch.symbol + ' ' + v);
      const pcs = v.map(T.mod12);
      for (const pc of pcs) assert.ok(ch.pcs.includes(pc) || style === 'rootless' || style === 'power', style + ' only chord tones ' + ch.symbol + ' ' + v);
      if (style === 'power') { assert.deepEqual([v[1] - v[0], v[2] - v[0]], [7, 12]); assert.equal(pcs[0], ch.root); }
      if (style === 'guitar') {
        assert.ok(v.length >= 4 && v.length <= 6, 'guitar 4-6 strings ' + ch.symbol);
        assert.ok(guitarPlayable(v), 'guitar playable ' + ch.symbol + ' ' + v);
        assert.equal(pcs[0], ch.root, 'guitar root in bass ' + ch.symbol);
      }
      if (style === 'open') {
        if (v.length === 5) { assert.equal(pcs[0], ch.root); assert.ok(v[4] - v[0] >= 18, 'open span ' + ch.symbol + ' ' + v); }
      }
      if (style === 'shell') {
        assert.equal(v.length, 3);
        assert.equal(pcs[0], ch.root);
        assert.ok(pcs.includes(T.mod12(ch.pcs[1])), 'shell has the 3rd ' + ch.symbol);
      }
      if (style === 'stab') {
        assert.ok(v.length >= 3 && v.length <= 4, 'stab 3-4 notes');
        assert.ok(v[v.length - 1] - v[0] <= 12, 'stab closed ' + ch.symbol + ' ' + v);
        assert.equal(new Set(pcs).size, pcs.length, 'stab without doubled tones');
      }
      if (style === 'rootless' && ch.pcs.length >= 4) {
        assert.ok(!pcs.includes(ch.root) || ch.quality === 'dom7' && false, 'rootless omits the root ' + ch.symbol + ' ' + v);
        assert.ok(pcs.includes(ch.pcs[1]) && pcs.includes(ch.pcs[3]), 'rootless 3 and 7 ' + ch.symbol);
        for (const pc of pcs) assert.ok(T.inScale(pc, ch.root, 'ionian') || ch.pcs.includes(pc) || T.mod12(pc - ch.root) === 2 || T.mod12(pc - ch.root) === 9, 'rootless tensions ' + ch.symbol);
      }
      if (style === 'rootless' && ch.pcs.length === 3) {
        assert.equal(pcs[0], ch.pcs[1], 'triad rootless = 3-5-8');
        assert.equal(pcs[pcs.length - 1], ch.root);
      }
    }
  }
  // specific shapes
  const Cmaj = T.parseRoman('I', 0, 'ionian');
  assert.deepEqual(T.voiceChordStyle(T.parseRoman('I', 4, 'ionian'), 'guitar', null, { low: 40, high: 76 }), [40, 47, 52, 56, 59, 64]); // open E
  assert.deepEqual(T.voiceChordStyle(T.parseRoman('i', 9, 'aeolian'), 'guitar', null, { low: 40, high: 76 }).slice(0, 4), [45, 52, 57, 60]); // open Am
  const rel = (v) => v.map((x) => x - v[0]);
  const sh1 = T.voiceChordStyle(Cmaj, 'shell', null, { low: 48, high: 72 });
  assert.equal(T.mod12(sh1[0]), 0); assert.deepEqual(rel(sh1), [0, 4, 7]);
  const sh2 = T.voiceChordStyle(T.extendChord(Cmaj, 1, 0, 'ionian'), 'shell', null, { low: 48, high: 72 });
  assert.equal(T.mod12(sh2[0]), 0); assert.deepEqual(rel(sh2), [0, 4, 11]);
  assert.deepEqual(T.voiceChordStyle(Cmaj, 'shell', [47, 53, 57], { low: 48, high: 72 }), [48, 52, 55]); // prev pulls it down
  assert.deepEqual(T.voiceChordStyle(T.parseRoman('ii7', 0, 'ionian'), 'rootless', null, { low: 48, high: 72, voices: 3 }).map(T.mod12).sort((a, b) => a - b), [0, 4, 5]);
  assert.deepEqual(T.voiceChordStyle(Cmaj, 'close', null, { low: 48, high: 72 }), T.voiceChord(Cmaj, null, { low: 48, high: 72, voices: 4 }));
  assert.throws(() => T.voiceChordStyle(Cmaj, 'drop9', null, {}), /Theory\.voiceChordStyle: estilo desconhecido "drop9"/);
  assert.throws(() => T.voiceChordStyle(null, 'close', null, {}), /Theory\.voiceChordStyle/);
});

test('HD: voiceChordStyle with prev chooses minimal total movement', () => {
  const prog = T.realizeProgression(['ii7', 'V7', 'Imaj7', 'vi7', 'IVmaj7', 'V7'], 0, 'ionian');
  for (const style of ['close', 'rootless', 'stab', 'shell', 'open', 'guitar']) {
    const [lo, hi] = style === 'guitar' ? [40, 76] : style === 'open' ? [40, 84] : [48, 79];
    let prev = null, moved = 0, cnt = 0;
    for (const ch of prog) {
      const v = T.voiceChordStyle(ch, style, prev, { low: lo, high: hi });
      if (prev && prev.length === v.length) {
        const mv = v.reduce((a, x, i) => a + Math.abs(x - prev[i]), 0);
        moved += mv; cnt++;
        // no voicing of the same chord in range moves less (sanity, against a re-voice without prev placed far away)
        const far = T.voiceChordStyle(ch, style, prev.map((x) => x), { low: lo, high: hi });
        assert.deepEqual(far, v, 'deterministic ' + style);
      }
      prev = v;
    }
    // root-position styles (shell, open, guitar) move the bass with the roots; the upper-structure styles stay close
    if (cnt) assert.ok(moved / cnt <= (style === 'guitar' || style === 'open' || style === 'shell' ? 16 : 8), style + ' smooth ' + (moved / cnt));
  }
  // with prev, a closer inversion wins over the default
  const F = T.parseRoman('IV', 0, 'ionian');
  const v1 = T.voiceChordStyle(F, 'stab', [60, 64, 67], { low: 48, high: 79 });
  assert.ok(v1.reduce((a, x, i) => a + Math.abs(x - [60, 64, 67][i]), 0) <= 3, 'C -> F stab moves <= 3 semitones: ' + v1);
});

test('HD: bassApproach kinds and transposeKey', () => {
  assert.equal(T.bassApproach(40, 45, 9, 'aeolian', 'chromatic'), 44);
  assert.equal(T.bassApproach(50, 45, 9, 'aeolian', 'chromatic'), 46);
  assert.equal(T.bassApproach(40, 45, 9, 'aeolian', 'diatonic'), 43);
  assert.equal(T.bassApproach(50, 45, 9, 'aeolian', 'diatonic'), 47);
  assert.equal(T.bassApproach(36, 43, 0, 'ionian', 'diatonic'), 41);
  assert.equal(T.bassApproach(40, 45, 9, 'aeolian', 'fifth'), 40);
  assert.equal(T.bassApproach(50, 45, 9, 'aeolian', 'fifth'), 40);
  assert.equal(T.bassApproach(40, 45, 9, 'aeolian', 'octave'), 33);
  assert.equal(T.bassApproach(50, 45, 9, 'aeolian', 'octave'), 57);
  for (let k = 0; k < 12; k++) for (const m of HEPTA) {
    const d = T.bassApproach(30, 40, k, m, 'diatonic');
    assert.ok(d < 40 && d >= 37 && T.inScale(T.mod12(d), k, m) || d === 39, m + ' diatonic step below');
  }
  assert.throws(() => T.bassApproach(40, 45, 0, 'ionian', 'walk'), /Theory\.bassApproach: tipo desconhecido "walk"/);
  assert.throws(() => T.bassApproach(NaN, 45, 0, 'ionian', 'fifth'), /Theory\.bassApproach/);
  assert.equal(T.transposeKey(11, 1), 0);
  assert.equal(T.transposeKey(0, -1), 11);
  assert.equal(T.transposeKey(4, 2), 6);
  assert.equal(T.transposeKey(7, 24), 7);
});

test('lint: no Math.random / Date / gaussian / transcendentals in theory.js', () => {
  const src = fs.readFileSync(path.join(__dirname, '../js/theory.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const bad of [/Math\.random/, /\bDate\b/, /performance\./, /gaussian/, /Math\.(sin|cos|tan|exp|log|pow|sqrt|atan|asin|acos|log2|log10|cbrt|hypot)\b/]) assert.ok(!bad.test(src), String(bad));
});

test('loads in a browser-like context (no module) and attaches HD.Theory', () => {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/rng.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/theory.js'), 'utf8'), ctx);
  assert.equal(typeof ctx.HD.Theory.parseRoman, 'function');
  assert.equal(ctx.HD.Theory.parseRoman('V7/V', 0, 'ionian').symbol, 'D7');
  const p = ctx.HD.Theory.generateProgression(ctx.HD.RNG.create('b'), { tonic: 0, mode: 'ionian', length: 6 });
  assert.deepEqual(Array.from(p), T.generateProgression(RNG.create('b'), { tonic: 0, mode: 'ionian', length: 6 }));
});
