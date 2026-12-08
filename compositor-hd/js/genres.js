/*
 * Compositor HD — genres, moods, vibes and shared tables (HD.Genres).
 *
 * Pure data + a few pure helpers (DESIGN.md §3.3, §5, §6, §8):
 *   GENRES {id: GenreDef}, GENRE_IDS, GROUPS, MOODS/MOOD_IDS, VIBES/VIBE_IDS, SECTION_TYPES, ROLES,
 *   ROLE_ORDER, LENGTHS, INSTRUMENT_KEYS, INSTRUMENT_RANGES, INSTRUMENT_INFO, KIT_KEYS, DRUM_LANES,
 *   get(id), parseGrid(str, stepsPerBar), parseForm(str, groupTimes), combine(g, m, v).
 *
 * Archetype progressions are [romans[], weight, modes?]; the optional third element restricts the
 * archetype to those modes (numerals are relative to the current mode, as in HD.Theory).
 * No randomness here; no Math.random / Date.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.HD = root.HD || {}; root.HD.Genres = factory(); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function r3(x) { return Math.round(x * 1000) / 1000; }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function deep(x) { return JSON.parse(JSON.stringify(x)); }

  // ------------------------------------------------------------------ shared tables
  const LENGTHS = {
    short: { label: 'Curta', target: [95, 130], range: [75, 150] },
    medium: { label: 'Média', target: [150, 200], range: [130, 225] },
    long: { label: 'Longa', target: [210, 260], range: [190, 300] },
  };

  const SECTION_TYPES = {
    intro: { code: 'I', label: 'Intro', energy: 0.30 },
    verse: { code: 'V', label: 'Verso', energy: 0.50 },
    pre: { code: 'P', label: 'Pré-refrão', energy: 0.62 },
    chorus: { code: 'C', label: 'Refrão', energy: 0.82 },
    post: { code: 'Q', label: 'Pós-refrão', energy: 0.75 },
    build: { code: 'B', label: 'Build', energy: 0.65 },
    drop: { code: 'D', label: 'Drop', energy: 1.0 },
    breakdown: { code: 'K', label: 'Breakdown', energy: 0.35 },
    bridge: { code: 'R', label: 'Ponte', energy: 0.55 },
    solo: { code: 'S', label: 'Solo', energy: 0.80 },
    outro: { code: 'O', label: 'Outro', energy: 0.30 },
  };
  const CODE_TYPE = {};
  for (const t of Object.keys(SECTION_TYPES)) CODE_TYPE[SECTION_TYPES[t].code] = t;

  const ROLES = {
    drums: { label: 'Bateria', bus: 'drums' },
    perc: { label: 'Percussão', bus: 'drums' },
    bass: { label: 'Baixo', bus: 'bass' },
    chords: { label: 'Harmonia', bus: 'music' },
    pad: { label: 'Pad', bus: 'music' },
    arp: { label: 'Arpejo', bus: 'music' },
    lead: { label: 'Lead', bus: 'lead' },
    counter: { label: 'Resposta', bus: 'lead' },
    vox: { label: 'Vocal chop', bus: 'lead' },
    fx: { label: 'Efeitos', bus: 'fx' },
    texture: { label: 'Textura', bus: 'fx' },
  };
  const ROLE_ORDER = ['drums', 'perc', 'bass', 'chords', 'chords2', 'pad', 'arp', 'lead', 'counter', 'vox', 'fx', 'texture'];

  // §8 (copied literally): key, label, family, range ([lo, hi] or null for fx), voice mode, maxVoices, GM program
  const INSTRUMENT_TABLE = [
    ['supersaw', 'Supersaw', 'synth', [48, 96], 'poly', 6, 81],
    ['sawLead', 'Lead Serra', 'synth', [55, 96], 'mono', 1, 81],
    ['squareLead', 'Lead Quadrado', 'synth', [55, 96], 'mono', 1, 80],
    ['pluck', 'Pluck', 'synth', [48, 96], 'poly', 8, 84],
    ['padWarm', 'Pad Quente', 'synth', [36, 88], 'poly', 6, 89],
    ['padAir', 'Pad Etéreo', 'synth', [48, 96], 'poly', 6, 88],
    ['choirPad', 'Coral', 'vox', [43, 84], 'poly', 6, 52],
    ['strings', 'Cordas', 'synth', [36, 96], 'poly', 8, 48],
    ['brass', 'Metais', 'synth', [48, 84], 'poly', 6, 61],
    ['epianoFM', 'Piano Elétrico', 'keys', [36, 96], 'poly', 8, 4],
    ['piano', 'Piano', 'keys', [21, 108], 'poly', 10, 0],
    ['organ', 'Órgão', 'keys', [36, 96], 'poly', 8, 16],
    ['bells', 'Sinos', 'keys', [60, 108], 'poly', 8, 14],
    ['mallet', 'Marimba', 'keys', [48, 96], 'poly', 8, 12],
    ['gtrClean', 'Guitarra Limpa', 'guitar', [40, 88], 'poly', 6, 27],
    ['gtrCrunch', 'Guitarra Crunch', 'guitar', [40, 88], 'poly', 6, 29],
    ['gtrDist', 'Guitarra Distorcida', 'guitar', [35, 88], 'poly', 6, 30],
    ['gtrAcoustic', 'Violão', 'guitar', [40, 88], 'poly', 6, 25],
    ['bassFinger', 'Baixo (dedo)', 'bass', [28, 60], 'mono', 1, 33],
    ['bassPick', 'Baixo (palheta)', 'bass', [28, 60], 'mono', 1, 34],
    ['bass808', '808', 'bass', [24, 55], 'legato', 1, 38],
    ['sub', 'Sub', 'bass', [24, 55], 'legato', 1, 38],
    ['reese', 'Reese', 'bass', [24, 55], 'legato', 1, 39],
    ['acid', 'Acid 303', 'bass', [36, 60], 'legato', 1, 87],
    ['synthBass', 'Baixo Synth', 'bass', [28, 60], 'mono', 1, 38],
    ['fmBass', 'Baixo FM', 'bass', [28, 60], 'mono', 1, 39],
    ['cowbellPhonk', 'Cowbell Phonk', 'synth', [60, 96], 'poly', 4, 113],
    ['vocalChop', 'Vocal Chop', 'vox', [48, 84], 'mono', 1, 54],
    ['riser', 'Riser', 'fx', null, 'poly', 2, 98],
    ['downlifter', 'Downlifter', 'fx', null, 'poly', 2, 98],
    ['impact', 'Impacto', 'fx', null, 'poly', 2, 118],
    ['noiseSweep', 'Varredura', 'fx', null, 'poly', 2, 98],
    ['reverseCrash', 'Prato Reverso', 'fx', null, 'poly', 2, 119],
    ['vinyl', 'Vinil', 'fx', null, 'poly', 1, 96],
    ['rain', 'Chuva', 'fx', null, 'poly', 1, 96],
  ];
  const INSTRUMENT_KEYS = INSTRUMENT_TABLE.map((r) => r[0]);
  const INSTRUMENT_RANGES = {};
  const INSTRUMENT_INFO = {};
  for (const r of INSTRUMENT_TABLE) {
    INSTRUMENT_RANGES[r[0]] = r[3] ? r[3].slice() : null;
    INSTRUMENT_INFO[r[0]] = { label: r[1], family: r[2], range: r[3] ? r[3].slice() : null, voiceMode: r[4], maxVoices: r[5], gm: r[6] };
  }
  const KIT_KEYS = ['kit808', 'kit909', 'kitTrap', 'kitAcoustic', 'kitMetal', 'kitLofi', 'kitBreak', 'kitFunk', 'kitSynthwave'];
  const KIT_LABELS = {
    kit808: 'Kit 808', kit909: 'Kit 909', kitTrap: 'Kit Trap', kitAcoustic: 'Bateria Acústica', kitMetal: 'Bateria Metal',
    kitLofi: 'Kit Lo-fi', kitBreak: 'Kit Breakbeat', kitFunk: 'Kit Funk', kitSynthwave: 'Kit Synthwave',
  };

  // §5.0 lanes -> GM notes
  const DRUM_LANES = {
    K: 36, k: 35, S: 38, C: 39, X: 37, H: 42, P: 44, O: 46, R: 51, B: 53, Y: 49, N: 52,
    T: 50, M: 47, F: 43, W: 56, A: 54, Z: 70, Q: 62, J: 63, L: 64, G: 29,
  };
  const GRID_VEL = { g: 0.30, o: 0.55, x: 0.80, X: 1.00 };

  // ------------------------------------------------------------------ moods (§6)
  const MAJOR_MODES = ['ionian', 'lydian', 'mixolydian'];
  const MOODS = {
    feliz: { label: 'Feliz', modes: { ionian: 2, mixolydian: 1.5, lydian: 1.3 }, minors: 0.35, bpm: 4, e: 0.10, d: 0.10, bright: 0.20, color: 0, chroma: 0.10, rev: 0, minorBias: -0.5 },
    melancolico: { label: 'Melancólico', modes: { aeolian: 2, dorian: 1.3, ionian: 0.6 }, bpm: -6, e: -0.10, d: -0.10, bright: -0.15, color: 1, chroma: 0.20, rev: 0.15, minorBias: 0.6 },
    sombrio: { label: 'Sombrio', modes: { phrygian: 2.5, harmonicMinor: 1.8, aeolian: 1.3 }, majors: 0.15, bpm: -3, e: 0, d: 0, bright: -0.25, color: 0, chroma: 0.30, rev: 0.10, minorBias: 0.8 },
    epico: { label: 'Épico', modes: { aeolian: 1.5, harmonicMinor: 1.3, ionian: 1.2 }, bpm: 2, e: 0.15, d: 0.15, bright: 0.10, color: 0, chroma: 0.20, rev: 0.20, minorBias: 0.2, bias: { strings: 1.5, choirPad: 1.5 } },
    relaxado: { label: 'Relaxado', modes: { dorian: 1.5, ionian: 1.3, lydian: 1.2 }, bpm: -10, e: -0.20, d: -0.20, bright: -0.10, color: 2, chroma: 0.15, rev: 0.10, minorBias: 0 },
    energetico: { label: 'Energético', modes: { mixolydian: 1.3, ionian: 1.2 }, bpm: 8, e: 0.20, d: 0.20, bright: 0.15, color: 0, chroma: 0.10, rev: -0.10, minorBias: -0.2 },
    romantico: { label: 'Romântico', modes: { ionian: 1.5, lydian: 1.2 }, bpm: -5, e: -0.10, d: -0.10, bright: 0, color: 2, chroma: 0.25, rev: 0.10, minorBias: 0 },
    misterioso: { label: 'Misterioso', modes: { dorian: 1.5, phrygian: 1.5, harmonicMinor: 1.3, lydian: 1.2 }, bpm: -2, e: -0.05, d: -0.05, bright: -0.10, color: 1, chroma: 0.40, rev: 0.15, minorBias: 0.4 },
    agressivo: { label: 'Agressivo', modes: { phrygian: 2, phrygianDominant: 2, aeolian: 1.5 }, majors: 0.2, bpm: 6, e: 0.25, d: 0.20, bright: 0.10, color: 0, chroma: 0.15, rev: -0.15, minorBias: 0.7, drive: 0.2 },
    nostalgico: { label: 'Nostálgico', modes: { ionian: 1.3, mixolydian: 1.2, aeolian: 1.2 }, bpm: -4, e: -0.05, d: 0, bright: -0.15, color: 1, chroma: 0.20, rev: 0.05, minorBias: 0.1, tape: 0.15, lofi: 0.1 },
    sonhador: { label: 'Sonhador', modes: { lydian: 2, ionian: 1.3, dorian: 1.2 }, bpm: -6, e: -0.10, d: -0.10, bright: 0.05, color: 2, chroma: 0.20, rev: 0.25, minorBias: 0, delay: 0.15, width: 0.2 },
  };
  const MOOD_IDS = Object.keys(MOODS);

  // ------------------------------------------------------------------ vibes (§6)
  const VIBES = {
    noite: { label: 'Noite na cidade', bpm: 0, e: 0, d: 0, bright: -0.10, rev: 0.10, dly: 0.10, lofi: 0, width: 0.10, texture: null, bias: ['epianoFM', 'padWarm', 'sawLead'] },
    academia: { label: 'Academia', bpm: 6, e: 0.25, d: 0.20, bright: 0.10, rev: -0.15, dly: 0, lofi: 0, width: 0, texture: null, bias: ['bass808', 'gtrDist'], drive: 0.2 },
    estudo: { label: 'Estudo/foco', bpm: -8, e: -0.25, d: -0.25, bright: -0.15, rev: 0, dly: 0, lofi: 0.15, width: 0, texture: 'vinyl', bias: [], leadDb: -3, leadDensity: 0.7 },
    festa: { label: 'Festa', bpm: 4, e: 0.20, d: 0.15, bright: 0.15, rev: 0, dly: 0, lofi: 0, width: 0, texture: null, bias: ['vocalChop', 'supersaw'], sidechain: 0.1 },
    estrada: { label: 'Estrada', bpm: 2, e: 0.10, d: 0, bright: 0.05, rev: 0, dly: 0.10, lofi: 0, width: 0.10, texture: null, bias: ['gtrClean', 'sawLead', 'strings'] },
    praia: { label: 'Praia/verão', bpm: 0, e: 0.05, d: 0, bright: 0.20, rev: 0, dly: 0.05, lofi: 0, width: 0.10, texture: null, bias: ['mallet', 'gtrAcoustic', 'pluck'], majors: 1.3 },
    chuva: { label: 'Chuva', bpm: -6, e: -0.15, d: -0.10, bright: -0.20, rev: 0.15, dly: 0.10, lofi: 0.20, width: 0, texture: 'rain', bias: ['piano', 'padAir'] },
    espaco: { label: 'Espaço', bpm: -4, e: -0.05, d: -0.10, bright: 0, rev: 0.30, dly: 0.20, lofi: 0, width: 0.30, texture: null, bias: ['padAir', 'bells', 'arp:pluck'], lydian: 1.3 },
    pordosol: { label: 'Pôr do sol', bpm: -3, e: 0, d: 0, bright: 0.05, rev: 0.10, dly: 0.10, lofi: 0.10, width: 0.10, texture: null, bias: ['epianoFM', 'gtrClean', 'padWarm'] },
    drift: { label: 'Drift', bpm: 5, e: 0.20, d: 0.10, bright: 0, rev: 0, dly: 0, lofi: 0.10, width: 0, texture: null, bias: ['cowbellPhonk', 'bass808'], bassDist: 0.3 },
  };
  const VIBE_IDS = Object.keys(VIBES);

  // Affinities for "Auto" (missing = 0.3)
  function aff(listed, ids) {
    const o = {};
    for (const id of ids) o[id] = listed[id] !== undefined ? listed[id] : 0.3;
    return o;
  }

  // ------------------------------------------------------------------ shared groove pieces
  const LO_DEFAULT = { K: 'x.......x.......', X: '....o.......o...', H: 'o.o.o.o.o.o.o.o.' };
  const P = (romans) => romans.split(' ');

  // ------------------------------------------------------------------ genres (§5)
  const GENRES = {
    pop: {
      id: 'pop', label: 'Pop', group: 'poprock',
      desc: 'Refrões grudentos que voltam sempre iguais, batida limpa e acordes de piano ou violão.',
      bpm: [96, 124], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['ionian', 5], ['aeolian', 2], ['mixolydian', 1]],
      progStyle: [['heroic', 1], ['gentle', 1]],
      progs: {
        verse: [[P('I V vi IV'), 3], [P('vi IV I V'), 2], [P('I vi IV V'), 2], [P('i VI III VII'), 2], [P('i VII VI VII'), 1.5]],
        pre: [[P('IV V'), 3], [P('ii IV V V'), 2], [P('VI VII'), 2], [P('iv VI VII VII'), 1]],
        chorus: [[P('I V vi IV'), 3], [P('IV I V vi'), 2], [P('i VI III VII'), 2], [P('VI VII i i'), 1]],
        bridge: [[P('vi V IV IV'), 2], [P('IV V iii vi'), 2], [P('VI VII iv iv'), 1.5]],
      },
      hr: [[1, 1], [2, 0.6]],
      forms: { short: [['I4 V8 P4 C8 (V8 P4 C8) Q4 R8 C8 C8 O4', 1]], medium: [['I4 V8 P4 C8 (V8 P4 C8) Q4 R8 C8 C8 O4', 1]], long: [['I4 V8 P4 C8 (V8 P4 C8) Q4 R8 C8 C8 O4', 0.6], ['I4 V16 P4 C8 (V16 P4 C8) Q4 R8 C8 C8 O4', 1]] },
      kits: [['kitAcoustic', 1], ['kit909', 1]],
      grooves: {
        a: { K: 'x.....x.x.......', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x.....x.x.x.....', S: '....X.......X...', C: '....X.......X...', H: 'xoxoxoxoxoxoxoxo', O: '..............x.' },
      },
      fill: 'snare16', humanize: 0, leadMode: 'topline', comp: 'pianoPop', bassStyle: [['popSync', 1]],
      palette: {
        lead: [['sawLead', 3], ['pluck', 2], ['squareLead', 1]],
        chords: [['piano', 3], ['gtrClean', 2], ['gtrAcoustic', 1]],
        pad: [['padWarm', 3]], arp: [['pluck', 3]], counter: [['bells', 3]], vox: [['vocalChop', 3, { formant: 0.6 }]],
        bass: [['synthBass', 3], ['bassFinger', 2]], fx: [['riser', 3]],
      },
      production: ['riser', 'impactCrash', 'postChop', 'lift', 'sidechain'],
      ending: 'fade', lift: 0.35,
      mix: { reverb: { type: 'plate', decay: 1.6 }, delay: { beats: 0.5, roles: ['lead'] }, sidechain: { depth: 0.3, roles: ['pad', 'chords'] }, glue: 2, tape: 0.15, lofi: 0, targetRmsDb: -10 },
      moods: { feliz: 3, romantico: 2, energetico: 2 }, vibes: { festa: 2, praia: 2, estrada: 1 },
    },

    indieRock: {
      id: 'indieRock', label: 'Indie rock', group: 'poprock',
      desc: 'Guitarras limpas arpejadas e crunch dobrado, bateria viva e um lead com eco.',
      bpm: [110, 145], meters: [['4/4', 0.9], ['6/8', 0.1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['ionian', 3], ['mixolydian', 2], ['dorian', 1.5], ['aeolian', 1.5]],
      progStyle: [['heroic', 1], ['gentle', 1]],
      progs: {
        verse: [[P('I iii IV IV'), 3], [P('I V vi IV'), 2], [P('vi IV I V'), 2], [P('I VII IV I'), 2, ['mixolydian']], [P('i IV i VII'), 2, ['dorian']], [P('i VI VII i'), 1.5, ['aeolian']]],
        chorus: [[P('IV V I vi'), 3], [P('I IV vi V'), 2], [P('I VII IV I'), 2, ['mixolydian']], [P('i VII IV IV'), 2, ['dorian']], [P('VI VII i i'), 1.5, ['aeolian']]],
        bridge: [[P('ii IV vi V'), 2], [P('iv VI VII VII'), 1, ['aeolian', 'dorian']]],
      },
      hr: [[1, 1]],
      forms: { short: [['I8 V8 C8 (V8 C8) R8 S8 C8 O4', 1]], medium: [['I8 V8 C8 (V8 C8) R8 S8 C8 O4', 1], ['I8 V16 C8 (V16 C8) R8 S8 C8 C8 O8', 0.7]], long: [['I8 V8 C8 (V8 C8) R8 S8 C8 O4', 0.6], ['I8 V16 C8 (V16 C8) R8 S8 C8 C8 O8', 1], ['I8 V16 C16 (V16 C16) R8 S8 C16 O8', 0.8]] },
      kits: [['kitAcoustic', 1]],
      grooves: {
        a: { K: 'x.....x...x.....', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x.x...x...x.x...', S: '....X.......X...', H: 'xxxxxxxxxxxxxxxx', O: '..x...x...x...x.' },
      },
      meterGrooves: {
        '6/8': {
          lo: { K: 'x...........', H: 'x.x.x.x.x.x.' },
          a: { K: 'x.........x.', S: '......X.....', H: 'x.x.x.x.x.x.' },
          b: { K: 'x...x.....x.', S: '......X.....', H: 'xxxxxxxxxxxx', O: '..........x.' },
        },
      },
      fill: 'toms', humanize: 3, leadMode: 'topline', comp: ['strum', 'power8'], bassStyle: [['root8', 1]],
      palette: {
        lead: [['gtrClean', 3], ['squareLead', 2]],
        chords: [['gtrCrunch', 3]], arp: [['gtrClean', 3]], pad: [['organ', 3], ['padAir', 2]],
        counter: [['bells', 3]], bass: [['bassPick', 3]],
      },
      production: ['doubleGuitars', 'guitarArpVerse', 'danceHats'],
      ending: 'bigEnding', lift: 0,
      mix: { reverb: { type: 'room', decay: 1.2 }, delay: { beats: 0.75, roles: ['lead'] }, sidechain: null, glue: 2, tape: 0.25, lofi: 0, targetRmsDb: -10.5 },
      moods: { nostalgico: 3, melancolico: 2, feliz: 2 }, vibes: { estrada: 3, pordosol: 2 },
    },

    rock: {
      id: 'rock', label: 'Rock', group: 'poprock',
      desc: 'Riff de guitarra distorcida, power chords abafados no verso e refrão aberto.',
      bpm: [100, 140], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['mixolydian', 3], ['ionian', 3], ['aeolian', 2]],
      progStyle: [['heroic', 1.2], ['gentle', 0.8]],
      progs: {
        verse: [[P('I IV V IV'), 3], [P('I VII IV I'), 3, ['mixolydian']], [P('i VI VII i'), 2], [P('i VII VI VII'), 2]],
        chorus: [[P('I V IV IV'), 3], [P('IV I V V'), 2], [P('I VII IV IV'), 2, ['mixolydian']], [P('VI VII i i'), 2], [P('i VI III VII'), 1.5]],
        bridge: [[P('vi IV I V'), 2], [P('iv VI VII VII'), 2]],
      },
      hr: [[1, 1]],
      forms: { short: [['I4 V8 P4 C8 (V8 P4 C8) S8 C8 C8 O4', 1]], medium: [['I4 V8 P4 C8 (V8 P4 C8) S8 C8 C8 O4', 1]], long: [['I4 V8 P4 C8 (V8 P4 C8) S8 C8 C8 O4', 0.6], ['I4 V16 P4 C8 (V16 P4 C8) S8 C8 C8 O4', 1], ['I4 V16 P4 C16 (V16 P4 C16) S8 C16 C8 O4', 0.7]] },
      kits: [['kitAcoustic', 1]],
      grooves: {
        a: { K: 'x.....x.x.......', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x.x...x.x.x.....', S: '....X.......X...', R: 'x.x.x.x.x.x.x.x.' },
      },
      fill: 'toms', humanize: 3, leadMode: 'riff', comp: ['powerPM', 'power8'], bassStyle: [['root8', 1]],
      palette: {
        lead: [['gtrDist', 3], ['sawLead', 2]],
        chords: [['gtrDist', 3, { gain: 0.7 }]], pad: [['organ', 3]], bass: [['bassPick', 3]],
      },
      production: ['doubleGuitars', 'guitarIntro', 'pmVerse', 'lift'],
      ending: 'bigEnding', lift: 0.15,
      mix: { reverb: { type: 'room', decay: 1.0 }, delay: { beats: 0.75, roles: ['lead'] }, sidechain: null, glue: 2, tape: 0.3, lofi: 0, targetRmsDb: -10 },
      moods: { energetico: 3, agressivo: 2, epico: 2 }, vibes: { estrada: 3, academia: 2 },
    },

    punk: {
      id: 'punk', label: 'Punk', group: 'poprock',
      desc: 'Rápido e cru: colcheias palhetadas para baixo, power chords e bateria corrida.',
      bpm: [160, 200], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['ionian', 4], ['mixolydian', 2], ['aeolian', 2]],
      progStyle: [['heroic', 1.3], ['gentle', 0.7]],
      progs: {
        verse: [[P('I IV V IV'), 3], [P('I V vi IV'), 2], [P('I IV I V'), 2], [P('i VI VII VII'), 2]],
        chorus: [[P('IV I V I'), 3], [P('I V IV V'), 2], [P('VI VII i i'), 2], [P('i VI VII VII'), 1.5]],
        bridge: [[P('vi IV V V'), 2], [P('iv VI VII VII'), 1.5]],
      },
      hr: [[1, 1], [2, 0.5]],
      forms: { short: [['I4 V8 C8 (V8 C8) R8 C8 C8 O2', 1]], medium: [['I4 V8 C8 (V8 C8) R8 C8 C8 O2', 1], ['I8 V16 C16 (V16 C16) R8 C16 C16 O4', 0.7]], long: [['I8 V16 C16 (V16 C16) R8 C16 C16 O4', 1], ['I8 V16 C16 (V16 C16) R8 S8 V16 C16 C16 O4', 0.8]] },
      kits: [['kitAcoustic', 1]],
      grooves: {
        a: { K: 'x...x...x...x...', S: '..X...X...X...X.', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x.x...x.x.x...x.', S: '....X.......X...', Y: 'x...x...x...x...' },
      },
      fill: 'snare8', humanize: 3, leadMode: 'riff', comp: 'power8', bassStyle: [['root8', 1]],
      palette: {
        chords: [['gtrDist', 3, { gain: 0.75 }]], lead: [['gtrDist', 3]], bass: [['bassPick', 3]],
      },
      production: ['doubleGuitars', 'countIn'],
      ending: 'bigEnding', lift: 0,
      mix: { reverb: { type: 'room', decay: 0.8 }, delay: null, sidechain: null, glue: 3, tape: 0.35, lofi: 0, targetRmsDb: -9.5 },
      moods: { agressivo: 3, energetico: 3 }, vibes: { festa: 2, academia: 2 },
    },

    metal: {
      id: 'metal', label: 'Metal', group: 'poprock',
      desc: 'Riffs abafados travados com o bumbo, galope, bumbo duplo e modos escuros.',
      bpm: [90, 180], meters: [['4/4', 0.9], ['12/8', 0.1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['aeolian', 3], ['phrygian', 3], ['harmonicMinor', 1.5], ['phrygianDominant', 0.7]],
      progStyle: [['dark', 1]],
      progs: {
        verse: [[P('i i VI VII'), 3], [P('i II i VII'), 3, ['phrygian']], [P('i VI III VII'), 2], [P('I II I vii'), 2, ['phrygianDominant']]],
        pre: [[P('iv VI VII VII'), 2], [P('II II i i'), 2, ['phrygian']]],
        chorus: [[P('VI VII i i'), 3], [P('i VI VII v'), 2], [P('i VI V V'), 2, ['harmonicMinor']], [P('I II vii I'), 2, ['phrygianDominant']]],
        breakdown: [[P('i'), 3], [P('I'), 3, ['phrygianDominant']]],
        bridge: [[P('iv VI VII VII'), 2], [P('II VII I I'), 2, ['phrygianDominant']]],
      },
      hr: [[1, 1]],
      forms: { short: [['I8 V8 P4 C8 (V8 P4 C8) K8 S8 C8 O4', 1]], medium: [['I8 V8 P4 C8 (V8 P4 C8) K8 S8 C8 O4', 1], ['I8 V16 P8 C16 (V16 P8 C16) K8 S16 C16 O8', 0.7]], long: [['I8 V8 P4 C8 (V8 P4 C8) K8 S8 C8 O4', 0.6], ['I8 V16 P8 C16 (V16 P8 C16) K8 S16 C16 O8', 1]] },
      kits: [['kitMetal', 1]],
      grooves: {
        lo: { K: 'x.......x.......', R: 'x...x...x...x...' },
        a: { K: 'x.xxx.xxx.xxx.xx', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x.x.x.x.x.x.x.x.', S: '.x.x.x.x.x.x.x.x', Y: 'x.......x.......' },
        breakdown: { K: 'x..x..x...x..x..', S: '........X.......', N: 'x.......x.......' },
      },
      bMinEnergy: 0.9,
      meterGrooves: {
        '12/8': {
          lo: { K: 'x...........x...........', R: 'x.....x.....x.....x.....' },
          a: { K: 'x.x.x.x.x.x.x.x.x.x.x.x.', S: '......X...........X.....', H: 'x.....x.....x.....x.....' },
          b: { K: 'xxxxxxxxxxxxxxxxxxxxxxxx', S: '......X...........X.....', Y: 'x...........x...........' },
          breakdown: { K: 'x.....x.x.....x.....x...', S: '............X...........', N: 'x...........x...........' },
        },
      },
      fill: 'toms16', humanize: 3, leadMode: 'riff', comp: ['chug', 'tremolo'], bassStyle: [['gallop', 1]],
      palette: {
        chords: [['gtrDist', 3, { gain: 0.9, scoop: 0.6, tight: 0.8 }]], lead: [['gtrDist', 3]],
        pad: [['strings', 3], ['choirPad', 2]], bass: [['bassPick', 3, { drive: 0.6 }]],
      },
      production: ['doubleGuitars', 'doubleKick', 'chinaBreakdown'],
      ending: 'bigEnding', lift: 0,
      mix: { reverb: { type: 'room', decay: 0.9 }, delay: { beats: 0.5, roles: ['lead'] }, sidechain: null, glue: 2, tape: 0.2, lofi: 0, targetRmsDb: -9.5 },
      moods: { agressivo: 3, sombrio: 3, epico: 2 }, vibes: { academia: 3, noite: 1 },
    },

    boomBap: {
      id: 'boomBap', label: 'Hip-hop boom bap', group: 'hiphop',
      desc: 'Batida MPC com swing, caixa atrasada, "sample" de piano elétrico em loop e vinil.',
      bpm: [82, 96], meters: [['4/4', 1]], swing: { p: 1, range: [0.12, 0.22], unit: 16 },
      modes: [['dorian', 3], ['aeolian', 3], ['ionian', 1]],
      progStyle: [['jazzy', 1]],
      progs: {
        verse: [[P('i7 iv7'), 3], [P('ii7 V7 Imaj7 vi7'), 2], [P('Imaj7 vi7 ii7 V7'), 2], [P('i7 IV7'), 2, ['dorian']]],
        chorus: [[P('VImaj7 v7 i7 i7'), 3], [P('i7 iv7'), 2], [P('IVmaj7 iii7 ii7 V7'), 1.5]],
        bridge: [[P('iv7 v7'), 2], [P('IVmaj7 V7'), 1.5]],
      },
      hr: [[1, 1]],
      forms: { short: [['I4 C8 V16 C8 (V16 C8) O4', 1]], medium: [['I4 C8 V16 C8 (V16 C8) O4', 1], ['I8 C16 V16 C16 (V16 C16) R8 C16 O8', 0.7]], long: [['I4 C8 V16 C8 (V16 C8) O4', 0.6], ['I8 C16 V16 C16 (V16 C16) R8 C16 O8', 1]] },
      kits: [['kitLofi', 1]],
      grooves: {
        lo: { K: 'x.......x.......', H: 'o.o.o.o.o.o.o.o.' },
        a: { K: 'x......x..x.....', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x......x.xx..x..', S: '....X..g....X..g', H: 'x.xxx.x.x.xxx.x.', O: '..............o.' },
      },
      fill: 'scratch', humanize: 4, leadMode: 'loop', comp: 'rhodes', bassStyle: [['boomBap', 1]],
      palette: {
        lead: [['piano', 3], ['epianoFM', 2], ['bells', 1], ['strings', 1]],
        chords: [['epianoFM', 3]], pad: [['strings', 3]], bass: [['bassFinger', 3], ['sub', 2]], texture: [['vinyl', 3]],
      },
      production: ['snareLate', 'sampleLoop', 'vinyl', 'tape'],
      ending: 'cut', lift: 0, texture: 'vinyl',
      mix: { reverb: { type: 'room', decay: 0.9 }, delay: null, sidechain: null, glue: 2, tape: 0.4, lofi: 0.15, targetRmsDb: -11 },
      moods: { nostalgico: 3, relaxado: 2 }, vibes: { noite: 2, estudo: 2 },
    },

    trap: {
      id: 'trap', label: 'Trap', group: 'hiphop',
      desc: 'Meio-tempo com hi-hats em rulos, 808 longo com glide e loop de sino ou piano.',
      bpm: [130, 160], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['aeolian', 3], ['harmonicMinor', 2], ['phrygian', 1.5]],
      progStyle: [['dark', 1]],
      progs: {
        verse: [[P('i VI'), 3], [P('i iv'), 2], [P('i VI III VII'), 2], [P('i V'), 2, ['harmonicMinor']], [P('i II'), 2, ['phrygian']]],
        chorus: [[P('i VI'), 3], [P('i iv'), 2], [P('i VI III VII'), 2], [P('i V'), 2, ['harmonicMinor']], [P('i II'), 2, ['phrygian']]],
        bridge: [[P('VI VII'), 2]],
      },
      hr: [[0.5, 1]],
      forms: { short: [['I4 C8 V16 C8 (V16 C8) O4', 1]], medium: [['I4 C8 V16 C8 (V16 C8) O4', 1], ['I8 C16 V16 C16 (V16 C16) R8 C16 O8', 0.7]], long: [['I4 C8 V16 C8 (V16 C8) O4', 0.6], ['I8 C16 V16 C16 (V16 C16) R8 C16 O8', 1]] },
      kits: [['kitTrap', 1]],
      grooves: {
        lo: { K: 'x...............', H: 'x.x.x.x.x.x.x.x.' },
        a: { K: 'x.....x...x..x..', C: '........X.......', H: 'xxxxxxxxxxxxxxxx' },
        b: { K: 'x.....xx..x..x..', C: '........X.......', H: 'xxxx3xxxxxx4xx3x', O: '......o.......o.' },
      },
      hatRolls: true,
      fill: 'trapRoll', humanize: 0, leadMode: 'loop', comp: 'padHold', bassStyle: [['808trap', 1]],
      palette: {
        lead: [['bells', 3], ['piano', 2], ['pluck', 2], ['strings', 1], ['squareLead', 1]],
        pad: [['padAir', 3], ['choirPad', 2]], bass: [['bass808', 3, { drive: 0.3 }]], vox: [['vocalChop', 3, { pitch: -3 }]], fx: [['riser', 3]],
      },
      production: ['dropGap', 'riser', 'sidechain', 'glide808'],
      ending: 'cut', lift: 0,
      mix: { reverb: { type: 'hall', decay: 2.4 }, delay: { beats: 0.5, roles: ['lead'] }, sidechain: { depth: 0.25, roles: ['bass'] }, glue: 2, tape: 0.2, lofi: 0, targetRmsDb: -9.5 },
      moods: { sombrio: 3, agressivo: 2, melancolico: 2 }, vibes: { noite: 3, academia: 2 },
    },

    phonk: {
      id: 'phonk', label: 'Phonk', group: 'hiphop',
      desc: 'Cowbell melódico em 16ths, 808 distorcido com glide e chops "Memphis" respondendo.',
      bpm: [115, 145], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['phrygian', 3], ['aeolian', 3], ['harmonicMinor', 1.5]],
      progStyle: [['dark', 1]],
      progs: {
        verse: [[P('i II'), 3, ['phrygian']], [P('i VI VII i'), 2], [P('i iv'), 2]],
        drop: [[P('i i VI VII'), 3], [P('i II i VII'), 3, ['phrygian']], [P('i i VI V'), 2, ['harmonicMinor']]],
        breakdown: [[P('VI VII'), 3]],
      },
      hr: [[0.5, 1]],
      forms: { short: [['I4 V8 D16 (K8 D16) O4', 1]], medium: [['I4 V8 D16 (K8 D16) O4', 1], ['I8 V8 D16 K8 D16 (V8 D16 K8 D16) O8', 0.7]], long: [['I4 V8 D16 (K8 D16) O4', 0.6], ['I8 V8 D16 K8 D16 (V8 D16 K8 D16) O8', 1]] },
      kits: [['kitTrap', 1], ['kit808', 1]],
      grooves: {
        lo: { K: 'x...x...x...x...' },
        a: { K: 'x...x...x...x...', C: '....X.......X...', O: '..x...x...x...x.' },
        b: { K: 'x...x...x..xx...', C: '....X.......X...', H: '.xx..xx..xx..xx.', O: '..x...x...x...x.' },
      },
      variants: {
        drift: { p: 0.6 },
        memphis: {
          p: 0.4, hatRolls: true,
          grooves: {
            lo: { K: 'x.....x.x.......', X: '....o.......o...' },
            a: { K: 'x.....x...x.....', C: '....X.......X...', H: 'xxxxxxxxxxxxxxxx' },
            b: { K: 'x.....x...x.....', C: '....X.......X...', H: 'xxxxxxxxxxxxxxxx', O: '......o.......o.' },
          },
        },
      },
      fill: 'trapRoll', humanize: 0, leadMode: 'riff', comp: 'phonkLoop', bassStyle: [['808phonk', 1]],
      palette: {
        lead: [['cowbellPhonk', 3]], chords: [['choirPad', 3], ['padWarm', 2]],
        bass: [['bass808', 3, { drive: 0.8, dist: 0.7 }]], vox: [['vocalChop', 3, { pitch: -5 }]], texture: [['vinyl', 3]], fx: [['riser', 3]],
      },
      production: ['dropGap', 'memphisChops', 'sidechain', 'tape', 'vinyl', 'glide808'],
      ending: 'cut', lift: 0, texture: 'vinyl',
      mix: { reverb: { type: 'plate', decay: 1.4 }, delay: { beats: 0.75, roles: ['lead', 'vox'] }, sidechain: { depth: 0.4, roles: ['bass'] }, glue: 2, tape: 0.5, lofi: 0.25, targetRmsDb: -9.5 },
      moods: { sombrio: 3, agressivo: 3, misterioso: 2 }, vibes: { drift: 4, noite: 2, academia: 2 },
    },

    lofi: {
      id: 'lofi', label: 'Lo-fi', group: 'hiphop',
      desc: 'Acordes jazzy com sétimas e nonas, swing preguiçoso, vinil e passa-baixa.',
      bpm: [70, 90], meters: [['4/4', 1]], swing: { p: 1, range: [0.14, 0.25], unit: 16 },
      modes: [['dorian', 3], ['ionian', 2], ['aeolian', 2], ['lydian', 0.5]],
      progStyle: [['jazzy', 1]],
      progs: {
        verse: [[P('ii9 V9 Imaj9 Imaj9'), 3], [P('Imaj7 vi7 ii7 V7'), 2], [P('IVmaj7 iii7 vi7 vi7'), 2], [P('i9 IV9'), 3, ['dorian']], [P('i7 iv7 VImaj7 V7'), 2, ['aeolian']]],
        chorus: [[P('IVmaj7 V7 iii7 vi7'), 3], [P('ii7 V7 iii7 vi7'), 2], [P('i9 IV9 i9 VIImaj7'), 2, ['dorian']], [P('VImaj7 VIImaj7 i7 i7'), 2, ['aeolian']]],
        bridge: [[P('IVmaj7 iii7 ii7 V7'), 2], [P('iv7 VII7 IIImaj7 VImaj7'), 1.5, ['aeolian', 'dorian']]],
      },
      hr: [[1, 1]],
      forms: { short: [['I4 V8 C8 (V8 C8) R8 C8 O4', 1]], medium: [['I4 V8 C8 (V8 C8) R8 C8 O4', 1]], long: [['I4 V8 C8 (V8 C8) R8 C8 O4', 1], ['I8 V16 C8 (V16 C8) R8 C8 C8 O8', 0.8]] },
      kits: [['kitLofi', 1]],
      grooves: {
        lo: { K: 'x.......x.......', X: '....o.......o...' },
        a: { K: 'x......x..x.....', S: '....x.......x...', H: 'o.o.o.o.o.o.o.o.' },
        b: { K: 'x......x.xx.....', S: '....x..g....x...', H: 'x.xxx.x.x.xxx.x.' },
      },
      fill: 'minimal', humanize: 4, leadMode: 'loop', comp: 'rhodes', bassStyle: [['walking', 0.4], ['boomBap', 0.6]],
      palette: {
        lead: [['piano', 3], ['epianoFM', 2], ['gtrClean', 2], ['bells', 1]],
        chords: [['epianoFM', 3], ['piano', 2]], pad: [['padAir', 3]], bass: [['bassFinger', 3], ['sub', 2]], texture: [['vinyl', 3]],
      },
      production: ['vinyl', 'lofi', 'tape', 'noCrash', 'textureEnd'],
      ending: 'fade', lift: 0, texture: 'vinyl',
      mix: { reverb: { type: 'room', decay: 1.4 }, delay: { beats: 0.75, roles: ['lead'] }, sidechain: null, glue: 1.5, tape: 0.4, lofi: 0.55, targetRmsDb: -13 },
      moods: { relaxado: 3, nostalgico: 3, sonhador: 2 }, vibes: { estudo: 4, chuva: 3 },
    },

    house: {
      id: 'house', label: 'House', group: 'eletronica',
      desc: 'Quatro no chão, chimbal aberto no contratempo, stabs de piano e baixo saltitante.',
      bpm: [118, 128], meters: [['4/4', 1]], swing: { p: 0.5, range: [0.05, 0.12], unit: 16 },
      modes: [['dorian', 3], ['aeolian', 2], ['ionian', 2], ['mixolydian', 1]],
      progStyle: [['jazzy', 1]],
      progs: {
        verse: [[P('i7 iv7'), 3], [P('i7 IV9'), 3, ['dorian']], [P('vi IV I V'), 2]],
        drop: [[P('vi IV I V'), 3], [P('i7 VI III VII'), 3], [P('i7 IV9'), 2, ['dorian']]],
        breakdown: [[P('IV V iii vi'), 3], [P('VI VII III III'), 2]],
      },
      hr: [[1, 1]],
      forms: { short: [['I16 V16 B8 D16 (K16 B8 D16) O16', 1]], medium: [['I16 V16 B8 D16 (K16 B8 D16) O16', 1]], long: [['I16 V16 B8 D16 (K16 B8 D16) O16', 1]] },
      kits: [['kit909', 1]],
      grooves: {
        lo: { K: 'x...x...x...x...', O: '..x...x...x...x.' },
        a: { K: 'x...x...x...x...', C: '....X.......X...', H: 'x.x.x.x.x.x.x.x.', O: '..x...x...x...x.', Z: 'gggggggggggggggg' },
        b: { K: 'x...x...x...x...', C: '....X.......X...', H: 'x.x.x.x.x.x.x.x.', O: '..x...x...x...x.', Z: 'gggggggggggggggg', A: '....x.......x...' },
      },
      fill: 'roll', humanize: 0, leadMode: 'drop', comp: 'stabOff', bassStyle: [['houseOff', 1]],
      palette: {
        chords: [['piano', 3], ['organ', 2]], lead: [['pluck', 3], ['organ', 2]], pad: [['padWarm', 3]],
        bass: [['synthBass', 3], ['fmBass', 2]], vox: [['vocalChop', 3]], fx: [['riser', 3]],
      },
      production: ['sidechain', 'drumIntro', 'filterIntro', 'build', 'riser'],
      ending: 'fade', lift: 0,
      mix: { reverb: { type: 'plate', decay: 1.6 }, delay: { beats: 0.75, roles: ['chords'] }, sidechain: { depth: 0.6, roles: ['pad', 'bass', 'chords'] }, glue: 2, tape: 0.15, lofi: 0, targetRmsDb: -9.5, release: 0.4 },
      moods: { energetico: 3, feliz: 2 }, vibes: { festa: 4, praia: 2, noite: 2 },
    },

    techno: {
      id: 'techno', label: 'Techno', group: 'eletronica',
      desc: 'Hipnótico: bumbo reto, acid com acentos e filtro andando, mudanças a cada 8/16 compassos.',
      bpm: [125, 138], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['aeolian', 3], ['phrygian', 2], ['dorian', 2]],
      progStyle: [['modal', 1]],
      progs: {
        verse: [[P('i'), 3], [P('i VII'), 2], [P('i iv'), 2]],
        drop: [[P('i'), 3], [P('i II'), 2, ['phrygian']], [P('i VII'), 1]],
        breakdown: [[P('VI VII'), 3]],
      },
      hr: [[0.5, 1]],
      forms: { short: [['I16 V16 B8 D32 (K16 B8 D32) O16', 1]], medium: [['I16 V16 B8 D32 (K16 B8 D32) O16', 1]], long: [['I16 V16 B8 D32 (K16 B8 D32) O16', 1]] },
      kits: [['kit909', 1]],
      grooves: {
        lo: { K: 'x...x...x...x...', O: '..x...x...x...x.' },
        a: { K: 'x...x...x...x...', C: '....x.......x...', H: 'gxgxgxgxgxgxgxgx', X: '...o..o....o..o.' },
        b: { K: 'x...x...x...x...', C: '....x.......x...', H: 'gxgxgxgxgxgxgxgx', X: '...o..o....o..o.', O: '..x...x...x...x.', R: 'x.x.x.x.x.x.x.x.' },
      },
      fill: 'none', humanize: 0, leadMode: 'drop', comp: 'padHold', bassStyle: [['acid', 0.6], ['rumble', 0.4]],
      palette: {
        bass: [['acid', 3], ['sub', 2]], lead: [['pluck', 3], ['bells', 2]], chords: [['padWarm', 3]], pad: [['padAir', 3]], fx: [['noiseSweep', 3]],
      },
      production: ['sidechain', 'filterIntro', 'acidFilter', 'noiseSweep', 'subtractive'],
      ending: 'fade', lift: 0,
      mix: { reverb: { type: 'hall', decay: 3.0 }, delay: { beats: 0.75, roles: ['chords', 'lead'] }, sidechain: { depth: 0.5, roles: ['bass', 'pad'] }, glue: 2, tape: 0.15, lofi: 0, targetRmsDb: -9.5 },
      moods: { misterioso: 3, sombrio: 2, energetico: 2 }, vibes: { noite: 3, festa: 2, espaco: 1 },
    },

    dnb: {
      id: 'dnb', label: 'Drum & bass', group: 'eletronica',
      desc: 'Breakbeat picotado a ~174 BPM, baixo reese com filtro e pads liquid com hall.',
      bpm: [170, 176], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['aeolian', 3], ['dorian', 2], ['ionian', 1]],
      progStyle: [['epic', 1], ['dreamy', 1]],
      progs: {
        verse: [[P('i VI III VII'), 3], [P('Imaj7 iii7 vi7 IVmaj7'), 2, ['ionian']], [P('i iv'), 2]],
        drop: [[P('i VI III VII'), 3], [P('Imaj7 iii7 vi7 IVmaj7'), 2, ['ionian']], [P('i iv'), 2], [P('VI VII i i'), 2]],
        breakdown: [[P('IVmaj7 V iii vi'), 3, ['ionian']], [P('VImaj7 VII III i'), 2]],
      },
      hr: [[1, 1]],
      forms: { short: [['I16 B8 D32 (K16 B8 D32) O16', 1]], medium: [['I16 B8 D32 (K16 B8 D32) O16', 1]], long: [['I16 B8 D32 (K16 B8 D32) O16', 1]] },
      kits: [['kitBreak', 1]],
      grooves: {
        lo: { H: 'x.x.x.x.x.x.x.x.', Z: 'gggggggggggggggg' },
        a: { K: 'x.........x.....', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x.x.......xx....', S: '....X..g.g..X..g', H: 'x.x.x.x.x.x.x.x.' },
      },
      fill: 'amenChop', humanize: 0, leadMode: 'drop', comp: 'padHold', bassStyle: [['reese', 1]],
      palette: {
        bass: [['reese', 3]], pad: [['padWarm', 3], ['strings', 2]], lead: [['piano', 3], ['pluck', 2]], arp: [['pluck', 3]], fx: [['noiseSweep', 3]],
      },
      production: ['sidechain', 'reeseFilter', 'impactCrash', 'noiseSweep', 'padIntro'],
      ending: 'fade', lift: 0,
      mix: { reverb: { type: 'hall', decay: 2.2 }, delay: { beats: 0.5, roles: ['lead'] }, sidechain: { depth: 0.4, roles: ['pad'] }, glue: 2, tape: 0.15, lofi: 0, targetRmsDb: -9 },
      moods: { energetico: 3, epico: 2 }, vibes: { noite: 2, estrada: 2, academia: 2 },
    },

    synthwave: {
      id: 'synthwave', label: 'Synthwave', group: 'eletronica',
      desc: 'Anos 80: caixa gated, baixo em colcheias de oitava, arpejo no delay e lead com vibrato.',
      bpm: [80, 118], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['aeolian', 3], ['dorian', 1.5], ['ionian', 1.5]],
      progStyle: [['epic', 1], ['dreamy', 1]],
      progs: {
        verse: [[P('i VI III VII'), 3], [P('i VI VII i'), 2], [P('vi IV I V'), 2]],
        chorus: [[P('VI VII i i'), 3], [P('i VII VI VII'), 2], [P('IV V vi vi'), 2]],
        bridge: [[P('iv VI VII VII'), 2], [P('IV V iii vi'), 1.5]],
      },
      hr: [[1, 1]],
      forms: { short: [['I8 V8 C8 (V8 C8) S8 C8 O8', 1]], medium: [['I8 V8 C8 (V8 C8) S8 C8 O8', 1]], long: [['I8 V8 C8 (V8 C8) S8 C8 O8', 0.6], ['I8 V16 C8 (V16 C8) S8 C8 C8 O8', 1]] },
      kits: [['kitSynthwave', 1]],
      grooves: {
        a: { K: 'x.......x.......', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
        b: { K: 'x...x...x...x...', S: '....X.......X...', H: 'oooooooooooooooo' },
      },
      fill: 'toms', humanize: 0, leadMode: 'topline', comp: 'padHold', bassStyle: [['pulse8', 1]],
      palette: {
        lead: [['sawLead', 3], ['squareLead', 2], ['brass', 1]], pad: [['padWarm', 3], ['strings', 2]], arp: [['pluck', 3]],
        bass: [['synthBass', 3], ['fmBass', 2]], fx: [['riser', 3]],
      },
      production: ['gatedSnare', 'arpDelay', 'leadVibrato', 'sidechain', 'riser'],
      ending: 'fade', lift: 0, padWidth: 1.3,
      mix: { reverb: { type: 'hall', decay: 2.8 }, delay: { beats: 0.75, roles: ['lead', 'arp'] }, sidechain: { depth: 0.25, roles: ['pad'] }, glue: 2, tape: 0.25, lofi: 0, targetRmsDb: -10.5 },
      moods: { nostalgico: 4, sonhador: 2 }, vibes: { noite: 4, estrada: 3 },
    },

    edm: {
      id: 'edm', label: 'EDM / Future bass', group: 'eletronica',
      desc: 'Build com caixa acelerando, drop com supersaws picotados no sidechain e vocal chops.',
      bpm: [128, 160], meters: [['4/4', 1]], swing: { p: 0, range: [0, 0], unit: 16 },
      modes: [['ionian', 3], ['aeolian', 2], ['lydian', 1]],
      progStyle: [['epic', 1], ['dreamy', 1]],
      progs: {
        verse: [[P('IV V iii vi'), 3], [P('vi IV I V'), 2], [P('I V vi IV'), 2], [P('VI VII i i'), 2], [P('i VI III VII'), 1.5]],
        build: [[P('IV V'), 3], [P('VI VII'), 2]],
        drop: [[P('IVmaj7 V7 iii7 vi7'), 3], [P('IV V iii vi'), 2], [P('vi IV I V'), 2], [P('VI VII i i'), 2], [P('i VI III VII'), 1.5]],
        breakdown: [[P('IV V vi vi'), 3], [P('VI VII i i'), 2]],
      },
      hr: [[1, 1]],
      forms: { short: [['I8 V8 B8 D16 (V8 B8 D16) O8', 1]], medium: [['I8 V8 B8 D16 (V8 B8 D16) O8', 1], ['I8 V16 B8 D16 (K8 B8 D16) V8 B8 D16 O8', 0.7]], long: [['I8 V8 B8 D16 (V8 B8 D16) O8', 0.6], ['I8 V16 B8 D16 (K8 B8 D16) V8 B8 D16 O8', 1]] },
      kits: [['kit909', 1], ['kitTrap', 1]],
      grooves: {
        lo: { K: 'x.......x.......', O: '..x...x...x...x.' },
        a: { K: 'x...x...x...x...', C: '....X.......X...', O: '..x...x...x...x.' },
        b: { K: 'x.....x...x.....', C: '........X.......', H: 'x.x.x.x.x.x.x.x.' },
      },
      bMinBpm: 140,
      fill: 'roll', humanize: 0, leadMode: 'drop', comp: 'futureChop', bassStyle: [['edmSub', 1]],
      palette: {
        chords: [['supersaw', 3]], lead: [['pluck', 3], ['supersaw', 2]], arp: [['pluck', 3]], bass: [['synthBass', 3], ['sub', 2]],
        vox: [['vocalChop', 3, { pitch: 5 }]], pad: [['padAir', 3]], fx: [['riser', 3]],
      },
      production: ['sidechain', 'build', 'riser', 'dropGap', 'impactCrash', 'downlifter', 'lift'],
      ending: 'fade', lift: 0.2,
      mix: { reverb: { type: 'hall', decay: 2.5 }, delay: { beats: 0.5, roles: ['lead'] }, sidechain: { depth: 0.7, roles: ['pad', 'chords', 'bass', 'arp'] }, glue: 2, tape: 0.1, lofi: 0, targetRmsDb: -9, release: 0.4 },
      moods: { feliz: 3, epico: 3, energetico: 2 }, vibes: { festa: 4 },
    },

    funkCarioca: {
      id: 'funkCarioca', label: 'Funk carioca', group: 'brasil',
      desc: 'Tamborzão: bumbo 3-3-2 com congas 808, 808 longo na tônica e montagem de vocal chops.',
      bpm: [125, 135], meters: [['4/4', 1]], swing: { p: 0.3, range: [0.04, 0.08], unit: 16 },
      modes: [['aeolian', 3], ['phrygian', 2], ['dorian', 1], ['harmonicMinor', 1]],
      progStyle: [['dark', 1]],
      progs: {
        verse: [[P('i'), 3], [P('i VII VI VII'), 2], [P('i iv'), 2]],
        drop: [[P('i VI VII i'), 3], [P('i II'), 3, ['phrygian']], [P('i i V V'), 2, ['harmonicMinor']]],
        breakdown: [[P('VI VII'), 3]],
      },
      hr: [[1, 1]],
      forms: { short: [['I4 V8 D8 (V8 D8) K4 D8 O4', 1]], medium: [['I4 V8 D8 (V8 D8) K4 D8 O4', 1], ['I8 V16 D16 (V16 D16) K8 D16 O8', 0.7]], long: [['I4 V8 D8 (V8 D8) K4 D8 O4', 0.6], ['I8 V16 D16 (V16 D16) K8 D16 O8', 1]] },
      kits: [['kitFunk', 1]],
      grooves: {
        lo: { K: 'x.......x.......', L: '..x..x....x..x..' },
        a: { K: 'x..x..x...x..x..', C: '....X.......X...', L: '..x..x.x..x..x.x', Q: 'x.....x.x.....x.' },
        b: { K: 'x..x..x.x..x..x.', C: '....X.......X...', L: '.xx..x.x.xx..x.x', A: 'x.x.x.x.x.x.x.x.' },
      },
      variants: {
        base: { p: 0.75 },
        v150: { p: 0.25, bpm: [148, 152], dropGroove: 'b' },
      },
      fill: 'tambor', humanize: 0, leadMode: 'riff', comp: 'stab', bassStyle: [['funk808', 1]],
      palette: {
        bass: [['bass808', 3, { decay: 0.9, drive: 0.4 }]], lead: [['squareLead', 3], ['brass', 2], ['cowbellPhonk', 2]],
        chords: [['brass', 3]], vox: [['vocalChop', 3]], fx: [['impact', 3]],
      },
      production: ['montagem', 'noHatVerse', 'impact'],
      ending: 'cut', lift: 0,
      mix: { reverb: { type: 'room', decay: 0.7 }, delay: null, sidechain: null, glue: 3, tape: 0.25, lofi: 0, targetRmsDb: -9 },
      moods: { energetico: 3, agressivo: 2, feliz: 2 }, vibes: { festa: 4, praia: 2 },
    },
  };

  const GENRE_IDS = ['pop', 'indieRock', 'rock', 'punk', 'metal', 'boomBap', 'trap', 'phonk', 'lofi', 'house', 'techno', 'dnb', 'synthwave', 'edm', 'funkCarioca'];
  const GROUPS = [
    { id: 'poprock', label: 'Pop & Rock', genres: ['pop', 'indieRock', 'rock', 'punk', 'metal'] },
    { id: 'hiphop', label: 'Hip-hop', genres: ['boomBap', 'trap', 'phonk', 'lofi'] },
    { id: 'eletronica', label: 'Eletrônica', genres: ['house', 'techno', 'dnb', 'synthwave', 'edm'] },
    { id: 'brasil', label: 'Brasil', genres: ['funkCarioca'] },
  ];
  const HUMANIZE_DEFAULT = 0;

  // Normalise: default lo groove, full affinity maps, humanize.
  for (const id of GENRE_IDS) {
    const g = GENRES[id];
    if (!g.grooves.lo) g.grooves.lo = deep(LO_DEFAULT);
    if (g.humanize === undefined) g.humanize = HUMANIZE_DEFAULT;
    g.moods = aff(g.moods, MOOD_IDS);
    g.vibes = aff(g.vibes, VIBE_IDS);
    if (!g.variants) g.variants = null;
    if (!g.texture) g.texture = null;
  }

  // ------------------------------------------------------------------ helpers
  function get(id) {
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(GENRES, id)) throw new Error('Genres: gênero desconhecido "' + id + '"');
    return GENRES[id];
  }

  function parseGrid(str, stepsPerBar) {
    const spb = stepsPerBar === undefined ? 16 : stepsPerBar;
    if (typeof str !== 'string' || !str.length || !(spb > 0) || str.length % spb !== 0) {
      throw new Error('Genres.parseGrid: comprimento inválido "' + str + '" (múltiplo de ' + spb + ')');
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '.') continue;
      if (GRID_VEL[ch] !== undefined) out.push({ step: i, vel: GRID_VEL[ch], n: 1, flam: false });
      else if (ch === '2' || ch === '3' || ch === '4') out.push({ step: i, vel: 0.6, n: +ch, flam: false });
      else if (ch === 'f') out.push({ step: i, vel: 0.8, n: 1, flam: true });
      else throw new Error('Genres.parseGrid: caractere inválido "' + ch + '" em "' + str + '"');
    }
    return out;
  }

  // 'I4 V8 (V8 C8) O4' -> [{type, bars}]; the parenthesised group is repeated groupTimes (default 1) times.
  function parseForm(str, groupTimes) {
    if (typeof str !== 'string' || !str.trim()) throw new Error('Genres.parseForm: forma vazia');
    const times = groupTimes === undefined ? 1 : groupTimes;
    const tokens = str.trim().split(/\s+/);
    const out = [];
    let group = null;
    for (let raw of tokens) {
      let open = false, close = false;
      if (raw[0] === '(') { open = true; raw = raw.slice(1); }
      if (raw[raw.length - 1] === ')') { close = true; raw = raw.slice(0, -1); }
      const m = /^([IVPCQBDKRSO])(\d+)$/.exec(raw);
      if (!m || +m[2] < 1) throw new Error('Genres.parseForm: seção inválida "' + raw + '"');
      if (open) { if (group) throw new Error('Genres.parseForm: grupos aninhados'); group = []; }
      const item = { type: CODE_TYPE[m[1]], bars: +m[2] };
      if (group) group.push(item); else out.push(item);
      if (close) {
        if (!group) throw new Error('Genres.parseForm: ")" sem "("');
        for (let k = 0; k < times; k++) for (const it of group) out.push({ type: it.type, bars: it.bars });
        group = null;
      }
    }
    if (group) throw new Error('Genres.parseForm: grupo não fechado');
    return out;
  }

  const COLOR_GENRES = ['pop', 'indieRock', 'boomBap', 'trap', 'lofi', 'house', 'dnb', 'synthwave', 'edm'];
  const FIXED_BPM = ['house', 'techno', 'dnb', 'funkCarioca'];
  const NO_TEXTURE = ['rock', 'punk', 'metal'];
  const SWING_PLUS = { moods: ['relaxado', 'romantico'], vibes: ['pordosol', 'praia'] };
  const REVERB_BASE = { room: [0.16, 0.7], plate: [0.22, 1.0], hall: [0.26, 1.3] };

  function combine(g, m, v) {
    const G = get(g);
    if (!Object.prototype.hasOwnProperty.call(MOODS, m)) throw new Error('Genres.combine: mood desconhecido "' + m + '"');
    if (!Object.prototype.hasOwnProperty.call(VIBES, v)) throw new Error('Genres.combine: vibe desconhecida "' + v + '"');
    const M = MOODS[m], V = VIBES[v];
    // modes
    const modeWeights = {};
    let any = false;
    for (const row of G.modes) {
      const mode = row[0];
      const major = MAJOR_MODES.indexOf(mode) >= 0;
      let w = row[1];
      if (M.modes[mode] !== undefined) w *= M.modes[mode];
      else if (major && M.majors !== undefined) w *= M.majors;
      else if (!major && M.minors !== undefined) w *= M.minors;
      if (major && V.majors) w *= V.majors;
      if (mode === 'lydian' && V.lydian) w *= V.lydian;
      modeWeights[mode] = r3(w);
      if (w > 0) any = true;
    }
    if (!any) for (const row of G.modes) modeWeights[row[0]] = row[1];
    // tempo
    let bpmRange;
    if (FIXED_BPM.indexOf(g) >= 0) bpmRange = G.bpm.slice();
    else {
      const center = (G.bpm[0] + G.bpm[1]) / 2;
      const shift = (M.bpm + V.bpm) / 100 * center;
      const lo = Math.max(60, G.bpm[0] * 0.94), hi = Math.min(200, G.bpm[1] * 1.06);
      let a = Math.round(clamp(G.bpm[0] + shift, lo, hi));
      let b = Math.round(clamp(G.bpm[1] + shift, lo, hi));
      if (b < a) { const t = a; a = b; b = t; }
      bpmRange = [a, b];
    }
    // swing
    const swing = { p: G.swing.p, range: G.swing.range.slice(), unit: G.swing.unit };
    if (G.swing.p > 0 && (SWING_PLUS.moods.indexOf(m) >= 0 || SWING_PLUS.vibes.indexOf(v) >= 0)) {
      swing.range = [r3(swing.range[0] + 0.03), r3(swing.range[1] + 0.03)];
    }
    // palette with biases
    const palette = deep(G.palette);
    const biasKeys = {};
    for (const k of V.bias) biasKeys[k] = 1.5;
    for (const role of Object.keys(palette)) {
      for (const row of palette[role]) {
        let w = row[1];
        if (biasKeys[row[0]] || biasKeys[role + ':' + row[0]]) w *= 1.5;
        if (M.bias && M.bias[row[0]]) w *= M.bias[row[0]];
        row[1] = r3(w);
      }
    }
    // production tags
    const production = G.production.slice();
    const addTag = (t) => { if (production.indexOf(t) < 0) production.push(t); };
    if (M.drive || V.drive) addTag('drive');
    if (M.tape) addTag('tape');
    if (M.delay) addTag('delay');
    if (M.width || V.width >= 0.2) addTag('wide');
    if (V.sidechain) addTag('sidechain');
    if (V.leadDb) addTag('leadQuiet');
    let texture = V.texture || G.texture || null;
    if (NO_TEXTURE.indexOf(g) >= 0) texture = null;
    if (texture) addTag(texture === 'vinyl' ? 'vinyl' : 'rain');
    const rb = REVERB_BASE[G.mix.reverb.type] || REVERB_BASE.room;
    const dRev = M.rev + V.rev;
    const baseDelay = G.mix.delay ? 0.18 : 0.04;
    return {
      modeWeights,
      bpmRange,
      swing,
      energyBias: r3(clamp(M.e + V.e, -0.35, 0.35)),
      density: r3(clamp(M.d + V.d, -0.5, 0.5)),
      brightness: r3(clamp(M.bright + V.bright, -0.5, 0.5)),
      colorLevel: COLOR_GENRES.indexOf(g) >= 0 ? M.color : 0,
      chromaticism: M.chroma,
      minorBias: M.minorBias,
      reverb: { mix: r3(clamp(rb[0] + dRev * 0.5, 0.04, 0.6)), size: r3(clamp(rb[1] * (1 + dRev), 0.5, 1.6)) },
      delayMix: r3(clamp(baseDelay + V.dly + (M.delay || 0), 0, 0.6)),
      lofi: r3(clamp(G.mix.lofi + V.lofi + (M.lofi || 0), 0, 0.8)),
      width: r3(clamp(1 + V.width + (M.width || 0), 0.6, 1.5)),
      palette,
      production,
      texture,
      extra: {
        drive: r3((M.drive || 0) + (V.drive || 0)),
        tape: r3(clamp(G.mix.tape + (M.tape || 0), 0, 0.8)),
        sidechain: r3(V.sidechain || 0),
        leadDb: V.leadDb || 0,
        leadDensity: V.leadDensity || 1,
        bassDist: V.bassDist || 0,
      },
    };
  }

  return {
    GENRES, GENRE_IDS, GROUPS, MOODS, MOOD_IDS, VIBES, VIBE_IDS, SECTION_TYPES, ROLES, ROLE_ORDER, LENGTHS,
    INSTRUMENT_KEYS, INSTRUMENT_RANGES, INSTRUMENT_INFO, KIT_KEYS, KIT_LABELS, DRUM_LANES, MAJOR_MODES,
    get, parseGrid, parseForm, combine,
  };
});
