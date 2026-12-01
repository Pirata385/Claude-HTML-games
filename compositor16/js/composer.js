/*
 * Compositor 16-bit — procedural composer (C16.Composer).
 *
 * Turns a seed (+ optional user params) into a complete multi-channel Song object (see the
 * interface contract). Everything is deterministic: every random decision flows through
 * C16.RNG forks, one per concern ('form', 'harmony:A', 'melody:A', 'bass', 'drums', 'title'...),
 * so changing one aspect (e.g. complexity) never reshuffles unrelated ones (e.g. the title).
 *
 * Pipeline (sections of this file):
 *   1. utilities, meters, rhythm vocabulary
 *   2. style table (data) and lengths
 *   3. parameter resolution ('auto' -> concrete values)
 *   4. form planner (sections, bars, loop) fitted to the duration target
 *   5. key planner (modulations: relative / dominant / subdominant, final whole-step lift)
 *   6. harmony planner: phrase structure (period / sentence), cadences per phrase via
 *      Theory.generateProgression, harmonic rhythm, consequent phrases that restate the
 *      antecedent, section joins (turnarounds into the loop start, pivot / dominant modulations)
 *   7. melody engine: motif (rhythm cell + contour) -> theme (period or sentence with sequence,
 *      fragmentation, climax, cadence goals) -> realization against the actual chords with a
 *      second-order Viterbi search (chord tones on beats, passing/neighbour tones by step,
 *      leap recovery, no tritone leaps, range) -> variation for repeats (ornaments)
 *   8. bass (style patterns, approach notes, walking bass, pedal) + lead/bass parallel repair
 *   9. counter-melody (species-counterpoint costs: imperfect consonances, contrary motion,
 *      no parallel perfect intervals with lead or bass)
 *  10. harmony comping and pads (Theory.voiceChord voice leading, style comping patterns)
 *  11. arpeggio channel (broken chords / chiptune arpeggio field)
 *  12. drums (GM pattern library per style x meter, ghost notes, fills, crashes)
 *  13. arrangement / mix (instruments, presence per section, volumes, pans, echo, swing)
 *  14. title generator (pt-BR with gender / number agreement)
 *  15. analysis / stats (also exported as Composer.analyze for tests and critics)
 *  16. compose()
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rng.js'), require('./theory.js'));
  else { root.C16 = root.C16 || {}; root.C16.Composer = factory(root.C16.RNG, root.C16.Theory); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (RNG, Theory) {
  'use strict';
  const T = Theory;

  // =============================================================================================
  // 1. Utilities, meters, rhythm vocabulary
  // =============================================================================================
  const TPB = 48; // ticks per quarter note (contract)

  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function mod12(n) { return ((n % 12) + 12) % 12; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function sign(x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }
  function deep(x) { return JSON.parse(JSON.stringify(x)); }
  function inArr(arr, v) { return arr.indexOf(v) >= 0; }

  const METERS = {
    '4/4': { key: '4/4', sig: [4, 4], bar: 192, beat: 48, beats: 4, compound: false, strong: [0, 96], half: 96 },
    '3/4': { key: '3/4', sig: [3, 4], bar: 144, beat: 48, beats: 3, compound: false, strong: [0], half: 96 },
    '6/8': { key: '6/8', sig: [6, 8], bar: 144, beat: 72, beats: 2, compound: true, strong: [0], half: 72 },
    '12/8': { key: '12/8', sig: [12, 8], bar: 288, beat: 72, beats: 4, compound: true, strong: [0, 144], half: 144 },
  };

  // Rhythm cells: one bar each, signed durations (negative = rest).
  // [durations, density, tags]  tags: d = dotted, s = syncopated, p = pickup (starts with rest)
  const S = 12, E = 24, DE = 36, Q = 48, DQ = 72, H = 96, DH = 144, W = 192;
  const CELLS = {
    '4/4': {
      active: [
        [[Q, Q, Q, Q], 2, ''], [[E, E, Q, E, E, Q], 3, ''], [[DQ, E, Q, Q], 2, 'd'], [[Q, E, E, Q, Q], 2.5, ''],
        [[DE, S, DE, S, Q, Q], 3, 'd'], [[E, E, E, E, Q, Q], 3, ''], [[E, Q, E, Q, Q], 2.5, 's'],
        [[-E, E, E, E, Q, Q], 3, 'p'], [[S, S, S, S, Q, Q, Q], 3.5, ''], [[E, E, E, E, E, E, E, E], 4, ''],
        [[DQ, E, DQ, E], 2, 'd'], [[Q, DQ, E, Q], 2, 's'], [[DE, S, Q, DE, S, Q], 3, 'd'],
        [[E, S, S, Q, E, S, S, Q], 3.5, ''], [[Q, E, E, E, E, Q], 3, ''], [[H, Q, Q], 1.5, ''],
        [[DQ, E, H], 1.5, 'd'], [[Q, Q, H], 1.5, ''], [[E, E, E, E, H], 2.5, ''],
        [[S, S, E, S, S, E, Q, Q], 3.5, ''], [[E, E, Q, Q, E, E], 3, ''], [[Q, E, Q, E, Q], 2.5, 's'],
      ],
      close: [
        [[Q, Q, H], 1.5, ''], [[DQ, E, H], 1.5, 'd'], [[E, E, Q, H], 2, ''], [[H, H], 1, ''], [[Q, DH], 1, ''],
        [[DH, -Q], 0.8, ''], [[Q, Q, Q, -Q], 1.8, ''], [[E, E, E, E, H], 2.5, ''], [[H, Q, -Q], 1, ''],
        [[DQ, E, Q, -Q], 1.6, 'd'], [[E, E, Q, Q, -Q], 2.2, ''], [[DE, S, Q, H], 2, 'd'], [[Q, E, E, H], 2, ''],
      ],
      cad: [[[DH, -Q], 1, ''], [[H, -H], 1, ''], [[W], 1, ''], [[H, -Q, Q], 1, 'k'], [[Q, -DH], 1, 'x']],
      fin: [[[DH, -Q], 1, ''], [[H, -H], 1, ''], [[W], 1, ''], [[Q, -DH], 1, 'x']],
    },
    '3/4': {
      active: [
        [[Q, Q, Q], 2, ''], [[DQ, E, Q], 2, 'd'], [[E, E, Q, Q], 2.5, ''], [[Q, E, E, Q], 2.5, ''],
        [[E, E, E, E, Q], 3, ''], [[H, Q], 1.5, ''], [[DE, S, Q, Q], 2.5, 'd'], [[Q, Q, E, E], 2.5, ''],
        [[E, E, E, E, E, E], 4, ''], [[-Q, Q, Q], 1.8, 'p'], [[Q, DQ, E], 2, 's'], [[E, Q, E, Q], 2.5, 's'],
      ],
      close: [[[Q, H], 1.2, ''], [[DH], 0.8, ''], [[H, -Q], 1, ''], [[E, E, H], 1.8, ''], [[DQ, E, Q], 2, 'd'], [[Q, Q, -Q], 1.5, '']],
      cad: [[[DH], 1, ''], [[H, -Q], 1, ''], [[H, Q], 1, 'k']],
      fin: [[[DH], 1, ''], [[H, -Q], 1, '']],
    },
    '6/8': {
      active: [
        [[Q, E, Q, E], 2, ''], [[E, E, E, E, E, E], 3.5, ''], [[DQ, Q, E], 1.5, ''], [[Q, E, E, E, E], 3, ''],
        [[DE, S, E, DQ], 2.5, 'd'], [[E, E, E, DQ], 2, ''], [[DQ, E, E, E], 2, ''], [[Q, E, DQ], 1.5, ''],
        [[S, S, E, E, Q, E], 3, ''], [[E, Q, E, Q], 2.5, 's'],
      ],
      close: [[[DQ, DQ], 1, ''], [[Q, E, DQ], 1.5, ''], [[E, E, E, DQ], 2, ''], [[DH], 0.7, ''], [[DQ, -DQ], 0.7, ''], [[Q, E, Q, -E], 1.8, '']],
      cad: [[[DH], 1, ''], [[DQ, -DQ], 1, ''], [[120, -E], 1, ''], [[DQ, -E, E, E], 1, 'k']],
      fin: [[[DH], 1, ''], [[DQ, -DQ], 1, '']],
    },
  };
  // 12/8 cells are pairs of 6/8 cells.
  (function build128() {
    const c6 = CELLS['6/8'];
    const act = [], close = [];
    for (const a of c6.active) for (const b of c6.active) if ((a[0].length + b[0].length) % 2 === 0 || a === b) act.push([a[0].concat(b[0]), (a[1] + b[1]) / 2, a[2] + b[2]]);
    for (const a of c6.active) for (const b of c6.close) close.push([a[0].concat(b[0]), (a[1] + b[1]) / 2, a[2] + b[2]]);
    CELLS['12/8'] = {
      active: act.filter((x, i) => i % 3 === 0),
      close: close.filter((x, i) => i % 2 === 0),
      cad: [[[288], 1, ''], [[216, -72], 1, ''], [[DH, -DH], 1, ''], [[216, -E, E, E], 1, 'k']],
      fin: [[[288], 1, ''], [[216, -72], 1, '']],
    };
  })();

  function cellNotes(cell) {
    const out = [];
    let t = 0;
    for (const d of cell) {
      if (d > 0) out.push({ t, d });
      t += Math.abs(d);
    }
    return out;
  }
  function countNotes(cell) { let n = 0; for (const d of cell) if (d > 0) n++; return n; }

  // =============================================================================================
  // 2. Style table and lengths
  // =============================================================================================
  // meters: [meter, weight, bpmMin, bpmMax] (bpm in quarter notes; compound meters are felt in dotted quarters)
  const STYLE_DEFS = {
    overworld: {
      label: 'Mundo Aberto',
      description: 'Aventura heroica em campo aberto: melodia brilhante e marcante, baixo sincopado e bateria animada.',
      modes: [['ionian', 5], ['mixolydian', 2], ['lydian', 1]],
      meters: [['4/4', 9, 112, 150], ['6/8', 1.2, 126, 156]],
      prog: [['heroic', 3], ['epic', 1]],
      chroma: 0.22, sevenths: 0.12,
      hr: { split: 0.08, merge: 0, cadSplit: 0.5 },
      swing: null,
      echo: { delay: [48, 96], fb: [0.2, 0.35], mix: [0.1, 0.18] },
      density: 2.7,
      shapes: [['arch', 3], ['leap', 3], ['arpUp', 2], ['wave', 1.5], ['descent', 1], ['repeat', 1], ['climb', 1]],
      cellBonus: { d: 1.8, s: 1.2, p: 1 },
      finalCad: [['authentic', 7], ['plagal', 1], ['modal', 2]],
      modulation: [['none', 4], ['dominant', 2.5], ['subdominant', 2], ['relative', 1]],
      stepUp: 0.35,
      inst: {
        lead: [['square25', 3], ['fmlead', 2], ['brass', 2], ['square50', 1.5], ['sawlead', 1]],
        counter: [['square12', 2], ['square50', 2], ['flute', 1], ['strings', 1], ['brass', 1]],
        harmony: [['strings', 2], ['brass', 1.5], ['square12', 1.5], ['organ', 1], ['epiano', 0.7]],
        pad: [['strings', 2], ['pad', 1]],
        arp: [['square12', 2], ['harp', 1], ['marimba', 1], ['bell', 0.7]],
        bass: [['fmbass', 3], ['synthbass', 2], ['tribass', 1.5]],
        drums: [['kit', 1]],
      },
      presence: { counter: 0.75, pad: 0.3, arp: 0.55 },
      comp: { '4/4': [['tresillo', 2], ['stab24', 1.5], ['pulse8', 1], ['sustain', 1], ['arpField', 0.8]], '6/8': [['lilt', 2], ['sustain', 1]] },
      compB: { '4/4': [['sustain', 2], ['offbeat8', 1], ['stab24', 1]], '6/8': [['sustain', 1], ['lilt', 1]] },
      bass: { '4/4': [['sync1', 3], ['sync2', 2], ['sync3', 2], ['octave8', 1.5]], '6/8': [['lilt', 2], ['drive', 1]] },
      bassB: { '4/4': [['root8', 1.5], ['sync2', 1], ['rootFifth', 1]], '6/8': [['dotted', 1], ['lilt', 1]] },
      drums: { '4/4': [['pop', 3], ['rock8', 2], ['train', 1]], '6/8': [['six8b', 2], ['six8', 1]] },
      drumsB: { '4/4': [['ride8', 1.5], ['halftime', 0.7], ['pop', 1]], '6/8': [['six8', 1]] },
      drumIntro: 0.85, drumBreak: 0.3,
      slide: 0.3, vib: 0.45, legato: 0.92,
      leadVel: 0.86,
    },
    town: {
      label: 'Vilarejo',
      description: 'Vila aconchegante: valsa ou passo tranquilo, flauta ou marimba, baixo "pum-pá" e bateria suave.',
      modes: [['ionian', 4], ['mixolydian', 2], ['lydian', 1], ['dorian', 1]],
      meters: [['3/4', 5, 88, 116], ['4/4', 4, 84, 112]],
      prog: [['gentle', 1]],
      chroma: 0.15, sevenths: 0.25,
      hr: { split: 0.05, merge: 0.05, cadSplit: 0.4 },
      swing: { p: 0.35, range: [0.15, 0.25] },
      echo: { delay: [80, 144], fb: [0.25, 0.4], mix: [0.12, 0.2] },
      density: 2.3,
      shapes: [['arch', 3], ['wave', 2], ['neighbor', 2], ['arpUp', 2], ['descent', 1.5], ['leap', 1]],
      cellBonus: { d: 1.2, s: 0.8, p: 1 },
      finalCad: [['authentic', 6], ['plagal', 2]],
      modulation: [['none', 4], ['subdominant', 2.5], ['dominant', 1.5], ['relative', 1]],
      stepUp: 0,
      inst: {
        lead: [['flute', 3], ['marimba', 2], ['harp', 1.5], ['epiano', 1.5], ['pizzicato', 1], ['square50', 1]],
        counter: [['pizzicato', 2], ['harp', 1.5], ['flute', 1.5], ['bell', 1], ['marimba', 1], ['epiano', 1]],
        harmony: [['harp', 1.5], ['pizzicato', 1.5], ['epiano', 2], ['marimba', 1], ['organ', 1]],
        pad: [['strings', 1.5], ['pad', 1.5]],
        arp: [['harp', 2], ['marimba', 1], ['bell', 1]],
        bass: [['tribass', 3], ['acbass', 2], ['fmbass', 1]],
        drums: [['kitSoft', 1]],
      },
      presence: { counter: 0.55, pad: 0.45, arp: 0.35 },
      comp: { '3/4': [['waltz', 3], ['sustain', 0.5]], '4/4': [['stab24', 2], ['offbeat8', 1], ['sustain', 1]] },
      compB: { '3/4': [['waltz', 2], ['sustain', 1]], '4/4': [['sustain', 1.5], ['stab24', 1]] },
      bass: { '3/4': [['waltz', 3], ['root34', 1.5]], '4/4': [['oomPah', 2], ['rootFifth', 2]] },
      bassB: { '3/4': [['root34', 2], ['waltz', 1]], '4/4': [['rootFifth', 2], ['ballad', 1]] },
      drums: { '3/4': [['waltz', 3], ['waltzRide', 1.5]], '4/4': [['softPop', 2], ['ride8', 1]] },
      drumsB: { '3/4': [['waltzRide', 2], ['waltzSoft', 1]], '4/4': [['ride8', 1], ['halftime', 1]] },
      drumIntro: 0.25, drumBreak: 0.2,
      slide: 0.05, vib: 0.35, legato: 0.85,
      leadVel: 0.8,
    },
    dungeon: {
      label: 'Masmorra',
      description: 'Corredores escuros: modos menores e exóticos, coral sombrio, baixo pedal e eco longo.',
      modes: [['aeolian', 3], ['phrygian', 2], ['dorian', 2], ['harmonicMinor', 2], ['locrian', 0.5]],
      meters: [['4/4', 4, 64, 92], ['3/4', 2, 66, 96], ['6/8', 2, 84, 120]],
      prog: [['dark', 3], ['modal', 2]],
      chroma: 0.3, sevenths: 0.2,
      hr: { split: 0, merge: 0.35, cadSplit: 0.3 },
      swing: null,
      echo: { delay: [176, 240], fb: [0.45, 0.6], mix: [0.28, 0.4] },
      density: 1.9,
      shapes: [['descent', 2], ['neighbor', 2], ['wave', 1.5], ['arch', 1.5], ['leap', 1.5], ['repeat', 1]],
      cellBonus: { d: 1, s: 1, p: 1 },
      finalCad: [['authentic', 3], ['modal', 4], ['plagal', 1]],
      modulation: [['none', 6], ['relative', 1.5], ['subdominant', 1]],
      stepUp: 0,
      inst: {
        lead: [['bell', 2], ['flute', 2], ['square12', 1], ['strings', 1], ['organ', 1]],
        counter: [['flute', 1], ['strings', 1.5], ['choir', 1], ['bell', 1]],
        harmony: [['organ', 1.5], ['strings', 1.5], ['harp', 1], ['choir', 1]],
        pad: [['choir', 2.5], ['pad', 2], ['strings', 1]],
        arp: [['harp', 2], ['bell', 1.5], ['marimba', 1]],
        bass: [['tribass', 3], ['synthbass', 1.5], ['fmbass', 1]],
        drums: [['kit', 1], ['kitSoft', 1.5]],
      },
      presence: { counter: 0.35, pad: 0.9, arp: 0.5 },
      comp: { '4/4': [['sustain', 3], ['broken', 1]], '3/4': [['sustain', 2], ['waltz', 0.5]], '6/8': [['sustain', 2], ['broken', 1]] },
      compB: { '4/4': [['sustain', 2], ['stab24', 0.5]], '3/4': [['sustain', 2]], '6/8': [['sustain', 2]] },
      bass: { '4/4': [['longRoot', 3], ['halfRoot', 1.5], ['pedal', 1.5]], '3/4': [['long', 3], ['root34', 1]], '6/8': [['long', 2], ['dotted', 2]] },
      bassB: { '4/4': [['halfRoot', 2], ['longRoot', 1]], '3/4': [['root34', 1]], '6/8': [['dotted', 1]] },
      drums: { '4/4': [['sparse', 3], ['halftime', 1]], '3/4': [['sparse34', 1]], '6/8': [['six8soft', 2]] },
      drumsB: { '4/4': [['halftime', 1], ['sparse', 1]], '3/4': [['sparse34', 1]], '6/8': [['six8soft', 1]] },
      drumIntro: 0, drumBreak: 0,
      slide: 0.05, vib: 0.5, legato: 0.97,
      leadVel: 0.8,
    },
    battle: {
      label: 'Batalha',
      description: 'Combate urgente: andamento rápido, baixo em oitavas, arpejos velozes e bateria pesada.',
      modes: [['aeolian', 3], ['dorian', 2], ['harmonicMinor', 2], ['phrygian', 1]],
      meters: [['4/4', 1, 140, 180]],
      prog: [['driving', 1]],
      chroma: 0.25, sevenths: 0.1,
      hr: { split: 0.1, merge: 0, cadSplit: 0.55 },
      swing: null,
      echo: { delay: [32, 64], fb: [0.15, 0.25], mix: [0.08, 0.14] },
      density: 3.3,
      shapes: [['repeat', 0.8], ['climb', 2], ['arch', 2], ['leap', 2.5], ['arpUp', 2], ['wave', 1.2], ['descent', 1]],
      cellBonus: { d: 1.4, s: 1.4, p: 1.2 },
      finalCad: [['authentic', 6], ['modal', 3]],
      modulation: [['none', 5], ['relative', 2.5], ['subdominant', 1]],
      stepUp: 0,
      inst: {
        lead: [['sawlead', 3], ['guitar', 2], ['brass', 2], ['fmlead', 2], ['square25', 1]],
        counter: [['brass', 2], ['square50', 2], ['strings', 1.5], ['sawlead', 1], ['fmlead', 1]],
        harmony: [['strings', 2], ['brass', 2], ['organ', 1], ['square12', 1.5]],
        pad: [['strings', 1], ['choir', 0.5]],
        arp: [['square12', 2.5], ['square25', 1]],
        bass: [['fmbass', 3], ['synthbass', 2.5]],
        drums: [['kitRock', 1]],
      },
      presence: { counter: 0.7, pad: 0.2, arp: 0.75 },
      comp: { '4/4': [['battleSync', 3], ['pulse8', 2], ['stab24', 1], ['arpField', 1]] },
      compB: { '4/4': [['sustain', 1.5], ['pulse8', 1], ['battleSync', 1]] },
      bass: { '4/4': [['octave8', 3], ['drive8', 2], ['gallop', 1.5]] },
      bassB: { '4/4': [['drive8', 2], ['octave8', 1]] },
      drums: { '4/4': [['battle', 3], ['drive16', 2], ['rock8', 1]] },
      drumsB: { '4/4': [['halftime', 1], ['rock8', 1], ['battle', 1]] },
      drumIntro: 0.9, drumBreak: 0.5,
      slide: 0.35, vib: 0.35, legato: 0.88,
      leadVel: 0.88,
    },
    boss: {
      label: 'Chefão',
      description: 'O inimigo final: harmonia menor harmônica e frígia, riffs cromáticos, órgão e guitarra.',
      modes: [['harmonicMinor', 3], ['phrygianDominant', 2], ['phrygian', 2], ['locrian', 1]],
      meters: [['4/4', 6, 150, 190], ['12/8', 0.6, 132, 168], ['6/8', 0.5, 150, 186]],
      prog: [['dark', 1]],
      chroma: 0.5, sevenths: 0.15,
      hr: { split: 0.12, merge: 0, cadSplit: 0.5 },
      swing: null,
      echo: { delay: [48, 96], fb: [0.2, 0.35], mix: [0.1, 0.16] },
      density: 3.0,
      shapes: [['repeat', 1.2], ['leap', 2.5], ['descent', 2], ['climb', 1.5], ['wave', 1.5], ['arpUp', 1]],
      cellBonus: { d: 1.5, s: 1.3, p: 1 },
      finalCad: [['authentic', 4], ['modal', 4]],
      modulation: [['none', 8], ['relative', 1]],
      stepUp: 0,
      inst: {
        lead: [['organ', 2.5], ['guitar', 2.5], ['brass', 2], ['sawlead', 1.5]],
        counter: [['strings', 2], ['brass', 1.5], ['choir', 1.5], ['organ', 1]],
        harmony: [['organ', 2], ['strings', 2], ['brass', 1.5], ['choir', 1]],
        pad: [['choir', 2.5], ['strings', 1]],
        arp: [['square12', 2], ['bell', 1], ['marimba', 0.5]],
        bass: [['fmbass', 3], ['synthbass', 2.5]],
        drums: [['kitRock', 1]],
      },
      presence: { counter: 0.65, pad: 0.5, arp: 0.5 },
      comp: { '4/4': [['battleSync', 2], ['stab24', 1.5], ['sustain', 1.5]], '12/8': [['lilt', 1], ['sustain', 1]], '6/8': [['lilt', 1], ['sustain', 1]] },
      compB: { '4/4': [['sustain', 2], ['pulse8', 1]], '12/8': [['sustain', 1]], '6/8': [['sustain', 1]] },
      bass: { '4/4': [['riff1', 3], ['riff2', 2], ['octave8', 2]], '12/8': [['drive', 2], ['lilt', 1]], '6/8': [['drive', 2], ['lilt', 1]] },
      bassB: { '4/4': [['drive8', 2], ['octave8', 1]], '12/8': [['dotted', 1]], '6/8': [['dotted', 1]] },
      drums: { '4/4': [['boss', 3], ['drive16', 2]], '12/8': [['six8b', 1]], '6/8': [['six8b', 1]] },
      drumsB: { '4/4': [['halftime', 1], ['boss', 1]], '12/8': [['six8', 1]], '6/8': [['six8', 1]] },
      drumIntro: 0.8, drumBreak: 0.4,
      slide: 0.3, vib: 0.4, legato: 0.9,
      leadVel: 0.88,
    },
    water: {
      label: 'Fundo do Mar',
      description: 'Cena aquática: compasso composto, harpa e sinos em arpejos flutuantes, pads e muito eco.',
      modes: [['lydian', 3], ['ionian', 2], ['dorian', 2]],
      meters: [['6/8', 3, 84, 112], ['12/8', 2, 84, 108], ['3/4', 2, 72, 96]],
      prog: [['dreamy', 1]],
      chroma: 0.15, sevenths: 0.35,
      hr: { split: 0, merge: 0.3, cadSplit: 0.3 },
      swing: null,
      echo: { delay: [192, 240], fb: [0.5, 0.62], mix: [0.3, 0.42] },
      density: 2.0,
      shapes: [['wave', 3], ['arch', 2.5], ['neighbor', 1.5], ['descent', 1.5], ['leap', 1]],
      cellBonus: { d: 1, s: 0.8, p: 1 },
      finalCad: [['authentic', 4], ['plagal', 3], ['modal', 1]],
      modulation: [['none', 4], ['subdominant', 2], ['dominant', 1.5], ['relative', 1]],
      stepUp: 0,
      inst: {
        lead: [['flute', 2.5], ['bell', 2], ['epiano', 1.5], ['harp', 1], ['square12', 0.7]],
        counter: [['flute', 1.5], ['strings', 1.5], ['bell', 1], ['choir', 1]],
        harmony: [['harp', 2], ['epiano', 1.5], ['strings', 1]],
        pad: [['pad', 2.5], ['strings', 1.5], ['choir', 1.5]],
        arp: [['harp', 3], ['bell', 2], ['marimba', 1], ['epiano', 1]],
        bass: [['tribass', 3], ['acbass', 1.5], ['synthbass', 0.7]],
        drums: [['kitSoft', 1]],
      },
      presence: { counter: 0.45, pad: 0.95, arp: 0.95 },
      comp: { '6/8': [['sustain', 2.5], ['lilt', 1]], '12/8': [['sustain', 2.5], ['lilt', 1]], '3/4': [['sustain', 2], ['waltz', 1]] },
      compB: { '6/8': [['sustain', 1]], '12/8': [['sustain', 1]], '3/4': [['sustain', 1]] },
      bass: { '6/8': [['arp', 3], ['dotted', 2], ['long', 1.5]], '12/8': [['arp', 3], ['dotted', 2]], '3/4': [['root34', 2], ['long', 1.5]] },
      bassB: { '6/8': [['dotted', 2], ['long', 1]], '12/8': [['dotted', 1]], '3/4': [['long', 1]] },
      drums: { '6/8': [['six8soft', 3]], '12/8': [['six8soft', 3]], '3/4': [['waltzSoft', 2]] },
      drumsB: { '6/8': [['six8soft', 1]], '12/8': [['six8soft', 1]], '3/4': [['waltzSoft', 1]] },
      drumIntro: 0, drumBreak: 0,
      slide: 0.1, vib: 0.55, legato: 0.97,
      leadVel: 0.78,
    },
    shop: {
      label: 'Lojinha',
      description: 'Balcão simpático: swing, acordes com sétimas e nonas, baixo caminhante e prato de condução.',
      modes: [['ionian', 3], ['mixolydian', 2], ['dorian', 2]],
      meters: [['4/4', 1, 100, 132]],
      prog: [['jazzy', 1]],
      chroma: 0.35, sevenths: 0.8,
      hr: { split: 0.3, merge: 0, cadSplit: 0.7 },
      swing: { p: 1, range: [0.2, 0.33] },
      echo: { delay: [64, 112], fb: [0.15, 0.3], mix: [0.08, 0.15] },
      density: 2.8,
      shapes: [['arpUp', 2.5], ['wave', 2], ['repeat', 1.5], ['neighbor', 1.5], ['arch', 1.5], ['leap', 1]],
      cellBonus: { d: 0.8, s: 2, p: 1.3 },
      finalCad: [['authentic', 7], ['plagal', 1]],
      modulation: [['none', 5], ['subdominant', 2], ['relative', 1]],
      stepUp: 0,
      jazzy: true,
      inst: {
        lead: [['epiano', 2], ['organ', 2], ['marimba', 2], ['flute', 1], ['square50', 1], ['fmlead', 1]],
        counter: [['marimba', 1.5], ['epiano', 1.5], ['bell', 1], ['flute', 1], ['organ', 1]],
        harmony: [['epiano', 2.5], ['organ', 2], ['harp', 0.8]],
        pad: [['pad', 1], ['strings', 0.5]],
        arp: [['marimba', 1], ['bell', 1], ['harp', 0.5]],
        bass: [['acbass', 3], ['fmbass', 1.5], ['tribass', 1]],
        drums: [['kitSoft', 1]],
      },
      presence: { counter: 0.6, pad: 0.1, arp: 0.25 },
      comp: { '4/4': [['charleston', 2], ['offbeat8', 2], ['stab24', 1.5]] },
      compB: { '4/4': [['stab24', 1.5], ['charleston', 1], ['sustain', 0.7]] },
      bass: { '4/4': [['walk', 1]] },
      bassB: { '4/4': [['walk', 1]] },
      drums: { '4/4': [['swingRide', 3], ['swingBrush', 1]] },
      drumsB: { '4/4': [['swingRide', 1], ['swingBrush', 1]] },
      drumIntro: 0.6, drumBreak: 0.4,
      slide: 0.1, vib: 0.3, legato: 0.85,
      leadVel: 0.8,
    },
    ending: {
      label: 'Créditos Finais',
      description: 'Encerramento emocionante: cordas, metais e coral, modulação final um tom acima e cadência conclusiva.',
      modes: [['ionian', 4], ['lydian', 1], ['aeolian', 2]],
      meters: [['4/4', 3, 72, 96], ['3/4', 1.5, 76, 100]],
      prog: [['epic', 2], ['gentle', 2]],
      chroma: 0.25, sevenths: 0.3,
      hr: { split: 0.1, merge: 0, cadSplit: 0.55 },
      swing: null,
      echo: { delay: [128, 208], fb: [0.35, 0.5], mix: [0.2, 0.3] },
      density: 2.1,
      shapes: [['arch', 3], ['leap', 2.5], ['descent', 2], ['wave', 1.5], ['arpUp', 1.5]],
      cellBonus: { d: 1.3, s: 1, p: 1 },
      finalCad: [['authentic', 6], ['plagal', 2]],
      modulation: [['none', 4], ['relative', 2], ['subdominant', 2]],
      stepUp: 0.95,
      noLoop: true,
      inst: {
        lead: [['strings', 2.5], ['flute', 2], ['brass', 1.5], ['fmlead', 1], ['square50', 1]],
        counter: [['flute', 1.5], ['strings', 1.5], ['brass', 1], ['harp', 1], ['choir', 1]],
        harmony: [['harp', 2], ['strings', 2], ['epiano', 1], ['brass', 1]],
        pad: [['choir', 2], ['strings', 2], ['pad', 1.5]],
        arp: [['harp', 2.5], ['bell', 1.5]],
        bass: [['tribass', 2], ['fmbass', 1.5], ['acbass', 1]],
        drums: [['kit', 2], ['kitSoft', 1]],
      },
      presence: { counter: 0.75, pad: 0.85, arp: 0.5 },
      comp: { '4/4': [['sustain', 2], ['broken', 2], ['stab24', 0.5]], '3/4': [['broken', 2], ['waltz', 1], ['sustain', 1]] },
      compB: { '4/4': [['sustain', 2], ['broken', 1]], '3/4': [['sustain', 1], ['broken', 1]] },
      bass: { '4/4': [['ballad', 2], ['longRoot', 1.5], ['halfRoot', 1.5]], '3/4': [['root34', 2], ['long', 1]] },
      bassB: { '4/4': [['halfRoot', 2], ['ballad', 1]], '3/4': [['root34', 1]] },
      drums: { '4/4': [['ballad', 3], ['halftime', 1]], '3/4': [['ballad34', 2]] },
      drumsB: { '4/4': [['halftime', 1], ['ballad', 1]], '3/4': [['ballad34', 1]] },
      drumIntro: 0, drumBreak: 0,
      slide: 0.1, vib: 0.55, legato: 0.96,
      leadVel: 0.82,
    },
  };
  const STYLE_IDS = Object.keys(STYLE_DEFS); // literal => deterministic order

  const STYLES = {};
  for (const id of STYLE_IDS) STYLES[id] = Object.freeze({ label: STYLE_DEFS[id].label, description: STYLE_DEFS[id].description });
  Object.freeze(STYLES);

  const LENGTH_DEFS = {
    short: { label: 'Curta (~1 min)', target: [50, 64], range: [45, 70] },
    medium: { label: 'Média (~1m40)', target: [90, 110], range: [80, 120] },
    long: { label: 'Longa (~3 min)', target: [155, 182], range: [140, 200] },
  };
  const LENGTH_IDS = Object.keys(LENGTH_DEFS);
  const LENGTHS = {};
  for (const id of LENGTH_IDS) LENGTHS[id] = Object.freeze({ label: LENGTH_DEFS[id].label });
  Object.freeze(LENGTHS);

  const SECTION_LABELS = { intro: 'Introdução', A: 'Tema A', B: 'Tema B', C: 'Tema C', bridge: 'Ponte', breakdown: 'Interlúdio', outro: 'Final' };
  const PRIMES = ['', '′', '″', '‴', '⁗'];

  // Lead tessitura per instrument [low, high]
  const LEAD_RANGE = {
    square50: [62, 86], square25: [62, 86], square12: [64, 88], sawlead: [60, 86], fmlead: [60, 86], brass: [57, 82],
    flute: [62, 88], strings: [60, 88], choir: [57, 81], organ: [57, 86], epiano: [60, 86], bell: [67, 93],
    marimba: [62, 88], harp: [60, 88], guitar: [55, 84], pizzicato: [60, 86], pad: [57, 81],
  };
  const NO_VIBRATO = ['bell', 'marimba', 'harp', 'pizzicato', 'epiano'];
  const NO_SLIDE = ['bell', 'marimba', 'harp', 'pizzicato', 'epiano', 'organ'];
  const CHIP = ['square50', 'square25', 'square12'];

  // =============================================================================================
  // 3. Parameter resolution
  // =============================================================================================
  const TONIC_WEIGHTS = [[0, 1.2], [1, 0.6], [2, 1.1], [3, 0.9], [4, 1], [5, 1.1], [6, 0.6], [7, 1.2], [8, 0.8], [9, 1.1], [10, 0.9], [11, 0.7]];

  function numOrNull(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && v !== 'auto' && isFinite(+v)) return +v;
    return null;
  }

  function resolveParams(params) {
    if (!params || typeof params !== 'object') throw new Error('Composer.compose: parâmetros ausentes');
    const seed = params.seed === undefined || params.seed === null ? '' : String(params.seed);
    if (!seed.trim()) throw new Error('Composer.compose: a semente não pode ser vazia');
    const base = RNG.create(seed);
    let style = params.style;
    if (!(typeof style === 'string' && inArr(STYLE_IDS, style))) style = base.fork('auto:style').pick(STYLE_IDS);
    const SD = STYLE_DEFS[style];
    let tonic = numOrNull(params.tonic);
    tonic = tonic === null ? base.fork('auto:tonic').weighted(TONIC_WEIGHTS) : mod12(Math.round(tonic));
    let mode = params.mode;
    if (typeof mode === 'string' && Object.prototype.hasOwnProperty.call(T.MODES, mode)) mode = T.parentMode(mode);
    else mode = base.fork('auto:mode:' + style).weighted(SD.modes);
    const meterRow = base.fork('auto:meter:' + style).weighted(SD.meters.map((r) => [r, r[1]]));
    let bpm = numOrNull(params.bpm);
    bpm = bpm === null ? base.fork('auto:bpm:' + style).int(meterRow[2], meterRow[3]) : clamp(bpm, 60, 200);
    const length = inArr(LENGTH_IDS, params.length) ? params.length : 'medium';
    let complexity = numOrNull(params.complexity);
    complexity = complexity === null ? 0.5 : clamp(complexity, 0, 1);
    return { p: { seed, style, tonic, mode, bpm, length, complexity }, meterKey: meterRow[0] };
  }

  // =============================================================================================
  // 4. Form planner
  // =============================================================================================
  const FORMS = {
    short: [[['A', 'B', 'A'], 3], [['A', 'A', 'B'], 1], [['A', 'B'], 1.2], [['A', 'A'], 0.3], [['A'], 0.1]],
    medium: [[['A', 'A', 'B', 'A'], 3], [['A', 'B', 'A', 'C', 'A'], 1.5], [['A', 'B', 'A', 'B', 'A'], 1], [['A', 'A', 'B', 'B', 'A'], 1],
      [['A', 'B', 'A'], 0.7], [['A', 'A', 'B', 'A', 'B', 'A'], 0.8], [['A', 'B', 'A', 'breakdown', 'A'], 0.8]],
    long: [[['A', 'A', 'B', 'A', 'C', 'A', 'B', 'A'], 2], [['A', 'A', 'B', 'A', 'bridge', 'A', 'A'], 1.5],
      [['A', 'B', 'A', 'C', 'A', 'breakdown', 'B', 'A'], 1.5], [['A', 'A', 'B', 'B', 'A', 'C', 'A', 'A'], 1],
      [['A', 'B', 'A', 'B', 'bridge', 'A', 'A'], 1], [['A', 'A', 'B', 'A', 'breakdown', 'A'], 0.8], [['A', 'A', 'B', 'A', 'C', 'A'], 1],
      [['A', 'B', 'A', 'B', 'A'], 0.6], [['A', 'A', 'B', 'A'], 0.4]],
  };

  function planForm(rng, ctx) {
    const L = LENGTH_DEFS[ctx.p.length];
    const target = rng.float(L.target[0], L.target[1]);
    const barSec = ctx.barSec;
    const noLoop = !!ctx.SD.noLoop;
    let best = null;
    const introOpts = barSec >= 3.5 ? [1, 2] : barSec >= 2.4 ? [2, 4] : [2, 4];
    const outroOpts = noLoop ? (barSec >= 3.5 ? [2, 3] : [3, 4]) : (barSec >= 3.5 ? [2, 3] : [2, 4]); // >= 2 bars: cadence + held tonic
    const forms = FORMS[ctx.p.length];
    let maxW = 0;
    for (const f of forms) maxW = Math.max(maxW, f[1]);
    for (const f of forms) {
      const names = f[0];
      const jitter = rng.float(0, 0.05);
      for (const aBars of [8, 16, 4]) {
        for (const bBars of [8, 16, 4]) {
          if ((aBars === 4) !== (bBars === 4)) continue;
          for (const ib of introOpts) {
            for (const ob of outroOpts) {
              let bars = ib + ob;
              for (const n of names) bars += n === 'A' ? aBars : n === 'breakdown' ? Math.max(4, bBars / 2) : n === 'bridge' ? Math.min(8, bBars) : bBars;
              const dur = bars * barSec;
              let score = Math.abs(dur - target) / target;
              if (dur < L.range[0]) score += 1 + (L.range[0] - dur) / 10;
              if (dur > L.range[1]) score += 1 + (dur - L.range[1]) / 10;
              if (aBars === 4) score += 0.3;
              if (bBars > aBars) score += 0.04;
              if (ib === 4 && barSec > 2.4) score += 0.03;
              score += (1 - f[1] / maxW) * 0.06 + jitter;
              if (!best || score < best.score) best = { score, names, aBars, bBars, ib, ob, dur };
            }
          }
        }
      }
    }
    // Build the section list.
    const sections = [];
    const counts = {};
    let tick = 0;
    const push = (name, bars) => {
      counts[name] = (counts[name] || 0) + 1;
      const k = counts[name] - 1;
      const label = name === 'intro' || name === 'outro' ? SECTION_LABELS[name] : SECTION_LABELS[name] + (k > 0 ? PRIMES[Math.min(k, PRIMES.length - 1)] : '');
      sections.push({ id: name + (counts[name]), name, label, rep: k, bars, startTick: tick, lengthTicks: bars * ctx.M.bar });
      tick += bars * ctx.M.bar;
    };
    push('intro', best.ib);
    for (const n of best.names) {
      const bars = n === 'A' ? best.aBars : n === 'breakdown' ? Math.max(4, best.bBars / 2) : n === 'bridge' ? Math.min(8, best.bBars) : best.bBars;
      push(n, bars);
    }
    push('outro', best.ob);
    const mains = sections.filter((s) => s.name !== 'intro' && s.name !== 'outro');
    const lastA = mains.filter((s) => s.name === 'A').pop();
    mains.forEach((s, i) => { s.mainIdx = i; s.isLastMain = i === mains.length - 1; s.isFinalA = s === lastA; });
    return { sections, totalTicks: tick, loopStart: mains[0], loopEnd: mains[mains.length - 1], noLoop };
  }

  // =============================================================================================
  // 5. Key planner (modulations)
  // =============================================================================================
  function planKeys(rng, ctx, form) {
    const home = { tonic: ctx.p.tonic, mode: ctx.p.mode };
    const keys = { intro: home, A: home, outro: home, breakdown: home };
    const rel = T.relatedKeys(home.tonic, home.mode);
    const restricted = inArr(['locrian', 'phrygianDominant', 'phrygian'], home.mode);
    const cx = ctx.p.complexity;
    const used = [];
    for (const name of ['B', 'C', 'bridge']) {
      if (!form.sections.some((s) => s.name === name)) { keys[name] = home; continue; }
      const opts = ctx.SD.modulation.map((r) => {
        let w = r[1];
        if (r[0] === 'none') w *= 1.6 - cx;
        else w *= 0.5 + cx;
        if (restricted && r[0] !== 'none' && r[0] !== 'relative') w = 0;
        if (inArr(used, r[0]) && r[0] !== 'none') w *= 0.3;
        return [r[0], w];
      });
      const choice = rng.weighted(opts);
      used.push(choice);
      if (choice === 'none') keys[name] = home;
      else {
        const k = rel.find((x) => x.relation === choice);
        keys[name] = k ? { tonic: k.tonic, mode: k.mode, relation: choice } : home;
      }
    }
    // Final whole-step lift of the last A.
    let lift = null;
    const mains = form.sections.filter((s) => s.mainIdx !== undefined);
    const nA = mains.filter((s) => s.name === 'A').length;
    if (ctx.SD.stepUp > 0 && nA >= 2 && mains.length >= 3) {
      let p = ctx.SD.stepUp * (ctx.p.length === 'short' ? 0.4 : ctx.p.length === 'medium' ? 0.8 : 1);
      if (!ctx.SD.noLoop && ctx.p.length !== 'long') p = 0;
      if (rng.chance(p)) lift = { tonic: mod12(home.tonic + 2), mode: home.mode, relation: 'stepUp' };
    }
    for (const s of form.sections) {
      let k = keys[s.name] || home;
      if (lift && s.isFinalA) k = lift;
      if (lift && s.name === 'outro' && ctx.SD.noLoop) k = lift;
      s.tonic = k.tonic; s.mode = k.mode; s.relation = k.relation || null;
    }
    return { home, lift };
  }

  // =============================================================================================
  // 6. Harmony planner
  // =============================================================================================
  const NO_V_MODES = ['phrygian', 'locrian', 'phrygianDominant'];

  function chordObj(roman, key) { return T.parseRoman(roman, key.tonic, key.mode); }
  function romanIn(rootPc, quality, key) { return T.romanFor(mod12(rootPc - key.tonic), quality, key.mode); }
  function isDiatonic(chord, key) {
    const sc = T.scalePcs(key.tonic, key.mode);
    for (const p of chord.pcs) if (!inArr(sc, p)) return false;
    return true;
  }

  // Dominant-function chord that leads into the tonic of `key`: [rootPc, quality].
  function dominantOf(key, flavor) {
    const t = key.tonic;
    if (inArr(NO_V_MODES, key.mode)) return [mod12(t + 1), 'maj'];
    if (key.mode === 'mixolydian' && flavor !== 'strong') return [mod12(t + 10), 'maj'];
    return [mod12(t + 7), flavor === 'triad' ? 'maj' : 'dom7'];
  }

  function resolveCadence(rng, ctx, key, cad) {
    const m = key.mode;
    if (cad === 'final') {
      if (m === 'locrian' || m === 'phrygianDominant') return 'modal';
      if (m === 'phrygian') return rng.chance(0.8) ? 'modal' : 'authentic';
      if (m === 'mixolydian') return rng.weighted([['modal', 0.6], ['authentic', 0.25], ['plagal', 0.15]]);
      if (m === 'dorian') return rng.weighted([['modal', 0.4], ['authentic', 0.45], ['plagal', 0.15]]);
      return rng.weighted(ctx.SD.finalCad);
    }
    if (cad === 'half' && inArr(NO_V_MODES, m)) return 'openModal';
    if (cad === 'deceptive' && inArr(NO_V_MODES, m)) return 'none';
    return cad;
  }

  function progOpts(ctx, key, length, cadence, startOnTonic) {
    return {
      tonic: key.tonic, mode: key.mode, length, cadence, startOnTonic,
      chromaticism: clamp(ctx.SD.chroma * (0.5 + ctx.p.complexity), 0, 1),
      sevenths: clamp(ctx.SD.sevenths * (0.6 + 0.8 * ctx.p.complexity), 0, 1),
      style: ctx.progStyle,
    };
  }

  // Plausibility of moving from chord a to chord b (functional flow).
  function joinOk(a, b) {
    if (!a || !b) return true;
    if (T.sameChord(a, b)) return false;
    return !(a.func === 'D' && b.func === 'PD'); // no retrogression from dominant to predominant
  }

  // Generate `n` romans with the given cadence; optionally continuing after `prev` (Chord).
  function progression(rng, ctx, key, n, cad, opts) {
    opts = opts || {};
    const c = resolveCadence(rng, ctx, key, cad);
    if (n === 1) {
      if (c === 'half' || c === 'openModal') { const d = dominantOf(key, 'triad'); return [romanIn(d[0], d[1], key)]; }
      return [T.romanFor(0, T.diatonicChord(key.tonic, key.mode, 0).quality, key.mode)];
    }
    const genCad = c === 'openModal' ? 'none' : c;
    let best = null, bestScore = -1e9;
    for (let tries = 0; tries < 8; tries++) {
      let romans;
      try {
        romans = T.generateProgression(rng, progOpts(ctx, key, n, genCad, opts.startOnTonic !== false));
      } catch (e) {
        romans = null;
      }
      if (!romans) continue;
      if (c === 'openModal') {
        const d = dominantOf(key, 'triad');
        const alt = romanIn(mod12(key.tonic + 10), key.mode === 'locrian' ? 'min' : (key.mode === 'phrygianDominant' ? 'min' : 'min'), key);
        const r1 = romanIn(d[0], d[1], key);
        const prevR = romans[n - 2];
        romans[n - 1] = prevR === r1 ? alt : r1;
        if (romans[n - 1] === prevR) continue;
      }
      let sc = progScore(romans, key);
      if (opts.prev) {
        const first = chordObj(romans[0], key);
        if (!joinOk(opts.prev, first)) sc -= 6;
      }
      // No identical neighbours (generateProgression guarantees it, the patch above might not).
      for (let i = 1; i < romans.length; i++) if (romans[i] === romans[i - 1]) sc -= 10;
      sc += rng.float(0, 0.3);
      if (sc > bestScore) { bestScore = sc; best = romans; }
      if (sc >= 0 && tries >= 2) break;
    }
    return best || T.generateProgression(rng, progOpts(ctx, key, n, 'none', true));
  }

  // Variety / functional quality of a progression (0 = fine, negative = worse).
  function progScore(romans, key) {
    const n = romans.length;
    let sc = 0;
    const distinct = new Set(romans.map((r) => r.replace(/(maj7|maj9|7|9|6|add9|ø7|°7)$/, ''))).size;
    const want = Math.min(n, 3 + Math.floor(n / 4));
    if (distinct < want) sc -= 1.5 * (want - distinct);
    for (let i = 0; i + 3 < n; i++) if (romans[i] === romans[i + 2] && romans[i + 1] === romans[i + 3]) sc -= 2;
    for (let i = 0; i + 5 < n; i++) if (romans[i] === romans[i + 3] && romans[i + 1] === romans[i + 4] && romans[i + 2] === romans[i + 5]) sc -= 2;
    let tonics = 0;
    for (let i = 1; i < n - 1; i++) {
      try { if (mod12(chordObj(romans[i], key).root - key.tonic) === 0) tonics++; } catch (e) { /* ignore */ }
    }
    if (n >= 5 && tonics > (n - 2) / 3) sc -= 1.5 * (tonics - (n - 2) / 3);
    return sc;
  }

  // Harmonic-rhythm slots for a phrase of `bars` bars. Each slot {bar, off, dur}.
  function slotPlan(rng, ctx, bars, cad, hrOverride) {
    const M = ctx.M;
    const hr = hrOverride || ctx.SD.hr;
    const splitAt = M.key === '3/4' ? 96 : M.half;
    const slots = [];
    for (let b = 0; b < bars; b++) {
      const isLast = b === bars - 1;
      const isPen = b === bars - 2;
      if (isLast) { slots.push({ bar: b, off: 0, dur: M.bar }); continue; }
      const cadential = cad === 'final' || cad === 'authentic' || cad === 'plagal' || cad === 'modal';
      if (isPen && cadential && rng.chance(hr.cadSplit)) {
        slots.push({ bar: b, off: 0, dur: splitAt }, { bar: b, off: splitAt, dur: M.bar - splitAt });
        continue;
      }
      if (!isPen && rng.chance(hr.split)) {
        slots.push({ bar: b, off: 0, dur: splitAt }, { bar: b, off: splitAt, dur: M.bar - splitAt });
        continue;
      }
      if (b % 2 === 0 && b + 1 < bars - 2 && rng.chance(hr.merge)) {
        slots.push({ bar: b, off: 0, dur: 2 * M.bar });
        b++;
        continue;
      }
      slots.push({ bar: b, off: 0, dur: M.bar });
    }
    return slots;
  }

  function genPhrase(rng, ctx, key, bars, cad, opts) {
    opts = opts || {};
    const slots = slotPlan(rng, ctx, bars, cad, opts.hr);
    const romans = progression(rng, ctx, key, slots.length, cad, opts);
    slots.forEach((s, i) => { s.roman = romans[i]; });
    return slots;
  }

  function shiftSlots(slots, dBar) { return slots.map((s) => ({ bar: s.bar + dBar, off: s.off, dur: s.dur, roman: s.roman })); }

  // Consequent phrase: restates the antecedent's opening and ends with a full cadence.
  function consequentOf(rng, ctx, key, ante, bars, cad) {
    const M = ctx.M;
    const keep = ante.filter((s) => s.bar < bars - 2);
    const out = keep.map((s) => ({ bar: s.bar, off: s.off, dur: s.dur, roman: s.roman }));
    const c = resolveCadence(rng, ctx, key, cad);
    let pair;
    try { pair = T.generateProgression(rng, progOpts(ctx, key, 2, c === 'openModal' ? 'modal' : c, true)); } catch (e) { pair = ['V', 'I']; }
    const pen = pair[0], fin = pair[1];
    const prevRoman = out.length ? out[out.length - 1].roman : null;
    const antePen = ante.find((s) => s.bar === bars - 2);
    const splitAt = M.key === '3/4' ? 96 : M.half;
    let x = antePen ? antePen.roman : null;
    let xc = null;
    try { xc = x ? chordObj(x, key) : null; } catch (e) { xc = null; }
    if (x && xc && xc.func !== 'D' && x !== pen && x !== prevRoman && x !== fin) {
      out.push({ bar: bars - 2, off: 0, dur: splitAt, roman: x }, { bar: bars - 2, off: splitAt, dur: M.bar - splitAt, roman: pen });
    } else if (pen !== prevRoman) {
      out.push({ bar: bars - 2, off: 0, dur: M.bar, roman: pen });
    } else {
      // Avoid repeating the previous chord: insert a predominant first.
      const pd = romanIn(mod12(key.tonic + 5), T.diatonicChord(key.tonic, key.mode, 3).quality === 'dim' ? 'maj' : T.diatonicChord(key.tonic, key.mode, 3).quality, key);
      out.push({ bar: bars - 2, off: 0, dur: splitAt, roman: pd === prevRoman ? pen : pd }, { bar: bars - 2, off: splitAt, dur: M.bar - splitAt, roman: pen });
      if (pd === prevRoman) out.splice(out.length - 2, 1, { bar: bars - 2, off: 0, dur: M.bar, roman: pen }), out.pop();
    }
    out.push({ bar: bars - 1, off: 0, dur: M.bar, roman: fin });
    // de-duplicate neighbours created by the restatement
    for (let i = out.length - 1; i > 0; i--) {
      if (out[i].roman === out[i - 1].roman) { out[i - 1].dur += out[i].dur; out.splice(i, 1); }
    }
    return out;
  }

  // Theme harmony: {bars, slots, phrases:[{start,bars,cad}], form}
  function planThemeHarmony(rng, ctx, name, bars, key) {
    const M = ctx.M;
    const modulated = key.tonic !== ctx.home.tonic || key.mode !== ctx.home.mode;
    const phrases = [];
    let slots = [];
    let form = 'period';
    if (name === 'intro') {
      if (bars === 1) {
        const d = dominantOf(key, 'triad');
        slots = [{ bar: 0, off: 0, dur: M.half, roman: progression(rng, ctx, key, 1, 'final')[0] },
          { bar: 0, off: M.half, dur: M.bar - M.half, roman: romanIn(d[0], d[1], key) }];
      } else if (bars === 2) {
        slots = genPhrase(rng, ctx, key, 2, 'half', { hr: { split: 0.3, merge: 0, cadSplit: 0 } });
      } else {
        slots = genPhrase(rng, ctx, key, bars, 'half', { hr: { split: 0, merge: 0.5, cadSplit: 0 } });
      }
      phrases.push({ start: 0, bars, cad: 'half' });
      form = 'intro';
    } else if (name === 'outro') {
      // Final cadence; the last chord is held for the last bar(s).
      const hold = bars >= 3 ? 2 : 1;
      const cadBars = bars - hold + 1;
      let s = cadBars >= 2 ? genPhrase(rng, ctx, key, cadBars, 'final', { hr: { split: 0.2, merge: 0, cadSplit: 0.6 } })
        : [{ bar: 0, off: 0, dur: M.bar, roman: progression(rng, ctx, key, 1, 'final')[0] }];
      if (cadBars < 2) {
        const d = dominantOf(key, 'strong');
        s = [{ bar: 0, off: 0, dur: M.half, roman: romanIn(d[0], d[1], key) }, { bar: 0, off: M.half, dur: M.bar - M.half, roman: s[0].roman }];
      }
      const last = s[s.length - 1];
      last.dur += (hold - 1) * M.bar;
      slots = s;
      phrases.push({ start: 0, bars, cad: 'final' });
      form = 'outro';
    } else if (name === 'breakdown') {
      // Two-chord vamp, one chord per two bars, ending on the dominant.
      const vamp = genPhrase(rng, ctx, key, Math.max(2, bars / 2), 'half', { hr: { split: 0, merge: 0, cadSplit: 0 } });
      slots = vamp.map((s) => ({ bar: s.bar * 2, off: 0, dur: 2 * M.bar, roman: s.roman }));
      phrases.push({ start: 0, bars, cad: 'half' });
      form = 'vamp';
    } else if (name === 'A') {
      form = rng.chance(bars === 16 ? 0.5 : 0.55) ? 'period' : 'sentence';
      if (bars === 4) {
        slots = genPhrase(rng, ctx, key, 4, 'final');
        phrases.push({ start: 0, bars: 4, cad: 'final' });
        form = 'sentence';
      } else if (bars === 8) {
        if (form === 'period') {
          const ante = genPhrase(rng, ctx, key, 4, 'half');
          const cons = consequentOf(rng, ctx, key, ante, 4, 'final');
          slots = ante.concat(shiftSlots(cons, 4));
          phrases.push({ start: 0, bars: 4, cad: 'half' }, { start: 4, bars: 4, cad: 'final' });
        } else {
          slots = genPhrase(rng, ctx, key, 8, 'final');
          phrases.push({ start: 0, bars: 8, cad: 'final' });
        }
      } else {
        // 16 bars: 8-bar antecedent (ends on a half cadence) + 8-bar consequent restating bars 1-4.
        let ante;
        if (form === 'period') {
          const a1 = genPhrase(rng, ctx, key, 4, rng.chance(0.5) ? 'half' : 'none');
          const a2 = genPhrase(rng, ctx, key, 4, 'half', { startOnTonic: false, prev: chordObj(a1[a1.length - 1].roman, key) });
          ante = a1.concat(shiftSlots(a2, 4));
        } else {
          ante = genPhrase(rng, ctx, key, 8, 'half');
        }
        const firstHalf = ante.filter((s) => s.bar < 4).map((s) => ({ bar: s.bar, off: s.off, dur: s.dur, roman: s.roman }));
        const lastFirst = chordObj(firstHalf[firstHalf.length - 1].roman, key);
        const tail = genPhrase(rng, ctx, key, 4, 'final', { startOnTonic: false, prev: lastFirst });
        const cons = firstHalf.concat(shiftSlots(tail, 4));
        slots = ante.concat(shiftSlots(cons, 8));
        phrases.push({ start: 0, bars: 8, cad: 'half' }, { start: 8, bars: 8, cad: 'final' });
      }
    } else {
      // B, C, bridge: contrasting; may sit in another key; ends open (half) unless it modulated.
      form = rng.chance(0.5) ? 'period' : 'sentence';
      const midCad = modulated ? 'authentic' : rng.weighted([['deceptive', 2], ['half', 1.5], ['plagal', 1], ['authentic', 0.7]]);
      const endCad = modulated ? 'final' : 'half';
      const startTonic = modulated ? true : rng.chance(0.3);
      if (bars <= 8) {
        const h = bars / 2;
        if (bars === 4) {
          slots = genPhrase(rng, ctx, key, 4, endCad, { startOnTonic: startTonic });
          phrases.push({ start: 0, bars: 4, cad: endCad });
        } else {
          const p1 = genPhrase(rng, ctx, key, h, midCad, { startOnTonic: startTonic });
          const p2 = genPhrase(rng, ctx, key, h, endCad, { startOnTonic: false, prev: chordObj(p1[p1.length - 1].roman, key) });
          slots = p1.concat(shiftSlots(p2, h));
          phrases.push({ start: 0, bars: h, cad: midCad }, { start: h, bars: h, cad: endCad });
        }
      } else {
        const p1 = genPhrase(rng, ctx, key, 8, midCad, { startOnTonic: startTonic });
        const p2 = genPhrase(rng, ctx, key, 8, endCad, { startOnTonic: false, prev: chordObj(p1[p1.length - 1].roman, key) });
        slots = p1.concat(shiftSlots(p2, 8));
        phrases.push({ start: 0, bars: 8, cad: midCad }, { start: 8, bars: 8, cad: endCad });
      }
    }
    return { name, bars, slots, phrases, form };
  }

  // Absolute chord list for a section from its theme harmony.
  function instantiateChords(ctx, sec, th) {
    const key = { tonic: sec.tonic, mode: sec.mode };
    const M = ctx.M;
    return th.slots.map((s) => {
      const c = chordObj(s.roman, key);
      return { startTick: sec.startTick + s.bar * M.bar + s.off, durTicks: s.dur, chord: c };
    });
  }

  function setChord(slot, roman, key) { slot.chord = chordObj(roman, key); }

  // Roman of the dominant chord `d` ([root, quality]) of target key `tkey`, spelled in `key`: a plain
  // numeral when the target is key's own tonic, else a secondary dominant (V7/ii, V/V, V7/bVII ...).
  function secondaryRoman(d, tkey, key) {
    const plain = romanIn(d[0], d[1], key);
    if (tkey.tonic === key.tonic || mod12(d[0] - tkey.tonic) !== 7) return plain;
    const tq = T.diatonicChord(tkey.tonic, tkey.mode, 0).quality;
    const target = romanIn(tkey.tonic, tq === 'dim' ? 'min' : tq, key);
    const form = d[1] === 'dom7' ? 'V7' : 'V';
    const roman = form + '/' + target;
    try {
      const c = chordObj(roman, key);
      if (c.root === mod12(d[0]) && c.quality === d[1]) return roman;
    } catch (e) { /* fall back to the plain numeral */ }
    return plain;
  }

  // Join section `cur` to the section that follows it musically (`tgt`): turnarounds and modulations.
  function connectSections(ctx, cur, tgt) {
    if (!tgt || !cur.chords.length) return;
    const M = ctx.M;
    const key = { tonic: cur.tonic, mode: cur.mode };
    const tkey = { tonic: tgt.tonic, mode: tgt.mode };
    const chords = cur.chords;
    const last = chords[chords.length - 1];
    const tFirst = tgt.chords[0] ? tgt.chords[0].chord : null;
    const sameKey = key.tonic === tkey.tonic && key.mode === tkey.mode;
    const lastBarStart = cur.startTick + cur.lengthTicks - M.bar;
    const splitAt = M.key === '3/4' ? 96 : M.half;
    const tgtIsTonic = tFirst && mod12(tFirst.root - tkey.tonic) === 0;
    const isReturn = tgt.tonic === ctx.home.tonic && tgt.mode === ctx.home.mode && !sameKey && tgt.name !== 'outro';
    const toLift = tgt.relation === 'stepUp' && !sameKey;
    const needDominant = !sameKey && (isReturn || toLift || (tFirst && !isDiatonic(tFirst, key)));
    if (sameKey) {
      const lastIsTonic = mod12(last.chord.root - key.tonic) === 0;
      if (lastIsTonic && tgtIsTonic && last.startTick <= lastBarStart && cur.name !== 'outro') {
        // turnaround: I (first half of the last bar) -> V(7) of the target (second half)
        const d = dominantOf(tkey, ctx.turnFlavor);
        const roman = secondaryRoman(d, tkey, key);
        const keepDur = lastBarStart + splitAt - last.startTick;
        const v = { startTick: lastBarStart + splitAt, durTicks: M.bar - splitAt, chord: chordObj(roman, key), turn: true };
        last.durTicks = keepDur;
        chords.push(v);
        cur.turnaround = true;
      }
      return;
    }
    if (!needDominant) return;
    // Modulating join: [approach] [dominant of the target key] in the last bar(s), spelled in cur's key.
    const d = dominantOf(tkey, 'strong');
    const dom = chordObj(secondaryRoman(d, tkey, key), key);
    // approach candidates: V/V of target, ii of target, IV of target (diatonic in cur preferred), else V7/V
    const cands = [[mod12(d[0] + 7), 'maj'], [mod12(tkey.tonic + 2), 'min'], [mod12(tkey.tonic + 5), 'maj'], [mod12(tkey.tonic + 5), 'min']];
    let appr = null;
    for (const c of cands) {
      const ch = chordObj(romanIn(c[0], c[1], key), key);
      if (isDiatonic(ch, key) && !T.sameChord(ch, dom)) { appr = ch; break; }
    }
    if (!appr) appr = chordObj(romanIn(mod12(d[0] + 7), 'dom7', key), key);
    if (last.startTick < lastBarStart) {
      // the last chord spans more than the last bar (merged slot): cut it
      const cut = { startTick: lastBarStart, durTicks: last.startTick + last.durTicks - lastBarStart, chord: last.chord };
      last.durTicks = lastBarStart - last.startTick;
      chords.push(cut);
    }
    const L = chords[chords.length - 1];
    const P = chords.length > 1 ? chords[chords.length - 2] : null;
    if (P && T.sameChord(P.chord, appr)) {
      L.chord = dom;
    } else {
      L.durTicks = splitAt;
      L.chord = appr;
      chords.push({ startTick: lastBarStart + splitAt, durTicks: M.bar - splitAt, chord: dom, turn: true });
    }
    // merge identical neighbours
    for (let i = chords.length - 1; i > 0; i--) {
      if (T.sameChord(chords[i].chord, chords[i - 1].chord) && chords[i].chord.roman === chords[i - 1].chord.roman) {
        chords[i - 1].durTicks += chords[i].durTicks;
        chords.splice(i, 1);
      }
    }
    cur.turnaround = true;
  }

  function chordAt(sec, tick) {
    const cs = sec.chords;
    let lo = 0, hi = cs.length - 1, ans = 0;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (cs[m].startTick <= tick) { ans = m; lo = m + 1; } else hi = m - 1;
    }
    return cs[ans];
  }
  function chordIndexAt(sec, tick) {
    const cs = sec.chords;
    for (let i = cs.length - 1; i >= 0; i--) if (cs[i].startTick <= tick) return i;
    return 0;
  }

  // =============================================================================================
  // 7. Melody engine
  // =============================================================================================
  function pickCell(rng, ctx, type, density) {
    const list = CELLS[ctx.M.key][type];
    const bonus = ctx.SD.cellBonus || {};
    const pairs = list.map((c, i) => {
      let w = Math.exp(-Math.pow(c[1] - density, 2) / 1.1);
      for (const tag of ['d', 's', 'p']) if (c[2].indexOf(tag) >= 0) w *= bonus[tag] || 1;
      if (type === 'cad' || type === 'fin') {
        w = 1;
        if (c[2] === 'x') w = ctx.styleId === 'battle' || ctx.styleId === 'boss' ? 0.8 : 0.05;
        if (c[2] === 'k') w = 0.8;
      }
      return [i, w];
    });
    return list[rng.weighted(pairs)][0];
  }

  // Melodic gestures: lists of scale-step intervals of length k.
  function gesture(rng, name, k) {
    const out = [];
    const fill = (v) => { while (out.length < k) out.push(v); };
    switch (name) {
      case 'runUp': fill(1); break;
      case 'runDown': fill(-1); break;
      case 'arpUp': { const a = [2, 2, 3, 2, 2]; for (let i = 0; i < k; i++) out.push(i < 3 ? a[i] : -1); break; }
      case 'arpDown': { const a = [-2, -2, -3]; for (let i = 0; i < k; i++) out.push(i < 3 ? a[i] : 1); break; }
      case 'leapUp': out.push(rng.weighted([[3, 3], [4, 3], [5, 1.5], [7, 0.4]])); fill(-1); break;
      case 'leapDown': out.push(-rng.weighted([[3, 3], [4, 2]])); fill(1); break;
      case 'turnUp': { const a = [1, -1, -1, 1, 2]; for (let i = 0; i < k; i++) out.push(a[i % a.length]); break; }
      case 'turnDown': { const a = [-1, 1, 1, -1, -2]; for (let i = 0; i < k; i++) out.push(a[i % a.length]); break; }
      case 'repeat': for (let i = 0; i < k; i++) out.push(i < 2 ? 0 : rng.pick([1, -1])); break;
      case 'skipUp': for (let i = 0; i < k; i++) out.push(i % 2 === 0 ? 2 : -1); break;
      case 'skipDown': for (let i = 0; i < k; i++) out.push(i % 2 === 0 ? -2 : 1); break;
      case 'neighbor': for (let i = 0; i < k; i++) out.push(i % 2 === 0 ? 1 : -1); break;
      default: fill(rng.pick([1, -1]));
    }
    return out.slice(0, k);
  }

  const SHAPE_GESTURES = {
    arch: [[['runUp', 2], ['arpUp', 2], ['skipUp', 1], ['leapUp', 1]], [['runDown', 3], ['arpDown', 1], ['turnDown', 1]]],
    leap: [[['leapUp', 1]], [['runDown', 2], ['turnDown', 1]]],
    descent: [[['runDown', 2], ['skipDown', 1.5], ['arpDown', 1]], [['turnUp', 1], ['runUp', 1], ['leapUp', 1]]],
    wave: [[['skipUp', 2], ['turnUp', 1]], [['skipDown', 1], ['runDown', 2]]],
    repeat: [[['repeat', 1]], [['runUp', 1], ['runDown', 1], ['arpUp', 1], ['leapDown', 1]]],
    climb: [[['runUp', 2], ['skipUp', 2]], [['leapDown', 2], ['arpDown', 1]]],
    arpUp: [[['arpUp', 1]], [['runDown', 2], ['turnDown', 1]]],
    neighbor: [[['turnUp', 1], ['turnDown', 1]], [['leapUp', 1], ['arpDown', 1], ['runDown', 1]]],
  };

  function contour(rng, n, shape) {
    const k = n - 1;
    if (k <= 0) return [0];
    const g = SHAPE_GESTURES[shape] || SHAPE_GESTURES.arch;
    const k1 = Math.max(1, Math.min(k, Math.round(k * rng.float(0.4, 0.65))));
    const iv = gesture(rng, rng.weighted(g[0]), k1).concat(gesture(rng, rng.weighted(g[1]), k - k1));
    const o = [0];
    let cur = 0;
    for (const s of iv) { cur += s; o.push(cur); }
    return o;
  }

  // Heuristic quality of a motif contour (higher is better): range, direction changes, one
  // characteristic leap, few repeated notes, no a-b-a-b oscillation.
  function motifScore(o, rng) {
    const n = o.length;
    let mn = 99, mx = -99, rep = 0, leaps = 0, big = 0, turns = 0, osc = 0, steps = 0;
    for (let i = 0; i < n; i++) { mn = Math.min(mn, o[i]); mx = Math.max(mx, o[i]); }
    for (let i = 1; i < n; i++) {
      const d = o[i] - o[i - 1];
      if (d === 0) rep++;
      if (Math.abs(d) === 1) steps++;
      if (Math.abs(d) >= 3) leaps++;
      if (Math.abs(d) >= 5) big++;
      if (i >= 2 && sign(d) !== 0 && sign(o[i - 1] - o[i - 2]) !== 0 && sign(d) !== sign(o[i - 1] - o[i - 2])) turns++;
      if (i >= 3 && o[i] === o[i - 2] && o[i - 1] === o[i - 3]) osc++;
    }
    const range = mx - mn;
    let s = 0;
    s -= Math.abs(range - (n >= 6 ? 5.5 : 4)) * 0.8;
    if (range < 3) s -= 3;
    if (range > 8) s -= 2 * (range - 8);
    s -= Math.max(0, rep - Math.max(1, n * 0.25)) * 1.2;
    s -= osc * 1.5;
    s += leaps === 1 ? 1.5 : leaps === 2 ? 0.8 : leaps === 0 ? -0.3 : -0.8 * (leaps - 2);
    s -= big > 1 ? 1.5 : 0;
    s -= Math.abs(turns - Math.min(3, Math.max(1, Math.round(n / 4)))) * 0.6;
    s += steps / Math.max(1, n - 1) * 1.5;
    return s + rng.float(0, 1.2);
  }

  function makeMotif(rng, ctx, density) {
    let best = null;
    for (let tries = 0; tries < 8; tries++) {
      const r1 = pickCell(rng, ctx, 'active', density);
      const seqBar2 = rng.chance(0.3) && r1[0] > 0 && countNotes(r1) >= 3;
      const r2 = seqBar2 ? r1 : pickCell(rng, ctx, 'close', density - 0.5);
      const shape = rng.weighted(ctx.SD.shapes);
      const n1 = countNotes(r1), n2 = countNotes(r2);
      let o1, o2, sc;
      if (seqBar2) {
        o1 = contour(rng, n1, shape);
        const seq = rng.weighted([[-1, 3], [1, 2], [-2, 1], [2, 1]]);
        o2 = o1.map((x) => x + seq);
        sc = motifScore(o1, rng) - 0.5;
      } else {
        const all = contour(rng, n1 + n2, shape);
        o1 = all.slice(0, n1);
        o2 = all.slice(n1);
        sc = motifScore(all, rng);
      }
      if (n1 <= 2) sc -= 2;
      if (!best || sc > best.sc) best = { r1, r2, o1, o2, shape, seqBar2, sc };
    }
    return best;
  }

  function invertMotif(m) {
    return { r1: m.r1, r2: m.r2, o1: m.o1.map((x) => -x), o2: m.o2.map((x) => -x), shape: 'inv', seqBar2: m.seqBar2 };
  }

  // Scale tools for a section key: midi <-> degree index relative to sec.refMidi.
  function scaleTool(key, refMidi) {
    const arr = T.scaleMidisInRange(key.tonic, key.mode, 0, 127);
    let refIdx = arr.indexOf(refMidi);
    if (refIdx < 0) refIdx = arr.indexOf(T.nearestScaleMidi(key.tonic, key.mode, refMidi, 0));
    return {
      arr, refIdx,
      midi(deg) { return arr[clamp(refIdx + deg, 0, arr.length - 1)]; },
      deg(m) {
        let best = 0, bd = 1e9;
        for (let i = 0; i < arr.length; i++) { const d = Math.abs(arr[i] - m); if (d < bd) { bd = d; best = i; } }
        return best - refIdx;
      },
    };
  }

  function barNotes(cell, degs, kind) {
    const ns = cellNotes(cell);
    return ns.map((n, i) => ({ t: n.t, d: n.d, deg: degs[i] !== undefined ? degs[i] : degs[degs.length - 1], kind: kind || 'motif' }));
  }

  function pathDegs(n, from, to) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(Math.round(from + (to - from) * i / n));
    for (let i = 1; i < n; i++) if (out[i] === out[i - 1]) out[i] += (i % 2 ? 1 : -1) * (to >= from ? -1 : 1) * (n > 2 ? 1 : 0);
    return out;
  }

  function nearestDegWithMod(target, mods, lo, hi) {
    let best = null, bd = 1e9;
    for (let d = lo; d <= hi; d++) {
      if (!inArr(mods, mod(d, 7))) continue;
      const dist = Math.abs(d - target);
      if (dist < bd || (dist === bd && d > best)) { bd = dist; best = d; }
    }
    return best === null ? target : best;
  }

  function maxDeg(bars) { let m = -99; for (const b of bars) for (const n of b.notes) m = Math.max(m, n.deg); return m; }
  function lastDeg(bars) {
    for (let i = bars.length - 1; i >= 0; i--) if (bars[i].notes.length) return bars[i].notes[bars[i].notes.length - 1].deg;
    return 0;
  }

  // Cadence bar: goal note on the downbeat (+ optional pickup into the next phrase).
  // Make the last notes of a bar walk by step toward `goal` (the next downbeat).
  function aimEnd(bar, goal) {
    // bend the bar's tail (contour preserved) so that it ends one step away from the goal
    const ns = bar.notes;
    if (!ns.length) return;
    const last = ns[ns.length - 1].deg;
    const side = last >= goal ? 1 : -1;
    const shift = goal + side - last;
    if (!shift) return;
    const k = ns.length - 1;
    if (k <= 0) { ns[0].deg += shift; return; }
    for (let j = 1; j <= k; j++) {
      const n = ns[j];
      n.deg += Math.round(shift * j / k);
      if (n.kind === 'motif' && j >= k - 1) n.kind = 'path';
    }
  }

  function cadenceBar(rng, ctx, prevDeg, goalMods, lo, hi, final, nextDeg, forceGoal) {
    const cell = pickCell(rng, ctx, final ? 'fin' : 'cad', 1);
    let goal = nearestDegWithMod(prevDeg - 0.4, goalMods, lo, hi);
    if (forceGoal !== undefined && forceGoal !== null) goal = forceGoal;
    else if (nextDeg !== undefined) {
      let bc = 1e9;
      for (let d = Math.max(lo, prevDeg - 4); d <= Math.min(hi, prevDeg + 4); d++) {
        if (!inArr(goalMods, mod(d, 7))) continue;
        const c = Math.abs(d - prevDeg) * 0.6 + Math.abs(d - nextDeg) * 0.8 + (d > prevDeg ? 0.3 : 0);
        if (c < bc) { bc = c; goal = d; }
      }
    }
    const ns = cellNotes(cell);
    const notes = ns.map((n, i) => {
      if (i === 0) return { t: n.t, d: n.d, deg: goal, kind: 'goal', goal: final ? 'final' : 'half' };
      const nd = nextDeg !== undefined ? nextDeg : goal;
      return { t: n.t, d: n.d, deg: i === ns.length - 1 ? nd + (nd > goal ? -1 : 1) : goal + (i % 2 ? 1 : -1), kind: 'pickup' };
    });
    return { notes };
  }

  // Path bar: the given cell's notes walk from `from` toward `to` (degree after the bar).
  function pathBar(cell, from, to, kind) {
    const ns = cellNotes(cell);
    const degs = pathDegs(ns.length, from, to);
    return { notes: ns.map((n, i) => ({ t: n.t, d: n.d, deg: degs[i], kind: kind || 'path' })) };
  }

  function seqShift(ctx, key, chordA, chordB) {
    // diatonic distance between chord roots (smallest, |s| <= 3)
    const sc = T.scalePcs(key.tonic, key.mode);
    const ia = sc.indexOf(chordA.root), ib = sc.indexOf(chordB.root);
    if (ia < 0 || ib < 0) return 0;
    let s = mod(ib - ia, 7);
    if (s > 3) s -= 7;
    return s;
  }

  // Build an 8-bar unit (period or sentence). Returns array of 8 bar objects.
  function build8(rng, ctx, U) {
    const { motif, A0, lo, hi, form, endGoal, chords } = U;
    const bars = [];
    const m0 = barNotes(motif.r1, motif.o1.map((x) => A0 + x), 'motif');
    const m1 = barNotes(motif.r2, motif.o2.map((x) => A0 + x), 'motif');
    const HALF_MODS = [1, 4, 6];
    const TONIC_MODS = [0, 2, 4];
    const goalMods = endGoal === 'final' ? [0] : endGoal === 'half' ? HALF_MODS : TONIC_MODS;
    if (form === 'period') {
      bars.push({ notes: m0 }, { notes: m1 });
      // response bar: sequence / inversion of the motif's first bar
      const prevEnd = lastDeg(bars);
      const trs = [['seqUp', 3, 1, false], ['seqUp2', 1.5, 2, false], ['seqDown', 1.5, -1, false], ['inv', 1, 0, true], ['same', 0.7, 0, false]];
      let tr = null, trScore = -1e9;
      for (const t of trs) {
        const oo = t[3] ? motif.o1.map((x) => -x) : motif.o1;
        const start = A0 + t[2] + oo[0];
        const degs = oo.map((x) => A0 + t[2] + x);
        let sc = Math.log(t[1]) - Math.max(0, Math.abs(start - prevEnd) - 2) * 0.9 + rng.float(0, 0.8);
        if (Math.min.apply(null, degs) < lo || Math.max.apply(null, degs) > hi) sc -= 5;
        if (sc > trScore) { trScore = sc; tr = t; }
      }
      const o = tr[3] ? motif.o1.map((x) => -x) : motif.o1.slice();
      const sh = tr[2];
      const resp = barNotes(motif.r1, o.map((x) => A0 + sh + x), 'motif');
      const respBar = { notes: resp };
      let hcGoal = null, hcBest = 1e9;
      for (let d = Math.max(lo, A0 - 3); d <= Math.min(hi, A0 + 3); d++) {
        if (!inArr(HALF_MODS, mod(d, 7))) continue;
        const c = Math.abs(d - A0) + Math.abs(d - lastDeg([respBar])) * 0.7;
        if (c < hcBest) { hcBest = c; hcGoal = d; }
      }
      if (hcGoal !== null && Math.abs(lastDeg([respBar]) - hcGoal) > 2) aimEnd(respBar, hcGoal);
      bars.push(respBar);
      bars.push(cadenceBar(rng, ctx, lastDeg(bars), HALF_MODS, lo, hi, false, A0, hcGoal));
      bars.push({ notes: m0.map((n) => Object.assign({}, n)) }, { notes: m1.map((n) => Object.assign({}, n)) });
      // climax bar
      const peak = Math.min(hi - 1, Math.max(maxDeg(bars) + rng.int(1, 2), A0 + 3));
      let goalGuess = nearestDegWithMod(A0, goalMods, lo, hi);
      if (goalGuess > peak - 2) goalGuess = nearestDegWithMod(peak - 3, goalMods, lo, hi);
      let climax;
      if (rng.chance(0.5)) {
        const mx = Math.max.apply(null, motif.o1);
        const shift = peak - (A0 + mx);
        climax = { notes: barNotes(motif.r1, motif.o1.map((x) => A0 + shift + x), 'motif') };
        // ensure the bar ends descending toward the goal
      } else {
        const cell = rng.chance(0.5) ? motif.r1 : pickCell(rng, ctx, 'active', ctx.density);
        climax = pathBar(cell, peak, goalGuess + 1, 'climax');
      }
      climax.notes.forEach((n) => { n.climax = true; });
      if (Math.abs(lastDeg([climax]) - goalGuess) > 1) aimEnd(climax, goalGuess);
      const cmax = Math.max.apply(null, climax.notes.map((n) => n.deg));
      climax.notes.forEach((n) => { n.climax = n.deg === cmax; });
      bars.push(climax);
      bars.push(cadenceBar(rng, ctx, lastDeg(bars), goalMods, lo, hi, endGoal === 'final', A0, goalGuess));
    } else {
      bars.push({ notes: m0 }, { notes: m1 });
      // repetition as a harmonic sequence following the root motion bar 0 -> bar 2
      let s = chords ? seqShift(ctx, U.key, chords[0], chords[2]) : 0;
      if (A0 + s + Math.max.apply(null, motif.o1.concat(motif.o2)) > hi - 1 || A0 + s + Math.min.apply(null, motif.o1.concat(motif.o2)) < lo + 1) s = s > 0 ? s - 7 : s < 0 ? s + 7 : 0;
      if (Math.abs(s) > 3) s = 0;
      if (s === 0 && (motif.seqBar2 || rng.chance(0.4))) s = rng.pick([1, -1, 2]);
      bars.push({ notes: barNotes(motif.r1, motif.o1.map((x) => A0 + s + x), 'motif') });
      bars.push({ notes: barNotes(motif.r2, motif.o2.map((x) => A0 + s + x), 'motif') });
      // continuation: fragmentation + rising sequence to the climax
      const half = ctx.M.key === '3/4' ? 0 : ctx.M.half;
      const r1n = cellNotes(motif.r1);
      const frag = half ? r1n.filter((n) => n.t < half && n.t + n.d <= half) : [];
      const top = maxDeg(bars);
      const peak = Math.min(hi - 1, top + rng.int(1, 2));
      if (frag.length >= 2 && frag.reduce((a, n) => a + n.d, 0) <= half) {
        const fo = motif.o1.slice(0, frag.length);
        const fmax = Math.max.apply(null, fo);
        // rising sequence of the fragment: by thirds over a static chord, by steps when the harmony moves
        // rising sequence of the fragment whose heads climb through chord tones toward the peak
        const fmin = Math.min.apply(null, fo);
        const fits = (d, bi, t) => !U.chordFn || degFits(U.tool, d, U.chordFn(bi, t), U.key);
        const heads = [];
        let h = Math.max(lo + 1 + (fo[0] - fmin), peak - 6 + (fo[0] - fmax));
        for (let k = 0; k < 4; k++) {
          const bi = 4 + (k >> 1), t = (k & 1) * half;
          let d = k === 0 ? h : heads[k - 1] + 1;
          let guard = 0;
          while (!fits(d, bi, t) && guard++ < 4) d++;
          if (d + (fmax - fo[0]) > hi - 1) d = heads.length ? heads[heads.length - 1] : d - 7;
          heads.push(d);
        }
        for (let b = 0; b < 2; b++) {
          const notes = [];
          for (let k = 0; k < 2; k++) {
            const lvl = heads[b * 2 + k] - fo[0];
            frag.forEach((n, i) => notes.push({ t: k * half + n.t, d: n.d, deg: lvl + fo[i], kind: 'motif', climax: b === 1 && k === 1 }));
          }
          bars.push({ notes });
        }
      } else {
        const mx = Math.max.apply(null, motif.o1);
        bars.push({ notes: barNotes(motif.r1, motif.o1.map((x) => peak - 2 - mx + x), 'motif') });
        const n2 = barNotes(motif.r1, motif.o1.map((x) => peak - mx + x), 'motif');
        n2.forEach((n) => { n.climax = true; });
        bars.push({ notes: n2 });
      }
      let goalGuess = nearestDegWithMod(A0, goalMods, lo, hi);
      if (goalGuess > lastDeg(bars) - 1 || lastDeg(bars) - goalGuess > 7) goalGuess = nearestDegWithMod(lastDeg(bars) - 2, goalMods, lo, hi);
      const cell = pickCell(rng, ctx, rng.chance(0.6) ? 'close' : 'active', ctx.density - 0.3);
      const pb = pathBar(cell, lastDeg(bars) - 1, goalGuess, 'path');
      if (Math.abs(lastDeg([pb]) - goalGuess) > 1) aimEnd(pb, goalGuess);
      bars.push(pb);
      bars.push(cadenceBar(rng, ctx, lastDeg(bars), goalMods, lo, hi, endGoal === 'final', A0, goalGuess));
    }
    return bars;
  }

  function fitBars(bars, lo, hi) {
    for (const b of bars) {
      if (!b.notes.length) continue;
      let mn = 99, mx = -99;
      for (const n of b.notes) { mn = Math.min(mn, n.deg); mx = Math.max(mx, n.deg); }
      if (mn < lo && mx + 7 <= hi) b.notes.forEach((n) => { n.deg += 7; });
      else if (mx > hi && mn - 7 >= lo) b.notes.forEach((n) => { n.deg -= 7; });
      for (const n of b.notes) {
        while (n.deg < lo) n.deg += 7;
        while (n.deg > hi) n.deg -= 7;
      }
    }
    return bars;
  }

  // Theme for a section name: bars of notes with target degrees (relative to the section's refMidi).
  function buildTheme(rng, ctx, name, th, keyInfo, motifIn) {
    const res = buildThemeRaw(rng, ctx, name, th, keyInfo, motifIn);
    fitBars(res.bars, keyInfo.lo, keyInfo.hi + (keyInfo.liftRoom || 0));
    if (keyInfo.chordFn) adjustToHarmony(ctx, res.bars, keyInfo);
    fixLeapsDeg(ctx, res.bars, keyInfo);
    return res;
  }

  // Is degree d (via tool) a chord tone of `chord`, allowing the chromatic alteration the realizer applies?
  function degFits(tool, d, chord, key) {
    const pc = mod12(tool.midi(d));
    if (inArr(chord.pcs, pc)) return true;
    const sc = T.scalePcs(key.tonic, key.mode);
    for (const x of chord.pcs) if (!inArr(sc, x) && (mod12(x - pc) === 1 || mod12(pc - x) === 1)) return true;
    return false;
  }

  function isStrongPos(ctx, t, d) { return inArr(ctx.M.strong, t % ctx.M.bar) || d >= ctx.M.beat * 1.5; }

  function chooseAnchor(rng, motif, keyInfo) {
    const { lo, hi, center, firstChord, tool } = keyInfo;
    const all = motif.o1.concat(motif.o2);
    const mn = Math.min.apply(null, all), mx = Math.max.apply(null, all);
    let A0 = 0, bestS = 1e9;
    for (let d = lo; d <= hi; d++) {
      const pc = mod12(tool.midi(d));
      if (!inArr(firstChord.pcs, pc)) continue;
      let s = Math.abs(d + (mn + mx) / 2 - center);
      if (d + mn < lo + 1) s += 3 * (lo + 1 - d - mn);
      if (d + mx > hi - 3) s += 3 * (d + mx - hi + 3);
      if (pc === firstChord.root) s += 0.6;
      s += rng.float(0, 0.8);
      if (s < bestS) { bestS = s; A0 = d; }
    }
    return A0;
  }

  // Harmonic fit of the motif's two bars against the theme's first two bars of chords.
  function motifFit(ctx, motif, A0, keyInfo) {
    let pen = 0;
    const bars = [[motif.r1, motif.o1], [motif.r2, motif.o2]];
    bars.forEach((b, bi) => {
      cellNotes(b[0]).forEach((n, i) => {
        const ch = keyInfo.chordFn(bi, n.t);
        if (!ch) return;
        const ok = degFits(keyInfo.tool, A0 + b[1][i], ch, keyInfo.key);
        if (ok) return;
        if (isStrongPos(ctx, n.t, n.d)) pen += 2.5;
        else if (n.t % ctx.M.beat === 0) pen += 0.8;
      });
    });
    return -pen;
  }

  // Move strong-position notes of the theme to the nearest chord tone (degree level), keeping the contour.
  function adjustToHarmony(ctx, bars, keyInfo) {
    const flat = [];
    bars.forEach((b, bi) => b.notes.forEach((n) => flat.push({ n, bi })));
    for (let i = 0; i < flat.length; i++) {
      const { n, bi } = flat[i];
      if (!isStrongPos(ctx, n.t, n.d) && !n.goal) continue;
      const ch = keyInfo.chordFn(bi, n.t);
      if (!ch || degFits(keyInfo.tool, n.deg, ch, keyInfo.key)) continue;
      const prev = i > 0 ? flat[i - 1].n.deg : null, next = i + 1 < flat.length ? flat[i + 1].n.deg : null;
      let best = n.deg, bc = 1e9;
      for (const dd of [1, -1, 2, -2]) {
        const d = n.deg + dd;
        if (d < keyInfo.lo || d > keyInfo.hi || !degFits(keyInfo.tool, d, ch, keyInfo.key)) continue;
        let c = Math.abs(dd) * 2;
        if (prev !== null) { if (d === prev) c += 1.5; if (sign(d - prev) !== sign(n.deg - prev) && n.deg !== prev) c += 1; }
        if (next !== null) { if (d === next) c += 1.2; if (sign(next - d) !== sign(next - n.deg) && next !== n.deg) c += 0.8; }
        if (c < bc) { bc = c; best = d; }
      }
      n.deg = best;
    }
  }

  // Gap-fill at the degree level: after a leap (>= a 4th) the melody turns back by step.
  function fixLeapsDeg(ctx, bars, keyInfo) {
    const flat = [];
    bars.forEach((b, bi) => b.notes.forEach((n) => flat.push({ n, bi })));
    const fits = (d, x) => !keyInfo.chordFn || degFits(keyInfo.tool, d, keyInfo.chordFn(x.bi, x.n.t), keyInfo.key);
    for (let i = 1; i + 1 < flat.length; i++) {
      const A = flat[i - 1], B = flat[i], Cc = flat[i + 1];
      const a = A.n.deg, b = B.n.deg, c = Cc.n.deg;
      if (Math.abs(b - a) < 3) continue;
      const dir = sign(b - a);
      if (sign(c - b) === -dir && Math.abs(c - b) === 1) continue;
      if (Cc.n.goal) continue;
      const cStrong = isStrongPos(ctx, Cc.n.t, Cc.n.d), bStrong = isStrongPos(ctx, B.n.t, B.n.d);
      const cNew = b - dir;
      if (!cStrong || fits(cNew, Cc)) { Cc.n.deg = cNew; continue; }
      // move the landing note so that the (chord-tone) next note is a step back
      const bNew = c + dir;
      if (!bStrong && Math.abs(bNew - a) >= 2 && sign(bNew - a) === dir && !B.n.goal) B.n.deg = bNew;
    }
  }

  function buildThemeRaw(rng, ctx, name, th, keyInfo, motifIn) {
    const bars = th.bars;
    const { lo, hi, chordsByBar, key } = keyInfo;
    const density = ctx.density + (name === 'A' ? 0 : (ctx.density > 2.6 ? -0.7 : 0.6));
    let motif = null, A0 = 0, bestScore = -1e9;
    for (let k = 0; k < (motifIn ? 1 : 5); k++) {
      const m = motifIn || makeMotif(rng, ctx, density);
      const a = chooseAnchor(rng, m, keyInfo);
      const sc = (m.sc || 0) + motifFit(ctx, m, a, keyInfo);
      if (sc > bestScore) { bestScore = sc; motif = m; A0 = a; }
    }
    const out = [];
    const endCad = th.phrases[th.phrases.length - 1].cad;
    const endGoal = endCad === 'final' || endCad === 'authentic' || endCad === 'plagal' ? 'final' : endCad === 'half' ? 'half' : 'open';
    const U = { motif, A0, lo, hi, key, chords: chordsByBar, chordFn: keyInfo.chordFn, tool: keyInfo.tool };
    if (bars >= 16) {
      const f = th.form === 'period' ? 'period' : 'sentence';
      const h1 = build8(rng, ctx, Object.assign({}, U, { form: f, endGoal: 'half' }));
      const h2a = h1.slice(0, 4).map((b) => ({ notes: b.notes.map((n) => Object.assign({}, n)) }));
      const cf = keyInfo.chordFn;
      const h2 = build8(rng, ctx, Object.assign({}, U, { form: 'sentence', endGoal, chords: chordsByBar ? chordsByBar.slice(8) : null, chordFn: cf ? (bi, t) => cf(bi + 8, t) : null }));
      return { motif, A0, bars: h1.concat(h2a, h2.slice(4)) };
    }
    if (bars >= 8) return { motif, A0, bars: build8(rng, ctx, Object.assign({}, U, { form: th.form === 'period' ? 'period' : 'sentence', endGoal })) };
    // 4-bar themes
    const m0 = barNotes(motif.r1, motif.o1.map((x) => A0 + x));
    const m1 = barNotes(motif.r2, motif.o2.map((x) => A0 + x));
    const b2 = barNotes(motif.r1, motif.o1.map((x) => A0 + 1 + x));
    const res = [{ notes: m0 }, { notes: m1 }, { notes: b2 }];
    res.push(cadenceBar(rng, ctx, lastDeg(res), endGoal === 'final' ? [0] : [1, 4, 6], lo, hi, endGoal === 'final'));
    return { motif, A0, bars: res };
  }

  // Outro melody: motif head + descent to the tonic, held.
  function buildOutroTheme(rng, ctx, bars, motif, A0, lo, hi, finalBar) {
    const out = [];
    if (finalBar === undefined) finalBar = bars - 1;
    if (finalBar >= 2) out.push({ notes: barNotes(motif.r1, motif.o1.map((x) => A0 + x), 'motif') });
    while (out.length < finalBar) {
      const prev = out.length ? lastDeg(out) : A0 + 2;
      const goal = nearestDegWithMod(prev - 2, [0], lo, hi);
      out.push(pathBar(pickCell(rng, ctx, 'close', 1.6), prev, goal, 'path'));
    }
    const prev = out.length ? lastDeg(out) : A0 + 1;
    const goal = nearestDegWithMod(prev - 0.4, [0], lo, hi);
    out.push({ notes: [{ t: 0, d: ctx.M.bar, deg: goal, kind: 'goal', goal: 'final' }] });
    while (out.length < bars) out.push({ notes: [] }); // the final note rings through the held tonic
    return { bars: out };
  }

  // Ornamented copy of a theme (used for repeats).
  function varyTheme(rng, theme, amount, ctx) {
    const out = { motif: theme.motif, A0: theme.A0, bars: theme.bars.map((b) => ({ notes: b.notes.map((n) => Object.assign({}, n)) })) };
    const nb = out.bars.length;
    const n = Math.max(1, Math.round(amount * nb / 4));
    const candidates = [];
    for (let i = 2; i < nb; i++) {
      const b = out.bars[i];
      if (b.notes.some((x) => x.goal)) continue;
      candidates.push(i);
    }
    const chosen = rng.shuffle(candidates).slice(0, n);
    for (const bi of chosen) {
      const b = out.bars[bi];
      const notes = [];
      for (let k = 0; k < b.notes.length; k++) {
        const x = b.notes[k];
        const nx = b.notes[k + 1];
        if (x.d >= 48 && x.d % 2 === 0 && nx && rng.chance(0.6)) {
          const dd = nx.deg - x.deg;
          const mid = Math.abs(dd) === 2 ? x.deg + sign(dd) : x.deg + (rng.chance(0.5) ? 1 : -1);
          const d1 = x.d >= 96 ? x.d - 24 : x.d / 2;
          notes.push(Object.assign({}, x, { d: d1, ornament: false }), Object.assign({}, x, { t: x.t + d1, d: x.d - d1, deg: Math.abs(dd) === 2 || Math.abs(dd) === 0 ? mid : x.deg, kind: 'orn' }));
        } else notes.push(x);
      }
      b.notes = notes;
    }
    void ctx;
    return out;
  }

  // ---- realization: second-order Viterbi over candidate pitches -------------------------------
  function viterbi(cands, pairCost, tripleCost) {
    const N = cands.length;
    if (!N) return [];
    if (N === 1) {
      let b = 0;
      for (let k = 1; k < cands[0].length; k++) if (cands[0][k].u < cands[0][b].u) b = k;
      return [b];
    }
    const n0 = cands[0].length, n1 = cands[1].length;
    let cost = new Float64Array(n0 * n1);
    for (let j = 0; j < n0; j++) for (let k = 0; k < n1; k++) cost[j * n1 + k] = cands[0][j].u + cands[1][k].u + pairCost(1, cands[0][j], cands[1][k]);
    const back = new Array(N);
    for (let i = 2; i < N; i++) {
      const na = cands[i - 2].length, nb = cands[i - 1].length, nc = cands[i].length;
      const nCost = new Float64Array(nb * nc).fill(Infinity);
      const bk = new Int16Array(nb * nc);
      for (let k = 0; k < nb; k++) {
        const b = cands[i - 1][k];
        for (let l = 0; l < nc; l++) {
          const c = cands[i][l];
          const base = pairCost(i, b, c) + c.u;
          let best = Infinity, arg = 0;
          for (let j = 0; j < na; j++) {
            const v = cost[j * nb + k];
            if (v === Infinity) continue;
            const t = v + tripleCost(i, cands[i - 2][j], b, c);
            if (t < best) { best = t; arg = j; }
          }
          nCost[k * nc + l] = best + base;
          bk[k * nc + l] = arg;
        }
      }
      back[i] = bk;
      cost = nCost;
    }
    const nb = cands[N - 2].length, nc = cands[N - 1].length;
    let bi = 0;
    for (let s = 1; s < nb * nc; s++) if (cost[s] < cost[bi]) bi = s;
    const path = new Array(N);
    path[N - 2] = Math.floor(bi / nc); path[N - 1] = bi % nc;
    for (let i = N - 1; i >= 2; i--) {
      const ncI = cands[i].length;
      path[i - 2] = back[i][path[i - 1] * ncI + path[i]];
    }
    return path;
  }

  function intervalCost(iv) {
    const a = Math.abs(iv);
    if (a === 0) return 0.9;
    if (a <= 2) return 0;
    if (a <= 4) return 0.45;
    if (a === 5) return 1.2;
    if (a === 6) return 9;
    if (a === 7) return 1.8;
    if (a <= 9) return 2.8;
    if (a <= 11) return 8;
    if (a === 12) return 3.2;
    return 25;
  }

  // Chord used for a melody note: anticipations (off-beat notes mostly sounding over the next chord) use the next chord.
  function noteChord(sec, tick, dur, M) {
    const i = chordIndexAt(sec, tick);
    const c = sec.chords[i];
    const nx = sec.chords[i + 1];
    if (nx && (tick % M.beat) !== 0 && tick + dur > nx.startTick && (tick + dur - nx.startTick) * 2 > dur) return nx;
    return c;
  }

  function isStrong(tick, secStart, M) { return ((tick - secStart) % M.beat) === 0; }

  // Candidate pitches for a note: scale tones (altered to the chord's chromatic tones) and chord tones near the target.
  function candidatesFor(target, chord, key, lo, hi, opts) {
    const sc = T.scalePcs(key.tonic, key.mode);
    const cp = chord.pcs;
    const chromatic = cp.filter((p) => !inArr(sc, p));
    const out = [];
    const span = opts.span || 5;
    for (let m = Math.max(lo, target - span); m <= Math.min(hi, target + span); m++) {
      const pc = mod12(m);
      const isChord = inArr(cp, pc);
      let inScale = inArr(sc, pc);
      if (inScale && !isChord) {
        // altered by the chord's chromatic tones (e.g. raised leading tone over V in minor)
        let clash = false;
        for (const x of chromatic) if (mod12(x - pc) === 1 || mod12(pc - x) === 1) clash = true;
        if (clash) inScale = false;
      }
      if (!isChord && !inScale) continue;
      out.push({ m, chord: isChord, pc });
    }
    if (!out.length) {
      // target outside the range: take the chord tones nearest to it inside the range
      const inR = T.chordMidisInRange(cp, lo, hi);
      inR.sort((a, b) => Math.abs(a - target) - Math.abs(b - target));
      for (const m of inR.slice(0, 3)) out.push({ m, chord: true, pc: mod12(m) });
      if (!out.length) out.push({ m: clamp(target, lo, hi), chord: inArr(cp, mod12(clamp(target, lo, hi))), pc: mod12(clamp(target, lo, hi)) });
    }
    return out;
  }

  // Realize a list of notes {tick, dur, deg, kind, goal, strong} for one section.
  function realizeLine(ctx, sec, notesIn, tool, lo, hi, opts) {
    opts = opts || {};
    const key = { tonic: sec.tonic, mode: sec.mode };
    const M = ctx.M;
    const jazzy = !!ctx.SD.jazzy;
    const context = (opts.context || []).slice(-2);
    const nCtx = context.length;
    const notes = context.map((c) => ({ tick: c.tick, dur: c.dur, deg: tool.deg(c.midi), kind: 'ctx', fixed: c.midi })).concat(notesIn);
    const info = notes.map((n) => {
      if (n.fixed !== undefined) {
        return { n, ch: null, strong: false, target: n.fixed, cands: [{ m: n.fixed, chord: true, pc: mod12(n.fixed), u: 0 }] };
      }
      const pref = opts.prefer ? opts.prefer(n) : null;
      const ch = noteChord(sec, n.tick, n.dur, M).chord;
      const rel = n.tick - sec.startTick;
      const onBeat = rel % M.beat === 0;
      const strong = inArr(M.strong, rel % M.bar) || n.dur >= M.beat * 1.5 || !!n.goal;
      const target = tool.midi(n.deg);
      const curCh = chordAt(sec, n.tick).chord;
      let cands = candidatesFor(target, ch, key, lo, hi, { span: 6 });
      if (curCh !== ch) {
        const sc = T.scalePcs(key.tonic, key.mode);
        const ok = cands.filter((c) => inArr(sc, c.pc) || inArr(curCh.pcs, c.pc));
        if (ok.length) cands = ok;
      }
      for (const c of cands) {
        let u = Math.abs(c.m - target) * (n.goal ? 0.8 : n.kind === 'motif' ? 0.9 : n.climax ? 0.7 : 0.4);
        if (!c.chord) {
          const cls = T.classifyTone(c.m, ch, key.tonic, key.mode);
          if (strong) u += jazzy && cls === 'tension' && !n.goal ? 1.6 : 9;
          else if (onBeat) u += cls === 'tension' ? (jazzy ? 0.6 : 1.6) : 3.0;
          else u += 0.35;
        }
        if (n.goal === 'final') {
          if (c.pc !== ch.root) u += c.pc === ch.pcs[1] ? 3.5 : 7;
        }
        if (n.goal === 'half' && !c.chord) u += 12;
        if (pref !== null && pref !== undefined) u += c.m === pref ? -4 : 1;
        c.u = u;
      }
      // a final cadence note is always a tone of its (tonic) chord
      if (n.goal === 'final') {
        const ct = cands.filter((c) => c.chord);
        if (ct.length) cands = ct;
      }
      // the hook (first two bars) of a restated theme is reproduced exactly
      if (pref !== null && pref !== undefined && n.tick - sec.startTick < 2 * M.bar) {
        const only = cands.filter((c) => c.m === pref);
        if (only.length) cands = only;
      }
      return { n, ch, strong: onBeat, target, cands };
    });
    const gapOf = (i) => (i > 0 ? notes[i].tick - (notes[i - 1].tick + notes[i - 1].dur) : 0);
    const pair = (i, a, b) => {
      const iv = b.m - a.m;
      let c = intervalCost(iv);
      const want = notes[i].deg - notes[i - 1].deg;
      if (want !== 0 && sign(iv) !== sign(want)) c += 1.1;
      if (want === 0 && iv === 0) c -= 0.8;
      const gap = gapOf(i);
      if (gap >= M.bar) c *= 0.25; else if (gap >= M.beat) c *= 0.6;
      return c;
    };
    const triple = (i, a, b, c) => {
      let cost = 0;
      const i1 = b.m - a.m, i2 = c.m - b.m;
      const gapMul = gapOf(i) >= M.beat ? 0.5 : 1;
      if (Math.abs(i1) >= 5) {
        if (sign(i2) === -sign(i1) && Math.abs(i2) <= 2) cost += 0;
        else if (sign(i2) === -sign(i1) && Math.abs(i2) <= 4) cost += 2.6 * gapMul;
        else cost += 5 * gapMul;
      }
      if (Math.abs(i1) >= 3 && Math.abs(i2) >= 3 && sign(i1) === sign(i2)) {
        cost += (Math.abs(i1) + Math.abs(i2) <= 7 && a.chord && b.chord && c.chord) ? 0.5 : 2.2;
      }
      // non-chord tone at b must be approached and left by step
      if (!b.chord) {
        const okIn = Math.abs(i1) <= 2 && Math.abs(i1) > 0, okOut = Math.abs(i2) <= 2 && Math.abs(i2) > 0;
        if (!okIn || !okOut) cost += okOut && sign(i2) === -sign(i1) ? 2.5 : 7;
      }
      return cost;
    };
    const path = viterbi(info.map((x) => x.cands), pair, triple);
    return info.map((x, i) => {
      const c = x.cands[path[i]];
      return { midi: c.m, chordTone: c.chord, strong: x.strong, chord: x.ch };
    }).slice(nCtx);
  }

  // Flatten theme bars into absolute notes for a section instance.
  function themeNotes(ctx, sec, theme) {
    const M = ctx.M;
    const out = [];
    theme.bars.forEach((b, bi) => {
      if (bi >= sec.bars) return;
      for (const n of b.notes) {
        out.push({ tick: sec.startTick + bi * M.bar + n.t, dur: n.d, deg: n.deg, kind: n.kind, goal: n.goal || null, climax: !!n.climax });
      }
    });
    // turnaround / modulating end: the final note must not ring into the new chord
    if (sec.turnaround && out.length) {
      const lastChord = sec.chords[sec.chords.length - 1];
      for (let i = out.length - 1; i >= 0; i--) {
        const n = out[i];
        if (n.tick >= lastChord.startTick) { out.splice(i, 1); continue; }
        if (n.tick + n.dur > lastChord.startTick) n.dur = lastChord.startTick - n.tick;
        break;
      }
    }
    return out.filter((n) => n.dur > 0);
  }

  // =============================================================================================
  // 8. Bass
  // =============================================================================================
  // events per bar: [tick, dur, code]; codes: R root, O octave up, 5 fifth, 3 third, T tenth, A approach
  // to next chord, P pedal (section tonic), N upper neighbour, L lower neighbour, F fifth if the
  // chord did not change since the previous bar else root.
  const BASS = {
    '4/4': {
      root4: [[0, 44, 'R'], [48, 44, 'R'], [96, 44, 'R'], [144, 44, 'A']],
      root8: [[0, 22, 'R'], [24, 22, 'R'], [48, 22, 'R'], [72, 22, 'R'], [96, 22, '5'], [120, 22, '5'], [144, 22, 'R'], [168, 22, 'A']],
      rootFifth: [[0, 92, 'R'], [96, 92, '5']],
      oomPah: [[0, 44, 'R'], [96, 44, 'F']],
      ballad: [[0, 92, 'R'], [96, 44, '5'], [144, 46, 'A']],
      sync1: [[0, 30, 'R'], [36, 10, 'R'], [48, 22, 'O'], [72, 22, 'R'], [96, 30, '5'], [132, 10, '5'], [144, 22, 'O'], [168, 22, 'A']],
      sync2: [[0, 68, 'R'], [72, 22, 'R'], [96, 44, '5'], [144, 22, 'O'], [168, 22, 'A']],
      sync3: [[0, 22, 'R'], [24, 22, 'R'], [48, 22, 'O'], [72, 44, 'R'], [120, 22, '5'], [144, 22, 'R'], [168, 22, 'A']],
      drive8: [[0, 21, 'R'], [24, 21, 'R'], [48, 21, 'R'], [72, 21, 'R'], [96, 21, 'R'], [120, 21, 'R'], [144, 21, 'R'], [168, 21, 'A']],
      octave8: [[0, 21, 'R'], [24, 21, 'O'], [48, 21, 'R'], [72, 21, 'O'], [96, 21, 'R'], [120, 21, 'O'], [144, 21, 'R'], [168, 21, 'O']],
      gallop: [[0, 22, 'R'], [24, 10, 'R'], [36, 10, 'R'], [48, 22, 'O'], [72, 10, 'R'], [84, 10, 'R'], [96, 22, 'R'], [120, 10, 'R'], [132, 10, 'R'], [144, 22, 'O'], [168, 22, 'A']],
      riff1: [[0, 21, 'R'], [24, 21, 'R'], [48, 21, 'O'], [72, 21, 'R'], [96, 21, 'N'], [120, 21, 'R'], [144, 21, 'L'], [168, 21, '5']],
      riff2: [[0, 21, 'R'], [24, 21, 'O'], [48, 21, 'R'], [72, 21, 'N'], [96, 21, 'R'], [120, 21, 'O'], [144, 21, '5'], [168, 21, 'N']],
      longRoot: [[0, 190, 'R']],
      halfRoot: [[0, 94, 'R'], [96, 94, 'F']],
      pedal: [[0, 190, 'P']],
      walk: 'walk',
    },
    '3/4': {
      waltz: [[0, 44, 'R']],
      root34: [[0, 92, 'R'], [96, 44, 'F']],
      long: [[0, 142, 'R']],
      pedal: [[0, 142, 'P']],
      drive: [[0, 22, 'R'], [24, 22, 'R'], [48, 22, 'O'], [72, 22, 'R'], [96, 22, '5'], [120, 22, 'A']],
    },
    '6/8': {
      lilt: [[0, 44, 'R'], [48, 22, '5'], [72, 44, 'O'], [120, 22, '5']],
      dotted: [[0, 70, 'R'], [72, 70, 'F']],
      arp: [[0, 22, 'R'], [24, 22, '5'], [48, 22, 'O'], [72, 22, 'T'], [96, 22, 'O'], [120, 22, '5']],
      long: [[0, 142, 'R']],
      pedal: [[0, 142, 'P']],
      drive: [[0, 22, 'R'], [24, 22, 'R'], [48, 22, 'O'], [72, 22, 'R'], [96, 22, '5'], [120, 22, 'A']],
    },
  };
  (function build128bass() {
    const b6 = BASS['6/8'];
    const out = {};
    for (const k of Object.keys(b6)) out[k] = b6[k].concat(b6[k].map((e) => [e[0] + 144, e[1], e[2] === 'A' ? '5' : e[2]]));
    for (const k of Object.keys(out)) {
      const ev = out[k];
      if (k !== 'long' && k !== 'pedal' && ev.length && ev[ev.length - 1][2] !== 'A') ev[ev.length - 1] = [ev[ev.length - 1][0], ev[ev.length - 1][1], 'A'];
    }
    out.long = [[0, 286, 'R']];
    out.pedal = [[0, 286, 'P']];
    BASS['12/8'] = out;
  })();

  const BASS_LO = 28, BASS_HI = 55;

  function bassRootMidi(pc, prev) {
    let best = null, bd = 1e9;
    for (let m = 31; m <= 50; m++) {
      if (mod12(m) !== mod12(pc)) continue;
      const d = Math.abs(m - prev) + (m < 33 ? 2 : 0) + (m > 47 ? 1.5 : 0);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  function fitBass(m) {
    while (m > BASS_HI) m -= 12;
    while (m < BASS_LO) m += 12;
    return m;
  }

  // =============================================================================================
  // 12. Drums (data; used by the drum composer below)
  // =============================================================================================
  const DRUM_NOTE = { K: 36, S: 38, X: 37, L: 39, H: 42, P: 44, O: 46, C: 49, R: 51, B: 56, M: 54, T1: 50, T2: 48, T3: 45, T4: 41 };
  const DRUMS = {
    '4/4': {
      pop: { K: 'x.....x.x.......', S: '....X.......X...', H: 'x.o.x.o.x.o.x.o.' },
      rock8: { K: 'x.......x.x.....', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' },
      train: { K: 'x...x...x...x...', S: '....X.......X..g', H: 'xoxoxoxoxoxoxoxo' },
      ride8: { K: 'x.....x...x.....', S: '....x.......x...', R: 'x.o.x.o.x.o.x.o.' },
      halftime: { K: 'x.........x.....', S: '........X.......', H: 'x.o.x.o.x.o.x.o.' },
      battle: { K: 'x.x...x.x.x...x.', S: '....X..g....X...', H: 'x.x.x.x.x.x.x.xo' },
      drive16: { K: 'x..x..x.x..x..x.', S: '....X.......X...', H: 'xoxoxoxoxoxoxoxo' },
      boss: { K: 'x.x.x.x.x.x.x.x.', S: '....X.......X...', H: 'x...o...x...o...', R: '..o...o...o...o.' },
      softPop: { K: 'x.......x.......', X: '....x.......x...', H: 'o.o.o.o.o.o.o.o.' },
      sparse: { K: 'x...............', T4: '........o.......', H: '....o.......o...' },
      ballad: { K: 'x.......x.......', S: '....x.......x...', H: 'o.o.o.o.o.o.o.o.' },
      swingRide: { R: 'x...x.o.x...x.o.', P: '....x.......x...', K: 'o.......o.......', X: '............x...' },
      swingBrush: { R: 'x...x.o.x...x.o.', P: '....x.......x...', S: '..g...g...g...g.', K: 'o.......o.......' },
    },
    '3/4': {
      waltz: { K: 'x...........', X: '....o...o...', H: 'x.o.x.o.x.o.' },
      waltzRide: { K: 'x...........', R: 'x...x...x...', P: '....x...x...' },
      waltzSoft: { K: 'x...........', H: '....o...o...' },
      sparse34: { K: 'x...........', T4: '........o...' },
      ballad34: { K: 'x...........', S: '........x...', H: 'o.o.o.o.o.o.' },
    },
    '6/8': {
      six8: { K: 'x...........', S: '......X.....', H: 'x.o.o.x.o.o.' },
      six8b: { K: 'x...x.......', S: '......X.....', H: 'x.o.o.x.o.o.' },
      six8soft: { K: 'x...........', X: '......o.....', H: 'o...o...o...' },
    },
  };
  (function build128drums() {
    const d6 = DRUMS['6/8'];
    const out = {};
    for (const k of Object.keys(d6)) {
      const p = {};
      for (const line of Object.keys(d6[k])) p[line] = d6[k][line] + d6[k][line];
      out[k] = p;
    }
    DRUMS['12/8'] = out;
  })();
  const DRUM_VEL = { X: 1.0, x: 0.8, o: 0.55, g: 0.28 };

  // =============================================================================================
  // 14. Title generator (pt-BR, gender/number agreement)
  // =============================================================================================
  // nouns: [word, gender 'm'|'f', plural?]
  const TITLE_NOUNS = {
    overworld: [['Horizonte', 'm'], ['Jornada', 'f'], ['Estrada', 'f'], ['Vale', 'm'], ['Colinas', 'f', 1], ['Planície', 'f'], ['Reino', 'm'], ['Aventura', 'f'], ['Vento', 'm'], ['Céu', 'm'], ['Caminho', 'm'], ['Terras', 'f', 1], ['Montanha', 'f'], ['Campos', 'm', 1], ['Destino', 'm'], ['Viagem', 'f'], ['Bandeira', 'f']],
    town: [['Vila', 'f'], ['Praça', 'f'], ['Lar', 'm'], ['Taverna', 'f'], ['Moinho', 'm'], ['Jardim', 'm'], ['Feira', 'f'], ['Aldeia', 'f'], ['Lareira', 'f'], ['Ponte', 'f'], ['Rua', 'f'], ['Canção', 'f'], ['Tarde', 'f'], ['Primavera', 'f'], ['Telhados', 'm', 1], ['Pomar', 'm']],
    dungeon: [['Ruínas', 'f', 1], ['Caverna', 'f'], ['Cripta', 'f'], ['Labirinto', 'm'], ['Catacumbas', 'f', 1], ['Abismo', 'm'], ['Sombras', 'f', 1], ['Templo', 'm'], ['Túnel', 'm'], ['Masmorra', 'f'], ['Trevas', 'f', 1], ['Torre', 'f'], ['Poço', 'm'], ['Segredo', 'm'], ['Eco', 'm'], ['Escuridão', 'f']],
    battle: [['Batalha', 'f'], ['Duelo', 'm'], ['Confronto', 'm'], ['Combate', 'm'], ['Fúria', 'f'], ['Lâmina', 'f'], ['Espada', 'f'], ['Ataque', 'm'], ['Guerreiro', 'm'], ['Investida', 'f'], ['Tempestade', 'f'], ['Fogo', 'm'], ['Aço', 'm'], ['Coragem', 'f'], ['Marcha', 'f']],
    boss: [['Dragão', 'm'], ['Tirano', 'm'], ['Imperador', 'm'], ['Rainha', 'f'], ['Demônio', 'm'], ['Fera', 'f'], ['Coroa', 'f'], ['Trono', 'm'], ['Lorde', 'm'], ['Colosso', 'm'], ['Sombra', 'f'], ['Ruína', 'f'], ['Juízo', 'm'], ['Eclipse', 'm'], ['Serpente', 'f']],
    water: [['Mar', 'm'], ['Oceano', 'm'], ['Correnteza', 'f'], ['Recife', 'm'], ['Coral', 'm'], ['Maré', 'f'], ['Lagoa', 'f'], ['Profundezas', 'f', 1], ['Bolhas', 'f', 1], ['Sereia', 'f'], ['Pérola', 'f'], ['Ondas', 'f', 1], ['Gruta', 'f'], ['Concha', 'f'], ['Abismo', 'm']],
    shop: [['Loja', 'f'], ['Balcão', 'm'], ['Bazar', 'm'], ['Mercador', 'm'], ['Moedas', 'f', 1], ['Barganha', 'f'], ['Vitrine', 'f'], ['Empório', 'm'], ['Pechincha', 'f'], ['Tesouro', 'm'], ['Freguês', 'm'], ['Oferta', 'f'], ['Mercadorias', 'f', 1]],
    ending: [['Despedida', 'f'], ['Amanhecer', 'm'], ['Memórias', 'f', 1], ['Lembrança', 'f'], ['Promessa', 'f'], ['Paz', 'f'], ['Lar', 'm'], ['Horizonte', 'm'], ['Estrelas', 'f', 1], ['Jornada', 'f'], ['Sonho', 'm'], ['Reencontro', 'm'], ['Legado', 'm'], ['Esperança', 'f'], ['Céu', 'm']],
  };
  // adjectives: [masculine, feminine]
  const TITLE_ADJS = {
    overworld: [['Infinito', 'Infinita'], ['Dourado', 'Dourada'], ['Distante', 'Distante'], ['Verde', 'Verde'], ['Livre', 'Livre'], ['Azul', 'Azul'], ['Ensolarado', 'Ensolarada'], ['Eterno', 'Eterna'], ['Brilhante', 'Brilhante'], ['Lendário', 'Lendária'], ['Selvagem', 'Selvagem']],
    town: [['Tranquilo', 'Tranquila'], ['Feliz', 'Feliz'], ['Pequeno', 'Pequena'], ['Florido', 'Florida'], ['Acolhedor', 'Acolhedora'], ['Doce', 'Doce'], ['Gentil', 'Gentil'], ['Sereno', 'Serena'], ['Antigo', 'Antiga'], ['Ensolarado', 'Ensolarada']],
    dungeon: [['Sombrio', 'Sombria'], ['Perdido', 'Perdida'], ['Esquecido', 'Esquecida'], ['Profundo', 'Profunda'], ['Silencioso', 'Silenciosa'], ['Proibido', 'Proibida'], ['Ancestral', 'Ancestral'], ['Maldito', 'Maldita'], ['Oculto', 'Oculta'], ['Gélido', 'Gélida']],
    battle: [['Feroz', 'Feroz'], ['Ardente', 'Ardente'], ['Implacável', 'Implacável'], ['Veloz', 'Veloz'], ['Final', 'Final'], ['Sangrento', 'Sangrenta'], ['Heroico', 'Heroica'], ['Indomável', 'Indomável'], ['Furioso', 'Furiosa'], ['Escarlate', 'Escarlate']],
    boss: [['Escarlate', 'Escarlate'], ['Sombrio', 'Sombria'], ['Supremo', 'Suprema'], ['Maldito', 'Maldita'], ['Infernal', 'Infernal'], ['Colossal', 'Colossal'], ['Negro', 'Negra'], ['Ancestral', 'Ancestral'], ['Implacável', 'Implacável'], ['Eterno', 'Eterna'], ['Caído', 'Caída']],
    water: [['Azul', 'Azul'], ['Profundo', 'Profunda'], ['Cristalino', 'Cristalina'], ['Submerso', 'Submersa'], ['Sereno', 'Serena'], ['Silencioso', 'Silenciosa'], ['Encantado', 'Encantada'], ['Perdido', 'Perdida'], ['Luminoso', 'Luminosa']],
    shop: [['Mágico', 'Mágica'], ['Raro', 'Rara'], ['Curioso', 'Curiosa'], ['Precioso', 'Preciosa'], ['Secreto', 'Secreta'], ['Reluzente', 'Reluzente'], ['Esperto', 'Esperta'], ['Antigo', 'Antiga'], ['Barato', 'Barata']],
    ending: [['Eterno', 'Eterna'], ['Final', 'Final'], ['Infinito', 'Infinita'], ['Dourado', 'Dourada'], ['Distante', 'Distante'], ['Sereno', 'Serena'], ['Esquecido', 'Esquecida'], ['Prometido', 'Prometida'], ['Novo', 'Nova']],
  };
  const TITLE_MATERIALS = ['Cristal', 'Prata', 'Ouro', 'Fogo', 'Gelo', 'Pedra', 'Areia', 'Neve', 'Vidro', 'Ferro', 'Âmbar', 'Jade', 'Esmeralda', 'Marfim', 'Bronze', 'Névoa', 'Luz', 'Estrelas', 'Sal', 'Vento'];

  function pluralize(w) {
    if (/ão$/.test(w)) return w.replace(/ão$/, 'ões');
    if (/[aeiouáéíóúâêô]$/i.test(w)) return w + 's';
    if (/il$/.test(w)) return w.replace(/il$/, 'is');
    if (/l$/.test(w)) return w.replace(/l$/, 'is');
    if (/m$/.test(w)) return w.replace(/m$/, 'ns');
    if (/[rzs]$/.test(w)) return /s$/.test(w) ? w : w + 'es';
    return w + 's';
  }
  function agree(adj, noun) {
    const base = noun[1] === 'f' ? adj[1] : adj[0];
    return noun[2] ? pluralize(base) : base;
  }
  function article(noun, contracted) {
    const a = noun[1] === 'f' ? (noun[2] ? 'as' : 'a') : (noun[2] ? 'os' : 'o');
    return contracted ? 'd' + a : a.charAt(0).toUpperCase() + a.slice(1);
  }

  function makeTitle(rng, styleId) {
    const nouns = TITLE_NOUNS[styleId];
    const adjs = TITLE_ADJS[styleId];
    const n1 = rng.pick(nouns);
    let n2 = rng.pick(nouns);
    for (let k = 0; k < 4 && n2[0] === n1[0]; k++) n2 = rng.pick(nouns);
    const pattern = rng.weighted([['NA', 3], ['NdM', 2], ['ANdN', 2], ['NdNA', 1.5], ['NdN', 1.2]]);
    switch (pattern) {
      case 'NA': return n1[0] + ' ' + agree(rng.pick(adjs), n1);
      case 'NdM': return n1[0] + ' de ' + rng.pick(TITLE_MATERIALS);
      case 'ANdN': return article(n1) + ' ' + n1[0] + ' ' + article(n2, true) + ' ' + n2[0];
      case 'NdNA': return n1[0] + ' ' + article(n2, true) + ' ' + n2[0] + ' ' + agree(rng.pick(adjs), n2);
      default: return n1[0] + ' ' + article(n2, true) + ' ' + n2[0];
    }
  }

  // =============================================================================================
  // 13a. Arrangement: instruments and presence per section
  // =============================================================================================
  const CH_NAMES = { lead: 'Melodia', counter: 'Contracanto', harmony: 'Harmonia', pad: 'Pad', arp: 'Arpejo', bass: 'Baixo', drums: 'Bateria' };
  const CALM = ['dungeon', 'water', 'ending', 'town'];

  function planArrangement(rng, ctx) {
    const SD = ctx.SD;
    const used = [];
    const pick = (role) => {
      const opts = SD.inst[role].map((r) => [r[0], inArr(used, r[0]) ? r[1] * 0.02 : r[1]]);
      const k = rng.weighted(opts);
      used.push(k);
      return k;
    };
    const inst = {};
    inst.lead = pick('lead');
    inst.bass = pick('bass');
    inst.drums = pick('drums');
    inst.harmony = pick('harmony');
    const cx = ctx.p.complexity;
    const hasCounter = rng.chance(clamp(SD.presence.counter * (0.55 + 0.9 * cx), 0, 0.97));
    const hasPad = rng.chance(SD.presence.pad);
    const hasArp = rng.chance(clamp(SD.presence.arp * (0.7 + 0.6 * cx), 0, 0.97));
    if (hasCounter) inst.counter = pick('counter');
    if (hasPad) inst.pad = pick('pad');
    if (hasArp) inst.arp = pick('arp');
    return inst;
  }

  function planPresence(rng, ctx, sections, inst) {
    const calm = inArr(CALM, ctx.styleId);
    for (const sec of sections) {
      const P = { lead: false, counter: false, harmony: true, pad: false, arp: false, bass: true, drums: true };
      const n = sec.name;
      const main = n === 'A' || n === 'B' || n === 'C' || n === 'bridge';
      if (main || n === 'outro') P.lead = true;
      if (n === 'intro') {
        P.pad = !!inst.pad;
        P.arp = !!inst.arp && rng.chance(0.65);
        P.bass = rng.chance(calm ? 0.6 : 0.85);
        P.drums = rng.chance(ctx.SD.drumIntro);
        if (!P.arp && !P.pad) P.harmony = true;
      } else if (n === 'A') {
        const fin = sec.isFinalA && sec.rep > 0;
        P.counter = !!inst.counter && (fin ? true : sec.rep === 0 ? rng.chance(ctx.styleId === 'ending' ? 0.4 : 0.15) : rng.chance(0.8));
        P.pad = !!inst.pad && (fin || calm || rng.chance(0.45));
        P.arp = !!inst.arp && (fin || calm || rng.chance(sec.rep === 0 ? 0.45 : 0.7));
        P.drums = calm && sec.rep === 0 && (ctx.styleId === 'water' || ctx.styleId === 'dungeon') ? rng.chance(0.55) : true;
      } else if (n === 'breakdown') {
        P.counter = !!inst.counter;
        P.pad = !!inst.pad;
        P.arp = !!inst.arp;
        P.drums = rng.chance(ctx.SD.drumBreak);
      } else if (n === 'outro') {
        P.counter = !!inst.counter && rng.chance(0.5);
        P.pad = !!inst.pad;
        P.arp = !!inst.arp && rng.chance(0.5);
      } else {
        P.counter = !!inst.counter && rng.chance(0.75);
        P.pad = !!inst.pad && rng.chance(0.75);
        P.arp = !!inst.arp && rng.chance(0.65);
        P.drums = calm && ctx.styleId !== 'town' ? rng.chance(0.75) : true;
      }
      sec.play = P;
      // intensity curve
      let I = 0.75;
      if (n === 'intro') I = 0.62;
      else if (n === 'A') I = sec.isFinalA && sec.rep > 0 ? 0.92 : Math.min(0.86, 0.74 + 0.06 * sec.rep);
      else if (n === 'B') I = 0.74;
      else if (n === 'C') I = 0.78;
      else if (n === 'bridge') I = 0.7;
      else if (n === 'breakdown') I = 0.52;
      else if (n === 'outro') I = 0.78;
      sec.intensity = I;
    }
    // every song keeps its rhythm section in at least half of the main sections
    const mains = sections.filter((x) => x.mainIdx !== undefined);
    const withDrums = mains.filter((x) => x.play.drums).length;
    if (withDrums * 2 < mains.length) for (const x of mains) if (x.rep > 0 || x.name !== 'A' || x.isFinalA) x.play.drums = true;
  }

  // =============================================================================================
  // 7b. Lead assembly (themes -> realized notes with articulation, ornaments, dynamics)
  // =============================================================================================
  function nearestPcMidi(pc, ref) {
    let best = ref, bd = 1e9;
    for (let m = ref - 6; m <= ref + 6; m++) if (mod12(m) === mod12(pc) && Math.abs(m - ref) < bd) { bd = Math.abs(m - ref); best = m; }
    return best;
  }

  function secKey(sec) { return { tonic: sec.tonic, mode: sec.mode }; }

  // At section boundaries, re-voice the last note of a phrase among the tones of its chord when the
  // jump into the next section's (fixed) opening would be a tritone or wider than a major sixth.
  function smoothBoundaries(ctx, out, lo, hi) {
    const bad = (iv) => { const a = Math.abs(iv); return a === 6 ? 9 : a > 9 ? 6 + a : a >= 5 ? 1 : 0; };
    for (let i = 1; i + 1 < out.length; i++) {
      const n = out[i], nx = out[i + 1], pv = out[i - 1];
      if (nx.sec === n.sec || !bad(nx.midi - n.midi)) continue;
      const ch = chordAt(n.sec, n.tick).chord;
      let best = n.midi, bc = 1e9;
      for (let m = Math.max(lo, n.midi - 9); m <= Math.min(hi, n.midi + 9); m++) {
        if (!inArr(ch.pcs, mod12(m))) continue;
        let c = bad(nx.midi - m) * 2 + intervalCost(m - pv.midi) + Math.abs(m - n.midi) * 0.05;
        if (n.goal === 'final' && mod12(m) !== ch.root) c += mod12(m) === ch.pcs[1] ? 1.5 : 3;
        if (c < bc) { bc = c; best = m; }
      }
      n.midi = best;
    }
  }

  function composeLead(base, ctx, sections, themesH, inst) {
    const M = ctx.M;
    const range = LEAD_RANGE[inst.lead] || [60, 84];
    const lo = range[0], hi = range[1];
    ctx.leadLo = lo; ctx.leadHi = hi;
    ctx.leadRef = nearestPcMidi(ctx.home.tonic, Math.round((lo + hi) / 2) - 2);
    for (const sec of sections) sec.refMidi = nearestPcMidi(sec.tonic, ctx.leadRef);
    const themes = {};
    const firstReal = {};
    const out = [];
    const orn = base.fork('ornament');
    const lifted = sections.some((s) => s.relation === 'stepUp');
    for (const sec of sections) {
      if (!sec.play.lead) continue;
      const key = secKey(sec);
      const tool = scaleTool(key, sec.refMidi);
      const loD = tool.deg(lo) + 1, hiD = tool.deg(hi) - 1;
      let theme;
      if (sec.name === 'outro') {
        const A = themes.A;
        const motif = A ? A.motif : makeMotif(base.fork('melody:outro-motif'), ctx, ctx.density);
        const finalBar = Math.round((sec.chords[sec.chords.length - 1].startTick - sec.startTick) / M.bar);
        theme = buildOutroTheme(base.fork('melody:outro'), ctx, sec.bars, motif, A ? A.A0 : 2, loD, hiD, finalBar);
        fitBars(theme.bars, loD, hiD);
      } else {
        if (!themes[sec.name]) {
          const chordsByBar = [];
          for (let b = 0; b < sec.bars; b++) chordsByBar.push(chordAt(sec, sec.startTick + b * M.bar).chord);
          const keyInfo = {
            lo: loD, hi: hiD - (lifted && sec.name === 'A' ? 1 : 0), center: tool.deg(Math.round((lo + hi) / 2)) - 1,
            firstChord: sec.chords[0].chord, chordsByBar, key, tool,
            chordFn: ((sc) => (bi, t) => (bi < sc.bars ? chordAt(sc, sc.startTick + bi * M.bar + t).chord : null))(sec),
          };
          let motifIn = null;
          const mrng = base.fork('melody:' + sec.name);
          if (sec.name !== 'A' && themes.A && mrng.chance(0.25)) motifIn = invertMotif(themes.A.motif);
          themes[sec.name] = buildTheme(mrng, ctx, sec.name, themesH[sec.name], keyInfo, motifIn);
        }
        theme = themes[sec.name];
        if (sec.rep > 0) theme = varyTheme(base.fork('vary:' + sec.id), theme, sec.isFinalA ? 0.35 : 0.6, ctx);
      }
      const notes = themeNotes(ctx, sec, theme);
      if (sec.name === 'outro' && notes.length) {
        const last = notes[notes.length - 1];
        last.dur = sec.startTick + sec.lengthTicks - last.tick;
      }
      const prevNotes = out.length && notes.length && notes[0].tick - (out[out.length - 1].tick + out[out.length - 1].dur) < 2 * M.bar ? out.slice(-2) : [];
      const memo = firstReal[sec.name];
      let prefer = null;
      if (memo && sec.name !== 'outro') {
        const shift = sec.refMidi - memo.ref;
        prefer = (n) => { const v = memo.map.get(n.tick - sec.startTick + ':' + n.deg); return v === undefined ? null : v + shift; };
      }
      const real = realizeLine(ctx, sec, notes, tool, lo, hi, { context: prevNotes, prefer });
      if (!memo && sec.name !== 'outro') {
        const map = new Map();
        notes.forEach((n, i) => map.set(n.tick - sec.startTick + ':' + n.deg, real[i].midi));
        firstReal[sec.name] = { ref: sec.refMidi, map };
      }
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i], r = real[i];
        out.push({ tick: n.tick, dur: n.dur, midi: r.midi, kind: n.kind, goal: n.goal, climax: n.climax, sec });
      }
    }
    smoothBoundaries(ctx, out, lo, hi);
    // articulation, dynamics, chiptune ornaments
    const res = [];
    const SD = ctx.SD;
    for (let i = 0; i < out.length; i++) {
      const n = out[i], nx = out[i + 1], pv = out[i - 1];
      let dur = n.dur;
      if (nx && nx.tick === n.tick + n.dur && dur > 12) dur = Math.max(10, Math.round(n.dur * SD.legato));
      if (nx && n.tick + dur > nx.tick) dur = nx.tick - n.tick;
      const rel = n.tick - n.sec.startTick;
      let vel = SD.leadVel * (0.78 + 0.25 * n.sec.intensity);
      if (rel % M.bar === 0) vel += 0.05;
      else if (rel % M.beat === 0) vel += 0.02;
      else if (n.dur <= 12) vel -= 0.06;
      if (n.climax) vel += 0.04;
      if (n.goal) vel += 0.02;
      const note = { tick: n.tick, dur, midi: n.midi, vel: r2(clamp(vel, 0.3, 1)) };
      const sec = (dur / TPB) * 60 / ctx.bpm;
      if (!inArr(NO_VIBRATO, inst.lead) && (dur >= 72 || sec >= 0.6)) note.vibrato = r2(SD.vib * (dur >= 144 ? 1 : 0.75));
      if (!inArr(NO_SLIDE, inst.lead) && pv && dur >= 36 && n.tick - (pv.tick + pv.dur) <= 12) {
        const iv = pv.midi - n.midi;
        if (Math.abs(iv) >= 2 && Math.abs(iv) <= 7 && orn.chance(SD.slide)) note.slide = Math.abs(iv) <= 4 ? iv : sign(iv) * 2;
        else if (Math.abs(iv) >= 3 && dur >= 72 && orn.chance(SD.slide * 0.5)) note.slide = -1;
      }
      res.push(note);
    }
    return { notes: res, themes };
  }

  // =============================================================================================
  // 8b. Bass composer
  // =============================================================================================
  function scaleStep(key, midi, dir) {
    return T.stepInScale(key.tonic, key.mode, midi, dir);
  }

  function composeBass(base, ctx, sections, lead) {
    const M = ctx.M;
    const out = [];
    const pats = {};
    const SD = ctx.SD;
    const prng = base.fork('bass:patterns');
    const arng = base.fork('bass:approach');
    let prevRoot = 40;
    const table = BASS[M.key];
    for (let si = 0; si < sections.length; si++) {
      const sec = sections[si];
      if (!sec.play.bass) continue;
      const key = secKey(sec);
      const n = sec.name;
      let pname = pats[n];
      if (!pname) {
        let list = (n === 'B' || n === 'C' || n === 'bridge') ? SD.bassB[M.key] : SD.bass[M.key];
        if (!list) list = [[Object.keys(table)[0], 1]];
        if (n === 'intro') list = list.concat([[table.long ? 'long' : 'longRoot', 1.5]]);
        if (n === 'breakdown') list = [[table.pedal ? 'pedal' : 'longRoot', 1], [table.long ? 'long' : 'longRoot', 1]];
        if (n === 'outro') list = SD.bass[M.key];
        pname = prng.weighted(list.filter((r) => table[r[0]] || r[0] === 'walk'));
        pats[n] = pname;
      }
      const vbase = 0.8 * (0.85 + 0.2 * sec.intensity);
      const chords = sec.chords;
      const nextSec = sections[si + 1];
      for (let ci = 0; ci < chords.length; ci++) {
        const slot = chords[ci];
        const c = slot.chord;
        const s = slot.startTick, e = s + slot.durTicks;
        let next = chords[ci + 1] ? chords[ci + 1].chord : (nextSec && nextSec.chords[0] ? nextSec.chords[0].chord : null);
        const root = bassRootMidi(c.root, prevRoot);
        const isCadence = ci >= chords.length - 2;
        const nextRoot = next ? bassRootMidi(next.root, root) : root;
        const approach = () => {
          if (!next || T.sameChord(next, c)) return fitBass(root + 7);
          const r = arng.next();
          let m;
          if (SD.jazzy || r < 0.45) m = nextRoot + (arng.chance(0.6) ? -1 : 1);
          else m = scaleStep(key, nextRoot, nextRoot > root ? -1 : 1);
          if (m === root) m = scaleStep(key, nextRoot, 1);
          return fitBass(m);
        };
        if (pname === 'walk') {
          const beats = Math.max(1, Math.round(slot.durTicks / TPB));
          let cur = root;
          for (let b = 0; b < beats; b++) {
            const t = s + b * TPB;
            let m;
            if (b === 0) m = root;
            else if (b === beats - 1 && next) m = approach();
            else {
              const third = root + mod12(c.pcs[1] - c.root);
              const fifth = root + mod12((c.pcs[2] !== undefined ? c.pcs[2] : c.root + 7) - c.root);
              const opts = [third, fifth, scaleStep(key, cur, nextRoot >= cur ? 1 : -1)];
              m = opts[(b + (arng.chance(0.5) ? 0 : 1)) % opts.length];
              if (m === cur) m = opts[(b + 2) % 3];
            }
            m = fitBass(m);
            out.push({ tick: t, dur: 44, midi: m, vel: r2(vbase * (b === 0 ? 1 : 0.88)) });
            cur = m;
          }
          prevRoot = root;
          continue;
        }
        const pat = table[pname];
        const pedal = pname === 'pedal' && !isCadence;
        const tonicRoot = bassRootMidi(sec.tonic, 38);
        // events of the pattern that fall inside this chord
        const evs = [];
        const firstBar = Math.floor((s - sec.startTick) / M.bar);
        const lastBar = Math.floor((e - 1 - sec.startTick) / M.bar);
        for (let b = firstBar; b <= lastBar; b++) {
          const bs = sec.startTick + b * M.bar;
          for (const ev of pat) {
            const t = bs + ev[0];
            if (t < s || t >= e) continue;
            evs.push({ t, d: Math.min(ev[1], e - t), code: ev[2] });
          }
        }
        if (!evs.length || evs[0].t !== s) {
          const firstT = evs.length ? evs[0].t : e;
          evs.unshift({ t: s, d: Math.max(6, Math.min(firstT - s, M.bar) - 2), code: 'R' });
        }
        evs[0].code = pedal ? 'P' : (evs[0].code === 'P' ? 'P' : 'R');
        for (let k = 0; k < evs.length; k++) {
          const ev = evs[k];
          let m;
          switch (pedal && ev.code === 'R' ? 'P' : ev.code) {
            case 'R': m = root; break;
            case 'O': m = root + 12 <= BASS_HI ? root + 12 : root; break;
            case '5': case 'F': {
              const f = c.pcs.length > 2 ? mod12(c.pcs[2] - c.root) : 7;
              m = root + f <= BASS_HI ? root + f : root + f - 12;
              break;
            }
            case '3': m = root + mod12(c.pcs[1] - c.root); break;
            case 'T': { const t3 = mod12(c.pcs[1] - c.root); m = root + 12 + t3 <= BASS_HI ? root + 12 + t3 : root + t3; break; }
            case 'A': m = (k === evs.length - 1 && ev.t + ev.d >= e - 4) ? approach() : fitBass(root + 7); break;
            case 'P': m = isCadence ? root : tonicRoot; break;
            case 'N': m = ctx.styleId === 'boss' ? root + 1 : scaleStep(key, root, 1); break;
            case 'L': m = scaleStep(key, root, -1); break;
            default: m = root;
          }
          m = fitBass(m);
          let vel = vbase * (ev.t === s ? 1 : (ev.t - sec.startTick) % M.beat === 0 ? 0.92 : 0.84);
          out.push({ tick: ev.t, dur: Math.max(6, ev.d), midi: m, vel: r2(clamp(vel, 0.3, 1)) });
        }
        prevRoot = root;
      }
    }
    fixParallelsAgainst(out, lead, sections, ctx);
    return out;
  }

  // Sounding pitch of a sorted mono note list at tick t (null if silent).
  function makeSounder(notes) {
    const ticks = notes.map((n) => n.tick);
    return function (t) {
      let lo = 0, hi = ticks.length - 1, ans = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (ticks[m] <= t) { ans = m; lo = m + 1; } else hi = m - 1; }
      if (ans < 0) return null;
      const n = notes[ans];
      return t < n.tick + n.dur ? n : null;
    };
  }

  // Last note of a sorted mono list that starts strictly before t (sounding or not).
  function makePrev(notes) {
    const ticks = notes.map((n) => n.tick);
    return function (t) {
      let lo = 0, hi = ticks.length - 1, ans = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (ticks[m] < t) { ans = m; lo = m + 1; } else hi = m - 1; }
      return ans < 0 ? null : notes[ans];
    };
  }

  // Parallel fifths/octaves between two mono lines, measured on the union of onsets (both voices moving).
  function parallelList(a, b) {
    const sa = makeSounder(a), sb = makeSounder(b);
    const times = [];
    for (const n of a) times.push(n.tick);
    for (const n of b) times.push(n.tick);
    times.sort((x, y) => x - y);
    const res = { moves: 0, list: [] };
    let pa = null, pb = null, pt = -1;
    for (let i = 0; i < times.length; i++) {
      const t = times[i];
      if (t === pt) continue;
      pt = t;
      const na = sa(t), nb = sb(t);
      if (!na || !nb) { pa = na; pb = nb; continue; }
      if (pa && pb) {
        const da = na.midi - pa.midi, db = nb.midi - pb.midi;
        if (da !== 0 && db !== 0) {
          res.moves++;
          const i1 = mod12(pa.midi - pb.midi), i2 = mod12(na.midi - nb.midi);
          if (i1 === i2 && (i1 === 0 || i1 === 7) && sign(da) === sign(db)) res.list.push({ tick: t, na, nb, type: i1 === 0 ? 'P8' : 'P5' });
        }
      }
      pa = na; pb = nb;
    }
    return res;
  }

  // Repair parallels by changing notes of the bass line `fix` (sorted mono) against `ref` (lead).
  // Alternatives: octave displacement (contrary motion), then another chord tone of the chord.
  function fixParallelsAgainst(fix, ref, sections, ctx) {
    if (!fix.length || !ref.length) return;
    const idxOf = new Map();
    fix.forEach((n, i) => idxOf.set(n, i));
    let count = parallelList(ref, fix).list.length;
    for (let pass = 0; pass < 4 && count > 0; pass++) {
      const allowInv = pass >= 2;
      const pl = parallelList(ref, fix);
      for (const p of pl.list) {
        const i = idxOf.get(p.nb);
        if (i === undefined) continue;
        const targets = [fix[i]];
        if (i > 0) targets.push(fix[i - 1]);
        let fixed = false;
        for (const n of targets) {
          const sec = sectionAt(sections, n.tick);
          const ch = sec ? chordAt(sec, n.tick).chord : null;
          const alts = [n.midi + 12, n.midi - 12];
          if (ch) {
            for (const pc of ch.pcs) {
              if (pc === mod12(n.midi)) continue;
              const isStart = sec && chordAt(sec, n.tick).startTick === n.tick;
              // a chord's first bass note keeps its root (octave changes only), or as a last resort its 3rd (inversion)
              if (isStart && !(allowInv && pc === ch.pcs[1])) continue;
              for (const m of [n.midi - 12 + mod12(pc - n.midi), n.midi + mod12(pc - n.midi) - (mod12(pc - n.midi) > 6 ? 12 : 0)]) alts.push(m);
            }
          }
          for (const m of alts) {
            if (m < BASS_LO || m > BASS_HI || m === n.midi) continue;
            const old = n.midi;
            n.midi = m;
            const after = parallelList(ref, fix).list.length;
            if (after < count) { count = after; fixed = true; break; }
            n.midi = old;
          }
          if (fixed) break;
        }
      }
    }
    void ctx;
  }

  function sectionAt(sections, tick) {
    let s = null;
    for (const x of sections) if (x.startTick <= tick) s = x;
    return s;
  }

  // =============================================================================================
  // 9. Counter-melody
  // =============================================================================================
  function composeCounter(base, ctx, sections, lead, bass, inst) {
    const M = ctx.M;
    const out = [];
    const leadS = makeSounder(lead), bassS = makeSounder(bass);
    const leadP = makePrev(lead), bassP = makePrev(bass);
    const range = LEAD_RANGE[inst.counter] || [55, 79];
    let cHi = Math.min(ctx.leadLo + 9, range[1]);
    let cLo = Math.max(cHi - 19, range[0] - 5, 48);
    if (cHi - cLo < 12) cLo = cHi - 12;
    const center = (cLo + cHi) / 2;
    ctx.counterRange = [cLo, cHi];
    const mrng = base.fork('counter:mode');
    for (const sec of sections) {
      if (!sec.play.counter) continue;
      const key = secKey(sec);
      let mode = 'sustain';
      if (sec.name === 'A' && sec.isFinalA && mrng.chance(0.45)) mode = 'harmonize';
      else if ((sec.name === 'A' || sec.name === 'outro') && mrng.chance(0.55)) mode = 'answer';
      else if (sec.name === 'breakdown') mode = 'sustain';
      else if (mrng.chance(0.35)) mode = 'answer';
      if (ctx.styleId === 'ending' && sec.name === 'A' && mrng.chance(0.4)) mode = 'harmonize';
      // ---- rhythm
      const rh = [];
      const unit = M.key === '3/4' ? 144 : M.key === '4/4' ? 96 : M.key === '6/8' ? 72 : 144;
      const secEnd = sec.startTick + sec.lengthTicks;
      if (mode === 'harmonize') {
        const ln = lead.filter((n) => n.tick >= sec.startTick && n.tick < secEnd);
        for (let i = 0; i < ln.length; i++) {
          const n = ln[i];
          if (n.dur < 20 && i > 0) continue;
          rh.push({ tick: n.tick, dur: n.dur });
        }
      } else {
        for (const slot of sec.chords) {
          for (let t = slot.startTick; t < slot.startTick + slot.durTicks; t += unit) {
            const d = Math.min(unit, slot.startTick + slot.durTicks - t);
            rh.push({ tick: t, dur: d });
          }
        }
        if (mode === 'answer') {
          // fill the lead's long notes / rests with a short answering figure
          const res = [];
          for (const r of rh) {
            const ln = leadS(r.tick);
            const lnEnd = ln ? ln.tick + ln.dur : r.tick;
            const quiet = !ln || (ln.tick <= r.tick && lnEnd >= r.tick + r.dur);
            if (quiet && r.dur >= 2 * M.beat / (M.compound ? 1.5 : 1) && r.dur >= 72) {
              const step = 24;
              res.push({ tick: r.tick, dur: r.dur / 2 });
              for (let t = r.tick + r.dur / 2; t < r.tick + r.dur; t += step) res.push({ tick: t, dur: step, fig: true });
            } else res.push(r);
          }
          rh.length = 0;
          for (const x of res) rh.push(x);
        }
      }
      if (!rh.length) continue;
      // ---- pitches (Viterbi)
      const cx = rh.map((r) => {
        const L = leadS(r.tick), B = bassS(r.tick), Lp = leadP(r.tick), Bp = bassP(r.tick);
        return { L: L ? L.midi : null, Lp: Lp ? Lp.midi : null, Lon: !!(L && L.tick === r.tick), B: B ? B.midi : null, Bp: Bp ? Bp.midi : null, Bon: !!(B && B.tick === r.tick) };
      });
      const cands = rh.map((r) => {
        const ch = chordAt(sec, r.tick).chord;
        const strong = ((r.tick - sec.startTick) % M.beat) === 0;
        const L = leadS(r.tick), B = bassS(r.tick);
        const list = candidatesFor(Math.round(center), ch, key, cLo, cHi, { span: 12 });
        for (const c of list) {
          let u = Math.abs(c.m - center) * 0.04;
          if (!c.chord) u += strong ? 8 : 0.6;
          if (L) {
            if (c.m >= L.midi) u += 9;
            else {
              const ic = mod12(L.midi - c.m);
              if (ic === 3 || ic === 4 || ic === 8 || ic === 9) u += mode === 'harmonize' && (ic === 3 || ic === 4) ? -0.4 : 0;
              else if (ic === 7) u += 1.3;
              else if (ic === 0) u += 3;
              else if (ic === 5) u += 2.2;
              else u += strong ? 5 : 1.5;
              if (L.midi - c.m > 16) u += 0.8;
              if (L.midi - c.m > 20) u += 2;
            }
          }
          if (B) {
            if (c.m - B.midi < 3) u += 5;
            const ib = mod12(c.m - B.midi);
            if (strong && (ib === 1 || ib === 2 || ib === 6 || ib === 11)) u += 1.5;
          }
          c.u = u;
          c.L = L ? L.midi : null; c.B = B ? B.midi : null;
        }
        return list;
      });
      const pair = (i, a, b) => {
        let c = intervalCost(b.m - a.m) * 0.8;
        const cm = b.m - a.m;
        if (rh[i].fig && cm === 0) c += 1.6;
        const X = cx[i];
        if (cm !== 0 && X.Lon && X.L !== null && X.Lp !== null) {
          const lm = X.L - X.Lp;
          if (lm !== 0 && sign(lm) === sign(cm)) {
            c += 0.25;
            const i1 = mod12(X.Lp - a.m), i2 = mod12(X.L - b.m);
            if (i1 === i2 && (i1 === 0 || i1 === 7)) c += 30;
            if ((i2 === 0 || i2 === 7) && Math.abs(lm) > 2) c += 1.5;
          } else if (lm !== 0) c -= 0.3;
        }
        if (cm !== 0 && X.Bon && X.B !== null && X.Bp !== null) {
          const bm = X.B - X.Bp;
          if (bm !== 0 && sign(bm) === sign(cm)) {
            const i1 = mod12(a.m - X.Bp), i2 = mod12(b.m - X.B);
            if (i1 === i2 && (i1 === 0 || i1 === 7)) c += 30;
          }
        }
        return c;
      };
      const triple = (i, a, b, c) => {
        let cost = 0;
        const i1 = b.m - a.m, i2 = c.m - b.m;
        if (Math.abs(i1) >= 5 && !(sign(i2) === -sign(i1) && Math.abs(i2) <= 2)) cost += 3;
        if (!b.chord && !(Math.abs(i1) <= 2 && Math.abs(i2) <= 2 && i1 !== 0 && i2 !== 0)) cost += 7;
        return cost;
      };
      const path = viterbi(cands, pair, triple);
      const vb = 0.62 * (0.85 + 0.25 * sec.intensity);
      rh.forEach((r, i) => {
        const c = cands[i][path[i]];
        const strong = ((r.tick - sec.startTick) % M.beat) === 0;
        const note = { tick: r.tick, dur: Math.max(6, r.fig ? r.dur - 4 : r.dur - 2), midi: c.m, vel: r2(clamp(vb * (strong ? 1 : 0.88) * (r.fig ? 1.05 : 1), 0.25, 1)) };
        if (!inArr(NO_VIBRATO, inst.counter) && note.dur >= 96) note.vibrato = r2(ctx.SD.vib * 0.6);
        out.push(note);
      });
    }
    return out;
  }

  // =============================================================================================
  // 10. Harmony comping and pad
  // =============================================================================================
  const COMP = {
    '4/4': {
      stab24: [[48, 36], [144, 36]], offbeat8: [[24, 14], [72, 14], [120, 14], [168, 14]],
      pulse8: [[0, 18], [24, 18], [48, 18], [72, 18], [96, 18], [120, 18], [144, 18], [168, 18]],
      tresillo: [[0, 62], [72, 62], [144, 42]], battleSync: [[0, 30], [36, 30], [72, 40], [120, 20], [144, 40]],
      charleston: [[0, 30], [72, 20]],
    },
    '3/4': { waltz: [[48, 40], [96, 40]], stab24: [[48, 40], [96, 40]] },
    '6/8': { lilt: [[24, 20], [48, 20], [96, 20], [120, 20]] },
  };
  COMP['12/8'] = { lilt: COMP['6/8'].lilt.concat(COMP['6/8'].lilt.map((h) => [h[0] + 144, h[1]])) };

  // Theory.voiceChord, re-tried without parallels when it could not avoid them.
  function voiceSafe(chord, prev, opts) {
    const v = T.voiceChord(chord, prev, opts);
    if (!prev || prev.length !== v.length || !T.findParallels(prev, v).length) return v;
    let best = v, bestCost = 1e9;
    const span = [[opts.low, opts.high], [opts.low + 2, opts.high + 2], [opts.low - 2, opts.high - 2], [opts.low + 4, opts.high + 4], [opts.low - 4, opts.high - 4]];
    for (const sp of span) {
      for (const pv of [prev, null]) {
        const w = T.voiceChord(chord, pv, { voices: opts.voices, low: sp[0], high: sp[1], prevChord: opts.prevChord });
        if (w.length !== prev.length || T.findParallels(prev, w).length) continue;
        let c = 0;
        for (let k = 0; k < w.length; k++) c += Math.abs(w[k] - prev[k]);
        if (c < bestCost) { bestCost = c; best = w; }
      }
    }
    return best;
  }

  function composeHarmony(base, ctx, sections, inst, lead) {
    const M = ctx.M;
    const out = [];
    const prng = base.fork('comp:patterns');
    const pats = {};
    const hHi = clamp(ctx.leadLo + 12, 67, 76);
    const hLo = Math.max(48, hHi - 21);
    ctx.harmRange = [hLo, hHi];
    const chip = inArr(CHIP, inst.harmony);
    let prev = null, prevChord = null;
    const leadS = makeSounder(lead);
    for (const sec of sections) {
      if (!sec.play.harmony) { prev = null; continue; }
      const n = sec.name;
      let pname = pats[n];
      if (!pname) {
        let list = (n === 'B' || n === 'C' || n === 'bridge') ? ctx.SD.compB[M.key] : ctx.SD.comp[M.key];
        if (n === 'breakdown' || (n === 'intro' && prng.chance(0.5))) list = [['sustain', 1]];
        if (n === 'outro') list = ctx.SD.comp[M.key];
        list = list.filter((r) => r[0] === 'sustain' || r[0] === 'broken' || (r[0] === 'arpField' && chip) || (COMP[M.key] && COMP[M.key][r[0]]));
        if (!list.length) list = [['sustain', 1]];
        pname = prng.weighted(list);
        pats[n] = pname;
      }
      const voices = pname === 'sustain' || pname === 'broken' ? (inArr(['strings', 'organ', 'epiano', 'choir', 'harp'], inst.harmony) ? 4 : 3) : 3;
      const vb = (pname === 'sustain' ? 0.5 : 0.56) * (0.8 + 0.3 * sec.intensity);
      for (let ci = 0; ci < sec.chords.length; ci++) {
        const slot = sec.chords[ci];
        const v = voiceSafe(slot.chord, prev, { voices, low: hLo, high: hHi, prevChord });
        prev = v; prevChord = slot.chord;
        const s = slot.startTick, e = s + slot.durTicks;
        const lastOfSong = sec.name === 'outro' && ci === sec.chords.length - 1;
        if (pname === 'sustain' || lastOfSong) {
          for (const m of v) out.push({ tick: s, dur: slot.durTicks - 2, midi: m, vel: r2(vb) });
          continue;
        }
        if (pname === 'arpField') {
          const step = M.compound ? 72 : M.key === '3/4' ? 48 : 96;
          for (let t = s; t < e; t += step) {
            out.push({ tick: t, dur: Math.min(step, e - t) - 4, midi: v[0], vel: r2(vb * 0.9), arp: v.map((x) => x - v[0]) });
          }
          continue;
        }
        if (pname === 'broken') {
          const step = M.compound ? 24 : (ctx.bpm > 110 ? 24 : 24);
          const span = M.compound ? M.beat : M.key === '3/4' ? M.bar : M.half;
          for (let t0 = s; t0 < e; t0 += span) {
            for (let k = 0; k < v.length; k++) {
              const t = t0 + k * step;
              if (t >= e || t >= t0 + span) break;
              out.push({ tick: t, dur: Math.min(t0 + span, e) - t - 2, midi: v[k], vel: r2(vb * (k === 0 ? 1 : 0.85)) });
            }
          }
          continue;
        }
        const pat = COMP[M.key][pname];
        const firstBar = Math.floor((s - sec.startTick) / M.bar);
        const lastBar = Math.floor((e - 1 - sec.startTick) / M.bar);
        for (let b = firstBar; b <= lastBar; b++) {
          const bs = sec.startTick + b * M.bar;
          for (const h of pat) {
            const t = bs + h[0];
            if (t < s || t >= e) continue;
            const d = Math.min(h[1], e - t - 1);
            if (d < 6) continue;
            const L = leadS(t);
            for (const m of v) {
              if (L && L.midi === m) continue;
              out.push({ tick: t, dur: d, midi: m, vel: r2(vb * ((t - sec.startTick) % M.beat === 0 ? 1 : 0.9)) });
            }
          }
        }
      }
    }
    return out;
  }

  function composePad(base, ctx, sections, inst) {
    const out = [];
    const high = inst.pad === 'choir' ? 74 : 72;
    const low = high - 17;
    ctx.padRange = [low, high];
    let prev = null, prevChord = null;
    for (const sec of sections) {
      if (!sec.play.pad) { prev = null; continue; }
      const vb = 0.48 * (0.8 + 0.3 * sec.intensity);
      let cur = null;
      for (const slot of sec.chords) {
        if (cur && T.sameChord(cur.chord, slot.chord)) { cur.notes.forEach((x) => { x.dur += slot.durTicks; }); continue; }
        const v = voiceSafe(slot.chord, prev, { voices: 3, low, high, prevChord });
        prev = v; prevChord = slot.chord;
        const notes = v.map((m) => ({ tick: slot.startTick, dur: slot.durTicks - 2, midi: m, vel: r2(vb) }));
        notes.forEach((x) => out.push(x));
        cur = { chord: slot.chord, notes };
      }
    }
    return out;
  }

  // =============================================================================================
  // 11. Arpeggio channel
  // =============================================================================================
  function composeArp(base, ctx, sections, inst, lead) {
    const M = ctx.M;
    const out = [];
    const rng = base.fork('arp');
    const chip = inArr(CHIP, inst.arp);
    const field = chip && rng.chance(0.4);
    const shape = rng.weighted([['up', 3], ['updown', 2], ['down', 1], ['broken', 2], ['alberti', 1.5]]);
    const fast = M.compound ? ctx.bpm <= 110 : M.key === '3/4' ? ctx.bpm <= 120 : ctx.bpm <= 150;
    const step = fast ? 12 : 24;
    const aHi = Math.min(84, ctx.leadLo + 14), aLo = aHi - 19;
    ctx.arpRange = [aLo, aHi];
    const leadS = makeSounder(lead);
    for (const sec of sections) {
      if (!sec.play.arp) continue;
      const vb = 0.44 * (0.8 + 0.3 * sec.intensity);
      for (const slot of sec.chords) {
        const s = slot.startTick, e = s + slot.durTicks;
        const tones = T.chordMidisInRange(slot.chord, aLo, aHi).slice(0, 5);
        if (!tones.length) continue;
        if (field) {
          const st = M.beat;
          for (let t = s; t < e; t += st) {
            const t0 = tones[0];
            out.push({ tick: t, dur: Math.min(st, e - t) - 3, midi: t0, vel: r2(vb), arp: tones.slice(0, 4).map((x) => x - t0) });
          }
          continue;
        }
        let seq;
        const tt = tones.slice(0, 4);
        if (shape === 'up') seq = tt;
        else if (shape === 'down') seq = tt.slice().reverse();
        else if (shape === 'updown') seq = tt.concat(tt.slice(1, -1).reverse());
        else if (shape === 'broken') seq = tt.length >= 3 ? [tt[0], tt[2], tt[1], tt[2]] : tt;
        else seq = tt.length >= 3 ? [tt[0], tt[2], tt[1], tt[2], tt[0], tt[3] || tt[2], tt[1], tt[2]] : tt;
        let k = 0;
        for (let t = s; t < e; t += step, k++) {
          const relBeat = (t - sec.startTick) % M.beat;
          // thin out under a busy lead
          let busy = 0;
          for (let x = t; x < t + M.beat; x += 12) { const L = leadS(x); if (L && L.tick === x) busy++; }
          if (busy >= 3 && (k % 2 === 1)) continue;
          let m = seq[k % seq.length];
          const L = leadS(t);
          if (L && Math.abs(L.midi - m) <= 2 && L.midi !== m) continue;
          out.push({ tick: t, dur: step - 3, midi: m, vel: r2(vb * (relBeat === 0 ? 1.12 : 0.92)) });
        }
      }
    }
    return out;
  }

  // =============================================================================================
  // 12b. Drum composer
  // =============================================================================================
  function drumFill(rng, M, big) {
    // returns [[stepIndex (16th grid), line, velocity]]
    const steps = M.bar / 12;
    const out = [];
    const f = rng.weighted([['snare', 2], ['toms', 2], ['mixed', 1.5]]);
    const start = big ? (M.key === '4/4' ? 8 : M.key === '3/4' ? 4 : M.key === '6/8' ? 6 : 12) : (M.key === '4/4' ? 12 : M.key === '3/4' ? 8 : M.key === '6/8' ? 6 : 18);
    const toms = ['T1', 'T2', 'T3', 'T4'];
    let k = 0;
    const stepInc = M.compound ? 2 : 1;
    const n = Math.ceil((steps - start) / stepInc);
    for (let s = start; s < steps; s += stepInc, k++) {
      if (M.compound === false && big && s < start + 4 && s % 2 === 1) continue;
      const vel = 0.55 + 0.4 * (k / Math.max(1, n - 1));
      let line = 'S';
      if (f === 'toms') line = toms[Math.min(3, Math.floor(4 * k / Math.max(1, n)))];
      else if (f === 'mixed') line = k < n / 2 ? 'S' : toms[Math.min(3, Math.floor(4 * (k - n / 2) / Math.max(1, n / 2)))];
      out.push([s, line, vel]);
    }
    return { start, hits: out };
  }

  function composeDrums(base, ctx, sections, inst) {
    const M = ctx.M;
    const out = [];
    const prng = base.fork('drums:patterns');
    const frng = base.fork('drums:fills');
    const table = DRUMS[M.key];
    const pats = {};
    let prevPlayed = false;
    for (const sec of sections) {
      if (!sec.play.drums) { prevPlayed = false; continue; }
      const n = sec.name;
      let pname = pats[n];
      if (!pname) {
        let list = (n === 'B' || n === 'C' || n === 'bridge') ? ctx.SD.drumsB[M.key] : ctx.SD.drums[M.key];
        list = (list || []).filter((r) => table[r[0]]);
        if (!list.length) list = [[Object.keys(table)[0], 1]];
        pname = prng.weighted(list);
        pats[n] = pname;
      }
      const pat = table[pname];
      const steps = M.bar / 12;
      const I = sec.intensity;
      const sparseIntro = n === 'intro' && sec.bars > 1 && frng.chance(0.5);
      const finalBar = n === 'outro' ? Math.round((sec.chords[sec.chords.length - 1].startTick - sec.startTick) / M.bar) : -1;
      for (let b = 0; b < sec.bars; b++) {
        const bs = sec.startTick + b * M.bar;
        const lastBar = b === sec.bars - 1;
        if (n === 'outro' && b >= finalBar) {
          // one final hit on the downbeat of the closing tonic, then silence (the cymbal rings out)
          if (b === finalBar) out.push({ tick: bs, dur: Math.min(96, sec.startTick + sec.lengthTicks - bs), midi: DRUM_NOTE.C, vel: r2(0.85 * (0.8 + 0.25 * I)) }, { tick: bs, dur: 24, midi: DRUM_NOTE.K, vel: r2(0.9 * (0.8 + 0.25 * I)) });
          continue;
        }
        const phraseEnd = (b + 1) % 4 === 0 || lastBar || b === finalBar - 1;
        const bigFill = lastBar || (b + 1) % 8 === 0 || b === finalBar - 1;
        let fill = null;
        if (b === finalBar - 1) fill = drumFill(frng, M, true);
        else if (phraseEnd && n !== 'intro' && n !== 'breakdown' && frng.chance(bigFill ? 0.9 : 0.55)) fill = drumFill(frng, M, bigFill && frng.chance(0.75));
        if (n === 'intro' && lastBar && frng.chance(0.8)) fill = drumFill(frng, M, false);
        if (sparseIntro && b < sec.bars - 1) {
          // sparse intro groove: hats/ride only
          for (let s = 0; s < steps; s += M.compound ? 2 : 2) out.push({ tick: bs + s * 12, dur: 12, midi: DRUM_NOTE.H, vel: r2(0.45 * (0.8 + 0.25 * I)) });
          continue;
        }
        const crash = b === 0 && (n !== 'intro') && (prevPlayed || n !== 'outro');
        const lines = Object.keys(pat);
        for (const line of lines) {
          const str = pat[line];
          for (let s = 0; s < steps && s < str.length; s++) {
            const ch = str[s];
            if (ch === '.') continue;
            if (fill && s >= fill.start && line !== 'K') continue;
            if (crash && s === 0 && (line === 'H' || line === 'R' || line === 'P')) continue;
            let vel = DRUM_VEL[ch] || 0.8;
            vel *= 0.8 + 0.25 * I;
            if (n === 'breakdown') vel *= 0.7;
            out.push({ tick: bs + s * 12, dur: 12, midi: DRUM_NOTE[line], vel: r2(clamp(vel, 0.1, 1)) });
          }
        }
        if (crash) out.push({ tick: bs, dur: 24, midi: DRUM_NOTE.C, vel: r2(0.82 * (0.8 + 0.25 * I)) });
        if (fill) for (const h of fill.hits) out.push({ tick: bs + h[0] * 12, dur: 12, midi: DRUM_NOTE[h[1]], vel: r2(clamp(h[2] * (0.8 + 0.25 * I), 0.1, 1)) });
      }
      prevPlayed = true;
    }
    return out;
  }

  // =============================================================================================
  // 13c. Ending: every part closes together on the downbeat of the final tonic chord
  // =============================================================================================
  // Notes crossing the final downbeat are cut (nothing holds a leading tone or a 7th into the
  // tonic), later onsets are removed (no 8ths running into a hard stop), then each part plays one
  // last note/chord on the downbeat that rings for the rest of the song: lead on a tonic-chord
  // tone (preferably the tonic), bass on the root, harmony/pad on a voice-led tonic chord,
  // counter/arp on consonant tonic tones, drums crash + kick.
  function isParallel(a0, a1, b0, b1) {
    if (a0 === null || b0 === null) return false;
    const da = a1 - a0, db = b1 - b0;
    if (!da || !db || sign(da) !== sign(db)) return false;
    const i0 = mod12(a0 - b0), i1 = mod12(a1 - b1);
    return i0 === i1 && (i0 === 0 || i0 === 7);
  }

  function finalizeEnding(ctx, sections, parts, inst) {
    const sec = sections[sections.length - 1];
    const fin = sec.chords[sec.chords.length - 1];
    const down = fin.startTick, len = sec.startTick + sec.lengthTicks - down;
    const ch = fin.chord;
    const cut = (notes) => {
      const keep = [];
      for (const n of notes) {
        if (n.tick >= down) continue;
        if (n.tick + n.dur > down) n.dur = down - n.tick;
        if (n.dur > 0) keep.push(n);
      }
      keep.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
      return keep;
    };
    const lastMidi = (notes) => (notes.length ? notes[notes.length - 1].midi : null);
    const tonesIn = (lo, hi) => T.chordMidisInRange(ch, lo, hi);
    // lead: keep the planned final note when it is a tonic-chord tone on the downbeat
    const oldLead = parts.lead;
    const planned = oldLead.find((n) => n.tick === down && inArr(ch.pcs, mod12(n.midi)));
    const lead = cut(oldLead);
    const lp = lastMidi(lead);
    let lm;
    if (planned) lm = planned.midi;
    else {
      let bc = 1e9;
      lm = tonesIn(ctx.leadLo, ctx.leadHi)[0];
      for (const m of tonesIn(ctx.leadLo, ctx.leadHi)) {
        const c = (lp === null ? Math.abs(m - (ctx.leadLo + ctx.leadHi) / 2) : intervalCost(m - lp) + Math.abs(m - lp) * 0.1) + (mod12(m) === ch.root ? 0 : mod12(m) === ch.pcs[1] ? 1.5 : 3);
        if (c < bc) { bc = c; lm = m; }
      }
    }
    const lv = { tick: down, dur: len, midi: lm, vel: planned ? planned.vel : 0.86 };
    if (!inArr(NO_VIBRATO, inst.lead)) lv.vibrato = r2(ctx.SD.vib);
    lead.push(lv);
    parts.lead = lead;
    // bass: tonic root, octave chosen to avoid parallels with the lead's final move
    const bass = cut(parts.bass);
    const bp = lastMidi(bass);
    let bm = null, bc = 1e9;
    for (let m = BASS_LO; m <= BASS_HI; m++) {
      if (mod12(m) !== ch.root) continue;
      let c = bp === null ? Math.abs(m - 38) : Math.abs(m - bp);
      if (isParallel(lp, lm, bp, m)) c += 50;
      if (m < 31) c += 4;
      if (c < bc) { bc = c; bm = m; }
    }
    bass.push({ tick: down, dur: len, midi: bm, vel: 0.84 });
    parts.bass = bass;
    // harmony / pad: voice-led tonic chord
    const lastGroup = (notes) => {
      if (!notes.length) return null;
      const t = notes[notes.length - 1].tick;
      return notes.filter((n) => n.tick === t).map((n) => n.midi).sort((a, b) => a - b);
    };
    const prevChordObj = sec.chords.length > 1 ? sec.chords[sec.chords.length - 2].chord : null;
    for (const role of ['harmony', 'pad']) {
      if (!parts[role]) continue;
      const notes = cut(parts[role]);
      if (sec.play[role] && ctx[role === 'harmony' ? 'harmRange' : 'padRange']) {
        const r = ctx[role === 'harmony' ? 'harmRange' : 'padRange'];
        const prev = lastGroup(notes);
        const voices = role === 'pad' ? 3 : clamp(prev ? prev.length : 4, 3, 4);
        const v = voiceSafe(ch, prev && prev.length === voices ? prev : null, { voices, low: r[0], high: r[1], prevChord: prevChordObj });
        for (const m of v) notes.push({ tick: down, dur: len - 2, midi: m, vel: role === 'pad' ? 0.5 : 0.56 });
      }
      parts[role] = notes;
    }
    // counter: a consonant tonic-chord tone below the lead, no parallels with lead or bass
    if (parts.counter) {
      const notes = cut(parts.counter);
      const playing = sec.play.counter && notes.length && notes[notes.length - 1].tick >= sec.startTick - ctx.M.bar;
      if (playing && ctx.counterRange) {
        const cp = lastMidi(notes);
        let best = null, bcc = 1e9;
        for (const m of tonesIn(ctx.counterRange[0], ctx.counterRange[1])) {
          if (m > lm - 3 || m < bm + 3) continue;
          const ic = mod12(lm - m);
          let c = Math.abs(m - cp) * 0.3 + (ic === 3 || ic === 4 || ic === 8 || ic === 9 ? 0 : ic === 7 ? 1 : 3);
          if (isParallel(lp, lm, cp, m) || isParallel(cp, m, bp, bm)) c += 50;
          if (c < bcc) { bcc = c; best = m; }
        }
        if (best !== null) notes.push({ tick: down, dur: len, midi: best, vel: 0.6 });
      }
      parts.counter = notes;
    }
    // arp: one final chord tone ringing (no running figure into the stop)
    if (parts.arp) {
      const notes = cut(parts.arp);
      if (sec.play.arp && ctx.arpRange) {
        const ap = lastMidi(notes);
        const ts = tonesIn(ctx.arpRange[0], ctx.arpRange[1]).filter((m) => mod12(m) === ch.root);
        if (ts.length) {
          ts.sort((a, b) => Math.abs(a - (ap === null ? a : ap)) - Math.abs(b - (ap === null ? b : ap)));
          notes.push({ tick: down, dur: len, midi: ts[0], vel: 0.48 });
        }
      }
      parts.arp = notes;
    }
    // drums: crash + kick on the final downbeat only
    if (parts.drums) {
      const notes = parts.drums.filter((n) => n.tick < down);
      if (sec.play.drums) {
        notes.push({ tick: down, dur: Math.min(96, len), midi: DRUM_NOTE.C, vel: 0.86 }, { tick: down, dur: 24, midi: DRUM_NOTE.K, vel: 0.9 });
      }
      parts.drums = notes;
    }
  }

  // =============================================================================================
  // 13b. Mix, swing, cleanup
  // =============================================================================================
  const MIX = {
    lead: { volume: 0.86, pan: 0, echo: 0.35 },
    counter: { volume: 0.64, pan: -0.35, echo: 0.3 },
    harmony: { volume: 0.4, pan: 0.25, echo: 0.25 },
    pad: { volume: 0.36, pan: 0, echo: 0.4 },
    arp: { volume: 0.4, pan: 0.4, echo: 0.45 },
    bass: { volume: 0.8, pan: 0, echo: 0 },
    drums: { volume: 0.64, pan: 0, echo: 0.06 },
  };
  const DRUM_KIT_VOL = { kit: 0.64, kitRock: 0.5, kitSoft: 0.7 };
  const ROLE_ORDER = ['lead', 'counter', 'harmony', 'pad', 'arp', 'bass', 'drums'];

  function swingMap(t, off) {
    const b = Math.floor(t / 48) * 48;
    const x = t - b;
    if (x <= 24) return b + Math.round(x * (24 + off) / 24);
    return b + 24 + off + Math.round((x - 24) * (24 - off) / 24);
  }

  function applySwing(notes, swing) {
    const off = Math.round(swing * 24);
    if (!off) return;
    for (const n of notes) {
      const s = swingMap(n.tick, off), e = swingMap(n.tick + n.dur, off);
      n.tick = s;
      n.dur = Math.max(1, e - s);
    }
  }

  function cleanNotes(notes, role, totalTicks, loop) {
    const mono = role === 'lead' || role === 'counter' || role === 'bass' || role === 'arp';
    let list = notes.filter((n) => n.dur > 0 && n.tick >= 0 && n.tick < totalTicks);
    list.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
    if (mono) {
      const res = [];
      for (const n of list) {
        const last = res[res.length - 1];
        if (last && last.tick === n.tick) {
          if (role === 'bass' ? n.midi < last.midi : n.midi > last.midi) res[res.length - 1] = n;
          continue;
        }
        res.push(n);
      }
      for (let i = 0; i + 1 < res.length; i++) if (res[i].tick + res[i].dur > res[i + 1].tick) res[i].dur = res[i + 1].tick - res[i].tick;
      list = res;
    }
    for (const n of list) {
      n.tick = Math.round(n.tick);
      n.dur = Math.round(n.dur);
      n.midi = Math.round(n.midi);
      if (n.tick + n.dur > totalTicks) n.dur = totalTicks - n.tick;
      if (loop) {
        if (n.tick < loop.endTick && n.tick + n.dur > loop.endTick) n.dur = loop.endTick - n.tick;
        if (n.tick < loop.startTick && n.tick + n.dur > loop.startTick) n.dur = loop.startTick - n.tick;
      }
    }
    list = list.filter((n) => n.dur > 0);
    return list.map((n) => {
      const o = { tick: n.tick, dur: n.dur, midi: n.midi, vel: r2(clamp(n.vel, 0, 1)) };
      if (n.slide) o.slide = n.slide;
      if (n.vibrato) o.vibrato = r2(clamp(n.vibrato, 0, 1));
      if (n.arp && n.arp.length > 1) o.arp = n.arp.slice();
      return o;
    });
  }

  // =============================================================================================
  // 15. Analysis / stats (pure function of a Song object)
  // =============================================================================================
  function analyze(song) {
    const ts = song.timeSig || [4, 4];
    const compound = ts[1] === 8;
    const beat = compound ? 72 : 48;
    const ch = (role) => song.channels.find((c) => c.role === role);
    const lead = ch('lead'), bass = ch('bass'), counter = ch('counter'), harmony = ch('harmony');
    const secAt = (t) => { let s = song.sections[0]; for (const x of song.sections) if (x.startTick <= t) s = x; return s; };
    const chordAtT = (sec, t) => { let c = sec.chords[0]; for (const x of sec.chords) if (x.startTick <= t) c = x; return c; };
    const st = { strongTotal: 0, strongChord: 0, strongTension: 0, notes: 0, outOfKey: 0, outOfKeyUnjustified: 0, leaps: 0, leapsRecovered: 0, leapsRecoveredLoose: 0, tritoneLeaps: 0, maxLeap: 0, steps: 0, intervals: 0 };
    if (lead) {
      const ns = lead.notes;
      for (let i = 0; i < ns.length; i++) {
        const n = ns[i];
        const sec = secAt(n.tick);
        const c = chordAtT(sec, n.tick);
        const pc = mod12(n.midi);
        st.notes++;
        if (n.tick % beat === 0) {
          st.strongTotal++;
          if (inArr(c.pcs, pc)) st.strongChord++;
          else if (T.classifyTone(n.midi, c, sec.tonic, sec.mode) === 'tension') st.strongTension++;
        }
        if (!T.inScale(pc, sec.tonic, sec.mode)) {
          st.outOfKey++;
          if (!inArr(c.pcs, pc)) st.outOfKeyUnjustified++;
        }
        if (i > 0) {
          const iv = n.midi - ns[i - 1].midi;
          st.intervals++;
          if (Math.abs(iv) <= 2) st.steps++;
          st.maxLeap = Math.max(st.maxLeap, Math.abs(iv));
          if (Math.abs(iv) === 6) st.tritoneLeaps++;
          if (Math.abs(iv) >= 5 && i + 1 < ns.length) {
            st.leaps++;
            const iv2 = ns[i + 1].midi - n.midi;
            if (sign(iv2) === -sign(iv) && Math.abs(iv2) <= 2) st.leapsRecovered++;
            if (sign(iv2) === -sign(iv) && Math.abs(iv2) <= 4) st.leapsRecoveredLoose++;
          }
        }
      }
    }
    const par = (a, b) => {
      if (!a || !b) return null;
      const p = parallelList(a.notes, b.notes);
      return { moves: p.moves, parallels: p.list.length, rate: p.moves ? r3(p.list.length / p.moves) : 0 };
    };
    // harmony voicing parallels (consecutive onset groups of equal size)
    let hPar = 0, hPairs = 0;
    if (harmony) {
      const groups = [];
      for (const n of harmony.notes) {
        const g = groups[groups.length - 1];
        if (g && g.tick === n.tick) g.m.push(n.midi); else groups.push({ tick: n.tick, m: [n.midi] });
      }
      for (let i = 1; i < groups.length; i++) {
        const a = groups[i - 1].m.slice().sort((x, y) => x - y), b = groups[i].m.slice().sort((x, y) => x - y);
        if (a.length !== b.length || a.length < 2) continue;
        if (a.every((x, k) => x === b[k])) continue;
        hPairs++;
        hPar += T.findParallels(a, b).length;
      }
    }
    const ranges = {};
    const counts = {};
    for (const c of song.channels) {
      counts[c.id] = c.notes.length;
      if (!c.notes.length) continue;
      let lo = 999, hi = -1;
      for (const n of c.notes) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); }
      ranges[c.id] = [lo, hi];
    }
    const lastSec = song.sections[song.sections.length - 1];
    const lastChord = lastSec.chords[lastSec.chords.length - 1];
    let loopInfo = null;
    if (song.loop) {
      const sEnd = secAt(song.loop.endTick - 1), sStart = secAt(song.loop.startTick);
      const ce = chordAtT(sEnd, song.loop.endTick - 1), cs = chordAtT(sStart, song.loop.startTick);
      loopInfo = { endChord: ce.symbol, endFunc: ce.func, startChord: cs.symbol, startFunc: cs.func, barAligned: song.loop.startTick % song.ticksPerBar === 0 && song.loop.endTick % song.ticksPerBar === 0 };
    }
    let chordCount = 0;
    for (const s of song.sections) chordCount += s.chords.length;
    return {
      strongBeatChordToneRatio: st.strongTotal ? r3(st.strongChord / st.strongTotal) : 1,
      strongBeatChordOrTensionRatio: st.strongTotal ? r3((st.strongChord + st.strongTension) / st.strongTotal) : 1,
      outOfKeyRatio: st.notes ? r3(st.outOfKey / st.notes) : 0,
      outOfKeyUnjustified: st.outOfKeyUnjustified,
      leapRecoveryRatio: st.leaps ? r3(st.leapsRecovered / st.leaps) : 1,
      leapRecoveryLooseRatio: st.leaps ? r3(st.leapsRecoveredLoose / st.leaps) : 1,
      leaps: st.leaps, tritoneLeaps: st.tritoneLeaps, maxLeap: st.maxLeap,
      stepRatio: st.intervals ? r3(st.steps / st.intervals) : 1,
      parallelsLeadBass: par(lead, bass), parallelsLeadCounter: par(lead, counter), parallelsCounterBass: par(counter, bass),
      harmonyVoicingParallels: hPar, harmonyVoicingPairs: hPairs,
      ranges, noteCount: counts, chordCount,
      sections: song.sections.map((s) => s.name + ':' + Math.round(s.lengthTicks / song.ticksPerBar)).join(' '),
      finalChord: lastChord.roman, finalChordIsTonic: mod12(lastChord.root - lastSec.tonic) === 0,
      loop: loopInfo,
    };
  }

  // =============================================================================================
  // 16. compose()
  // =============================================================================================
  function compose(params) {
    const R = resolveParams(params);
    const p = R.p;
    const base = RNG.create(p.seed);
    const SD = STYLE_DEFS[p.style];
    const M = METERS[R.meterKey];
    const ctx = {
      p, SD, styleId: p.style, M, bpm: p.bpm, barSec: M.bar / TPB * 60 / p.bpm,
      home: { tonic: p.tonic, mode: p.mode },
    };
    ctx.progStyle = base.fork('progstyle:' + p.style).weighted(SD.prog);
    const tempoAdj = clamp((120 - p.bpm) / 110, -0.3, 0.5) * (M.compound ? 0.6 : 1);
    ctx.density = SD.density + (p.complexity - 0.5) * 0.8 + tempoAdj;
    ctx.turnFlavor = base.fork('turn').chance(0.65) ? 'dom7' : 'triad';
    ctx.swing = 0;
    if (SD.swing && !M.compound) {
      const sr = base.fork('swing');
      if (sr.chance(SD.swing.p) && (M.key === '4/4' || p.style === 'shop')) ctx.swing = r2(sr.float(SD.swing.range[0], SD.swing.range[1]));
    }

    // form, keys, harmony
    const form = planForm(base.fork('form'), ctx);
    const sections = form.sections;
    planKeys(base.fork('keys'), ctx, form);
    const themesH = {};
    for (const sec of sections) {
      if (!themesH[sec.name]) themesH[sec.name] = planThemeHarmony(base.fork('harmony:' + sec.name), ctx, sec.name, sec.bars, secKey(sec));
    }
    for (const sec of sections) sec.chords = instantiateChords(ctx, sec, themesH[sec.name]);
    const loop = form.noLoop ? null : { startTick: form.loopStart.startTick, endTick: form.loopEnd.startTick + form.loopEnd.lengthTicks };
    for (let i = 0; i < sections.length; i++) {
      const cur = sections[i];
      const tgt = loop && cur === form.loopEnd ? form.loopStart : sections[i + 1];
      connectSections(ctx, cur, tgt);
    }

    // arrangement and parts
    const inst = planArrangement(base.fork('instruments:' + p.style), ctx);
    planPresence(base.fork('presence'), ctx, sections, inst);
    const leadRes = composeLead(base, ctx, sections, themesH, inst);
    const parts = { lead: leadRes.notes };
    parts.bass = composeBass(base, ctx, sections, parts.lead);
    if (inst.counter) parts.counter = composeCounter(base, ctx, sections, parts.lead, parts.bass, inst);
    parts.harmony = composeHarmony(base, ctx, sections, inst, parts.lead);
    if (inst.pad) parts.pad = composePad(base, ctx, sections, inst);
    if (inst.arp) parts.arp = composeArp(base, ctx, sections, inst, parts.lead);
    parts.drums = composeDrums(base, ctx, sections, inst);
    finalizeEnding(ctx, sections, parts, inst);

    const totalTicks = form.totalTicks;
    const channels = [];
    for (const role of ROLE_ORDER) {
      if (!parts[role] || !inst[role]) continue;
      if (ctx.swing) applySwing(parts[role], ctx.swing);
      const mx = MIX[role];
      const notes = cleanNotes(parts[role], role, totalTicks, loop);
      let pan = mx.pan;
      if (role === 'harmony' && (inst.harmony === 'strings' || inst.harmony === 'choir')) pan = 0;
      let echo = mx.echo;
      if (SD.echo.mix[1] >= 0.3 && role !== 'bass' && role !== 'drums') echo = Math.min(1, echo + 0.15);
      const volume = role === 'drums' ? (DRUM_KIT_VOL[inst.drums] || mx.volume) : mx.volume;
      channels.push({ id: role, name: CH_NAMES[role], role, instrument: inst[role], volume, pan, echo: r2(echo), notes });
    }

    const erng = base.fork('echo');
    const delay = clamp(Math.round(erng.float(SD.echo.delay[0], SD.echo.delay[1]) / 16) * 16, 16, 240);
    const echo = { delayMs: delay, feedback: r2(erng.float(SD.echo.fb[0], SD.echo.fb[1])), mix: r2(erng.float(SD.echo.mix[0], SD.echo.mix[1])) };

    const song = {
      format: 'c16-song', version: 1,
      seed: p.seed,
      params: { seed: p.seed, style: p.style, tonic: p.tonic, mode: p.mode, bpm: p.bpm, length: p.length, complexity: p.complexity },
      title: makeTitle(base.fork('title:' + p.style), p.style),
      style: p.style,
      tonic: p.tonic, mode: p.mode,
      keyName: T.keyName(p.tonic, p.mode),
      bpm: p.bpm,
      timeSig: M.sig.slice(),
      ticksPerBeat: TPB,
      ticksPerBar: M.bar,
      swing: ctx.swing,
      totalTicks,
      durationSec: r3(totalTicks / TPB * 60 / p.bpm),
      loop,
      echo,
      sections: sections.map((s) => ({
        id: s.id, name: s.name, label: s.label, startTick: s.startTick, lengthTicks: s.lengthTicks, tonic: s.tonic, mode: s.mode,
        chords: s.chords.map((c) => ({
          startTick: c.startTick, durTicks: c.durTicks, roman: c.chord.roman, symbol: c.chord.symbol, root: c.chord.root,
          quality: c.chord.quality, pcs: c.chord.pcs.slice(), func: c.chord.func,
        })),
      })),
      channels,
    };
    const a = analyze(song);
    song.stats = Object.assign({ meter: M.key, progStyle: ctx.progStyle, form: themesH.A ? themesH.A.form : null }, a);
    return song;
  }

  return { STYLES, LENGTHS, compose, analyze };
});
