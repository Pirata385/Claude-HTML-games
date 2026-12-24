// The player's piano roll. The worker writes and plays a piece (score.js, band.js) and sends it over a few seconds at a time;
// here the parts are only lined up, well ahead. A piece has its own volume, so that one mood can fade while the next begins;
// between pieces it is quiet and the world is heard.
import { SR } from './dsp.js';
import { CHUNK } from './band.js';
const URGENT = new Set(['danger', 'war', 'doom']), BAR = CHUNK / SR, AHEAD = 9; // seconds that lie ready
export class Music {
  constructor(sound) { this.s = sound; this.volume = 0.6; this.mood = ''; this.want = ''; this.since = 0; this.play = null; this.wait = 3; this.no = new Map(); this.last = 0; this.ids = 0; sound.bank.onBar = (m) => this._bar(m); }
  setVolume(v) { this.volume = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  // mood: what is going on; seed and kind: of the world. Called often.
  update(mood, seed, kind) {
    if (!this.s.on) return; const c = this.s.ctx; if (this.ctx !== c) { this.ctx = c; this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(this.s.band); this.play = null; this.last = 0; } const t = c.currentTime, dt = Math.min(0.5, Math.max(0, t - (this.last || t))); this.last = t; if (this.volume <= 0.001) { if (this.play) this._fade(0.2); return; }
    if (mood !== this.want) { this.want = mood; this.since = 0; } this.since += dt; const now = this.mood, key = `${seed}|${kind}`, other = mood !== now || (key !== this.key && now !== 'basement'), patience = URGENT.has(mood) ? 0.7 : URGENT.has(now) ? 7 : 2.5; if (other && this.since > patience) { if (this.play) this._fade(URGENT.has(mood) ? 0.9 : 2.8); this.mood = mood; this.key = key; this.wait = URGENT.has(mood) ? 0.5 : 2.5; }
    if (!this.play) { if (!this.mood || (this.wait -= dt) > 0) return; const n = this.no.get(this.mood) || 0; this.no.set(this.mood, n + 1); const bus = c.createGain(); bus.connect(this.out); this.play = { id: ++this.ids, bus, i: 0, t0: 0, asked: true, over: false, rest: [10, 20], list: [] }; this.s.bank.post({ t: 'piece', id: this.ids, mood: this.mood, seed, n, kind }); return; }
    const P = this.play, end = P.t0 + P.i * BAR; if (P.t0 && !P.over && !P.asked && end - t < AHEAD) { P.asked = true; this.s.bank.post({ t: 'more', id: P.id }); } if (P.over && t > end) { const [lo, hi] = P.rest; this.wait = lo + Math.random() * (hi - lo); this._fade(0.1); }
  }
  // The next part has arrived. It belongs exactly behind the one before; if it comes late, it is joined where it should be by now.
  _bar(m) {
    const P = this.play, c = this.ctx; if (!P || m.id !== P.id || !c) return; const b = c.createBuffer(2, m.L.length, SR), s = c.createBufferSource(), t = c.currentTime; b.copyToChannel(m.L, 0); b.copyToChannel(m.R, 1); s.buffer = b; s.connect(P.bus); if (!P.t0) P.t0 = Math.ceil((t + 0.12) * c.sampleRate) / c.sampleRate; const at = P.t0 + m.i * BAR, late = t + 0.02 - at; if (late < b.duration) s.start(late > 0 ? t + 0.02 : at, Math.max(0, late)); P.i = m.i + 1; P.asked = false; P.over = m.last; P.rest = m.rest; P.list.push(s); s.onended = () => { s.disconnect(); const i = P.list.indexOf(s); if (i >= 0) P.list.splice(i, 1); };
  }
  _fade(s) { const p = this.play, t = this.ctx.currentTime; this.play = null; this.s.bank.post({ t: 'stop', id: p.id }); p.bus.gain.setTargetAtTime(0, t, s / 3); for (const q of p.list) { try { q.stop(t + s * 2 + 0.2); } catch (e) { /* over already */ } } setTimeout(() => p.bus.disconnect(), s * 2000 + 600); }
}
