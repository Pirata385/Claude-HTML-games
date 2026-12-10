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
    if (def.level !== undefined) {
      if (!isNum(def.level) || def.level <= 0) fail('"' + k + '" level inválido');
      const cv = def.createVoice, lv = def.level;
      out.createVoice = function (env) { const v = cv.call(this, env); if (v && v.b instanceof Float64Array) v.b[B_LEVEL] = lv; return v; };
    }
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
  const SINT = DSP.SIN;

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

  // Hot base state lives in a Float64Array so the shared methods below stay fast whatever the
  // concrete voice class is (named properties would go megamorphic across ~40 voice classes).
  const B_AGE = 0, B_NAGE = 1, B_GLAGE = 2, B_GLLEN = 3, B_GLFROM = 4, B_ON = 5, B_KILL = 6, B_KG = 7, B_KSTEP = 8,
    B_LVL = 9, B_STAGE = 10, B_ATK = 11, B_DECK = 12, B_SUS = 13, B_SUSK = 14, B_RELK = 15, B_BASE = 16,
    B_BEND = 17, B_BENDLEN = 18, B_VIBD = 19, B_VIBR = 20, B_VIBDL = 21, B_VIBF = 22, B_VIBPH = 23, B_POFS = 24,
    B_SEMIS = 25, B_HZ = 26, B_VEL = 27, B_GATE = 28, B_MAXAGE = 29, B_REL = 30, B_FLOOR = 31, B_INVSR = 32,
    B_LEVEL = 33, B_N = 34;
  function acc(proto, name, idx) {
    Object.defineProperty(proto, name, { get() { return this.b[idx]; }, set(v) { this.b[idx] = v; }, configurable: false });
  }

  /**
   * Base voice: process loop with control every CTRL samples of voice age, per-sample ADSR,
   * linear kill fade, pitch (glide / bend / vibrato) at control rate. Subclasses implement
   * onStart(note), onControl() and render(outL, outR, off, len) (adding into the outputs and
   * multiplying by this.eb[k], the envelope including the kill fade).
   */
  class BaseVoice {
    constructor(env) {
      this.b = new Float64Array(B_N);
      this.sr = env.sr; this.invSr = 1 / env.sr; this.P = env.params || {}; this.envr = env;
      this.tailSamples = Math.round(4 * env.sr);
      this.eb = new Float64Array(CTRL);
      this.seed = 1; this.note = null; this.susLevel = 1;
      const b = this.b;
      b[B_KG] = 1; b[B_ATK] = 1; b[B_SUS] = 1; b[B_SUSK] = 1; b[B_BASE] = 60; b[B_BENDLEN] = 1;
      b[B_VIBR] = 5.5; b[B_VIBF] = 1; b[B_SEMIS] = 60; b[B_HZ] = 440; b[B_VEL] = 0.8; b[B_GATE] = 1;
      b[B_FLOOR] = 1e-4; b[B_INVSR] = 1 / env.sr; b[B_LEVEL] = 1;
    }
    get on() { return this.b[B_ON] !== 0; }
    set on(v) { this.b[B_ON] = v ? 1 : 0; }
    get released() { return this.b[B_REL] !== 0; }
    set released(v) { this.b[B_REL] = v ? 1 : 0; }
    get killing() { return this.b[B_KILL] !== 0; }
    /** a: linear attack (s); d: decay T60 (s) toward s; s: sustain level; r: release T60 (s);
     *  sd: sustain T60 while held (0 = none). */
    setADSR(a, d, s, r, sd) {
      const sr = this.sr, b = this.b;
      b[B_ATK] = a > 0 ? 1 / (a * sr) : 1;
      b[B_DECK] = k60(d, sr); this.susLevel = s; b[B_RELK] = k60(r > 0.002 ? r : 0.002, sr);
      b[B_SUSK] = sd > 0 ? k60(sd, sr) : 1;
    }
    start(note) {
      const b = this.b;
      this.note = note;
      b[B_AGE] = 0; b[B_ON] = 1; b[B_REL] = 0; b[B_KILL] = 0; b[B_KG] = 1; b[B_KSTEP] = 0;
      b[B_STAGE] = ST_ATK; b[B_LVL] = 0;
      const gate = note.gate > 0 ? note.gate : 1;
      b[B_GATE] = gate; b[B_MAXAGE] = gate + this.tailSamples;
      b[B_VEL] = note.vel; this.seed = note.seed >>> 0 || 0x9E3779B9;
      b[B_BASE] = note.midi;
      b[B_GLAGE] = 0; b[B_GLLEN] = 0; b[B_GLFROM] = 0;
      if (note.glideFrom !== null && note.glideFrom !== undefined && note.glideSamples > 0) {
        b[B_GLFROM] = note.glideFrom - note.midi; b[B_GLLEN] = note.glideSamples;
      }
      b[B_BEND] = note.bend || 0; b[B_BENDLEN] = gate; b[B_NAGE] = 0;
      b[B_VIBPH] = 0; b[B_POFS] = 0; b[B_SEMIS] = NaN;
      this.setVibrato(note.vib || 0);
      this.updatePitch();
      this.onStart(note);
      b[B_SUS] = this.susLevel;
      this.updatePitch();
      this.onPitch();
    }
    setVibrato(v) {
      const b = this.b;
      b[B_VIBD] = v * 0.6; b[B_VIBDL] = Math.round(0.12 * this.sr); b[B_VIBF] = Math.round(0.25 * this.sr);
    }
    noteOff() {
      const b = this.b;
      if (b[B_REL] !== 0) return;
      b[B_REL] = 1;
      b[B_STAGE] = ST_REL;
      this.onRelease();
    }
    kill(samples) {
      const b = this.b, s = samples > 1 ? samples : 1;
      if (b[B_KILL] === 0 || b[B_KG] / s > b[B_KSTEP]) b[B_KSTEP] = b[B_KG] / s;
      b[B_KILL] = 1;
    }
    legato(note) {
      const b = this.b;
      const cur = this.currentPitch();   // the current pitch (without vibrato) is the glide origin
      this.note = note;
      b[B_BASE] = note.midi;
      if (note.glideSamples > 0) { b[B_GLFROM] = cur - note.midi; b[B_GLLEN] = note.glideSamples; b[B_GLAGE] = 0; }
      else { b[B_GLFROM] = 0; b[B_GLLEN] = 0; b[B_GLAGE] = 0; }
      const gate = note.gate > 0 ? note.gate : 1;
      b[B_GATE] = gate; b[B_MAXAGE] = b[B_AGE] + gate + this.tailSamples;
      b[B_BEND] = note.bend || 0; b[B_BENDLEN] = gate; b[B_NAGE] = 0;
      b[B_VEL] = note.vel;
      if (b[B_REL] !== 0) { b[B_REL] = 0; if (b[B_STAGE] === ST_REL) b[B_STAGE] = ST_DEC; }
      this.onLegato(note);
      this.updatePitch();
      this.onPitch();
    }
    currentPitch() {
      const b = this.b;
      let s = b[B_BASE];
      if (b[B_GLAGE] < b[B_GLLEN]) s += b[B_GLFROM] * (1 - b[B_GLAGE] / b[B_GLLEN]);
      if (b[B_BEND] !== 0) { const t = b[B_NAGE] / b[B_BENDLEN]; s += b[B_BEND] * (t < 1 ? t : 1); }
      return s;
    }
    updatePitch() {
      const b = this.b;
      let s = this.currentPitch() + b[B_POFS];
      if (b[B_VIBD] > 0 && b[B_NAGE] > b[B_VIBDL]) {
        const t = b[B_NAGE] - b[B_VIBDL];
        const f = t < b[B_VIBF] ? t / b[B_VIBF] : 1;
        const ph = b[B_VIBPH], x = (ph - Math.floor(ph)) * 4096, i = x | 0;
        s += b[B_VIBD] * f * (SINT[i] + (x - i) * (SINT[i + 1] - SINT[i]));
      }
      if (s !== b[B_SEMIS]) { b[B_SEMIS] = s; b[B_HZ] = 440 * M.exp2((s - 69) / 12); }
    }
    /** sine LFO from a phase in cycles */
    lfo(ph) {
      const x = (ph - Math.floor(ph)) * 4096, i = x | 0;
      return SINT[i] + (x - i) * (SINT[i + 1] - SINT[i]);
    }
    control() {
      const b = this.b;
      if ((b[B_KILL] !== 0 && b[B_KG] <= 0) || b[B_AGE] >= b[B_MAXAGE] ||
          (b[B_STAGE] === ST_REL && b[B_LVL] < b[B_FLOOR]) ||
          (b[B_STAGE] === ST_DEC && b[B_SUS] < b[B_FLOOR] && b[B_LVL] < b[B_FLOOR])) { b[B_ON] = 0; return; }
      b[B_VIBPH] += b[B_VIBR] * CTRL * b[B_INVSR];
      this.updatePitch();
      this.onControl();
    }
    fillEnv(len) {
      const eb = this.eb, b = this.b;
      let lvl = b[B_LVL], kg = b[B_KG], sus = b[B_SUS], stage = b[B_STAGE];
      const lev = b[B_LEVEL];
      const kStep = b[B_KILL] !== 0 ? b[B_KSTEP] : 0;
      const atk = b[B_ATK], decK = b[B_DECK], susK = b[B_SUSK], relK = b[B_RELK];
      for (let k = 0; k < len; k++) {
        eb[k] = lvl * kg * lev;
        if (stage === ST_ATK) {
          lvl += atk;
          if (lvl >= 1) { lvl = 1; stage = ST_DEC; }
        } else if (stage === ST_DEC) {
          sus *= susK;
          lvl = sus + (lvl - sus) * decK;
        } else {
          lvl *= relK;
        }
        if (kStep > 0) { kg -= kStep; if (kg < 1e-9) kg = 0; }
      }
      if (lvl < 1e-30) lvl = 0;
      if (sus < 1e-30) sus = 0;
      b[B_LVL] = lvl; b[B_KG] = kg; b[B_SUS] = sus; b[B_STAGE] = stage;
    }
    process(outL, outR, offset, n) {
      const b = this.b;
      if (b[B_ON] === 0) return false;
      let i = offset;
      const end = offset + n;
      while (i < end) {
        const age = b[B_AGE];
        const ph = age & (CTRL - 1);
        if (ph === 0) { this.control(); if (b[B_ON] === 0) return false; }
        const len = Math.min(end - i, CTRL - ph);
        this.fillEnv(len);
        this.render(outL, outR, i, len);
        i += len; b[B_AGE] = age + len; b[B_NAGE] += len;
        if (b[B_GLAGE] < b[B_GLLEN]) b[B_GLAGE] += len;
      }
      if (b[B_KILL] !== 0 && b[B_KG] <= 0) { b[B_ON] = 0; return false; }
      return true;
    }
    onStart() {}
    onRelease() {}
    onLegato() {}
    onPitch() {}
    onControl() {}
    render() {}
  }
  const BP = BaseVoice.prototype;
  acc(BP, 'age', B_AGE); acc(BP, 'noteAge', B_NAGE); acc(BP, 'glAge', B_GLAGE); acc(BP, 'glLen', B_GLLEN);
  acc(BP, 'kGain', B_KG); acc(BP, 'lvl', B_LVL); acc(BP, 'stage', B_STAGE); acc(BP, 'atkInc', B_ATK);
  acc(BP, 'sus', B_SUS); acc(BP, 'base', B_BASE); acc(BP, 'bend', B_BEND); acc(BP, 'vibDepth', B_VIBD);
  acc(BP, 'vibRate', B_VIBR); acc(BP, 'vibDelay', B_VIBDL); acc(BP, 'vibPh', B_VIBPH); acc(BP, 'pitchOfs', B_POFS);
  acc(BP, 'semis', B_SEMIS); acc(BP, 'hz', B_HZ); acc(BP, 'vel', B_VEL); acc(BP, 'gate', B_GATE);
  acc(BP, 'maxAge', B_MAXAGE); acc(BP, 'floor', B_FLOOR); acc(BP, 'level', B_LEVEL);

  /** tan(pi x) for x in [0, 0.49]: short sine / cosine polynomials (control-rate filter math). */
  function tanPi(x) {
    const t = M.PI * x, t2 = t * t;
    const s = t * (1 + t2 * (-1 / 6 + t2 * (1 / 120 + t2 * (-1 / 5040 + t2 * (1 / 362880 + t2 * (-1 / 39916800))))));
    const c = 1 + t2 * (-0.5 + t2 * (1 / 24 + t2 * (-1 / 720 + t2 * (1 / 40320 + t2 * (-1 / 3628800 + t2 * (1 / 479001600))))));
    return s / c;
  }
  /** Fast TPT state-variable filter coefficients (same clamps as DSP.svfCoef) into o. */
  function svf(fc, q, sr, o) {
    let x = fc / sr;
    if (!(x > 5 / sr)) x = 5 / sr;
    if (x > 0.49) x = 0.49;
    const g = tanPi(x);
    const k = 1 / (q > 0.025 ? (q < 100 ? q : 100) : 0.025);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1;
    if (!o) o = {};
    o.g = g; o.k = k; o.a1 = a1; o.a2 = a2; o.a3 = g * a2;
    return o;
  }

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
    k60, kTau, TabSel, additiveTable, BaseVoice, svf, svfFast: svf, tanPi, panGains
  });

  return {
    register, get, has, list, keys, fallback, CATALOG,
    makeParams, makeEnv, makeNote, renderNote, renderSequence,
    lib
  };
});
