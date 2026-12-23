// A voice in seven numbers from 0 to 1. The synthesiser turns them into a call, see callOf().
import { clamp } from '../core/noise.js';
import { seedFrom } from '../core/rng.js';
// pitch: low to high, long: how long one cry lasts, rough: purity to growl, bend: falling to rising, times: how often it
// repeats, breath: how much air is in it, wobble: how much it trembles.
export const VOICE = [['pitch', 'Pitch', ['Deep', 'High']], ['long', 'Length', ['Short', 'Long']], ['rough', 'Roughness', ['Clear', 'Growling']], ['bend', 'Melody', ['Falls', 'Rises']], ['times', 'Repeats', ['Once', 'Chatter']], ['breath', 'Breath', ['Firm', 'Airy']], ['wobble', 'Tremble', ['Steady', 'Shaking']]];
const calm = { pitch: 0.45, long: 0.4, rough: 0.35, bend: 0.4, times: 0.2, breath: 0.2, wobble: 0.15 };
export const cleanVoice = (v = {}) => Object.fromEntries(VOICE.map(([k]) => [k, Number.isFinite((v || {})[k]) ? clamp(v[k], 0, 1) : calm[k]]));
// Every species has a voice of its own even when nobody chose one: size sets the pitch, the way of life the rest.
export function voiceOf(f) {
  if (f.voice) return cleanVoice(f.voice); const h = seedFrom(f.id || f.name || 'x'), r = (n) => ((Math.imul(h ^ (n * 0x9e3779b1), 0x85ebca6b) >>> 8) & 0xffff) / 65535, j = (n, a) => (r(n) - 0.5) * a, big = Math.max(0.1, f.big || 1), pitch = clamp(0.62 - 0.2 * Math.log2(big) * 0.62, 0.03, 0.97);
  const v = f.realm === 'air' ? (f.low ? { pitch: 0.95, long: 0.12, rough: 0.8, bend: 0.5, times: 0.95, breath: 0.3, wobble: 0.6 } : { pitch: pitch + 0.2, long: 0.2, rough: 0.3, bend: 0.25, times: 0.55, breath: 0.2, wobble: 0.1 }) : f.realm === 'sea' ? { pitch: pitch + 0.08, long: 0.85, rough: 0.05, bend: 0.65, times: 0.35, breath: 0.15, wobble: 0.35 } : f.fang > 3 ? { pitch: pitch - 0.05, long: 0.62, rough: 0.85, bend: 0.2, times: 0.05, breath: 0.6, wobble: 0.35 } : f.diet === 'meat' ? { pitch, long: 0.45, rough: 0.6, bend: 0.35, times: 0.35, breath: 0.35, wobble: 0.2 } : { pitch, long: 0.36, rough: 0.35, bend: 0.4, times: 0.2, breath: 0.2, wobble: 0.15 };
  return Object.fromEntries(Object.entries(v).map(([k, q], i) => [k, Math.round(clamp(q + j(i + 1, k === 'pitch' ? 0.1 : 0.3), 0, 1) * 1000) / 1000]));
}
// The cries of one call: when, from which pitch over which to which, how long, how loud. k: a number that makes no two calls alike.
export function callOf(v, k = 0.5) {
  const f = 46 * Math.pow(2, v.pitch * 5.6) * (0.94 + 0.12 * k), n = 1 + Math.round(v.times * 6 * (1 - 0.55 * v.long)), len = 0.07 + Math.pow(v.long, 1.6) * 2.1 / Math.sqrt(n), gap = len * (0.35 + 0.5 * (1 - v.times)) + 0.03, b = (v.bend - 0.5) * 2, o = []; for (let i = 0; i < n; i++) { const w = 1 + 0.12 * Math.sin(i * 2.4 + k * 6), top = f * w * (1 + 0.25 * v.long); o.push({ t: i * (len + gap), len: len * (i && i === n - 1 ? 1.2 : 1), f0: f * w * Math.pow(2, -0.55 * b), f1: top, f2: f * w * Math.pow(2, 0.8 * b - 0.12), vol: 1 - 0.35 * i / n }); } return o;
}
