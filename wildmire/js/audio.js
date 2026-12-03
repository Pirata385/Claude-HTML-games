// Wildmire — sound. The same engine as the collection's other games:
//  · Music and ambience are recorded (audio/*.mp3, made by tools/audio-render from the synth Água-Tinta uses)
//    and played the way Ring of Beakers plays its soundtrack: decoded buffers in a Web Audio context of their own
//    at 32 kHz with a 'playback' latency hint (large buffers, so a busy frame never makes it stutter), looping
//    between the exact loop points in js/audio-manifest.js, with crossfades. Only the track that is playing (and
//    the one fading out) is kept decoded. Opened straight from disk (file://), where the files cannot be fetched,
//    it falls back to <audio> elements.
//  · Effects and creature calls are short one-shot synth voices, as in Ring of Beakers' audio.js, with a voice cap.
// Nothing is scheduled per frame: setScene() only picks which track and which ambience levels are wanted.
(function (WM) {
  'use strict';
  const U = WM.U;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const PLACES = { cave: 1, ruin: 1, water: 1, den: 1 };
  const AMB = ['wind', 'rain', 'water', 'cave'];
  const FADE_IN = 2.5, FADE_OUT = 2.5, HOLD = 1.2;  // seconds; a new scene must hold for HOLD before the music follows
  const man = (id) => (WM.AUDIO_MANIFEST || {})[id];

  // Safari: game sound that mixes with other apps' audio (and stays quiet on silent)
  try { if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* not there */ }

  function Sound() {
    this.ctx = null;            // effects context (also the "sound is on" flag the game checks)
    this.mctx = null;           // music + ambience context
    this.vol = { master: 0.8, music: 0.6, sfx: 0.8, amb: 0.7 };
    this.useWA = false;
    this.cache = new Map();     // id -> Promise<AudioBuffer>
    this.cur = null; this.fading = [];
    this.want = null; this.wantSince = 0; this.lastSwitch = -99;
    this.amb = {}; this.ambTarget = { wind: 0, rain: 0, water: 0, cave: 0 };
    this.voices = [];
    this.danger = 0; this.beatT = 0;
    this.hidden = false;
  }
  const S = Sound.prototype;
  const now = () => performance.now() / 1000;

  S.init = function () {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { this.ctx = new AC(); } catch (e2) { return; } }
    const c = this.ctx;
    this.comp = c.createDynamicsCompressor(); this.comp.connect(c.destination);
    this.sfxG = c.createGain(); this.sfxG.connect(this.comp);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.useWA = !!(window.fetch && location.protocol !== 'file:');
    if (this.useWA) {
      try { this.mctx = new AC({ sampleRate: 32000, latencyHint: 'playback' }); } catch (e) { this.mctx = new AC(); }
      this.musicG = this.mctx.createGain(); this.musicG.connect(this.mctx.destination);
      this.ambG = this.mctx.createGain(); this.ambG.connect(this.mctx.destination);
    }
    for (const a of AMB) this.amb[a] = this.track('amb-' + a, true);
    this.applyVolume();
    this.timer = setInterval(() => this.tick(), 100);
    const retry = () => this.resume();
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, retry, { passive: true });
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; this.resume(); });
    this.resume();
  };
  // contexts wait for a tap before they may sound, and go quiet while the game is hidden
  S.resume = function () {
    for (const c of [this.ctx, this.mctx]) {
      if (!c) continue;
      if (this.hidden) { if (c.state === 'running' && c.suspend) c.suspend(); continue; }
      if (c.state !== 'running') { const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
    }
    if (!this.useWA) for (const t of this.allTracks()) t.play && t.play();
  };
  S.allTracks = function () { return [this.cur && this.cur.track, ...this.fading.map((f) => f.track), ...AMB.map((a) => this.amb[a])].filter(Boolean); };
  S.applyVolume = function () {
    if (!this.ctx) return;
    this.sfxG.gain.value = this.vol.master * this.vol.sfx;
    if (this.musicG) { this.musicG.gain.value = this.vol.master * this.vol.music * 0.55; this.ambG.gain.value = this.vol.master * this.vol.amb; }
  };
  // the element fallback has no buses: its volumes are multiplied in here
  S.busLevel = function (amb) { return this.useWA ? 1 : this.vol.master * (amb ? this.vol.amb : this.vol.music * 0.55); };

  // ---------------------------------------------------------------- recorded tracks
  S.load = function (id) {
    if (!this.cache.has(id)) {
      const e = man(id), c = this.mctx;
      this.cache.set(id, fetch(e.file)
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); })));
    }
    return this.cache.get(id);
  };
  // keep only what is playing or fading (and the small ambience loops) decoded
  S.forget = function () {
    const keep = new Set([this.cur && this.cur.id, ...this.fading.map((f) => f.id), ...AMB.map((a) => 'amb-' + a)]);
    for (const k of [...this.cache.keys()]) if (!keep.has(k)) this.cache.delete(k);
  };
  // A looping track: {set(level 0..1), stop()}. Web Audio buffer, or an <audio> element when opened from disk.
  S.track = function (id, amb) {
    const e = man(id);
    if (!e) return null;
    const lvl = (v) => clamp01(v * (e.gain || 1) * this.busLevel(amb));
    if (this.useWA) {
      const c = this.mctx, g = c.createGain(), t = { src: null, stopped: false };
      g.gain.value = 0; g.connect(amb ? this.ambG : this.musicG);
      this.load(id).then((buf) => {
        if (t.stopped) return;
        const s = c.createBufferSource();
        s.buffer = buf; s.loop = true; s.loopStart = e.loopStart; s.loopEnd = e.loopEnd;
        s.connect(g); s.start(0, e.loopStart); t.src = s;
      }, () => { if (!t.stopped) { this.useWA = false; this.cache.clear(); this.rebuild(); } });
      return {
        set: (v) => { const x = lvl(v); if (Math.abs(g.gain.value - x) > 1e-4) g.gain.value = x; },
        stop: () => { t.stopped = true; if (t.src) { try { t.src.stop(); } catch (err) { /* already */ } } try { g.disconnect(); } catch (err) { /* gone */ } },
      };
    }
    const el = new Audio(e.file);
    el.preload = 'auto'; el.volume = 0;
    let blocked = false;
    const play = () => { if (this.hidden || el.volume <= 0.001) return; if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => { blocked = true; }); } };
    // loop between the loop points: the file carries a copy of the loop's start after loopEnd, so a late jump is seamless
    const iv = setInterval(() => { if (!el.paused && el.currentTime >= e.loopEnd) el.currentTime -= e.loopEnd - e.loopStart; }, 50);
    el.addEventListener('ended', () => { el.currentTime = e.loopStart; play(); });
    return {
      play: () => { blocked = false; play(); },
      set: (v) => {
        const x = lvl(v);
        el.volume = x;
        if (x <= 0.001 && !el.paused) el.pause(); else if (x > 0.001 && el.paused && !blocked && !this.hidden) play();
      },
      stop: () => { clearInterval(iv); el.pause(); el.src = ''; },
    };
  };
  // after a fetch failure: rebuild everything as <audio> elements
  S.rebuild = function () {
    for (const t of this.allTracks()) t.stop();
    for (const a of AMB) this.amb[a] = this.track('amb-' + a, true);
    const id = this.cur && this.cur.id;
    this.cur = null; this.fading = [];
    if (id) this.startMusic(id);
  };
  S.startMusic = function (id) {
    if (this.cur) { this.cur.out = now(); this.cur.from = this.cur.g; this.fading.push(this.cur); }
    const track = this.track(id, false);
    this.cur = track ? { id, track, t0: now(), g: 0 } : null;
    this.lastSwitch = now();
    if (this.useWA) this.forget();
  };
  // fades, ambience levels and the danger heartbeat, ten times a second
  S.tick = function () {
    const t = now();
    if (this.want && (!this.cur || this.cur.id !== this.want) && t - this.wantSince >= (this.cur ? HOLD : 0)) this.startMusic(this.want);
    if (this.cur) { this.cur.g = Math.min(1, (t - this.cur.t0) / FADE_IN); this.cur.track.set(this.cur.g); }
    for (const f of this.fading.slice()) {
      const g = f.from * (1 - (t - f.out) / FADE_OUT);
      if (g <= 0) { f.track.stop(); this.fading.splice(this.fading.indexOf(f), 1); if (this.useWA) this.forget(); } else f.track.set(g);
    }
    for (const a of AMB) {
      const tr = this.amb[a]; if (!tr) continue;
      tr.lv = (tr.lv || 0) + (this.ambTarget[a] - (tr.lv || 0)) * 0.12;
      tr.set(tr.lv);
    }
    if (this.danger > 0.3 && t - this.beatT > 0.78) { this.beatT = t; this.sfxPlay('heart', 0.35 + 0.4 * this.danger); }
  };

  // The game tells us where the listener is; we pick the music and the ambience levels.
  // musicId (optional) overrides the music the scene would pick (the title screen plays its own theme).
  S.setScene = function (biome, place, cycleName, rain, light, danger, musicId) {
    if (!this.ctx) return;
    const B = WM.BIOMES[biome] || WM.BIOMES[0];
    let id;
    if (PLACES[place]) id = 'music-' + place;
    else if (rain > 0.55) id = 'music-storm';
    else id = 'music-' + B.key + (cycleName === 'night' ? '-night' : '');
    this.setMusic(musicId || id);
    const cave = place === 'cave', water = place === 'water', ruin = place === 'ruin', den = place === 'den';
    const T = this.ambTarget;
    T.wind = den ? 0 : cave ? 0.12 : (0.3 + (B.key === 'ashen' ? 0.4 : 0) + rain * 0.3) * (water ? 0.15 : ruin ? 0.6 : 1);
    T.rain = den ? rain * 0.15 : cave ? rain * 0.08 : water ? rain * 0.12 : rain * 0.85;
    T.water = water ? 0.8 : 0;
    T.cave = cave ? 0.75 : ruin ? 0.3 : 0;
    this.danger = danger ? 1 : 0;
  };
  S.setMusic = function (id) {
    if (!man(id)) return;
    if (id !== this.want) { this.want = id; this.wantSince = now(); }
  };
  // (for checks) what is playing
  S.status = function () {
    return { engine: this.useWA ? 'webaudio' : 'element', music: this.cur && this.cur.id, want: this.want, fading: this.fading.length,
      decoded: [...this.cache.keys()], amb: Object.fromEntries(AMB.map((a) => [a, +(((this.amb[a] || {}).lv) || 0).toFixed(2)])),
      ctx: this.ctx && this.ctx.state, mctx: this.mctx && this.mctx.state, voices: this.voices.length };
  };

  // ---------------------------------------------------------------- one-shot voices (Ring of Beakers style)
  // Returns false when too many voices are already sounding (low-priority sounds are dropped).
  S.room = function (end, prio) {
    const t = this.ctx.currentTime;
    this.voices = this.voices.filter((e) => e > t);
    if (this.voices.length >= 18 && !prio) return false;
    this.voices.push(end);
    return true;
  };
  S.out = function (pan) {
    if (pan === undefined || !this.ctx.createStereoPanner) return this.sfxG;
    const p = this.ctx.createStereoPanner(); p.pan.value = U.clamp(pan, -1, 1); p.connect(this.sfxG);
    return p;
  };
  // one note. o: { type, vol, to (slide to this frequency), at (delay), attack, vib: [rate, depth], bp: [freq, q], out }
  S.tone = function (f, dur, o) {
    const c = this.ctx, t = c.currentTime + 0.005 + (o.at || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, f), t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    const v = o.vol === undefined ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.attack || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (o.vib) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = o.vib[0]; lg.gain.value = f * o.vib[1];
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.02);
    }
    if (o.bp) { const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = o.bp[0]; bf.Q.value = o.bp[1] || 4; osc.connect(bf); bf.connect(g); }
    else osc.connect(g);
    g.connect(o.out || this.sfxG);
    osc.start(t); osc.stop(t + dur + 0.02);
  };
  S.noise = function (dur, o) {
    const c = this.ctx, t = c.currentTime + 0.005 + (o.at || 0), src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    src.buffer = this.noiseBuf; src.loop = true;
    f.type = o.band ? 'bandpass' : o.high ? 'highpass' : 'lowpass'; f.frequency.setValueAtTime(o.freq || 1200, t); f.Q.value = o.q || 0.8;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = o.vol === undefined ? 0.3 : o.vol;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.out || this.sfxG);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  };

  // A creature call, shaped by its species' kind of voice and pitched by its size. No two are quite alike.
  const rnd = (a, b) => a + Math.random() * (b - a);
  const CALLS = {
    chirp: (s, p, o) => { const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) s.tone(p * rnd(1.7, 2.1), 0.07, { type: 'sine', vol: 0.12, at: i * 0.09, to: p * 2.6, out: o }); },
    trill: (s, p, o) => s.tone(p * 1.6, 0.45, { type: 'square', vol: 0.05, vib: [36, 0.07], bp: [p * 3, 3], attack: 0.04, out: o }),
    hoot: (s, p, o) => { const h = Math.max(110, p * 0.55); s.tone(h, 0.3, { type: 'sine', vol: 0.18, attack: 0.05, out: o }); s.tone(h * 0.94, 0.4, { type: 'sine', vol: 0.15, at: 0.4, attack: 0.05, out: o }); },
    croak: (s, p, o) => s.tone(Math.max(70, p * 0.4), 0.3, { type: 'sawtooth', vol: 0.1, vib: [30, 0.1], bp: [Math.max(300, p * 1.2), 2], out: o }),
    whistle: (s, p, o) => { s.tone(p * 1.9, 0.18, { type: 'sine', vol: 0.12, to: p * 2.8, out: o }); s.tone(p * 2.6, 0.22, { type: 'sine', vol: 0.1, at: 0.2, to: p * 1.9, out: o }); },
    warble: (s, p, o) => s.tone(p * 1.2, 0.35, { type: 'sine', vol: 0.13, to: p * 1.8, vib: [8, 0.04], out: o }),
    screech: (s, p, o) => { s.tone(p * 2.4, 0.35, { type: 'sawtooth', vol: 0.09, to: p * 1.5, out: o }); s.noise(0.25, { freq: p * 3, vol: 0.06, band: true, out: o }); },
    roar: (s, p, o) => { s.tone(Math.max(55, p * 0.4), 0.8, { type: 'sawtooth', vol: 0.13, to: 45, vib: [14, 0.1], bp: [500, 1.4], out: o }); s.noise(0.8, { freq: 500, vol: 0.12, out: o }); },
    click: (s, p, o) => { const n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) s.noise(0.03, { freq: 1800 + p, vol: 0.22, band: true, q: 3, at: i * 0.06, out: o }); },
    boom: (s, p, o) => { const b = Math.max(45, p * 0.3); s.tone(b, 0.3, { type: 'sine', vol: 0.3, to: b * 0.8, out: o }); s.tone(b, 0.3, { type: 'sine', vol: 0.26, at: 0.36, to: b * 0.8, out: o }); },
    buzz: (s, p, o) => s.tone(p * 1.4, 0.35, { type: 'sawtooth', vol: 0.06, vib: [55, 0.05], bp: [p * 2.5, 2], out: o }),
    hiss: (s, p, o) => s.noise(0.5, { freq: 3800, vol: 0.18, high: true, out: o }),
  };
  S.call = function (sp, vol, pan) {
    if (!this.ctx || vol < 0.02 || this.vol.sfx <= 0) return;
    if (!this.room(this.ctx.currentTime + 0.8, false)) return;
    const o = this.out(pan), g = this.ctx.createGain();
    g.gain.value = Math.min(1.5, vol * 1.4); g.connect(o);
    (CALLS[sp.callShape] || CALLS.warble)(this, sp.callPitch * rnd(0.94, 1.06), g);
  };

  const SFX = {
    bite: (s, v, o) => { s.noise(0.08, { freq: 1100, vol: 0.35 * v, band: true, out: o }); s.tone(180, 0.08, { type: 'square', vol: 0.08 * v, to: 90, out: o }); },
    hurt: (s, v, o) => s.tone(340, 0.2, { type: 'sawtooth', vol: 0.09 * v, to: 180, out: o }),
    eat: (s, v, o) => { for (let i = 0; i < 3; i++) s.noise(0.05, { freq: 1800, vol: 0.14 * v, band: true, at: i * 0.09, out: o }); },
    jump: (s, v, o) => s.tone(300, 0.1, { type: 'sine', vol: 0.06 * v, to: 420, out: o }),
    land: (s, v, o) => s.noise(0.08, { freq: 300, vol: 0.14 * v, out: o }),
    splash: (s, v, o) => { s.noise(0.4, { freq: 2600, to: 500, vol: 0.28 * v, out: o }); },
    flap: (s, v, o) => s.noise(0.08, { freq: 500, vol: 0.09 * v, band: true, out: o }),
    death: (s, v, o) => { s.tone(220, 1.2, { type: 'triangle', vol: 0.12 * v, to: 150, out: o }); s.tone(110, 1.4, { type: 'sine', vol: 0.12 * v, at: 0.2, to: 80, out: o }); },
    birth: (s, v, o) => { for (let i = 0; i < 3; i++) s.tone(660 * Math.pow(1.25, i), 0.35, { type: 'sine', vol: 0.07 * v, at: i * 0.12, out: o }); },
    ui: (s, v, o) => s.tone(880, 0.05, { type: 'square', vol: 0.04 * v, out: o }),
    pipe: (s, v, o) => { s.noise(0.6, { freq: 400, to: 160, vol: 0.32 * v, out: o }); s.tone(90, 0.5, { type: 'sine', vol: 0.14 * v, to: 60, out: o }); },
    spit: (s, v, o) => s.noise(0.12, { freq: 2200, vol: 0.22 * v, band: true, out: o }),
    flash: (s, v, o) => { s.tone(1320, 0.5, { type: 'sine', vol: 0.09 * v, out: o }); s.tone(1980, 0.4, { type: 'sine', vol: 0.05 * v, out: o }); },
    heart: (s, v, o) => { s.tone(62, 0.16, { type: 'sine', vol: 0.3 * v, to: 45, out: o }); s.tone(58, 0.18, { type: 'sine', vol: 0.22 * v, at: 0.2, to: 42, out: o }); },
  };
  S.sfxPlay = function (name, vol, pan) {
    vol = vol === undefined ? 1 : vol;
    if (!this.ctx || vol < 0.02 || this.vol.sfx <= 0) return;
    const f = SFX[name];
    if (!f || !this.room(this.ctx.currentTime + 0.6, name === 'ui' || name === 'hurt' || name === 'death')) return;
    f(this, vol, this.out(pan));
  };

  WM.Sound = Sound;
})(globalThis.WM = globalThis.WM || {});
