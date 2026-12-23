// The band. Plays what score.js writes, a little ahead of time, on instruments made of a few oscillators each. A piece has
// its own volume, so that one mood can fade while the next begins; between pieces it is quiet and the world is heard.
import { compose } from './score.js';
const hz = (m) => 440 * 2 ** ((m - 69) / 12), URGENT = new Set(['danger', 'war', 'doom']);
// a: attack, r: how long it rings after the note, w: [shape, times the pitch, strength], cut: low pass in multiples of the pitch.
const VOICE = {
  box: { a: 0.002, r: 1.7, w: [['sine', 1, 0.6], ['sine', 3.01, 0.13], ['sine', 5.4, 0.04]], v: 0.68 }, harp: { a: 0.003, r: 0.9, w: [['triangle', 1, 0.6], ['sine', 2, 0.12]], v: 0.42 }, felt: { a: 0.008, r: 1.5, w: [['sine', 1, 0.6], ['triangle', 1.001, 0.25]], cut: 5, v: 0.72 },
  flute: { a: 0.07, r: 0.16, hold: 0.85, w: [['sine', 1, 0.6], ['triangle', 1, 0.12], ['sine', 2, 0.05]], shake: 0.006, v: 0.46 }, reed: { a: 0.02, r: 0.1, hold: 0.7, w: [['square', 1, 0.16], ['triangle', 1, 0.4]], cut: 6, shake: 0.004, v: 0.38 }, horn: { a: 0.09, r: 0.35, hold: 0.8, w: [['sawtooth', 1, 0.4], ['triangle', 0.5, 0.25]], cut: 4.5, v: 0.48 },
  pad: { a: 1.1, r: 1.8, hold: 0.9, w: [['triangle', 0.997, 0.3], ['triangle', 1.004, 0.3]], cut: 4, v: 0.3 }, choir: { a: 1.6, r: 2.6, hold: 0.9, w: [['sine', 0.998, 0.4], ['sine', 1.003, 0.4], ['triangle', 2.002, 0.05]], shake: 0.003, v: 0.34 }, growl: { a: 0.05, r: 0.3, hold: 0.7, w: [['sawtooth', 0.5, 0.35], ['sawtooth', 0.503, 0.3]], cut: 5, v: 0.38 },
  bass: { a: 0.012, r: 0.35, hold: 0.55, w: [['triangle', 1, 0.6], ['sine', 1, 0.4]], cut: 5, v: 0.42 }, pulse: { a: 0.006, r: 0.08, hold: 0.5, w: [['sawtooth', 1, 0.35], ['triangle', 1, 0.5]], cut: 6, v: 0.6 }, drone: { a: 1.8, r: 2.5, hold: 0.95, w: [['triangle', 1, 0.5], ['sine', 0.5, 0.3]], cut: 4, v: 0.4 },
};
export class Music {
  constructor(sound) { this.s = sound; this.volume = 0.6; this.mood = ''; this.want = ''; this.since = 0; this.play = null; this.wait = 3; this.no = new Map(); this.last = 0; }
  setVolume(v) { this.volume = v; if (this.out) this.out.gain.setTargetAtTime(v * 0.55, this.s.ctx.currentTime, 0.1); }
  // Everything goes through one echo, as if the box had walls.
  _open() { const c = this.s.ctx; this.out = c.createGain(); this.out.gain.value = this.volume * 0.55; this.out.connect(this.s.out); this.wet = c.createGain(); this.wet.gain.value = 0.3; const d = c.createDelay(1), f = c.createBiquadFilter(), g = c.createGain(); d.delayTime.value = 0.37; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0.42; this.wet.connect(d); d.connect(f); f.connect(g); g.connect(d); f.connect(this.out); }
  // mood: what is going on; seed and kind: of the world. Called often; it plans only a moment ahead.
  update(mood, seed, kind) {
    const c = this.s.ctx; if (!c || c.state !== 'running') return; if (!this.out) this._open(); const t = c.currentTime, dt = Math.min(0.5, t - (this.last || t)); this.last = t; if (this.volume <= 0.001) { if (this.play) this._fade(0.2); return; }
    if (mood !== this.want) { this.want = mood; this.since = 0; } this.since += dt; const now = this.mood, key = `${seed}|${kind}`, other = mood !== now || (key !== this.key && now !== 'basement'), patience = URGENT.has(mood) ? 0.7 : URGENT.has(now) ? 7 : 2.5; if (other && this.since > patience) { if (this.play) this._fade(URGENT.has(mood) ? 0.9 : 2.8); this.mood = mood; this.key = key; this.wait = URGENT.has(mood) ? 0.5 : 2.5; }
    if (!this.play) { if (!this.mood || (this.wait -= dt) > 0) return; const n = this.no.get(this.mood) || 0; this.no.set(this.mood, n + 1); const piece = compose(this.mood, seed, n, kind), bus = c.createGain(); bus.gain.value = 1; bus.connect(this.out); bus.connect(this.wet); this.play = { piece, bus, i: 0, t0: t + 0.15, beat: 60 / piece.bpm }; }
    const P = this.play, L = P.piece.notes; while (P.i < L.length && P.t0 + L[P.i].t * P.beat < t + 0.7) { const q = L[P.i++], at = P.t0 + q.t * P.beat; if (at > t - 0.1) this._note(P.bus, Math.max(at, t + 0.005), q, q.d * P.beat); } if (P.i >= L.length && t > P.t0 + P.piece.beats * P.beat + 1.5) { const [lo, hi] = P.piece.rest; this.wait = lo + Math.random() * (hi - lo); this._fade(1.5); }
  }
  _fade(s) { const p = this.play, t = this.s.ctx.currentTime; this.play = null; p.bus.gain.cancelScheduledValues(t); p.bus.gain.setTargetAtTime(0, t, s / 3); setTimeout(() => p.bus.disconnect(), s * 1000 + 3500); }
  _note(bus, t, q, d) {
    const c = this.s.ctx; if (!q.f) { this._beat(bus, t, q); return; } const I = VOICE[q.i], f = hz(q.f), g = c.createGain(), V = q.v * I.v * (q.f > 80 ? 0.75 : 1), held = I.hold ? Math.max(I.a, d) : 0, end = t + held + I.r; let into = g; g.gain.setValueAtTime(0.0001, t); if (I.hold) { g.gain.linearRampToValueAtTime(V, t + I.a); g.gain.setValueAtTime(V, t + Math.max(I.a, held * 0.6)); g.gain.linearRampToValueAtTime(V * I.hold, t + held); g.gain.exponentialRampToValueAtTime(0.0001, end); } else { g.gain.linearRampToValueAtTime(V, t + I.a); g.gain.exponentialRampToValueAtTime(0.0001, end); }
    if (I.cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = Math.min(7000, f * I.cut); l.Q.value = 0.4; l.connect(g); into = l; } let lfo = null; if (I.shake && d > 0.5) { lfo = c.createOscillator(); lfo.frequency.value = 5.1; lfo.start(t); lfo.stop(end + 0.05); } for (const [type, k, w] of I.w) { const o = c.createOscillator(), z = c.createGain(); o.type = type; o.frequency.value = f * k; z.gain.value = w; o.connect(z); z.connect(into); if (lfo) { const m = c.createGain(); m.gain.setValueAtTime(0, t); m.gain.linearRampToValueAtTime(f * k * I.shake, t + Math.min(d, 0.6)); lfo.connect(m); m.connect(o.frequency); } o.start(t); o.stop(end + 0.05); } g.connect(bus);
  }
  // A hand on a skin, a shaker, a small wooden tick.
  _beat(bus, t, q) {
    const c = this.s.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), K = { drum: ['lowpass', 320, 0.16, 1.3], shake: ['highpass', 5200, 0.06, 0.16], tick: ['bandpass', 1900, 0.04, 0.3] }[q.i]; n.buffer = this.s.noise; f.type = K[0]; f.frequency.value = K[1]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(q.v * K[3], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + K[2]); n.connect(f); f.connect(g); g.connect(bus); n.start(t, Math.random() * 2); n.stop(t + K[2] + 0.02); if (q.i !== 'drum') return;
    const o = c.createOscillator(), z = c.createGain(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.14); z.gain.setValueAtTime(0.0001, t); z.gain.linearRampToValueAtTime(q.v * 0.5, t + 0.005); z.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(z); z.connect(bus); o.start(t); o.stop(t + 0.32);
  }
}
