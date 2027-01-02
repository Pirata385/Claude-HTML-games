// What goes on all the time: wind, sea, rain, a fire, the hum of a town, engines. Each is one strip that bites its own tail:
// the end is blended into the beginning, so that nobody hears where it starts again.
import { SR, Filter, Paint, noise, tableOf } from './dsp.js';
import { Rng } from '../core/rng.js';
const TAU = Math.PI * 2;
// s: seconds, seam: seconds of blending, make(n): the raw strip, a little longer than needed. even: whole turns, no blending needed.
const hiss = (n, from, type, f, q, g, swell) => { const A = noise(), F = new Filter(type, f, q), d = new Float32Array(n); for (let i = -4000; i < n; i++) { const y = F.run(A[(i + from + 8000) % A.length]); if (i >= 0) d[i] = y * g * (swell ? swell(i / SR) : 1); } return d; };
const add = (a, b, k = 1) => { for (let i = 0; i < a.length; i++) a[i] += b[i % b.length] * k; return a; };
const swell = (s, turns, low, ph = 0) => (t) => low + (1 - low) * (0.5 + 0.5 * Math.sin(TAU * turns * t / s + ph));
// Turns that fit exactly into the strip.
const drone = (n, list) => { const d = new Float32Array(n); for (const [type, f, a] of list) { const T = tableOf(type, f), k = Math.round(f * n / SR) * 2048 / n; let ph = 0; for (let i = 0; i < n; i++) { const p = ph | 0; d[i] += (T[p] + (T[p + 1] - T[p]) * (ph - p)) * a; ph += k; if (ph >= 2048) ph -= 2048; } } return d; };
const sprinkle = (d, n, seed, count, one) => { const r = new Rng(seed); for (let e = 0; e < count; e++) { const P = new Paint(seed * 31 + e), at = Math.floor(r.next() * n); one(P, r); const q = P.bake(); for (let i = 0; i < q.length; i++) d[(at + i) % n] += q[i]; } return d; };
// How loud the loops are played. What is always there, waves, rain, a fire, stays behind the music, steps and voices.
export const EVEN = { wind: 0.75, sea: 0.62, room: 0.6, still: 0.54, rain: 0.4, fire: 0.5, crowd: 0.9, ray: 0.93, motor: 2.1, hum: 1.3, below: 0.9 }, MOST = { sea: 0.34, room: 0.22, still: 0.35, rain: 0.42, fire: 0.45, crowd: 0.15, hum: 0.012, below: 0.3 }; // the most of each that a place can have
export const LOOPS = {
  wind: { s: 9, seam: 1, make: (n) => add(hiss(n, 0, 'bandpass', 420, 0.7, 0.75, swell(9, 2, 0.6)), hiss(n, 50000, 'bandpass', 640, 1.6, 0.5, swell(9, 3, 0.1, 2))) },
  sea: { s: 11, seam: 1.2, make: (n) => add(hiss(n, 9000, 'lowpass', 420, 0.3, 0.7, swell(11, 2, 0.45)), hiss(n, 71000, 'bandpass', 1300, 0.6, 0.3, swell(11, 2, 0.05, 0.9))) },
  room: { s: 5, seam: 0.8, make: (n) => hiss(n, 20000, 'lowpass', 150, 0.5, 1) }, still: { s: 6, seam: 0.8, make: (n) => hiss(n, 33000, 'lowpass', 210, 0.8, 1, swell(6, 1, 0.7)) },
  rain: { s: 7, seam: 0.8, make: (n) => hiss(n, 41000, 'highpass', 1400, 0.4, 0.7), then: (d, n) => sprinkle(d, n, 5, 130, (P, r) => P._burst(0, 1600 + r.next() * 3200, 3, 0.02 + r.next() * 0.02, 0.12 + 0.25 * r.next())) },
  fire: { s: 7, seam: 0.8, make: (n) => add(hiss(n, 60000, 'bandpass', 700, 0.6, 0.55, swell(7, 5, 0.6)), hiss(n, 15000, 'lowpass', 180, 0.6, 0.6, swell(7, 3, 0.5, 1))), then: (d, n) => sprinkle(d, n, 9, 46, (P, r) => P._burst(0, 1500 + r.next() * 2800, 2, 0.02 + r.next() * 0.03, 0.2 + r.next() ** 3 * 0.9)) },
  crowd: { s: 12, seam: 1, make: (n) => hiss(n, 80000, 'bandpass', 480, 1.6, 0.8, swell(12, 5, 0.6)), then: (d, n) => sprinkle(d, n, 13, 34, (P, r) => { const b = 130 + r.next() * 190, m = 2 + Math.floor(r.next() * 3), v = 0.05 + 0.09 * r.next(); for (let i = 0; i < m; i++) { const f = b * (0.9 + r.next() * 0.3); P._tone(i * 0.13, f, f * (0.85 + r.next() * 0.3), 0.11, v, 'triangle'); } }) },
  ray: { s: 4, seam: 0.6, make: (n) => hiss(n, 5000, 'bandpass', 1500, 2.2, 0.8, swell(4, 9, 0.8)), then: (d, n) => add(d, drone(n, [['sawtooth', 118, 0.09], ['sine', 59, 0.12], ['square', 1760, 0.012]])) },
  motor: { s: 2, seam: 0, make: (n) => { const d = drone(n, [['sawtooth', 50, 0.6], ['square', 25, 0.5]]), F = new Filter('lowpass', 260, 0.8), o = new Float32Array(n); for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const y = F.run(d[i]); if (e) o[i] = y * (1 + 0.1 * Math.sin(TAU * 3 * i / n)); } return o; } },
  /* under water: a slow heavy murmur, and now and then a string of bubbles, or something small that clicks on a reef */ below: { s: 13, seam: 1.2, make: (n) => add(hiss(n, 25000, 'lowpass', 130, 0.4, 0.9, swell(13, 2, 0.5)), hiss(n, 52000, 'bandpass', 330, 1.2, 0.3, swell(13, 3, 0.2, 1))), then: (d, n) => { sprinkle(d, n, 21, 9, (P, r) => { const f = 240 + r.next() * 200, m = 3 + Math.floor(r.next() * 5); for (let i = 0; i < m; i++) { const q = f * (1 + i * 0.09 + r.next() * 0.12); P._tone(i * (0.05 + r.next() * 0.04), q, q * 1.9, 0.055, 0.035 + 0.04 * r.next(), 'sine'); } }); return sprinkle(d, n, 22, 40, (P, r) => P._burst(0, 2400 + r.next() * 1800, 5, 0.008, 0.02 + 0.05 * r.next())); } },
  hum: { s: 1, seam: 0, make: (n) => drone(n, [['sine', 120, 0.5], ['triangle', 240, 0.4]]) },
};
export function bakeLoop(name) { const L = LOOPS[name], n = Math.floor(L.s * SR), x = Math.floor(L.seam * SR), raw = L.make(n + x), d = raw.slice(0, n); for (let i = 0; i < x; i++) { const u = i / x; d[i] = raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u); } if (L.then) L.then(d, n); let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); if (top > 0.95) for (let i = 0; i < n; i++) d[i] *= 0.95 / top; return d; }
