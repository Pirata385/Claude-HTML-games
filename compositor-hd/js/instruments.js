/*
 * Compositor HD — instrument registry, voice toolkit and single-note harness (HD.Instruments).
 *
 * Contract with the engine: DESIGN.md §3.7. Instrument files (inst-synth.js, inst-guitar.js, drums.js)
 * receive (DSP, Instruments) and call Instruments.register(def).
 *
 * API:
 *   register(def)  validates and freezes an InstrumentDef (duplicate / invalid -> Error)
 *   get(key) -> def|null · has(key) · list() -> def[] (registration order) · keys() -> string[]
 *   fallback(role) -> key   (drums kit909, perc kit808, bass synthBass, pad/chords padWarm, fx riser,
 *                            texture vinyl, anything else sawLead)
 *   CATALOG                 DESIGN.md §8 as data: [{key, label, family, kind, range, voiceMode,
 *                            maxVoices, midiProgram, genres}] (kits: midiProgram = GS kit program)
 *   makeParams(def, overrides) -> params (defaults ⊕ overrides, clamped to [min, max])
 *   makeEnv(def, {sr, bpm, params, trackSeed}) -> env  (the per-track env of §3.7)
 *   makeNote(def, partial, env) -> NoteEvent with every field filled
 *   renderNote(key, note, {params, sr=44100, bpm=120, seconds}) -> {left, right, sampleRate}
 *       one voice, engine conventions (blocks of 128, noteOff on the exact gate sample, insert on the sum)
 *   renderSequence(key, events, opts) -> {left, right, sampleRate}
 *       test harness for several notes ({start, gate, midi, vel, glide, ...} in samples) following the
 *       engine's poly / mono / legato / drum rules (simplified)
 *   lib                     shared voice toolkit for the instrument files (BaseVoice, TabSel, ...)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./dsp.js'));
    // In Node, requiring the registry also loads the instrument files (each registers itself).
    require('./inst-synth.js');
    require('./inst-guitar.js');
    require('./drums.js');
  } else {
    root.HD = root.HD || {};
    root.HD.Instruments = factory(root.HD.DSP);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP) {
  'use strict';
  if (!DSP) throw new Error('Instruments: HD.DSP não carregado (carregue dsp.js antes)');
  const M = DSP.M;

  const BLOCK = 128;
  const CTRL = 32;
  const FAMILIES = { synth: 1, keys: 1, guitar: 1, bass: 1, drums: 1, fx: 1, vox: 1 };
  const KINDS = { melodic: 1, drums: 1 };
  const MODES = { poly: 1, mono: 1, legato: 1 };

  // ------------------------------------------------------------------------------------------------
  // Registry
  // ------------------------------------------------------------------------------------------------
  const defs = new Map();
  function fail(msg) { throw new Error('Instruments.register: ' + msg); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  function register(def) {
    if (!def || typeof def !== 'object') fail('definição inválida');
    const k = def.key;
    if (typeof k !== 'string' || !k) fail('chave inválida');
    if (defs.has(k)) fail('instrumento duplicado "' + k + '"');
    if (typeof def.label !== 'string' || !def.label) fail('"' + k + '" sem rótulo');
    if (!FAMILIES[def.family]) fail('"' + k + '" família inválida "' + def.family + '"');
    if (!KINDS[def.kind]) fail('"' + k + '" tipo inválido "' + def.kind + '"');
    if (!MODES[def.voiceMode]) fail('"' + k + '" voiceMode inválido "' + def.voiceMode + '"');
    if (!Array.isArray(def.range) || def.range.length !== 2 || !Number.isInteger(def.range[0]) ||
        !Number.isInteger(def.range[1]) || def.range[0] > def.range[1] || def.range[0] < 0 || def.range[1] > 127) {
      fail('"' + k + '" range inválido');
    }
    if (!Number.isInteger(def.maxVoices) || def.maxVoices < 1) fail('"' + k + '" maxVoices inválido');
    if (!isNum(def.tailSec) || def.tailSec < 0) fail('"' + k + '" tailSec inválido');
    if (!Number.isInteger(def.midiProgram) || def.midiProgram < 0 || def.midiProgram > 127) fail('"' + k + '" midiProgram inválido');
    if (typeof def.createVoice !== 'function') fail('"' + k + '" sem createVoice');
    if (def.createInsert !== undefined && typeof def.createInsert !== 'function') fail('"' + k + '" createInsert inválido');
    const params = def.params || {};
    if (typeof params !== 'object') fail('"' + k + '" params inválido');
    const frozenParams = {};
    for (const name of Object.keys(params)) {
      const p = params[name];
      if (!p || !isNum(p.def) || !isNum(p.min) || !isNum(p.max) || p.min > p.max || p.def < p.min || p.def > p.max) {
        fail('"' + k + '" parâmetro inválido "' + name + '"');
      }
      frozenParams[name] = Object.freeze({ def: p.def, min: p.min, max: p.max });
    }
    const out = {};
    for (const f of Object.keys(def)) out[f] = def[f];
    out.range = Object.freeze(def.range.slice());
    out.params = Object.freeze(frozenParams);
    if (def.pieces) out.pieces = Object.freeze(Object.assign({}, def.pieces));
    if (def.choke) out.choke = Object.freeze(def.choke.map((a) => Object.freeze(a.slice())));
    if (def.kind === 'drums' && def.family !== 'drums') fail('"' + k + '" kit fora da família drums');
    Object.freeze(out);
    defs.set(k, out);
    return out;
  }
  function get(key) { return defs.has(key) ? defs.get(key) : null; }
  function has(key) { return defs.has(key); }
  function list() { return Array.from(defs.values()); }
  function keys() { return Array.from(defs.keys()); }
  const FALLBACK = { drums: 'kit909', perc: 'kit808', bass: 'synthBass', pad: 'padWarm', chords: 'padWarm',
    chords2: 'padWarm', fx: 'riser', texture: 'vinyl' };
  function fallback(role) {
    return Object.prototype.hasOwnProperty.call(FALLBACK, role) ? FALLBACK[role] : 'sawLead';
  }

  // DESIGN.md §8 as data. range null for fx/textures ("—" in the table); kits use the GS kit program.
  function C(key, label, family, range, voiceMode, maxVoices, midiProgram, genres) {
    return Object.freeze({ key, label, family, kind: family === 'drums' ? 'drums' : 'melodic',
      range: range ? Object.freeze(range) : null, voiceMode, maxVoices, midiProgram,
      genres: Object.freeze(genres) });
  }
  const CATALOG = Object.freeze([
    C('supersaw', 'Supersaw', 'synth', [48, 96], 'poly', 6, 81, ['edm', 'synthwave', 'pop']),
    C('sawLead', 'Lead Serra', 'synth', [55, 96], 'mono', 1, 81, ['pop', 'synthwave', 'trap']),
    C('squareLead', 'Lead Quadrado', 'synth', [55, 96], 'mono', 1, 80, ['pop', 'funkCarioca', 'trap']),
    C('pluck', 'Pluck', 'synth', [48, 96], 'poly', 8, 84, ['edm', 'house', 'dnb']),
    C('padWarm', 'Pad Quente', 'synth', [36, 88], 'poly', 6, 89, ['vários']),
    C('padAir', 'Pad Etéreo', 'synth', [48, 96], 'poly', 6, 88, ['lofi', 'trap']),
    C('choirPad', 'Coral', 'vox', [43, 84], 'poly', 6, 52, ['phonk', 'metal']),
    C('strings', 'Cordas', 'synth', [36, 96], 'poly', 8, 48, ['metal', 'synthwave']),
    C('brass', 'Metais', 'synth', [48, 84], 'poly', 6, 61, ['synthwave', 'funkCarioca']),
    C('epianoFM', 'Piano Elétrico', 'keys', [36, 96], 'poly', 8, 4, ['lofi', 'boomBap']),
    C('piano', 'Piano', 'keys', [21, 108], 'poly', 10, 0, ['pop', 'lofi', 'house']),
    C('organ', 'Órgão', 'keys', [36, 96], 'poly', 8, 16, ['house', 'rock']),
    C('bells', 'Sinos', 'keys', [60, 108], 'poly', 8, 14, ['trap', 'pop']),
    C('mallet', 'Marimba', 'keys', [48, 96], 'poly', 8, 12, ['pop']),
    C('gtrClean', 'Guitarra Limpa', 'guitar', [40, 88], 'poly', 6, 27, ['indieRock', 'lofi']),
    C('gtrCrunch', 'Guitarra Crunch', 'guitar', [40, 88], 'poly', 6, 29, ['indieRock', 'rock']),
    C('gtrDist', 'Guitarra Distorcida', 'guitar', [35, 88], 'poly', 6, 30, ['rock', 'punk', 'metal']),
    C('gtrAcoustic', 'Violão', 'guitar', [40, 88], 'poly', 6, 25, ['pop']),
    C('bassFinger', 'Baixo (dedo)', 'bass', [28, 60], 'mono', 1, 33, ['pop', 'lofi']),
    C('bassPick', 'Baixo (palheta)', 'bass', [28, 60], 'mono', 1, 34, ['rock', 'metal']),
    C('bass808', '808', 'bass', [24, 55], 'legato', 1, 38, ['trap', 'phonk', 'funkCarioca']),
    C('sub', 'Sub', 'bass', [24, 55], 'legato', 1, 38, ['dnb', 'techno', 'edm']),
    C('reese', 'Reese', 'bass', [24, 55], 'legato', 1, 39, ['dnb']),
    C('acid', 'Acid 303', 'bass', [36, 60], 'legato', 1, 87, ['techno']),
    C('synthBass', 'Baixo Synth', 'bass', [28, 60], 'mono', 1, 38, ['pop', 'house', 'synthwave']),
    C('fmBass', 'Baixo FM', 'bass', [28, 60], 'mono', 1, 39, ['house', 'synthwave']),
    C('cowbellPhonk', 'Cowbell Phonk', 'synth', [60, 96], 'poly', 4, 113, ['phonk', 'funkCarioca']),
    C('vocalChop', 'Vocal Chop', 'vox', [48, 84], 'mono', 1, 54, ['pop', 'edm', 'phonk', 'funkCarioca']),
    C('riser', 'Riser', 'fx', null, 'poly', 2, 98, ['eletrônicos']),
    C('downlifter', 'Downlifter', 'fx', null, 'poly', 2, 98, ['eletrônicos']),
    C('impact', 'Impacto', 'fx', null, 'poly', 2, 118, ['eletrônicos']),
    C('noiseSweep', 'Varredura', 'fx', null, 'poly', 2, 98, ['dnb', 'techno']),
    C('reverseCrash', 'Prato Reverso', 'fx', null, 'poly', 2, 119, ['eletrônicos']),
    C('vinyl', 'Vinil', 'fx', null, 'poly', 1, 96, ['lofi', 'boomBap']),
    C('rain', 'Chuva', 'fx', null, 'poly', 1, 96, ['chuva']),
    C('kit808', 'Kit 808', 'drums', null, 'poly', 64, 25, ['trap', 'phonk']),
    C('kit909', 'Kit 909', 'drums', null, 'poly', 64, 24, ['house', 'techno', 'edm']),
    C('kitTrap', 'Kit Trap', 'drums', null, 'poly', 64, 25, ['trap', 'phonk', 'edm']),
    C('kitAcoustic', 'Bateria Acústica', 'drums', null, 'poly', 64, 0, ['pop', 'indieRock', 'rock', 'punk']),
    C('kitMetal', 'Bateria Metal', 'drums', null, 'poly', 64, 16, ['metal']),
    C('kitLofi', 'Kit Lo-fi', 'drums', null, 'poly', 64, 25, ['boomBap', 'lofi']),
    C('kitBreak', 'Kit Breakbeat', 'drums', null, 'poly', 64, 0, ['dnb']),
    C('kitFunk', 'Kit Funk Carioca', 'drums', null, 'poly', 64, 0, ['funkCarioca']),
    C('kitSynthwave', 'Kit Synthwave', 'drums', null, 'poly', 64, 24, ['synthwave'])
  ]);

  // ------------------------------------------------------------------------------------------------
  // Env / note helpers (engine conventions, reusable by the engine)
  // ------------------------------------------------------------------------------------------------
  function makeParams(def, overrides) {
    const out = {};
    const src = overrides && typeof overrides === 'object' ? overrides : {};
    for (const name of Object.keys(def.params)) {
      const p = def.params[name];
      let v = src[name];
      if (typeof v !== 'number' || !isFinite(v)) v = p.def;
      out[name] = v < p.min ? p.min : v > p.max ? p.max : v;
    }
    return out;
  }
  function makeEnv(def, o) {
    const opts = o || {};
    const sr = opts.sr > 0 ? opts.sr : 44100;
    const bpm = opts.bpm > 0 ? opts.bpm : 120;
    return { sr, invSr: 1 / sr, block: BLOCK, bpm, beatSec: 60 / bpm,
      params: makeParams(def, opts.params), trackSeed: opts.trackSeed === undefined ? 1 : opts.trackSeed >>> 0,
      shared: {} };
  }
  function makeNote(def, partial, env) {
    const p = partial || {};
    const sr = env.sr;
    const index = Number.isInteger(p.index) ? p.index : 0;
    const mid = def.kind === 'drums' ? 36 : Math.round((def.range[0] + def.range[1]) / 2);
    const glideFrom = typeof p.glideFrom === 'number' ? p.glideFrom : null;
    const glideMs = env.params.glideMs !== undefined ? env.params.glideMs : 60;
    const gs = typeof p.glideSamples === 'number' ? Math.max(0, Math.round(p.glideSamples)) :
      (glideFrom !== null ? Math.round(glideMs * 0.001 * sr) : 0);
    return {
      midi: typeof p.midi === 'number' ? p.midi : mid,
      vel: typeof p.vel === 'number' ? DSP.clamp(p.vel, 0, 1) : 0.8,
      gate: typeof p.gate === 'number' ? Math.max(1, Math.round(p.gate)) : Math.round(0.5 * sr),
      index,
      seed: typeof p.seed === 'number' ? p.seed >>> 0 : DSP.hash32(env.trackSeed, index, 0),
      glideFrom, glideSamples: gs,
      accent: !!p.accent, pm: !!p.pm, dead: !!p.dead,
      bend: typeof p.bend === 'number' ? p.bend : 0,
      vib: typeof p.vib === 'number' ? DSP.clamp(p.vib, 0, 1) : 0,
      vowel: typeof p.vowel === 'number' ? DSP.clamp(Math.round(p.vowel), 0, 4) : 0
    };
  }

  function renderNote(key, note, opts) {
    const def = get(key);
    if (!def) throw new Error('Instruments.renderNote: instrumento desconhecido "' + key + '"');
    const o = opts || {};
    const env = makeEnv(def, { sr: o.sr, bpm: o.bpm, params: o.params, trackSeed: 1 });
    const sr = env.sr;
    const nt = makeNote(def, note, env);
    if (def.kind === 'drums' && !(note && typeof note.gate === 'number')) {
      nt.gate = Math.max(1, Math.round(24 * 60 * sr / (env.bpm * 96)));
    }
    return renderEvents(def, env, [Object.assign({ start: 0 }, nt)], o.seconds);
  }

  // events: [{start, gate, midi, vel, ...}] sorted by start (samples).
  function renderSequence(key, events, opts) {
    const def = get(key);
    if (!def) throw new Error('Instruments.renderSequence: instrumento desconhecido "' + key + '"');
    const o = opts || {};
    const env = makeEnv(def, { sr: o.sr, bpm: o.bpm, params: o.params, trackSeed: o.trackSeed === undefined ? 1 : o.trackSeed });
    const evs = events.map((e, i) => {
      const nt = makeNote(def, Object.assign({ index: i }, e), env);
      nt.start = Math.max(0, Math.round(e.start || 0));
      nt.glide = !!e.glide;
      return nt;
    }).sort((a, b) => a.start - b.start);
    return renderEvents(def, env, evs, o.seconds);
  }

  function renderEvents(def, env, evs, seconds) {
    const sr = env.sr;
    const insert = def.createInsert ? def.createInsert(env) : null;
    const tail = def.tailSec + (insert ? insert.tailSec || 0 : 0);
    let endS = 0;
    for (const e of evs) endS = Math.max(endS, e.start + e.gate);
    const total = Math.max(1, Math.round(typeof seconds === 'number' ? seconds * sr : endS + tail * sr));
    const left = new Float32Array(total), right = new Float32Array(total);
    const L = new Float64Array(BLOCK), R = new Float64Array(BLOCK);
    const glideSamples = Math.round((env.params.glideMs !== undefined ? env.params.glideMs : 60) * 0.001 * sr);
    // active voices: {v, ev, off (absolute note-off sample), offDone, alive}
    let voices = [];
    const drums = def.kind === 'drums';
    const killS = Math.round(0.003 * sr);
    let next = 0;
    // collect all boundary samples: note starts and note offs
    for (let pos = 0; pos < total; pos += BLOCK) {
      const n = Math.min(BLOCK, total - pos);
      L.fill(0, 0, n); R.fill(0, 0, n);
      // boundaries inside the block
      const cuts = [];
      for (let j = next; j < evs.length && evs[j].start < pos + n; j++) cuts.push(evs[j].start - pos);
      for (const vo of voices) if (!vo.offDone && vo.off < pos + n) cuts.push(Math.max(0, vo.off - pos));
      cuts.push(n);
      cuts.sort((a, b) => a - b);
      let cur = 0;
      for (const c of cuts) {
        if (c > cur) {
          for (const vo of voices) if (vo.alive) vo.alive = vo.v.process(L, R, cur, c - cur);
          cur = c;
        }
        const abs = pos + cur;
        for (const vo of voices) if (!vo.offDone && vo.off <= abs) { vo.offDone = true; vo.v.noteOff(); }
        while (next < evs.length && evs[next].start <= abs && abs < pos + n) {
          const ev = evs[next++];
          startEvent(def, env, voices, ev, abs, glideSamples, killS, drums);
        }
        voices = voices.filter((vo) => vo.alive);
      }
      if (insert) insert.process(L, R, n);
      for (let k = 0; k < n; k++) { left[pos + k] = L[k]; right[pos + k] = R[k]; }
    }
    return { left, right, sampleRate: sr };
  }

  function startEvent(def, env, voices, ev, abs, glideSamples, killS, drums) {
    const mode = def.voiceMode;
    if (drums) {
      for (const vo of voices) if (vo.ev.midi === ev.midi) vo.v.kill(killS);
      if (def.choke) {
        const closers = def.choke[0], choked = def.choke[1];
        if (closers.indexOf(ev.midi) >= 0) for (const vo of voices) if (choked.indexOf(vo.ev.midi) >= 0) vo.v.kill(killS);
      }
    } else if (mode === 'mono' || mode === 'legato') {
      const prev = voices.length ? voices[voices.length - 1] : null;
      const inGate = prev && !prev.offDone && prev.alive;
      if (prev && inGate && (mode === 'legato' || ev.glide)) {
        const nt = Object.assign({}, ev);
        nt.glideSamples = ev.glide ? glideSamples : 0;
        nt.glideFrom = prev.ev.midi;
        prev.v.legato(nt);
        prev.ev = nt; prev.off = abs + ev.gate; prev.offDone = false;
        return;
      }
      for (const vo of voices) vo.v.kill(killS);
      if (ev.glide && prev) { ev.glideFrom = prev.ev.midi; ev.glideSamples = glideSamples; }
    } else {
      for (const vo of voices) if (!vo.offDone && vo.ev.midi === ev.midi) { vo.offDone = true; vo.v.noteOff(); }
      const live = voices.filter((vo) => vo.alive);
      if (live.length >= def.maxVoices) {
        const rel = live.filter((vo) => vo.offDone);
        (rel.length ? rel[0] : live[0]).v.kill(killS);
      }
    }
    const v = def.createVoice(env);
    v.start(ev);
    voices.push({ v, ev, off: abs + ev.gate, offDone: false, alive: true });
  }

  // ------------------------------------------------------------------------------------------------
  // Voice toolkit (lib)
  // ------------------------------------------------------------------------------------------------
  const ST_ATK = 1, ST_DEC = 2, ST_REL = 3;
  const LOG2_1000 = 9.965784284662087;     // log2(1000): a T60 is "1000x down"
  // per-sample multiplier so that a level falls 60 dB in t60 seconds
  function k60(t60, sr) { return t60 > 0 ? M.exp2(-LOG2_1000 / (t60 * sr)) : 0; }
  // per-sample multiplier for an e-folding time constant tau (seconds)
  function kTau(tau, sr) { return tau > 0 ? M.exp2(-M.LOG2E / (tau * sr)) : 0; }
  const BASE_HZ = 8.175798915643707;
  const INV31 = 1 / 2147483648;

  /** Picks a band-limited table for a frequency and keeps it until the octave bin changes. */
  class TabSel {
    constructor(shape, sr, builder) {
      this.shape = shape; this.sr = sr; this.builder = builder || null;
      this.tab = null; this.lo = 1; this.hi = 0;
    }
    get(hz) {
      if (hz < this.lo || hz >= this.hi || this.tab === null) {
        const f = hz > BASE_HZ ? hz : BASE_HZ;
        const k = Math.floor(M.log2(f / BASE_HZ) + 1e-12);
        this.lo = BASE_HZ * M.exp2(k); this.hi = this.lo * 2;
        this.tab = this.builder ? this.builder(f, this.sr) : DSP.getTable(this.shape, f, this.sr);
      }
      return this.tab;
    }
  }

  // Additive tables with arbitrary harmonic amplitudes, mip-mapped like DSP.getTable.
  // amps: Float64Array/array, amps[h] = sine amplitude of harmonic h (h >= 1).
  const addCache = new Map();
  function additiveTable(name, amps, hz, sr) {
    const H = DSP.harmonicCount(hz, sr);
    const key = name + ':' + H;
    let t = addCache.get(key);
    if (t) return t;
    const N = 2048, acc = new Float64Array(N), SIN = DSP.SIN;
    const top = Math.min(H, amps.length - 1);
    for (let h = 1; h <= top; h++) {
      const a = amps[h];
      if (!a) continue;
      const step = 2 * h;
      let is = 0;
      for (let n = 0; n < N; n++) { acc[n] += a * SIN[is]; is = (is + step) & 4095; }
    }
    t = new Float32Array(N + 1);
    for (let n = 0; n < N; n++) t[n] = acc[n];
    t[N] = t[0];
    addCache.set(key, t);
    return t;
  }

  /**
   * Base voice: process loop with control every CTRL samples of voice age, per-sample ADSR,
   * linear kill fade, pitch (glide / bend / vibrato) at control rate. Subclasses implement
   * onStart(note), onControl() and render(outL, outR, off, len) (adding into the outputs and
   * multiplying by this.eb[k], the envelope including the kill fade).
   */
  class BaseVoice {
    constructor(env) {
      this.sr = env.sr; this.invSr = 1 / env.sr; this.P = env.params || {}; this.envr = env;
      this.age = 0; this.on = false; this.released = false; this.gate = 1; this.maxAge = 0;
      this.tailSamples = Math.round(4 * env.sr);
      this.stage = 0; this.lvl = 0; this.atkInc = 1; this.decK = 0; this.sus = 1; this.susK = 1; this.relK = 0;
      this.floor = 1e-4;
      this.killing = false; this.kGain = 1; this.kStep = 0;
      this.eb = new Float64Array(CTRL);
      this.base = 60; this.glFrom = 0; this.glLen = 0; this.glAge = 0;
      this.bend = 0; this.bendLen = 1; this.noteAge = 0;
      this.vibDepth = 0; this.vibRate = 5.5; this.vibDelay = 0; this.vibFade = 1; this.vibPh = 0;
      this.pitchOfs = 0;            // extra semitones set by subclasses (pitch envelopes, transposition)
      this.semis = 60; this.hz = 440;
      this.vel = 0.8; this.seed = 1; this.note = null;
    }
    /** a: linear attack (s); d: decay T60 (s) toward s; s: sustain level; r: release T60 (s);
     *  sd: sustain T60 while held (0 = none). */
    setADSR(a, d, s, r, sd) {
      const sr = this.sr;
      this.atkInc = a > 0 ? 1 / (a * sr) : 1;
      this.decK = k60(d, sr); this.susLevel = s; this.relK = k60(r > 0.002 ? r : 0.002, sr);
      this.susK = sd > 0 ? k60(sd, sr) : 1;
    }
    start(note) {
      this.note = note; this.age = 0; this.on = true; this.released = false;
      this.killing = false; this.kGain = 1; this.kStep = 0;
      this.stage = ST_ATK; this.lvl = 0;
      this.gate = note.gate > 0 ? note.gate : 1;
      this.maxAge = this.gate + this.tailSamples;
      this.vel = note.vel; this.seed = note.seed >>> 0 || 0x9E3779B9;
      this.base = note.midi;
      this.glAge = 0; this.glLen = 0; this.glFrom = 0;
      if (note.glideFrom !== null && note.glideFrom !== undefined && note.glideSamples > 0) {
        this.glFrom = note.glideFrom - note.midi; this.glLen = note.glideSamples;
      }
      this.bend = note.bend || 0; this.bendLen = this.gate; this.noteAge = 0;
      this.vibPh = 0; this.pitchOfs = 0;
      this.setVibrato(note.vib || 0);
      this.updatePitch();
      this.onStart(note);
      this.sus = this.susLevel === undefined ? 1 : this.susLevel;
      this.updatePitch();
      this.onPitch();
    }
    setVibrato(v) {
      this.vibDepth = v * 0.6; this.vibDelay = Math.round(0.12 * this.sr); this.vibFade = Math.round(0.25 * this.sr);
    }
    noteOff() {
      if (this.released) return;
      this.released = true;
      this.stage = ST_REL;
      this.onRelease();
    }
    kill(samples) {
      const s = samples > 1 ? samples : 1;
      if (!this.killing || this.kGain / s > this.kStep) { this.kStep = this.kGain / s; }
      this.killing = true;
    }
    legato(note) {
      // current pitch (without vibrato) becomes the glide origin
      const cur = this.currentPitch();
      this.note = note;
      this.base = note.midi;
      if (note.glideSamples > 0) { this.glFrom = cur - note.midi; this.glLen = note.glideSamples; this.glAge = 0; }
      else { this.glFrom = 0; this.glLen = 0; this.glAge = 0; }
      this.gate = note.gate > 0 ? note.gate : 1;
      this.maxAge = this.age + this.gate + this.tailSamples;
      this.bend = note.bend || 0; this.bendLen = this.gate; this.noteAge = 0;
      this.vel = note.vel;
      if (this.released) { this.released = false; if (this.stage === ST_REL) this.stage = ST_DEC; }
      this.onLegato(note);
      this.updatePitch();
      this.onPitch();
    }
    currentPitch() {
      let s = this.base;
      if (this.glAge < this.glLen) s += this.glFrom * (1 - this.glAge / this.glLen);
      if (this.bend !== 0) { const t = this.noteAge / this.bendLen; s += this.bend * (t < 1 ? t : 1); }
      return s;
    }
    updatePitch() {
      let s = this.currentPitch() + this.pitchOfs;
      if (this.vibDepth > 0 && this.noteAge > this.vibDelay) {
        const t = this.noteAge - this.vibDelay;
        const f = t < this.vibFade ? t / this.vibFade : 1;
        s += this.vibDepth * f * this.lfo(this.vibPh);
      }
      this.semis = s;
      this.hz = 440 * M.exp2((s - 69) / 12);
    }
    /** sine LFO from a phase in cycles */
    lfo(ph) {
      const x = (ph - Math.floor(ph)) * 4096, i = x | 0;
      return DSP.SIN[i] + (x - i) * (DSP.SIN[i + 1] - DSP.SIN[i]);
    }
    control() {
      if (this.killing && this.kGain <= 0) { this.on = false; return; }
      if (this.age >= this.maxAge) { this.on = false; return; }
      if (this.stage === ST_REL && this.lvl < this.floor) { this.on = false; return; }
      if (this.stage === ST_DEC && this.sus < this.floor && this.lvl < this.floor) { this.on = false; return; }
      this.vibPh += this.vibRate * CTRL * this.invSr;
      this.updatePitch();
      this.onControl();
    }
    fillEnv(len) {
      const eb = this.eb;
      let lvl = this.lvl, kg = this.kGain, sus = this.sus;
      const kStep = this.killing ? this.kStep : 0;
      let stage = this.stage;
      const atk = this.atkInc, decK = this.decK, susK = this.susK, relK = this.relK;
      for (let k = 0; k < len; k++) {
        eb[k] = lvl * kg;
        if (stage === ST_ATK) {
          lvl += atk;
          if (lvl >= 1) { lvl = 1; stage = ST_DEC; }
        } else if (stage === ST_DEC) {
          sus *= susK;
          lvl = sus + (lvl - sus) * decK;
        } else {
          lvl *= relK;
        }
        if (kStep > 0) { kg -= kStep; if (kg < 0) kg = 0; }
      }
      if (lvl < 1e-30) lvl = 0;
      if (sus < 1e-30) sus = 0;
      this.lvl = lvl; this.kGain = kg; this.sus = sus; this.stage = stage;
    }
    process(outL, outR, offset, n) {
      if (!this.on) return false;
      let i = offset;
      const end = offset + n;
      while (i < end) {
        const ph = this.age & (CTRL - 1);
        if (ph === 0) { this.control(); if (!this.on) return false; }
        const len = Math.min(end - i, CTRL - ph);
        this.fillEnv(len);
        this.render(outL, outR, i, len);
        i += len; this.age += len; this.noteAge += len;
        if (this.glAge < this.glLen) this.glAge += len;
      }
      if (this.killing && this.kGain <= 0) { this.on = false; return false; }
      return true;
    }
    onStart() {}
    onRelease() {}
    onLegato() {}
    onPitch() {}
    onControl() {}
    render() {}
  }

  /** Helper: TPT state-variable filter coefficients into an object with a1 a2 a3 k. */
  function svf(fc, q, sr, o) { return DSP.svfCoef(fc, q, sr, o); }

  /** Dense pan law: equal-power, centre = unity on both channels (sqrt 2 normalized). */
  function panGains(p) {
    const x = (DSP.clamp(p, -1, 1) + 1) * 0.25;   // 0..0.5 cycles of a quarter wave
    const a = x * 4096 / 2;                        // angle in SIN units: 0..1024
    const i = a | 0, f = a - i;
    const s = DSP.SIN[i] + f * (DSP.SIN[i + 1] - DSP.SIN[i]);
    const c = DSP.SIN[i + 1024] + f * (DSP.SIN[i + 1025] - DSP.SIN[i + 1024]);
    return [c * Math.SQRT2, s * Math.SQRT2];
  }

  const lib = Object.freeze({
    BLOCK, CTRL, ST_ATK, ST_DEC, ST_REL, INV31, BASE_HZ,
    k60, kTau, TabSel, additiveTable, BaseVoice, svf, panGains
  });

  return {
    register, get, has, list, keys, fallback, CATALOG,
    makeParams, makeEnv, makeNote, renderNote, renderSequence,
    lib
  };
});
