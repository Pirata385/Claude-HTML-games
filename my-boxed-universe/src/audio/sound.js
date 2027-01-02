// The player. Nothing is synthesised while the game runs: every sound is a finished strip of numbers (see bank.js), as in the
// other games of this collection. So the thread that plays has next to nothing to do, and a busy phone does not make it
// stutter. Way of a sound: strip -> loudness -> sounds, places or music -> glue -> ceiling -> soft edge -> volume.
import { clamp } from '../core/noise.js';
import { chorus } from './chorus.js';
import { cleanVoice } from '../workshop/voice.js';
import { SR } from './dsp.js';
import { Bank } from './bank.js';
import { NAMES, levelOf } from './recipes.js';
import { EVEN, MOST } from './loops.js';
// Those whose colour changes with their strength; the others only get louder.
const GRADED = new Set(['thunder', 'step', 'gust', 'thud', 'punch', 'thunderclap', 'bore', 'pop', 'splat', 'slice', 'shot', 'shotgun', 'cannon', 'creak', 'swing', 'bow', 'earth']), TUNED = new Set(['bless', 'horn', 'whistle', 'ringing', 'heart', 'sense', 'halt', 'charge', 'lamp', 'undo', 'lift']), LONG = new Set(['wave', 'sunder', 'thunderclap', 'rumble', 'ringing', 'mach', 'thunder', 'fall', 'charge', 'horn', 'bless', 'whistle', 'boom', 'start', 'whale']), ASIDE = new Set(['whale', 'creak', 'bird', 'cricket', 'drip', 'clang', 'cry', 'crackle']);
const EARLY = ['click', 'flaps', 'lamp', 'tap', 'door', 'paint', 'earth', 'dig', 'water', 'leaf', 'bless', 'horn', 'gust', 'jump', 'punch', 'swing', 'thud', 'chop', 'crash', 'cry', 'bird', 'cricket', 'fire', 'splat', 'crack', 'boom', 'thunder', 'bow', 'lift', 'throw'], VOICES = 22;
const curve = () => { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.85 ? a : 0.85 + 0.14 * Math.tanh((a - 0.85) / 0.14)); } return c; };
export class Sound {
  // reserve: 'auto', or 'long' for devices that still crackle: more is worked out ahead, and everything is heard a little later.
  constructor(volume, reserve = 'auto') { this.volume = volume; this.reserve = reserve; this.ctx = null; this.bank = new Bank(); this.loops = {}; this.voices = []; this.last = {}; this.next = 0; this.nextCall = 0; this.nextPuff = 0; this.env = null; this.calls = 0; this.skip = 0; this.tries = 0; }
  get on() { return !!this.ctx && this.ctx.state === 'running'; }
  // 32,000 numbers a second and the way meant for playing music, not the quickest one: that one breaks off as soon as the
  // processor is busy.
  _context() { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, hint = this.reserve === 'long' ? 0.25 : touch ? 0.1 : 'playback', all = [{ sampleRate: SR, latencyHint: hint }, { sampleRate: SR, latencyHint: 'playback' }, { latencyHint: 'playback' }, null].slice(this.skip); for (const o of all) { try { return o ? new A(o) : new A(); } catch (e) { this.skip++; } } return null; }
  start() { // must follow a click or key press
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !document.hidden) this.ctx.resume().catch(() => {}); return; } const c = this.ctx = this._context(); if (!c) return; this._build(c); try { /* some phones only wake up for a sound */ const k = c.createBufferSource(); k.buffer = c.createBuffer(1, 1, 22050); k.connect(c.destination); k.start(0); } catch (e) { /* never mind */ } if (c.state !== 'running') c.resume().catch(() => {}); this._watch(c);
    this.bank.open((d) => { const b = (this.ctx || c).createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }); if (!this.ready) { this.ready = true; this.bank.prepare([...['room', 'hum', 'wind', 'sea', 'crowd', 'fire', 'rain', 'still', 'motor', 'ray', 'below'].map((n) => [`~${n}`, { t: 'loop', name: n }, true]), ...EARLY.map((n) => this._order(n, 0.5)), ...[0.25, 1].map((k) => this._order('step', k))]); }
  }
  _build(c) {
    const node = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, comp = (t, k, r, a, l, to) => { const d = c.createDynamicsCompressor(); d.threshold.value = t; d.knee.value = k; d.ratio.value = r; d.attack.value = a; d.release.value = l; d.connect(to); return d; }; this.out = node(this.volume, c.destination); const edge = c.createWaveShaper(); edge.curve = curve(); edge.connect(this.out); const ceiling = comp(-2, 0, 20, 0.001, 0.08, edge), glue = comp(-16, 10, 3.5, 0.005, 0.2, node(0.75, ceiling)); /* with the head under water everything from above is dull: one filter for all of it, wide open as a rule */ const dull = this.dull = c.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 15000; dull.Q.value = 0.5; dull.connect(glue); this.wet = false; this.sfx = node(1, dull); this.places = node(1, glue); this.band = node(1, glue); this.loops = {}; this.voices = [];
  }
  // Some phones say that they play while their clock stands still. Then the next way is tried.
  _watch(c) { setTimeout(() => { if (this.ctx !== c || c.state !== 'running') return; const a = c.currentTime, t = performance.now(); setTimeout(() => { if (this.ctx !== c || c.state !== 'running' || document.hidden) return; if (c.currentTime - a < (performance.now() - t) / 1000 * 0.4 && this.tries++ < 2) { this.skip++; this._again(); } }, 1200); }, 600); }
  _again() { const c = this.ctx; this.ctx = null; if (c) c.close().catch(() => {}); this.start(); }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setReserve(k) { if (k === this.reserve) return; this.reserve = k; this.skip = 0; if (this.ctx) this._again(); }
  pause(on) { const c = this.ctx; if (!c) return; if (on) { this.out.gain.setTargetAtTime(0, c.currentTime, 0.02); setTimeout(() => { if (document.hidden && this.ctx === c) c.suspend().catch(() => {}); }, 110); } else c.resume().then(() => this.setVolume(this.volume)).catch(() => {}); }
  // ---- what goes on all the time
  _loop(name, v, rate = 1, slow = 0.5) {
    const c = this.ctx, t = c.currentTime, L = this.loops[name], want = v * EVEN[name]; if (!L) { if (want < 0.002) return; const b = this.bank.get(`~${name}`, { t: 'loop', name }, 1, null, true); if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; g.gain.value = 0; s.connect(g); g.connect(this.places); s.start(t, Math.random() * b.duration); g.gain.setTargetAtTime(want, t, slow); this.loops[name] = { s, g, want, rate, quiet: 0 }; return; }
    if (Math.abs(want - L.want) > 0.02 * L.want + 0.0015) { L.want = want; L.g.gain.setTargetAtTime(want < 0.002 ? 0 : want, t, slow); } if (Math.abs(rate - L.rate) > 0.015 * L.rate) { L.rate = rate; L.s.playbackRate.setTargetAtTime(rate, t, Math.min(slow, 0.2)); } if (want >= 0.002) L.quiet = 0; else if (!L.quiet) L.quiet = t; else if (t - L.quiet > slow * 6 + 1) { L.s.stop(); L.g.disconnect(); delete this.loops[name]; }
  }
  update(env) {
    this.env = env; if (!this.on) return; const t = this.ctx.currentTime; if (t - (this.heard || -1) < 0.09 && t >= (this.heard || 0)) return; this.heard = t; const gust = 0.75 + 0.25 * Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1), nat = chorus(env), sunk = clamp(env.sunk || 0, 0, 1), I = env.inside * (1 - 0.9 * sunk); if (sunk > 0.4 !== this.wet) { this.wet = !this.wet; this.dull.frequency.setTargetAtTime(this.wet ? 950 : 15000, t, 0.07); if (this.wet) this.nextWhale = t + 9 + Math.random() * 20; } this._loop('below', sunk * MOST.below);
    this._loop('wind', I * ((0.05 + 0.3 * env.high) * nat.air + 0.35 * (env.gale || 0)) * gust, clamp((320 + 420 * env.high * gust) / 420, 0.7, 1.9)); this._loop('sea', I * env.sea * nat.air * MOST.sea); this._loop('room', (1 - I) * MOST.room); this._loop('hum', (1 - I) * env.day * MOST.hum); this._loop('still', (env.deep || 0) * (1 - sunk) * MOST.still); this._loop('rain', I * (env.rain || 0) * MOST.rain); this._loop('fire', I * (env.fire || 0) * MOST.fire); this._loop('crowd', I * (env.town || 0) * MOST.crowd); this._loop('ray', Math.min(1.1, (env.beam || 0) * 0.5), clamp(1 / Math.max(0.6, env.beam || 1) ** 0.8, 0.4, 1.5), 0.04);
    /* far off in the open sea, and the timber of a ship that one stands on. deck: 0..1 how much it works */ if (this.wet && env.fathoms > 9 && t > this.nextWhale) { this.nextWhale = t + 24 + Math.random() * 50; this.play('whale', 0.5, 0.16 + 0.1 * Math.random()); } if (env.deck && t > (this.nextCreak || 0)) { this.nextCreak = t + 2.5 + Math.random() * 7 * (1.3 - env.deck); this.play('creak', 0.3, 0.1 + 0.16 * env.deck); }
    // engine: { k: car, plane, steam or rail, v: 0..1 how fast it runs, near: 0..1 }
    const E = env.engine, near = E ? E.near * I : 0, turn = E ? E.v : 0, steam = E && (E.k === 'steam' || E.k === 'rail'); this._loop('motor', E && !steam ? near * (0.05 + 0.05 * turn) : 0, E && !steam ? (E.k === 'plane' ? 62 * (1 + 0.7 * turn) : 38 * (1 + 2.1 * turn)) / 50 : this.loops.motor ? this.loops.motor.rate : 1, 0.12); if (steam && near > 0.05 && turn > 0.02 && t > this.nextPuff) { this.nextPuff = t + Math.max(0.09, 0.42 - 0.3 * turn) * (E.k === 'rail' ? 1.2 : 1); this.play(E.k === 'steam' ? 'puff' : 'clack', 0.5, 0.42 * near); }
    if (I > 0.3 && env.calls && t > this.nextCall) { this.nextCall = t + 3 + Math.random() * 6; this._call(env.calls.voice, 0.09 * env.calls.near, env.calls.pan); }
    if (t > this.next && I > 0.3) { this.next = t + 0.35 + Math.random() * (env.day > 0.4 ? 2.6 : 0.9); const q = Math.random(); if (q < nat.birds) this.play('bird', 0.5, 0.075 * I); else if (q < nat.crickets) this.play('cricket', 0.5, 0.05 * I); else if (Math.random() < nat.drips * 0.5) this.play('drip', 0.5, 0.075 * nat.drips); }
  }
  // ---- what happens once
  _order(name, k) { const l = GRADED.has(name) ? levelOf(k) : 0.5; return [`${name}/${l}`, { t: 'sfx', name, k: l }]; }
  play(name, k = 0.5, vol = 1) {
    if (!this.on || vol < 0.02 || !NAMES.includes(name)) return; const t = this.ctx.currentTime; if (t - (this.last[name] || -1) < 0.035) return; /* the same twice at once is only louder */ this.last[name] = t; const [key, order] = this._order(name, k), pan = ASIDE.has(name) ? Math.random() * 1.4 - 0.7 : 0, gain = vol * (GRADED.has(name) ? clamp(k / order.k, 0.6, 1.2) : 1), rate = TUNED.has(name) ? 1 : 0.95 + Math.random() * 0.1; const b = this.bank.get(key, order, LONG.has(name) ? 2 : 4, (late) => { if (this.on && this.ctx.currentTime - t < 0.35) this._voice(late, gain, rate, pan); }); if (b) this._voice(b, gain, rate, pan);
  }
  _call(voice, vol, pan = 0) { if (vol < 0.004) return; const v = cleanVoice(voice), key = `!${Object.values(v).map((q) => Math.round(q * 50)).join()}`, t = this.ctx.currentTime, go = (b) => this._voice(b, vol / 0.42, 0.95 + Math.random() * 0.1, pan), b = this.bank.get(key, { t: 'call', voice: v }, 3, (late) => { if (this.on && this.ctx.currentTime - t < 0.6) go(late); }); if (b) go(b); }
  // Heard at once, as on the bench or when somebody is touched.
  call(voice, vol = 0.16, pan = 0) { this.calls++; if (this.on) this._call(voice, vol, pan); }
  _voice(b, gain, rate, pan) {
    const c = this.ctx, t = c.currentTime; this.voices = this.voices.filter((q) => q.end > t); if (this.voices.length >= VOICES) { const q = this.voices.reduce((m, e) => (e.gain < m.gain ? e : m)); if (q.gain > gain) return; q.g.gain.setTargetAtTime(0, t, 0.008); try { q.s.stop(t + 0.05); } catch (e) { /* over already */ } this.voices.splice(this.voices.indexOf(q), 1); } const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(this.sfx); s.onended = () => { g.disconnect(); p.disconnect(); }; } else { g.connect(this.sfx); s.onended = () => g.disconnect(); } s.start(); this.voices.push({ s, g, gain, end: t + b.duration / rate });
  }
}
