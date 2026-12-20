// Scrawl — every sound is synthesized with WebAudio: no audio files. Effects answer the
// game's events (quieter and panned with distance from the camera), and a slow generative
// ambience follows where you are: wind and a pad on the surface, a drone below, a choir-like
// chord in Heaven, a pulse in great fights, with soft bell notes from a matching scale.
(function () {
  'use strict';
  const G = window.G;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  // minimum ms between two sounds of one kind
  const GAP = { boom: 70, hurt: 45, hurtP: 120, death: 60, cast: 55, pickup: 40, land: 120, jump: 90, melee: 90, crit: 80, nomana: 400, slot: 40, codex: 300, default: 50 };

  const A = (G.Audio = { ctx: null, vol: 0.7, musVol: 0.45, last: {}, noiseBuf: null, amb: null });

  // ---------- the graph ----------
  A.attach = function (ctx) {
    A.ctx = ctx;
    A.amb = null;
    if (!ctx) return;
    A.comp = ctx.createDynamicsCompressor();
    A.comp.threshold.value = -14; A.comp.ratio.value = 6;
    A.comp.connect(ctx.destination);
    A.master = ctx.createGain(); A.master.gain.value = 1; A.master.connect(A.comp);
    A.sfx = ctx.createGain(); A.sfx.gain.value = A.vol; A.sfx.connect(A.master);
    A.mus = ctx.createGain(); A.mus.gain.value = A.musVol * 0.5; A.mus.connect(A.master);
    const n = Math.round(ctx.sampleRate || 44100);
    A.noiseBuf = ctx.createBuffer(1, n, n);
    const d = A.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  A.reset = function () { A.last = {}; };
  A.setVolume = function (v, m) {
    A.vol = v; if (m !== undefined) A.musVol = m;
    if (A.ctx && A.sfx) { A.sfx.gain.value = A.vol; A.mus.gain.value = A.musVol * 0.5; }
  };
  // Browsers only allow sound after a gesture: the first key or touch starts it.
  A.unlock = function () {
    if (A.unlocking) return;
    A.unlocking = true;
    const go = () => {
      if (!A.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { A.attach(new AC()); } catch (e) { return; }
      }
      if (A.ctx.state === 'suspended' && A.ctx.resume) A.ctx.resume();
    };
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, go, { passive: true });
  };

  // ---------- where a sound comes from ----------
  A.spatial = function (game, x, y) {
    const c = game.cam, R = game.R;
    const dx = x - c.x, dy = (y - c.y) * 1.3;
    const d = Math.hypot(dx, dy);
    let g = d < 120 ? 1 : Math.max(0, 1 - (d - 120) / 560);
    g = g * g;
    const pan = G.clamp(dx / ((R.vw || 400) * 0.6), -1, 1) * 0.8;
    return { g, pan };
  };
  A.allow = function (kind) {
    const t = now(), gap = GAP[kind] || GAP.default;
    if (A.last[kind] !== undefined && t - A.last[kind] < gap) return false;
    A.last[kind] = t;
    return true;
  };

  // ---------- voices ----------
  function out(pan, dest) {
    const ctx = A.ctx;
    const g = ctx.createGain();
    if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = G.clamp(pan, -1, 1); g.connect(p); p.connect(dest || A.sfx); } else g.connect(dest || A.sfx);
    return g;
  }
  function env(gain, t, a, d, peak) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  // o: { f, f2, type, dur, g, pan, a, lp, delay, dest }
  function tone(o) {
    const ctx = A.ctx, t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.a || 0.005) + o.dur);
    if (o.det) osc.detune.value = o.det;
    const g = out(o.pan, o.dest);
    let head = osc;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); head = f; }
    head.connect(g);
    env(g, t, o.a || 0.005, o.dur, o.g || 0.2);
    osc.start(t);
    osc.stop(t + (o.a || 0.005) + o.dur + 0.05);
  }
  // o: { dur, g, pan, f, f2, q, ft ('lowpass'|'bandpass'|'highpass'), a, delay }
  function noise(o) {
    const ctx = A.ctx, t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter();
    f.type = o.ft || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1200, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t + o.dur);
    f.Q.value = o.q || 0.8;
    const g = out(o.pan, o.dest);
    src.connect(f); f.connect(g);
    env(g, t, o.a || 0.004, o.dur, o.g || 0.2);
    src.start(t, Math.random() * 0.5);
    src.stop(t + (o.a || 0.004) + o.dur + 0.05);
  }
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function chord(notes, o) {
    notes.forEach((n, i) => tone(Object.assign({ f: NOTE(n), type: 'triangle', dur: 0.6, g: 0.08, a: 0.02, delay: (o.arp || 0) * i }, o)));
  }
  function bell(n, o) {
    const f = NOTE(n);
    tone(Object.assign({ f, type: 'sine', dur: 1.4, g: 0.09 }, o));
    tone(Object.assign({ f: f * 2.76, type: 'sine', dur: 0.5, g: 0.03 }, o));
    tone(Object.assign({ f: f * 5.4, type: 'sine', dur: 0.25, g: 0.015 }, o));
  }
  function gong(o) {
    for (const [k, g] of [[1, 0.22], [1.48, 0.1], [2.03, 0.08], [2.74, 0.05]]) tone(Object.assign({ f: 55 * k, type: 'sine', dur: 3, g, a: 0.01 }, o));
    noise(Object.assign({ dur: 1.2, g: 0.08, f: 500, ft: 'bandpass', q: 2 }, o));
  }
  function choir(notes, o) {
    for (const n of notes) for (const det of [-9, 0, 8]) tone(Object.assign({ f: NOTE(n), type: 'sawtooth', det, dur: 1.5, g: 0.03, a: 0.35, lp: 1500 }, o));
  }

  // ---------- the sounds of things ----------
  const CAST = {
    fire: (s) => { noise({ dur: 0.25, g: 0.16 * s.g, f: 700, f2: 2400, ft: 'bandpass', q: 1.5, pan: s.pan }); tone({ f: 160, f2: 90, type: 'sawtooth', dur: 0.18, g: 0.05 * s.g, lp: 700, pan: s.pan }); },
    ice: (s) => { tone({ f: 2100, f2: 1300, type: 'sine', dur: 0.22, g: 0.09 * s.g, pan: s.pan }); tone({ f: 3150, f2: 2600, type: 'triangle', dur: 0.12, g: 0.04 * s.g, pan: s.pan }); },
    lightning: (s) => { noise({ dur: 0.16, g: 0.2 * s.g, f: 3000, ft: 'highpass', pan: s.pan }); tone({ f: 90, type: 'square', dur: 0.12, g: 0.05 * s.g, lp: 400, pan: s.pan }); },
    holy: (s) => { chord([84, 88, 91], { dur: 0.5, g: 0.04 * s.g, a: 0.03, pan: s.pan, type: 'sine' }); },
    gravity: (s) => tone({ f: 320, f2: 55, type: 'sine', dur: 0.4, g: 0.14 * s.g, pan: s.pan }),
    blackhole: (s) => tone({ f: 260, f2: 40, type: 'sawtooth', dur: 0.5, g: 0.07 * s.g, lp: 500, pan: s.pan }),
    repulse: (s) => tone({ f: 90, f2: 300, type: 'sine', dur: 0.25, g: 0.14 * s.g, pan: s.pan }),
    teleport: (s) => tone({ f: 300, f2: 1800, type: 'sine', dur: 0.3, g: 0.1 * s.g, pan: s.pan }),
    resonance: (s) => { tone({ f: 440, type: 'sine', dur: 0.4, g: 0.08 * s.g, pan: s.pan }); tone({ f: 447, type: 'sine', dur: 0.4, g: 0.08 * s.g, pan: s.pan }); },
    default: (s) => { tone({ f: 520, f2: 240, type: 'square', dur: 0.1, g: 0.05 * s.g, lp: 1800, pan: s.pan }); noise({ dur: 0.08, g: 0.06 * s.g, f: 1600, ft: 'bandpass', pan: s.pan }); },
    liquid: (s) => { noise({ dur: 0.22, g: 0.12 * s.g, f: 500, f2: 1400, ft: 'bandpass', q: 3, pan: s.pan }); },
  };
  for (const k of ['water', 'acid', 'lava', 'oil', 'slime', 'sand', 'transmute']) CAST[k] = CAST.liquid;

  function where(game, d) {
    if (d && d.x !== undefined) return [d.x, d.y];
    const w = d && (d.who || d.obj);
    if (w) return [w.cx !== undefined ? w.cx : w.x, w.cy !== undefined ? w.cy : w.y];
    const p = game.player;
    return p ? [p.cx, p.cy] : [game.cam.x, game.cam.y];
  }

  A.onEvent = function (type, d, game) {
    if (!A.ctx || !game) return;
    try { play(type, d || {}, game); } catch (e) { /* a sound must never stop the game */ }
  };
  function play(type, d, game) {
    const [x, y] = where(game, d);
    const s = A.spatial(game, x, y);
    if (s.g <= 0.01) return;
    const isP = d.who && d.who === game.player;
    const pan = s.pan, g = s.g;
    const ok = (k) => A.allow(k);
    switch (type) {
      case 'cast': {
        if (!ok('cast' + (isP ? 'P' : ''))) return;
        const k = d.p && d.p.payload ? d.p.payload.kind : 'default';
        (CAST[k] || CAST.default)({ g: g * (isP ? 1 : 0.6), pan });
        break;
      }
      case 'boom': {
        if (!ok('boom')) return;
        const r = Math.min(40, d.r || 8);
        noise({ dur: 0.25 + r * 0.02, g: 0.3 * g, f: 1400, f2: 90, pan });
        tone({ f: 120, f2: 38, type: 'sine', dur: 0.3 + r * 0.012, g: 0.35 * g * Math.min(1, r / 14), pan });
        break;
      }
      case 'hurt':
        if (isP) { if (!ok('hurtP')) return; tone({ f: 210, f2: 85, type: 'square', dur: 0.14, g: 0.09, lp: 900 }); noise({ dur: 0.1, g: 0.12, f: 900 }); } else { if (!ok('hurt')) return; noise({ dur: 0.06, g: 0.1 * g, f: 1800 + Math.random() * 1600, ft: 'bandpass', q: 2, pan }); }
        break;
      case 'crit': if (ok('crit')) tone({ f: 1760, f2: 2200, type: 'triangle', dur: 0.12, g: 0.06 * g, pan }); break;
      case 'death':
        if (!ok('death')) return;
        if (isP) { tone({ f: 330, f2: 55, type: 'sawtooth', dur: 1.4, g: 0.1, lp: 900 }); noise({ dur: 0.8, g: 0.1, f: 600, f2: 80 }); } else if (d.who && d.who.boss !== undefined) gong({ g: 0.8 }); else { noise({ dur: 0.18, g: 0.14 * g, f: 900, f2: 200, pan }); tone({ f: 180, f2: 70, type: 'triangle', dur: 0.18, g: 0.08 * g, pan }); }
        break;
      case 'jump': if (isP && ok('jump')) tone({ f: 280, f2: 520, type: 'sine', dur: 0.09, g: 0.05 }); break;
      case 'land': if (isP && (d.v || 0) > 260 && ok('land')) noise({ dur: 0.12, g: Math.min(0.2, (d.v - 200) / 2500), f: 400 }); break;
      case 'melee': if (isP && ok('melee')) noise({ dur: 0.12, g: 0.1, f: 900, f2: 2600, ft: 'bandpass', q: 1.2 }); break;
      case 'dodge': tone({ f: 900, f2: 1400, type: 'sine', dur: 0.1, g: 0.05 }); break;
      case 'pickup':
        if (!ok('pickup')) return;
        if (d.kind === 'shard') tone({ f: 1300 + Math.random() * 300, f2: 2000, type: 'sine', dur: 0.08, g: 0.05 });
        else chord([76, 81], { arp: 0.06, dur: 0.25, g: 0.06, type: 'sine' });
        break;
      case 'take': case 'learn': case 'chest': if (ok('take')) chord([72, 76, 79, 84], { arp: 0.07, dur: 0.5, g: 0.06 }); break;
      case 'codex': if (d.sect !== 'materials' && ok('codex')) { bell(84, { g: 0.04, dur: 0.8 }); bell(91, { g: 0.03, dur: 0.8, delay: 0.12 }); } break;
      case 'nomana': if (ok('nomana')) tone({ f: 110, type: 'square', dur: 0.12, g: 0.05, lp: 500 }); break;
      case 'slot': if (ok('slot')) tone({ f: 1100, type: 'triangle', dur: 0.04, g: 0.04 }); break;
      case 'rest': case 'discover': chord([60, 67, 72, 76], { arp: 0.12, dur: 1.4, g: 0.05, type: 'sine', a: 0.1 }); break;
      case 'travel': case 'teleport': tone({ f: 300, f2: 1800, type: 'sine', dur: 0.5, g: 0.08 }); break;
      case 'empower': case 'reforge': chord([67, 71, 74, 79], { arp: 0.05, dur: 0.6, g: 0.06 }); break;
      case 'key': bell(72, { g: 0.12, dur: 2.5 }); chord([60, 64, 67, 72, 76], { arp: 0.15, dur: 2, g: 0.05, a: 0.05 }); break;
      case 'bossStart': gong({}); noise({ dur: 1.8, g: 0.08, f: 200, f2: 1600, a: 1.2 }); if (d.i === 7) choir([62, 69, 74], { dur: 2.4 }); break;
      case 'bossPhase': gong({ g: 0.6 }); break;
      case 'bossDefeated': gong({}); chord([60, 64, 67, 72], { arp: 0.2, dur: 2.2, g: 0.06, a: 0.1 }); break;
      case 'holy': choir([[62, 66, 69], [64, 68, 71], [67, 71, 74]][d.k || 0] || [62, 66, 69], {}); break;
      case 'ascend': choir([60, 64, 67, 72], { dur: 3, a: 1 }); for (let i = 0; i < 6; i++) bell(84 + [0, 4, 7, 12, 16, 19][i], { delay: 0.25 * i, g: 0.05 }); break;
      case 'angelSlain': case 'ending': choir([60, 64, 67, 72, 76], { dur: 4, a: 1.2, g: 0.035 }); bell(72, { g: 0.12, dur: 3 }); break;
      case 'aggro': if (ok('aggro')) tone({ f: 140, f2: 110, type: 'sawtooth', dur: 0.25, g: 0.05 * g, lp: 600, pan }); break;
      case 'raise': noise({ dur: 0.6, g: 0.1 * g, f: 200, f2: 900, ft: 'bandpass', q: 3, pan }); break;
      case 'sever': if (isP) tone({ f: 600, f2: 140, type: 'sawtooth', dur: 0.3, g: 0.08, lp: 1400 }); break;
      default: break;
    }
  }
  // a soft click for menu buttons
  A.ui = function () { if (A.ctx && A.allow('ui')) tone({ f: 900, type: 'triangle', dur: 0.04, g: 0.035 }); };

  // ---------- ambience ----------
  const MOODS = {
    day: { root: 57, chord: [0, 7, 12], scale: [0, 2, 4, 7, 9], wind: 0.05, pad: 0.05, lp: 900, pulse: 0 },
    night: { root: 52, chord: [0, 7, 15], scale: [0, 3, 5, 7, 10], wind: 0.04, pad: 0.05, lp: 700, pulse: 0 },
    deep: { root: 38, chord: [0, 7, 13], scale: [0, 1, 5, 7, 8], wind: 0.015, pad: 0.07, lp: 420, pulse: 0 },
    heaven: { root: 60, chord: [0, 4, 7, 11], scale: [0, 2, 4, 7, 9, 11], wind: 0.01, pad: 0.08, lp: 2200, pulse: 0 },
    fight: { root: 45, chord: [0, 7, 10], scale: [0, 3, 7, 10], wind: 0.02, pad: 0.06, lp: 800, pulse: 1 },
  };
  function moodOf(game) {
    if (game.bossFight) return 'fight';
    if (game.inHeaven) return 'heaven';
    const p = game.player;
    if (p && game.gen.surfaceAt && p.cy > game.gen.surfaceAt(Math.round(p.cx)) + 60) return 'deep';
    return game.isNight && game.isNight() ? 'night' : 'day';
  }
  function buildAmb() {
    const ctx = A.ctx;
    const a = { oscs: [], mood: null, t: 0 };
    a.lp = ctx.createBiquadFilter(); a.lp.type = 'lowpass'; a.lp.frequency.value = 800;
    a.pad = ctx.createGain(); a.pad.gain.value = 0;
    a.lp.connect(a.pad); a.pad.connect(A.mus);
    for (let i = 0; i < 4; i++) { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = 110; o.detune.value = (i - 1.5) * 5; o.connect(a.lp); o.start(); a.oscs.push(o); }
    // a slow swell, and a faster pulse in fights
    a.lfo = ctx.createOscillator(); a.lfo.frequency.value = 0.08; a.lfoG = ctx.createGain(); a.lfoG.gain.value = 0.015;
    a.lfo.connect(a.lfoG); a.lfoG.connect(a.pad.gain); a.lfo.start();
    const w = ctx.createBufferSource(); w.buffer = A.noiseBuf; w.loop = true; w.playbackRate.value = 0.5;
    a.windF = ctx.createBiquadFilter(); a.windF.type = 'bandpass'; a.windF.frequency.value = 500; a.windF.Q.value = 0.6;
    a.wind = ctx.createGain(); a.wind.gain.value = 0;
    w.connect(a.windF); a.windF.connect(a.wind); a.wind.connect(A.mus); w.start();
    return a;
  }
  // Called once per drawn frame.
  A.update = function (game, dt) {
    if (!A.ctx || !game || !A.noiseBuf) return;
    try {
      if (!A.amb) A.amb = buildAmb();
      const a = A.amb, t = A.ctx.currentTime;
      const id = moodOf(game), M = MOODS[id];
      if (a.mood !== id) {
        a.mood = id;
        M.chord.forEach((n, i) => a.oscs[i].frequency.setTargetAtTime(NOTE(M.root + n), t, 1.5));
        if (M.chord.length < 4) a.oscs[3].frequency.setTargetAtTime(NOTE(M.root + 12 + M.chord[1]), t, 1.5);
        a.pad.gain.setTargetAtTime(M.pad, t, 2);
        a.lp.frequency.setTargetAtTime(M.lp, t, 2);
        a.wind.gain.setTargetAtTime(M.wind, t, 2);
        a.lfo.frequency.setTargetAtTime(M.pulse ? 2 : 0.08, t, 0.5);
        a.lfoG.gain.setTargetAtTime(M.pulse ? 0.04 : 0.015, t, 0.5);
      }
      a.windF.frequency.setTargetAtTime(380 + 300 * Math.sin(t * 0.13) + 150 * Math.sin(t * 0.41), t, 0.5);
      // now and then a bell from the mood's scale
      a.t -= dt;
      if (a.t <= 0) {
        a.t = 2.5 + Math.random() * 5;
        const n = M.root + 12 + M.scale[(Math.random() * M.scale.length) | 0] + (Math.random() < 0.3 ? 12 : 0);
        bell(n, { g: 0.035, dur: 2.2, dest: A.mus });
      }
    } catch (e) { /* ambience is optional */ }
  };
})();
