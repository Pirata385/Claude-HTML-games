// How near is too near. Within these distances a body does not fly off when the avatar strikes, claps or comes down: it
// bursts. Metres; power 0..1 is how long the blow was gathered.
import { clamp, lerp } from '../core/noise.js';
export const punchCore = (k, fast = 0) => { const p = Math.min(1.5, k + fast * 0.5); return p < 0.35 ? 0 : 1.1 + 2.9 * p; };
export const clapCore = (k) => lerp(4.5, 16, k);
// How far along its way the thunder still tears bodies apart instead of throwing them.
export const clapWay = (k) => lerp(12, 75, k);
export const landCore = (v) => (v < 17 ? 0 : 1.2 + 5.6 * clamp((v - 17) / 43, 0, 1));
// d: how far the middle of a body is, big: its size. The largest beasts take more than a nudge.
export const within = (d, core, big, power) => core > 0 && (big < 4 || power > 0.7) && d < core + Math.min(1.2, big * 0.08);
