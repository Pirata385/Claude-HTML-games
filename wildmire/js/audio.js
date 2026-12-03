// Wildmire — generative music and sound. Each biome has its own mode, tempo and voices; the cycle phase
// (day, dusk, night, storm) reshapes it, and special places (caves, ruins, water, dens) take over.
(function (WM) {
  'use strict';
  const U = WM.U;
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  };
  const PLACES = {
    cave:  { mode: 'phrygian', tempo: 52, pad: 'sine', pluck: 'sine', bell: true, density: 0.16, shift: -5, drip: true, cutoff: 900 },
    ruin:  { mode: 'minor', tempo: 58, pad: 'sawtooth', pluck: 'square', bell: false, density: 0.22, shift: -2, metal: true, cutoff: 1100 },
    water: { mode: 'lydian', tempo: 48, pad: 'sine', pluck: 'triangle', bell: true, density: 0.18, shift: 0, cutoff: 650 },
    den:   { mode: 'major', tempo: 54, pad: 'triangle', pluck: 'sine', bell: true, density: 0.3, shift: 7, cutoff: 1600 },
  };
  const PROGS = [[0, 5, 3, 4], [0, 3, 4, 0], [0, 6, 5, 4], [0, 2, 3, 4], [0, 4, 5, 3], [0, 3, 0, 4]];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function Sound() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.6, sfx: 0.8, amb: 0.7 };
    this.themeKey = null; this.theme = null; this.pending = null;
    this.step = 0; this.bar = 0; this.next = 0;
    this.danger = 0;
  }
  const S = Sound.prototype;

  S.init = function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.connect(ctx.destination);
    this.comp = ctx.createDynamicsCompressor(); this.comp.connect(this.master);
    this.music = ctx.createGain(); this.sfx = ctx.createGain(); this.amb = ctx.createGain();
    this.musicFade = ctx.createGain(); this.musicFade.connect(this.music);
    this.musicFilter = ctx.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 1400;
    this.musicFilter.connect(this.musicFade);
    this.music.connect(this.comp); this.sfx.connect(this.comp); this.amb.connect(this.comp);
    // reverb
    this.verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.verb.buffer = ir;
    this.verbGain = ctx.createGain(); this.verbGain.gain.value = 0.45;
    this.musicFade.connect(this.verb); this.verb.connect(this.verbGain); this.verbGain.connect(this.comp);
    this.sfxVerb = ctx.createGain(); this.sfxVerb.gain.value = 0.25; this.sfxVerb.connect(this.verb);
    // noise
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.amb); src.start();
      return { g, f };
    };
    this.wind = loop('bandpass', 380, 0.6);
    this.rain = loop('highpass', 1800, 0.5);
    this.waterAmb = loop('lowpass', 420, 1);
    this.applyVolume();
    this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 60);
  };
  S.applyVolume = function () {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.music.gain.value = this.vol.music * 0.5;
    this.sfx.gain.value = this.vol.sfx;
    this.amb.gain.value = this.vol.amb;
  };

  // Called every frame by the game with the current situation.
  S.setScene = function (biome, place, cycleName, rain, light, danger) {
    if (!this.ctx) return;
    const B = WM.BIOMES[biome];
    const key = (PLACES[place] ? place + ':' + biome : 'b:' + biome) + ':' + (cycleName === 'night' ? 'n' : 'd') + (rain > 0.5 ? 's' : '');
    this.danger += ((danger ? 1 : 0) - this.danger) * 0.05;
    if (key !== this.themeKey) {
      this.themeKey = key;
      const base = Object.assign({}, B.music);
      const P = PLACES[place];
      const th = P ? Object.assign(base, P, { root: B.music.root + P.shift }) : base;
      th.night = cycleName === 'night'; th.storm = rain > 0.5; th.dusk = cycleName === 'dusk' || cycleName === 'dawn';
      if (th.storm && th.mode === 'major') th.mode = 'dorian';
      if (th.night) { th.density *= 0.6; th.cutoff = (th.cutoff || 1400) * 0.7; }
      const rng = WM.RNG(U.hashStr(key.split(':').slice(0, 2).join(':')));
      th.prog = PROGS[Math.floor(rng() * PROGS.length)];
      th.motif = []; for (let i = 0; i < 8; i++) th.motif.push(rng() < 0.6 ? Math.floor(rng() * 7) : -1);
      this.crossfade(th);
    }
    // ambience
    const t = this.ctx.currentTime;
    const cave = place === 'cave' || place === 'ruin';
    this.wind.g.gain.setTargetAtTime((cave ? 0.05 : 0.12 + (B.key === 'ashen' ? 0.25 : 0) + rain * 0.2) * (place === 'water' ? 0.2 : 1), t, 0.8);
    this.wind.f.frequency.setTargetAtTime(cave ? 220 : 380 + rain * 200, t, 1);
    this.rain.g.gain.setTargetAtTime(cave ? rain * 0.03 : place === 'water' ? rain * 0.05 : rain * 0.22, t, 0.6);
    this.waterAmb.g.gain.setTargetAtTime(place === 'water' ? 0.35 : 0, t, 0.5);
    this.light = light;
    this.place = place;
  };
  S.crossfade = function (th) {
    const t = this.ctx.currentTime;
    if (!this.theme) { this.theme = th; this.musicFade.gain.setValueAtTime(0, t); this.musicFade.gain.linearRampToValueAtTime(1, t + 3); return; }
    this.musicFade.gain.cancelScheduledValues(t);
    this.musicFade.gain.setValueAtTime(this.musicFade.gain.value, t);
    this.musicFade.gain.linearRampToValueAtTime(0.0001, t + 1.6);
    this.pending = th; this.switchAt = t + 1.6;
  };

  S.schedule = function () {
    const ctx = this.ctx;
    if (!ctx || !this.theme) return;
    if (this.pending && ctx.currentTime >= this.switchAt) {
      this.theme = this.pending; this.pending = null; this.step = 0; this.bar = 0;
      this.next = Math.max(this.next, ctx.currentTime + 0.05);
      this.musicFade.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.musicFade.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
    }
    const th = this.theme;
    this.musicFilter.frequency.setTargetAtTime(th.cutoff || 1400, ctx.currentTime, 1);
    const stepDur = 60 / th.tempo / 4;
    while (this.next < ctx.currentTime + 0.25) {
      this.playStep(th, this.next, stepDur);
      this.next += stepDur;
      this.step++;
      if (this.step % 16 === 0) this.bar++;
    }
  };

  S.playStep = function (th, t, sd) {
    const scale = MODES[th.mode] || MODES.minor;
    const s = this.step % 16, bar = this.bar;
    const deg = th.prog[bar % th.prog.length];
    const note = (d, oct) => th.root + oct * 12 + scale[((d % 7) + 7) % 7] + Math.floor(d / 7) * 12;
    if (s === 0) {
      // pad chord for the bar
      const dur = sd * 16;
      for (const k of [0, 2, 4]) this.tone(mtof(note(deg + k, 0)), t, dur * 1.1, th.pad, 0.05, dur * 0.35, dur * 0.4, 6);
      // drone / bass
      this.tone(mtof(note(deg, -1)), t, dur, 'sine', 0.09, 0.4, dur * 0.3);
      if (th.storm) this.tone(mtof(th.root - 24), t, dur, 'sawtooth', 0.025, 1, 1, 0, 120);
    }
    // plucks / arpeggio
    const motifStep = th.motif[s % 8];
    const dens = th.density * (th.dusk ? 1.15 : 1);
    if (s % 2 === 0 && Math.random() < dens) {
      const d = motifStep >= 0 && (bar % 4 < 2) ? motifStep : deg + [0, 2, 4, 7][Math.floor(Math.random() * 4)];
      this.tone(mtof(note(d, 1)), t, sd * 3, th.pluck, 0.05, 0.005, sd * 2.5);
    }
    if (th.bell && s === 8 && Math.random() < 0.5) {
      const d = deg + [4, 7, 9, 11][Math.floor(Math.random() * 4)];
      const f = mtof(note(d, 2));
      this.tone(f, t, 2.5, 'sine', 0.035, 0.002, 2.4); this.tone(f * 2.76, t, 1.2, 'sine', 0.012, 0.002, 1.1);
    }
    if (th.drip && Math.random() < 0.05) this.tone(1200 + Math.random() * 1600, t, 0.12, 'sine', 0.04, 0.001, 0.1, 0, 0, true);
    if (th.metal && s % 8 === 4 && Math.random() < 0.3) this.noiseHit(t, 2600 + Math.random() * 2000, 0.05, 0.4, true);
    if (this.danger > 0.3 && s % 4 === 0) this.tone(55, t, 0.25, 'sine', 0.18 * this.danger, 0.005, 0.2);
  };

  S.tone = function (freq, t, dur, type, vol, att, rel, detune, cutoff, sfxBus) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (detune) o.detune.value = (Math.random() - 0.5) * detune * 2;
    let node = o;
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
    node.connect(g);
    g.connect(sfxBus ? this.sfx : this.musicFilter);
    if (sfxBus) g.connect(this.sfxVerb);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.max(0.002, att));
    g.gain.setTargetAtTime(0.0001, t + Math.max(att, dur - rel), Math.max(0.01, rel / 3));
    o.start(t); o.stop(t + dur + rel + 0.2);
  };
  S.noiseHit = function (t, freq, vol, dur, music, pan) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = ctx.createGain();
    src.connect(f); f.connect(g);
    let out = g;
    if (pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = U.clamp(pan, -1, 1); g.connect(p); out = p; }
    out.connect(music ? this.musicFilter : this.sfx);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  };

  // A creature call shaped by its species.
  S.call = function (sp, vol, pan) {
    if (!this.ctx || vol < 0.02) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.01, f0 = sp.callPitch;
    const o = ctx.createOscillator(), g = ctx.createGain();
    let out = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = U.clamp(pan, -1, 1); g.connect(p); out = p; }
    out.connect(this.sfx); out.connect(this.sfxVerb);
    o.connect(g);
    const v = 0.12 * vol;
    g.gain.setValueAtTime(0.0001, t);
    let dur = 0.3;
    switch (sp.callShape) {
      case 'chirp': o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.8, t + 0.12); dur = 0.16; break;
      case 'trill': {
        o.type = 'sine'; o.frequency.value = f0 * 1.4; dur = 0.45;
        const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 28; lg.gain.value = f0 * 0.25; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1);
        break;
      }
      case 'hoot': o.type = 'sine'; o.frequency.setValueAtTime(f0 * 0.6, t); o.frequency.linearRampToValueAtTime(f0 * 0.5, t + 0.4); dur = 0.5; break;
      case 'croak': {
        o.type = 'square'; o.frequency.value = f0 * 0.35; dur = 0.35;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = f0 * 2; o.disconnect(); o.connect(f); f.connect(g);
        const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 18; lg.gain.value = v * 0.8; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + 0.1);
        break;
      }
      default: o.type = 'sine'; o.frequency.setValueAtTime(f0 * 1.2, t); o.frequency.linearRampToValueAtTime(f0 * 1.9, t + 0.15); o.frequency.linearRampToValueAtTime(f0 * 1.3, t + 0.32); dur = 0.36;
    }
    g.gain.linearRampToValueAtTime(v, t + 0.02);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.15);
    o.start(t); o.stop(t + dur + 0.2);
  };
  S.sfxPlay = function (name, vol, pan) {
    if (!this.ctx || vol < 0.02) return;
    const t = this.ctx.currentTime + 0.005;
    vol = vol === undefined ? 1 : vol;
    switch (name) {
      case 'bite': this.noiseHit(t, 900, 0.35 * vol, 0.12, false, pan); this.tone(160, t, 0.08, 'square', 0.06 * vol, 0.002, 0.05, 0, 600, true); break;
      case 'hurt': this.tone(320, t, 0.18, 'sawtooth', 0.07 * vol, 0.002, 0.15, 0, 900, true); break;
      case 'eat': for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.09, 1800, 0.12 * vol, 0.05, false, pan); break;
      case 'jump': this.tone(300, t, 0.1, 'sine', 0.05 * vol, 0.005, 0.08, 0, 0, true); break;
      case 'land': this.noiseHit(t, 300, 0.12 * vol, 0.08, false, pan); break;
      case 'splash': this.noiseHit(t, 1200, 0.25 * vol, 0.35, false, pan); this.noiseHit(t + 0.05, 600, 0.15 * vol, 0.3, false, pan); break;
      case 'flap': this.noiseHit(t, 500, 0.08 * vol, 0.08, false, pan); break;
      case 'death': this.tone(220, t, 1.2, 'triangle', 0.1 * vol, 0.01, 1, 0, 0, true); this.tone(110, t + 0.2, 1.4, 'sine', 0.1 * vol, 0.01, 1.2, 0, 0, true); break;
      case 'birth': for (let i = 0; i < 3; i++) this.tone(660 * Math.pow(1.25, i), t + i * 0.12, 0.4, 'sine', 0.05 * vol, 0.01, 0.3, 0, 0, true); break;
      case 'ui': this.tone(880, t, 0.06, 'square', 0.03 * vol, 0.002, 0.04, 0, 2000, true); break;
      case 'pipe': this.noiseHit(t, 400, 0.3 * vol, 0.6); this.tone(90, t, 0.5, 'sine', 0.1 * vol, 0.05, 0.4, 0, 0, true); break;
      case 'spit': this.noiseHit(t, 2200, 0.2 * vol, 0.1, false, pan); break;
      case 'flash': this.tone(1320, t, 0.5, 'sine', 0.08 * vol, 0.005, 0.45, 0, 0, true); this.tone(1980, t, 0.4, 'sine', 0.04 * vol, 0.005, 0.35, 0, 0, true); break;
    }
  };

  WM.Sound = Sound;
})(globalThis.WM = globalThis.WM || {});
