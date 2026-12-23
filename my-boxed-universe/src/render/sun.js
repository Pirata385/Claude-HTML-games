// The bulb over a box: where it hangs, how warm and how bright it is at each hour. One hour lasts one real minute.
import { clamp, smooth, lerp } from '../core/noise.js';
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export function bulbAt(hour, bright = 1) {
  const t = ((hour % 24) + 24) % 24; let a; if (t >= 5 && t <= 19.4) a = (t - 12.2) / 7.2; else { const n = (t > 19 ? t - 19.4 : t + 4.6) / 9.6; a = 1 - 2 * smooth(0.1, 0.9, n); }
  const ang = a * 1.02, on = smooth(4.6, 7.6, t) * (1 - smooth(16.9, 19.7, t)), ember = smooth(4.2, 5.4, t) * (1 - smooth(18.8, 20.6, t));
  const col = mix(mix([1, 0.3, 0.07], [1, 0.66, 0.34], smooth(0, 0.5, on)), [1, 0.93, 0.78], smooth(0.4, 1, on)), power = on * 1.6 * bright;
  return { ang, on, ember, dir: [Math.sin(ang), Math.cos(ang)], sun: col.map((v) => v * power), glow: col.map((v) => v * (0.12 * ember + 0.5 * on) * Math.min(1.6, bright)), glass: col.map((v) => v * (0.3 * ember + on * 1.1) * clamp(bright, 0.3, 1.5)), night: 1 - on,
    sky: mix([0.045, 0.07, 0.15], [0.25, 0.32, 0.43], on), gnd: mix([0.02, 0.028, 0.05], [0.2, 0.15, 0.12], on),
    zen: mix(mix([0.006, 0.012, 0.04], [0.15, 0.11, 0.25], ember), [0.08, 0.24, 0.58], smooth(0.45, 1, on)), hor: mix(mix([0.018, 0.03, 0.07], [0.68, 0.27, 0.10], ember), [0.44, 0.60, 0.74], smooth(0.5, 1, on)) };
}
// The same bulb as seen from a planet: it comes up over one horizon and goes down behind the other, and takes the colour
// of its star. own: { sun, sky, air }. Without air the sky is black at noon and the light hard.
export function planetSun(hour, bright, own) {
  const o = bulbAt(hour, bright), t = ((hour % 24) + 24) % 24, a = clamp((t - 12.2) / 7.2, -1.12, 1.12) * 1.53, by = (v, c) => v.map((q, i) => q * c[i]); o.ang = a; o.dir = [Math.sin(a), Math.cos(a)]; for (const k of ['sun', 'glow', 'glass']) o[k] = by(o[k], own.sun);
  if (!own.air) { o.zen = [0.002, 0.003, 0.006]; o.hor = [0.004, 0.005, 0.009]; o.night = 1; o.bare = true; o.sky = o.sky.map((v) => v * 0.42); o.gnd = o.gnd.map((v) => v * 0.6); o.glow = o.glow.map((v) => v * 0.35); return o; }
  const S = own.sky.map((c, i) => c * (0.75 + 0.25 * own.sun[i])); for (const k of ['zen', 'hor']) o[k] = by(o[k], S); o.sky = by(o.sky, S.map((c) => 0.5 + 0.5 * c)); return o;
}
export const clock = (h) => { const t = ((h % 24) + 24) % 24, H = Math.floor(t), m = Math.floor((t - H) * 60); return `${String(H).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
