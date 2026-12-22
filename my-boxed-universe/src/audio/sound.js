// All sound is made on the spot: wind, sea, birds, crickets, the hum of the bulb, cardboard and earth.
import { clamp } from '../core/noise.js';
export class Sound {
  constructor(volume) { this.volume = volume; this.ctx = null; this.next = 0; this.env = { inside: 0, day: 1, sea: 0, green: 0, high: 0, cold: 0, menu: 1 }; }
  start() { // must follow a click or key press
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.volume; const lim = c.createDynamicsCompressor(); this.out.connect(lim); lim.connect(c.destination);
    const n = c.sampleRate * 3, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < n; i++) { p = p * 0.86 + (Math.random() * 2 - 1) * 0.3; d[i] = p; }
    const loop = (type, freq, q) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.out); s.start(0, Math.random() * 2); return { f, g }; };
    this.wind = loop('bandpass', 420, 0.7); this.sea = loop('lowpass', 520, 0.3); this.room = loop('lowpass', 150, 0.5); const o = c.createOscillator(), o2 = c.createOscillator(), g = this.hum = c.createGain(); o.frequency.value = 120; o2.frequency.value = 240; o2.type = 'triangle'; g.gain.value = 0; o.connect(g); o2.connect(g); g.connect(this.out); o.start(); o2.start();
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  pause(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  update(env) {
    this.env = env; if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.6), gust = 0.75 + 0.25 * Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1); set(this.wind.g.gain, env.inside * (0.05 + 0.3 * env.high) * gust); set(this.wind.f.frequency, 320 + 420 * env.high * gust); set(this.sea.g.gain, env.inside * env.sea * 0.4 * (0.7 + 0.3 * Math.sin(t * 0.55))); set(this.room.g.gain, (1 - env.inside) * 0.22); set(this.hum.gain, (1 - env.inside) * env.day * 0.012);
    if (t > this.next && env.inside > 0.3) { this.next = t + 0.35 + Math.random() * (env.day > 0.4 ? 2.6 : 0.9); if (env.green > 0.2 && Math.random() < env.green) { if (env.day > 0.35) this._bird(t, env); else if (env.day < 0.1 && env.cold < 0.5) this._cricket(t, env); } }
  }
  _tone(t, f0, f1, len, vol, type = 'sine', pan = 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, len * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out); o.start(t); o.stop(t + len + 0.02); }
  _burst(t, freq, q, len, vol, type = 'bandpass', to = freq) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 2); s.stop(t + len + 0.02); }
  _bird(t, e) { const b = 1900 + Math.random() * 2300, n = 2 + Math.floor(Math.random() * 5), p = Math.random() * 1.6 - 0.8, k = Math.random(), v = 0.035 * e.inside; for (let i = 0; i < n; i++) this._tone(t + i * (0.09 + k * 0.08), b * (1 + 0.12 * Math.sin(i * 2.3 + k * 6)), b * (0.8 + 0.5 * k), 0.07 + 0.06 * k, v, 'sine', p); }
  _cricket(t, e) { const f = 4100 + Math.random() * 700, p = Math.random() * 1.8 - 0.9; for (let i = 0; i < 6; i++) this._tone(t + i * 0.045, f, f * 0.99, 0.03, 0.014 * e.inside, 'triangle', p); }
  play(name, k = 0.5) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime;
    if (name === 'click') { this._burst(t, 1900, 1.4, 0.05, 0.3); this._tone(t, 240, 150, 0.05, 0.06, 'triangle'); }
    else if (name === 'flaps') for (let i = 0; i < 9; i++) this._burst(t + i * 0.11 + Math.random() * 0.05, 700 + Math.random() * 1700, 0.8, 0.1 + Math.random() * 0.14, 0.35 + Math.random() * 0.3);
    else if (name === 'lamp') { this._tone(t, 2600, 900, 0.03, 0.12, 'square'); this._tone(t + 0.03, 118, 121, 0.7, 0.05, 'triangle'); }
    else if (name === 'earth') this._burst(t, 90 + 90 * k, 0.6, 0.3, 0.7, 'lowpass', 60); else if (name === 'dig') { this._burst(t, 900, 0.7, 0.16, 0.6, 'bandpass', 260); this._burst(t + 0.03, 160, 0.6, 0.24, 0.8, 'lowpass', 70); }
    else if (name === 'water') { this._burst(t, 500, 1.2, 0.3, 0.35, 'bandpass', 1100); this._tone(t + Math.random() * 0.1, 380 + Math.random() * 300, 900, 0.09, 0.05); } else if (name === 'leaf') this._burst(t, 2600, 0.6, 0.2, 0.25, 'bandpass', 3600); else if (name === 'paint') this._burst(t, 1300, 0.5, 0.18, 0.2, 'bandpass', 800); else if (name === 'undo') this._tone(t, 520, 300, 0.12, 0.08, 'triangle'); void clamp;
  }
}
