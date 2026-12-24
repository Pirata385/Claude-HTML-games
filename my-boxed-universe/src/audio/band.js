// The band. Turns what score.js has written into sound, a few seconds at a time, so that a new mood is heard at once and a
// piece never has to be kept whole. The pieces overlap by a breath and join without a trace.
import { SR, Filter, Paint, tableOf } from './dsp.js';
const TAU = Math.PI * 2, LOW = 0.0001, hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const CHUNK = SR * 4, SEAM = 320;
// a: attack, r: how long it rings after the note, w: [shape, times the pitch, strength], cut: low pass in multiples of the pitch,
// pan: where it sits, from the left (-1) to the right.
const VOICE = {
  box: { a: 0.004, r: 1.7, w: [['sine', 1, 0.6], ['sine', 3.01, 0.13], ['sine', 5.4, 0.04]], v: 0.68, pan: 0.15 }, harp: { a: 0.004, r: 0.9, w: [['triangle', 1, 0.6], ['sine', 2, 0.12]], v: 0.42, pan: -0.35 }, felt: { a: 0.008, r: 1.5, w: [['sine', 1, 0.6], ['triangle', 1.001, 0.25]], cut: 5, v: 0.72, pan: 0.2 },
  flute: { a: 0.07, r: 0.16, hold: 0.85, w: [['sine', 1, 0.6], ['triangle', 1, 0.12], ['sine', 2, 0.05]], shake: 0.006, v: 0.46, pan: 0.2 }, reed: { a: 0.02, r: 0.1, hold: 0.7, w: [['square', 1, 0.16], ['triangle', 1, 0.4]], cut: 6, shake: 0.004, v: 0.38, pan: 0.2 }, horn: { a: 0.09, r: 0.35, hold: 0.8, w: [['sawtooth', 1, 0.4], ['triangle', 0.5, 0.25]], cut: 4.5, v: 0.48, pan: 0.1 },
  pad: { a: 1.1, r: 1.8, hold: 0.9, w: [['triangle', 0.997, 0.3], ['triangle', 1.004, 0.3]], cut: 4, v: 0.3, pan: 0 }, choir: { a: 1.6, r: 2.6, hold: 0.9, w: [['sine', 0.998, 0.4], ['sine', 1.003, 0.4], ['triangle', 2.002, 0.05]], shake: 0.003, v: 0.34, pan: 0 }, growl: { a: 0.05, r: 0.3, hold: 0.7, w: [['sawtooth', 0.5, 0.35], ['sawtooth', 0.503, 0.3]], cut: 5, v: 0.38, pan: -0.2 },
  bass: { a: 0.012, r: 0.35, hold: 0.55, w: [['triangle', 1, 0.6], ['sine', 1, 0.4]], cut: 5, v: 0.42, pan: 0 }, pulse: { a: 0.006, r: 0.08, hold: 0.5, w: [['sawtooth', 1, 0.35], ['triangle', 1, 0.5]], cut: 6, v: 0.6, pan: 0 }, drone: { a: 1.8, r: 2.5, hold: 0.95, w: [['triangle', 1, 0.5], ['sine', 0.5, 0.3]], cut: 4, v: 0.4, pan: 0 },
};
// A hand on a skin, a shaker, a small wooden tick: struck once, used for every beat.
const BEATS = {}; const beat = (i) => { if (BEATS[i]) return BEATS[i]; const P = new Paint(77), K = { drum: ['lowpass', 320, 0.16, 1.3], shake: ['highpass', 5200, 0.06, 0.16], tick: ['bandpass', 1900, 0.04, 0.3] }[i]; P._burst(0, K[1], 1, K[2], K[3], K[0]); if (i === 'drum') P._tone(0, 105, 52, 0.3, 0.5); return (BEATS[i] = P.bake()); };
export class Band {
  constructor(piece) {
    this.at = 0; this.keep = null; this.live = []; this.i = 0; const b = 60 / piece.bpm; this.end = Math.round((piece.beats * b + 3.4) * SR); this.first = true; this.queue = piece.notes.map((q) => ({ q, s: Math.round((0.05 + q.t * b) * SR), d: q.d * b }));
    this.dl = new Float32Array(Math.round(0.37 * SR)); this.dr = new Float32Array(Math.round(0.41 * SR)); this.el = this.er = 0; this.fl = new Filter('lowpass', 1500, 1); this.fr = new Filter('lowpass', 1500, 1);
  }
  _start({ q, s, d }) {
    if (!q.f) return { s, beat: beat(q.i), v: q.v, pan: q.i === 'shake' ? 0.3 : q.i === 'tick' ? -0.3 : 0, end: s + beat(q.i).length }; const I = VOICE[q.i], f = hz(q.f), V = q.v * I.v * (q.f > 80 ? 0.75 : 1), held = I.hold ? Math.max(I.a, d) : 0, n = (v) => Math.max(1, Math.round(v * SR)), up = n(I.a), stay = I.hold ? Math.max(up, n(held * 0.6)) : up, off = I.hold ? Math.max(stay + 1, n(held)) : up, end = n(held + I.r) + (I.hold ? 0 : up);
    return { s, end: s + end, up, stay, off, n: end, V, H: I.hold ? V * I.hold : V, fall: (LOW / (I.hold ? V * I.hold : V)) ** (1 / Math.max(1, end - off)), e: 0, pan: I.pan, cut: I.cut ? new Filter('lowpass', Math.min(7000, f * I.cut), 0.4) : null, shake: I.shake && d > 0.5 ? I.shake : 0, over: Math.min(d, 0.6) * SR, w: I.w.map(([type, k, a]) => ({ T: tableOf(type, f * k * 1.01), inc: f * k * 2048 / SR, a, ph: 0 })) };
  }
  // The next so many numbers for the left and the right ear, as if there were no pieces.
  raw(n) {
    const L = new Float32Array(n), R = new Float32Array(n), x = this.x && this.x.length >= n ? this.x : (this.x = new Float32Array(n)), a0 = this.at, a1 = a0 + n; while (this.i < this.queue.length && this.queue[this.i].s < a1) this.live.push(this._start(this.queue[this.i++]));
    for (const o of this.live) {
      const from = Math.max(0, o.s - a0), to = Math.min(n, o.end - a0), pl = Math.cos((o.pan + 1) * Math.PI / 4) * 1.25, pr = Math.sin((o.pan + 1) * Math.PI / 4) * 1.25; if (o.beat) { for (let i = from; i < to; i++) { const v = o.beat[a0 + i - o.s] * o.v; L[i] += v * pl; R[i] += v * pr; } continue; } x.fill(0, from, to);
      for (const w of o.w) { let ph = w.ph; const T = w.T, inc = w.inc, a = w.a; for (let i = from; i < to; i++) { const p = ph | 0; x[i] += (T[p] + (T[p + 1] - T[p]) * (ph - p)) * a; if (o.shake) { const k = a0 + i - o.s; ph += inc * (1 + o.shake * Math.min(1, k / o.over) * Math.sin(k * 5.1 * TAU / SR)); } else ph += inc; while (ph >= 2048) ph -= 2048; } w.ph = ph; }
      let e = o.e; for (let i = from; i < to; i++) { const k = a0 + i - o.s; if (k < o.up) e = o.V * k / o.up; else if (k < o.stay) e = o.V; else if (k < o.off) e = o.V + (o.H - o.V) * (k - o.stay) / (o.off - o.stay); else e = k === o.off ? o.H : e * o.fall; const left = o.n - k, v = (o.cut ? o.cut.run(x[i]) : x[i]) * (left < 128 ? e * left / 128 : e); L[i] += v * pl; R[i] += v * pr; } o.e = e;
    }
    this.live = this.live.filter((o) => o.end > a1); const { dl, dr } = this; for (let i = 0; i < n; i++) { const a = this.fl.run(dl[this.el]), b = this.fr.run(dr[this.er]); dl[this.el] = L[i] * 0.3 + b * 0.42; dr[this.er] = R[i] * 0.3 + a * 0.42; if (++this.el === dl.length) this.el = 0; if (++this.er === dr.length) this.er = 0; L[i] = (L[i] + a) * 0.55; R[i] = (R[i] + b) * 0.55; }
    const tail = SR; for (let i = Math.max(0, this.end - tail - a0); i < n; i++) { const g = Math.max(0, (this.end - a0 - i) / tail); L[i] *= g; R[i] *= g; } this.at = a1; return { L, R };
  }
  // The next piece: { L, R, last }. It is a little longer than CHUNK; what is too much is faded out while the next fades in.
  next() {
    const was = this.keep, fresh = this.raw(was ? CHUNK : CHUNK + SEAM), L = new Float32Array(CHUNK + SEAM), R = new Float32Array(CHUNK + SEAM); if (was) { L.set(was.L); R.set(was.R); L.set(fresh.L, SEAM); R.set(fresh.R, SEAM); } else { L.set(fresh.L); R.set(fresh.R); } this.keep = { L: L.slice(CHUNK), R: R.slice(CHUNK) }; for (let i = 0; i < SEAM; i++) { const u = i / SEAM; if (was) { L[i] *= u; R[i] *= u; } L[CHUNK + i] *= 1 - u; R[CHUNK + i] *= 1 - u; } return { L, R, last: this.at >= this.end + SEAM };
  }
}
