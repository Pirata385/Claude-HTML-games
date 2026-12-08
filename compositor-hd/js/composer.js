/*
 * Compositor HD — procedural composer (HD.Composer).  DESIGN.md §3.4, §4, §6, §7.
 *
 * compose(params) -> Song v2 ('hd-song'). Deterministic: every random decision flows through an
 * HD.RNG fork per concern ('form', 'harmony:<type>', 'hook', 'lead:<type>', 'counter', 'chords',
 * 'arp', 'bass', 'drums', 'drums:humanize', 'fx', 'mix', 'title:<genre>' ...). No Math.random,
 * no Date, no transcendental Math functions, no rng.gaussian; numbers in the JSON are rounded (r3).
 * Complexity never reaches the form, the title or the drums.
 *
 * Pipeline: params -> form (fitted to the duration target) -> section energies -> harmony per section
 * type (genre archetypes, Theory fallback, colour extensions, lift, turnaround, final tonic) ->
 * drums (grooves by energy, variations, fills, crashes, rolls, build, drop gap) -> bass (14 styles) ->
 * comping (12 styles, voiceChordStyle) -> pad/arp -> lead (topline / loop / riff / drop; memorised
 * hook realised with a 2nd-order Viterbi) -> counter, vocal chops -> transitions/fx/texture ->
 * ending -> swing/humanize -> clean -> mix/buses/fx/master -> analyze.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rng.js'), require('./theory.js'), require('./genres.js'));
  else { root.HD = root.HD || {}; root.HD.Composer = factory(root.HD.RNG, root.HD.Theory, root.HD.Genres); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (RNG, Theory, Genres) {
  'use strict';
  const T = Theory;
  const Gn = Genres;

  // =============================================================================================
  // 1. Utilities
  // =============================================================================================
  const TPB = 96;
  const VERSION = 1;
  const STEP = 24; // one 16th

  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function mod12(n) { return ((n % 12) + 12) % 12; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function sign(x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }
  function inArr(arr, v) { return arr.indexOf(v) >= 0; }
  function has(obj, k) { return !!obj && Object.prototype.hasOwnProperty.call(obj, k); }
  // octave-fold a pitch into [lo, hi] (keeps the pitch class when the range spans an octave)
  function fold(m, lo, hi) {
    while (m < lo) m += 12;
    while (m > hi) m -= 12;
    return m < lo ? lo : m;
  }

  const METERS = {
    '4/4': { key: '4/4', sig: [4, 4], bar: 384, beat: 96, beats: 4, steps: 16, spb: 4, compound: false },
    '6/8': { key: '6/8', sig: [6, 8], bar: 288, beat: 144, beats: 2, steps: 12, spb: 6, compound: true },
    '12/8': { key: '12/8', sig: [12, 8], bar: 576, beat: 144, beats: 4, steps: 24, spb: 6, compound: true },
  };

  // Rhythm strings: 'x' onset, '-' sustain, '.' rest; one char per 16th. -> [{s, d}] in steps.
  function rhythm(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      if (str[i] !== 'x' && str[i] !== 'X') continue;
      let d = 1;
      while (i + d < str.length && str[i + d] === '-') d++;
      out.push({ s: i, d, acc: str[i] === 'X' });
    }
    return out;
  }
  // Onset steps of a grid string ('x' or any velocity char)
  function onsets(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) if (str[i] !== '.' && str[i] !== '-') out.push(i);
    return out;
  }

  const MONO_ROLES = ['bass', 'lead', 'counter', 'vox'];
  const ACOUSTIC_DRUMS = ['indieRock', 'rock', 'punk', 'metal', 'boomBap', 'lofi'];
  const ELECTRONIC = ['house', 'techno', 'dnb', 'synthwave', 'edm'];
  const GUITAR_GENRES = ['indieRock', 'rock', 'punk'];

  function noteObj(tick, dur, midi, vel, extra) {
    const n = { tick, dur, midi, vel };
    if (extra) for (const k of Object.keys(extra)) if (extra[k] !== undefined && extra[k] !== null && extra[k] !== false) n[k] = extra[k];
    return n;
  }

  // =============================================================================================
  // 2. Parameters
  // =============================================================================================
  const TONIC_WEIGHTS = [[0, 1.2], [1, 0.6], [2, 1.1], [3, 0.9], [4, 1], [5, 1.1], [6, 0.6], [7, 1.2], [8, 0.8], [9, 1.1], [10, 0.9], [11, 0.7]];

  function numOrNull(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && v !== 'auto' && Number.isFinite(+v)) return +v;
    return null;
  }

  function tonicWeights(genre) {
    if (genre === 'metal') return [[4, 3], [2, 2], [1, 1.5]];
    if (inArr(GUITAR_GENRES, genre)) return TONIC_WEIGHTS.map((r) => [r[0], r[1] * (r[0] === 4 ? 2 : r[0] === 9 || r[0] === 2 ? 1.5 : 1)]);
    return TONIC_WEIGHTS;
  }

  function resolveParams(params) {
    if (!params || typeof params !== 'object') throw new Error('Composer.compose: parâmetros ausentes');
    const seed = params.seed === undefined || params.seed === null ? '' : String(params.seed);
    if (!seed.trim()) throw new Error('Composer.compose: a semente não pode ser vazia');
    const base = RNG.create(seed);
    const genre = has(Gn.GENRES, params.genre) ? params.genre : base.fork('auto:genre').pick(Gn.GENRE_IDS);
    const G = Gn.GENRES[genre];
    const mood = has(Gn.MOODS, params.mood) ? params.mood : base.fork('auto:mood:' + genre).weighted(G.moods);
    const vibe = has(Gn.VIBES, params.vibe) ? params.vibe : base.fork('auto:vibe:' + genre + ':' + mood).weighted(G.vibes);
    const prof = Gn.combine(genre, mood, vibe);
    const meter = base.fork('auto:meter:' + genre).weighted(G.meters);
    let mode = params.mode;
    if (!(typeof mode === 'string' && has(T.MODES, mode) && T.MODES[mode].heptatonic)) mode = base.fork('auto:mode').weighted(prof.modeWeights);
    let tonic = numOrNull(params.tonic);
    tonic = tonic === null ? base.fork('auto:tonic').weighted(tonicWeights(genre)) : mod12(Math.round(tonic));
    let bpm = numOrNull(params.bpm);
    // variants (phonk drift/memphis, funk 150) are chosen before the tempo
    let variant = null;
    if (G.variants) {
      const ids = Object.keys(G.variants);
      if (bpm !== null && ids.some((v) => G.variants[v].bpm)) {
        variant = ids.find((v) => G.variants[v].bpm && bpm >= 140) || ids.find((v) => !G.variants[v].bpm);
      } else variant = base.fork('variant:' + genre).weighted(ids.map((v) => [v, G.variants[v].p]));
    }
    if (bpm === null) {
      const vr = variant && G.variants[variant].bpm ? G.variants[variant].bpm : prof.bpmRange;
      bpm = base.fork('auto:bpm').int(vr[0], vr[1]);
    } else bpm = clamp(Math.round(bpm), 60, 200);
    const length = params.length === 'short' || params.length === 'long' || params.length === 'medium' ? params.length : 'medium';
    let energy = numOrNull(params.energy);
    energy = energy === null ? r3(clamp(0.55 + prof.energyBias + base.fork('auto:energy').float(-0.05, 0.05), 0.15, 0.95)) : r3(clamp(energy, 0, 1));
    let complexity = numOrNull(params.complexity);
    complexity = complexity === null ? 0.5 : r3(clamp(complexity, 0, 1));
    return { seed, genre, mood, vibe, tonic, mode, bpm, meter, length, energy, complexity, variant };
  }

  // =============================================================================================
  // 3. Form, energy, transitions
  // =============================================================================================
  const HALVABLE = ['verse', 'chorus', 'drop'];

  function planForm(ctx) {
    const rng = ctx.base.fork('form');
    const L = Gn.LENGTHS[ctx.R.length];
    const list = ctx.G.forms[ctx.R.length];
    let wMax = 0;
    for (const f of list) wMax = Math.max(wMax, f[1]);
    const tgt = (L.target[0] + L.target[1]) / 2;
    const barSec = ctx.M.bar / TPB * 60 / ctx.bpm;
    let best = null;
    // compound bars are shorter (6/8 = 3 quarter beats): one more repetition of the group is allowed
    const groupTimes = ctx.M.compound ? [0, 1, 2, 3] : [0, 1, 2];
    for (const f of list) {
      for (const gt of groupTimes) {
        for (const half of [0, 1, 2]) {
          let secs = Gn.parseForm(f[0], gt);
          const noise = rng.float(0, 0.05);
          if (half === 1) {
            // DESIGN §7.1: verses/choruses (and drops) halved when all of them have >= 8 bars
            const hv = secs.filter((s) => inArr(HALVABLE, s.type));
            if (!hv.length || !hv.every((s) => s.bars >= 8)) continue;
            secs = secs.map((s) => (inArr(HALVABLE, s.type) ? { type: s.type, bars: s.bars / 2 } : s));
          } else if (half === 2) {
            // extra: long DJ-style sections (>= 16 bars) halved instead
            const long = (s) => s.bars >= 16 && s.type !== 'chorus' && s.type !== 'drop';
            if (!secs.some(long)) continue;
            secs = secs.map((s) => (long(s) ? { type: s.type, bars: s.bars / 2 } : s));
          }
          let bars = 0;
          for (const s of secs) bars += s.bars;
          const dur = bars * barSec;
          let score = Math.abs(dur - tgt) / tgt;
          if (dur < L.range[0]) score += 1 + (L.range[0] - dur) / 10;
          if (dur > L.range[1]) score += 1 + (dur - L.range[1]) / 10;
          score += (1 - f[1] / wMax) * 0.06 + noise + (half === 1 ? 0.08 : half === 2 ? 0.04 : 0);
          if (!best || score < best.score) best = { score, secs, form: f[0], groups: gt, half };
        }
      }
    }
    const counts = {}, totals = {};
    for (const s of best.secs) totals[s.type] = (totals[s.type] || 0) + 1;
    let tick = 0;
    const sections = best.secs.map((s, i) => {
      counts[s.type] = (counts[s.type] || 0) + 1;
      const n = counts[s.type];
      const lab = Gn.SECTION_TYPES[s.type].label;
      const sec = {
        id: s.type + n, type: s.type, label: totals[s.type] > 1 ? lab + ' ' + n : lab, index: i, occ: n - 1,
        startTick: tick, bars: s.bars, lengthTicks: s.bars * ctx.M.bar,
      };
      tick += sec.lengthTicks;
      return sec;
    });
    for (let i = 0; i < sections.length; i++) { sections[i].prev = sections[i - 1] || null; sections[i].next = sections[i + 1] || null; }
    return { sections, totalTicks: tick, form: best.form, groups: best.groups, half: best.half };
  }

  function hookType(sections) {
    return sections.some((s) => s.type === 'chorus') ? 'chorus' : sections.some((s) => s.type === 'drop') ? 'drop' : 'verse';
  }

  function planEnergy(ctx) {
    const E = ctx.R.energy;
    const secs = ctx.sections;
    let lastPeak = -1;
    for (let i = 0; i < secs.length; i++) if (secs[i].type === 'chorus' || secs[i].type === 'drop') lastPeak = i;
    const reps = {};
    for (let i = 0; i < secs.length; i++) {
      const s = secs[i];
      const rep = reps[s.type] || 0;
      reps[s.type] = rep + 1;
      s.energy = r3(clamp(Gn.SECTION_TYPES[s.type].energy + (E - 0.55) * 0.6 + 0.04 * rep + (i === lastPeak ? 0.08 : 0), 0.1, 1));
    }
  }

  function prodHas(ctx, tag) { return inArr(ctx.prof.production, tag); }

  function planTransitions(ctx) {
    for (const s of ctx.sections) {
      let t = 'none';
      const peak = s.type === 'chorus' || s.type === 'drop';
      if (s.type === 'intro') t = prodHas(ctx, 'filterIntro') ? 'fadeIn' : 'none';
      else if (s.prev && s.prev.type === 'build') t = 'drop';
      else if (peak && prodHas(ctx, 'dropGap')) t = 'cut';
      else if (peak && (prodHas(ctx, 'impact') || prodHas(ctx, 'impactCrash'))) t = 'impact';
      else if (peak && prodHas(ctx, 'riser') && ctx.inst.fx) t = 'riser';
      else if (s.type === 'build') t = ctx.inst.fx ? 'riser' : 'none';
      s.transitionIn = t;
    }
  }

  // =============================================================================================
  // 4. Harmony
  // =============================================================================================
  const PROG_FALLBACK = {
    verse: ['verse'], pre: ['pre', 'verse'], chorus: ['chorus', 'drop', 'verse'], post: ['chorus', 'drop', 'verse'],
    drop: ['drop', 'chorus', 'verse'], solo: ['chorus', 'drop', 'verse'], build: ['build', 'pre', 'verse'],
    breakdown: ['breakdown', 'bridge', 'verse'], bridge: ['bridge', 'breakdown', 'verse'], intro: ['verse', 'drop', 'chorus'],
    outro: ['chorus', 'drop', 'verse'],
  };
  const MAJOR3 = ['ionian', 'lydian', 'mixolydian', 'phrygianDominant'];

  // A chromatic chord is acceptable in an archetype only if it is a conventional borrowing.
  function conventionalChromatic(c, tonic, mode) {
    const iv = mod12(c.root - tonic);
    const maj = T.MODES[mode].intervals[2] === 4;
    const q = c.quality;
    const majorish = q === 'maj' || q === 'dom7' || q === 'maj7' || q === 'dom9' || q === 'maj9';
    if (iv === 7 && majorish && q !== 'maj7' && q !== 'maj9') return true; // V / V7
    if (maj && majorish && (iv === 10 || iv === 8 || iv === 3)) return true; // bVII, bVI, bIII
    if (maj && (q === 'min' || q === 'min7') && iv === 5) return true; // minor iv
    if (!maj && (q === 'maj' || q === 'dom7' || q === 'dom9') && iv === 5) return true; // dorian IV in minor
    return false;
  }

  // Fit an archetype into a mode. A non-conventional chromatic chord is adapted to the mode's own chord
  // on the same degree (numerals are mode-relative: aeolian 'VII' becomes 'vii' in phrygian), at most twice.
  // Returns {romans, chords} or null.
  function fitArchetype(arch, tonic, mode) {
    if (arch[2] && !inArr(arch[2], mode)) return null;
    let chords;
    try { chords = T.realizeProgression(arch[0], tonic, mode); } catch (e) { return null; }
    const minorT = T.MODES[mode].intervals[2] === 3;
    const chrom = {};
    const romans = arch[0].slice();
    let adapted = 0;
    for (let i = 0; i < chords.length; i++) {
      let c = chords[i];
      if (c.root === mod12(tonic) && (c.pcs.indexOf(mod12(tonic + 3)) >= 0) !== minorT) return null;
      if (c.chromatic && !conventionalChromatic(c, tonic, mode)) {
        if (c.secondaryOf || adapted >= 2) return null;
        const seventh = c.pcs.length >= 4;
        const d = T.diatonicChord(tonic, mode, c.degree, { seventh });
        if (d.chromatic || inArr(['dim', 'aug', 'augMaj7', 'm7b5', 'dim7', 'aug7', 'minMaj7'], d.quality)) return null;
        if (d.root !== c.root && mod12(d.root - c.root) !== 0) {
          // the degree's diatonic root differs (b/# numeral): reject
          if (Math.abs(mod12(d.root - c.root + 6) - 6) > 1) return null;
        }
        chords[i] = d; romans[i] = d.roman; c = d; adapted++;
        for (let j = i + 1; j < chords.length; j++) if (arch[0][j] === arch[0][i]) { chords[j] = d; romans[j] = d.roman; }
      }
      if (c.chromatic) chrom[c.roman] = 1;
    }
    if (Object.keys(chrom).length > 1) return null;
    return { romans, chords };
  }

  function startsMinor(chords) { return chords.length && chords[0].pcs.indexOf(mod12(chords[0].root + 3)) >= 0; }

  function planHarmonyTypes(ctx) {
    const G = ctx.G;
    const home = { tonic: ctx.R.tonic, mode: ctx.R.mode };
    const mb = ctx.prof.minorBias;
    ctx.progStyle = ctx.base.fork('harmony:style').weighted(G.progStyle);
    const types = [];
    for (const s of ctx.sections) if (!inArr(types, s.type)) types.push(s.type);
    // verse first so that the chorus can reuse it
    types.sort((a, b) => (a === 'verse' ? -1 : b === 'verse' ? 1 : 0));
    const plans = {};
    const archOf = {};
    for (const type of types) {
      const rng = ctx.base.fork('harmony:' + type);
      let romans = null, from = null;
      const chain = PROG_FALLBACK[type] || ['verse'];
      for (const key of chain) {
        if (romans) break;
        if (archOf[key] && key !== type && (key === 'verse' || key === 'chorus' || key === 'drop')) {
          romans = archOf[key]; from = key; break;
        }
        const list = G.progs[key];
        if (!list) continue;
        const cands = [];
        for (const a of list) {
          const fit = fitArchetype(a, home.tonic, home.mode);
          if (!fit) continue;
          const f = startsMinor(fit.chords) ? 1 + mb : 1 - mb;
          cands.push([fit.romans, a[1] * Math.max(0.1, f)]);
        }
        if (cands.length) {
          if ((type === 'chorus' || type === 'drop') && archOf.verse && rng.chance(0.3)) { romans = archOf.verse; from = 'verse'; }
          else { romans = rng.weighted(cands); from = key; }
        }
      }
      if (!romans) {
        const cad = type === 'chorus' || type === 'drop' ? 'authentic' : type === 'pre' ? 'half' : 'none';
        romans = T.generateProgression(rng, {
          tonic: home.tonic, mode: home.mode, length: 4, cadence: cad, style: ctx.progStyle,
          chromaticism: clamp(ctx.prof.chromaticism + 0.2 * ctx.R.complexity, 0, 1), sevenths: ctx.prof.colorLevel / 2, startOnTonic: true,
        });
        from = 'generated';
      }
      archOf[type] = romans;
      // harmonic rhythm (chords per bar); 2/bar weight grows with complexity
      const hr = G.hr.map((r) => [r[0], r[0] === 2 ? r[1] * ctx.R.complexity * 2 : r[1]]);
      const cpb = hr.some((r) => r[1] > 0) ? rng.weighted(hr) : 1;
      plans[type] = { romans: romans.slice(), cpb, from };
    }
    ctx.harmony = plans;
  }

  function colorChord(ctx, chord, tonic, mode) {
    let lvl = ctx.prof.colorLevel;
    if (inArr(['pop', 'indieRock', 'boomBap', 'trap', 'lofi', 'house', 'dnb', 'synthwave', 'edm'], ctx.R.genre) && ctx.R.complexity >= 0.7) lvl += 1;
    lvl = Math.min(2, lvl);
    if (lvl <= 0) return chord;
    return T.extendChord(chord, lvl, tonic, mode);
  }

  function chordEntry(startTick, durTicks, chord) { return { startTick, durTicks, chord }; }

  function realizeSectionChords(ctx, sec) {
    const plan = ctx.harmony[sec.type];
    const chords = T.realizeProgression(plan.romans, sec.tonic, sec.mode).map((c) => colorChord(ctx, c, sec.tonic, sec.mode));
    const dur = Math.round(ctx.M.bar / plan.cpb);
    const out = [];
    for (let t = 0, i = 0; t < sec.lengthTicks; t += dur, i++) {
      const c = chords[i % chords.length];
      const d = Math.min(dur, sec.lengthTicks - t);
      const last = out[out.length - 1];
      if (last && last.chord.roman === c.roman && last.chord.root === c.root) last.durTicks += d;
      else out.push(chordEntry(sec.startTick + t, d, c));
    }
    sec.chords = out;
  }

  function chordAt(sec, tick) {
    const cs = sec.chords;
    let ans = cs[0];
    for (let i = 0; i < cs.length; i++) { if (cs[i].startTick <= tick) ans = cs[i]; else break; }
    return ans;
  }
  function sectionAt(ctx, tick) {
    let s = ctx.sections[0];
    for (const x of ctx.sections) { if (x.startTick <= tick) s = x; else break; }
    return s;
  }

  // Replace the last half bar (or the last chord) of `sec` with an approach chord into `target`.
  function insertApproach(ctx, sec, target, targetKey) {
    const chords = sec.chords;
    const last = chords[chords.length - 1];
    const endTick = sec.startTick + sec.lengthTicks;
    const dRoot = mod12(target.root + 7);
    const rel = mod12(last.chord.root - target.root);
    if (inArr([7, 11, 1, 2, 10], rel) && !(last.chord.root === target.root)) return false;
    const modal = ctx.progStyle === 'dark' || ctx.progStyle === 'modal';
    let rootPc = dRoot, q = 'dom7';
    if (modal && T.MODES[targetKey.mode].intervals[1] === 1) { rootPc = mod12(target.root + 1); q = 'maj'; } // phrygian bII
    else if (modal && mod12(target.root - targetKey.tonic) === 0 && T.MODES[targetKey.mode].intervals[6] === 10) { rootPc = mod12(target.root + 10); q = 'maj'; }
    if (ctx.prof.colorLevel === 0 && q === 'dom7' && (ctx.R.genre === 'punk' || ctx.R.genre === 'metal' || ctx.R.genre === 'rock')) q = 'maj';
    let chord;
    try { chord = T.parseRoman(T.romanFor(mod12(rootPc - sec.tonic), q, sec.mode), sec.tonic, sec.mode); } catch (e) { return false; }
    const half = Math.min(last.durTicks, ctx.M.compound ? ctx.M.beat : ctx.M.bar / 2);
    if (last.durTicks > half) {
      last.durTicks -= half;
      chords.push(chordEntry(endTick - half, half, chord));
    } else last.chord = chord;
    sec.turnaround = true;
    return true;
  }

  function planKeysAndChords(ctx) {
    const secs = ctx.sections;
    for (const s of secs) { s.tonic = ctx.R.tonic; s.mode = ctx.R.mode; }
    // final lift: from the last chorus/drop on
    ctx.lift = 0;
    const lrng = ctx.base.fork('harmony:lift');
    const ht = hookType(secs);
    let liftAt = -1;
    for (let i = 0; i < secs.length; i++) if (secs[i].type === ht) liftAt = i;
    const nHook = secs.filter((s) => s.type === ht).length;
    if (ctx.G.lift && nHook >= 2 && liftAt > 0 && lrng.chance(ctx.G.lift)) {
      ctx.lift = lrng.chance(0.6) ? 1 : 2;
      for (let i = liftAt; i < secs.length; i++) secs[i].tonic = T.transposeKey(ctx.R.tonic, ctx.lift);
    }
    for (const s of secs) realizeSectionChords(ctx, s);
    if (ctx.lift) insertApproach(ctx, secs[liftAt - 1], secs[liftAt].chords[0].chord, secs[liftAt]);
    // loop: first section after the intro -> start of the outro
    const first = secs.findIndex((s) => s.type !== 'intro');
    const outro = secs.findIndex((s, i) => i > 0 && s.type === 'outro');
    ctx.loop = null;
    if (secs[0].type === 'intro' && outro > first && first > 0) {
      ctx.loop = { startTick: secs[first].startTick, endTick: secs[outro].startTick };
      const endSec = secs[outro - 1];
      insertApproach(ctx, endSec, secs[first].chords[0].chord, secs[first]);
      ctx.loopEndSec = endSec;
      ctx.loopStartSec = secs[first];
    }
    // last chord = tonic
    const lastSec = secs[secs.length - 1];
    const lc = lastSec.chords[lastSec.chords.length - 1];
    if (mod12(lc.chord.root - lastSec.tonic) !== 0) {
      const ton = colorChord(ctx, T.diatonicChord(lastSec.tonic, lastSec.mode, 0), lastSec.tonic, lastSec.mode);
      const keep = Math.min(lc.durTicks, ctx.M.bar);
      if (lc.durTicks > keep) {
        lc.durTicks -= keep;
        lastSec.chords.push(chordEntry(lastSec.startTick + lastSec.lengthTicks - keep, keep, ton));
      } else lc.chord = ton;
    }
  }

  // =============================================================================================
  // 5. Arrangement: instruments and presence
  // =============================================================================================
  function pickInst(rng, rows) {
    const row = rng.weighted(rows.map((r) => [r, r[1]]));
    return { key: row[0], params: row[2] ? JSON.parse(JSON.stringify(row[2])) : {} };
  }

  function planInstruments(ctx) {
    const pal = ctx.prof.palette;
    const inst = {};
    const C = ctx.R.complexity;
    const arng = ctx.base.fork('arrange');
    inst.drums = { key: ctx.base.fork('kit').weighted(ctx.G.kits), params: {} };
    for (const role of ['bass', 'chords', 'pad', 'arp', 'lead', 'counter', 'vox', 'fx']) {
      const rows = pal[role];
      const r = arng.fork(role);
      if (!rows || !rows.length) continue;
      inst[role] = pickInst(r, rows);
    }
    const g = ctx.R.genre;
    // optional roles by complexity / signature
    if (inst.arp && !inArr(['indieRock', 'synthwave'], g) && C < 0.4) delete inst.arp;
    if (inst.counter && C < 0.4) delete inst.counter;
    if (prodHas(ctx, 'doubleGuitars') && inst.chords) inst.chords2 = { key: inst.chords.key, params: JSON.parse(JSON.stringify(inst.chords.params)) };
    if (ctx.prof.texture) inst.texture = { key: ctx.prof.texture, params: {} };
    // instrument params
    if (inst.bass && inst.bass.key === 'bass808') {
      const p = inst.bass.params;
      if (ctx.prof.extra.bassDist) p.dist = r3(clamp((p.dist || 0) + ctx.prof.extra.bassDist, 0, 1));
      if (ctx.prof.extra.drive) p.drive = r3(clamp((p.drive || 0) + ctx.prof.extra.drive, 0, 1));
    }
    for (const role of ['bass', 'lead', 'counter', 'vox']) if (inst[role]) inst[role].params.glideMs = role === 'bass' && inst.bass.key === 'acid' ? 60 : 60;
    // pianoPop played on a guitar becomes a strum
    ctx.inst = inst;
    ctx.compStyles = compStylesFor(ctx);
  }

  function compStylesFor(ctx) {
    const c = ctx.G.comp;
    let lo = Array.isArray(c) ? c[0] : c, hi = Array.isArray(c) ? c[1] : c;
    const ch = ctx.inst.chords;
    if (ch && Gn.INSTRUMENT_INFO[ch.key].family === 'guitar') {
      if (lo === 'pianoPop') lo = 'strum';
      if (hi === 'pianoPop') hi = 'strum';
    }
    return { lo, hi };
  }

  const HIGH_TYPES = ['chorus', 'post', 'drop', 'solo'];
  function isHigh(sec) { return inArr(HIGH_TYPES, sec.type); }

  // Which roles play in a section (role -> boolean); decisions independent of complexity except arp/counter density.
  function planPresence(ctx) {
    const g = ctx.R.genre;
    const el = inArr(ELECTRONIC, g) || g === 'phonk' || g === 'funkCarioca' || g === 'trap';
    for (const s of ctx.sections) {
      const p = {};
      const t = s.type;
      const e = s.energy;
      p.drums = true;
      if (t === 'intro' && inArr(['lofi', 'trap', 'phonk', 'boomBap', 'pop', 'synthwave'], g)) p.drums = false;
      if (t === 'breakdown' && g === 'techno') p.drums = false;
      p.bass = !(t === 'intro' && !inArr(['rock', 'punk', 'metal', 'funkCarioca', 'indieRock'], g));
      if (t === 'breakdown' && el) p.bass = false;
      if (t === 'build' && (g === 'edm' || g === 'dnb')) p.bass = false;
      p.chords = !!ctx.inst.chords;
      if (t === 'intro' && prodHas(ctx, 'drumIntro')) p.chords = false;
      p.chords2 = !!ctx.inst.chords2 && p.chords;
      p.pad = !!ctx.inst.pad && (e < 0.5 || inArr(['chorus', 'drop', 'breakdown', 'bridge', 'outro', 'intro', 'post', 'build'], t));
      if (g === 'metal') p.pad = !!ctx.inst.pad && inArr(['chorus', 'breakdown', 'solo', 'outro'], t);
      if (t === 'intro' && prodHas(ctx, 'drumIntro')) p.pad = false;
      p.arp = false;
      if (ctx.inst.arp) {
        if (g === 'indieRock') p.arp = inArr(['intro', 'verse', 'bridge'], t);
        else if (g === 'synthwave') p.arp = t !== 'outro' || e > 0.3;
        else p.arp = inArr(['chorus', 'drop', 'build', 'post'], t);
      }
      p.lead = true;
      p.counter = !!ctx.inst.counter && inArr(['chorus', 'post', 'bridge'], t);
      p.vox = !!ctx.inst.vox;
      p.fx = !!ctx.inst.fx;
      p.texture = !!ctx.inst.texture;
      s.play = p;
    }
  }

  // =============================================================================================
  // 6. Drums
  // =============================================================================================
  const GRID_CACHE = {};
  function grid(str, spb) {
    const k = spb + ':' + str;
    if (!GRID_CACHE[k]) GRID_CACHE[k] = Gn.parseGrid(str, spb);
    return GRID_CACHE[k];
  }

  function compoundDefault(M) {
    const n = M.steps;
    const rep = (s) => { let o = ''; while (o.length < n) o += s; return o.slice(0, n); };
    const backbeat = n === 12 ? '......X.....' : '......X...........X.....';
    return {
      lo: { K: rep('x' + '.'.repeat(n === 12 ? 11 : 11)), H: rep('x.') },
      a: { K: n === 12 ? 'x.........x.' : 'x.........x.x.........x.', S: backbeat, H: rep('x.') },
      b: { K: n === 12 ? 'x...x.....x.' : 'x...x.....x.x...x.....x.', S: backbeat, H: rep('x.'), O: n === 12 ? '..........x.' : '..........x...........x.' },
    };
  }

  function grooveSet(ctx) {
    const G = ctx.G;
    if (ctx.M.compound) return (G.meterGrooves && G.meterGrooves[ctx.M.key]) || compoundDefault(ctx.M);
    const v = ctx.R.variant && G.variants ? G.variants[ctx.R.variant] : null;
    if (v && v.grooves) return Object.assign({}, G.grooves, v.grooves);
    return G.grooves;
  }

  function grooveKey(ctx, sec) {
    const set = ctx.grooves;
    if (sec.type === 'breakdown' && set.breakdown) return 'breakdown';
    const e = sec.energy;
    let k = e < 0.45 ? 'lo' : e <= 0.8 ? 'a' : 'b';
    if (k === 'b' && ctx.G.bMinEnergy && e < ctx.G.bMinEnergy) k = 'a';
    if (k === 'b' && ctx.G.bMinBpm && ctx.bpm < ctx.G.bMinBpm) k = 'a';
    const v = ctx.R.variant && ctx.G.variants ? ctx.G.variants[ctx.R.variant] : null;
    if (v && v.dropGroove && sec.type === 'drop') k = v.dropGroove;
    if (!set[k]) k = set.a ? 'a' : 'lo';
    return k;
  }

  function hatRolls(ctx) {
    if (ctx.M.compound) return false;
    const v = ctx.R.variant && ctx.G.variants ? ctx.G.variants[ctx.R.variant] : null;
    return !!(ctx.G.hatRolls || (v && v.hatRolls));
  }

  function drumVel(v, e) { return clamp(v + 0.2 * (e - 0.5), 0.05, 1); }

  // Fill hits for the region [t0, t1) (absolute ticks) -> [{tick, midi, vel, n?}]
  function fillHits(ctx, rng, type, t0, t1, e) {
    const out = [];
    const len = t1 - t0;
    const steps = Math.round(len / STEP);
    const ramp = (i, n) => clamp(0.5 + 0.5 * (i + 1) / n + 0.1 * (e - 0.5), 0.3, 1);
    switch (type) {
      case 'snare16':
        for (let i = 0; i < steps; i++) out.push({ tick: t0 + i * STEP, midi: 38, vel: ramp(i, steps) });
        break;
      case 'snare8':
        for (let i = 0; i < steps; i += 2) out.push({ tick: t0 + i * STEP, midi: 38, vel: ramp(i, steps) });
        break;
      case 'toms': case 'toms16': {
        const seq = [38, 38, 50, 50, 47, 47, 43, 43];
        for (let i = 0; i < steps; i++) {
          const k = Math.floor(i * seq.length / steps);
          if (type === 'toms' && steps > 8 && i % 2 === 1 && i < steps / 2) continue;
          out.push({ tick: t0 + i * STEP, midi: seq[k], vel: ramp(i, steps) });
          if (type === 'toms16' && i % 2 === 0) out.push({ tick: t0 + i * STEP, midi: 36, vel: 0.8 });
        }
        break;
      }
      case 'roll':
        for (let i = 0; i < steps; i++) out.push({ tick: t0 + i * STEP, midi: 38, vel: ramp(i, steps), n: i >= steps / 2 ? 2 : 1 });
        break;
      case 'scratch': {
        const s0 = t1 - ctx.M.beat;
        for (const [k, v] of [[0, 0.8], [1, 0.55], [2, 0.9]]) out.push({ tick: s0 + k * STEP, midi: 29, vel: v });
        break;
      }
      case 'trapRoll': {
        const trip = Math.round(ctx.M.beat / 3);
        const n = Math.floor(len / trip);
        for (let i = 0; i < n; i++) out.push({ tick: t0 + i * trip, midi: 39, vel: ramp(i, n) });
        for (let i = 0; i < steps; i++) out.push({ tick: t0 + i * STEP, midi: 42, vel: 0.5, n: i % 2 ? 3 : 2 });
        break;
      }
      case 'tambor': {
        const cong = [64, 62, 63, 62];
        for (let i = 0; i < steps; i++) out.push({ tick: t0 + i * STEP, midi: cong[i % 4], vel: ramp(i, steps) });
        const s0 = t1 - ctx.M.beat;
        for (let i = 0; i < 4; i++) out.push({ tick: s0 + i * STEP, midi: 39, vel: 0.7 + 0.07 * i, n: i >= 2 ? 2 : 1 });
        break;
      }
      case 'minimal':
        out.push({ tick: t1 - 2 * STEP, midi: 37, vel: 0.5 });
        out.push({ tick: t1 - STEP, midi: 38, vel: 0.3 });
        break;
      default: break;
    }
    void rng;
    return out;
  }

  function composeDrums(ctx) {
    const rng = ctx.base.fork('drums');
    const hrng = ctx.base.fork('drums:humanize');
    const M = ctx.M;
    const g = ctx.R.genre;
    const notes = [];
    ctx.kicks = {};
    ctx.snares = {};
    const noCrash = prodHas(ctx, 'noCrash');
    const rolls = hatRolls(ctx);
    const doubleKick = g === 'metal' && ctx.R.energy >= 0.85;
    for (const sec of ctx.sections) {
      const kicks = [], snares = [];
      ctx.kicks[sec.id] = kicks;
      ctx.snares[sec.id] = snares;
      sec.grooveKey = grooveKey(ctx, sec);
      if (!sec.play.drums) continue;
      const e = sec.energy;
      const set = ctx.grooves;
      let gk = sec.grooveKey;
      const lanes0 = set[gk] || set.lo;
      const next = sec.next;
      const nextPeak = next && (next.type === 'chorus' || next.type === 'drop');
      const build = sec.type === 'build' && prodHas(ctx, 'build');
      const secNotes = [];
      const add = (tick, midi, vel, nRoll, flam) => {
        if (nRoll && nRoll > 1) {
          const sub = STEP / nRoll;
          for (let k = 0; k < nRoll; k++) secNotes.push({ tick: tick + Math.round(k * sub), midi, vel: clamp(0.6 + 0.08 * k + 0.1 * (e - 0.5), 0.05, 1) });
          return;
        }
        if (flam) secNotes.push({ tick: tick - 3, midi, vel: 0.35 });
        secNotes.push({ tick, midi, vel });
      };
      let startBar = 0;
      // punk count-in / rock guitar intro
      if (sec.type === 'intro') {
        if (prodHas(ctx, 'countIn') && rng.fork('countin').chance(0.5)) {
          for (let b = 0; b < M.beats; b++) add(sec.startTick + b * M.beat, 31, 0.8);
          startBar = 1;
        }
        if (prodHas(ctx, 'guitarIntro')) startBar = Math.min(2, sec.bars - 1);
      }
      // fill length (beats) for the last bar
      let fillType = ctx.G.fill;
      if (sec.type === 'outro' || !next) fillType = 'none';
      let fillBeats = 0;
      if (fillType !== 'none') {
        const big = (next && next.energy >= 0.8) || e >= 0.8;
        fillBeats = fillType === 'amenChop' ? M.beats : big ? (rng.chance(0.5) ? M.beats : 2) : e >= 0.5 ? 2 : 1;
        if (M.compound) fillBeats = Math.min(fillBeats, M.beats);
      }
      for (let b = startBar; b < sec.bars; b++) {
        const barStart = sec.startTick + b * M.bar;
        const lastBar = b === sec.bars - 1;
        const fillT0 = lastBar && fillBeats ? barStart + M.bar - fillBeats * M.beat : Infinity;
        let lanes = lanes0;
        if (build) {
          // snare 1/4 -> 1/8 -> 1/16 -> 1/32 over the build, velocity rising
          const q = Math.floor(b * 4 / sec.bars);
          const div = [4, 8, 16, 16][q];
          const per = M.steps * div / 16;
          const vel0 = 0.4 + 0.6 * (b + 1) / sec.bars;
          for (let i = 0; i < per; i++) add(barStart + Math.round(i * M.bar / per), g === 'edm' ? 39 : 38, clamp(vel0 * (0.85 + 0.15 * i / per), 0.1, 1), q === 3 ? 2 : 1);
          lanes = b < sec.bars - 2 || g !== 'edm' ? { K: (set.lo && set.lo.K) || 'x...x...x...x...', H: (set.a && set.a.H) || 'x.x.x.x.x.x.x.x.' } : {};
        }
        const variation = b % 4 === 3 && !lastBar;
        const kOn = lanes.K ? onsets(lanes.K.slice(0, M.steps)) : [];
        const fourFloor = kOn.length === M.steps / 4 && kOn.every((x) => x % 4 === 0);
        for (const lane of Object.keys(lanes)) {
          let str = lanes[lane];
          if (lane === 'K' && doubleKick && e >= 0.8 && gk !== 'breakdown' && gk !== 'lo') str = 'XxxxXxxxXxxxXxxx'.slice(0, M.steps).padEnd(M.steps, 'x');
          if (lane === 'K' && sec.type === 'breakdown' && el(ctx) && gk === 'lo') continue;
          const nb = str.length / M.steps;
          const sub = str.slice((b % nb) * M.steps, (b % nb + 1) * M.steps);
          const hits = grid(sub, M.steps);
          const midi = Gn.DRUM_LANES[lane];
          for (const h of hits) {
            const tick = barStart + h.step * STEP;
            if (tick >= fillT0 && !(lane === 'K' && (tick === fillT0 || fourFloor)) && fillType !== 'minimal') continue;
            if (fillType === 'minimal' && tick >= fillT0 && (lane === 'H' || lane === 'O')) continue;
            let n = h.n;
            if (rolls && lane === 'H' && n === 1 && (gk === 'a' || gk === 'b')) n = 1;
            add(tick, midi, drumVel(h.vel, e), n, h.flam);
            if (lane === 'K' || lane === 'k') kicks.push(tick);
            if (lane === 'S' || lane === 'C') snares.push(tick);
          }
        }
        // hat rolls (trap / memphis): 1-3 per bar, probability ~ energy
        if (rolls && (gk === 'a' || gk === 'b') && !build) {
          const maxR = e >= 0.8 ? 3 : 2;
          const nR = rng.int(e >= 0.8 ? 1 : 0, maxR);
          for (let k = 0; k < nR; k++) {
            const st = rng.int(0, M.steps - 1);
            const tick = barStart + st * STEP;
            if (tick >= fillT0) continue;
            for (let i = secNotes.length - 1; i >= 0; i--) if (secNotes[i].tick === tick && secNotes[i].midi === 42) secNotes.splice(i, 1);
            add(tick, 42, 0.6, rng.weighted([[2, 3], [3, 2], [4, 1]]));
          }
        }
        // 4th-bar variation: ghost snare and/or an extra kick
        if (variation && gk !== 'lo' && !build) {
          if ((inArr(ACOUSTIC_DRUMS, g) || g === 'funkCarioca' || g === 'dnb') && rng.chance(0.4 + 0.4 * e)) add(barStart + rng.pick([7, 9, 15]) * STEP, 38, 0.3);
          if (rng.chance(0.5)) {
            const st = rng.pick([10, 14, 6, 11]);
            if (st < M.steps) { add(barStart + st * STEP, 36, drumVel(0.7, e)); kicks.push(barStart + st * STEP); }
          }
        }
        if (lastBar && fillBeats) {
          if (fillType === 'amenChop') {
            // slice the bar's hits into 8 slices of 2 steps and reorder (slice 0 stays first)
            const sl = 2 * STEP;
            const order = [0].concat(rng.shuffle([1, 2, 3, 4, 5, 6, 7]));
            const moved = [];
            for (let i = secNotes.length - 1; i >= 0; i--) {
              const n = secNotes[i];
              if (n.tick >= barStart && n.tick < barStart + M.bar) { moved.push(n); secNotes.splice(i, 1); }
            }
            for (let j = 0; j < 8; j++) {
              const src = order[j];
              for (const n of moved) {
                const rel = n.tick - barStart;
                if (rel >= src * sl && rel < (src + 1) * sl) secNotes.push({ tick: barStart + j * sl + (rel - src * sl), midi: n.midi, vel: n.vel });
              }
            }
          } else if (fillType === 'none') {
            // techno: subtraction (no kick in the last two beats before a drop)
            if (nextPeak) for (let i = secNotes.length - 1; i >= 0; i--) if (secNotes[i].midi === 36 && secNotes[i].tick >= barStart + M.bar - 2 * M.beat) secNotes.splice(i, 1);
          } else {
            for (const h of fillHits(ctx, rng, fillType, fillT0, barStart + M.bar, e)) add(h.tick, h.midi, h.vel, h.n || 1);
          }
        }
      }
      // crash on the downbeat of a section entered with at least the same energy
      if (sec.prev && sec.prev.play.drums && !noCrash && e >= sec.prev.energy - 0.02 && sec.type !== 'outro' && sec.type !== 'breakdown') {
        secNotes.push({ tick: sec.startTick, midi: 49, vel: drumVel(0.85, e) });
      }
      // drop gap: silence in the last beat before a chorus/drop
      if (nextPeak && prodHas(ctx, 'dropGap')) {
        const gap = sec.startTick + sec.lengthTicks - M.beat;
        for (let i = secNotes.length - 1; i >= 0; i--) if (secNotes[i].tick >= gap) secNotes.splice(i, 1);
      }
      if (prodHas(ctx, 'snareLate')) for (const n of secNotes) if (n.midi === 38 || n.midi === 39) n.tick += 4;
      for (const n of secNotes) notes.push(n);
    }
    // humanize (acoustic genres, boom bap, lo-fi): +-humanize ticks, vel +-0.05
    const h = ctx.G.humanize;
    if (h > 0) {
      for (const n of notes) {
        n.tick = Math.max(0, n.tick + hrng.int(-h, h));
        n.vel = clamp(n.vel + hrng.float(-0.05, 0.05), 0.05, 1);
      }
    }
    for (const id of Object.keys(ctx.kicks)) ctx.kicks[id].sort((a, b) => a - b);
    return notes.map((n) => noteObj(n.tick, STEP, n.midi, n.vel));
  }
  function el(ctx) { return inArr(ELECTRONIC, ctx.R.genre) || ctx.R.genre === 'trap' || ctx.R.genre === 'phonk'; }

  // =============================================================================================
  // 7. Bass
  // =============================================================================================
  function bassRange(ctx) {
    const key = ctx.inst.bass.key;
    const ir = Gn.INSTRUMENT_RANGES[key];
    let r = [28, 55];
    if (key === 'bass808') r = [24, 48];
    if (key === 'acid') r = [36, 60];
    return [Math.max(r[0], ir[0]), Math.min(r[1], ir[1])];
  }

  // Octave placement of a pc near a reference (ties: lower), inside [lo, hi].
  function placePc(pc, ref, lo, hi) {
    let best = null, bd = 1e9;
    for (let m = lo + mod12(pc - lo); m <= hi; m += 12) {
      const d = Math.abs(m - ref);
      if (d < bd) { bd = d; best = m; }
    }
    return best === null ? lo + mod12(pc - lo) : best;
  }

  function composeBass(ctx) {
    const rng = ctx.base.fork('bass');
    const style = rng.weighted(ctx.G.bassStyle);
    ctx.bassStyle = style;
    const [lo, hi] = bassRange(ctx);
    const M = ctx.M;
    const notes = [];
    const center = lo + (style === 'acid' ? 4 : style === '808trap' || style === '808phonk' || style === 'funk808' ? 7 : 8);
    let prevRoot = null;
    const rootMidi = (pc) => {
      const ref = prevRoot === null ? center : (prevRoot + center) / 2;
      const m = placePc(pc, ref, lo, Math.min(hi, lo + 19));
      prevRoot = m;
      return m;
    };
    // acid sequence (mutates every 4 bars)
    let acidSeq = null;
    const makeAcid = (r) => {
      const seq = [];
      const nOn = r.int(8, 12);
      const on = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]).slice(0, nOn);
      if (!inArr(on, 0)) on[0] = 0;
      for (let s = 0; s < 16; s++) {
        if (!inArr(on, s)) { seq.push(null); continue; }
        seq.push({ iv: s === 0 ? 0 : r.weighted([[0, 4], [12, 2], [10, 1.2], [7, 1.2], [3, 0.8]]), accent: r.chance(0.3), glide: s > 0 && r.chance(0.25) });
      }
      return seq;
    };
    for (const sec of ctx.sections) {
      if (!sec.play.bass) continue;
      const e = sec.energy;
      const vel = clamp(0.78 + 0.2 * (e - 0.5), 0.4, 1);
      const kicks = ctx.kicks[sec.id] || [];
      const secEnd = sec.startTick + sec.lengthTicks;
      const verseLike = !isHigh(sec);
      const push = (tick, dur, midi, v, extra) => { if (dur > 0 && tick < secEnd) notes.push(noteObj(tick, Math.min(dur, secEnd - tick), fold(midi, lo, hi), v, extra)); };
      for (let ci = 0; ci < sec.chords.length; ci++) {
        const ce = sec.chords[ci];
        const nextC = sec.chords[ci + 1] || (sec.next && sec.next.chords ? sec.next.chords[0] : null);
        const R0 = rootMidi(ce.chord.root);
        const c0 = ce.startTick, c1 = ce.startTick + ce.durTicks;
        const fifth = R0 + 7 <= hi ? R0 + 7 : R0 - 5;
        const oct = R0 + 12 <= hi ? R0 + 12 : R0;
        switch (style) {
          case 'popSync': {
            for (let b0 = c0; b0 < c1; b0 += M.bar) {
              const pat = M.compound ? [0, 6] : [0, 3, 6, 8];
              for (let i = 0; i < pat.length; i++) {
                const t = b0 + pat[i] * STEP;
                if (t >= c1) break;
                const tn = i + 1 < pat.length ? b0 + pat[i + 1] * STEP : Math.min(c1, b0 + M.bar);
                push(t, Math.min(tn, c1) - t - 4, R0, vel * (i === 0 ? 1 : 0.85));
              }
              const t15 = b0 + (M.steps - 1) * STEP;
              if (t15 < c1 && e >= 0.45) {
                const appr = nextC && t15 + STEP >= c1 && rng.chance(0.4)
                  ? T.bassApproach(R0, placePc(nextC.chord.root, R0, lo, hi), sec.tonic, sec.mode, rng.chance(0.5) ? 'chromatic' : 'diatonic')
                  : oct;
                push(t15, STEP - 2, appr, vel * 0.8);
              }
            }
            break;
          }
          case 'root8': {
            const pm = verseLike && sec.type !== 'intro';
            for (let t = c0; t < c1; t += STEP * 2) {
              const lastE = t + STEP * 2 >= c1;
              let m = R0;
              if (lastE && nextC && rng.chance(0.3)) m = T.bassApproach(R0, placePc(nextC.chord.root, R0, lo, hi), sec.tonic, sec.mode, 'diatonic');
              else if (!pm && e > 0.75 && ((t - c0) / (STEP * 2)) % 4 === 3) m = oct;
              push(t, STEP * 2 - (pm ? 10 : 3), m, vel * (((t - sec.startTick) % M.beat) === 0 ? 1 : 0.85), { pm });
            }
            break;
          }
          case 'gallop': {
            const ks = kicks.filter((k) => k >= c0 && k < c1);
            const ticks = ks.length ? ks : [c0];
            for (let i = 0; i < ticks.length; i++) push(ticks[i], Math.max(STEP - 4, Math.min(STEP * 2, (ticks[i + 1] || c1) - ticks[i]) - 4), R0, vel, { pm: true });
            break;
          }
          case 'boomBap': {
            const ks = kicks.filter((k) => k >= c0 && k < c1);
            const ticks = ks.length ? ks : [c0];
            for (let i = 0; i < ticks.length; i++) {
              const nx = ticks[i + 1] || c1;
              const m = i > 0 && rng.chance(0.25) ? (rng.chance(0.5) ? oct : fifth) : R0;
              push(ticks[i], Math.min(nx - ticks[i] - 6, M.beat * 1.5), m, vel);
            }
            break;
          }
          case '808trap': case '808phonk': case 'funk808': {
            let ks = kicks.filter((k) => k >= c0 && k < c1);
            if (style === '808phonk' && ctx.leadOnsets) {
              const extra = ctx.leadOnsets.filter((t) => t >= c0 && t < c1 && (t - c0) % (M.beat * 2) === STEP * 3);
              ks = ks.concat(extra).sort((a, b) => a - b).filter((t, i, a) => i === 0 || t - a[i - 1] >= STEP * 2);
            }
            const ticks = ks.length ? ks : [c0];
            if (ticks[0] > c0 && ticks[0] - c0 >= M.beat) ticks.unshift(c0);
            for (let i = 0; i < ticks.length; i++) {
              const nx = i + 1 < ticks.length ? ticks[i + 1] : c1;
              let m = R0;
              let glide = false;
              // glide up to the octave at the end of each 2-bar phrase
              const relBar = Math.floor((ticks[i] - sec.startTick) / M.bar);
              if (style !== 'funk808' && relBar % 2 === 1 && i === ticks.length - 1 && i > 0 && nx - ticks[i] <= M.beat * 2 && rng.chance(0.5)) { m = oct; glide = true; }
              if (style === 'funk808' && i > 0 && rng.chance(0.15)) m = rng.chance(0.5) ? fifth : oct;
              push(ticks[i], nx - ticks[i], m, vel, { glide });
            }
            break;
          }
          case 'walking': {
            const cpcs = ce.chord.pcs;
            for (let t = c0; t < c1; t += M.beat) {
              const beatIdx = Math.round((t - c0) / M.beat);
              const isLast = t + M.beat >= c1;
              let m;
              if (beatIdx === 0) m = R0;
              else if (isLast && nextC) m = T.bassApproach(prevRoot, placePc(nextC.chord.root, R0, lo, hi), sec.tonic, sec.mode, rng.chance(0.5) ? 'chromatic' : 'diatonic');
              else if (beatIdx % 2 === 0) m = placePc(rng.pick(cpcs), R0 + 4, lo, hi);
              else m = T.stepInScale(sec.tonic, sec.mode, R0, rng.pick([1, 2, -1]));
              push(t, M.beat - 4, m, vel * (beatIdx % 2 ? 0.85 : 1));
            }
            break;
          }
          case 'houseOff': {
            for (let t = c0; t < c1; t += M.beat) {
              const ot = t + M.beat / 2;
              if (ot < c1) push(ot, M.beat / 2 - 6, rng.chance(0.15) ? oct : R0, vel);
            }
            break;
          }
          case 'acid': {
            for (let b0 = c0; b0 < c1; b0 += M.bar) {
              const barIdx = Math.floor((b0 - sec.startTick) / M.bar);
              if (!acidSeq || barIdx % 4 === 0) acidSeq = acidSeq && barIdx % 8 !== 0 ? mutateAcid(rng, acidSeq) : makeAcid(rng);
              for (let s = 0; s < 16 && s < M.steps; s++) {
                const st = acidSeq[s];
                if (!st) continue;
                const t = b0 + s * STEP;
                if (t >= c1) break;
                let len = 1;
                while (s + len < 16 && !acidSeq[s + len] && len < 2) len++;
                const m = R0 + st.iv <= hi ? R0 + st.iv : R0 + st.iv - 12;
                push(t, len * STEP - (st.glide ? 0 : 6), m, st.accent ? Math.min(1, vel + 0.15) : vel * 0.85, { accent: st.accent, glide: st.glide });
              }
            }
            break;
          }
          case 'rumble': {
            for (let t = c0; t < c1; t += STEP) {
              if (((t - sec.startTick) / STEP) % 4 === 0) continue;
              push(t, STEP - 6, R0, vel * 0.8);
            }
            break;
          }
          case 'reese': case 'edmSub': {
            if (style === 'edmSub' && verseLike) {
              for (let t = c0; t < c1; t += M.bar) push(t, Math.min(M.beat * 2, c1 - t) - 6, R0, vel);
            } else push(c0, ce.durTicks, R0, vel, { glide: style === 'reese' && ci > 0 && rng.chance(0.3) });
            break;
          }
          case 'pulse8': {
            let k = 0;
            for (let t = c0; t < c1; t += STEP * 2, k++) push(t, STEP * 2 - 6, k % 2 ? oct : R0, vel * (k % 2 ? 0.95 : 0.85));
            break;
          }
          default:
            push(c0, ce.durTicks, R0, vel);
        }
      }
      // 808 dive at the end of a section (trap): last note bends -12
      if ((style === '808trap' || style === '808phonk') && sec.next && (sec.next.type === 'chorus' || sec.next.type === 'drop' || sec.next.type === 'verse')) {
        for (let i = notes.length - 1; i >= 0; i--) {
          const n = notes[i];
          if (n.tick < sec.startTick) break;
          if (n.tick + n.dur >= secEnd - M.beat * 2) { n.bend = -12; n.glide = undefined; delete n.glide; }
          break;
        }
      }
    }
    return notes;
  }

  function mutateAcid(rng, seq) {
    const out = seq.map((s) => (s ? Object.assign({}, s) : null));
    for (let k = 0; k < 3; k++) {
      const i = rng.int(1, 15);
      if (out[i]) out[i].iv = rng.weighted([[0, 3], [12, 2], [10, 1], [7, 1], [3, 1]]);
      else out[i] = { iv: rng.pick([0, 12, 7]), accent: rng.chance(0.3), glide: false };
    }
    return out;
  }

  // =============================================================================================
  // 8. Comping (chords, chords2), pad, arp
  // =============================================================================================
  const COMP_PAT = {
    pianoPopV: 'x..x..x...x..x..', strum: 'x...x.x...x.x.x.', rhodes: 'x.....x...x.....',
    stabOff: '..x...x...x...x.', futureChop: 'x.xx.x.xx.x.x.xx', stab: 'x.......x..x....',
  };

  function compRange(style) {
    switch (style) {
      case 'pianoPop': return [52, 79];
      case 'strum': return [40, 76];
      case 'power8': case 'powerPM': case 'tremolo': return [40, 64];
      case 'chug': return [35, 59];
      case 'rhodes': return [52, 76];
      case 'stabOff': return [60, 79];
      case 'padHold': return [48, 84];
      case 'futureChop': return [52, 84];
      case 'phonkLoop': return [43, 67];
      case 'stab': return [55, 79];
      default: return [48, 79];
    }
  }

  function instFit(key, lo, hi) {
    const r = Gn.INSTRUMENT_RANGES[key];
    if (!r) return [lo, hi];
    let a = Math.max(lo, r[0]), b = Math.min(hi, r[1]);
    if (b - a < 12) { a = Math.max(r[0], Math.min(a, b - 12)); b = Math.min(r[1], a + 14); }
    return [a, b];
  }

  // Comp one section with a style -> notes (poly)
  function compSection(ctx, sec, style, instKey, rng, state) {
    const M = ctx.M;
    const out = [];
    const e = sec.energy;
    const vel = clamp(0.7 + 0.2 * (e - 0.5), 0.3, 1);
    let [lo, hi] = compRange(style);
    [lo, hi] = instFit(instKey, lo, hi);
    const vstyle = { pianoPop: 'open', strum: 'guitar', power8: 'power', powerPM: 'power', chug: 'power', tremolo: 'power', rhodes: 'rootless', stabOff: 'stab', padHold: 'open', futureChop: 'open', phonkLoop: 'close', stab: 'stab' }[style] || 'close';
    const kicks = ctx.kicks[sec.id] || [];
    const snares = ctx.snares[sec.id] || [];
    const secEnd = sec.startTick + sec.lengthTicks;
    const verseLike = !isHigh(sec);
    const pushChord = (tick, dur, midis, v, extra, strum) => {
      if (tick >= secEnd || dur <= 0) return;
      const d = Math.min(dur, secEnd - tick);
      midis.forEach((m, i) => {
        const off = strum ? (strum > 0 ? i * strum : (midis.length - 1 - i) * -strum) : 0;
        if (d - off <= 2) return;
        out.push(noteObj(tick + off, d - off, m, v, extra));
      });
    };
    for (const ce of sec.chords) {
      const c0 = ce.startTick, c1 = ce.startTick + ce.durTicks;
      const voices = vstyle === 'close' ? 4 : vstyle === 'power' ? (style === 'chug' ? 2 : 3) : 4;
      let v = T.voiceChordStyle(ce.chord, vstyle, state.prev, { low: lo, high: hi, voices });
      state.prev = v;
      const stepsIn = (pat) => {
        const res = [];
        for (let b0 = c0; b0 < c1; b0 += M.bar) {
          const r = rhythm(pat.replace(/\./g, '.'));
          for (const h of onsetsToRhythm(pat, M.steps)) {
            const t = b0 + h.s * STEP;
            if (t >= c1) break;
            res.push({ t, d: Math.min(h.d * STEP, c1 - t) });
          }
          void r;
        }
        return res;
      };
      switch (style) {
        case 'pianoPop': {
          const hits = verseLike ? stepsIn(COMP_PAT.pianoPopV) : stepsIn('x.x.x.x.x.x.x.x.');
          const upper = v.slice(1);
          for (const h of hits) pushChord(h.t, h.d - 6, upper, vel * (((h.t - sec.startTick) % M.beat) === 0 ? 1 : 0.82));
          // left hand: root on beats 1 and 3
          const lh = placePc(ce.chord.root, 40, 33, 50);
          for (let t = c0; t < c1; t += M.beat * 2) pushChord(t, Math.min(M.beat * 2, c1 - t) - 8, [lh], vel * 0.9);
          break;
        }
        case 'strum': {
          const pat = verseLike && sec.type !== 'intro' ? COMP_PAT.strum : 'x.x.x.x.x.x.x.x.';
          for (const h of stepsIn(pat)) {
            const onBeatish = ((h.t - sec.startTick) / STEP) % 2 === 0 && (((h.t - sec.startTick) / STEP) % 4 === 0 || pat === COMP_PAT.strum);
            const down = (((h.t - sec.startTick) / STEP) % 4) === 0 || (((h.t - sec.startTick) / STEP) % 2 === 0 && !onBeatish);
            if (down) pushChord(h.t, h.d - 4, v, vel * 0.95, null, 1);
            else pushChord(h.t, h.d - 4, v.slice(-4), vel * 0.68, null, -1);
          }
          break;
        }
        case 'power8': {
          for (let t = c0; t < c1; t += STEP * 2) pushChord(t, STEP * 2 - 4, v, vel * (((t - sec.startTick) % M.beat) === 0 ? 1 : 0.88));
          break;
        }
        case 'powerPM': {
          for (let t = c0; t < c1; t += STEP * 2) {
            const accent = t === c0;
            pushChord(t, accent ? STEP * 2 - 2 : STEP, v, vel * (accent ? 1 : 0.82), accent ? null : { pm: true });
          }
          break;
        }
        case 'chug': {
          const ks = kicks.filter((k) => k >= c0 && k < c1);
          const sn = snares.filter((k) => k >= c0 && k < c1);
          const low = [v[0], v[1]];
          const ticks = ks.length ? ks : [];
          if (!ticks.length) for (let t = c0; t < c1; t += M.beat) { ticks.push(t); ticks.push(t + 2 * STEP); ticks.push(t + 3 * STEP); }
          for (const t of ticks) if (t < c1) pushChord(t, STEP - 4, low, vel * 0.9, { pm: true });
          for (const t of sn) pushChord(t, M.beat - 6, v, vel);
          break;
        }
        case 'tremolo': {
          for (let t = c0; t < c1; t += STEP) pushChord(t, STEP - 3, v, vel * (((t - sec.startTick) % M.beat) === 0 ? 0.95 : 0.78));
          break;
        }
        case 'rhodes': {
          for (const h of stepsIn(COMP_PAT.rhodes)) pushChord(h.t + 3, Math.max(STEP, h.d - 8), v, vel * 0.85);
          break;
        }
        case 'stabOff': {
          for (const h of stepsIn(COMP_PAT.stabOff)) pushChord(h.t, STEP + 6, v, vel * 0.9);
          break;
        }
        case 'padHold': case 'phonkLoop': {
          for (let t = c0; t < c1; t += style === 'phonkLoop' ? M.bar : M.bar * 4) pushChord(t, Math.min(style === 'phonkLoop' ? M.bar : M.bar * 4, c1 - t) - 2, v, vel * 0.8);
          break;
        }
        case 'futureChop': {
          const pat = rng.chance(0.25) && !M.compound ? 'x..x..x..x..x.x.' : COMP_PAT.futureChop;
          const hits = stepsIn(verseLike ? 'x.......x.......' : pat);
          hits.forEach((h, i) => {
            const lastOfPhrase = i === hits.length - 1 && ((c1 - sec.startTick) % (M.bar * 4) === 0);
            pushChord(h.t, verseLike ? h.d - 6 : STEP + 4, v, vel * 0.9, lastOfPhrase ? { bend: -1 } : null);
          });
          break;
        }
        case 'stab': {
          for (const h of stepsIn(COMP_PAT.stab)) pushChord(h.t, STEP + 8, v, vel);
          break;
        }
        default:
          pushChord(c0, ce.durTicks - 2, v, vel * 0.8);
      }
    }
    return out;
  }

  // 'x..x' grid -> [{s, d}] where d runs to the next onset (or bar end)
  function onsetsToRhythm(pat, steps) {
    const on = onsets(pat).filter((s) => s < steps);
    return on.map((s, i) => ({ s, d: (i + 1 < on.length ? on[i + 1] : steps) - s }));
  }

  function composeComp(ctx, role) {
    const rng = ctx.base.fork(role === 'pad' ? 'chords:pad' : 'chords');
    const notes = [];
    const instKey = ctx.inst[role].key;
    const state = { prev: null };
    for (const sec of ctx.sections) {
      if (!sec.play[role]) continue;
      let style;
      if (role === 'pad') style = ctx.R.genre === 'phonk' ? 'phonkLoop' : 'padHold';
      else style = isHigh(sec) ? ctx.compStyles.hi : ctx.compStyles.lo;
      if (role === 'chords' && style === 'chug' && sec.type === 'intro' && sec.energy < 0.45) style = 'power8';
      for (const n of compSection(ctx, sec, style, instKey, rng, state)) notes.push(n);
    }
    return notes;
  }

  // =============================================================================================
  // 9. Notes cleanup, swing, tracks
  // =============================================================================================
  function swingMap(t, off, unit) {
    const pair = unit * 2;
    const b = Math.floor(t / pair) * pair;
    const x = t - b;
    if (x <= unit) return b + Math.round(x * (unit + off) / unit);
    return b + unit + off + Math.round((x - unit) * (unit - off) / unit);
  }

  function applySwing(notes, amount, unitTicks) {
    const off = Math.round(amount * unitTicks);
    if (!off) return;
    for (const n of notes) {
      const s = swingMap(n.tick, off, unitTicks), e = swingMap(n.tick + n.dur, off, unitTicks);
      n.tick = s;
      n.dur = Math.max(1, e - s);
    }
  }

  const NOTE_FIELDS = ['glide', 'accent', 'pm', 'dead', 'bend', 'vib', 'vowel'];

  function cleanNotes(notes, role, totalTicks, loop, isDrums) {
    const mono = inArr(MONO_ROLES, role);
    let list = notes.filter((n) => n.dur > 0 && n.tick >= 0 && n.tick < totalTicks && Number.isFinite(n.midi));
    for (const n of list) { n.tick = Math.round(n.tick); n.dur = Math.max(1, Math.round(n.dur)); n.midi = Math.round(n.midi); }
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
    } else {
      // poly: identical (tick, midi) duplicates collapse to the loudest/longest
      const res = [];
      for (const n of list) {
        const last = res[res.length - 1];
        if (last && last.tick === n.tick && last.midi === n.midi) { if (n.vel > last.vel) last.vel = n.vel; if (n.dur > last.dur) last.dur = n.dur; continue; }
        res.push(n);
      }
      list = res;
    }
    for (const n of list) {
      if (n.tick + n.dur > totalTicks) n.dur = totalTicks - n.tick;
      if (loop) {
        if (n.tick < loop.endTick && n.tick + n.dur > loop.endTick) n.dur = loop.endTick - n.tick;
        if (n.tick < loop.startTick && n.tick + n.dur > loop.startTick) n.dur = loop.startTick - n.tick;
      }
    }
    list = list.filter((n) => n.dur >= 1);
    return list.map((n) => {
      const o = { tick: n.tick, dur: isDrums ? Math.min(n.dur, STEP) : n.dur, midi: n.midi, vel: r3(clamp(n.vel, 0.01, 1)) };
      for (const f of NOTE_FIELDS) {
        if (n[f] === undefined || n[f] === null || n[f] === false) continue;
        if (f === 'vib') { if (n.vib > 0) o.vib = r3(clamp(n.vib, 0, 1)); }
        else if (f === 'vowel') o.vowel = clamp(Math.round(n.vowel), 0, 4);
        else if (f === 'bend') { if (n.bend) o.bend = r3(n.bend); }
        else o[f] = true;
      }
      return o;
    });
  }

  // =============================================================================================
  // 14. Title (pt-BR, gender/number agreement)
  // =============================================================================================
  // nouns: [word, 'm'|'f', plural?]; adjectives: [masc, fem]
  const TITLE_WORDS = {
    pop: { n: [['Coração', 'm'], ['Verão', 'm'], ['Brilho', 'm'], ['Sorriso', 'm'], ['Promessa', 'f'], ['Estrela', 'f'], ['Janela', 'f'], ['Dança', 'f'], ['Luzes', 'f', 1], ['Segredo', 'm'], ['Momento', 'm'], ['Cores', 'f', 1], ['Ondas', 'f', 1], ['Céu', 'm']], a: [['Dourado', 'Dourada'], ['Perfeito', 'Perfeita'], ['Infinito', 'Infinita'], ['Brilhante', 'Brilhante'], ['Novo', 'Nova'], ['Doce', 'Doce'], ['Elétrico', 'Elétrica'], ['Leve', 'Leve']] },
    indieRock: { n: [['Garagem', 'f'], ['Estrada', 'f'], ['Postal', 'm'], ['Bicicleta', 'f'], ['Domingo', 'm'], ['Avenida', 'f'], ['Fita', 'f'], ['Tarde', 'f'], ['Vizinhos', 'm', 1], ['Polaroides', 'f', 1], ['Rádio', 'm'], ['Varanda', 'f']], a: [['Antigo', 'Antiga'], ['Amarelo', 'Amarela'], ['Distante', 'Distante'], ['Pequeno', 'Pequena'], ['Esquecido', 'Esquecida'], ['Azul', 'Azul'], ['Tímido', 'Tímida']] },
    rock: { n: [['Estrada', 'f'], ['Trovão', 'm'], ['Motor', 'm'], ['Asfalto', 'm'], ['Fogo', 'm'], ['Rebelde', 'm'], ['Tempestade', 'f'], ['Rodovia', 'f'], ['Correntes', 'f', 1], ['Grito', 'm'], ['Noite', 'f'], ['Faísca', 'f']], a: [['Selvagem', 'Selvagem'], ['Elétrico', 'Elétrica'], ['Livre', 'Livre'], ['Ardente', 'Ardente'], ['Rápido', 'Rápida'], ['Pesado', 'Pesada'], ['Indomável', 'Indomável']] },
    punk: { n: [['Barulho', 'm'], ['Caos', 'm'], ['Esquina', 'f'], ['Muro', 'm'], ['Protesto', 'm'], ['Garagem', 'f'], ['Rua', 'f'], ['Sirene', 'f'], ['Fúria', 'f'], ['Megafone', 'm'], ['Cidade', 'f']], a: [['Barulhento', 'Barulhenta'], ['Sujo', 'Suja'], ['Rápido', 'Rápida'], ['Proibido', 'Proibida'], ['Contra', 'Contra'], ['Quebrado', 'Quebrada'], ['Insone', 'Insone']] },
    metal: { n: [['Abismo', 'm'], ['Trono', 'm'], ['Ruínas', 'f', 1], ['Aço', 'm'], ['Eclipse', 'm'], ['Serpente', 'f'], ['Tormenta', 'f'], ['Legião', 'f'], ['Cinzas', 'f', 1], ['Martelo', 'm'], ['Profecia', 'f'], ['Lâmina', 'f']], a: [['Sombrio', 'Sombria'], ['Infernal', 'Infernal'], ['Eterno', 'Eterna'], ['Maldito', 'Maldita'], ['Negro', 'Negra'], ['Ancestral', 'Ancestral'], ['Implacável', 'Implacável']] },
    boomBap: { n: [['Quebrada', 'f'], ['Vinil', 'm'], ['Esquina', 'f'], ['Rima', 'f'], ['Concreto', 'm'], ['Metrô', 'm'], ['Memórias', 'f', 1], ['Beco', 'm'], ['Caderno', 'm'], ['Calçada', 'f'], ['Batida', 'f']], a: [['Antigo', 'Antiga'], ['Cinzento', 'Cinzenta'], ['Firme', 'Firme'], ['Noturno', 'Noturna'], ['Clássico', 'Clássica'], ['Real', 'Real']] },
    trap: { n: [['Neblina', 'f'], ['Diamante', 'm'], ['Cofre', 'm'], ['Madrugada', 'f'], ['Fumaça', 'f'], ['Corrente', 'f'], ['Sombras', 'f', 1], ['Visão', 'f'], ['Gelo', 'm'], ['Avenida', 'f'], ['Neon', 'm']], a: [['Gelado', 'Gelada'], ['Escuro', 'Escura'], ['Pesado', 'Pesada'], ['Frio', 'Fria'], ['Roxo', 'Roxa'], ['Blindado', 'Blindada'], ['Lento', 'Lenta']] },
    phonk: { n: [['Drift', 'm'], ['Fantasma', 'm'], ['Asfalto', 'm'], ['Memphis', 'f'], ['Neblina', 'f'], ['Caveira', 'f'], ['Turbo', 'm'], ['Sombra', 'f'], ['Curva', 'f'], ['Faróis', 'm', 1], ['Pista', 'f']], a: [['Maldito', 'Maldita'], ['Noturno', 'Noturna'], ['Sombrio', 'Sombria'], ['Veloz', 'Veloz'], ['Gelado', 'Gelada'], ['Proibido', 'Proibida']] },
    lofi: { n: [['Café', 'm'], ['Janela', 'f'], ['Chuva', 'f'], ['Caderno', 'm'], ['Tarde', 'f'], ['Gato', 'm'], ['Biblioteca', 'f'], ['Cobertor', 'm'], ['Nuvens', 'f', 1], ['Varanda', 'f'], ['Domingo', 'm'], ['Lembranças', 'f', 1]], a: [['Quentinho', 'Quentinha'], ['Sonolento', 'Sonolenta'], ['Calmo', 'Calma'], ['Macio', 'Macia'], ['Distante', 'Distante'], ['Lento', 'Lenta'], ['Morno', 'Morna']] },
    house: { n: [['Pista', 'f'], ['Groove', 'm'], ['Madrugada', 'f'], ['Calor', 'm'], ['Clube', 'm'], ['Luzes', 'f', 1], ['Movimento', 'm'], ['Ritmo', 'm'], ['Cidade', 'f'], ['Terraço', 'm']], a: [['Quente', 'Quente'], ['Profundo', 'Profunda'], ['Dourado', 'Dourada'], ['Livre', 'Livre'], ['Infinito', 'Infinita'], ['Vibrante', 'Vibrante']] },
    techno: { n: [['Armazém', 'm'], ['Pulso', 'm'], ['Máquina', 'f'], ['Circuito', 'm'], ['Frequência', 'f'], ['Concreto', 'm'], ['Sinal', 'm'], ['Labirinto', 'm'], ['Túnel', 'm'], ['Sistema', 'm']], a: [['Hipnótico', 'Hipnótica'], ['Industrial', 'Industrial'], ['Escuro', 'Escura'], ['Infinito', 'Infinita'], ['Frio', 'Fria'], ['Mecânico', 'Mecânica']] },
    dnb: { n: [['Velocidade', 'f'], ['Horizonte', 'm'], ['Correnteza', 'f'], ['Órbita', 'f'], ['Tempestade', 'f'], ['Cidade', 'f'], ['Impulso', 'm'], ['Atmosfera', 'f'], ['Fuga', 'f'], ['Relâmpago', 'm']], a: [['Líquido', 'Líquida'], ['Veloz', 'Veloz'], ['Submerso', 'Submersa'], ['Elétrico', 'Elétrica'], ['Distante', 'Distante'], ['Azul', 'Azul']] },
    synthwave: { n: [['Neon', 'm'], ['Miami', 'f'], ['Horizonte', 'm'], ['Avenida', 'f'], ['Fita', 'f'], ['Grade', 'f'], ['Pôr do Sol', 'm'], ['Arcade', 'm'], ['Rodovia', 'f'], ['Palmeiras', 'f', 1], ['Cromo', 'm']], a: [['Magenta', 'Magenta'], ['Retrô', 'Retrô'], ['Noturno', 'Noturna'], ['Elétrico', 'Elétrica'], ['Infinito', 'Infinita'], ['Digital', 'Digital']] },
    edm: { n: [['Festival', 'm'], ['Euforia', 'f'], ['Céu', 'm'], ['Explosão', 'f'], ['Estrelas', 'f', 1], ['Multidão', 'f'], ['Horizonte', 'm'], ['Energia', 'f'], ['Galáxia', 'f'], ['Coração', 'm']], a: [['Infinito', 'Infinita'], ['Brilhante', 'Brilhante'], ['Gigante', 'Gigante'], ['Eufórico', 'Eufórica'], ['Livre', 'Livre'], ['Luminoso', 'Luminosa']] },
    funkCarioca: { n: [['Baile', 'm'], ['Favela', 'f'], ['Morro', 'm'], ['Tamborzão', 'm'], ['Quadra', 'f'], ['Paredão', 'm'], ['Bonde', 'm'], ['Praia', 'f'], ['Calor', 'm'], ['Madrugada', 'f'], ['Rasteirinha', 'f']], a: [['Pesado', 'Pesada'], ['Quente', 'Quente'], ['Brabo', 'Braba'], ['Carioca', 'Carioca'], ['Doido', 'Doida'], ['Sinistro', 'Sinistra']] },
  };
  const TITLE_MATERIALS = ['Neon', 'Ouro', 'Prata', 'Vidro', 'Fogo', 'Gelo', 'Fumaça', 'Cristal', 'Concreto', 'Seda', 'Néctar', 'Veludo', 'Areia', 'Vento'];

  function pluralize(w) {
    if (/ão$/.test(w)) return w.replace(/ão$/, 'ões');
    if (/[aeiouáéíóúâêôô]$/i.test(w)) return w + 's';
    if (/il$/.test(w)) return w.replace(/il$/, 'is');
    if (/l$/.test(w)) return w.replace(/l$/, 'is');
    if (/m$/.test(w)) return w.replace(/m$/, 'ns');
    if (/[rzs]$/.test(w)) return /s$/.test(w) ? w : w + 'es';
    return w + 's';
  }
  function agree(adj, noun) {
    const b = noun[1] === 'f' ? adj[1] : adj[0];
    return noun[2] ? pluralize(b) : b;
  }
  function article(noun, contracted) {
    const a = noun[1] === 'f' ? (noun[2] ? 'as' : 'a') : (noun[2] ? 'os' : 'o');
    return contracted ? 'd' + a : a.charAt(0).toUpperCase() + a.slice(1);
  }
  function makeTitle(rng, genre) {
    const W = TITLE_WORDS[genre] || TITLE_WORDS.pop;
    const n1 = rng.pick(W.n);
    let n2 = rng.pick(W.n);
    for (let k = 0; k < 4 && n2[0] === n1[0]; k++) n2 = rng.pick(W.n);
    const pattern = rng.weighted([['NA', 3], ['NdM', 1.5], ['ANdN', 2], ['NdNA', 1.2], ['NdN', 1.2]]);
    switch (pattern) {
      case 'NA': return n1[0] + ' ' + agree(rng.pick(W.a), n1);
      case 'NdM': return n1[0] + ' de ' + rng.pick(TITLE_MATERIALS);
      case 'ANdN': return article(n1) + ' ' + n1[0] + ' ' + article(n2, true) + ' ' + n2[0];
      case 'NdNA': return n1[0] + ' ' + article(n2, true) + ' ' + n2[0] + ' ' + agree(rng.pick(W.a), n2);
      default: return n1[0] + ' ' + article(n2, true) + ' ' + n2[0];
    }
  }

  // =============================================================================================
  // 10. Melody machinery: rhythm vocabulary, contours, scale tools, Viterbi realisation
  // =============================================================================================
  // One bar per string (4/4, 16 steps): 'x' onset, '-' sustain, '.' rest.
  const HOOK_R = ['x-x-x---x-x-x---', 'x--x--x-x-------', '..x-x-x-x---x---', 'x-x-x-x-x--x----', 'x---x-x-x---x---', 'x-xx-x--x-x-x---',
    'x--x--x---x-x---', '.x-x-x--x-x-x---', 'x-x--x--x-x-----', 'x--x--x-x-x-x---', '..x-x-x--x--x---', 'x-x-x-x-x-------', 'x-x-x-x-x-x-x---'];
  const CLOSE_R = ['x-------x-------', 'x---x---x-------', 'x-x-x-----------', 'x--x--x---------', 'x-x-x-x-x-------', 'x---x-x-x-------', 'x-x-x---x-------'];
  const CAD_R = ['x-----------....', 'x-------x-------', 'x---------------', 'x-------....x-x-', 'x-x-x-------....'];
  const FIN_R = ['x---------------', 'x-----------....', 'x-------........'];
  const VERSE_R = ['x-x-x-x-x-x-x---', '..x-x-x-x-x-x...', 'x-xx-xx-x-x-....', 'x-x-x-x-x-x-....', '..x-x-xx-x-x....', 'x-x-xx-x....x-x-',
    '....x-x-x-x-x---', 'x-x-x---x-x-x...', 'x-x-x-x-x-------', '..x-x-x-x-------'];
  const VERSE_END_R = ['x-x-x-----......', 'x-x-x-x-x-......', 'x---x---x-......', 'x-------........', 'x-x-x---........'];
  const PRE_R = ['x-x-x-x-x-x-x-x-', 'x---x---x---x---', 'x-x-x---x-x-x---', 'x--x--x-x--x--x-', 'x-x-x-x-x---x---'];
  const LOOP_R = {
    trap: ['x--x--x-x--x--x-', '..x..x..x..x.x..', 'x-x...x-x-..x...', 'x..x..x.x.x.....', 'x--x--x---x-x---', '..x-x-x-..x-x-x-'],
    lofi: ['x-----x-x---x---', '..x---x---x-x---', 'x---x-x-----x---', 'x--x----x---x-x-', '..x-x-----x-x---', 'x-----x---x-----'],
    boomBap: ['x-----x-x-------', 'x---x---x-x-x---', '..x---x---x-x...', 'x-x-----x---x---', 'x--x--x-----x---'],
  };
  const DROP_R = ['x..x..x...x..x..', 'x..x..x.x..x..x.', 'x.x..x..x.x..x..', '..x..x..x..x.x..', 'x..x..x...x.x...', 'x..x...x..x.x...',
    'x.....x...x.....', 'x..x......x.....', '..x...x...x.....', 'x..x.xx.x..x.xx.', 'x.xx.x..x.xx.x..', 'x..xx.x.x..x.x.x'];
  const TECHNO_R = ['x.....x...x.....', '..x...x...x.x...', 'x.x.....x.x.....', '...x..x....x..x.', 'x.......x.x.....', 'x.......x.......', '..x.x..x..x.x..x', 'x..x.x..x.xx..x.'];
  const COWBELL_R = ['x..x..x.x..x..x.', 'x.xx.x.xx.x..x.x', 'x..x.x..x..x.xx.', 'xx.x..x.x.x..x..', 'x..x..x.x.xx.x..', 'x.x..x.xx..x.x..'];
  const COMPOUND_CELLS = ['x-x-x-', 'x---x-', 'x-----', 'x-xxx-', 'x-x---', '..x-x-', 'x---xx'];

  // rhythm for one bar of a meter from a library (compound meters: beat cells)
  function barRhythm(rng, M, lib, density) {
    if (!M.compound) {
      if (density === undefined) return rng.pick(lib);
      return rng.weighted(lib.map((s) => [s, 1 / (1 + Math.abs(rhythm(s).length - density))]));
    }
    let s = '';
    for (let b = 0; b < M.beats; b++) s += rng.pick(COMPOUND_CELLS);
    return s;
  }
  function fitSteps(str, M) {
    if (str.length === M.steps) return str;
    if (str.length > M.steps) return str.slice(0, M.steps);
    return str + '.'.repeat(M.steps - str.length);
  }

  // Melodic gestures (scale steps) and contours (adapted from the 16-bit engine)
  function gesture(rng, name, k) {
    const out = [];
    const fill = (v) => { while (out.length < k) out.push(v); };
    switch (name) {
      case 'runUp': fill(1); break;
      case 'runDown': fill(-1); break;
      case 'arpUp': { const a = [2, 2, 3, 2, 2]; for (let i = 0; i < k; i++) out.push(i < 3 ? a[i] : -1); break; }
      case 'arpDown': { const a = [-2, -2, -3]; for (let i = 0; i < k; i++) out.push(i < 3 ? a[i] : 1); break; }
      case 'leapUp': out.push(rng.weighted([[3, 3], [4, 3], [5, 1]])); fill(-1); break;
      case 'leapDown': out.push(-rng.weighted([[3, 3], [4, 2]])); fill(1); break;
      case 'turnUp': { const a = [1, -1, -1, 1, 2]; for (let i = 0; i < k; i++) out.push(a[i % a.length]); break; }
      case 'turnDown': { const a = [-1, 1, 1, -1, -2]; for (let i = 0; i < k; i++) out.push(a[i % a.length]); break; }
      case 'repeat': for (let i = 0; i < k; i++) out.push(i % 3 === 2 ? rng.pick([1, -1]) : 0); break;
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
    repeat: [[['repeat', 1]], [['runUp', 1], ['runDown', 1], ['neighbor', 1]]],
    climb: [[['runUp', 2], ['skipUp', 2]], [['leapDown', 2], ['arpDown', 1]]],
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
      if (i >= 2 && d !== 0 && o[i - 1] - o[i - 2] !== 0 && sign(d) !== sign(o[i - 1] - o[i - 2])) turns++;
      if (i >= 3 && o[i] === o[i - 2] && o[i - 1] === o[i - 3]) osc++;
    }
    const range = mx - mn;
    let s = 0;
    s -= Math.abs(range - (n >= 6 ? 5 : 3.5)) * 0.8;
    if (range < 2) s -= 3;
    if (range > 7) s -= 2 * (range - 7);
    s -= Math.max(0, rep - Math.max(1, n * 0.3)) * 1.0;
    s -= osc * 1.5;
    s += leaps === 1 ? 1.5 : leaps === 2 ? 0.8 : leaps === 0 ? -0.3 : -0.8 * (leaps - 2);
    s -= big > 1 ? 1.5 : 0;
    s -= Math.abs(turns - Math.min(3, Math.max(1, Math.round(n / 4)))) * 0.6;
    s += steps / Math.max(1, n - 1) * 1.5;
    return s + rng.float(0, 1.2);
  }

  function scaleTool(tonic, mode, refMidi) {
    const arr = T.scaleMidisInRange(tonic, mode, 0, 127);
    let refIdx = arr.indexOf(refMidi);
    if (refIdx < 0) refIdx = arr.indexOf(T.nearestScaleMidi(tonic, mode, refMidi, 0));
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

  // second-order Viterbi over candidate pitches (16-bit engine)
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
          const basec = pairCost(i, b, c) + c.u;
          let best = Infinity, arg = 0;
          for (let j = 0; j < na; j++) {
            const v = cost[j * nb + k];
            if (v === Infinity) continue;
            const t = v + tripleCost(i, cands[i - 2][j], b, c);
            if (t < best) { best = t; arg = j; }
          }
          nCost[k * nc + l] = best + basec;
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
    for (let i = N - 1; i >= 2; i--) path[i - 2] = back[i][path[i - 1] * cands[i].length + path[i]];
    return path;
  }

  function intervalCost(iv) {
    const a = Math.abs(iv);
    if (a === 0) return 0.7;
    if (a <= 2) return 0;
    if (a <= 4) return 0.5;
    if (a === 5) return 1.3;
    if (a === 6) return 60;
    if (a === 7) return 2;
    if (a <= 9) return 3;
    if (a <= 11) return 9;
    if (a === 12) return 4;
    return 80;
  }

  // Realise items [{tick, dur, target, goal?, fixed?, kind?}] (absolute ticks, one section) -> midi[]
  function realizeLine(ctx, sec, items, lo, hi, opts) {
    opts = opts || {};
    const M = ctx.M;
    if (!items.length) return [];
    const sc = T.scalePcs(sec.tonic, sec.mode);
    const ctxNotes = (opts.context || []).slice(-2).map((m) => ({ fixed: m, tick: -1, dur: 1, target: m }));
    const all = ctxNotes.concat(items);
    const info = all.map((it) => {
      if (it.fixed !== undefined) return [{ m: it.fixed, chord: true, pc: mod12(it.fixed), u: 0, root: -1 }];
      const ce = chordAt(sec, it.tick);
      const ch = ce.chord;
      const chromatic = ch.pcs.filter((p) => !inArr(sc, p));
      const rel = it.tick - sec.startTick;
      const downbeat = rel % M.bar === 0 || (!M.compound && rel % (M.bar / 2) === 0);
      const onBeat = rel % M.beat === 0;
      const eighth = rel % (M.compound ? STEP * 2 : M.beat / 2) === 0;
      const out = [];
      const span = opts.span || 7;
      for (let m = Math.max(lo, it.target - span); m <= Math.min(hi, it.target + span); m++) {
        const pc = mod12(m);
        const isChord = inArr(ch.pcs, pc);
        let ok = isChord || inArr(sc, pc);
        if (ok && !isChord) for (const x of chromatic) if (mod12(x - pc) === 1 || mod12(pc - x) === 1) ok = false;
        if (!ok) continue;
        let u = Math.abs(m - it.target) * (it.kind === 'hook' ? 0.9 : 0.55);
        if (!isChord) {
          if (it.goal) u += 14;
          else if (downbeat) u += opts.loose ? 5 : 10;
          else if (onBeat) u += opts.loose ? 2.5 : 3.5;
          else if (eighth) u += 0.9;
          else u += 0.35;
        }
        if (it.goal === 'final' && pc !== ch.root) u += pc === ch.pcs[1] ? 3 : 7;
        if (it.goal === 'half' && pc !== ch.root && pc !== ch.pcs[1]) u += 2;
        out.push({ m, chord: isChord, pc, u, root: ch.root, atChange: ce.startTick === it.tick });
      }
      if (!out.length) {
        const inR = T.chordMidisInRange(ch, lo, hi).sort((a, b) => Math.abs(a - it.target) - Math.abs(b - it.target));
        for (const m of inR.slice(0, 3)) out.push({ m, chord: true, pc: mod12(m), u: Math.abs(m - it.target), root: ch.root, atChange: false });
        if (!out.length) out.push({ m: fold(it.target, lo, hi), chord: false, pc: mod12(it.target), u: 0, root: ch.root, atChange: false });
      }
      return out;
    });
    const gapOf = (i) => (i > 0 && all[i - 1].tick >= 0 ? all[i].tick - (all[i - 1].tick + all[i - 1].dur) : 0);
    const pair = (i, a, b) => {
      const iv = b.m - a.m;
      let c = intervalCost(iv);
      const want = all[i].target - all[i - 1].target;
      if (want !== 0 && sign(iv) !== sign(want)) c += 1.1;
      if (want === 0 && iv === 0) c -= 0.6;
      // parallel octaves/fifths with the bass (chord roots) at chord changes
      if (b.atChange && a.root >= 0 && b.root >= 0 && a.root !== b.root) {
        const ia = mod12(a.m - a.root), ib = mod12(b.m - b.root);
        if (ia === ib && (ia === 0 || ia === 7)) {
          let bd = mod12(b.root - a.root);
          bd = bd > 6 ? -1 : 1;
          if (sign(iv) === bd) c += 3;
        }
      }
      const gap = gapOf(i);
      if (gap >= M.bar) c *= 0.4; else if (gap >= M.beat) c *= 0.7;
      return Math.abs(iv) === 6 || Math.abs(iv) > 12 ? Math.max(c, 50) : c;
    };
    const triple = (i, a, b, c) => {
      let cost = 0;
      const i1 = b.m - a.m, i2 = c.m - b.m;
      if (Math.abs(i1) >= 5) {
        if (sign(i2) === -sign(i1) && Math.abs(i2) <= 2 && i2 !== 0) cost += 0;
        else if (sign(i2) === -sign(i1) && Math.abs(i2) <= 4) cost += 3;
        else cost += 6;
      }
      if (Math.abs(i1) >= 3 && Math.abs(i2) >= 3 && sign(i1) === sign(i2)) cost += (Math.abs(i1) + Math.abs(i2) <= 7 && a.chord && b.chord && c.chord) ? 0.5 : 2.2;
      if (!b.chord) {
        const okIn = Math.abs(i1) <= 2 && i1 !== 0, okOut = Math.abs(i2) <= 2 && i2 !== 0;
        if (!okIn || !okOut) cost += okOut && sign(i2) === -sign(i1) ? 2 : 6;
      }
      return cost;
    };
    const path = viterbi(info, pair, triple);
    return info.map((c, i) => c[path[i]].m).slice(ctxNotes.length);
  }

  // Leap recovery: after a leap (>= 4th) the line should turn back by step. Moves the next note to a
  // step back (chord tone on beats), else narrows the leap. `locked(i)` protects notes.
  function recoverLeaps(ctx, sec0, notes, lo, hi, locked) {
    const M = ctx.M;
    const isLocked = (i) => !!(locked && locked(i));
    const fits = (m, n) => {
      if (m < lo || m > hi) return false;
      const sec = sec0 || sectionAt(ctx, n.tick);
      const ch = chordAt(sec, n.tick).chord;
      const pc = mod12(m);
      if (inArr(ch.pcs, pc)) return true;
      return (n.tick - sec.startTick) % M.beat !== 0 && T.inScale(pc, sec.tonic, sec.mode);
    };
    const okPair = (x, y) => { const d = Math.abs(x - y); return d !== 6 && d <= 12; };
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i + 1 < notes.length; i++) {
        const a = notes[i - 1], b = notes[i], c = notes[i + 1];
        const iv = b.midi - a.midi;
        if (Math.abs(iv) < 5) continue;
        const iv2 = c.midi - b.midi;
        if (sign(iv2) === -sign(iv) && Math.abs(iv2) <= 2 && iv2 !== 0) continue;
        let done = false;
        if (!isLocked(i + 1)) {
          for (const st of [1, 2]) {
            const m = b.midi - sign(iv) * st;
            const d = notes[i + 2];
            if (fits(m, c) && (!d || okPair(d.midi, m))) { c.midi = m; done = true; break; }
          }
        }
        if (!done && !isLocked(i)) {
          let best = null, bc = 1e9;
          for (let m = b.midi - 7; m <= b.midi + 7; m++) {
            if (Math.abs(m - a.midi) >= 5 || m === b.midi || !fits(m, b) || !okPair(c.midi, m)) continue;
            const cost = Math.abs(m - b.midi) + (m === a.midi ? 1.5 : 0);
            if (cost < bc) { bc = cost; best = m; }
          }
          if (best !== null) { b.midi = best; done = true; }
        }
        if (!done && !isLocked(i - 1) && i >= 2) {
          const z = notes[i - 2];
          const reach = b.tick - (a.tick + a.dur) >= M.beat ? 9 : 4;
          for (let m = a.midi + sign(iv) * 1; Math.abs(m - a.midi) <= reach; m += sign(iv)) {
            if (Math.abs(b.midi - m) < 5 && Math.abs(m - z.midi) < 5 && fits(m, a) && okPair(z.midi, m)) { a.midi = m; break; }
          }
        }
      }
    }
  }

  // Seams between a locked run (memorised hook copy) and free notes: the free side (up to 3 notes of
  // the same phrase) is re-pitched so the line meets the hook by step, or leaves it with the
  // recovery its last leap expects. Small exhaustive search; applied only when it removes faults.
  function smoothLockedSeams(ctx, notes, lo, hi, locked) {
    const n = notes.length;
    const bar = ctx.M.bar;
    const isL = (i) => !!locked(i);
    const gapOK = (i) => i > 0 && i < n && notes[i].tick - (notes[i - 1].tick + notes[i - 1].dur) < bar;
    const penOf = (i, m) => {
      if (m < lo || m > hi) return null;
      const nt = notes[i];
      const sec = sectionAt(ctx, nt.tick);
      const ch = chordAt(sec, nt.tick).chord;
      const pc = mod12(m);
      if (inArr(ch.pcs, pc)) return 0;
      if (!T.inScale(pc, sec.tonic, sec.mode)) return null;
      return nt.tick % ctx.M.beat === 0 ? 4 : 0.5;
    };
    for (let j = 1; j < n; j++) {
      const lj = isL(j);
      if (lj === isL(j - 1) || !gapOK(j)) continue;
      const w = [];
      if (lj) {
        for (let k = j - 1; k >= 0 && w.length < 3 && !isL(k); k--) { w.unshift(k); if (!gapOK(k)) break; }
      } else {
        for (let k = j; k < n && w.length < 3 && !isL(k); k++) { w.push(k); if (!gapOK(k + 1)) break; }
      }
      if (!w.length) continue;
      const assign = {};
      const val = (i) => (assign[i] !== undefined ? assign[i] : notes[i].midi);
      const w0 = w[0], w1 = w[w.length - 1];
      const cost = () => {
        let c = 0;
        for (const i of w) c += 0.3 * Math.abs(val(i) - notes[i].midi) + penOf(i, val(i));
        for (let i = Math.max(1, w0); i <= Math.min(n - 1, w1 + 1); i++) {
          const d = Math.abs(val(i) - val(i - 1));
          if (d === 6 || d > 12) c += 1000;
          else if (d >= 5) c += 1;
        }
        for (let i = Math.max(1, w0 - 1); i <= Math.min(n - 2, w1 + 1); i++) {
          const iv = val(i) - val(i - 1);
          if (Math.abs(iv) < 5 || !gapOK(i) || !gapOK(i + 1)) continue;
          const iv2 = val(i + 1) - val(i);
          if (!(sign(iv2) === -sign(iv) && Math.abs(iv2) <= 2)) c += 100;
        }
        return c;
      };
      const base = w.map((i) => notes[i].midi);
      if (base.some((m, k) => penOf(w[k], m) === null)) continue;
      const orig = cost();
      if (orig < 100) continue;
      const cands = w.map((i) => {
        const o = [];
        for (let m = notes[i].midi - 9; m <= notes[i].midi + 9; m++) if (penOf(i, m) !== null) o.push(m);
        return o;
      });
      let best = orig, bestA = null;
      const rec = (k) => {
        if (k === w.length) {
          const c = cost();
          if (c < best) { best = c; bestA = w.map((i) => assign[i]); }
          return;
        }
        for (const m of cands[k]) { assign[w[k]] = m; rec(k + 1); }
        delete assign[w[k]];
      };
      rec(0);
      if (bestA) w.forEach((i, k) => { notes[i].midi = bestA[k]; });
    }
  }

  // Post-pass on a mono line: no tritone leaps, no leaps above an octave. Modifies `notes` in place;
  // `locked(i)` protects notes (e.g. hook copies) — the other note of the pair moves instead.
  function repairLine(ctx, notes, lo, hi, locked) {
    const tryMove = (i, moveIdx) => {
      const a = notes[i - 1], b = notes[i];
      const n = notes[moveIdx];
      const other = moveIdx === i ? a : b;
      const sec = sectionAt(ctx, n.tick);
      const ch = chordAt(sec, n.tick).chord;
      const sc = T.scalePcs(sec.tonic, sec.mode);
      const strong = (n.tick - sec.startTick) % ctx.M.beat === 0;
      const nb = moveIdx === i ? notes[i + 1] : notes[i - 2];
      let best = null, bc = 1e9;
      for (let m = lo; m <= hi; m++) {
        const d = Math.abs(m - other.midi);
        if (d === 6 || d > 12) continue;
        if (nb && (Math.abs(nb.midi - m) === 6 || Math.abs(nb.midi - m) > 12)) continue;
        const isC = inArr(ch.pcs, mod12(m)), isS = inArr(sc, mod12(m));
        if (!isC && (!isS || strong)) continue;
        const c = Math.abs(m - n.midi) + (isC ? 0 : 1.5) + (d > 7 ? 2 : 0);
        if (c < bc) { bc = c; best = m; }
      }
      if (best === null || best === n.midi) return false;
      n.midi = best;
      return true;
    };
    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (let i = 1; i < notes.length; i++) {
        const iv = notes[i].midi - notes[i - 1].midi;
        if (Math.abs(iv) !== 6 && Math.abs(iv) <= 12) continue;
        const first = locked && locked(i) && !(locked(i - 1)) ? i - 1 : i;
        // the unlocked note moves; as a last resort the other one does
        if (tryMove(i, first) || tryMove(i, first === i ? i - 1 : i)) changed = true;
      }
      if (!changed) break;
    }
  }
  // =============================================================================================
  // 11. Lead (topline / loop / riff / drop / solo), counter, vocal chops, arpeggio, doubling
  // =============================================================================================
  function leadRangeFor(key) {
    const R = {
      sawLead: [62, 86], squareLead: [62, 86], pluck: [60, 86], bells: [67, 91], piano: [60, 86], epianoFM: [60, 84],
      gtrClean: [55, 81], gtrDist: [52, 81], cowbellPhonk: [64, 86], brass: [57, 81], organ: [60, 84], supersaw: [60, 86],
      strings: [60, 86], mallet: [62, 86],
    }[key] || [60, 84];
    const ir = Gn.INSTRUMENT_RANGES[key] || R;
    return [Math.max(R[0], ir[0]), Math.min(R[1], ir[1])];
  }
  const VIB_INST = ['sawLead', 'squareLead', 'brass', 'strings', 'supersaw', 'gtrClean', 'gtrDist', 'gtrCrunch'];

  function leadDensity(ctx, base) { return base * (0.7 + 0.6 * ctx.R.complexity) * ctx.prof.extra.leadDensity; }

  // degree-plan helpers ------------------------------------------------------------------------
  function barItems(M, str, bar, degs, kind) {
    const r = rhythm(fitSteps(str, M));
    return r.map((h, i) => ({ rel: bar * M.bar + h.s * STEP, dur: h.d * STEP, deg: degs[Math.min(i, degs.length - 1)], kind: kind || 'hook' }));
  }
  function nCount(M, str) { return rhythm(fitSteps(str, M)).length; }
  function lastDegOf(items) { return items.length ? items[items.length - 1].deg : 0; }
  function nearestDegMod(target, mods, lo, hi) {
    let best = target, bd = 1e9;
    for (let d = lo; d <= hi; d++) {
      if (!inArr(mods, mod(d, 7))) continue;
      const dist = Math.abs(d - target) + (d > target ? 0.1 : 0);
      if (dist < bd) { bd = dist; best = d; }
    }
    return best;
  }
  // highest tonic degree strictly below `d` (falls back to the nearest one in range)
  function tonicBelow(d, dmin, dmax) {
    for (let x = Math.min(d - 1, dmax); x >= dmin; x--) if (mod(x, 7) === 0 && d - x <= 6) return x;
    return nearestDegMod(d, [0], dmin, dmax);
  }
  function refMidiFor(ctx, sec, lo, hi) { return placePc(sec.tonic, (lo + hi) / 2 - 3, lo, hi); }

  // Anchor degree: a tone of the first chord near a fraction of the range.
  function anchorDeg(ctx, sec, tool, lo, hi, frac) {
    const c = sec.chords[0].chord;
    const target = Math.round(lo + (hi - lo) * frac);
    let best = tool.deg(target), bd = 1e9;
    for (let d = tool.deg(lo) + 1; d <= tool.deg(hi) - 1; d++) {
      const m = tool.midi(d);
      if (!inArr(c.pcs, mod12(m))) continue;
      const dist = Math.abs(m - target);
      if (dist < bd) { bd = dist; best = d; }
    }
    return best;
  }

  // A repeating plan should restart by step: its tail walks to one degree from the first note.
  function smoothSeam(items) {
    if (items.length < 3) return;
    const first = items[0].deg;
    const n = items.length;
    const last = items[n - 1];
    const target = last.deg >= first ? first + 1 : first - 1;
    const prev = items[n - 2].deg;
    last.deg = target;
    if (Math.abs(prev - target) > 2) items[n - 2].deg = target + sign(prev - target) * 1;
  }

  function makeMotif(rng, ctx, lib1, lib2, dens) {
    const M = ctx.M;
    let best = null;
    for (let k = 0; k < 6; k++) {
      const r1 = barRhythm(rng, M, lib1, dens);
      const r2 = rng.chance(0.35) ? r1 : barRhythm(rng, M, lib2, dens - 1);
      const n1 = nCount(M, r1), n2 = nCount(M, r2);
      const shape = rng.weighted([['arch', 3], ['wave', 2], ['descent', 1.5], ['climb', 1.5], ['leap', 1], ['neighbor', 1]]);
      const o = contour(rng, n1 + n2, shape);
      let sc = motifScore(o, rng);
      if (n1 < 3) sc -= 2;
      if (!best || sc > best.sc) best = { r1, r2, o1: o.slice(0, n1), o2: o.slice(n1), sc };
    }
    return best;
  }

  // Topline chorus hook: [hook 2][answer 2 -> 3rd/root][hook repeated][climax + final cadence]
  function planHook(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('hook');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const dmin = tool.deg(lo) + 1, dmax = tool.deg(hi) - 1;
    const unit = sec.bars >= 8 ? 8 : sec.bars >= 4 ? 4 : sec.bars;
    const mot = makeMotif(rng, ctx, HOOK_R, HOOK_R.concat(CLOSE_R), leadDensity(ctx, 5));
    const span = Math.max.apply(null, mot.o1.concat(mot.o2)) - Math.min.apply(null, mot.o1.concat(mot.o2));
    const A0 = clamp(anchorDeg(ctx, sec, tool, lo, hi, 0.55) - Math.round(span / 3), dmin, dmax - span);
    ctx.hookMotif = { r1: mot.r1, r2: mot.r2, o1: mot.o1, o2: mot.o2, A0 };
    const items = [];
    const add = (arr) => { for (const x of arr) items.push(x); };
    add(barItems(M, mot.r1, 0, mot.o1.map((x) => A0 + x)));
    if (unit >= 2) add(barItems(M, mot.r2, 1, mot.o2.map((x) => A0 + x)));
    if (unit >= 4) {
      const prevEnd = lastDegOf(items);
      let bestT = null, bs = -1e9;
      for (const t of [[1, 3, false], [2, 1.5, false], [-1, 1.5, false], [0, 1.2, true]]) {
        const o = t[2] ? mot.o1.map((x) => -x) : mot.o1;
        const degs = o.map((x) => A0 + t[0] + x);
        let s = t[1] - Math.max(0, Math.abs(degs[0] - prevEnd) - 2) * 0.9 + rng.float(0, 0.8);
        if (Math.min.apply(null, degs) < dmin || Math.max.apply(null, degs) > dmax) s -= 5;
        if (s > bs) { bs = s; bestT = degs; }
      }
      add(barItems(M, mot.r1, 2, bestT));
      const final = unit === 4;
      const cad = rng.pick(final ? FIN_R : CAD_R);
      const goal = final ? tonicBelow(lastDegOf(items), dmin, dmax) : nearestDegMod(lastDegOf(items) - 0.4, [0, 2], dmin, dmax);
      const cr = rhythm(fitSteps(cad, M));
      cr.forEach((h, i) => items.push({ rel: 3 * M.bar + h.s * STEP, dur: h.d * STEP, deg: i === 0 ? goal : A0 + (i === cr.length - 1 ? -1 : 1), kind: 'hook', goal: i === 0 ? (final ? 'final' : 'half') : null }));
    }
    if (unit >= 8) {
      for (const it of items.filter((x) => x.rel < 2 * M.bar)) items.push(Object.assign({}, it, { rel: it.rel + 4 * M.bar, copyOf: it.rel }));
      const top = Math.max.apply(null, items.map((x) => x.deg));
      const peak = Math.min(dmax, top + rng.int(1, 2));
      const mx = Math.max.apply(null, mot.o1);
      const climax = barItems(M, mot.r1, 6, mot.o1.map((x) => peak - mx + x));
      const g = tonicBelow(peak - 1, dmin, dmax);
      // the climax bar walks down toward the final tonic
      const k = climax.length;
      for (let j = Math.max(1, k - 3); j < k; j++) climax[j].deg = Math.max(g + 1, Math.min(climax[j].deg, climax[j - 1].deg - 1));
      add(climax);
      const fin = rhythm(fitSteps(rng.pick(FIN_R), M));
      fin.forEach((h, i) => items.push({ rel: 7 * M.bar + h.s * STEP, dur: h.d * STEP, deg: g, kind: 'hook', goal: i === 0 ? 'final' : null }));
    }
    return { bars: unit, items: items.sort((a, b) => a.rel - b.rel), name: 'hook' };
  }

  function planVerse(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('lead:verse');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const dmin = tool.deg(lo) + 1, dmax = tool.deg(hi) - 2;
    const hookA = ctx.hookAnchorMidi || Math.round(lo + (hi - lo) * 0.55);
    const A = clamp(tool.deg(hookA - 4), dmin + 1, dmax - 3);
    const unit = sec.bars >= 8 ? 8 : Math.max(1, Math.min(4, sec.bars));
    const dens = leadDensity(ctx, 6);
    const rA = barRhythm(rng, M, VERSE_R, dens), rB = barRhythm(rng, M, VERSE_R, dens);
    const shp = () => rng.weighted([['repeat', 3], ['neighbor', 2], ['wave', 1.2], ['arch', 1]]);
    const cA = contour(rng, nCount(M, rA), shp()), cB = contour(rng, nCount(M, rB), shp());
    const e1 = rng.pick(VERSE_END_R), e2 = rng.pick(VERSE_END_R);
    const cE = contour(rng, Math.max(nCount(M, e1), nCount(M, e2)), 'descent');
    const items = [];
    const add = (arr) => { for (const x of arr) items.push(x); };
    const bars = unit === 8 ? [[rA, cA, 0], [e1, cE, 0], [rA, cA, 1], [e2, cE, 1], [rB, cB, 1], [rB, cB, 2], [rA, cA, 0]] : unit >= 4 ? [[rA, cA, 0], [e1, cE, 0], [rB, cB, 1]] : [[rA, cA, 0]];
    bars.forEach((b, i) => add(barItems(M, b[0], i, b[1].map((x) => A + b[2] + x), 'verse')));
    if (unit >= 2) {
      const cad = rhythm(fitSteps(rng.pick(['x-------........', 'x---x---x-------', 'x-x-x-------....']), M));
      const hookDeg = ctx.hookFirstMidi ? tool.deg(ctx.hookFirstMidi) : lastDegOf(items);
      const goal = nearestDegMod(Math.round((lastDegOf(items) + hookDeg) / 2), [1, 4], dmin, dmax);
      cad.forEach((h, i) => items.push({ rel: (unit - 1) * M.bar + h.s * STEP, dur: h.d * STEP, deg: i === cad.length - 1 ? goal : goal + (cad.length - 1 - i), kind: 'verse', goal: i === cad.length - 1 ? 'half' : null }));
    }
    return { bars: unit, items, name: 'verse' };
  }

  function planPre(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('lead:pre');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const dmax = tool.deg(hi) - 1;
    const hookA = ctx.hookAnchorMidi || Math.round(lo + (hi - lo) * 0.55);
    const base = clamp(tool.deg(hookA - 4), tool.deg(lo) + 1, dmax - sec.bars - 3);
    const cell = barRhythm(rng, M, PRE_R, leadDensity(ctx, 5));
    const inner = contour(rng, nCount(M, cell), rng.pick(['climb', 'arch', 'neighbor'])).map((x) => clamp(x, -1, 2));
    const items = [];
    const bars = Math.max(1, sec.bars);
    for (let b = 0; b < bars - 1; b++) for (const it of barItems(M, cell, b, inner.map((x) => base + b + x), 'pre')) items.push(it);
    const fifth = Math.min(dmax, base + 4);
    for (const it of barItems(M, rng.pick(['x---------------', 'x-------x-------', 'x---x---x-------']), bars - 1, [fifth - 1, fifth, fifth], 'pre')) items.push(it);
    items[items.length - 1].goal = 'half';
    return { bars, items, name: 'pre' };
  }

  function planBridge(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('lead:bridge');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const dmin = tool.deg(lo) + 1, dmax = tool.deg(hi) - 1;
    const mot = ctx.hookMotif || makeMotif(rng, ctx, HOOK_R, CLOSE_R, leadDensity(ctx, 4));
    const A = clamp((mot.A0 !== undefined ? mot.A0 : anchorDeg(ctx, sec, tool, lo, hi, 0.5)) + 1, dmin + 3, dmax - 3);
    const i1 = mot.o1.map((x) => -x), i2 = mot.o2.map((x) => -x);
    const items = [];
    const unit = sec.bars >= 8 ? 8 : Math.max(1, Math.min(4, sec.bars));
    const seq = [[mot.r1, i1, 0], [mot.r2, i2, 0], [mot.r1, i1, -1], [CLOSE_R[1], [0, -1, -2], -1], [mot.r1, i1, 2], [mot.r2, i2, 2], [mot.r1, i1, 1]];
    for (let b = 0; b < unit - 1; b++) for (const it of barItems(M, seq[b][0], b, seq[b][1].map((x) => A + seq[b][2] + x), 'bridge')) items.push(it);
    const goal = nearestDegMod(lastDegOf(items), [4, 1], dmin, dmax);
    for (const it of barItems(M, 'x-----------....', unit - 1, [goal], 'bridge')) { it.goal = 'half'; items.push(it); }
    void rng;
    return { bars: unit, items, name: 'bridge' };
  }

  function planSolo(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('lead:solo');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const dmin = tool.deg(lo) + 1, dmax = tool.deg(hi) - 1;
    let cur = anchorDeg(ctx, sec, tool, lo, hi, 0.45);
    const items = [];
    const bend = /^gtr/.test(ctx.inst.lead.key);
    const bars = Math.max(2, sec.bars);
    for (let b = 0; b < bars; b += 2) {
      const climax = b + 2 >= bars;
      const cx = ctx.R.complexity;
      const kind = climax ? 'run' : rng.weighted([['call', 3], ['run', 1 + 2 * cx], ['bend', (bend ? 2 : 0.5) * (1.4 - cx)]]);
      if (kind === 'call') {
        const r = barRhythm(rng, M, HOOK_R);
        const c = contour(rng, nCount(M, r), rng.pick(['arch', 'wave', 'climb']));
        for (const it of barItems(M, r, b, c.map((x) => cur + x), 'solo')) items.push(it);
        cur = clamp(lastDegOf(items) + rng.pick([-1, 1, 2]), dmin + 2, dmax - 4);
        for (const it of barItems(M, rng.pick(CLOSE_R), b + 1, [cur, cur - 1, cur - 2, cur - 1], 'solo')) items.push(it);
      } else if (kind === 'run') {
        const up = climax || rng.chance(0.55);
        const n = M.steps;
        const start = up ? clamp(cur - 2, dmin, dmax - 8) : clamp(cur + 4, dmin + 8, dmax);
        for (let i = 0; i < n; i++) items.push({ rel: b * M.bar + i * STEP, dur: STEP, deg: clamp(start + (up ? 1 : -1) * Math.round(i * 0.6), dmin, dmax), kind: 'solo' });
        const land = clamp(lastDegOf(items) + (up ? 1 : -1), dmin, dmax);
        if (b + 1 < bars) items.push({ rel: (b + 1) * M.bar, dur: climax ? M.bar - STEP * 2 : M.beat * 2, deg: climax ? nearestDegMod(land, [0, 2, 4], dmin, dmax) : land, kind: 'solo', goal: climax ? 'final' : null, vib: 0.5 });
        if (!climax && b + 1 < bars) for (const it of barItems(M, '........x-x-x---', b + 1, [land - 1, land - 2, land - 1], 'solo')) items.push(it);
        cur = clamp(land - 1, dmin + 2, dmax - 4);
      } else {
        for (const it of barItems(M, 'x---x-----------', b, [cur, cur + 1], 'solo')) items.push(it);
        items.push({ rel: (b + 1) * M.bar + 2 * STEP, dur: M.beat * 2, deg: cur + 2, kind: 'solo', bend: 2 });
        for (const it of barItems(M, '..........x-x---', b + 1, [cur + 1, cur], 'solo')) items.push(it);
      }
    }
    return { bars, items: items.filter((it) => it.rel < bars * M.bar).sort((a, b) => a.rel - b.rel), name: 'solo' };
  }

  function planLoop(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('lead:loop');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const lib = LOOP_R[ctx.R.genre] || LOOP_R.trap;
    const bars = ctx.R.genre === 'boomBap' && rng.chance(0.5) ? 1 : 2;
    const A = anchorDeg(ctx, sec, tool, lo, hi, 0.55);
    const items = [];
    const dens = leadDensity(ctx, 4.5);
    const r1 = barRhythm(rng, M, lib, dens);
    const r2 = rng.chance(0.4) ? r1 : barRhythm(rng, M, lib, dens);
    const c = contour(rng, nCount(M, r1) + nCount(M, r2), rng.weighted([['arch', 2], ['wave', 2], ['neighbor', 1.5], ['descent', 1.5]]));
    const n1 = nCount(M, r1);
    for (const it of barItems(M, r1, 0, c.slice(0, n1).map((x) => A + clamp(x, -3, 4)), 'loop')) items.push(it);
    if (bars === 2) for (const it of barItems(M, r2, 1, c.slice(n1).map((x) => A + clamp(x, -3, 4)), 'loop')) items.push(it);
    smoothSeam(items);
    return { bars, items, name: 'loop', sequence: true };
  }

  function planDrop(ctx, sec, lo, hi) {
    const rng = ctx.base.fork('lead:drop');
    const M = ctx.M;
    const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
    const items = [];
    if (ctx.R.genre === 'techno') {
      const dens = leadDensity(ctx, 3.6);
      const r = M.compound ? barRhythm(rng, M, TECHNO_R) : rng.weighted(TECHNO_R.map((x) => [x, 1 / (1 + (rhythm(x).length - dens) * (rhythm(x).length - dens))]));
      const notesN = rng.int(1, ctx.R.complexity >= 0.6 ? 3 : 2);
      const root = tool.deg(placePc(sec.tonic, (lo + hi) / 2, lo, hi));
      const pool = [root, root + rng.pick([4, 7, 6])];
      if (notesN >= 3) pool.push(root + rng.pick([2, 3])); // busier at high complexity: a third pitch
      rhythm(fitSteps(r, M)).forEach((h, i) => items.push({ rel: h.s * STEP, dur: Math.min(h.d, 2) * STEP, deg: pool[i % pool.length], kind: 'drop', fixedKey: true }));
      return { bars: 1, items, name: 'drop' };
    }
    // complexity drives the riff density (sparse 3-note stabs ... busy 16th syncopations)
    const dens = leadDensity(ctx, 5.2);
    const pickR = () => (M.compound ? barRhythm(rng, M, DROP_R) : rng.weighted(DROP_R.map((x) => [x, 1 / (1 + (rhythm(x).length - dens) * (rhythm(x).length - dens))])));
    const r1 = pickR();
    const r2 = rng.chance(0.5) ? r1 : pickR();
    const n1 = nCount(M, r1), n2 = nCount(M, r2);
    const c = contour(rng, n1 + n2, rng.weighted([['arch', 2], ['wave', 2], ['descent', 1], ['neighbor', 1]]));
    const A = anchorDeg(ctx, sec, tool, lo, hi, 0.6);
    const mk = (r, bar, degs) => rhythm(fitSteps(r, M)).forEach((h, i) => items.push({ rel: bar * M.bar + h.s * STEP, dur: Math.min(h.d, 3) * STEP, deg: A + clamp(degs[i], -3, 4), kind: 'drop' }));
    mk(r1, 0, c.slice(0, n1));
    mk(r2, 1, c.slice(n1));
    smoothSeam(items);
    return { bars: 2, items, name: 'drop' };
  }

  // Riff: kick-locked rhythm (cowbell 16ths in phonk), intervals relative to the chord root.
  function riffScale(ctx, sec) {
    const g = ctx.R.genre;
    const minor3 = T.MODES[sec.mode].intervals[2] === 3;
    if (g === 'rock' || g === 'punk') return minor3 ? [0, 3, 5, 7, 10] : sec.mode === 'mixolydian' ? [0, 2, 4, 7, 9, 10] : [0, 2, 4, 7, 9];
    return T.MODES[sec.mode].intervals.slice();
  }

  function planRiff(ctx, sec, lo, hi, kind) {
    const rng = ctx.base.fork('lead:riff:' + kind);
    const M = ctx.M;
    const g = ctx.R.genre;
    const bars = M.compound ? 1 : rng.chance(0.5) ? 2 : 1;
    const scale = riffScale(ctx, sec);
    const set = ctx.grooves;
    const kLane = ((kind === 'hook' && set.b && set.b.K) || (set.a && set.a.K) || 'x.......x.......');
    let best = null;
    for (let tries = 0; tries < 14; tries++) {
      const steps = [];
      for (let b = 0; b < bars; b++) {
        let on;
        if (g === 'phonk') on = onsets(fitSteps(rng.pick(COWBELL_R), M));
        else {
          const nb = kLane.length / M.steps;
          const kick = onsets(kLane.slice((b % nb) * M.steps, (b % nb + 1) * M.steps));
          const free = [];
          for (let s = 0; s < M.steps; s += kind === 'hook' ? 4 : 2) if (!inArr(kick, s)) free.push(s);
          const cx = ctx.R.complexity;
          const nExtra = Math.max(kind === 'hook' ? 0 : 1, Math.min(free.length, Math.floor(kick.length * 0.6), rng.int(kind === 'hook' ? 0 : 1, Math.round((kind === 'hook' ? 2 : 4) * (0.5 + cx)))));
          on = kick.concat(rng.shuffle(free).slice(0, nExtra)).sort((x, y) => x - y);
        }
        for (const s of on) steps.push(b * M.steps + s);
      }
      const total = bars * M.steps;
      const cap = g === 'metal' || g === 'punk' || g === 'funkCarioca' ? 2 : g === 'phonk' ? 2 : kind === 'hook' ? 6 : 3;
      const ivs = [];
      let idx = 0;
      const pedal = g === 'metal' && kind !== 'hook';
      for (let i = 0; i < steps.length; i++) {
        if (i === 0) { ivs.push(0); continue; }
        if (pedal && rng.chance(0.55)) { idx = 0; ivs.push(0); continue; }
        const mv = rng.weighted([[1, 3], [-1, 3], [0, 1.2], [2, 1], [-2, 0.8]]);
        idx = clamp(idx + mv, pedal ? 0 : -2, pedal ? 3 : Math.min(5, scale.length));
        const oct = Math.floor(idx / scale.length);
        ivs.push(scale[mod(idx, scale.length)] + 12 * oct);
      }
      // evaluate: tritones/leaps/recovery/strong-beat roots-fifths
      let sc = rng.float(0, 1);
      for (let i = 1; i < ivs.length; i++) {
        const d = Math.abs(ivs[i] - ivs[i - 1]);
        if (d === 6) sc -= 8;
        if (d >= 5) {
          const nx = ivs[i + 1];
          if (nx === undefined || !(sign(nx - ivs[i]) === -sign(ivs[i] - ivs[i - 1]) && Math.abs(nx - ivs[i]) <= 2 && nx !== ivs[i])) sc -= 2;
        }
        if (d <= 2) sc += 0.4;
      }
      steps.forEach((s, i) => { if (s % M.spb === 0 && !inArr([0, 3, 4, 7, 12, 10], mod(ivs[i], 12))) sc -= 1.2; });
      const distinct = {};
      for (const v of ivs) distinct[v] = 1;
      if (Object.keys(distinct).length < 3) sc -= 3;
      // evaluate on the real chords of this section
      const tmp = { bars, riff: true, center: kind === 'hook' ? 0.5 : 0.35, items: steps.map((st, i) => ({ rel: st * STEP, iv: ivs[i] })) };
      const abs = [];
      for (let rep = 0; rep * bars * M.bar < sec.lengthTicks; rep++) for (const it of tmp.items) { const rel = rep * bars * M.bar + it.rel; if (rel < sec.lengthTicks) abs.push({ tick: sec.startTick + rel, iv: it.iv }); }
      sc += 0.5 * lineScore(ctx, sec, abs.map((a) => a.tick), riffMidis(ctx, sec, tmp, abs, lo, hi)) / Math.max(1, abs.length / 8);
      if (!best || sc > best.sc) best = { sc, steps, ivs, total, cap };
    }
    const items = best.steps.map((s, i) => {
      const nx = i + 1 < best.steps.length ? best.steps[i + 1] : best.total;
      return { rel: s * STEP, dur: Math.max(1, Math.min(nx - s, best.cap)) * STEP - (g === 'metal' ? 4 : 2), iv: best.ivs[i], kind: 'riff', pm: g === 'metal' && kind !== 'hook' && best.ivs[i] <= 3 };
    });
    return { bars, items, name: 'riff:' + kind, riff: true, center: kind === 'hook' ? 0.5 : 0.35 };
  }

  // Riff notes for absolute items: transposed by the chord root (placements voice-led), kept in key,
  // chord tones on the beats.
  function riffMidis(ctx, sec, plan, abs, lo, hi) {
    const M = ctx.M;
    const sc = T.scalePcs(sec.tonic, sec.mode);
    const center = Math.round(lo + (hi - lo) * plan.center);
    let prevBase = null, prevRoot = null;
    return abs.map((a) => {
      const ch = chordAt(sec, a.tick).chord;
      if (ch.root !== prevRoot) {
        const ref = prevBase === null ? center - 3 : Math.round((prevBase + center - 3) / 2);
        prevBase = placePc(ch.root, ref, lo, hi - 5);
        prevRoot = ch.root;
      }
      let m = prevBase + a.iv;
      while (m > hi) m -= 12;
      while (m < lo) m += 12;
      const onBeat = (a.tick - sec.startTick) % M.beat === 0;
      if (onBeat && !inArr(ch.pcs, mod12(m))) {
        const c = T.nearestChordMidi(m, ch, 0);
        if (Math.abs(c - m) <= 2 && c >= lo && c <= hi) m = c;
      }
      if (!inArr(sc, mod12(m)) && !inArr(ch.pcs, mod12(m))) m = T.nearestScaleMidi(sec.tonic, sec.mode, m, a.iv >= 0 ? 1 : -1);
      return fold(m, lo, hi);
    });
  }

  // Melodic quality of a mono line (for choosing among candidates): higher is better.
  function lineScore(ctx, sec, ticks, midis) {
    let sc = 0;
    for (let i = 1; i < midis.length; i++) {
      const d = Math.abs(midis[i] - midis[i - 1]);
      if (d === 6) sc -= 8;
      if (d > 12) sc -= 8;
      if (d <= 2) sc += 0.3;
      if (d >= 5) {
        const nx = midis[i + 1];
        const ok = nx !== undefined && sign(nx - midis[i]) === -sign(midis[i] - midis[i - 1]) && Math.abs(nx - midis[i]) <= 2 && nx !== midis[i];
        if (!ok) sc -= 2.5;
      }
    }
    for (let i = 0; i < midis.length; i++) {
      if ((ticks[i] - sec.startTick) % ctx.M.beat !== 0) continue;
      if (!inArr(chordAt(sec, ticks[i]).chord.pcs, mod12(midis[i]))) sc -= 1.5;
    }
    return sc;
  }

  // Place a degree plan (or a riff) into a section: cycle it over the bars, realise against the chords.
  function placePlan(ctx, sec, plan, lo, hi, opts) {
    opts = opts || {};
    const M = ctx.M;
    const lenT = plan.bars * M.bar;
    const abs = [];
    for (let rep = 0; rep * lenT < sec.lengthTicks; rep++) {
      for (const it of plan.items) {
        const rel = rep * lenT + it.rel;
        if (rel >= sec.lengthTicks) continue;
        if (opts.sparse && it.rel % (M.beat / 2) !== 0) continue;
        if (opts.sparse === 2 && rep % 2 === 1) continue;
        const a = Object.assign({}, it, { rel, tick: sec.startTick + rel, dur: Math.min(it.dur, sec.lengthTicks - rel), rep });
        if (opts.long) a.dur = Math.min(M.beat * 2, sec.lengthTicks - rel);
        abs.push(a);
      }
    }
    if (opts.long) {
      // breakdown version: one note per half bar
      const keep = [];
      for (const a of abs) if (!keep.length || a.tick - keep[keep.length - 1].tick >= M.beat * 2) keep.push(a);
      for (let i = 0; i < keep.length; i++) keep[i].dur = Math.min((keep[i + 1] ? keep[i + 1].tick : sec.startTick + sec.lengthTicks) - keep[i].tick, M.bar);
      abs.length = 0;
      for (const k of keep) abs.push(k);
    }
    if (!abs.length) return [];
    let midis;
    if (plan.riff) {
      midis = riffMidis(ctx, sec, plan, abs, lo, hi);
    } else {
      const tool = scaleTool(sec.tonic, sec.mode, refMidiFor(ctx, sec, lo, hi));
      // loops follow the harmony as a sequence (diatonic shift of the chord root vs. the first chord)
      const sc = T.scalePcs(sec.tonic, sec.mode);
      const r0 = sec.chords[0].chord.root;
      const shiftAt = (t) => {
        if (!plan.sequence) return 0;
        const r = chordAt(sec, t).chord.root;
        const ia = sc.indexOf(r0), ib = sc.indexOf(r);
        if (ia < 0 || ib < 0) return 0;
        let s = mod(ib - ia, 7);
        if (s > 3) s -= 7;
        return clamp(s, -2, 2);
      };
      const items = abs.map((a) => {
        let deg = a.deg + shiftAt(a.rel - (a.rel % (plan.bars * M.bar)) + sec.startTick);
        if (plan.sequence && a.rep % 4 === 3 && a.rel % (plan.bars * M.bar) >= (plan.bars * M.bar) - M.beat) deg += 1; // every 4th pass: varied tail
        return { tick: a.tick, dur: a.dur, target: tool.midi(deg), goal: a.goal || null, kind: a.kind };
      });
      midis = realizeLine(ctx, sec, items, lo, hi, { loose: plan.name === 'solo' });
      // exact repetition inside the hook (bars 4-5 = bars 0-1) when the chords agree
      const byRel = {};
      abs.forEach((a, i) => { byRel[a.rel] = i; });
      abs.forEach((a, i) => {
        if (a.copyOf === undefined) return;
        const jj = byRel[(a.rel - a.rel % lenT) + a.copyOf];
        if (jj === undefined) return;
        const c1 = chordAt(sec, a.tick).chord, c2 = chordAt(sec, abs[jj].tick).chord;
        if (c1.pcs.join(',') === c2.pcs.join(',')) midis[i] = midis[jj];
      });
    }
    recoverLeaps(ctx, sec, abs.map((a, i) => ({ tick: a.tick, get midi() { return midis[i]; }, set midi(v) { midis[i] = v; } })), lo, hi, null);
    const e = sec.energy;
    const key = ctx.inst.lead.key;
    const vibOk = inArr(VIB_INST, key);
    const swave = ctx.R.genre === 'synthwave';
    return abs.map((a, i) => {
      const rel = a.tick - sec.startTick;
      const down = rel % M.bar === 0, beat = rel % M.beat === 0;
      const vel = clamp(0.8 + 0.2 * (e - 0.5) + (down ? 0.06 : beat ? 0.02 : rel % (M.beat / 2) ? -0.06 : 0), 0.3, 1);
      const ex = {};
      if (a.pm) ex.pm = true;
      if (a.bend && /^gtr/.test(key)) { ex.bend = a.bend; }
      if (vibOk && a.dur >= M.beat * (swave ? 1 : 1.5)) ex.vib = swave ? 0.35 : 0.2;
      if (a.vib && vibOk) ex.vib = a.vib;
      let m = midis[i];
      if (ex.bend) m = T.nearestScaleMidi(sec.tonic, sec.mode, m - a.bend, -1), ex.bend = midis[i] - m;
      if (ex.bend !== undefined && (ex.bend <= 0 || ex.bend > 2)) delete ex.bend;
      return noteObj(a.tick, a.dur, m, vel, ex);
    });
  }

  function leadRole(ctx, sec, mode, P) {
    const t = sec.type;
    const g = ctx.R.genre;
    if (mode === 'topline') {
      return { intro: P.teaser ? 'intro' : null, verse: 'verse', pre: 'pre', chorus: 'hook', drop: 'hook', post: ctx.inst.vox ? null : 'intro', bridge: 'bridge', breakdown: 'bridge', build: 'pre', solo: 'solo', outro: 'intro' }[t] || null;
    }
    if (mode === 'loop') {
      if (t === 'verse') return P.verseLead ? 'loopSparse' : null;
      if (t === 'breakdown' || t === 'outro') return 'loopSparse';
      return 'loop';
    }
    if (mode === 'riff') {
      const tbl = {
        rock: { intro: 'riff', verse: 'riff', pre: 'riff', chorus: 'riffHook', solo: 'solo', bridge: 'riff', breakdown: 'riff', outro: 'riff' },
        punk: { intro: 'riff', chorus: 'riffHook', bridge: 'riff', solo: 'solo', outro: 'riffHook' },
        metal: { intro: 'riff', verse: 'riff', pre: 'riff', chorus: 'riffHook', solo: 'solo', bridge: 'riff', outro: 'riff' },
        phonk: { intro: 'riffSparse', verse: 'riffSparse', drop: 'riffHook', chorus: 'riffHook', outro: 'riffHook' },
        funkCarioca: { drop: 'riffHook', chorus: 'riffHook' },
      }[g] || { chorus: 'riffHook', drop: 'riffHook', verse: 'riff', intro: 'riff' };
      return tbl[t] || null;
    }
    // drop
    return { verse: g === 'edm' ? null : 'dropSparse', drop: 'drop', chorus: 'drop', breakdown: 'dropLong' }[t] || null;
  }

  function composeLead(ctx) {
    const key = ctx.inst.lead.key;
    ctx.leadRange = leadRangeFor(key);
    const [lo, hi] = ctx.leadRange;
    const mode = ctx.G.leadMode;
    const prng = ctx.base.fork('lead:presence');
    const P = { verseLead: prng.chance(0.6), teaser: prng.chance(0.5), lastVar: prng.chance(0.5) };
    const plans = {};
    const out = [];
    const ht = hookType(ctx.sections);
    const hookSecs = ctx.sections.filter((s) => s.type === ht);
    const lastHook = hookSecs[hookSecs.length - 1];
    // the hook is planned first (other parts lean on its anchor)
    const firstHook = hookSecs[0];
    if (mode === 'topline' && firstHook) {
      plans.hook = planHook(ctx, firstHook, lo, hi);
      const tool = scaleTool(firstHook.tonic, firstHook.mode, refMidiFor(ctx, firstHook, lo, hi));
      ctx.hookAnchorMidi = tool.midi(ctx.hookMotif.A0);
      ctx.hookFirstMidi = tool.midi(plans.hook.items[0].deg);
    }
    const lockedTicks = {};
    for (const sec of ctx.sections) {
      const role = leadRole(ctx, sec, mode, P);
      if (!role) continue;
      let plan, opts = {};
      let rlo = lo, rhi = hi;
      switch (role) {
        case 'hook': plan = plans.hook || (plans.hook = planHook(ctx, sec, lo, hi)); break;
        case 'intro': {
          plan = plans.hook || planHook(ctx, sec, lo, hi);
          plan = { bars: Math.min(2, plan.bars), items: plan.items.filter((x) => x.rel < 2 * ctx.M.bar).map((x) => Object.assign({}, x, { copyOf: undefined, goal: null })), name: 'teaser' };
          if (sec.type === 'intro' && sec.bars > 2) {
            const off = (sec.bars - 2) * ctx.M.bar;
            plan = { bars: sec.bars, items: plan.items.map((x) => Object.assign({}, x, { rel: x.rel + off })), name: 'teaser' };
          } else if (sec.type === 'outro') plan = { bars: sec.bars, items: plan.items, name: 'teaser' };
          break;
        }
        case 'verse': plan = plans.verse || (plans.verse = planVerse(ctx, sec, lo, hi)); break;
        case 'pre': plan = plans['pre' + sec.bars] || (plans['pre' + sec.bars] = planPre(ctx, sec, lo, hi)); break;
        case 'bridge': plan = plans.bridge || (plans.bridge = planBridge(ctx, sec, lo, hi)); break;
        case 'solo': plan = plans.solo || (plans.solo = planSolo(ctx, sec, lo, hi)); break;
        case 'loop': case 'loopSparse':
          plan = plans.loop || (plans.loop = planLoop(ctx, sec, lo, hi));
          if (role === 'loopSparse') opts.sparse = 2;
          break;
        case 'riff': case 'riffSparse': {
          plan = plans.riff || (plans.riff = planRiff(ctx, sec, lo, hi, 'verse'));
          if (role === 'riffSparse') opts.sparse = 2;
          break;
        }
        case 'riffHook': plan = plans.riffHook || (plans.riffHook = planRiff(ctx, sec, lo, hi, ctx.R.genre === 'phonk' || ctx.R.genre === 'funkCarioca' ? 'verse' : 'hook')); break;
        case 'drop': case 'dropSparse': case 'dropLong': {
          plan = plans.drop || (plans.drop = planDrop(ctx, sec, lo, hi));
          if (role === 'dropSparse') opts.sparse = 1;
          if (role === 'dropLong') opts.long = true;
          break;
        }
        default: continue;
      }
      if (ctx.R.genre === 'rock' && sec.type === 'intro' && role === 'riff') { rlo = Math.max(lo, 50); }
      const notes = placePlan(ctx, sec, plan, rlo, rhi, opts);
      // last hook: optional variation (octave up for the last two bars when it fits)
      if (sec === lastHook && hookSecs.length >= 2 && P.lastVar && (role === 'hook')) {
        const tail = sec.startTick + sec.lengthTicks - 2 * ctx.M.bar;
        const t2 = notes.filter((n) => n.tick >= tail);
        if (t2.length && t2.every((n) => n.midi + 12 <= hi)) for (const n of t2) n.midi += 12;
      }
      const isHook = sec.type === ht;
      // register seam: a non-hook section may move by an octave to meet the previous note
      if (!isHook && notes.length && out.length) {
        const prev = out[out.length - 1].midi;
        const d0 = notes[0].midi - prev;
        if (Math.abs(d0) > 9) {
          const sh = d0 > 0 ? -12 : 12;
          if (Math.abs(d0 + sh) < Math.abs(d0) && notes.every((n) => n.midi + sh >= lo && n.midi + sh <= hi)) for (const n of notes) n.midi += sh;
        }
      }
      for (const n of notes) { if (isHook) lockedTicks[n.tick] = 1; out.push(n); }
    }
    out.sort((a, b) => a.tick - b.tick);
    for (let i = 0; i + 1 < out.length; i++) if (out[i].tick + out[i].dur > out[i + 1].tick) out[i].dur = Math.max(1, out[i + 1].tick - out[i].tick);
    const lockFn = (i) => !!lockedTicks[out[i].tick];
    ctx.leadLocked = lockedTicks;
    recoverLeaps(ctx, null, out, lo, hi, lockFn);
    smoothLockedSeams(ctx, out, lo, hi, lockFn);
    repairLine(ctx, out, lo, hi, lockFn);
    ctx.leadOnsets = out.map((n) => n.tick);
    return out;
  }

  // Counter-melody: answers in the lead's rests >= 1 beat (2-4 notes, a 3rd/6th below the lead's last notes)
  function composeCounter(ctx, lead) {
    const M = ctx.M;
    const key = ctx.inst.counter.key;
    const ir = Gn.INSTRUMENT_RANGES[key] || [60, 96];
    const lo = Math.max(ir[0], 64), hi = Math.min(ir[1], 88);
    const out = [];
    for (const sec of ctx.sections) {
      if (!sec.play.counter) continue;
      const s0 = sec.startTick, s1 = s0 + sec.lengthTicks;
      const ln = lead.filter((n) => n.tick >= s0 && n.tick < s1);
      const tool = scaleTool(sec.tonic, sec.mode, placePc(sec.tonic, (lo + hi) / 2, lo, hi));
      const items = [];
      for (let i = 0; i < ln.length; i++) {
        const g0 = ln[i].tick + ln[i].dur;
        const g1 = i + 1 < ln.length ? ln[i + 1].tick : s1;
        if (g1 - g0 < M.beat) continue;
        const a0 = Math.ceil(g0 / (STEP * 2)) * STEP * 2;
        const n = clamp(Math.floor((g1 - a0) / (STEP * 2)), 0, 4);
        if (n < 2) continue;
        const src = ln.slice(Math.max(0, i - n + 1), i + 1);
        const third = (sec.index + i) % 3 === 2 ? -5 : -2;
        for (let k = 0; k < n; k++) {
          const sm = src[Math.min(k, src.length - 1)].midi;
          let target = tool.midi(tool.deg(sm) + third);
          while (target < lo) target += 12;
          while (target > hi) target -= 12;
          items.push({ tick: a0 + k * STEP * 2, dur: k === n - 1 ? Math.min(M.beat, g1 - (a0 + k * STEP * 2)) - 4 : STEP * 2 - 4, target });
        }
      }
      if (!items.length) continue;
      const midis = realizeLine(ctx, sec, items, lo, hi, {});
      items.forEach((it, i) => out.push(noteObj(it.tick, Math.max(STEP, it.dur), midis[i], clamp(0.62 + 0.15 * (sec.energy - 0.5), 0.3, 1))));
    }
    return out;
  }

  // Vocal chops (genre specific): pop post-chorus hook chops, EDM high chops, trap answers,
  // phonk Memphis chops, funk "montagem" stutters, house hooks.
  function composeVox(ctx, lead) {
    const rng = ctx.base.fork('vox');
    const M = ctx.M;
    const g = ctx.R.genre;
    const ir = Gn.INSTRUMENT_RANGES[ctx.inst.vox.key] || [48, 84];
    const out = [];
    const ht = hookType(ctx.sections);
    const firstHook = ctx.sections.find((s) => s.type === ht);
    const chordTone = (sec, tick, ref, lo, hi) => {
      const ch = chordAt(sec, tick).chord;
      return fold(T.nearestChordMidi(clamp(ref, lo, hi), ch, 0), lo, hi);
    };
    const vowels = g === 'phonk' ? [0, 3] : g === 'funkCarioca' ? [0, 1, 3] : [0, 3, 1];
    let vi = 0;
    const nextVowel = () => vowels[(vi++) % vowels.length];
    for (const sec of ctx.sections) {
      if (!sec.play.vox) continue;
      const s0 = sec.startTick, s1 = s0 + sec.lengthTicks;
      const e = sec.energy;
      const vel = clamp(0.72 + 0.2 * (e - 0.5), 0.3, 1);
      const t = sec.type;
      if (g === 'pop' && (t === 'post' || (t === 'outro' && sec.bars >= 4))) {
        if (!firstHook) continue;
        const src = lead.filter((n) => n.tick >= firstHook.startTick && n.tick < firstHook.startTick + 2 * M.bar);
        for (let b = 0; b < sec.bars && (t !== 'outro' || b < 2); b += 2) {
          for (const n of src) {
            const rel = n.tick - firstHook.startTick;
            let m = n.midi;
            while (m > Math.min(ir[1], 79)) m -= 12;
            while (m < Math.max(ir[0], 55)) m += 12;
            for (let k = 0; k * STEP * 2 < n.dur; k++) {
              const tk = s0 + b * M.bar + rel + k * STEP * 2;
              if (tk >= s1) break;
              out.push(noteObj(tk, STEP * 2 - 6, chordTone(sec, tk, m, 55, 79), vel * (k ? 0.85 : 1), { vowel: k % 2 ? 3 : 0 }));
            }
          }
        }
      } else if (g === 'edm' && t === 'drop') {
        const pat = ['x.x...x.x...x.x.', 'x.x...x...x.x...'];
        for (let b = 0; b < sec.bars; b++) {
          const p = onsets(pat[b % 2]);
          for (const st of p) {
            const tk = s0 + b * M.bar + st * STEP;
            out.push(noteObj(tk, STEP + 6, chordTone(sec, tk, 74 + (st % 3), 62, Math.min(ir[1], 81)), vel, { vowel: nextVowel() }));
          }
        }
      } else if (g === 'trap' && (t === 'chorus')) {
        for (let b = 1; b < sec.bars; b += 2) {
          for (let k = 0; k < 3; k++) {
            const tk = s0 + b * M.bar + (M.steps - 4 + k) * STEP;
            out.push(noteObj(tk, STEP - 4, chordTone(sec, tk, 64 + k * 2, 55, 72), vel * 0.9, { vowel: 3 }));
          }
        }
      } else if (g === 'phonk' && (t === 'drop')) {
        for (let b = 0; b < sec.bars; b++) {
          if (b % 4 !== 1 && b % 4 !== 3) continue;
          for (let k = 0; k < 4; k++) {
            const tk = s0 + b * M.bar + (8 + k * 2) * STEP;
            if (tk >= s1) break;
            out.push(noteObj(tk, STEP * 2 - 6, chordTone(sec, tk, k % 2 ? 58 : 55, 48, 64), vel, { vowel: nextVowel() }));
          }
        }
      } else if (g === 'funkCarioca' && (t === 'verse' || t === 'drop')) {
        for (let b = 0; b < sec.bars; b++) {
          const call = b % 2 === 0;
          const base = call ? 64 : 60;
          const hits = call ? [[0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [6, 2]] : [[8, 2], [10, 2], [12, 3]];
          for (const [st, d] of hits) {
            const tk = s0 + b * M.bar + st * STEP;
            out.push(noteObj(tk, d * STEP - 4, chordTone(sec, tk, base, 52, 72), vel * (st % 4 ? 0.85 : 1), { vowel: call ? 0 : nextVowel() }));
          }
        }
      } else if (g === 'house' && (t === 'drop' || t === 'breakdown')) {
        for (let b = 0; b < sec.bars; b++) {
          const p = onsets(b % 2 ? 'x.x.x...' + '........' : 'x..x..x.' + '........');
          for (const st of p) {
            const tk = s0 + b * M.bar + st * STEP;
            out.push(noteObj(tk, STEP + 8, chordTone(sec, tk, 67, 60, 76), vel, { vowel: nextVowel() }));
          }
        }
      }
    }
    void rng;
    return out;
  }

  function composeArp(ctx) {
    const rng = ctx.base.fork('arp');
    const M = ctx.M;
    const key = ctx.inst.arp.key;
    const guitar = Gn.INSTRUMENT_INFO[key].family === 'guitar';
    const [lo, hi] = guitar ? [52, 76] : instFit(key, 60, 84);
    const pattern = guitar ? 'pluckSeq' : rng.pick(['up', 'down', 'updown', 'pluckSeq']);
    const fast = guitar || ctx.R.genre === 'synthwave' || ctx.R.complexity >= 0.5;
    const stepT = fast ? STEP : STEP * 2;
    const out = [];
    for (const sec of ctx.sections) {
      if (!sec.play.arp) continue;
      const e = sec.energy;
      for (const ce of sec.chords) {
        let tones = guitar ? T.voiceChordStyle(ce.chord, 'guitar', null, { low: 45, high: hi }).filter((m) => m >= lo - 7) : T.chordMidisInRange(ce.chord, lo, hi);
        if (tones.length > 8) tones = tones.slice(0, 8);
        if (!tones.length) continue;
        const n = tones.length;
        const seqIdx = (i) => {
          switch (pattern) {
            case 'up': return i % n;
            case 'down': return n - 1 - (i % n);
            case 'updown': { const p = Math.max(1, 2 * n - 2); const k = i % p; return k < n ? k : p - k; }
            default: return [0, 2, 1, 3, 2, 4, 3, 5][i % 8] % n;
          }
        };
        let i = 0;
        for (let t = ce.startTick; t < ce.startTick + ce.durTicks; t += stepT, i++) {
          const acc = (t - sec.startTick) % M.beat === 0;
          out.push(noteObj(t, guitar ? stepT * 2 : stepT - 4, tones[seqIdx(i)], clamp(0.6 + 0.15 * (e - 0.5) + (acc ? 0.08 : 0), 0.3, 1)));
        }
      }
    }
    return out;
  }

  function doubleTrack(ctx, notes) {
    const r = ctx.base.fork('chords:double');
    return (notes || []).map((n) => {
      const o = Object.assign({}, n);
      o.tick = n.tick + r.int(3, 9);
      o.vel = clamp(n.vel + r.float(-0.05, 0.05), 0.05, 1);
      return o;
    });
  }

  // Drop gap (trap, EDM, phonk): only fx sound in the last beat before a chorus/drop.
  function applyDropGap(ctx, parts) {
    if (!prodHas(ctx, 'dropGap')) return;
    for (const sec of ctx.sections) {
      const nx = sec.next;
      if (!nx || !(nx.type === 'chorus' || nx.type === 'drop')) continue;
      const g1 = nx.startTick, g0 = g1 - ctx.M.beat;
      for (const role of Object.keys(parts)) {
        if (role === 'fx' || role === 'texture' || role === 'drums') continue;
        parts[role] = parts[role].filter((n) => !(n.tick >= g0 && n.tick < g1));
        for (const n of parts[role]) if (n.tick < g0 && n.tick + n.dur > g0) n.dur = g0 - n.tick;
      }
    }
  }

  // =============================================================================================
  // 12. Transitions (fx), texture, automation, ending
  // =============================================================================================
  function composeFx(ctx) {
    const rng = ctx.base.fork('fx');
    const notes = [];
    if (!ctx.inst.fx) return notes;
    const key = ctx.inst.fx.key;
    const M = ctx.M;
    const fxMidi = 60;
    for (const sec of ctx.sections) {
      const next = sec.next;
      const secEnd = sec.startTick + sec.lengthTicks;
      if (!next) continue;
      const peak = next.type === 'chorus' || next.type === 'drop';
      if (key === 'impact') {
        if (peak || next.type === 'verse') notes.push(noteObj(next.startTick, M.bar * 2, 48, 0.9));
        continue;
      }
      if (peak || (next.type === 'build' && key !== 'noiseSweep')) {
        // riser / sweep: 2-8 bars before the chorus/drop (the whole build when there is one)
        let bars = sec.type === 'build' ? sec.bars : Math.min(sec.bars, rng.pick([2, 4]));
        if (next.type === 'build') continue;
        bars = Math.max(1, Math.min(8, bars));
        const t0 = secEnd - bars * M.bar;
        const gapEnd = prodHas(ctx, 'dropGap') && peak ? secEnd : secEnd;
        notes.push(noteObj(t0, gapEnd - t0, fxMidi, clamp(0.6 + 0.3 * next.energy, 0, 1), { bend: key === 'noiseSweep' ? 12 : 24 }));
      }
      // downlifter after a drop/chorus into a breakdown or verse
      if ((sec.type === 'drop' || sec.type === 'chorus') && (next.type === 'breakdown' || next.type === 'verse') && (prodHas(ctx, 'downlifter') || key === 'noiseSweep')) {
        notes.push(noteObj(next.startTick, M.bar * 2, fxMidi, 0.6, { bend: -12 }));
      }
    }
    return notes;
  }

  function composeTexture(ctx) {
    if (!ctx.inst.texture) return [];
    const notes = [];
    const total = ctx.totalTicks;
    const chunk = ctx.M.bar * 8;
    for (let t = 0; t < total; t += chunk) notes.push(noteObj(t, Math.min(chunk, total - t), 60, 0.7));
    return notes;
  }

  const FLAT_EQ = () => ({ hpf: 0, lpf: 0, low: { f: 100, g: 0 }, mid: { f: 1000, g: 0, q: 1 }, high: { f: 8000, g: 0 } });

  const ROLE_MIX = {
    drums: { vol: 0, pan: 0, hpf: 0, send: 0.08, width: 1 },
    perc: { vol: -8, pan: 0.2, hpf: 0, send: 0.1, width: 1 },
    bass: { vol: -3, pan: 0, hpf: 0, send: 0, width: 0.3 },
    chords: { vol: -7, pan: -0.25, hpf: 160, send: 0.2, width: 1 },
    pad: { vol: -12, pan: 0, hpf: 180, send: 0.35, width: 1.2 },
    arp: { vol: -11, pan: 0.35, hpf: 200, send: 0.3, width: 1 },
    lead: { vol: -5, pan: 0, hpf: 150, send: 0.25, width: 0.9 },
    counter: { vol: -9, pan: -0.3, hpf: 180, send: 0.25, width: 0.9 },
    vox: { vol: -8, pan: 0, hpf: 200, send: 0.3, width: 1 },
    fx: { vol: -10, pan: 0, hpf: 120, send: 0.3, width: 1.2 },
    texture: { vol: -18, pan: 0, hpf: 120, send: 0, width: 1 },
  };
  const GENRE_GAIN = {
    pop: { lead: 1 }, indieRock: { chords: 1 }, rock: { chords: 1 }, punk: { chords: 2, drums: 1 }, metal: { chords: 2, lead: -1 },
    boomBap: { drums: 1, bass: 1, lead: -2 }, trap: { bass: 1, lead: -2 }, phonk: { bass: 1, lead: -1, vox: -1 },
    lofi: { lead: -2, texture: 3, drums: -1 }, house: { chords: -1, bass: 1 }, techno: { lead: -3, bass: 1 },
    dnb: { bass: 1, lead: -2 }, synthwave: { arp: 1 }, edm: { chords: 1, lead: -1 }, funkCarioca: { bass: 1, vox: 1, chords: -2 },
  };
  const DOUBLE_PAN = { indieRock: 0.6, rock: 0.7, punk: 0.7, metal: 0.8 };
  const PINGPONG = ['synthwave', 'edm', 'house', 'trap', 'phonk', 'dnb', 'techno', 'pop'];

  function trackMix(ctx, id, role) {
    const rm = ROLE_MIX[role];
    const g = ctx.R.genre;
    const prof = ctx.prof;
    const preset = ctx.G.mix;
    let vol = rm.vol + ((GENRE_GAIN[g] || {})[role] || 0);
    const instKey = ctx.inst[id].key;
    if (role === 'bass' && instKey === 'bass808') vol += 1;
    if (role === 'lead' && prof.extra.leadDb) vol += prof.extra.leadDb;
    let pan = rm.pan;
    if (role === 'chords' && ctx.inst.chords2) pan = id === 'chords2' ? DOUBLE_PAN[g] || 0.6 : -(DOUBLE_PAN[g] || 0.6);
    else if (id === 'chords2') pan = 0.25;
    let width = rm.width;
    if (role === 'pad' && ctx.G.padWidth) width = ctx.G.padWidth;
    if (role !== 'bass' && role !== 'drums') width = clamp(width * (0.85 + 0.15 * prof.width), 0, 1.5);
    const revF = clamp(prof.reverb.mix / 0.2, 0.5, 1.8);
    const sends = { reverb: r3(clamp(rm.send * revF, 0, 1)), delay: 0 };
    if (preset.delay && inArr(preset.delay.roles, role)) sends.delay = r3(clamp(0.3 * prof.delayMix / 0.18, 0, 0.8));
    else if (prof.delayMix > 0.1 && (role === 'lead' || role === 'arp' || role === 'vox')) sends.delay = r3(clamp(prof.delayMix * 0.6, 0, 0.5));
    const eq = FLAT_EQ();
    eq.hpf = rm.hpf;
    if (role === 'bass') eq.lpf = instKey === 'bass808' ? 3000 : 5000;
    if (prodHas(ctx, 'sampleLoop') && (role === 'lead' || role === 'chords')) eq.lpf = 5000;
    if (g === 'lofi' && (role === 'lead' || role === 'chords' || role === 'pad')) eq.lpf = 6000;
    if (role !== 'bass' && role !== 'drums' && role !== 'texture') eq.high = { f: 8000, g: r3(clamp(prof.brightness * 4, -3, 3)) };
    let drive = null;
    if (role === 'drums' && (g === 'boomBap' || g === 'phonk' || g === 'lofi')) drive = { type: 'tape', drive: r3(g === 'phonk' ? 0.45 : 0.3), mix: 0.5 };
    if (role === 'drums' && prof.extra.drive > 0) drive = { type: 'soft', drive: r3(clamp(0.2 + prof.extra.drive, 0, 1)), mix: 0.5 };
    let comp = null;
    if (role === 'drums') comp = { thresholdDb: inArr(ACOUSTIC_DRUMS, g) ? -16 : -12, ratio: inArr(ACOUSTIC_DRUMS, g) ? 3 : 2, attackMs: 10, releaseMs: 120, kneeDb: 6, makeupDb: 2 };
    if (role === 'bass') comp = { thresholdDb: -18, ratio: 4, attackMs: 5, releaseMs: 80, kneeDb: 6, makeupDb: 2 };
    if (role === 'lead' || role === 'vox') comp = { thresholdDb: -16, ratio: 2.5, attackMs: 8, releaseMs: 100, kneeDb: 6, makeupDb: 1 };
    let duck = null;
    const sc = preset.sidechain;
    const scRole = role === 'chords' ? 'chords' : role;
    if (sc && inArr(sc.roles, scRole)) duck = { source: 'drums', notes: [35, 36], depth: r3(clamp(sc.depth + prof.extra.sidechain, 0, 1)), attackMs: 2, holdMs: 10, releaseBeats: preset.release || 0.5 };
    return { volumeDb: r3(vol), pan: r3(clamp(pan, -1, 1)), width: r3(width), sends, eq, drive, comp, duck };
  }

  function buildBuses(ctx) {
    const prof = ctx.prof;
    const glue = (ratio, th) => ({ thresholdDb: th, ratio, attackMs: 15, releaseMs: 150, kneeDb: 6, makeupDb: 1 });
    return {
      drums: { volumeDb: 0, eq: FLAT_EQ(), comp: glue(2, -10), drive: prof.extra.drive > 0 ? { type: 'soft', drive: r3(clamp(prof.extra.drive, 0, 1)), mix: 0.35 } : null, duck: null },
      bass: { volumeDb: 0, eq: FLAT_EQ(), comp: null, drive: null, duck: null },
      music: { volumeDb: 0, eq: FLAT_EQ(), comp: glue(1.5, -14), drive: null, duck: null },
      lead: { volumeDb: 0, eq: FLAT_EQ(), comp: null, drive: null, duck: null },
      fx: { volumeDb: -2, eq: FLAT_EQ(), comp: null, drive: null, duck: null },
    };
  }

  const DELAY_BEATS = [0.25, 0.5, 0.75, 1, 0.333];
  function buildFx(ctx) {
    const prof = ctx.prof;
    const preset = ctx.G.mix;
    const type = preset.reverb.type;
    const size = prof.reverb.size;
    const sc = preset.sidechain;
    const reverb = {
      type, decaySec: r3(clamp(preset.reverb.decay * (0.8 + 0.2 * size), 0.3, 6)), size: r3(clamp(size, 0.5, 1.6)),
      predelayMs: type === 'hall' ? 25 : type === 'plate' ? 12 : 6,
      damping: r3(clamp((type === 'plate' ? 7000 : 6000) + prof.brightness * 4000, 2500, 12000)),
      hpf: 200, width: r3(clamp(0.8 + 0.2 * prof.width, 0, 1)),
      returnDb: r3(clamp(-12 + (prof.reverb.mix - 0.2) * 25, -24, -3)),
      duck: sc ? { source: 'drums', notes: [35, 36], depth: 0.3, attackMs: 2, holdMs: 10, releaseBeats: 0.5 } : null,
    };
    let beats = preset.delay ? preset.delay.beats : 0.75;
    if (!inArr(DELAY_BEATS, beats)) beats = 0.5;
    const delay = {
      beats, feedback: r3(clamp(0.28 + prof.delayMix * 0.6, 0, 0.7)), lpf: r3(clamp(4500 + prof.brightness * 3000, 2000, 9000)), hpf: 300,
      pingPong: inArr(PINGPONG, ctx.R.genre), returnDb: r3(clamp(-14 + prof.delayMix * 12, -24, -4)),
    };
    return { reverb, delay };
  }

  function buildMaster(ctx) {
    const prof = ctx.prof;
    const preset = ctx.G.mix;
    const lowBoost = { trap: 1.5, phonk: 1.5, funkCarioca: 1.5, boomBap: 1, house: 1, dnb: 1, edm: 1, techno: 1 }[ctx.R.genre] || 0;
    return {
      eq: { low: { f: 80, g: lowBoost }, high: { f: 10000, g: r3(clamp(prof.brightness * 2, -2, 2)) } },
      glue: { thresholdDb: -14, ratio: preset.glue, attackMs: 30, releaseMs: 200, kneeDb: 6, makeupDb: 0 },
      tape: prof.extra.tape > 0 ? { drive: r3(prof.extra.tape) } : null,
      lofi: prof.lofi > 0 ? { amount: r3(prof.lofi) } : null,
      width: r3(prof.width), targetRmsDb: preset.targetRmsDb, ceilingDb: -1,
    };
  }

  function buildAutomation(ctx, tracks) {
    const lanes = [];
    const M = ctx.M;
    const secs = ctx.sections;
    const intro = secs[0];
    if (prodHas(ctx, 'filterIntro') && intro.type === 'intro') {
      lanes.push({ target: 'bus:music.lpf', points: [[intro.startTick, 400], [intro.startTick + intro.lengthTicks, 18000]], curve: 'exp' });
      if (ctx.R.genre === 'house') lanes.push({ target: 'bus:drums.lpf', points: [[intro.startTick, 900], [intro.startTick + intro.lengthTicks, 18000]], curve: 'exp' });
    }
    const builds = secs.filter((s) => s.type === 'build');
    if (builds.length) {
      const pts = [[0, 20]];
      for (const b of builds) {
        const end = b.startTick + b.lengthTicks;
        pts.push([b.startTick, 20], [end - 1, 600], [end, 20]);
      }
      lanes.push({ target: 'bus:music.hpf', points: pts, curve: 'exp' });
    }
    const bassTrack = tracks.find((t) => t.id === 'bass');
    if (bassTrack && (prodHas(ctx, 'acidFilter') || prodHas(ctx, 'reeseFilter'))) {
      const arng = ctx.base.fork('mix:filter');
      const lo = bassTrack.instrument === 'acid' ? 350 : 400, hi = bassTrack.instrument === 'acid' ? 3200 : 2400;
      const pts = [];
      let v = 0.4;
      for (let t = 0; t < ctx.totalTicks; t += M.bar * 2) {
        v = clamp(v + arng.float(-0.25, 0.25), 0, 1);
        pts.push([t, Math.round(lo + (hi - lo) * v * v)]);
      }
      lanes.push({ target: 'track:bass.lpf', points: pts, curve: 'exp' });
    }
    const last = secs[secs.length - 1];
    const end = ctx.totalTicks;
    if (ctx.G.ending === 'fade' && last.type === 'outro') {
      const bars = Math.min(last.bars, last.bars >= 8 ? 8 : 4);
      const t0 = end - bars * M.bar;
      if (prodHas(ctx, 'textureEnd') && tracks.some((t) => t.role === 'texture')) {
        for (const t of tracks) {
          if (t.role === 'texture') continue;
          lanes.push({ target: 'track:' + t.id + '.volumeDb', points: [[t0, t.mix.volumeDb], [end, r3(t.mix.volumeDb - 40)]], curve: 'lin' });
        }
      } else lanes.push({ target: 'master.volumeDb', points: [[t0, 0], [end, -40]], curve: 'lin' });
    }
    return lanes;
  }

  // Endings (§7.8). Mutates parts.
  function applyEnding(ctx, parts) {
    const M = ctx.M;
    const end = ctx.totalTicks;
    const lastBar = end - M.bar;
    const lastSec = ctx.sections[ctx.sections.length - 1];
    const ton = lastSec.chords[lastSec.chords.length - 1].chord;
    const type = ctx.G.ending;
    const cutAt = (role, t) => {
      if (!parts[role]) return;
      parts[role] = parts[role].filter((n) => n.tick < t);
      for (const n of parts[role]) if (n.tick + n.dur > t) n.dur = t - n.tick;
    };
    if (type === 'cut') {
      for (const role of Object.keys(parts)) cutAt(role, lastBar);
      if (parts.drums) parts.drums.push(noteObj(lastBar, STEP, 36, 1), noteObj(lastBar, STEP, 49, 0.8));
      if (parts.bass && ctx.inst.bass) {
        const [lo, hi] = bassRange(ctx);
        parts.bass.push(noteObj(lastBar, M.beat * 2, placePc(ton.root, lo + 7, lo, hi), 0.95));
      }
      if (parts.texture) parts.texture.push(noteObj(lastBar, M.bar, 60, 0.6));
    } else if (type === 'bigEnding') {
      for (const role of Object.keys(parts)) if (role !== 'texture') cutAt(role, lastBar);
      if (parts.drums) {
        parts.drums.push(noteObj(lastBar, STEP, 49, 1), noteObj(lastBar, STEP, 36, 1));
        for (let i = 4; i < M.steps - 2; i++) parts.drums.push(noteObj(lastBar + i * STEP, STEP, 38, clamp(0.45 + 0.04 * i, 0, 1)));
        for (let i = 4; i < M.steps - 2; i++) parts.drums.push(noteObj(lastBar + i * STEP + 12, STEP, 38, clamp(0.4 + 0.04 * i, 0, 1)));
        parts.drums.push(noteObj(end - 2 * STEP, STEP, 49, 1), noteObj(end - 2 * STEP, STEP, 36, 1));
      }
      for (const role of ['chords', 'chords2']) {
        if (!parts[role] || !ctx.inst[role]) continue;
        const style = ctx.compStyles.hi;
        const vs = style === 'power8' || style === 'powerPM' || style === 'chug' || style === 'tremolo' ? 'power' : style === 'strum' ? 'guitar' : 'open';
        const [lo, hi] = instFit(ctx.inst[role].key, ...compRange(style === 'chug' ? 'power8' : style));
        for (const m of T.voiceChordStyle(ton, vs, null, { low: lo, high: hi, voices: 3 })) parts[role].push(noteObj(lastBar, M.bar - 2, m, 0.95));
      }
      if (parts.bass && ctx.inst.bass) {
        const [lo, hi] = bassRange(ctx);
        parts.bass.push(noteObj(lastBar, M.bar - 2, placePc(ton.root, lo + 7, lo, hi), 0.95));
      }
      if (parts.lead && ctx.inst.lead && ctx.leadRange) {
        const [lo, hi] = ctx.leadRange;
        const prev = parts.lead.length ? parts.lead.reduce((a, b) => (b.tick > a.tick ? b : a)).midi : Math.round((lo + hi) / 2);
        parts.lead.push(noteObj(lastBar, M.bar - 2, fold(T.nearestChordMidi(prev, ton.pcs, 0), lo, hi), 0.85, { vib: 0.4 }));
      }
    } else {
      // fade: the lead and the arpeggio leave halfway through the outro
      if (lastSec.type === 'outro' && lastSec.bars >= 4) {
        const half = lastSec.startTick + Math.floor(lastSec.bars / 2) * M.bar;
        for (const role of ['lead', 'counter', 'vox', 'arp']) cutAt(role, half);
      }
    }
  }

  // =============================================================================================
  // 15. Analysis (pure function of a Song)
  // =============================================================================================
  function analyze(song) {
    const ts = song.timeSig || [4, 4];
    const beat = ts[1] === 8 ? 144 : 96;
    const secs = song.sections || [];
    const secAt = (t) => { let s = secs[0]; for (const x of secs) { if (x.startTick <= t) s = x; else break; } return s; };
    const chordAtT = (sec, t) => { let c = sec.chords[0]; for (const x of sec.chords) { if (x.startTick <= t) c = x; else break; } return c; };
    const tracks = song.tracks || [];
    const tpbar = song.ticksPerBar || 384;
    const lead = tracks.find((t) => t.id === 'lead');
    const st = { strongTotal: 0, strongChord: 0, notes: 0, outOfKeyUnjustified: 0, leaps: 0, leapsRecovered: 0, tritoneLeaps: 0, maxLeap: 0, steps: 0, intervals: 0 };
    if (lead && secs.length) {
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
        }
        if (!T.inScale(pc, sec.tonic, sec.mode) && !inArr(c.pcs, pc)) st.outOfKeyUnjustified++;
        if (i > 0) {
          const iv = n.midi - ns[i - 1].midi;
          st.intervals++;
          if (Math.abs(iv) <= 2) st.steps++;
          st.maxLeap = Math.max(st.maxLeap, Math.abs(iv));
          if (Math.abs(iv) === 6) st.tritoneLeaps++;
          // recovery is judged inside phrases (a leap across a rest of a bar or more starts a new phrase)
          const gap = n.tick - (ns[i - 1].tick + ns[i - 1].dur);
          const gap2 = i + 1 < ns.length ? ns[i + 1].tick - (n.tick + n.dur) : 0;
          if (Math.abs(iv) >= 5 && i + 1 < ns.length && gap < tpbar && gap2 < tpbar) {
            st.leaps++;
            const iv2 = ns[i + 1].midi - n.midi;
            if (sign(iv2) === -sign(iv) && Math.abs(iv2) <= 2) st.leapsRecovered++;
          }
        }
      }
    }
    // hook repetition: lead notes of hook sections 2..n-1 equal (relative tick + midi) to the 1st
    let hookRepeatRatio = 1;
    const hType = secs.some((s) => s.type === 'chorus') ? 'chorus' : secs.some((s) => s.type === 'drop') ? 'drop' : null;
    if (lead && hType) {
      const hs = secs.filter((s) => s.type === hType);
      if (hs.length >= 3) {
        const rel = (s) => lead.notes.filter((n) => n.tick >= s.startTick && n.tick < s.startTick + s.lengthTicks).map((n) => (n.tick - s.startTick) + ':' + n.midi);
        const ref = {};
        for (const k of rel(hs[0])) ref[k] = 1;
        let tot = 0, eq = 0;
        for (let i = 1; i < hs.length - 1; i++) for (const k of rel(hs[i])) { tot++; if (ref[k]) eq++; }
        hookRepeatRatio = tot ? r3(eq / tot) : 1;
      }
    }
    const noteCount = {}, ranges = {}, polyphonyMax = {}, outOfRange = {}, monoOverlaps = {};
    let drumHits = 0;
    for (const t of tracks) {
      noteCount[t.id] = t.notes.length;
      if (t.role === 'drums' || t.role === 'perc') drumHits += t.notes.length;
      if (!t.notes.length) continue;
      let lo = 999, hi = -1;
      for (const n of t.notes) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); }
      ranges[t.id] = [lo, hi];
      const ev = [];
      for (const n of t.notes) { ev.push([n.tick, 1]); ev.push([n.tick + n.dur, -1]); }
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let cur = 0, mx = 0;
      for (const e of ev) { cur += e[1]; if (cur > mx) mx = cur; }
      polyphonyMax[t.id] = mx;
      const r = Gn.INSTRUMENT_RANGES[t.instrument];
      if (r && t.role !== 'drums' && t.role !== 'perc') {
        let k = 0;
        for (const n of t.notes) if (n.midi < r[0] || n.midi > r[1]) k++;
        outOfRange[t.id] = k;
      }
      if (inArr(MONO_ROLES, t.role)) {
        let k = 0;
        for (let i = 0; i + 1 < t.notes.length; i++) if (t.notes[i].tick + t.notes[i].dur > t.notes[i + 1].tick) k++;
        monoOverlaps[t.id] = k;
      }
    }
    const bars = song.totalTicks ? song.totalTicks / tpbar : 1;
    let loopInfo = null;
    if (song.loop && secs.length) {
      const sEnd = secAt(song.loop.endTick - 1), sStart = secAt(song.loop.startTick);
      const ce = chordAtT(sEnd, song.loop.endTick - 1), cs = chordAtT(sStart, song.loop.startTick);
      loopInfo = { barAligned: song.loop.startTick % tpbar === 0 && song.loop.endTick % tpbar === 0, endChord: ce.symbol, startChord: cs.symbol, endRoot: ce.root, startRoot: cs.root };
    }
    const lastSec = secs[secs.length - 1];
    const lastChord = lastSec ? lastSec.chords[lastSec.chords.length - 1] : null;
    return {
      strongBeatChordToneRatio: st.strongTotal ? r3(st.strongChord / st.strongTotal) : 1,
      stepRatio: st.intervals ? r3(st.steps / st.intervals) : 1,
      maxLeap: st.maxLeap, tritoneLeaps: st.tritoneLeaps,
      leapRecoveryRatio: st.leaps ? r3(st.leapsRecovered / st.leaps) : 1,
      outOfKeyUnjustified: st.outOfKeyUnjustified,
      hookRepeatRatio,
      noteCount, ranges, polyphonyMax, outOfRange, monoOverlaps,
      drumHitsPerBar: r3(drumHits / bars),
      sections: secs.map((s) => s.type + ':' + s.bars).join(' '),
      durationSec: song.durationSec,
      loop: loopInfo,
      finalChordIsTonic: !!lastChord && mod12(lastChord.root - lastSec.tonic) === 0,
      leadMode: song.stats && song.stats.leadMode ? song.stats.leadMode : (Gn.GENRES[song.genre] ? Gn.GENRES[song.genre].leadMode : null),
      meter: ts[0] + '/' + ts[1],
    };
  }

  // =============================================================================================
  // 16. compose()
  // =============================================================================================
  function compose(params) {
    const R = resolveParams(params);
    const base = RNG.create(R.seed);
    const G = Gn.GENRES[R.genre];
    const prof = Gn.combine(R.genre, R.mood, R.vibe);
    const M = METERS[R.meter] || METERS['4/4'];
    const ctx = { R, G, prof, M, base, bpm: R.bpm };
    ctx.grooves = grooveSet(ctx);
    // swing (decided once, independent of complexity)
    ctx.swing = { amount: 0, unit: prof.swing.unit };
    if (prof.swing.p > 0 && !M.compound) {
      const sr = base.fork('swing');
      if (sr.chance(prof.swing.p)) ctx.swing.amount = r3(sr.float(prof.swing.range[0], prof.swing.range[1]));
    }
    const form = planForm(ctx);
    ctx.sections = form.sections;
    ctx.totalTicks = form.totalTicks;
    planEnergy(ctx);
    planInstruments(ctx);
    planTransitions(ctx);
    planHarmonyTypes(ctx);
    planKeysAndChords(ctx);
    planPresence(ctx);

    const parts = {};
    parts.drums = composeDrums(ctx);
    parts.lead = composeLead(ctx);
    if (ctx.inst.bass) parts.bass = composeBass(ctx);
    if (ctx.inst.chords) parts.chords = composeComp(ctx, 'chords');
    if (ctx.inst.chords2) parts.chords2 = doubleTrack(ctx, parts.chords);
    if (ctx.inst.pad) parts.pad = composeComp(ctx, 'pad');
    if (ctx.inst.arp) parts.arp = composeArp(ctx);
    if (ctx.inst.counter) parts.counter = composeCounter(ctx, parts.lead, parts.bass || []);
    if (ctx.inst.vox) parts.vox = composeVox(ctx, parts.lead);
    if (ctx.inst.fx) parts.fx = composeFx(ctx);
    if (ctx.inst.texture) parts.texture = composeTexture(ctx);
    applyDropGap(ctx, parts);
    applyEnding(ctx, parts);
    if (parts.lead && parts.lead.length) {
      // final melodic check after the drop gap / ending edits
      parts.lead.sort((a, b) => a.tick - b.tick);
      const L = parts.lead;
      const lockL = (i) => !!(ctx.leadLocked && ctx.leadLocked[L[i].tick]);
      smoothLockedSeams(ctx, L, ctx.leadRange[0], ctx.leadRange[1], lockL);
      repairLine(ctx, L, ctx.leadRange[0], ctx.leadRange[1], lockL);
    }

    const unitTicks = ctx.swing.unit === 8 ? 48 : 24;
    const tracks = [];
    for (const id of Gn.ROLE_ORDER) {
      if (!parts[id] || !ctx.inst[id]) continue;
      const role = id === 'chords2' ? 'chords' : id;
      if (ctx.swing.amount && role !== 'texture' && role !== 'fx') applySwing(parts[id], ctx.swing.amount, unitTicks);
      const notes = cleanNotes(parts[id], role, ctx.totalTicks, ctx.loop, role === 'drums' || role === 'perc');
      if (!notes.length && role !== 'drums') continue;
      tracks.push({
        id, name: Gn.ROLES[role].label + (id === 'chords2' ? ' 2' : ''), role, instrument: ctx.inst[id].key,
        params: ctx.inst[id].params, bus: Gn.ROLES[role].bus, mix: null, notes,
      });
    }
    for (const t of tracks) t.mix = trackMix(ctx, t.id, t.role);
    const automation = buildAutomation(ctx, tracks);
    const sections = ctx.sections.map((s) => ({
      id: s.id, type: s.type, label: s.label, index: s.index, startTick: s.startTick, lengthTicks: s.lengthTicks, bars: s.bars,
      energy: s.energy, tonic: s.tonic, mode: s.mode, transitionIn: s.transitionIn,
      chords: s.chords.map((c) => ({
        startTick: c.startTick, durTicks: c.durTicks, roman: c.chord.roman, symbol: c.chord.symbol, root: c.chord.root,
        quality: c.chord.quality, pcs: c.chord.pcs.slice(), func: c.chord.func,
      })),
    }));
    const energyCurve = sections.map((s) => ({ tick: s.startTick, energy: s.energy }));
    energyCurve.push({ tick: ctx.totalTicks, energy: sections[sections.length - 1].energy });
    const labels = { genre: G.label, mood: Gn.MOODS[R.mood].label, vibe: Gn.VIBES[R.vibe].label };
    const fx = buildFx(ctx);
    const song = {
      format: 'hd-song', version: 2, generator: 'compositor-hd/' + VERSION,
      seed: R.seed,
      params: { seed: R.seed, genre: R.genre, mood: R.mood, vibe: R.vibe, tonic: R.tonic, mode: R.mode, bpm: R.bpm, length: R.length, energy: R.energy, complexity: R.complexity },
      title: makeTitle(base.fork('title:' + R.genre), R.genre),
      genre: R.genre, mood: R.mood, vibe: R.vibe, labels,
      tonic: R.tonic, mode: R.mode, keyName: T.keyName(R.tonic, R.mode), bpm: R.bpm,
      timeSig: M.sig.slice(), ticksPerBeat: TPB, ticksPerBar: M.bar, stepsPerBar: M.steps,
      swing: { amount: ctx.swing.amount, unit: ctx.swing.unit },
      totalTicks: ctx.totalTicks, durationSec: r3(ctx.totalTicks / TPB * 60 / R.bpm),
      loop: ctx.loop ? { startTick: ctx.loop.startTick, endTick: ctx.loop.endTick } : null,
      energyCurve, sections, tracks, automation,
      buses: buildBuses(ctx), fx, master: buildMaster(ctx), stats: null,
    };
    const a = analyze(song);
    song.stats = Object.assign({
      leadMode: G.leadMode, meter: M.key, progStyle: ctx.progStyle, variant: R.variant, form: form.form, groups: form.groups,
      half: form.half, lift: ctx.lift, bassStyle: ctx.bassStyle || null, compStyles: ctx.compStyles, kit: ctx.inst.drums.key,
    }, a);
    song.stats.leadMode = G.leadMode;
    return song;
  }

  return { TPB, VERSION, compose, resolveParams, analyze, METERS };
});
