'use strict';
// Unit tests for C16.Theory (js/theory.js). Run: node --test tests/theory.test.js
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
  const gmix = { I: 'G', ii: 'Am', 'iii°': 'B°', IV: 'C', v: 'Dm', vi: 'Em', VII: 'F', V: 'D', bVI: 'Eb', I7: 'G7', bVII: 'E' };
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
