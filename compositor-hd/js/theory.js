/*
 * Compositor HD — music-theory engine (HD.Theory). Forked from the Compositor 16-bit engine.
 *
 * Pure, deterministic functions: no Math.random / Date anywhere. Randomness only
 * enters through the rng object passed to generateProgression (HD.RNG API).
 *
 * ---------------------------------------------------------------------------
 * Public API (see DESIGN.md §3.2):
 *   NOTE_NAMES_SHARP, NOTE_NAMES_FLAT, mod12, pcName, prefersFlats, midiName,
 *   keyName, MODES, scalePcs, inScale, degreeToMidi, midiToDegree,
 *   CHORD_QUALITIES, chordPcs, chordSymbol, parseRoman, diatonicChord,
 *   diatonicChords, functionOf, generateProgression, voiceChord, findParallels,
 *   relatedKeys, pivotChords, classifyTone, intervalName, consonance.
 *
 * Extras (helpers for the composer; all pure):
 *   STYLES, CADENCES                         lists of accepted generateProgression values
 *   parentMode(mode) -> heptatonic mode name (pentatonic/blues -> parent, else itself)
 *   spellScale(tonic, mode) -> string[]      letter-correct note names ('F#','E#'...)
 *   romanFor(interval, quality, mode) -> roman string that parseRoman maps back to
 *            (tonic + interval, quality) in that mode (e.g. romanFor(10,'maj','ionian') = 'bVII')
 *   sameChord(a, b) -> boolean               same root and quality
 *   scaleMidisInRange(tonic, mode, low, high) -> midi[] ascending
 *   chordMidisInRange(chord|pcs[], low, high) -> midi[] ascending
 *   nearestScaleMidi(tonic, mode, midi, dir=0) -> midi   (dir -1: <= midi, 1: >= midi, 0: nearest, ties down)
 *   nearestChordMidi(midi, chord|pcs[], dir=0) -> midi   (same dir semantics)
 *   stepInScale(tonic, mode, midi, steps) -> midi        move by scale steps (chromatic input snaps first)
 *   transposeChord(chord, semitones, {flats?}) -> chord copy with root/pcs/symbol moved (roman kept)
 *   voiceChord opts also accept { prevChord } (Chord of prevVoicing) to resolve chordal 7ths down.
 *   Extra chord qualities (beyond the required list): minAdd9 ('m(add9)', roman lowercase 'add9'),
 *   aug7 ('+7', roman '+7'), augMaj7 ('+maj7', roman '+maj7'; the III+ seventh of harmonic/melodic minor).
 *
 * ---------------------------------------------------------------------------
 * Spelling (prefersFlats): a key is spelled with the accidental type of the key
 * signature of its relative major (the ionian with the same notes; harmonic and
 * melodic minor use the natural-minor signature, phrygian dominant the signature
 * of its parent harmonic minor; pentatonic/blues their parent). Relative majors
 * C, G, D, A, E, B, F# -> sharps (C has none -> false); F, Bb, Eb, Ab, Db -> flats.
 * The 6-accidental case is spelled with sharps (F# major, D# minor, G# dorian ...),
 * the 5/7 case picks the 5-accidental spelling (B not Cb, Db not C#). Exception: if
 * that spelling of the scale would need a double accidental and the enharmonic one
 * does not, the enharmonic one is used (Eb/Ab harmonic & melodic minor, Bb/Eb
 * phrygian dominant instead of D#/G#, A#/D#).
 * Chord symbols from parseRoman are letter-correct: the root letter is the
 * numeral's letter (tonic letter + degree), so bVI in C is 'Ab' and vii°7/V is
 * 'F#°7'; E#, B#, Cb, Fb may appear; a double accidental falls back to the
 * key's plain enharmonic name.
 *
 * Roman numerals are relative to the CURRENT mode (contract): the subtonic is 'VII'
 * in aeolian/dorian/mixolydian but 'bVII' in ionian/harmonic minor; 'bVII' in
 * mixolydian would lower the mode's own VII again (Fb in G). generateProgression
 * always emits mode-correct numerals; use romanFor() to build them from intervals.
 *
 * functionOf mapping (r = root interval above the tonic; secondary chords are
 * judged against their target as a major tonic: V-type / vii-type / bII7 -> 'D',
 * ii / IV -> 'PD', else 'X'):
 *   r=0 'T' | r=7 'D' | r=11 dim-type 'D' | r=5 'PD' | r=2 'PD' (II7 dom -> 'D')
 *   r=1 'PD' (Neapolitan; bII7 tritone sub -> 'D') | r=8 major: 'T' in minor-third
 *   modes (VI as tonic substitute), 'PD' in major-third modes (borrowed bVI), aug 'T'
 *   r=9 minor 'T', dim-type 'PD' | r=4 minor 'T' | r=3 major/aug 'T'
 *   r=10 major/minor 'D' (subtonic / mixolydian bVII) | r=6 dim-type 'PD' | else 'X'.
 *
 * consonance(): two-voice sense — P1/P5/P8 'perfect', m3/M3/m6/M6 'imperfect';
 * the P4 counts as 'dissonant' (as in two-voice counterpoint), as do 2nds, 7ths, TT.
 *
 * findParallels(): a pair of voices (by index in the two sorted voicings) whose
 * interval is a perfect fifth (mod 12 = 7) in both chords, or an octave/unison
 * (mod 12 = 0) in both, where both voices move in the same direction.
 * ---------------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rng.js'));
  else { root.HD = root.HD || {}; root.HD.Theory = factory(root.HD.RNG); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (RNG) { // eslint-disable-line no-unused-vars
  'use strict';

  // ---------------------------------------------------------------- basics
  const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11];
  const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
  const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

  function mod12(n) { return ((n % 12) + 12) % 12; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function pcName(pc, opts) {
    return (opts && opts.flats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP)[mod12(pc)];
  }

  function midiName(midi, opts) {
    return pcName(midi, opts) + (Math.floor(midi / 12) - 1);
  }

  // Spell a pc on a given letter (0..6 = C..B). Returns null if it would need a double accidental.
  function spellOnLetter(pc, letter) {
    const d = mod12(pc - LETTER_PCS[mod(letter, 7)]);
    const L = LETTERS[mod(letter, 7)];
    if (d === 0) return L;
    if (d === 1) return L + '#';
    if (d === 11) return L + 'b';
    return null;
  }

  // ---------------------------------------------------------------- modes
  const MODES = {
    ionian: { intervals: [0, 2, 4, 5, 7, 9, 11], label: 'Maior', family: 'major', heptatonic: true },
    dorian: { intervals: [0, 2, 3, 5, 7, 9, 10], label: 'Dórico', family: 'minor', heptatonic: true },
    phrygian: { intervals: [0, 1, 3, 5, 7, 8, 10], label: 'Frígio', family: 'minor', heptatonic: true },
    lydian: { intervals: [0, 2, 4, 6, 7, 9, 11], label: 'Lídio', family: 'major', heptatonic: true },
    mixolydian: { intervals: [0, 2, 4, 5, 7, 9, 10], label: 'Mixolídio', family: 'major', heptatonic: true },
    aeolian: { intervals: [0, 2, 3, 5, 7, 8, 10], label: 'Menor', family: 'minor', heptatonic: true },
    locrian: { intervals: [0, 1, 3, 5, 6, 8, 10], label: 'Lócrio', family: 'other', heptatonic: true },
    harmonicMinor: { intervals: [0, 2, 3, 5, 7, 8, 11], label: 'Menor Harmônica', family: 'minor', heptatonic: true },
    melodicMinor: { intervals: [0, 2, 3, 5, 7, 9, 11], label: 'Menor Melódica', family: 'minor', heptatonic: true },
    phrygianDominant: { intervals: [0, 1, 4, 5, 7, 8, 10], label: 'Frígio Dominante', family: 'major', heptatonic: true },
    majorPentatonic: { intervals: [0, 2, 4, 7, 9], label: 'Pentatônica Maior', family: 'major', heptatonic: false, parent: 'ionian' },
    minorPentatonic: { intervals: [0, 3, 5, 7, 10], label: 'Pentatônica Menor', family: 'minor', heptatonic: false, parent: 'aeolian' },
    blues: { intervals: [0, 3, 5, 6, 7, 10], label: 'Blues', family: 'minor', heptatonic: false, parent: 'aeolian' },
  };
  const MODE_NAMES = Object.keys(MODES); // literal => deterministic order

  // Offset (semitones) from the tonic down to the relative-major tonic whose
  // key signature is used for spelling (see header).
  const REL_MAJOR_OFFSET = {
    ionian: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, aeolian: 9, locrian: 11,
    harmonicMinor: 9, melodicMinor: 9, phrygianDominant: 4,
  };
  const FLAT_MAJOR_KEYS = [1, 3, 5, 8, 10]; // Db Ab Eb Bb F

  function getMode(mode) {
    const m = MODES[mode];
    if (!m) throw new Error('Theory: unknown mode "' + mode + '"');
    return m;
  }
  function parentMode(mode) {
    const m = getMode(mode);
    return m.heptatonic ? mode : m.parent;
  }
  function heptIntervals(mode) { return MODES[parentMode(mode)].intervals; }

  // True if spelling the scale from this tonic name needs a double accidental.
  function needsDouble(tonic, pm, flats) {
    const L0 = LETTERS.indexOf(pcName(tonic, { flats })[0]);
    const iv = MODES[pm].intervals;
    for (let k = 0; k < 7; k++) if (spellOnLetter(tonic + iv[k], L0 + k) === null) return true;
    return false;
  }

  function prefersFlats(tonic, mode) {
    const pm = parentMode(mode);
    const rel = mod12(tonic - REL_MAJOR_OFFSET[pm]);
    let flats = FLAT_MAJOR_KEYS.indexOf(rel) >= 0;
    if (needsDouble(tonic, pm, flats) && !needsDouble(tonic, pm, !flats)) flats = !flats;
    return flats;
  }

  function tonicName(tonic, mode) { return pcName(tonic, { flats: prefersFlats(tonic, mode) }); }
  function tonicLetter(tonic, mode) { return LETTERS.indexOf(tonicName(tonic, mode)[0]); }

  function keyName(tonic, mode) { return tonicName(tonic, mode) + ' ' + getMode(mode).label; }

  function scalePcs(tonic, mode) { return getMode(mode).intervals.map((i) => mod12(tonic + i)); }

  function inScale(pc, tonic, mode) { return scalePcs(tonic, mode).indexOf(mod12(pc)) >= 0; }

  // Letter-correct spelling of the scale (heptatonic: one letter per degree;
  // pentatonic/blues: letters of the parent degrees, foreign tones as a flat of the next degree).
  function spellScale(tonic, mode) {
    const m = getMode(mode);
    const L0 = tonicLetter(tonic, mode);
    const flats = prefersFlats(tonic, mode);
    const hept = heptIntervals(mode);
    return m.intervals.map((iv) => {
      let k = hept.indexOf(iv);
      if (k < 0) k = hept.indexOf(iv + 1);
      if (k < 0) k = hept.indexOf(iv - 1);
      const s = k >= 0 ? spellOnLetter(tonic + iv, L0 + k) : null;
      return s || pcName(tonic + iv, { flats });
    });
  }

  function degreeToMidi(tonic, mode, degree, octave) {
    const iv = getMode(mode).intervals;
    const len = iv.length;
    const tonicMidi = 12 * (octave + 1) + mod12(tonic);
    return tonicMidi + 12 * Math.floor(degree / len) + iv[mod(degree, len)];
  }

  function midiToDegree(tonic, mode, midi, octave) {
    const iv = getMode(mode).intervals;
    const len = iv.length;
    const rel = midi - (12 * (octave + 1) + mod12(tonic));
    const oct = Math.floor(rel / 12);
    const within = rel - 12 * oct;
    let k = 0;
    for (let i = 0; i < len; i++) if (iv[i] <= within) k = i;
    return { degree: oct * len + k, exact: iv[k] === within };
  }

  // ---------------------------------------------------------------- chords
  const CHORD_QUALITIES = {
    maj: { intervals: [0, 4, 7], symbol: '' },
    min: { intervals: [0, 3, 7], symbol: 'm' },
    dim: { intervals: [0, 3, 6], symbol: '°' },
    aug: { intervals: [0, 4, 8], symbol: '+' },
    sus2: { intervals: [0, 2, 7], symbol: 'sus2' },
    sus4: { intervals: [0, 5, 7], symbol: 'sus4' },
    maj7: { intervals: [0, 4, 7, 11], symbol: 'maj7' },
    dom7: { intervals: [0, 4, 7, 10], symbol: '7' },
    min7: { intervals: [0, 3, 7, 10], symbol: 'm7' },
    m7b5: { intervals: [0, 3, 6, 10], symbol: 'ø7' },
    dim7: { intervals: [0, 3, 6, 9], symbol: '°7' },
    minMaj7: { intervals: [0, 3, 7, 11], symbol: 'm(maj7)' },
    maj6: { intervals: [0, 4, 7, 9], symbol: '6' },
    min6: { intervals: [0, 3, 7, 9], symbol: 'm6' },
    add9: { intervals: [0, 4, 7, 14], symbol: 'add9' },
    dom9: { intervals: [0, 4, 7, 10, 14], symbol: '9' },
    maj9: { intervals: [0, 4, 7, 11, 14], symbol: 'maj9' },
    min9: { intervals: [0, 3, 7, 10, 14], symbol: 'm9' },
    dom7sus4: { intervals: [0, 5, 7, 10], symbol: '7sus4' },
    // extras
    minAdd9: { intervals: [0, 3, 7, 14], symbol: 'm(add9)' },
    aug7: { intervals: [0, 4, 8, 10], symbol: '+7' },
    augMaj7: { intervals: [0, 4, 8, 11], symbol: '+maj7' },
  };
  const MINORISH = ['min', 'min7', 'minMaj7', 'min6', 'min9', 'minAdd9'];
  const DIMISH = ['dim', 'dim7', 'm7b5'];
  const DOMINANTISH = ['dom7', 'dom9', 'dom7sus4', 'aug7'];

  function getQuality(q) {
    const c = CHORD_QUALITIES[q];
    if (!c) throw new Error('Theory: unknown chord quality "' + q + '"');
    return c;
  }
  // 'major' | 'minor' | 'dim' | 'aug' | 'sus'
  function qualityType(q) {
    if (MINORISH.indexOf(q) >= 0) return 'minor';
    if (DIMISH.indexOf(q) >= 0) return 'dim';
    if (q === 'aug' || q === 'aug7' || q === 'augMaj7') return 'aug';
    if (q === 'sus2' || q === 'sus4' || q === 'dom7sus4') return 'sus';
    return 'major';
  }

  function chordPcs(root, quality) {
    const out = [];
    for (const i of getQuality(quality).intervals) {
      const pc = mod12(root + i);
      if (out.indexOf(pc) < 0) out.push(pc);
    }
    return out;
  }

  function chordSymbol(root, quality, opts) {
    const name = opts && opts.rootName ? opts.rootName : pcName(root, opts);
    return name + getQuality(quality).symbol;
  }

  function sameChord(a, b) {
    return !!a && !!b && mod12(a.root) === mod12(b.root) && a.quality === b.quality;
  }

  function isSubset(pcs, scale) {
    for (const p of pcs) if (scale.indexOf(p) < 0) return false;
    return true;
  }

  // Quality of the chord stacked in thirds on degree d of a 7-note interval set.
  function stackedQuality(hept, d, seventh) {
    const r = hept[mod(d, 7)];
    const t = mod12(hept[mod(d + 2, 7)] - r);
    const f = mod12(hept[mod(d + 4, 7)] - r);
    const s = mod12(hept[mod(d + 6, 7)] - r);
    const key = t + ',' + f + (seventh ? ',' + s : '');
    const map = {
      '4,7': 'maj', '3,7': 'min', '3,6': 'dim', '4,8': 'aug',
      '4,7,11': 'maj7', '4,7,10': 'dom7', '3,7,10': 'min7', '3,6,10': 'm7b5', '3,6,9': 'dim7',
      '3,7,11': 'minMaj7', '4,8,11': 'augMaj7', '4,8,10': 'aug7',
    };
    return map[key] || (seventh ? stackedQuality(hept, d, false) : 'maj');
  }

  // ---------------------------------------------------------------- roman numerals
  // quality -> [lowercase numeral?, suffix]   (inverse of the parser below)
  const ROMAN_FORM = {
    maj: [false, ''], min: [true, ''], dim: [true, '°'], aug: [false, '+'],
    sus2: [false, 'sus2'], sus4: [false, 'sus4'], maj7: [false, 'maj7'], dom7: [false, '7'],
    min7: [true, '7'], m7b5: [true, 'ø7'], dim7: [true, '°7'], minMaj7: [true, 'maj7'],
    maj6: [false, '6'], min6: [true, '6'], add9: [false, 'add9'], minAdd9: [true, 'add9'],
    dom9: [false, '9'], maj9: [false, 'maj9'], min9: [true, '9'], dom7sus4: [false, '7sus4'],
    aug7: [false, '+7'], augMaj7: [false, '+maj7'],
  };
  // suffix -> [quality if uppercase, quality if lowercase]  (null = invalid)
  const SUFFIX_QUALITY = {
    '': ['maj', 'min'], '°': ['dim', 'dim'], 'o': ['dim', 'dim'], '°7': ['dim7', 'dim7'], 'o7': ['dim7', 'dim7'],
    'ø': ['m7b5', 'm7b5'], 'ø7': ['m7b5', 'm7b5'], '+': ['aug', 'aug'], '+7': ['aug7', 'aug7'],
    '+maj7': ['augMaj7', 'augMaj7'], '7': ['dom7', 'min7'], 'maj7': ['maj7', 'minMaj7'], '6': ['maj6', 'min6'],
    'sus2': ['sus2', 'sus2'], 'sus4': ['sus4', 'sus4'], '7sus4': ['dom7sus4', 'dom7sus4'],
    'add9': ['add9', 'minAdd9'], '9': ['dom9', 'min9'], 'maj9': ['maj9', null],
  };
  const ROMAN_RE = /^([b#♭♯]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(°7|o7|ø7|\+maj7|\+7|maj7|maj9|7sus4|sus2|sus4|add9|°|o|ø|\+|7|6|9)?$/;

  function romanText(numeralIndex, accidental, quality) {
    const f = ROMAN_FORM[quality];
    if (!f) throw new Error('Theory: no roman form for quality "' + quality + '"');
    const n = NUMERALS[numeralIndex];
    return accidental + (f[0] ? n.toLowerCase() : n) + f[1];
  }

  // Roman numeral (relative to the CURRENT mode's heptatonic scale) for a chord
  // whose root lies `interval` semitones above the tonic.
  // Generic numeral (0..6) for a chromatic interval: the major-scale degree whose
  // letter it belongs to (b2 -> II, b3 -> III, #4/b5 -> IV for dim-type else V, b6 -> VI, b7 -> VII).
  const GENERIC_DEGREE = [0, 1, 1, 2, 2, 3, -1, 4, 5, 5, 6, 6];
  function romanFor(interval, quality, mode) {
    const hept = heptIntervals(mode);
    const iv = mod12(interval);
    const k = hept.indexOf(iv);
    if (k >= 0) return romanText(k, '', quality);
    let g = GENERIC_DEGREE[iv];
    if (g < 0) g = qualityType(quality) === 'dim' ? 3 : 4;
    const acc = iv - hept[g]; // always -1 or +1 for the modes in MODES
    return romanText(g, acc < 0 ? 'b' : '#', quality);
  }

  // Parse one roman token without slash. Returns {deg, acc, quality, upper} or throws.
  function parseToken(tok, whole) {
    const m = ROMAN_RE.exec(tok);
    if (!m) throw new Error('Theory.parseRoman: invalid roman numeral "' + whole + '"');
    const acc = m[1] === 'b' || m[1] === '♭' ? -1 : m[1] ? 1 : 0;
    const upper = m[2] === m[2].toUpperCase();
    const deg = NUMERALS.indexOf(m[2].toUpperCase());
    const sq = SUFFIX_QUALITY[m[3] || ''];
    const quality = sq[upper ? 0 : 1];
    if (!quality) throw new Error('Theory.parseRoman: invalid suffix in "' + whole + '"');
    return { deg, acc, quality };
  }

  function makeChord(roman, root, quality, rootName, degree, tonic, mode, secondaryOf) {
    const pcs = chordPcs(root, quality);
    const hept = heptIntervals(mode);
    const scale = hept.map((i) => mod12(tonic + i));
    const chromatic = !isSubset(pcs, scale);
    let borrowed = false;
    if (chromatic && !secondaryOf) {
      const self = parentMode(mode);
      for (const name of MODE_NAMES) {
        if (name === self || !MODES[name].heptatonic) continue;
        if (isSubset(pcs, MODES[name].intervals.map((i) => mod12(tonic + i)))) { borrowed = true; break; }
      }
    }
    const chord = {
      roman, root: mod12(root), quality, pcs,
      symbol: rootName + CHORD_QUALITIES[quality].symbol,
      func: 'X', degree, chromatic, borrowed, secondaryOf: secondaryOf || null,
    };
    chord.func = functionOf(chord, tonic, mode);
    return chord;
  }

  function parseRoman(roman, tonic, mode) {
    if (typeof roman !== 'string') throw new Error('Theory.parseRoman: roman must be a string');
    const text = roman.trim();
    if (!text) throw new Error('Theory.parseRoman: empty roman numeral');
    const hept = heptIntervals(mode);
    tonic = mod12(tonic);
    const L0 = tonicLetter(tonic, mode);
    const flats = prefersFlats(tonic, mode);
    const nameOf = (pc, letter) => spellOnLetter(pc, letter) || pcName(pc, { flats });

    const parts = text.split('/');
    if (parts.length > 2) throw new Error('Theory.parseRoman: nested secondary chords are not supported: "' + roman + '"');

    // Main (or target) token -> {root, letter, quality}
    const main = (tok) => {
      if (tok === 'N' || tok === 'N6') return { root: mod12(tonic + 1), letter: L0 + 1, quality: 'maj', deg: 1 };
      const t = parseToken(tok, roman);
      return { root: mod12(tonic + hept[t.deg] + t.acc), letter: L0 + t.deg, quality: t.quality, deg: t.deg };
    };

    if (parts.length === 1) {
      const c = main(parts[0]);
      return makeChord(text, c.root, c.quality, nameOf(c.root, c.letter), c.deg, tonic, mode, null);
    }
    if (!parts[0] || !parts[1]) throw new Error('Theory.parseRoman: invalid secondary chord "' + roman + '"');
    if (parts[0] === 'N' || parts[0] === 'N6') throw new Error('Theory.parseRoman: N cannot be applied: "' + roman + '"');
    const target = main(parts[1]);
    const x = parseToken(parts[0], roman);
    const r = mod12(target.root + MAJOR_STEPS[x.deg] + x.acc);
    const letter = target.letter + x.deg;
    return makeChord(text, r, x.quality, nameOf(r, letter), mod(letter - L0, 7), tonic, mode, parts[1]);
  }

  function diatonicChord(tonic, mode, degree, opts) {
    const hept = heptIntervals(mode);
    const d = mod(degree, 7);
    const q = stackedQuality(hept, d, !!(opts && opts.seventh));
    return parseRoman(romanText(d, '', q), tonic, mode);
  }

  function diatonicChords(tonic, mode, opts) {
    const out = [];
    for (let d = 0; d < 7; d++) out.push(diatonicChord(tonic, mode, d, opts));
    return out;
  }

  // Harmonic function; see the mapping in the header comment.
  function functionOf(chord, tonic, mode) {
    const q = chord.quality;
    const type = qualityType(q);
    const domish = DOMINANTISH.indexOf(q) >= 0;
    if (chord.secondaryOf) {
      let targetRoot;
      try { targetRoot = parseRoman(chord.secondaryOf, tonic, mode).root; } catch (e) { return 'X'; }
      const rx = mod12(chord.root - targetRoot);
      if (rx === 7 && (type === 'major' || domish || q === 'sus4')) return 'D';
      if (rx === 11 && type === 'dim') return 'D';
      if (rx === 1 && domish) return 'D';
      if (rx === 2 || rx === 5) return 'PD';
      return 'X';
    }
    const r = mod12(chord.root - tonic);
    const minorThird = heptIntervals(mode)[2] === 3;
    switch (r) {
      case 0: return 'T';
      case 7: return 'D';
      case 11: return type === 'dim' ? 'D' : 'X';
      case 5: return 'PD';
      case 2: return domish ? 'D' : 'PD';
      case 1: return domish ? 'D' : 'PD';
      case 8:
        if (type === 'major') return minorThird ? 'T' : 'PD';
        return type === 'aug' ? 'T' : 'X';
      case 9: return type === 'minor' ? 'T' : type === 'dim' ? 'PD' : 'X';
      case 4: return type === 'minor' ? 'T' : 'X';
      case 3: return type === 'major' || type === 'aug' ? 'T' : 'X';
      case 10: return type === 'major' || type === 'minor' ? 'D' : 'X';
      case 6: return type === 'dim' ? 'PD' : 'X';
      default: return 'X';
    }
  }

  // ---------------------------------------------------------------- progression engine
  //
  // generateProgression builds a progression in four passes:
  //  1. skeleton: a weighted Markov chain over the mode's triad palette. The weight
  //     of candidate c after chord p is
  //        c.weight (palette weight x style multiplier x chromaticism for borrowed chords)
  //        x FLOW[p.func][c.func] (T->T/PD/D, PD->PD/D(/T plagal), D->T; weak dominants
  //          such as bVII or minor v may also move to PD, e.g. bVII-IV-I)
  //        x ROOT_MOTION (descending fifths favoured, tritone discouraged) x pair bonuses
  //          (bVI-bVII, bVII-I, N-V, VI-V, IV-iv ...)
  //        x look-ahead into the next fixed chord (cadence), x0.45 if it equals the chord two back;
  //     identical neighbours are never allowed. The cadence is fixed first on the last two chords.
  //  2. secondary dominants (V, V7, vii°7, vii° of the NEXT chord), probability ~ chromaticism x style;
  //     jazzy may also insert a secondary ii-V (ii7/x V7/x x).
  //  3. jazzy tritone substitution (bII7 for a V inside the phrase that resolves to the tonic).
  //  4. extensions: sevenths with probability `sevenths` (V7 always allowed in authentic and
  //     deceptive cadences), jazzy 9ths/6ths, dreamy add9 / maj7.
  const STYLES = ['heroic', 'gentle', 'dark', 'driving', 'epic', 'jazzy', 'dreamy', 'modal', 'any'];
  const CADENCES = ['authentic', 'half', 'plagal', 'deceptive', 'modal', 'none'];

  // [interval above tonic, quality, function, weight, flags]
  //   flags: 'c' conventional chromatic chord (not scaled by chromaticism, e.g. V in natural minor)
  //          'w' weak dominant (subtonic, minor v): may also move on to a predominant
  // Chords that are chromatic in the mode (borrowed, Neapolitan) get weight x chromaticism.
  const PALETTES = {
    ionian: [[0, 'maj', 'T', 3], [9, 'min', 'T', 1.6], [4, 'min', 'T', 0.5], [5, 'maj', 'PD', 2], [2, 'min', 'PD', 1.6],
      [7, 'maj', 'D', 2.2], [11, 'dim', 'D', 0.3],
      [5, 'min', 'PD', 0.9], [8, 'maj', 'PD', 0.9], [10, 'maj', 'D', 0.9, 'w'], [3, 'maj', 'T', 0.45],
      [2, 'dim', 'PD', 0.3], [1, 'maj', 'PD', 0.35], [2, 'maj', 'PD', 0.4]],
    lydian: [[0, 'maj', 'T', 3], [4, 'min', 'T', 0.7], [9, 'min', 'T', 1.3], [11, 'min', 'D', 0.4, 'w'], [2, 'maj', 'PD', 2.4],
      [6, 'dim', 'PD', 0.15], [7, 'maj', 'D', 1.2],
      [5, 'maj', 'PD', 0.7], [10, 'maj', 'D', 0.5, 'w'], [8, 'maj', 'PD', 0.4]],
    mixolydian: [[0, 'maj', 'T', 3], [9, 'min', 'T', 0.9], [5, 'maj', 'PD', 2.2], [2, 'min', 'PD', 1.1],
      [10, 'maj', 'D', 2.4, 'w'], [7, 'min', 'D', 1.0, 'w'],
      [7, 'maj', 'D', 0.6], [5, 'min', 'PD', 0.4], [8, 'maj', 'PD', 0.45], [3, 'maj', 'T', 0.35]],
    dorian: [[0, 'min', 'T', 3], [3, 'maj', 'T', 1.2], [5, 'maj', 'PD', 2.4], [2, 'min', 'PD', 1.2],
      [10, 'maj', 'D', 1.8, 'w'], [7, 'min', 'D', 1.0, 'w'],
      [7, 'maj', 'D', 0.7], [5, 'min', 'PD', 0.5], [8, 'maj', 'PD', 0.6]],
    aeolian: [[0, 'min', 'T', 3], [8, 'maj', 'T', 1.5], [3, 'maj', 'T', 1.0], [5, 'min', 'PD', 2.2], [2, 'dim', 'PD', 0.4],
      [7, 'maj', 'D', 2.0, 'c'], [10, 'maj', 'D', 1.4, 'w'], [7, 'min', 'D', 0.6, 'w'], [11, 'dim', 'D', 0.3, 'c'],
      [5, 'maj', 'PD', 0.5], [1, 'maj', 'PD', 0.6]],
    phrygian: [[0, 'min', 'T', 3], [3, 'maj', 'T', 0.9], [8, 'maj', 'T', 1.0], [1, 'maj', 'PD', 2.4], [5, 'min', 'PD', 1.5],
      [10, 'min', 'D', 1.3, 'w'],
      [7, 'maj', 'D', 0.5], [10, 'maj', 'D', 0.6, 'w']],
    locrian: [[0, 'dim', 'T', 3], [3, 'min', 'T', 0.8], [1, 'maj', 'PD', 2.0], [5, 'min', 'PD', 1.4], [8, 'maj', 'PD', 1.0],
      [6, 'maj', 'D', 1.0, 'w'], [10, 'min', 'D', 1.0, 'w'],
      [7, 'maj', 'D', 0.4]],
    harmonicMinor: [[0, 'min', 'T', 3], [8, 'maj', 'T', 1.5], [3, 'aug', 'T', 0.12], [5, 'min', 'PD', 2.2], [2, 'dim', 'PD', 0.6],
      [7, 'maj', 'D', 2.4], [11, 'dim', 'D', 0.6],
      [10, 'maj', 'D', 0.8, 'w'], [3, 'maj', 'T', 0.8], [1, 'maj', 'PD', 0.6], [5, 'maj', 'PD', 0.3]],
    melodicMinor: [[0, 'min', 'T', 3], [3, 'aug', 'T', 0.12], [5, 'maj', 'PD', 1.6], [2, 'min', 'PD', 1.4],
      [7, 'maj', 'D', 2.4], [11, 'dim', 'D', 0.5],
      [5, 'min', 'PD', 1.0], [8, 'maj', 'T', 1.0], [10, 'maj', 'D', 0.6, 'w'], [3, 'maj', 'T', 0.6], [1, 'maj', 'PD', 0.4]],
    phrygianDominant: [[0, 'maj', 'T', 3], [8, 'aug', 'T', 0.15], [1, 'maj', 'PD', 2.4], [5, 'min', 'PD', 1.8],
      [10, 'min', 'D', 1.3, 'w'], [4, 'dim', 'D', 0.3],
      [8, 'maj', 'T', 1.0], [3, 'maj', 'T', 0.7], [10, 'maj', 'D', 0.7, 'w']],
  };

  // Style multipliers per chord key (interval + quality); missing = 1.
  const STYLE_WEIGHTS = {
    heroic: { '0maj': 1.2, '5maj': 1.3, '7maj': 1.4, '8maj': 1.6, '10maj': 1.6, '3maj': 1.2, '9min': 0.9, '4min': 0.6, '2min': 0.9, '11dim': 0.5, '5min': 0.9, '2dim': 0.5, '1maj': 0.6 },
    gentle: { '9min': 1.4, '5maj': 1.5, '2min': 1.2, '4min': 1.2, '7maj': 0.85, '11dim': 0.3, '5min': 1.4, '3maj': 1.2, '8maj': 1.1, '10maj': 0.9, '1maj': 0.4, '2dim': 0.6 },
    dark: { '5min': 1.5, '8maj': 1.3, '2dim': 1.8, '1maj': 2.2, '7maj': 1.2, '11dim': 1.8, '3maj': 0.7, '0maj': 0.8, '9min': 1.3, '4min': 1.2, '10maj': 0.9, '6dim': 1.5, '10min': 1.2 },
    driving: { '0maj': 1.1, '5maj': 1.5, '7maj': 1.3, '10maj': 1.6, '9min': 1.2, '8maj': 1.3, '3maj': 1.2, '2min': 0.7, '4min': 0.4, '11dim': 0.2, '2dim': 0.2, '7min': 1.2, '5min': 1.1 },
    epic: { '8maj': 2.4, '10maj': 2.4, '5min': 1.3, '3maj': 1.3, '2min': 0.5, '11dim': 0.3, '2dim': 0.4, '4min': 0.6, '1maj': 1.2 },
    jazzy: { '2min': 1.8, '7maj': 1.3, '9min': 1.3, '4min': 1.3, '2dim': 1.6, '11dim': 0.5, '5maj': 1.1, '10maj': 0.9, '1maj': 0.8 },
    dreamy: { '2maj': 3.2, '5maj': 1.5, '9min': 1.2, '4min': 1.3, '7maj': 0.6, '11dim': 0.1, '2dim': 0.3, '8maj': 1.2, '3maj': 1.1, '11min': 1.2 },
    modal: {},
    any: {},
  };
  // 'modal' style: characteristic chords x2.2; V and vii° x0.08 in modes without a leading tone.
  const MODAL_CHAR = {
    ionian: ['5maj', '9min'], dorian: ['5maj'], phrygian: ['1maj'], lydian: ['2maj'], mixolydian: ['10maj'],
    aeolian: ['10maj', '7min', '8maj'], locrian: ['1maj', '6maj'], harmonicMinor: ['5min', '8maj'],
    melodicMinor: ['5maj', '2min'], phrygianDominant: ['1maj', '10min'],
  };
  const NO_LEADING_TONE = ['dorian', 'mixolydian', 'phrygian', 'aeolian', 'locrian'];
  // Modal cadence penultimate chord per mode: [interval, quality, weight]
  const MODAL_CADENCE = {
    ionian: [[5, 'maj', 1]], lydian: [[2, 'maj', 1]], mixolydian: [[10, 'maj', 0.75], [7, 'min', 0.25]],
    dorian: [[5, 'maj', 0.65], [2, 'min', 0.35]], aeolian: [[10, 'maj', 0.6], [7, 'min', 0.4]],
    phrygian: [[1, 'maj', 0.75], [10, 'min', 0.25]], locrian: [[1, 'maj', 1]],
    harmonicMinor: [[5, 'min', 1]], melodicMinor: [[5, 'maj', 0.6], [2, 'min', 0.4]],
    phrygianDominant: [[1, 'maj', 0.75], [10, 'min', 0.25]],
  };
  const FLOW = { T: { T: 0.5, PD: 1, D: 0.75 }, PD: { T: 0.2, PD: 0.45, D: 1 }, D: { T: 1, PD: 0, D: 0.12 } };
  const STYLE_FLOW = {
    gentle: { 'T>T': 0.7, 'PD>T': 0.35 }, driving: { 'D>PD': 0.25, 'T>D': 0.9 }, jazzy: { 'PD>D': 1.4, 'T>PD': 1.2 },
    epic: { 'PD>T': 0.3 }, dreamy: { 'T>T': 0.7, 'PD>T': 0.3 }, modal: { 'PD>T': 0.45 },
  };
  // index = root motion in semitones (mod 12) from the previous chord
  const ROOT_MOTION = [0.6, 1.0, 1.15, 0.9, 0.9, 1.6, 0.35, 1.0, 1.15, 1.15, 0.95, 1.0];
  const PAIR_BONUS = {
    '8maj>10maj': 1.6, '10maj>0maj': 1.4, '10maj>0min': 1.4, '8maj>7maj': 1.4, '1maj>7maj': 1.8, '1maj>0min': 1.3,
    '1maj>0maj': 1.3, '7maj>0maj': 1.3, '7maj>0min': 1.3, '5maj>5min': 1.5, '11dim>0maj': 1.3, '11dim>0min': 1.3,
    '2dim>7maj': 1.3, '5min>7maj': 1.2,
  };
  const STYLE_SEVENTH = { heroic: 0.7, gentle: 1, dark: 1, driving: 0.6, epic: 0.6, jazzy: 1.6, dreamy: 1.2, modal: 0.8, any: 1 };
  const STYLE_SECONDARY = { heroic: 1.2, gentle: 0.9, dark: 0.8, driving: 0.5, epic: 0.8, jazzy: 2.0, dreamy: 0.6, modal: 0.15, any: 1 };

  function makeEntry(iv, q, f, w, flags, pm) {
    const hept = MODES[pm].intervals;
    const chromatic = !isSubset(chordPcs(iv, q), hept);
    return {
      iv, q, f, weight: w, key: iv + q, chromatic,
      weak: flags.indexOf('w') >= 0, conv: flags.indexOf('c') >= 0,
      roman: chromatic && iv === 1 && q === 'maj' ? 'N' : romanFor(iv, q, pm),
    };
  }

  function buildPalette(pm, style, chroma) {
    const sw = STYLE_WEIGHTS[style];
    const out = [];
    for (const row of PALETTES[pm]) {
      const e = makeEntry(row[0], row[1], row[2], row[3], row[4] || '', pm);
      let w = e.weight * (sw[e.key] || 1);
      if (style === 'modal') {
        if (MODAL_CHAR[pm].indexOf(e.key) >= 0) w *= 2.2;
        if (NO_LEADING_TONE.indexOf(pm) >= 0 && (e.key === '7maj' || e.key === '11dim')) w *= 0.08;
      }
      if (e.chromatic && !e.conv) w *= chroma * 1.2;
      e.weight = w;
      out.push(e);
    }
    return out;
  }

  function sameEntry(a, b) { return !!a && !!b && a.iv === b.iv && a.q === b.q; }

  function transWeight(a, b, style) {
    let f = FLOW[a.f][b.f];
    const so = STYLE_FLOW[style];
    if (so && so[a.f + '>' + b.f] !== undefined) f = so[a.f + '>' + b.f];
    if (a.weak && a.f === 'D' && b.f === 'PD') f = Math.max(f, 0.45);
    if (a.weak && a.f === 'D' && b.f === 'D') f = Math.max(f, 0.3);
    const d = mod12(b.iv - a.iv);
    let m = ROOT_MOTION[d];
    if (style === 'jazzy' && d === 5) m *= 1.5;
    const pb = PAIR_BONUS[a.key + '>' + b.key];
    if (pb) m *= pb;
    return f * m;
  }

  function guessFunc(iv, q, pm) {
    const f = functionOf({ root: iv, quality: q, secondaryOf: null }, 0, pm);
    return f === 'X' ? 'T' : f;
  }

  // Quality of chord `it` with a seventh added (null = keep the triad).
  function seventhQuality(it, pm, style) {
    const hept = MODES[pm].intervals;
    const k = hept.indexOf(it.iv);
    if (it.q !== 'maj' && it.q !== 'min' && it.q !== 'dim') return null;
    if (!it.chromatic && k >= 0 && stackedQuality(hept, k, false) === it.q) {
      const s = stackedQuality(hept, k, true);
      if (s === 'augMaj7' || s === 'aug7') return null;
      if (s === 'minMaj7') return style === 'jazzy' ? 'minMaj7' : null;
      return s;
    }
    if (it.q === 'maj') return [7, 2, 10, 1].indexOf(it.iv) >= 0 || (it.iv === 5 && hept[2] === 3) ? 'dom7' : 'maj7';
    if (it.q === 'min') return 'min7';
    return it.iv === 11 ? 'dim7' : 'm7b5';
  }

  function generateProgression(rng, opts) {
    opts = opts || {};
    if (!rng || typeof rng.next !== 'function') throw new Error('Theory.generateProgression: rng required');
    const tonic = mod12(opts.tonic || 0);
    const mode = opts.mode || 'ionian';
    const pm = parentMode(mode);
    const len = opts.length === undefined ? 4 : opts.length;
    if (!(Number.isInteger(len) && len >= 2)) throw new Error('Theory.generateProgression: length must be an integer >= 2');
    const cadence = opts.cadence || 'authentic';
    if (CADENCES.indexOf(cadence) < 0) throw new Error('Theory.generateProgression: unknown cadence "' + cadence + '"');
    const style = opts.style || 'any';
    if (STYLES.indexOf(style) < 0) throw new Error('Theory.generateProgression: unknown style "' + style + '"');
    const chroma = clamp01(opts.chromaticism === undefined ? 0.3 : +opts.chromaticism);
    const sevenths = clamp01(opts.sevenths === undefined ? 0.3 : +opts.sevenths);
    const startOnTonic = opts.startOnTonic !== false;
    const hept = MODES[pm].intervals;

    const pal = buildPalette(pm, style, chroma);
    const entryFor = (iv, q) => {
      for (const e of pal) if (e.iv === iv && e.q === q) return e;
      return makeEntry(iv, q, guessFunc(iv, q, pm), 0, '', pm);
    };
    const tonicEntry = entryFor(0, stackedQuality(hept, 0, false));
    const V = entryFor(7, 'maj');

    // ---- cadence (last two chords)
    let pen = null, fin = null;
    if (cadence === 'authentic') { pen = V; fin = tonicEntry; }
    else if (cadence === 'deceptive') { pen = V; fin = hept[2] === 3 || hept[5] === 8 ? entryFor(8, 'maj') : entryFor(9, 'min'); }
    else if (cadence === 'half') { fin = V; }
    else if (cadence === 'plagal') {
      const k = hept.indexOf(5);
      let q = k >= 0 ? stackedQuality(hept, k, false) : 'maj';
      if (q !== 'maj' && q !== 'min') q = 'maj';
      if (q === 'maj' && hept[2] === 4 && chroma > 0 && rng.chance(0.35 * chroma)) q = 'min'; // minor plagal (iv-I)
      pen = entryFor(5, q); fin = tonicEntry;
    } else if (cadence === 'modal') {
      const c = rng.weighted(MODAL_CADENCE[pm].map((r) => [r, r[2]]));
      pen = entryFor(c[0], c[1]); fin = tonicEntry;
    }

    const fixed = new Array(len).fill(null);
    if (fin) fixed[len - 1] = fin;
    if (pen) fixed[len - 2] = pen;
    if (startOnTonic && !fixed[0]) fixed[0] = tonicEntry;
    const locked = fixed.map((x) => !!x);

    // ---- 1. skeleton
    const seq = [];
    for (let i = 0; i < len; i++) {
      if (fixed[i]) { seq.push(fixed[i]); continue; }
      const prev = i > 0 ? seq[i - 1] : null;
      const prev2 = i > 1 ? seq[i - 2] : null;
      const next = i + 1 < len ? fixed[i + 1] : null;
      const pairs = [];
      for (const c of pal) {
        if (c.weight <= 0 || sameEntry(c, prev) || sameEntry(c, next)) continue;
        let w = c.weight;
        if (prev) w *= transWeight(prev, c, style);
        if (next) w *= transWeight(c, next, style) + 0.02;
        if (sameEntry(c, prev2)) w *= i > 2 && sameEntry(prev, seq[i - 3]) ? 0.12 : 0.45; // avoid A-B-A-B
        if (w > 0) pairs.push([c, w]);
      }
      if (!pairs.length) {
        for (const c of pal) if (!c.chromatic && !sameEntry(c, prev) && !sameEntry(c, next)) pairs.push([c, 1]);
      }
      seq.push(rng.weighted(pairs));
    }

    const items = seq.map((e) => ({ roman: e.roman, iv: e.iv, q: e.q, key: e.key, chromatic: e.chromatic, sec: null, done: false }));
    const parse = (r) => parseRoman(r, tonic, mode);
    const itemOf = (roman, sec) => {
      const c = parse(roman);
      return { roman, iv: mod12(c.root - tonic), q: c.quality, key: '', chromatic: c.chromatic, sec, done: true, chord: c };
    };
    const sameAs = (it, c) => !!it && mod12(it.iv) === mod12(c.root - tonic) && it.q === c.quality;

    // ---- 2. secondary dominants (and jazzy secondary ii-V)
    const pSec = clamp01(chroma * 0.35 * STYLE_SECONDARY[style]);
    if (pSec > 0) {
      for (let i = 1; i < len - 1; i++) {
        const t = items[i + 1];
        if (locked[i] || items[i - 1].sec || items[i].sec || t.sec) continue;
        if (t.iv === 0 || (t.q !== 'maj' && t.q !== 'min')) continue;
        if (!rng.chance(pSec)) continue;
        if (style === 'jazzy' && i >= 2 && !locked[i - 1] && !items[i - 2].sec && rng.chance(0.4)) {
          const s7 = sevenths > 0;
          const iiR = (t.q === 'min' ? (s7 ? 'iiø7/' : 'ii°/') : (s7 ? 'ii7/' : 'ii/')) + t.roman;
          const vR = (s7 ? 'V7/' : 'V/') + t.roman;
          if (!sameAs(items[i - 2], parse(iiR))) {
            items[i - 1] = itemOf(iiR, t.roman);
            items[i] = itemOf(vR, t.roman);
            continue;
          }
        }
        // seventh forms only with probability ~ sevenths (none at sevenths = 0)
        const form = rng.weighted([['V', 1 - 0.7 * sevenths], ['V7', 1.3 * sevenths], ['vii°7', (style === 'dark' ? 0.5 : 0.2) * sevenths], ['vii°', 0.08]]);
        let roman = form + '/' + t.roman;
        let c = parse(roman);
        if (!c.chromatic && form === 'V' && sevenths > 0) { roman = 'V7/' + t.roman; c = parse(roman); }
        if (!c.chromatic || sameAs(items[i - 1], c)) continue;
        items[i] = itemOf(roman, t.roman);
      }
    }

    // ---- 3. jazzy tritone substitution: bII7 for a V that resolves to the tonic (not the cadence V)
    if (style === 'jazzy' && chroma > 0 && sevenths > 0) {
      for (let i = 1; i < len - 1; i++) {
        const it = items[i];
        const nx = items[i + 1];
        if (locked[i] || it.sec || items[i - 1].sec || it.iv !== 7 || it.q !== 'maj' || nx.sec || nx.iv !== 0) continue;
        if (!rng.chance(0.6 * chroma)) continue;
        const sub = itemOf(romanFor(1, 'dom7', pm), null);
        if (!sameAs(items[i - 1], sub.chord)) items[i] = sub;
      }
    }

    // ---- 4. sevenths and colour tones
    const p7base = clamp01(sevenths * STYLE_SEVENTH[style]);
    // a colour tone may not add a new out-of-mode pitch class
    const okColour = (iv, oldQ, newQ) => {
      const was = chordPcs(iv, oldQ).filter((x) => hept.indexOf(x) < 0);
      for (const x of chordPcs(iv, newQ)) if (hept.indexOf(x) < 0 && was.indexOf(x) < 0) return false;
      return true;
    };
    const clashes = (i, iv, q) => [items[i - 1], items[i + 1]].some((o) => o && o.iv === iv && o.q === q);
    for (let i = 0; i < len; i++) {
      const it = items[i];
      if (it.done || it.roman === 'N') continue;
      const isLast = i === len - 1;
      if (i === len - 2 && locked[i] && (cadence === 'authentic' || cadence === 'deceptive')) {
        if (rng.chance(Math.max(sevenths, 0.3)) && !clashes(i, 7, 'dom7')) { it.roman = romanFor(7, 'dom7', pm); it.q = 'dom7'; }
        continue;
      }
      if (isLast && cadence === 'half') continue;
      if (isLast && cadence !== 'none' && style !== 'jazzy' && style !== 'dreamy') continue;
      let p7 = p7base;
      if (style === 'dreamy' && (it.key === '5maj' || it.key === '0maj')) p7 = clamp01(p7 * 1.5);
      let q = it.q;
      if (rng.chance(p7)) {
        const q7 = seventhQuality(it, pm, style);
        if (q7) {
          q = q7;
          if (style === 'jazzy') {
            const ext = { dom7: ['dom9', 0.35], maj7: ['maj9', 0.3], min7: ['min9', 0.3] }[q7];
            if (ext && rng.chance(ext[1]) && okColour(it.iv, q7, ext[0])) q = ext[0];
          }
        }
      } else if (style === 'dreamy' && (q === 'maj' || q === 'min') && it.iv !== 7) {
        if (rng.chance(q === 'maj' ? 0.3 + 0.3 * sevenths : 0.2)) q = q === 'maj' ? 'add9' : 'minAdd9';
      } else if (style === 'jazzy' && it.iv === 0 && (q === 'maj' || q === 'min')) {
        if (rng.chance(0.4)) q = q === 'maj' ? 'maj6' : 'min6';
      }
      if (q !== it.q && (!okColour(it.iv, it.q, q) || clashes(i, it.iv, q))) q = it.q;
      if (q !== it.q) { it.roman = romanFor(it.iv, q, pm); it.q = q; }
    }
    return items.map((it) => it.roman);
  }

  // ---------------------------------------------------------------- voice leading
  function findParallels(a, b) {
    const out = [];
    if (!a || !b) return out;
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const ca = mod12(Math.abs(a[j] - a[i]));
        const cb = mod12(Math.abs(b[j] - b[i]));
        const type = ca === 7 && cb === 7 ? 'P5' : ca === 0 && cb === 0 ? 'P8' : null;
        if (!type) continue;
        const di = b[i] - a[i], dj = b[j] - a[j];
        if (di === 0 || dj === 0 || (di > 0) !== (dj > 0)) continue;
        out.push({ type, voices: [i, j] });
      }
    }
    return out;
  }

  // Chord tones (as pcs) ordered from most to least essential: root, 3rd, 7th/6th, 9th, 5th.
  function tonePriority(root, quality) {
    const iv = getQuality(quality).intervals;
    const order = iv.length === 3 ? [0, 1, 2] : iv.length === 4 ? [0, 1, 3, 2] : [0, 1, 3, 4, 2];
    return order.map((k) => mod12(root + iv[k]));
  }

  // Which pcs fill `n` voices: [{pcs, cost}] (doubling alternatives for triads).
  function pcOptions(root, quality, n) {
    const pri = tonePriority(root, quality);
    if (n <= pri.length) return [{ pcs: pri.slice(0, n), cost: 0 }];
    const extra = n - pri.length;
    if (pri.length === 3 && extra === 1) {
      const dbl = qualityType(quality) === 'dim' ? [[1, 0.5], [0, 1.0], [2, 4]] : [[0, 0], [2, 1.5], [1, 3]];
      return dbl.map((d) => ({ pcs: pri.concat([pri[d[0]]]), cost: d[1] }));
    }
    const pcs = pri.slice();
    const cyc = pri.length >= 3 ? [pri[0], pri[pri.length - 1], pri[1]] : pri;
    for (let k = 0; k < extra; k++) pcs.push(cyc[k % cyc.length]);
    return [{ pcs, cost: 0 }];
  }

  function voiceChord(chord, prevVoicing, opts) {
    opts = opts || {};
    const n = opts.voices || 4;
    const low = opts.low !== undefined ? opts.low : 48;
    const high = opts.high !== undefined ? opts.high : 79;
    if (!chord || chord.root === undefined || !chord.quality) throw new Error('Theory.voiceChord: chord with root and quality required');
    const root = mod12(chord.root);
    const quality = chord.quality;
    const cpcs = chordPcs(root, quality);
    const prev = prevVoicing && prevVoicing.length ? prevVoicing.slice().sort((x, y) => x - y) : null;
    const center = (low + high) / 2;
    const type = qualityType(quality);

    // Tendency tones in the previous chord: [pc, resolution step]. A pc a semitone below the
    // new root (leading tone) resolves up; with opts.prevChord also its 3rd (if major) up
    // and its 7th down.
    const tend = [];
    if ((type === 'major' || type === 'minor') && cpcs.indexOf(mod12(root - 1)) < 0) tend.push([mod12(root - 1), 1, 3]);
    const pc = opts.prevChord;
    if (pc && pc.quality) {
      const piv = getQuality(pc.quality).intervals;
      const ptype = qualityType(pc.quality);
      if (ptype === 'major' || ptype === 'aug') {
        const third = mod12(pc.root + piv[1]);
        if (cpcs.indexOf(third) < 0 && cpcs.indexOf(mod12(third + 1)) >= 0 && third !== mod12(root - 1)) tend.push([third, 1, 2]);
      }
      if (piv.length >= 4) {
        const sev = mod12(pc.root + piv[3]);
        if (cpcs.indexOf(sev) < 0) tend.push([sev, -1, 1.5]);
      }
    }

    const cost = (v, optCost) => {
      let c = optCost;
      let sum = 0;
      for (let i = 0; i < n; i++) sum += v[i];
      const mean = sum / n;
      for (let i = 0; i + 1 < n; i++) {
        const gap = v[i + 1] - v[i];
        if (gap === 0) c += 8;
        else if (gap === 1) c += 2;
        if (gap > 12) c += gap - 12;
        if (gap < 3 && v[i] < 50) c += 1.5;
      }
      if (!prev) {
        const span = v[n - 1] - v[0];
        c += Math.abs(mean - center) * 0.6;
        if (span > 12) c += (span - 12) * 0.4;
        if (mod12(v[0]) === root) c -= 1;
        return c;
      }
      if (prev.length === n) {
        for (let i = 0; i < n; i++) {
          const d = v[i] - prev[i];
          const ad = d < 0 ? -d : d;
          c += ad;
          if (ad > 7) c += ad - 7;
          if (ad > 12) c += 8;
          if (d === 0) c -= 0.3;
          const ppc = mod12(prev[i]);
          for (const t of tend) {
            if (ppc !== t[0]) continue;
            if (d === t[1] || (t[1] < 0 && d === -2)) c -= t[2];
            else c += i === n - 1 ? t[2] : t[2] / 2;
          }
        }
        c += 10 * findParallels(prev, v).length;
        const outer = mod12(v[n - 1] - v[0]);
        const dt = v[n - 1] - prev[n - 1], db = v[0] - prev[0];
        if ((outer === 0 || outer === 7) && dt * db > 0 && Math.abs(dt) > 2) c += 1.5; // hidden 5th/8ve
      } else {
        for (let i = 0; i < n; i++) {
          let m = Infinity;
          for (const p of prev) m = Math.min(m, Math.abs(v[i] - p));
          c += m;
        }
      }
      c += 0.3 * Math.max(0, Math.abs(mean - center) - 5);
      return c;
    };

    let best = null, bestCost = Infinity;
    const options = pcOptions(root, quality, n);
    for (let pass = 0; pass < 2 && !best; pass++) {
      const strict = pass === 0;
      for (const opt of options) {
        const cands = opt.pcs.map((p) => {
          const out = [];
          for (let m = low + mod12(p - low); m <= high; m += 12) out.push(m);
          return out;
        });
        if (cands.some((l) => !l.length)) continue;
        const pick = new Array(n);
        const idx = new Array(n);
        const rec = (s, lo, hi) => {
          if (s === n) {
            const v = pick.slice().sort((x, y) => x - y);
            const k = cost(v, opt.cost);
            if (k < bestCost) { bestCost = k; best = v; }
            return;
          }
          const list = cands[s];
          for (let a = 0; a < list.length; a++) {
            const m = list[a];
            if (strict) {
              let bad = false;
              for (let t = 0; t < s; t++) {
                if (pick[t] === m || (opt.pcs[t] === opt.pcs[s] && idx[t] >= a)) { bad = true; break; }
              }
              if (bad) continue;
            }
            const nlo = Math.min(lo, m), nhi = Math.max(hi, m);
            if (nhi - nlo > 26) continue;
            pick[s] = m; idx[s] = a;
            rec(s + 1, nlo, nhi);
          }
        };
        rec(0, Infinity, -Infinity);
      }
    }
    if (best) return best;
    // Degenerate range: use whatever chord tones fit (or the low bound).
    const avail = chordMidisInRange(cpcs, low, high);
    const out = [];
    for (let i = 0; i < n; i++) out.push(avail.length ? avail[i % avail.length] : low);
    return out.sort((x, y) => x - y);
  }

  // ---------------------------------------------------------------- keys and modulation
  // relative: ionian <-> aeolian (+9 / +3); other church modes -> their relative ionian;
  //   harmonic/melodic minor, minor pentatonic, blues -> ionian +3; major pentatonic -> aeolian +9;
  //   phrygian dominant -> its parent harmonic minor (+5).
  // parallel: major family -> aeolian (major pentatonic -> minor pentatonic, phrygian dominant -> phrygian);
  //   minor family -> ionian (minor pentatonic / blues -> major pentatonic); locrian -> aeolian.
  function relatedKeys(tonic, mode) {
    const m = getMode(mode);
    tonic = mod12(tonic);
    let rel;
    if (mode === 'ionian' || mode === 'majorPentatonic') rel = { tonic: mod12(tonic + 9), mode: 'aeolian' };
    else if (mode === 'phrygianDominant') rel = { tonic: mod12(tonic + 5), mode: 'harmonicMinor' };
    else rel = { tonic: mod12(tonic - REL_MAJOR_OFFSET[parentMode(mode)]), mode: 'ionian' };
    let par;
    if (mode === 'majorPentatonic') par = 'minorPentatonic';
    else if (mode === 'minorPentatonic' || mode === 'blues') par = 'majorPentatonic';
    else if (mode === 'phrygianDominant') par = 'phrygian';
    else if (m.family === 'major') par = 'aeolian';
    else if (m.family === 'minor') par = 'ionian';
    else par = 'aeolian';
    return [
      { tonic: rel.tonic, mode: rel.mode, relation: 'relative' },
      { tonic: mod12(tonic + 7), mode, relation: 'dominant' },
      { tonic: mod12(tonic + 5), mode, relation: 'subdominant' },
      { tonic, mode: par, relation: 'parallel' },
      { tonic: mod12(tonic + 2), mode, relation: 'stepUp' },
    ];
  }

  // Triads diatonic in both keys, in the order of the source key's degrees.
  function pivotChords(fromTonic, fromMode, toTonic, toMode) {
    const a = diatonicChords(fromTonic, fromMode);
    const b = diatonicChords(toTonic, toMode);
    const out = [];
    for (const ca of a) {
      for (const cb of b) {
        if (sameChord(ca, cb)) out.push({ fromRoman: ca.roman, toRoman: cb.roman, root: ca.root, quality: ca.quality });
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- melody helpers
  // 'chord' (pc in chord) | 'chromatic' (pc not in the mode) | 'tension' (in-mode 9th/11th/13th
  // that works over this chord: 9 over anything but a b9 clash; 11 only over minor/sus/dim chords;
  // #11 over major/dominant; 13 over major, dominant and minor (not half-diminished);
  // altered b9/#9/b13 only over dominant 7ths) | 'scale' (other in-mode tones, incl. avoid notes).
  function classifyTone(midi, chord, tonic, mode) {
    const p = mod12(midi);
    const pcs = chord.pcs || chordPcs(chord.root, chord.quality);
    if (pcs.indexOf(p) >= 0) return 'chord';
    if (!inScale(p, tonic, mode)) return 'chromatic';
    const iv = mod12(p - chord.root);
    const q = chord.quality;
    const type = qualityType(q);
    const dom = DOMINANTISH.indexOf(q) >= 0;
    switch (iv) {
      case 2: return 'tension';
      case 1: case 3: case 8: return dom ? 'tension' : 'scale';
      case 5: return type === 'minor' || type === 'dim' || type === 'sus' ? 'tension' : 'scale';
      case 6: return type === 'major' ? 'tension' : 'scale';
      case 9: return q === 'm7b5' ? 'scale' : 'tension';
      default: return 'scale';
    }
  }

  const INTERVAL_NAMES = ['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7'];
  function intervalName(semitones) { return INTERVAL_NAMES[mod12(semitones)]; }

  function consonance(semitones) {
    const i = mod12(semitones);
    if (i === 0 || i === 7) return 'perfect';
    if (i === 3 || i === 4 || i === 8 || i === 9) return 'imperfect';
    return 'dissonant';
  }

  function scaleMidisInRange(tonic, mode, low, high) {
    const out = [];
    for (let m = low; m <= high; m++) if (inScale(m, tonic, mode)) out.push(m);
    return out;
  }

  function chordMidisInRange(chord, low, high) {
    const pcs = Array.isArray(chord) ? chord.map(mod12) : chord.pcs || chordPcs(chord.root, chord.quality);
    const out = [];
    for (let m = low; m <= high; m++) if (pcs.indexOf(mod12(m)) >= 0) out.push(m);
    return out;
  }

  function nearestIn(midi, test, dir) {
    if (test(midi)) return midi;
    for (let d = 1; d <= 12; d++) {
      if (dir <= 0 && test(midi - d)) return midi - d;
      if (dir >= 0 && test(midi + d)) return midi + d;
    }
    return midi;
  }

  function nearestScaleMidi(tonic, mode, midi, dir) {
    const sc = scalePcs(tonic, mode);
    return nearestIn(midi, (m) => sc.indexOf(mod12(m)) >= 0, dir || 0);
  }

  function nearestChordMidi(midi, chord, dir) {
    const pcs = Array.isArray(chord) ? chord.map(mod12) : chord.pcs || chordPcs(chord.root, chord.quality);
    return nearestIn(midi, (m) => pcs.indexOf(mod12(m)) >= 0, dir || 0);
  }

  function stepInScale(tonic, mode, midi, steps) {
    const r = midiToDegree(tonic, mode, midi, 4);
    if (!steps) return midi;
    let s = steps;
    if (!r.exact && s < 0) s += 1; // the floor degree is already one step below
    return degreeToMidi(tonic, mode, r.degree + s, 4);
  }

  function transposeChord(chord, semitones, opts) {
    const r = mod12(chord.root + semitones);
    const out = {};
    for (const k of Object.keys(chord)) out[k] = chord[k];
    out.root = r;
    out.pcs = chordPcs(r, chord.quality);
    out.symbol = chordSymbol(r, chord.quality, opts);
    return out;
  }

  // ================================================================ HD extensions (DESIGN §3.2)
  // All pure. Errors are pt-BR, prefixed with the function name.

  function realizeProgression(romans, tonic, mode) {
    if (!Array.isArray(romans)) throw new Error('Theory.realizeProgression: a progressão deve ser uma lista');
    return romans.map((r) => {
      try { return parseRoman(r, tonic, mode); } catch (e) { throw new Error('Theory.realizeProgression: numeral inválido "' + r + '"'); }
    });
  }

  function copyChord(c) {
    const o = {};
    for (const k of Object.keys(c)) o[k] = Array.isArray(c[k]) ? c[k].slice() : c[k];
    return o;
  }

  // Qualities extendChord leaves untouched (sus/aug and already-coloured 6/add9 chords, dim7).
  const EXT_KEEP = ['sus2', 'sus4', 'dom7sus4', 'aug', 'aug7', 'augMaj7', 'maj6', 'min6', 'add9', 'minAdd9', 'dim7'];
  const NINTH_OF = { maj7: 'maj9', min7: 'min9', dom7: 'dom9' };

  // Seventh quality for a triad: diatonic stacking in the parent heptatonic mode; dominant-type major
  // chords (V, secondary dominants) -> dom7; dim -> m7b5; chromatic triads by their own 7th degree.
  function seventhOf(chord, tonic, mode) {
    const q = chord.quality;
    if (q === 'dim') return 'm7b5';
    if (q !== 'maj' && q !== 'min') return q;
    const hept = heptIntervals(mode);
    const scale = hept.map((i) => mod12(tonic + i));
    const iv = mod12(chord.root - tonic);
    if (q === 'maj' && (iv === 7 || chord.secondaryOf)) return 'dom7';
    const k = hept.indexOf(iv);
    if (k >= 0 && isSubset(chordPcs(chord.root, q), scale) && stackedQuality(hept, k, false) === q) {
      const s = stackedQuality(hept, k, true);
      if (s === 'minMaj7') return 'min7';
      if (s === 'maj7' || s === 'dom7' || s === 'min7') return s;
    }
    if (q === 'min') return 'min7';
    if (scale.indexOf(mod12(chord.root + 11)) >= 0) return 'maj7';
    return scale.indexOf(mod12(chord.root + 10)) >= 0 ? 'dom7' : 'maj7';
  }

  // Rebuild a roman numeral for the same degree/secondary target with a new quality.
  function romanWithQuality(chord, quality, tonic, mode) {
    const want = (c) => c && c.root === mod12(chord.root) && c.quality === quality;
    const tries = [];
    if (typeof chord.roman === 'string') {
      const parts = chord.roman.split('/');
      const head = parts[0];
      let nh = null;
      if (head === 'N' || head === 'N6') nh = romanFor(1, quality, mode);
      else {
        const m = ROMAN_RE.exec(head);
        if (m) nh = romanText(NUMERALS.indexOf(m[2].toUpperCase()), m[1], quality);
      }
      if (nh) tries.push(parts.length === 2 ? nh + '/' + parts[1] : nh);
    }
    tries.push(romanFor(mod12(chord.root - tonic), quality, mode));
    for (const r of tries) {
      let c = null;
      try { c = parseRoman(r, tonic, mode); } catch (e) { c = null; }
      if (want(c)) return c;
    }
    return null;
  }

  function extendChord(chord, level, tonic, mode) {
    if (!chord || chord.root === undefined || !chord.quality) throw new Error('Theory.extendChord: acorde inválido');
    const lv = level === 2 ? 2 : level === 1 ? 1 : 0;
    if (lv === 0 || EXT_KEEP.indexOf(chord.quality) >= 0) return copyChord(chord);
    let q = seventhOf(chord, mod12(tonic), mode);
    if (lv === 2 && NINTH_OF[q]) {
      const scale = heptIntervals(mode).map((i) => mod12(tonic + i));
      if (scale.indexOf(mod12(chord.root + 2)) >= 0) q = NINTH_OF[q];
    }
    if (q === chord.quality) return copyChord(chord);
    const c = romanWithQuality(chord, q, mod12(tonic), mode);
    return c || copyChord(chord);
  }

  function powerChord(rootPc, low, high, n) {
    if (!Number.isFinite(rootPc) || !Number.isFinite(low) || !Number.isFinite(high)) throw new Error('Theory.powerChord: argumentos inválidos');
    const cnt = n === 2 ? 2 : 3;
    const top = cnt === 2 ? 7 : 12;
    let r = low + mod12(rootPc - low);
    if (r + top > high) r -= 12;
    return cnt === 2 ? [r, r + 7] : [r, r + 7, r + 12];
  }

  // Close-position stacks of a pc list (each pc once), every rotation and octave inside [low, high].
  function closeStacks(pcs, low, high, maxSpan) {
    const out = [];
    const k = pcs.length;
    for (let rot = 0; rot < k; rot++) {
      const order = [];
      for (let i = 0; i < k; i++) order.push(pcs[(rot + i) % k]);
      for (let m0 = low + mod12(order[0] - low); m0 <= high; m0 += 12) {
        const v = [m0];
        for (let i = 1; i < k; i++) {
          let d = mod12(order[i] - v[i - 1]);
          if (d === 0) d = 12;
          v.push(v[i - 1] + d);
        }
        if (v[k - 1] <= high && v[k - 1] - v[0] <= maxSpan) out.push(v);
      }
    }
    return out;
  }

  // Movement from prev (voice by voice when sizes match, else nearest neighbour), or distance to the centre.
  function voicingCost(v, prev, low, high) {
    if (prev && prev.length) {
      const p = prev.slice().sort((a, b) => a - b);
      let c = 0;
      if (p.length === v.length) for (let i = 0; i < v.length; i++) c += Math.abs(v[i] - p[i]);
      else {
        for (const x of v) { let m = 999; for (const y of p) m = Math.min(m, Math.abs(x - y)); c += m; }
        for (const y of p) { let m = 999; for (const x of v) m = Math.min(m, Math.abs(x - y)); c += m; }
      }
      return c;
    }
    let s = 0;
    for (const x of v) s += x;
    return Math.abs(s / v.length - (low + high) / 2);
  }

  function clusterCost(v) {
    let c = 0;
    for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) c += 1.5;
    return c;
  }

  function bestVoicing(cands, prev, low, high) {
    let best = null, bc = Infinity, bs = Infinity;
    for (const v of cands) {
      const c = voicingCost(v, prev, low, high) + clusterCost(v);
      let s = 0;
      for (const x of v) s += x;
      if (c < bc - 1e-9 || (Math.abs(c - bc) <= 1e-9 && s < bs)) { best = v; bc = c; bs = s; }
    }
    return best;
  }

  function chordParts(chord) {
    const iv = getQuality(chord.quality).intervals;
    const r = mod12(chord.root);
    const at = (i) => (iv[i] === undefined ? null : mod12(r + iv[i]));
    return { root: r, third: at(1), fifth: at(2), seventh: at(3), ninth: at(4), size: iv.length, iv };
  }

  // Guitar (standard tuning EADGBE): E/A shapes (root on string 6 or 5; D shape on string 4 as a
  // fallback), one note per string, contiguous strings up to the high E (4-6 strings), fretted notes
  // inside a 4-fret window (max - min <= 3), open strings allowed in low positions.
  const GUITAR_OPEN = [40, 45, 50, 55, 59, 64];
  function guitarShapes(chord, low, high) {
    const P = chordParts(chord);
    const pcs = chordPcs(P.root, chord.quality);
    const need = [P.root, P.third];
    if (P.seventh !== null) need.push(P.seventh);
    else if (P.fifth !== null) need.push(P.fifth);
    const shapes = [];
    for (const rs of [0, 1, 2]) {
      for (let rf = 0; rf <= 12; rf++) {
        if (mod12(GUITAR_OPEN[rs] + rf) !== P.root) continue;
        // open position (root fret <= 3): frets 1..rf+3 plus open strings; barre: frets rf..rf+3
        const openOk = rf <= 3;
        const wlo = openOk ? 1 : rf, whi = Math.max(rf, 1) + 3;
        const opts = [];
        for (let s = rs + 1; s < 6; s++) {
          const o = [];
          if (openOk && pcs.indexOf(mod12(GUITAR_OPEN[s])) >= 0) o.push(0);
          for (let f = wlo; f <= whi; f++) if (pcs.indexOf(mod12(GUITAR_OPEN[s] + f)) >= 0) o.push(f);
          if (!o.length) break; // strings stay contiguous: stop at the first unplayable one
          opts.push(o);
        }
        if (opts.length + 1 < 4) continue;
        // enumerate fret choices; a shape may also leave the top strings unplayed (>= 4 strings)
        const seen = {};
        const tryShape = (fr) => {
          const midis = fr.map((f, i) => GUITAR_OPEN[rs + i] + f);
          if (midis[0] < low || midis[midis.length - 1] > high) return;
          for (let i = 1; i < midis.length; i++) if (midis[i] <= midis[i - 1]) return;
          const fretted = fr.filter((f) => f > 0);
          if (fretted.length && Math.max.apply(null, fretted) - Math.min.apply(null, fretted) > 3) return;
          const have = midis.map(mod12);
          for (const n of need) if (have.indexOf(n) < 0) return;
          const key = fr.join(',');
          if (seen[key]) return;
          seen[key] = true;
          shapes.push({ rootString: 6 - rs, frets: fr, midis });
        };
        const rec = (s, frets) => {
          if (s + 1 >= 4) tryShape([rf].concat(frets));
          if (s === opts.length) return;
          for (const f of opts[s]) { frets.push(f); rec(s + 1, frets); frets.pop(); }
        };
        rec(0, []);
      }
      if (shapes.length && rs === 1) break; // E/A shapes found: no D-shape fallback
    }
    return shapes;
  }

  const VOICE_STYLES = ['close', 'open', 'power', 'guitar', 'rootless', 'stab', 'shell'];

  function voiceChordStyle(chord, style, prev, opts) {
    if (VOICE_STYLES.indexOf(style) < 0) throw new Error('Theory.voiceChordStyle: estilo desconhecido "' + style + '"');
    if (!chord || chord.root === undefined || !chord.quality) throw new Error('Theory.voiceChordStyle: acorde inválido');
    opts = opts || {};
    const low = opts.low !== undefined ? opts.low : 48;
    const high = opts.high !== undefined ? opts.high : 79;
    const P = chordParts(chord);
    const prevS = prev && prev.length ? prev.slice().sort((a, b) => a - b) : null;
    const fallback = () => voiceChord(chord, prevS, { low, high, voices: Math.max(3, Math.min(5, opts.voices || 4)) });
    if (style === 'close') return voiceChord(chord, prevS, { low, high, voices: opts.voices || 4 });
    if (style === 'power') {
      const n = opts.voices === 2 ? 2 : 3;
      const base = powerChord(P.root, low, high, n);
      const cands = [base];
      for (const d of [-12, 12]) {
        const v = base.map((x) => x + d);
        if (v[0] >= low && v[v.length - 1] <= high) cands.push(v);
      }
      return bestVoicing(cands, prevS, low, high).slice();
    }
    if (style === 'guitar') {
      const shapes = guitarShapes(chord, low, high);
      if (!shapes.length) return fallback();
      let best = null, bc = Infinity;
      for (const s of shapes) {
        let c = prevS ? voicingCost(s.midis, prevS, low, high) : 0;
        const fretted = s.frets.filter((f) => f > 0);
        const pos = fretted.length ? Math.min.apply(null, fretted) : 0;
        c += (6 - s.midis.length) * 1.5 + pos * (prevS ? 0.15 : 0.6) + (s.rootString === 4 ? 4 : 0);
        const i1 = s.midis[1] - s.midis[0];
        if (i1 !== 7 && i1 !== 12) c += 2; // muddy: the 2nd string is not the fifth/octave of the bass
        if (s.frets[0] > 0 && s.frets.indexOf(0) > 0) c += 0.8; // open string inside a fretted shape
        if (c < bc - 1e-9) { bc = c; best = s; }
      }
      return best.midis.slice();
    }
    let pcs;
    if (style === 'rootless') {
      if (P.seventh === null) pcs = [P.third, P.fifth, P.root];
      else {
        const ninth = P.ninth !== null ? P.ninth : mod12(P.root + 2);
        pcs = [P.third, P.seventh, ninth];
        if ((opts.voices || 4) >= 4) pcs.push(chord.quality === 'dom7' || chord.quality === 'dom9' ? mod12(P.root + 9) : P.fifth);
      }
      // close stacks of the set, but triads keep the 3-5-8 order (root on top)
      const cands = closeStacks(P.seventh === null ? pcs : pcs.slice().sort((a, b) => mod12(a - P.third) - mod12(b - P.third)), low, high, 12)
        .filter((v) => P.seventh !== null || (mod12(v[0]) === P.third && mod12(v[v.length - 1]) === P.root));
      return cands.length ? bestVoicing(cands, prevS, low, high).slice() : fallback();
    }
    if (style === 'stab') {
      const all = chordPcs(P.root, chord.quality);
      pcs = all.length <= 4 ? all : [P.third, P.fifth, P.seventh, P.ninth]; // 9th chords: 3-5-7-9
      const cands = closeStacks(pcs, low, high, 12);
      return cands.length ? bestVoicing(cands, prevS, low, high).slice() : fallback();
    }
    if (style === 'shell') {
      const top = P.seventh !== null ? P.seventh : P.fifth;
      const cands = [];
      for (let r = low + mod12(P.root - low); r <= high; r += 12) {
        const v = [r, r + mod12(P.third - P.root), r + mod12(top - P.root)];
        if (v[2] <= high) cands.push(v);
      }
      return cands.length ? bestVoicing(cands, prevS, low, high).slice() : fallback();
    }
    // open: root in the bass + drop-2 of a 4-voice upper structure; 5 notes spanning >= 18 semitones
    let upper;
    if (P.size === 3) upper = [P.root, P.third, P.fifth];
    else if (P.size === 4) upper = [P.root, P.third, P.fifth, P.seventh];
    else upper = [P.third, P.fifth, P.seventh, P.ninth];
    const cands = [];
    const stacks = closeStacks(upper, low, high + 12, 12);
    for (const st0 of stacks) {
      let st = st0;
      if (st.length === 3) st = st.concat([st[0] + 12]); // triad: double the lowest tone on top
      if (st[3] - st[0] > 12) continue;
      const d = st.slice();
      d[2] -= 12; // drop-2
      d.sort((a, b) => a - b);
      for (let r = low + mod12(P.root - low); r <= d[0] - 3; r += 12) {
        const v = [r].concat(d);
        if (v[0] < low || v[4] > high) continue;
        if (v[4] - v[0] < 18) continue;
        let dup = false;
        for (let i = 1; i < 5; i++) if (v[i] === v[i - 1]) dup = true;
        if (!dup) cands.push(v);
      }
    }
    if (!cands.length) return fallback();
    return bestVoicing(cands, prevS, low, high).slice();
  }

  // Approach note into `to` (midi) from `from` (midi).
  //   chromatic: a semitone from the side of `from` · diatonic: the scale step on that side ·
  //   fifth: the target's fifth placed below it (dominant approach, to - 5) · octave: the target's octave on that side.
  function bassApproach(from, to, tonic, mode, kind) {
    if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('Theory.bassApproach: notas inválidas');
    const below = from <= to;
    switch (kind) {
      case 'chromatic': return below ? to - 1 : to + 1;
      case 'diatonic': {
        const s = stepInScale(tonic, mode, to, below ? -1 : 1);
        return s === to ? (below ? to - 1 : to + 1) : s;
      }
      case 'fifth': return to - 5;
      case 'octave': return below ? to - 12 : to + 12;
      default: throw new Error('Theory.bassApproach: tipo desconhecido "' + kind + '"');
    }
  }

  function transposeKey(tonic, semis) { return mod12(mod12(tonic) + (semis | 0)); }

  return {
    NOTE_NAMES_SHARP, NOTE_NAMES_FLAT, mod12, pcName, prefersFlats, midiName, keyName, MODES, scalePcs, inScale,
    degreeToMidi, midiToDegree, CHORD_QUALITIES, chordPcs, chordSymbol, parseRoman, diatonicChord, diatonicChords,
    functionOf, generateProgression, voiceChord, findParallels, relatedKeys, pivotChords, classifyTone,
    intervalName, consonance,
    // extras
    STYLES, CADENCES, parentMode, spellScale, romanFor, sameChord, scaleMidisInRange, chordMidisInRange,
    nearestScaleMidi, nearestChordMidi, stepInScale, transposeChord,
    // HD (§3.2)
    realizeProgression, extendChord, powerChord, voiceChordStyle, bassApproach, transposeKey,
    VOICE_STYLES, guitarShapes,
  };
});
