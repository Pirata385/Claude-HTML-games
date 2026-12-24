// Sound as plain numbers. Everything one hears is worked out here beforehand, in a worker, and only played back: no
// oscillators and no filters run while the game does. 32,000 numbers a second, as in the other games of this collection.
import { Rng } from '../core/rng.js';
import { callOf, cleanVoice } from '../workshop/voice.js';
export const SR = 32000;
const N = 2048, TAU = Math.PI * 2, SINE = new Float32Array(N + 1), TABLES = { sine: [SINE] }; for (let i = 0; i <= N; i++) SINE[i] = Math.sin(TAU * i / N);
const octave = (f) => Math.max(0, Math.min(9, Math.floor(Math.log2(Math.max(20, f) / 20))));
// One turn of a wave, made of only those partials that fit below half the rate. Without that, high notes scratch.
export function tableOf(type, f) {
  if (type === 'sine') return SINE; const l = TABLES[type] || (TABLES[type] = []), o = octave(f); if (l[o]) return l[o]; const T = new Float32Array(N + 1), most = Math.max(1, Math.floor(SR * 0.47 / (20 * 2 ** (o + 1)))), round = (h) => { const x = Math.PI * h / (most + 1); return Math.sin(x) / x; }; /* the highest partials are weaker, so that it does not ring */ for (let h = 1; h <= most; h++) { const odd = h & 1, a = type === 'sawtooth' ? 2 / Math.PI / h * (odd ? 1 : -1) : !odd ? 0 : type === 'square' ? 4 / Math.PI / h : 8 / Math.PI ** 2 / (h * h) * (((h - 1) / 2) & 1 ? -1 : 1); if (!a) continue; const w = a * round(h) / round(1); for (let i = 0; i < N; i++) T[i] += w * SINE[(h * i) & (N - 1)]; } T[N] = T[0]; return (l[o] = T);
}
// Air: noise with the edge taken off. The same for everybody, long enough not to be recognised.
let air = null; export function noise() { if (air) return air; const r = new Rng(90210), n = SR * 4, d = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { p = p * 0.86 + (r.next() * 2 - 1) * 0.3; d[i] = p; } return (air = d); }
// A filter with two poles whose frequency can move. Q of the low and high pass is in decibels, as browsers have it.
export class Filter {
  constructor(type, f, q) { this.type = type; this.q = q; this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(f); }
  set(f) { const w = TAU * Math.max(16, Math.min(SR * 0.45, f)) / SR, c = Math.cos(w), s = Math.sin(w), band = this.type === 'bandpass', a = s / 2 / (band ? this.q : 10 ** (this.q / 20)), k = 1 / (1 + a); if (band) { this.b0 = a * k; this.b1 = 0; this.b2 = -a * k; } else if (this.type === 'lowpass') { this.b0 = this.b2 = (1 - c) / 2 * k; this.b1 = (1 - c) * k; } else { this.b0 = this.b2 = (1 + c) / 2 * k; this.b1 = -(1 + c) * k; } this.a1 = -2 * c * k; this.a2 = (1 - a) * k; }
  run(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
const LOW = 0.0001;
// Collects what is to be heard and when, then paints all of it into one strip of numbers.
export class Paint {
  constructor(seed = 1) { this.r = new Rng(seed); this.list = []; this.end = 0; }
  random() { return this.r.next(); }
  _add(t, len, go) { this.list.push([Math.max(0, t), len, go]); this.end = Math.max(this.end, t + len); }
  // A tone that slides from f0 to f1.
  _tone(t, f0, f1, len, vol, type = 'sine') { this._add(t, len, (d, at) => { const T = tableOf(type, Math.max(f0, f1)), n = Math.floor(len * SR), up = Math.max(1, Math.floor(Math.min(0.02, len * 0.3) * SR)), k = (Math.max(20, f1) / f0) ** (1 / n), fall = (LOW / vol) ** (1 / Math.max(1, n - up)); let ph = 0, inc = f0 * N / SR, v = 0; for (let i = 0; i < n && at + i < d.length; i++) { v = i < up ? vol * i / up : v === 0 ? vol : i === up ? vol : v * fall; const p = ph | 0; d[at + i] += (T[p] + (T[p + 1] - T[p]) * (ph - p)) * v; ph += inc; while (ph >= N) ph -= N; inc *= k; } }); }
  // A rush of air through a filter that slides from freq to `to`.
  _burst(t, freq, q, len, vol, type = 'bandpass', to = freq) { const from = Math.floor(this.random() * SR * 2); this._add(t, len, (d, at) => { const A = noise(), F = new Filter(type, freq, q), n = Math.floor(len * SR), up = Math.max(1, Math.floor(len * 0.15 * SR)), fall = (LOW / vol) ** (1 / Math.max(1, n - up)), k = (to / freq) ** (32 / n); let v = 0, f = freq; for (let i = 0; i < n && at + i < d.length; i++) { if (k !== 1 && i % 32 === 31) F.set(f *= k); v = i < up ? vol * i / up : i === up ? vol : v * fall; d[at + i] += F.run(A[(from + i) % A.length]) * v; } }); }
  // One cry of a beast after the other, from the numbers of voice.js: reeds a little apart, shaped by a throat that opens and
  // closes, torn by a fast tremor when it is rough, with air mixed in.
  _call(t, voice, vol) {
    const v = cleanVoice(voice); for (const q of callOf(v, this.random())) { const from = Math.floor(this.random() * SR * 2); this._add(t + q.t, q.len, (d, at) => {
      const n = Math.floor(q.len * SR), V = vol * q.vol * (1 + 0.5 * (1 - v.pitch)), A = noise(), top = Math.max(q.f0, q.f1, q.f2), open = Math.min(9000, top * (2.2 + 3.5 * v.rough) + 250), throat = new Filter('lowpass', open * 0.45, 2.5), breath = new Filter('bandpass', Math.min(8000, q.f1 * 2.2 + 200), 0.8), reeds = [[v.rough > 0.3 ? 'sawtooth' : 'triangle', 1, 0.6], [v.rough > 0.55 ? 'square' : 'sine', 1.007, 0.4 - 0.15 * v.rough], ...(v.rough > 0.25 ? [['sawtooth', 0.5, 0.35 * v.rough]] : [])].map(([type, k, w]) => ({ T: tableOf(type, top * k * 1.1), k, w, ph: this.random() * N * 0.02 })), up = Math.max(1, Math.floor(Math.min(0.05, q.len * 0.25) * SR)), hold = Math.floor(q.len * 0.55 * SR), mid = 0.4 * n, fall = (LOW / V) ** (1 / Math.max(1, n - hold)), wob = v.wobble > 0.05 ? 0.09 * v.wobble : 0, wr = (5 + 9 * v.wobble) / SR * TAU, tr = v.rough > 0.25 ? (22 + 34 * v.rough * (0.6 + v.pitch)) / SR : 0;
      const low = Math.max(18, q.f2); let e = 0, tear = 0, tph = 0, f = q.f0; const k1 = (q.f1 / q.f0) ** (1 / mid), k2 = (low / q.f1) ** (1 / (n - mid)); for (let i = 0; i < n && at + i < d.length; i++) {
        f *= i < mid ? k1 : k2; if (i % 32 === 0) { const u = i / n; throat.set(u < 0.35 ? open * (0.45 + 0.55 * u / 0.35) : open * (1 - 0.6 * (u - 0.35) / 0.65)); breath.set(Math.min(8000, q.f1 * 2.2 + 200) + (Math.min(8000, q.f2 * 1.6 + 150) - Math.min(8000, q.f1 * 2.2 + 200)) * u); } const F = f * (1 + (wob ? wob * Math.sin(i * wr) : 0)) * N / SR; let x = 0; for (const o of reeds) { const p = o.ph | 0; x += (o.T[p] + (o.T[p + 1] - o.T[p]) * (o.ph - p)) * o.w; o.ph += F * o.k; while (o.ph >= N) o.ph -= N; }
        if (tr) { tph += tr; if (tph >= 1) tph -= 1; tear += ((tph * 2 - 1) - tear) * 0.09; /* the edge of the tremor is rounded, or it would click */ } x *= 1 - 0.45 * v.rough + (tr ? 0.55 * v.rough * tear : 0); e = i < up ? V * i / up : i < hold ? V : i === hold ? V : e * fall; d[at + i] += throat.run(x) * e + (v.breath > 0.04 ? breath.run(A[(from + i) % A.length]) * 3.2 * v.breath * e : 0);
      }
    }); }
  }
  // The strip itself. gain: of the whole.
  bake(gain = 1) { const d = new Float32Array(Math.ceil((this.end + 0.01) * SR)); for (const [t, , go] of this.list) go(d, Math.round(t * SR)); const n = d.length, z = Math.min(n, Math.floor(SR * 0.004)); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i])); const g = top * gain > 0.92 ? 0.92 / top : gain; /* too loud: all of it softer, never cut off */ for (let i = 0; i < n; i++) d[i] *= g; for (let i = 0; i < z; i++) d[n - 1 - i] *= i / z; return d; }
}
