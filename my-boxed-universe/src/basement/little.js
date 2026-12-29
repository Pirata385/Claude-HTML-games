// A little world made up for the box that opens at the start, and for the picture of the app: larger than life, so that a
// mountain, a river, a wood and a village can be told apart at the size of a thumbnail. The same shape as in terrain/preview.js.
import { PN } from '../terrain/preview.js';
import { P, PROP_COUNT } from '../plants/types.js';
import { K } from '../build/kinds.js';
import { hash2 } from '../core/rng.js';
import { clamp, smooth, lerp } from '../core/noise.js';
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), bump = (x, z, a, b, r) => Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r));
const SEA = [38, 158, 222], DEEP = [22, 104, 186], SAND = [238, 208, 132], GRASS = [122, 186, 62], MEADOW = [96, 168, 58], ROCK = [132, 122, 122], DARK = [98, 88, 92], SNOW = [246, 249, 255];
const PEAKS = [[-0.29, -0.27, 0.42, 0.105], [-0.1, -0.36, 0.29, 0.085], [-0.4, -0.06, 0.24, 0.08]]; // x, z, how high, how wide
// The river comes down between the mountains and runs into the sea at the right.
const river = (z) => 0.02 + 0.1 * Math.sin(z * 9 + 0.6) + 0.1 * z, coast = (x) => 0.62 - 0.62 * smooth(-0.36, 0.34, x) + 0.02 * Math.sin(x * 21);
export function heightAt(x, z) {
  let m = 0; for (const [a, b, h, r] of PEAKS) { const d = Math.hypot(x - a, z - b) / (r * 2.1); if (d < 1) m = Math.max(m, h * (1 - d) ** 1.25 * (1 + 0.16 * Math.sin(Math.atan2(z - b, x - a) * 5 + a * 30))); }
  const land = 0.034 + 0.028 * bump(x, z, -0.32, 0.3, 0.16) + 0.02 * bump(x, z, 0.33, -0.33, 0.14), wet = Math.min(1, smooth(-0.03, 0.03, z - coast(x)) + (z > -0.3 ? 1 - smooth(0.014, 0.034, Math.abs(x - river(z))) : 0)); return { h: lerp(land + m, m > 0.05 ? m : 0, wet), wet: m > 0.05 ? 0 : wet, m, deep: smooth(0.02, 0.2, z - coast(x)) };
}
function tone(x, z, q) {
  if (q.wet > 0.55) return mix(SEA, DEEP, q.deep); const r = hash2(3, Math.round(x * 95), Math.round(z * 95)) - 0.5; if (q.m > 0.03) return q.m + r * 0.035 > 0.19 ? SNOW : mix(ROCK, DARK, clamp(0.5 + r, 0, 1)).map((v, i) => lerp(GRASS[i], v, smooth(0.03, 0.07, q.m)));
  if (q.wet > 0.08 || Math.abs(z - coast(x)) < 0.045) return SAND; return mix(GRASS, MEADOW, clamp(0.5 + 0.5 * Math.sin(x * 17 + z * 11) + r * 0.6, 0, 1));
}
// trees: x, z, kind, size, colour of the leaves
const LEAF = [[58, 138, 62], [84, 162, 56], [44, 118, 66], [226, 128, 48]];
const WOOD = [[-0.42, 0.42, P.OAK, 2.5, 1], [-0.31, 0.43, P.PINE, 2.9, 0], [-0.43, 0.28, P.PINE, 3.1, 2], [-0.34, 0.31, P.OAK, 2.4, 0], [-0.24, 0.33, P.OAK, 2.1, 3], [-0.43, 0.14, P.PINE, 2.6, 0], [-0.3, 0.19, P.PINE, 2.7, 2], [-0.2, 0.43, P.PINE, 2.3, 2], [0.42, -0.42, P.PINE, 2.9, 0], [0.31, -0.43, P.PINE, 2.5, 2], [0.43, -0.29, P.OAK, 2.3, 1], [0.13, -0.42, P.PINE, 2.2, 0], [0.33, -0.31, P.PINE, 2.4, 0]];
const HOMES = [[0.17, -0.2, 0.4, K.BRICK], [0.28, -0.14, -0.5, K.TIMBER], [0.14, -0.07, 0.2, K.CHURCH], [-0.13, 0.1, -0.3, K.BRICK], [-0.22, 0.02, 0.6, K.TIMBER]], ROOF = [200, 66, 44], FLAG = [214, 170, 60];
export function little() {
  const h = new Float32Array(PN * PN), c = new Uint8Array(PN * PN * 3); for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) { const x = i / (PN - 1) - 0.5, z = j / (PN - 1) - 0.5, q = heightAt(x, z), k = j * PN + i; h[k] = q.h; c.set(tone(x, z, q), k * 3); }
  const l = WOOD.slice().sort((a, b) => a[2] - b[2]), props = new Float32Array(l.length * 8), start = new Uint32Array(PROP_COUNT + 1), int = (q) => q[0] * 65536 + q[1] * 256 + q[2]; l.forEach(([x, z, t, s, f], i) => { props.set([x, heightAt(x, z).h, z, s, i * 1.7, 0, int(LEAF[f]), 0], i * 8); for (let k = t + 1; k <= PROP_COUNT; k++) start[k]++; });
  return { h, c, props, start, homes: HOMES.flatMap(([x, z, r, t]) => [x, heightAt(x, z).h, z, 0.0125, r, t, int(ROOF), int(FLAG)]) };
}
