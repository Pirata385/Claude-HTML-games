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
    for (const f of list) {
      for (const gt of [0, 1, 2]) {
        for (const half of [false, true]) {
          let secs = Gn.parseForm(f[0], gt);
          const noise = rng.float(0, 0.05);
          if (half) {
            const hv = secs.filter((s) => inArr(HALVABLE, s.type));
            if (!hv.length || !hv.every((s) => s.bars >= 8)) continue;
            secs = secs.map((s) => (inArr(HALVABLE, s.type) ? { type: s.type, bars: s.bars / 2 } : s));
          }
          let bars = 0;
          for (const s of secs) bars += s.bars;
          const dur = bars * barSec;
          let score = Math.abs(dur - tgt) / tgt;
          if (dur < L.range[0]) score += 1 + (L.range[0] - dur) / 10;
          if (dur > L.range[1]) score += 1 + (dur - L.range[1]) / 10;
          score += (1 - f[1] / wMax) * 0.06 + noise;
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
    if (!maj && majorish && iv === 5) return true; // dorian IV in minor
    return false;
  }

  function fitArchetype(arch, tonic, mode) {
    if (arch[2] && !inArr(arch[2], mode)) return null;
    let chords;
    try { chords = T.realizeProgression(arch[0], tonic, mode); } catch (e) { return null; }
    const minorT = T.MODES[mode].intervals[2] === 3;
    const chrom = {};
    for (const c of chords) {
      if (c.root === mod12(tonic) && (c.pcs.indexOf(mod12(tonic + 3)) >= 0) !== minorT) return null;
      if (c.chromatic) {
        if (!conventionalChromatic(c, tonic, mode)) return null;
        chrom[c.roman] = 1;
      }
    }
    if (Object.keys(chrom).length > 1) return null;
    return chords;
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
          const ch = fitArchetype(a, home.tonic, home.mode);
          if (!ch) continue;
          const f = startsMinor(ch) ? 1 + mb : 1 - mb;
          cands.push([a[0], a[1] * Math.max(0.1, f)]);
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
            if (tick >= fillT0 && !(lane === 'K' && tick === fillT0) && fillType !== 'minimal') continue;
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
      const push = (tick, dur, midi, v, extra) => { if (dur > 0 && tick < secEnd) notes.push(noteObj(tick, Math.min(dur, secEnd - tick), clamp(midi, lo, hi), v, extra)); };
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

  // __PARTS_LEAD__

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
        parts.lead.push(noteObj(lastBar, M.bar - 2, T.nearestChordMidi(Math.round((lo + hi) / 2), [ton.root], 0), 0.85, { vib: 0.4 }));
      }
    } else {
      // fade: the lead and the arpeggio leave halfway through the outro
      if (lastSec.type === 'outro' && lastSec.bars >= 4) {
        const half = lastSec.startTick + Math.floor(lastSec.bars / 2) * M.bar;
        for (const role of ['lead', 'counter', 'vox', 'arp']) cutAt(role, half);
      }
    }
  }

  // __ANALYZE__

  // __COMPOSE__

  return { TPB, VERSION, compose, resolveParams, analyze, METERS };
});
