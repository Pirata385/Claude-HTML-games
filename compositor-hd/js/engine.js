/*
 * Compositor HD — audio engine (HD.Engine).
 *
 * Renders a Song v2 (DESIGN.md §4) offline to stereo Float32 PCM. Voices come from the instrument
 * registry (HD.Instruments, contract §3.7); everything after the voices lives here: voice allocation
 * (poly / mono / legato / drums), channel strips, buses, reverb and delay returns, master chain,
 * loudness make-up + look-ahead limiter, per-track meters and the loop-seam correction.
 *
 * Determinism: processing runs in blocks of BLOCK = 128 samples at absolute positions; chunks (the unit
 * of work between yields) are whole numbers of blocks and only decide WHEN work happens, so sync, async
 * and any _chunkSamples give bit-identical output. Note starts / note-offs / steals happen on the exact
 * sample (the block is sliced). No transcendental Math.* calls: HD.DSP.M only.
 *
 * API (§3.5):
 *   SAMPLE_RATE = 44100, BLOCK = 128, TPB = 96, MAX_VOICES = 64, ROLE_MIX, ROLE_BUS
 *   renderSync(song, opts) -> RenderResult · render(song, opts) -> Promise<RenderResult> (rejects
 *     Error('cancelled')) · tickToSec(song, tick) · secToTick(song, sec) · tickToSample(song, tick, sr)
 *   opts = {instruments, mutes {id:true}, trackOverrides {id:{volumeDb, pan}}, only: id[] (stem),
 *           makeupDb (stems; when given it is also honoured for a full mix), tailSec 3, loopSeam true,
 *           onProgress(f), cancel {cancelled}, sampleRate (tests), _chunkSamples}
 *   RenderResult = {sampleRate, length, durationSec, left, right, peak, rmsDb (loudness of the output),
 *     makeupDb, loopStartSample, loopEndSample, loopSeam {startSample, left, right}|null,
 *     meters {hop: 1024, tracks {id: Uint8Array}} (byte = 255·clamp((dB+60)/60), post-fader RMS),
 *     stem (the `only` ids, or null)}
 *
 * loopSeam: a loop player plays left/right [0, loopEnd) once, then repeats
 *   out[loopStart + k] + (k < seam.length ? seam[k] : 0), k = 0 .. loopEnd - loopStart - 1.
 * The correction is Y - X over [loopStart, loopStart + 6 s) where X re-renders the notes around the loop
 * start as in the linear render and Y renders the loop-end notes moved back by the loop length plus the
 * loop-start notes, both through the whole chain with the mix's make-up and a fresh limiter (§9.4).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./dsp.js'), require('./rng.js'), require('./fx.js'), root);
  } else {
    root.HD = root.HD || {};
    root.HD.Engine = factory(root.HD.DSP, root.HD.RNG, root.HD.FX, root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DSP, RNG, FX, root) {
  'use strict';
  if (!DSP || !DSP.M) throw new Error('Engine: HD.DSP não carregado (carregue dsp.js antes)');
  if (!RNG || !RNG.hashString) throw new Error('Engine: HD.RNG não carregado (carregue rng.js antes)');
  if (!FX || !FX.createEQ) throw new Error('Engine: HD.FX não carregado (carregue fx.js antes)');
  const M = DSP.M;

  const SAMPLE_RATE = 44100, BLOCK = 128, TPB = 96, MAX_VOICES = 64;
  const DEFAULT_CHUNK = 16384, METER_HOP = 1024;
  const SEAM_PRE = 6, SEAM_T = 6, SEAM_HOLD = 20, SEAM_FADE = 0.2;
  const DB_LOG2 = 6.020599913279624;
  const FLUSH = DSP.FLUSH > 0 ? DSP.FLUSH : 1e-20;
  const BUS_IDS = ['drums', 'bass', 'music', 'lead', 'fx'];
  const ROLE_BUS = Object.freeze({ drums: 'drums', perc: 'drums', bass: 'bass', chords: 'music', pad: 'music', arp: 'music',
    lead: 'lead', counter: 'lead', vox: 'lead', fx: 'fx', texture: 'fx' });
  const RING = { 49: 1, 51: 1, 52: 1, 55: 1, 57: 1 };
  const RING_MAX = 3;

  // §9.2 default gain staging, used when a track has no `mix` object at all.
  function hp(f) { return { hpf: f, lpf: 0, low: { f: 120, g: 0 }, mid: { f: 1000, g: 0, q: 1 }, high: { f: 8000, g: 0 } }; }
  const ROLE_MIX = Object.freeze({
    drums: { volumeDb: 0, pan: 0, sends: { reverb: 0.08, delay: 0 }, eq: hp(0) },
    perc: { volumeDb: -8, pan: 0.2, sends: { reverb: 0.08, delay: 0 }, eq: hp(0) },
    bass: { volumeDb: -3, pan: 0, sends: { reverb: 0, delay: 0 }, eq: { hpf: 0, lpf: 5000 } },
    chords: { volumeDb: -7, pan: -0.25, sends: { reverb: 0.2, delay: 0 }, eq: hp(150) },
    pad: { volumeDb: -12, pan: 0, sends: { reverb: 0.35, delay: 0 }, eq: hp(150) },
    arp: { volumeDb: -11, pan: 0.35, sends: { reverb: 0.3, delay: 0 }, eq: hp(160) },
    lead: { volumeDb: -5, pan: 0, sends: { reverb: 0.25, delay: 0 }, eq: hp(150) },
    counter: { volumeDb: -9, pan: -0.3, sends: { reverb: 0.25, delay: 0 }, eq: hp(160) },
    vox: { volumeDb: -8, pan: 0, sends: { reverb: 0.3, delay: 0 }, eq: hp(180) },
    fx: { volumeDb: -10, pan: 0, sends: { reverb: 0.2, delay: 0 }, eq: hp(120) },
    texture: { volumeDb: -18, pan: 0, sends: { reverb: 0, delay: 0 }, eq: hp(200) }
  });

  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function dbToGain(db) { return M.exp2(db / DB_LOG2); }
  function isObj(x) { return !!x && typeof x === 'object'; }

  // ------------------------------------------------------------------------------------------------
  // Time
  // ------------------------------------------------------------------------------------------------
  function songBpm(song) { const b = song ? Number(song.bpm) : NaN; return b > 0 && isFinite(b) ? b : 120; }
  function songTpb(song) { const t = song ? Number(song.ticksPerBeat) : NaN; return t > 0 && isFinite(t) ? t : TPB; }
  function tickToSec(song, tick) { return tick * 60 / (songBpm(song) * songTpb(song)); }
  function secToTick(song, sec) { return sec * songBpm(song) * songTpb(song) / 60; }
  /** The single rounding used for notes, loop points and sections. */
  function tickToSample(song, tick, sr) {
    return Math.round(tick * 60 * (sr > 0 ? sr : SAMPLE_RATE) / (songBpm(song) * songTpb(song)));
  }

  // ------------------------------------------------------------------------------------------------
  // Registry / warnings
  // ------------------------------------------------------------------------------------------------
  function defaultRegistry() {
    if (root && root.HD && root.HD.Instruments) return root.HD.Instruments;
    if (typeof require === 'function') {
      try { return require('./instruments.js'); } catch (e) { return null; }
    }
    return null;
  }
  function warn(P, key, msg) {
    if (P.warned[key]) return;
    P.warned[key] = 1;
    if (typeof console !== 'undefined' && console.warn) console.warn('Engine: ' + msg);
  }

  // ------------------------------------------------------------------------------------------------
  // Automation lanes
  // ------------------------------------------------------------------------------------------------
  const TRACK_PARAMS = { volumeDb: 1, pan: 1, lpf: 1, hpf: 1, 'send.reverb': 1, 'send.delay': 1 };
  const BUS_PARAMS = { lpf: 1, hpf: 1, volumeDb: 1 };
  const MASTER_PARAMS = { volumeDb: 1, hpf: 1 };

  function parseLanes(song, sr) {
    const out = { track: {}, bus: {}, master: {} };
    const list = Array.isArray(song.automation) ? song.automation : [];
    for (let i = 0; i < list.length; i++) {
      const ln = list[i];
      if (!isObj(ln) || typeof ln.target !== 'string' || !Array.isArray(ln.points)) continue;
      let kind, id = '', param;
      const t = ln.target;
      if (t.indexOf('track:') === 0 || t.indexOf('bus:') === 0) {
        kind = t.charAt(0) === 't' ? 'track' : 'bus';
        const rest = t.slice(kind.length + 1), dot = rest.indexOf('.');
        if (dot <= 0) continue;
        id = rest.slice(0, dot); param = rest.slice(dot + 1);
        if (!(kind === 'track' ? TRACK_PARAMS : BUS_PARAMS)[param]) continue;
      } else if (t.indexOf('master.') === 0) {
        kind = 'master'; param = t.slice(7);
        if (!MASTER_PARAMS[param]) continue;
      } else continue;
      const pts = [];
      for (let k = 0; k < ln.points.length; k++) {
        const p = ln.points[k];
        if (!Array.isArray(p) || p.length < 2) continue;
        const tk = Number(p[0]), v = Number(p[1]);
        if (!isFinite(tk) || !isFinite(v)) continue;
        pts.push([tickToSample(song, tk, sr), v, k]);
      }
      if (!pts.length) continue;
      pts.sort(function (a, b) { return a[0] - b[0] || a[2] - b[2]; });
      let exp = ln.curve === 'exp';
      for (let k = 0; k < pts.length; k++) if (!(pts[k][1] > 0)) exp = false;
      const lane = { pos: new Float64Array(pts.length), val: new Float64Array(pts.length), exp: exp };
      for (let k = 0; k < pts.length; k++) { lane.pos[k] = pts[k][0]; lane.val[k] = exp ? M.log2(pts[k][1]) : pts[k][1]; }
      if (kind === 'master') out.master[param] = lane;
      else { const tbl = out[kind]; (tbl[id] || (tbl[id] = {}))[param] = lane; }
    }
    return out;
  }
  function laneAt(lane, p) {
    const pos = lane.pos, val = lane.val, n = pos.length;
    let v;
    if (p <= pos[0]) v = val[0];
    else if (p >= pos[n - 1]) v = val[n - 1];
    else {
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pos[m] <= p) lo = m; else hi = m; }
      const span = pos[hi] - pos[lo];
      v = span > 0 ? val[lo] + (val[hi] - val[lo]) * (p - pos[lo]) / span : val[hi];
    }
    return lane.exp ? M.exp2(v) : v;
  }

  // ------------------------------------------------------------------------------------------------
  // Preparation (immutable, shared by the main render and the seam windows)
  // ------------------------------------------------------------------------------------------------
  function sanitizeNotes(song, tr, sr, totalTicks) {
    const src = Array.isArray(tr.notes) ? tr.notes : [];
    const out = [];
    for (let i = 0; i < src.length; i++) {
      const n = src[i];
      if (!isObj(n)) continue;
      const tick = Number(n.tick), dur = Number(n.dur);
      let midi = Number(n.midi);
      if (!isFinite(tick) || !isFinite(dur) || !isFinite(midi)) continue;
      if (tick < 0 || !(dur > 0) || tick >= totalTicks) continue;
      midi = Math.round(midi);
      if (midi < 0 || midi > 127) continue;
      let vel = n.vel === undefined ? 0.8 : Number(n.vel);
      if (!(vel > 0)) continue;
      if (vel > 1) vel = 1;
      const endT = Math.min(tick + dur, totalTicks);
      const start = tickToSample(song, tick, sr);
      const gate = Math.max(1, tickToSample(song, endT, sr) - start);
      out.push({
        start: start, gate: gate, midi: midi, vel: vel, index: i,
        glide: !!n.glide, accent: !!n.accent, pm: !!n.pm, dead: !!n.dead,
        bend: num(n.bend, 0), vib: clamp(num(n.vib, 0), 0, 1),
        vowel: typeof n.vowel === 'number' && isFinite(n.vowel) ? clamp(Math.round(n.vowel), 0, 4) : 0,
        piece: midi
      });
    }
    out.sort(function (a, b) { return a.start - b.start || a.index - b.index; });
    return out;
  }

  function dedupe(list, mode, keepLow) {
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      let dup = -1;
      for (let k = out.length - 1; k >= 0 && out[k].start === e.start; k--) {
        const o = out[k];
        if (mode === 'mono' || mode === 'legato' || (mode === 'drums' ? o.piece === e.piece : o.midi === e.midi)) { dup = k; break; }
      }
      if (dup < 0) { out.push(e); continue; }
      const o = out[dup];
      if (mode === 'mono' || mode === 'legato') { if (keepLow ? e.midi < o.midi : e.midi > o.midi) out[dup] = e; }
      else if (e.vel > o.vel) out[dup] = e;
    }
    return out;
  }

  function makeParams(def, src) {
    const out = {};
    const p = isObj(def.params) ? def.params : {};
    const s = isObj(src) ? src : {};
    const names = Object.keys(p);
    for (let i = 0; i < names.length; i++) {
      const spec = p[names[i]];
      if (!isObj(spec)) continue;
      let v = s[names[i]];
      if (typeof v !== 'number' || !isFinite(v)) v = spec.def;
      if (typeof spec.min === 'number' && v < spec.min) v = spec.min;
      if (typeof spec.max === 'number' && v > spec.max) v = spec.max;
      out[names[i]] = v;
    }
    return out;
  }

  function sanitizeMix(mix, override) {
    const m = isObj(mix) ? mix : {};
    const o = isObj(override) ? override : {};
    const sends = isObj(m.sends) ? m.sends : {};
    const vSong = clamp(num(m.volumeDb, 0), -120, 24), pSong = clamp(num(m.pan, 0), -1, 1);
    return {
      volSong: vSong, panSong: pSong,
      volumeDb: clamp(num(o.volumeDb, vSong), -120, 24),
      pan: clamp(num(o.pan, pSong), -1, 1),
      width: clamp(num(m.width, 1), 0, 1.5),
      sendRev: clamp(num(sends.reverb, 0), 0, 1),
      sendDel: clamp(num(sends.delay, 0), 0, 1),
      eq: isObj(m.eq) ? m.eq : null,
      drive: isObj(m.drive) && num(m.drive.drive, 0) > 0 && num(m.drive.mix, 1) > 0 ? m.drive : null,
      comp: isObj(m.comp) ? m.comp : null,
      duck: isObj(m.duck) && num(m.duck.depth, 0) > 0 ? m.duck : null
    };
  }

  function prepare(song, opts, fnName) {
    if (!isObj(song)) throw new Error('Engine.' + fnName + ': música inválida');
    opts = isObj(opts) ? opts : {};
    const sr = clamp(Math.round(num(opts.sampleRate, SAMPLE_RATE)), 8000, 192000);
    const bpm = songBpm(song);
    const tracksIn = Array.isArray(song.tracks) ? song.tracks : [];
    let totalTicks = num(song.totalTicks, 0);
    if (!(totalTicks > 0)) {
      totalTicks = 0;
      for (let t = 0; t < tracksIn.length; t++) {
        const ns = isObj(tracksIn[t]) && Array.isArray(tracksIn[t].notes) ? tracksIn[t].notes : [];
        for (let i = 0; i < ns.length; i++) if (isObj(ns[i]) && isFinite(ns[i].tick + ns[i].dur)) totalTicks = Math.max(totalTicks, ns[i].tick + ns[i].dur);
      }
    }
    const songSamples = tickToSample(song, totalTicks, sr);
    const tailSec = clamp(num(opts.tailSec, 3), 0, 60);
    const length = Math.max(1, songSamples + Math.round(tailSec * sr));
    const P = {
      song: song, sr: sr, bpm: bpm, beatSec: 60 / bpm, totalTicks: totalTicks, length: length, warned: {},
      tracks: [], lanes: parseLanes(song, sr), trigCache: {}, chunk: DEFAULT_CHUNK,
      only: Array.isArray(opts.only) ? opts.only.map(String) : null,
      makeupFixed: typeof opts.makeupDb === 'number' && isFinite(opts.makeupDb) ? clamp(opts.makeupDb, -24, 24) : null,
      loopStart: null, loopEnd: null
    };
    P.stem = P.only !== null;
    const reqChunk = num(opts._chunkSamples, 0);
    if (reqChunk > 0) P.chunk = Math.max(BLOCK, Math.round(reqChunk / BLOCK) * BLOCK);

    const reg = opts.instruments || defaultRegistry();
    const mutes = isObj(opts.mutes) ? opts.mutes : {};
    const overrides = isObj(opts.trackOverrides) ? opts.trackOverrides : {};
    const seedStr = song.seed !== undefined && song.seed !== null ? String(song.seed) : '';
    const glideDefault = 60;
    const usedIds = {};
    for (let t = 0; t < tracksIn.length; t++) {
      const tr = tracksIn[t];
      if (!isObj(tr)) continue;
      let id = tr.id !== undefined && tr.id !== null ? String(tr.id) : 'track' + t;
      if (usedIds[id]) id = id + '#' + t;
      usedIds[id] = 1;
      const role = typeof tr.role === 'string' ? tr.role : 'lead';
      const allNotes = sanitizeNotes(song, tr, sr, totalTicks);
      const info = { id: id, role: role, index: t, allNotes: allNotes, render: false };
      P.tracks.push(info);
      info.render = !mutes[id] && (P.only === null || P.only.indexOf(id) >= 0);
      if (!info.render) continue;
      if (!reg || typeof reg.get !== 'function') throw new Error('Engine.' + fnName + ': registro de instrumentos ausente (opts.instruments)');
      let def = typeof tr.instrument === 'string' ? reg.get(tr.instrument) : null;
      if (!def) {
        const fb = typeof reg.fallback === 'function' ? reg.fallback(role) : null;
        def = typeof fb === 'string' ? reg.get(fb) : (isObj(fb) && typeof fb.createVoice === 'function' ? fb : null);
        warn(P, 'inst:' + tr.instrument + ':' + role, 'instrumento desconhecido "' + tr.instrument + '" na faixa "' + id + '"; usando ' +
          (def ? '"' + def.key + '"' : 'nada (faixa ignorada)'));
        if (!def) { info.render = false; continue; }
      }
      const drums = def.kind === 'drums';
      const mode = drums ? 'drums' : (def.voiceMode === 'mono' || def.voiceMode === 'legato' ? def.voiceMode : 'poly');
      const params = makeParams(def, tr.params);
      const trackSeed = RNG.hashString(seedStr + '::' + (tr.id !== undefined ? String(tr.id) : id))[0] >>> 0;
      const glideMs = num(params.glideMs, num(isObj(tr.params) ? tr.params.glideMs : undefined, glideDefault));
      const keepLow = role === 'bass' || def.family === 'bass';
      let notes = allNotes;
      if (drums && isObj(def.pieces)) {
        notes = allNotes.map(function (e) {
          const pc = def.pieces[e.midi];
          return pc !== undefined ? Object.assign({}, e, { piece: 'p:' + pc }) : e;
        });
      }
      notes = dedupe(notes, mode, keepLow);
      if (mode === 'mono' || mode === 'legato') {
        // voice chains as the runtime builds them (startNote): a note joins the sounding voice when that
        // voice is still in gate (touching counts) and the mode is legato or the note glides. The seam
        // windows pre-roll a whole chain so a long legato line keeps its exact voice state.
        let head = -1, off = -1, pm = null;
        for (let i = 0; i < notes.length; i++) {
          const e = notes[i] = Object.assign({}, notes[i]);
          if (!(head >= 0 && off >= e.start && (mode === 'legato' || e.glide))) head = i;
          e.head = head; e.prevMidi = pm;
          pm = e.midi; off = e.start + e.gate;
        }
      }
      let choke = null;
      if (Array.isArray(def.choke) && def.choke.length) {
        const groups = Array.isArray(def.choke[0]) && Array.isArray(def.choke[0][0]) ? def.choke : [def.choke];
        choke = [];
        for (let g = 0; g < groups.length; g++) {
          const grp = groups[g];
          if (!Array.isArray(grp) || !Array.isArray(grp[0]) || !Array.isArray(grp[1])) continue;
          const c = {}, k = {};
          grp[0].forEach(function (x) { c[x] = 1; });
          grp[1].forEach(function (x) { k[x] = 1; });
          choke.push({ closers: c, choked: k });
        }
        if (!choke.length) choke = null;
      }
      const mix = sanitizeMix(isObj(tr.mix) ? tr.mix : ROLE_MIX[role], overrides[id]);
      let bus = typeof tr.bus === 'string' && BUS_IDS.indexOf(tr.bus) >= 0 ? tr.bus : (ROLE_BUS[role] || 'music');
      Object.assign(info, {
        def: def, mode: mode, drums: drums, params: params, trackSeed: trackSeed, notes: notes,
        glideSamples: Math.max(0, Math.round(glideMs * 0.001 * sr)), choke: choke, mix: mix, bus: BUS_IDS.indexOf(bus),
        maxVoices: Math.max(1, Math.round(num(def.maxVoices, drums ? 16 : 8))),
        tailSec: clamp(num(def.tailSec, 1), 0, 30),
        lanes: P.lanes.track[id] || P.lanes.track[String(tr.id)] || null
      });
    }

    // buses, returns, master
    const busesIn = isObj(song.buses) ? song.buses : {};
    P.buses = BUS_IDS.map(function (id) {
      const b = isObj(busesIn[id]) ? busesIn[id] : {};
      return {
        id: id, volumeDb: clamp(num(b.volumeDb, 0), -120, 24), eq: isObj(b.eq) ? b.eq : null,
        comp: isObj(b.comp) ? b.comp : null,
        drive: isObj(b.drive) && num(b.drive.drive, 0) > 0 && num(b.drive.mix, 1) > 0 ? b.drive : null,
        duck: isObj(b.duck) && num(b.duck.depth, 0) > 0 ? b.duck : null,
        lanes: P.lanes.bus[id] || null
      };
    });
    const fx = isObj(song.fx) ? song.fx : {};
    P.reverb = isObj(fx.reverb) ? fx.reverb : null;
    P.delay = isObj(fx.delay) ? fx.delay : null;
    const ms = isObj(song.master) ? song.master : {};
    P.master = {
      eq: isObj(ms.eq) ? { low: ms.eq.low, high: ms.eq.high } : null,
      glue: isObj(ms.glue) ? ms.glue : null,
      tape: isObj(ms.tape) && num(ms.tape.drive, 0) > 0 ? { type: 'tape', drive: clamp(ms.tape.drive, 0, 1), mix: 1 } : null,
      lofi: isObj(ms.lofi) && num(ms.lofi.amount, 0) > 0 ? ms.lofi : null,
      width: clamp(num(ms.width, 1), 0, 2),
      targetRmsDb: clamp(num(ms.targetRmsDb, -10), -40, 0),
      ceilingDb: clamp(num(ms.ceilingDb, -1), -24, 0),
      lanes: P.lanes.master
    };
    // loop
    const lp = song.loop;
    if (isObj(lp) && isFinite(lp.startTick) && isFinite(lp.endTick) && lp.endTick > lp.startTick) {
      const ls = clamp(tickToSample(song, lp.startTick, sr), 0, length), le = clamp(tickToSample(song, lp.endTick, sr), 0, length);
      if (le > ls) { P.loopStart = ls; P.loopEnd = le; }
    }
    return P;
  }

  /** Sorted unique trigger samples of `notes` (GM numbers) on track `source`, from the Song (mutes ignored). */
  function triggersFor(P, duck) {
    const src = typeof duck.source === 'string' ? duck.source : 'drums';
    const gm = Array.isArray(duck.notes) && duck.notes.length ? duck.notes : [35, 36];
    const key = src + '|' + gm.join(',');
    if (P.trigCache[key]) return P.trigCache[key];
    const set = {};
    for (let i = 0; i < gm.length; i++) set[Math.round(gm[i])] = 1;
    let info = null;
    for (let t = 0; t < P.tracks.length; t++) if (P.tracks[t].id === src) { info = P.tracks[t]; break; }
    const list = [];
    if (info) {
      const ns = info.allNotes;
      for (let i = 0; i < ns.length; i++) if (set[ns[i].midi] && (!list.length || list[list.length - 1] !== ns[i].start)) list.push(ns[i].start);
    }
    const arr = Int32Array.from(list);
    P.trigCache[key] = arr;
    return arr;
  }

  // Seam windows: sel = [{s0, s1, shift, heldMin, heldFloor}]; a note is taken when its start is in
  // [s0, s1), or (heldMin !== null) when it is still gated at s0 and starts in [heldMin, s0). A note gated
  // at s0 that started earlier, in [heldFloor, heldMin), is taken as a "pre-roll" note: only its voice is
  // fast-forwarded to the window start (no strip work), so long notes (pads, textures) keep their exact
  // voice state at the seam. On mono/legato tracks the voice sounding at s0 is the chain of the last note
  // started before s0: its earlier links are pre-rolled too. Taken notes move by -shift. Returns copies.
  function selectEvents(list, sel, mono) {
    const out = [];
    const take = function (e, s, pre) { out.push(Object.assign({}, e, { start: e.start - s.shift, preroll: pre })); };
    for (let r = 0; r < sel.length; r++) {
      const s = sel[r];
      if (mono && s.heldMin !== null) {
        let j = -1, lo = 0, hi = list.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].start < s.s0) lo = mid + 1; else hi = mid; }
        j = lo - 1;
        // the chain of the last note before s0, when it still sounds at s0 or the note at s0 joins it
        if (j >= 0 && (list[j].start + list[j].gate > s.s0 || (lo < list.length && list[lo].head <= j))) {
          for (let i = list[j].head; i <= j; i++) {
            const e = list[i];
            if (e.start < s.heldFloor) continue;
            take(e, s, !(i === j && e.start >= s.heldMin && e.start + e.gate > s.s0));
          }
        }
        for (let i = lo; i < list.length && list[i].start < s.s1; i++) take(list[i], s, false);
        continue;
      }
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.start >= s.s0 && e.start < s.s1) take(e, s, false);
        else if (s.heldMin !== null && e.start < s.s0 && e.start + e.gate > s.s0) {
          if (e.start >= s.heldMin) take(e, s, false);
          else if (e.start >= s.heldFloor) take(e, s, true);
        }
      }
    }
    out.sort(function (a, b) { return a.start - b.start || a.index - b.index; });
    return out;
  }
  function selectTriggers(arr, sel) {
    if (!sel) return arr;
    const out = [];
    for (let r = 0; r < sel.length; r++) {
      const s = sel[r];
      for (let i = 0; i < arr.length; i++) if (arr[i] >= s.s0 && arr[i] < s.s1) out.push(arr[i] - s.shift);
    }
    out.sort(function (a, b) { return a - b; });
    const u = [];
    for (let i = 0; i < out.length; i++) if (!u.length || u[u.length - 1] !== out[i]) u.push(out[i]);
    return Int32Array.from(u);
  }

  // ------------------------------------------------------------------------------------------------
  // Smoothed (per block, 5 ms) automatable parameter
  // ------------------------------------------------------------------------------------------------
  // Lane values are absolute (they replace the stored value, as the composer writes them); `add` carries
  // a mixer override as a delta on top of the lane (override - song value), so the fader keeps working.
  function Param(lane, base, add) {
    this.lane = lane; this.base = base; this.add = add || 0;
    this.a = 0; this.b = 0; this.init = false;
  }
  Param.prototype.target = function (p) {
    return this.lane ? laneAt(this.lane, p) + this.add : this.base;
  };
  Param.prototype.step = function (p, k) {     // previous end becomes start; returns end value
    const t = this.target(p);
    if (!this.init) { this.init = true; this.a = t; this.b = t; return t; }
    this.a = this.b;
    this.b = this.lane ? this.b + (t - this.b) * k : t;
    return this.b;
  };

  // ------------------------------------------------------------------------------------------------
  // Renderer: pass 1 (voices -> strips -> buses -> returns -> master -> pre-limiter buffer) and
  // pass 2 (make-up gain + limiter, or stem gain + clamp).
  // win (seam windows): {sel, s1, map: {before, shift}|null}
  // ------------------------------------------------------------------------------------------------
  function createRenderer(P, win, isMain) {
    const sr = P.sr, song = P.song;
    const sel = win ? win.sel : null;
    const killS = Math.max(1, Math.round(0.003 * sr));
    const kSmooth = 1 - M.exp(-BLOCK / (0.005 * sr));
    const period = P.loopStart !== null && P.loopEnd - P.loopStart >= sr ? P.loopEnd - P.loopStart : 0;
    const stem = P.stem;
    const nT = P.tracks.length;

    // --- duckers: one per distinct configuration, computed once per block and shared
    const duckers = {};
    function sharedDuck(cfg) {
      const key = [cfg.source, Array.isArray(cfg.notes) ? cfg.notes.join(',') : '', cfg.depth, cfg.attackMs, cfg.holdMs, cfg.releaseBeats].join('|');
      if (duckers[key]) return duckers[key];
      const d = { fx: FX.createDucker(cfg, selectTriggers(triggersFor(P, cfg), sel), sr, P.bpm), G: new Float64Array(BLOCK), at: -1, on: false };
      duckers[key] = d;
      return d;
    }
    function duckGains(d, pos, n) {
      if (d.at !== pos) { d.at = pos; d.on = d.fx.fill(d.G, n, pos); }
      return d.on ? d.G : null;
    }
    function applyDuck(d, L, R, n, pos) {
      const G = duckGains(d, pos, n);
      if (G) for (let i = 0; i < n; i++) { const g = G[i]; L[i] *= g; R[i] *= g; }
    }

    // --- tracks
    const TR = [];
    let firstEvent = Infinity;
    for (let t = 0; t < nT; t++) {
      const info = P.tracks[t];
      if (!info.render) continue;
      // own event objects per window (the main render may annotate the prepared ones)
      const mono = info.mode === 'mono' || info.mode === 'legato';
      const evs = sel ? selectEvents(info.notes, sel, mono) : info.notes;
      // NoteEvents (§3.7); a window's first note glides from its predecessor in the song
      let prevMidi = null;
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        if (i === 0 && mono && e.prevMidi !== undefined) prevMidi = e.prevMidi;
        const glide = mono && e.glide && prevMidi !== null;
        e.note = {
          midi: e.midi, vel: e.vel, gate: e.gate, index: e.index, seed: DSP.hash32(info.trackSeed, e.index, 0),
          glideFrom: glide ? prevMidi : null, glideSamples: glide ? info.glideSamples : 0,
          accent: e.accent, pm: e.pm, dead: e.dead, bend: e.bend, vib: e.vib, vowel: e.vowel
        };
        prevMidi = e.midi;
      }
      let pre = null;
      if (sel) {
        for (let i = 0; i < evs.length; i++) if (evs[i].preroll) (pre || (pre = [])).push(evs[i]);
        if (pre) { let w = 0; for (let i = 0; i < evs.length; i++) if (!evs[i].preroll) evs[w++] = evs[i]; evs.length = w; }
      }
      if (evs.length && evs[0].start < firstEvent) firstEvent = evs[0].start;
      const env = { sr: sr, invSr: 1 / sr, block: BLOCK, bpm: P.bpm, beatSec: P.beatSec, params: info.params,
        trackSeed: info.trackSeed, shared: {} };
      const insert = typeof info.def.createInsert === 'function' ? info.def.createInsert(env) : null;
      const mix = info.mix, lanes = info.lanes || {};
      const eq = (mix.eq || lanes.lpf || lanes.hpf) ? FX.createEQ(mix.eq || {}, sr, { hpf: !!lanes.hpf, lpf: !!lanes.lpf }) : null;
      TR.push({
        info: info, id: info.id, def: info.def, env: env, mode: info.mode, events: evs, evi: 0, slots: [], live: 0,
        maxVoices: info.mode === 'poly' || info.mode === 'drums' ? info.maxVoices : 1, choke: info.choke,
        insert: insert, preroll: pre,
        idleAfter: Math.max(Math.round(0.05 * sr), Math.round(num(insert ? insert.tailSec : 0, 0) * sr)),
        eq: eq && eq.active ? eq : null,
        drive: mix.drive ? FX.createSaturator(mix.drive, sr) : null,
        comp: mix.comp ? FX.createCompressor(mix.comp, sr) : null,
        duck: mix.duck ? sharedDuck(mix.duck) : null,
        vol: new Param(lanes.volumeDb || null, mix.volumeDb, mix.volumeDb - mix.volSong),
        pan: new Param(lanes.pan || null, mix.pan, mix.pan - mix.panSong),
        lpf: lanes.lpf ? new Param(lanes.lpf, 0, false) : null,
        hpf: lanes.hpf ? new Param(lanes.hpf, 0, false) : null,
        sRev: new Param(lanes['send.reverb'] || null, mix.sendRev, false),
        sDel: new Param(lanes['send.delay'] || null, mix.sendDel, false),
        width: mix.width, bus: info.bus,
        L: new Float64Array(BLOCK), R: new Float64Array(BLOCK),
        idle: true, silent: 0, started: false, gl: 1, gr: 1, mAcc: 0,
        meter: isMain ? new Uint8Array(Math.ceil(P.length / METER_HOP)) : null
      });
    }

    // --- span
    let base = 0, end = P.length;
    if (win) {
      let b = sel[0].s0;
      if (firstEvent < b) b = firstEvent;
      base = Math.max(0, Math.floor(b / BLOCK) * BLOCK);
      end = Math.max(base + 1, Math.min(win.s1, P.length));
    }
    const span = end - base;
    const map = win && win.map ? win.map : null;
    const state = { pos: base, pos2: base, voiceCount: 0, peak: 0, pass1Done: false, pass2Done: false };
    // pre-roll notes: run their voices alone (same note logic as the render, output discarded) from the
    // first one's block up to the window start; links that start at or after it stay normal events
    if (win) {
      for (let t = 0; t < TR.length; t++) {
        const T = TR[t];
        if (!T.preroll) continue;
        const normal = T.events;
        T.events = T.preroll; T.evi = 0;
        for (let p = Math.floor(T.preroll[0].start / BLOCK) * BLOCK; p < base; p += BLOCK) {
          T.L.fill(0); T.R.fill(0);
          runVoices(T, p, Math.min(BLOCK, base - p));
        }
        const rest = T.evi < T.events.length ? T.events.slice(T.evi) : null;
        T.events = rest ? rest.concat(normal) : normal; T.evi = 0;
        T.preroll = null;
        if (T.slots.length) T.idle = false;
      }
    }
    function autoPos(p) { return map && p < map.before ? p + map.shift : p; }

    // --- buses
    const BS = P.buses.map(function (b) {
      const ln = b.lanes || {};
      const eq = (b.eq || ln.lpf || ln.hpf) ? FX.createEQ(b.eq || {}, sr, { hpf: !!ln.hpf, lpf: !!ln.lpf }) : null;
      return {
        id: b.id, L: new Float64Array(BLOCK), R: new Float64Array(BLOCK), used: false, idle: true, silent: 0,
        eq: eq && eq.active ? eq : null,
        comp: b.comp ? FX.createCompressor(b.comp, sr) : null,
        drive: b.drive ? FX.createSaturator(b.drive, sr) : null,
        duck: b.duck ? sharedDuck(b.duck) : null,
        vol: new Param(ln.volumeDb || null, b.volumeDb, 0),
        lpf: ln.lpf ? new Param(ln.lpf, 0, false) : null,
        hpf: ln.hpf ? new Param(ln.hpf, 0, false) : null,
        started: false, gB: 1
      };
    });

    // --- returns
    function makeReturn(cfg, kind) {
      if (!cfg) return null;
      let any = false;
      for (let i = 0; i < TR.length; i++) {
        const T = TR[i];
        if (kind === 'rev' ? (T.sRev.base > 0 || T.sRev.lane) : (T.sDel.base > 0 || T.sDel.lane)) any = true;
      }
      if (!any) return null;
      const r = {
        fx: kind === 'rev' ? FX.createReverb(cfg, sr, { period: period }) : FX.createDelay(cfg, sr, P.bpm),
        gain: dbToGain(clamp(num(cfg.returnDb, 0), -60, 12)),
        duck: kind === 'rev' && isObj(cfg.duck) && num(cfg.duck.depth, 0) > 0 ? sharedDuck(cfg.duck) : null,
        L: new Float64Array(BLOCK), R: new Float64Array(BLOCK), idle: true, quiet: 0, used: false, isRev: kind === 'rev'
      };
      return r;
    }
    const REV = makeReturn(P.reverb, 'rev'), DEL = makeReturn(P.delay, 'del');

    // --- master
    const MS = P.master, mln = MS.lanes || {};
    const master = {
      L: new Float64Array(BLOCK), R: new Float64Array(BLOCK),
      hpf: mln.hpf ? FX.createEQ({}, sr, { hpf: true }) : null,
      hpfP: mln.hpf ? new Param(mln.hpf, 0, false) : null,
      eq: MS.eq ? FX.createEQ(MS.eq, sr) : null,
      glue: !stem && MS.glue ? FX.createCompressor(MS.glue, sr) : null,
      tape: MS.tape ? FX.createSaturator(MS.tape, sr) : null,
      lofi: MS.lofi ? FX.createLofi(MS.lofi, sr, { period: period }) : null,
      width: MS.width,
      vol: new Param(mln.volumeDb || null, 0, 0), started: false, gB: 1
    };
    if (master.eq && !master.eq.active) master.eq = null;

    const outL = new Float32Array(span), outR = new Float32Array(span);
    const loud1 = isMain ? FX.createLoudness(sr) : null;
    let limiter = null, loud2 = null, stemGain = 1;

    // ---------------------------------------------------------------- voices
    function killSlot(T, sl) {
      if (sl.killed) return;
      sl.killed = true; sl.voice.kill(killS);
      T.live--; state.voiceCount--;
    }
    function stealFrom(T) {
      let best = null;
      for (let k = 0; k < T.slots.length; k++) {
        const s = T.slots[k];
        if (s.killed) continue;
        if (!best || (s.released && !best.released) || (s.released === best.released && s.start < best.start)) best = s;
      }
      if (best) killSlot(T, best);
      return best !== null;
    }
    function stealGlobal() {
      let best = null, bt = null;
      for (let t = 0; t < TR.length; t++) {
        const T = TR[t];
        for (let k = 0; k < T.slots.length; k++) {
          const s = T.slots[k];
          if (s.killed) continue;
          if (!best || (s.released && !best.released) || (s.released === best.released && s.start < best.start)) { best = s; bt = T; }
        }
      }
      if (best) killSlot(bt, best);
      return best !== null;
    }
    function startNote(T, e, abs) {
      const slots = T.slots;
      if (T.mode === 'drums') {
        if (T.choke) {
          for (let c = 0; c < T.choke.length; c++) {
            const ch = T.choke[c];
            if (!ch.closers[e.midi]) continue;
            for (let k = 0; k < slots.length; k++) if (!slots[k].killed && ch.choked[slots[k].midi]) killSlot(T, slots[k]);
          }
        }
        if (RING[e.midi]) {
          let cnt = 0;
          for (let k = 0; k < slots.length; k++) if (!slots[k].killed && slots[k].piece === e.piece) cnt++;
          for (let k = 0; k < slots.length && cnt >= RING_MAX; k++) if (!slots[k].killed && slots[k].piece === e.piece) { killSlot(T, slots[k]); cnt--; }
        } else {
          for (let k = 0; k < slots.length; k++) if (!slots[k].killed && slots[k].piece === e.piece) killSlot(T, slots[k]);
        }
      } else if (T.mode === 'mono' || T.mode === 'legato') {
        let prev = null;
        for (let k = slots.length - 1; k >= 0; k--) if (!slots[k].killed) { prev = slots[k]; break; }
        const inGate = prev !== null && !prev.released && prev.offAt >= abs;   // touching counts
        if (inGate && (T.mode === 'legato' || e.glide)) {
          for (let k = 0; k < slots.length; k++) if (slots[k] !== prev && !slots[k].killed) killSlot(T, slots[k]);
          prev.voice.legato(e.note);
          prev.midi = e.midi; prev.offAt = abs + e.gate; prev.released = false;
          return;
        }
        for (let k = 0; k < slots.length; k++) if (!slots[k].killed) killSlot(T, slots[k]);
      } else {
        for (let k = 0; k < slots.length; k++) {
          const s = slots[k];
          if (!s.killed && !s.released && s.midi === e.midi && s.offAt > abs) { s.released = true; s.voice.noteOff(); }
        }
      }
      while (T.live >= T.maxVoices && stealFrom(T)) { /* steal */ }
      while (state.voiceCount >= MAX_VOICES && stealGlobal()) { /* steal */ }
      const v = T.def.createVoice(T.env);
      v.start(e.note);
      slots.push({ voice: v, midi: e.midi, piece: e.piece, start: abs, offAt: abs + e.gate, released: false, killed: false });
      T.live++; state.voiceCount++;
    }
    function runVoices(T, pos, n) {
      const L = T.L, R = T.R, slots = T.slots, ev = T.events, end = pos + n;
      let cur = 0;
      for (;;) {
        let nb = n;
        if (T.evi < ev.length) { const s = ev[T.evi].start - pos; if (s < nb) nb = s; }
        for (let k = 0; k < slots.length; k++) {
          const s = slots[k];
          if (!s.released && s.offAt < end) { const o = s.offAt - pos; if (o < nb) nb = o; }
        }
        if (nb > cur) {
          const len = nb - cur;
          let w = 0;
          for (let k = 0; k < slots.length; k++) {
            const s = slots[k];
            if (s.voice.process(L, R, cur, len)) slots[w++] = s;
            else if (!s.killed) { T.live--; state.voiceCount--; }
          }
          slots.length = w;
          cur = nb;
        }
        if (cur >= n) break;
        const abs = pos + cur;
        while (T.evi < ev.length && ev[T.evi].start <= abs) startNote(T, ev[T.evi++], abs);
        for (let k = 0; k < slots.length; k++) {
          const s = slots[k];
          if (!s.released && s.offAt <= abs) { s.released = true; if (!s.killed) s.voice.noteOff(); }
        }
      }
    }

    // ---------------------------------------------------------------- strips
    function trackBlock(T, pos, n) {
      if (T.idle) {
        if (T.evi < T.events.length && T.events[T.evi].start < pos + n) { T.idle = false; T.silent = 0; }
        else return false;
      }
      const L = T.L, R = T.R;
      L.fill(0); R.fill(0);
      runVoices(T, pos, n);
      if (T.insert) T.insert.process(L, R, n);
      const ap = autoPos(pos);
      if (T.eq) {
        if (T.lpf) T.eq.setLpf(T.lpf.step(ap, kSmooth));
        if (T.hpf) T.eq.setHpf(T.hpf.step(ap, kSmooth));
        T.eq.process(L, R, n);
      }
      if (T.drive) T.drive.process(L, R, n, pos);
      if (T.comp) T.comp.process(L, R, n);
      if (T.duck) applyDuck(T.duck, L, R, n, pos);
      // fader + pan (balance law) smoothed per block and linear inside it, width (M/S), bus sum,
      // post-fader sends and meter energy in one pass
      const vdb = T.vol.step(ap, kSmooth), pn = T.pan.step(ap, kSmooth);
      const g = dbToGain(vdb);
      const gl = g * (pn > 0 ? M.cos(pn * M.PI * 0.5) : 1), gr = g * (pn < 0 ? M.cos(-pn * M.PI * 0.5) : 1);
      if (!T.started) { T.started = true; T.gl = gl; T.gr = gr; }
      const glA = T.gl, grA = T.gr, dgl = (gl - glA) / n, dgr = (gr - grA) / n;
      T.gl = gl; T.gr = gr;
      let rA = 0, rB = 0, dA = 0, dB = 0;
      if (REV) { T.sRev.step(ap, kSmooth); rA = T.sRev.a; rB = T.sRev.b; }
      if (DEL) { T.sDel.step(ap, kSmooth); dA = T.sDel.a; dB = T.sDel.b; }
      const hasR = rA !== 0 || rB !== 0, hasD = dA !== 0 || dB !== 0;
      const drv = (rB - rA) / n, ddl = (dB - dA) / n;
      const B = BS[T.bus], bL = B.L, bR = B.R;
      const rl = hasR ? REV.L : bL, rr = hasR ? REV.R : bR, dl = hasD ? DEL.L : bL, dr = hasD ? DEL.R : bR;
      const doW = T.width !== 1, hw = 0.5 * T.width;
      let e = 0;
      if (dgl === 0 && dgr === 0 && drv === 0 && ddl === 0 && !doW) {
        for (let i = 0; i < n; i++) {
          const l = L[i] * gl, r = R[i] * gr;
          bL[i] += l; bR[i] += r;
          e += l * l + r * r;
          if (hasR) { rl[i] += l * rB; rr[i] += r * rB; }
          if (hasD) { dl[i] += l * dB; dr[i] += r * dB; }
        }
      } else for (let i = 0; i < n; i++) {
        const k = i + 1;
        let l = L[i] * (glA + dgl * k), r = R[i] * (grA + dgr * k);
        if (doW) { const m = 0.5 * (l + r), sd = hw * (l - r); l = m + sd; r = m - sd; }
        bL[i] += l; bR[i] += r;
        e += l * l + r * r;
        if (hasR) { const sv = rA + drv * k; rl[i] += l * sv; rr[i] += r * sv; }
        if (hasD) { const sv = dA + ddl * k; dl[i] += l * sv; dr[i] += r * sv; }
      }
      B.used = true;
      if (hasR) REV.used = true;
      if (hasD) DEL.used = true;
      T.mAcc += e;
      // idle detection: no voice, nothing pending in this block and an exactly silent output
      if (T.slots.length === 0 && e === 0 && !(T.evi < T.events.length && T.events[T.evi].start < pos + n)) {
        T.silent += n;
        if (T.silent >= T.idleAfter) {
          T.idle = true;
          if (T.eq) T.eq.reset();
          if (T.drive) T.drive.reset();
          if (T.comp) T.comp.reset();
        }
      } else T.silent = 0;
      return true;
    }
    // ---------------------------------------------------------------- buses / returns / master
    function busBlock(B, pos, n, mL, mR) {
      if (!B.used) {
        if (B.idle) return;
        B.L.fill(0); B.R.fill(0);
      } else B.idle = false;
      const L = B.L, R = B.R, ap = autoPos(pos);
      if (B.eq) {
        if (B.lpf) B.eq.setLpf(B.lpf.step(ap, kSmooth));
        if (B.hpf) B.eq.setHpf(B.hpf.step(ap, kSmooth));
        B.eq.process(L, R, n);
      }
      if (B.comp) B.comp.process(L, R, n);
      if (B.drive) B.drive.process(L, R, n, pos);
      if (B.duck) applyDuck(B.duck, L, R, n, pos);
      const g = dbToGain(B.vol.step(ap, kSmooth));
      if (!B.started) { B.started = true; B.gB = g; }
      const gA = B.gB; B.gB = g;
      let e = 0;
      if (gA === g) {
        for (let i = 0; i < n; i++) { const l = L[i] * g, r = R[i] * g; mL[i] += l; mR[i] += r; e += l * l + r * r; }
      } else {
        const d = (g - gA) / n;
        for (let i = 0; i < n; i++) { const gi = gA + d * (i + 1), l = L[i] * gi, r = R[i] * gi; mL[i] += l; mR[i] += r; e += l * l + r * r; }
      }
      if (!B.used && e === 0) {
        B.silent += n;
        if (B.silent >= Math.round(0.05 * sr)) {
          B.idle = true;
          if (B.eq) B.eq.reset();
          if (B.comp) B.comp.reset();
          if (B.drive) B.drive.reset();
        }
      } else B.silent = 0;
      B.used = false;
      L.fill(0); R.fill(0);
    }
    function returnBlock(RT, pos, n, mL, mR) {
      if (!RT) return;
      const L = RT.L, R = RT.R;
      let ein = 0;
      if (RT.used) for (let i = 0; i < n; i++) ein += L[i] * L[i] + R[i] * R[i];
      ein /= 2 * n;
      if (RT.idle) {
        if (ein < 1e-10) { if (RT.used) { L.fill(0); R.fill(0); RT.used = false; } return; }
        RT.idle = false; RT.quiet = 0;
      }
      if (RT.isRev) RT.fx.process(L, R, n, pos); else RT.fx.process(L, R, n);
      const g = RT.gain;
      let eout = 0;
      const G = RT.duck ? duckGains(RT.duck, pos, n) : null;
      if (G) for (let i = 0; i < n; i++) { const l = L[i] * g, r = R[i] * g; eout += l * l + r * r; mL[i] += l * G[i]; mR[i] += r * G[i]; }
      else for (let i = 0; i < n; i++) { const l = L[i] * g, r = R[i] * g; eout += l * l + r * r; mL[i] += l; mR[i] += r; }
      eout /= 2 * n;
      if (ein < 1e-10 && eout < 1e-7) {
        RT.quiet += n;
        if (RT.quiet >= sr) { RT.idle = true; RT.fx.reset(); }
      } else RT.quiet = 0;
      L.fill(0); R.fill(0); RT.used = false;
    }

    function masterBlock(pos, n) {
      const L = master.L, R = master.R, ap = autoPos(pos);
      if (master.hpf) { master.hpf.setHpf(master.hpfP.step(ap, kSmooth)); master.hpf.process(L, R, n); }
      if (master.eq) master.eq.process(L, R, n);
      if (master.glue) master.glue.process(L, R, n);
      if (master.tape) master.tape.process(L, R, n, pos);
      if (master.lofi) master.lofi.process(L, R, n, pos);
      if (master.width !== 1) {
        const hw = 0.5 * master.width;
        for (let i = 0; i < n; i++) { const l = L[i], r = R[i], m = 0.5 * (l + r), s = hw * (l - r); L[i] = m + s; R[i] = m - s; }
      }
      const g = dbToGain(master.vol.step(ap, kSmooth));
      if (!master.started) { master.started = true; master.gB = g; }
      const gA = master.gB; master.gB = g;
      const o = pos - base;
      if (gA === g) {
        if (g === 1) for (let i = 0; i < n; i++) { outL[o + i] = L[i]; outR[o + i] = R[i]; }
        else for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; outL[o + i] = L[i]; outR[o + i] = R[i]; }
      } else {
        const d = (g - gA) / n;
        for (let i = 0; i < n; i++) { const gi = gA + d * (i + 1); L[i] *= gi; R[i] *= gi; outL[o + i] = L[i]; outR[o + i] = R[i]; }
      }
      if (loud1) loud1.add(L, R, n, 0);
    }

    function closeMeters(pos, n) {
      const endP = pos + n;
      if (endP % METER_HOP !== 0 && endP < end) return;
      const hop = Math.floor((endP - 1) / METER_HOP), len = endP - hop * METER_HOP;
      for (let t = 0; t < TR.length; t++) {
        const T = TR[t];
        if (T.mAcc > 0) {
          const ms = T.mAcc / (2 * len);
          const db = 3.010299956639812 * M.log2(ms);
          const v = Math.round(255 * clamp((db + 60) / 60, 0, 1));
          T.meter[hop] = v;
        }
        T.mAcc = 0;
      }
    }

    function block(pos, n) {
      for (let t = 0; t < TR.length; t++) trackBlock(TR[t], pos, n);
      const mL = master.L, mR = master.R;
      mL.fill(0); mR.fill(0);
      for (let b = 0; b < BS.length; b++) busBlock(BS[b], pos, n, mL, mR);
      returnBlock(REV, pos, n, mL, mR);
      returnBlock(DEL, pos, n, mL, mR);
      masterBlock(pos, n);
      if (isMain) closeMeters(pos, n);
    }

    // ---------------------------------------------------------------- passes
    function step1(maxSamples) {
      const stop = Math.min(end, state.pos + maxSamples);
      while (state.pos < stop) {
        const n = Math.min(BLOCK, end - state.pos);
        block(state.pos, n);
        state.pos += n;
      }
      if (state.pos >= end) state.pass1Done = true;
      return state.pos - base;
    }
    function startPass2(makeupDb) {
      const mg = dbToGain(makeupDb);
      if (stem) stemGain = mg;
      else {
        limiter = FX.createLimiter({ ceilingDb: MS.ceilingDb, lookaheadMs: 1.5, releaseMs: 60 }, sr);
        limiter.setInputGain(mg);
      }
      if (isMain) loud2 = FX.createLoudness(sr);
    }
    function step2(maxSamples) {
      const k0 = state.pos2 - base, k1 = Math.min(span, k0 + maxSamples), n = k1 - k0;
      if (n > 0) {
        if (stem) {
          const g = stemGain;
          for (let k = k0; k < k1; k++) {
            let l = outL[k] * g, r = outR[k] * g;
            l = l > 1 ? 1 : l < -1 ? -1 : l; r = r > 1 ? 1 : r < -1 ? -1 : r;
            outL[k] = l; outR[k] = r;
          }
          let pk = state.peak;
          for (let k = k0; k < k1; k++) {
            const a = outL[k] < 0 ? -outL[k] : outL[k], b = outR[k] < 0 ? -outR[k] : outR[k];
            if (a > pk) pk = a;
            if (b > pk) pk = b;
          }
          state.peak = pk;
        } else {
          const pk = limiter.process(outL, outR, n, k0, span);
          if (pk > state.peak) state.peak = pk;
        }
        if (loud2) loud2.add(outL, outR, n, k0);
      }
      state.pos2 = base + k1;
      if (k1 >= span) state.pass2Done = true;
    }

    return {
      base: base, end: end, span: span, left: outL, right: outR, state: state, tracks: TR,
      step1: step1, startPass2: startPass2, step2: step2,
      preLoudness: function () { return loud1 ? loud1.result() : -120; },
      postLoudness: function () { return loud2 ? loud2.result() : -120; }
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Make-up: clamp(target - rms, -6, +9) (§9.1), plus the loudness the limiter will take away, measured
  // on up to PROBE_N windows of 400 ms spread over the song (each limited from a short pre-roll into a
  // scratch buffer with the candidate gain; the windows' loudness before / after gives the loss).
  // A few iterations; deterministic and cheap (~13 s of limiter work per iteration at most).
  // ------------------------------------------------------------------------------------------------
  const PROBE_N = 32;
  function limiterLossDb(L, R, span, gainDb, ceilingDb, sr) {
    const win = Math.round(0.4 * sr), pre = Math.round(0.1 * sr), tot = win + pre;
    if (span < win) return 0;
    const n = Math.min(PROBE_N, Math.floor(span / win));
    const tl = new Float32Array(tot), tr = new Float32Array(tot);
    const g = dbToGain(gainDb), gate = 3.1622776601683795e-5;
    const c = DSP.biquad('hp', 60, 0.7071, 0, sr);
    let eIn = 0, eOut = 0;
    for (let k = 0; k < n; k++) {
      const s = Math.floor((k + 0.5) * (span - win) / n);
      const a = Math.max(0, s - pre), m = s + win - a;
      for (let i = 0; i < m; i++) { tl[i] = L[a + i]; tr[i] = R[a + i]; }
      // loudness before (with gain) of the window part
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, ei = 0;
      for (let i = 0; i < m; i++) {
        const x = 0.5 * (tl[i] + tr[i]) * g;
        const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        if (i >= s - a) ei += y * y;
      }
      if (ei / win < gate) continue;
      const lim = FX.createLimiter({ ceilingDb: ceilingDb, lookaheadMs: 1.5, releaseMs: 60 }, sr);
      lim.setInputGain(g);
      lim.process(tl, tr, m, 0, m);
      x1 = 0; x2 = 0; y1 = 0; y2 = 0;
      let eo = 0;
      for (let i = 0; i < m; i++) {
        const x = 0.5 * (tl[i] + tr[i]);
        const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        if (i >= s - a) eo += y * y;
      }
      eIn += ei; eOut += eo;
    }
    if (!(eIn > 0) || !(eOut > 0)) return 0;
    return clamp(3.010299956639812 * M.log2(eIn / eOut), 0, 6);
  }
  function computeMakeup(P, main) {
    const pre = main.preLoudness();
    if (!(pre > -119)) return 0;
    const base = P.master.targetRmsDb - pre;
    let mk = clamp(base, -6, 9);
    for (let it = 0; it < 5; it++) {
      const loss = limiterLossDb(main.left, main.right, main.span, mk, P.master.ceilingDb, P.sr);
      const next = clamp(base + loss, -6, 9);
      // the loss grows with the gain: step past the fixed point a little to converge faster
      const step = next - mk;
      mk = clamp(mk + 1.6 * step, -6, 9);
      if (step < 0.03 && step > -0.03) break;
    }
    return mk;
  }

  // ------------------------------------------------------------------------------------------------
  // Job: main render (pass 1, make-up, pass 2) + seam windows X / Y (§9.4)
  // ------------------------------------------------------------------------------------------------
  function createJob(song, opts, fnName) {
    const P = prepare(song, opts, fnName);
    const o = isObj(opts) ? opts : {};
    const sr = P.sr;
    const main = createRenderer(P, null, true);
    const ls = P.loopStart, le = P.loopEnd;
    let seamOn = o.loopSeam !== false && ls !== null && le - ls >= Math.round(0.25 * sr) && le <= P.length;
    let TS = 0, winX = null, winY = null;
    if (seamOn) {
      TS = Math.min(Math.round(SEAM_T * sr), le - ls);
      const pre = Math.round(SEAM_PRE * sr), hold = Math.round(SEAM_HOLD * sr);
      winX = { s1: ls + TS, map: null, sel: [{ s0: Math.max(0, ls - pre), s1: ls + TS, shift: 0, heldMin: Math.max(0, ls - pre - hold), heldFloor: 0 }] };
      winY = { s1: ls + TS, map: { before: ls, shift: le - ls }, sel: [
        { s0: Math.max(ls, le - pre), s1: le, shift: le - ls, heldMin: Math.max(ls, le - pre - hold), heldFloor: 0 },
        { s0: ls, s1: ls + TS, shift: 0, heldMin: null, heldFloor: ls }] };
    }
    const W2 = 0.12;                                   // relative cost of pass 2
    const winEst = seamOn ? 2 * (Math.min(ls, Math.round(SEAM_PRE * sr)) + TS) : 0;
    const total = main.span * (1 + W2) + winEst * (1 + W2);
    let phase = 0, makeupDb = 0, X = null, Y = null, done = 0, finished = false;
    const chunk = P.chunk;

    function step() {
      if (finished) return true;
      switch (phase) {
        case 0:
          main.step1(chunk);
          if (main.state.pass1Done) {
            makeupDb = P.makeupFixed !== null ? P.makeupFixed : (P.stem ? 0 : computeMakeup(P, main));
            main.startPass2(makeupDb);
            phase = 1;
          }
          break;
        case 1:
          main.step2(chunk * 4);
          if (main.state.pass2Done) { done += main.span * (1 + W2); phase = seamOn ? 2 : 9; }
          break;
        case 2:
          if (!X) X = createRenderer(P, winX, false);
          X.step1(chunk);
          if (X.state.pass1Done) { X.startPass2(makeupDb); phase = 3; }
          break;
        case 3:
          X.step2(chunk * 4);
          if (X.state.pass2Done) phase = 4;
          break;
        case 4:
          if (!Y) Y = createRenderer(P, winY, false);
          Y.step1(chunk);
          if (Y.state.pass1Done) { Y.startPass2(makeupDb); phase = 5; }
          break;
        case 5:
          Y.step2(chunk * 4);
          if (Y.state.pass2Done) phase = 9;
          break;
        default:
          break;
      }
      if (phase === 9) finished = true;
      return finished;
    }
    function progress() {
      if (finished) return 1;
      let w = 0;
      if (phase === 0) w = main.state.pos - main.base;
      else if (phase === 1) w = main.span + W2 * (main.state.pos2 - main.base);
      else {
        w = main.span * (1 + W2);
        const part = function (R) { return R ? (R.state.pos - R.base) + W2 * (R.state.pos2 - R.base) : 0; };
        w += part(X) + part(Y);
      }
      return clamp(w / total, 0, 0.999);
    }
    function result() {
      const meters = { hop: METER_HOP, tracks: {} };
      for (let t = 0; t < P.tracks.length; t++) meters.tracks[P.tracks[t].id] = new Uint8Array(Math.ceil(P.length / METER_HOP));
      for (let t = 0; t < main.tracks.length; t++) meters.tracks[main.tracks[t].id] = main.tracks[t].meter;
      let loopSeam = null;
      if (seamOn && X && Y) {
        const left = new Float32Array(TS), right = new Float32Array(TS);
        const ox = ls - X.base, oy = ls - Y.base;
        const fade = Math.max(1, Math.min(Math.round(SEAM_FADE * sr), TS >> 2));
        for (let k = 0; k < TS; k++) {
          let g = 1;
          if (k >= TS - fade) g = 0.5 + 0.5 * M.cos(M.PI * (k - (TS - fade) + 1) / fade);
          left[k] = (Y.left[oy + k] - X.left[ox + k]) * g;
          right[k] = (Y.right[oy + k] - X.right[ox + k]) * g;
        }
        loopSeam = { startSample: ls, left: left, right: right };
      }
      return {
        sampleRate: sr, length: P.length, durationSec: P.length / sr,
        left: main.left, right: main.right,
        peak: Math.fround(main.state.peak), rmsDb: main.postLoudness(), makeupDb: makeupDb,
        loopStartSample: ls, loopEndSample: le, loopSeam: loopSeam,
        meters: meters, stem: P.only ? P.only.slice() : null
      };
    }
    return { step: step, progress: progress, result: result, prep: P };
  }

  // ------------------------------------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------------------------------------
  function renderSync(song, opts) {
    const job = createJob(song, opts, 'renderSync');
    const onProgress = isObj(opts) && typeof opts.onProgress === 'function' ? opts.onProgress : null;
    while (!job.step()) if (onProgress) onProgress(job.progress());
    if (onProgress) onProgress(1);
    return job.result();
  }

  function now() {
    // performance.now() only decides WHEN to yield to the event loop (allowed by DESIGN.md §1).
    return typeof performance !== 'undefined' && performance && typeof performance.now === 'function' ? performance.now() : -1;
  }
  function makeYielder() {
    if (typeof MessageChannel === 'function') {
      const ch = new MessageChannel();
      let fn = null;
      ch.port1.onmessage = function () { const f = fn; fn = null; if (f) f(); };
      return {
        next: function (f) { fn = f; ch.port2.postMessage(0); },
        close: function () { ch.port1.onmessage = null; ch.port1.close(); ch.port2.close(); }
      };
    }
    return { next: function (f) { setTimeout(f, 0); }, close: function () {} };
  }

  function render(song, opts) {
    return new Promise(function (resolve, reject) {
      const o = isObj(opts) ? opts : {};
      const onProgress = typeof o.onProgress === 'function' ? o.onProgress : null;
      const cancel = isObj(o.cancel) ? o.cancel : null;
      const y = makeYielder();
      let job = null;
      function finish(err, res) { y.close(); if (err) reject(err); else resolve(res); }
      function run() {
        try {
          if (cancel && cancel.cancelled) { finish(new Error('cancelled')); return; }
          if (!job) job = createJob(song, opts, 'render');
          const t0 = now();
          let fin = false;
          do { fin = job.step(); } while (!fin && t0 >= 0 && now() - t0 < 12 && !(cancel && cancel.cancelled));
          if (onProgress) onProgress(fin ? 1 : job.progress());
          if (fin) finish(null, job.result());
          else y.next(run);
        } catch (err) { finish(err); }
      }
      y.next(run);
    });
  }

  return Object.freeze({
    SAMPLE_RATE: SAMPLE_RATE,
    BLOCK: BLOCK,
    TPB: TPB,
    MAX_VOICES: MAX_VOICES,
    METER_HOP: METER_HOP,
    ROLE_MIX: ROLE_MIX,
    ROLE_BUS: ROLE_BUS,
    BUS_IDS: BUS_IDS.slice(),
    renderSync: renderSync,
    render: render,
    tickToSec: tickToSec,
    secToTick: secToTick,
    tickToSample: tickToSample
  });
});
