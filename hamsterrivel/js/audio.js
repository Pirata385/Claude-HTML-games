// Hamsterrível — synthesized audio (WebAudio): squeaks, splats, crunches, machinery, pickups and a
// small chiptune loop. No audio files. Sounds are attenuated by distance from the camera.
(function (root) {
  'use strict';
  const HR = root.HR;

  const Audio = HR.Audio = { ctx: null, master: null, sfxGain: null, musicGain: null, vol: 0.7, music: 0.4, noise: null, last: {}, musicOn: false };

  Audio.init = function (s) { Audio.vol = s.volume; Audio.music = s.music; };
  Audio.unlock = function () {
    if (Audio.ctx) { if (Audio.ctx.state === 'suspended') Audio.ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    const ctx = Audio.ctx = new AC();
    Audio.master = ctx.createGain(); Audio.master.connect(ctx.destination);
    Audio.sfxGain = ctx.createGain(); Audio.sfxGain.connect(Audio.master);
    Audio.musicGain = ctx.createGain(); Audio.musicGain.connect(Audio.master);
    const len = ctx.sampleRate;
    Audio.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = Audio.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    Audio.setVolume(Audio.vol, Audio.music);
    Audio.startMusic();
  };
  Audio.setVolume = function (v, m) {
    Audio.vol = v; Audio.music = m;
    if (!Audio.ctx) return;
    Audio.sfxGain.gain.value = v * 0.55;
    Audio.musicGain.gain.value = m * 0.22;
  };

  // ---- primitives ------------------------------------------------------------------------------
  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(type, f0, f1, dur, vol, out, t0, curve) {
    const ctx = Audio.ctx, t = t0 || ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) { if (curve === 'lin') o.frequency.linearRampToValueAtTime(f1, t + dur); else o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); }
    env(g, t, 0.004, vol, dur);
    o.connect(g); g.connect(out || Audio.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  function noise(dur, vol, filter, f0, f1, q, out, t0) {
    const ctx = Audio.ctx, t = t0 || ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = Audio.noise;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = filter || 'lowpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, 0.003, vol, dur);
    s.connect(f); f.connect(g); g.connect(out || Audio.sfxGain);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  function squeak(vol, pitch, t0) {
    const ctx = Audio.ctx, t = t0 || ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine';
    const p = pitch || (1700 + Math.random() * 700);
    o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * 1.45, t + 0.05); o.frequency.linearRampToValueAtTime(p * 0.9, t + 0.13);
    lfo.frequency.value = 38; lg.gain.value = 90; lfo.connect(lg); lg.connect(o.frequency);
    env(g, t, 0.006, vol, 0.15);
    o.connect(g); g.connect(Audio.sfxGain);
    o.start(t); lfo.start(t); o.stop(t + 0.17); lfo.stop(t + 0.17);
  }

  // ---- named effects ---------------------------------------------------------------------------
  const FX = {
    chomp: (v) => { noise(0.07, v * 0.6, 'bandpass', 2500, 900, 2); tone('square', 420, 160, 0.06, v * 0.15); },
    whoosh: (v) => noise(0.22, v * 0.35, 'bandpass', 600, 2400, 1.5),
    throw: (v) => { noise(0.25, v * 0.4, 'bandpass', 500, 2600, 1.2); squeak(v * 0.25); },
    fling: (v) => { noise(0.35, v * 0.4, 'bandpass', 400, 3000, 1.2); squeak(v * 0.35, 2400); },
    bonk: (v) => tone('sine', 260, 70, 0.14, v * 0.6),
    grab: (v) => tone('triangle', 300, 520, 0.07, v * 0.3),
    lift: (v) => tone('triangle', 260, 700, 0.15, v * 0.3),
    thud: (v) => { tone('sine', 130, 40, 0.18, v * 0.7); noise(0.08, v * 0.3, 'lowpass', 600, 200); },
    snap: (v) => { noise(0.05, v * 0.9, 'highpass', 3000, 3000); tone('square', 900, 120, 0.06, v * 0.3); },
    staple: (v) => { noise(0.03, v * 0.6, 'highpass', 4000, 4000); tone('square', 1400, 700, 0.03, v * 0.15); },
    fuse: (v) => { for (let i = 0; i < 5; i++) noise(0.03, v * 0.25, 'highpass', 5000, 5000, 1, null, Audio.ctx.currentTime + i * 0.05); },
    boom: (v) => { noise(0.9, v * 1.0, 'lowpass', 1800, 60, 0.8); tone('sine', 90, 30, 0.6, v * 0.8); },
    roll: (v) => noise(0.4, v * 0.3, 'lowpass', 300, 120),
    crack: (v) => { for (let i = 0; i < 3; i++) noise(0.025, v * 0.5, 'bandpass', 2200 - i * 300, 1500, 3, null, Audio.ctx.currentTime + i * 0.04); },
    boing: (v) => { const o = tone('sine', 240, 240, 0.35, v * 0.5); const t = Audio.ctx.currentTime; o.frequency.setValueAtTime(240, t); o.frequency.linearRampToValueAtTime(620, t + 0.07); o.frequency.linearRampToValueAtTime(330, t + 0.3); },
    plim: (v) => { tone('sine', 1568, 1568, 0.18, v * 0.35); tone('sine', 2349, 2349, 0.12, v * 0.2, null, Audio.ctx.currentTime + 0.05); },
    spill: (v) => { for (let i = 0; i < 4; i++) tone('sine', 1300 + Math.random() * 800, 900, 0.08, v * 0.2, null, Audio.ctx.currentTime + i * 0.05); },
    spit: (v) => { noise(0.08, v * 0.5, 'bandpass', 1200, 400, 2); tone('square', 500, 200, 0.07, v * 0.15); },
    finish: (v) => { [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.12, v * 0.2, null, Audio.ctx.currentTime + i * 0.09)); },
    go: (v) => { tone('square', 880, 880, 0.14, v * 0.25); tone('square', 1320, 1320, 0.25, v * 0.25, null, Audio.ctx.currentTime + 0.12); },
    pick: (v) => tone('square', 660, 990, 0.08, v * 0.2),
    place: (v) => { tone('square', 330, 330, 0.05, v * 0.2); noise(0.05, v * 0.3, 'lowpass', 900, 300); },
    nope: (v) => tone('square', 140, 110, 0.18, v * 0.25),
    deposit: (v) => { [1047, 1319, 1568, 2093].forEach((f, i) => tone('sine', f, f, 0.12, v * 0.25, null, Audio.ctx.currentTime + i * 0.06)); },
    squeak: (v) => squeak(v * 0.45),
    tube: (v) => noise(0.3, v * 0.3, 'bandpass', 700, 300, 4),
    pop: (v) => tone('square', 700, 1200, 0.05, v * 0.2),
    door: (v) => { tone('triangle', 180, 120, 0.12, v * 0.3); noise(0.06, v * 0.2, 'lowpass', 800, 300); },
    gnaw: (v) => { for (let i = 0; i < 3; i++) noise(0.025, v * 0.35, 'bandpass', 3000, 2000, 3, null, Audio.ctx.currentTime + i * 0.05); },
    ready: (v) => { tone('square', 660, 660, 0.06, v * 0.2); tone('square', 880, 880, 0.08, v * 0.2, null, Audio.ctx.currentTime + 0.07); },
    ghost: (v) => { const o = tone('sine', 700, 500, 0.4, v * 0.25, null, null, 'lin'); const lfo = Audio.ctx.createOscillator(), g = Audio.ctx.createGain(); lfo.frequency.value = 9; g.gain.value = 40; lfo.connect(g); g.connect(o.frequency); lfo.start(); lfo.stop(Audio.ctx.currentTime + 0.42); },
    splat: (v) => { noise(0.16, v * 0.7, 'lowpass', 1400, 200, 1); tone('sine', 300, 60, 0.12, v * 0.4); },
    crunch: (v) => { for (let i = 0; i < 4; i++) noise(0.04, v * 0.55, 'bandpass', 1800 + Math.random() * 1500, 900, 2, null, Audio.ctx.currentTime + i * 0.03); },
    slice: (v) => { noise(0.12, v * 0.5, 'highpass', 2500, 6000, 1); tone('sawtooth', 1800, 900, 0.08, v * 0.12); },
    sizzle: (v) => noise(0.35, v * 0.35, 'highpass', 3000, 6000, 0.7),
    zap: (v) => { tone('sawtooth', 120, 90, 0.25, v * 0.35); noise(0.2, v * 0.3, 'bandpass', 3000, 3000, 6); },
    pierce: (v) => { noise(0.04, v * 0.5, 'highpass', 3500, 3500); squeak(v * 0.4, 2600); },
    scream: (v) => { const t = Audio.ctx.currentTime; const o = tone('sine', 2200, 600, 1.0, v * 0.35, null, t, 'lin'); const lfo = Audio.ctx.createOscillator(), g = Audio.ctx.createGain(); lfo.frequency.value = 30; g.gain.value = 120; lfo.connect(g); g.connect(o.frequency); lfo.start(t); lfo.stop(t + 1.02); },
  };
  Audio.FX = FX;

  // volume by distance from the camera centre (world px)
  function att(e) {
    if (!e || e.x === undefined || !HR.Render || !HR.Render.cam) return 1;
    const cx = HR.Render.cam.x + HR.Render.bw / 2, cy = HR.Render.cam.y + HR.Render.bh / 2;
    const d = Math.hypot(e.x - cx, e.y - cy);
    return HR.clamp(1.15 - d / 420, 0, 1);
  }
  Audio.play = function (name, v) {
    if (!Audio.ctx || Audio.vol <= 0 || Audio.ctx.state !== 'running') return;
    const fn = FX[name];
    if (!fn || v <= 0.02) return;
    // rate-limit identical sounds (machine guns of staples, many hits in one frame)
    const now = Audio.ctx.currentTime;
    if (Audio.last[name] && now - Audio.last[name] < 0.045) return;
    Audio.last[name] = now;
    try { fn(Math.min(1, v)); } catch (err) { /* ignore audio errors */ }
  };
  Audio.sfx = function (name, e) { Audio.play(name, att(e) * (e && e.v !== undefined ? e.v : 1)); };

  // hits and deaths choose a sound from the outcome
  Audio.onEvent = function (e, world) {
    if (e.e === 'boom') return; // the 'boom' sfx event already plays
    const h = world.hamById(e.id);
    const pos = h ? { x: h.x, y: h.y } : e;
    const v = att(pos);
    if (e.e === 'death') { if (e.cause === 'void') Audio.play('scream', Math.max(0.5, v)); else { Audio.play('splat', v); Audio.play('squeak', v); } return; }
    if (e.e !== 'hit') return;
    const outs = e.outs || [];
    const kinds = new Set(outs.map((o) => o.k));
    const t = e.t;
    if (kinds.has('burst') || kinds.has('bisect') || kinds.has('eyepop')) Audio.play('splat', v);
    if (kinds.has('break') || kinds.has('teeth')) Audio.play('crunch', v);
    if (kinds.has('sever')) Audio.play('slice', v);
    if (t === 'burn' || kinds.has('singe') || kinds.has('char')) Audio.play('sizzle', v);
    if (t === 'shock') Audio.play('zap', v);
    if (t === 'pierce') Audio.play('pierce', v);
    else if (t === 'slash' || t === 'bite') Audio.play('slice', v * 0.6);
    else if (t === 'crush' || t === 'fall') Audio.play('thud', v * 0.7);
    if (Math.random() < 0.6) Audio.play('squeak', v * 0.8);
  };

  // ---- music: a tiny chiptune loop scheduled ahead of time -----------------------------------
  const SCALE = [0, 2, 4, 7, 9];
  const BASS = [0, 0, 5, 5, 3, 3, 4, 4];
  Audio.startMusic = function () {
    if (Audio.musicOn || !Audio.ctx) return;
    Audio.musicOn = true;
    const ctx = Audio.ctx;
    const bpm = 132, step = 60 / bpm / 2;
    let next = ctx.currentTime + 0.2, i = 0;
    const r = HR.rng(1234);
    const melody = [];
    for (let k = 0; k < 64; k++) melody.push(r() < 0.72 ? SCALE[r.int(5)] + 12 * r.int(2) : null);
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const tick = () => {
      if (!Audio.ctx) return;
      while (next < ctx.currentTime + 0.25) {
        if (Audio.music > 0) {
          const bar = Math.floor(i / 8) % BASS.length;
          const root = 45 + [0, 5, 7, 3, 8, 7, 5, 2][bar] - 2;
          if (i % 2 === 0) tone('triangle', midi(root + (i % 4 === 0 ? 0 : 12)), midi(root + (i % 4 === 0 ? 0 : 12)), step * 1.6, 0.5, Audio.musicGain, next);
          const m = melody[i % 64];
          if (m !== null && (i % 64) < 56) tone('square', midi(root + 24 + m), midi(root + 24 + m), step * 0.8, 0.13, Audio.musicGain, next);
          if (i % 4 === 2) noise(0.03, 0.18, 'highpass', 7000, 7000, 1, Audio.musicGain, next);
          if (i % 8 === 0) tone('sine', 120, 45, 0.12, 0.45, Audio.musicGain, next);
        }
        next += step; i++;
      }
      setTimeout(tick, 60);
    };
    tick();
  };
})(typeof window !== 'undefined' ? window : globalThis);
