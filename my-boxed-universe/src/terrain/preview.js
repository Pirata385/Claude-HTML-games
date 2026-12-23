// A small picture-in-relief of a world: shown while it forms and inside the closed boxes on the table.
import { BIOMES, B } from '../world/biomes.js';
import { buildTile } from './tile.js';
export const PN = 96;
const SEA = [47, 160, 214], DEEP = [28, 104, 178];
export function previewFrom(H, N, side, relief, bio) {
  const h = new Float32Array(PN * PN), c = new Uint8Array(PN * PN * 3), vex = previewVex(side, relief);
  for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) {
    const i = Math.round(y / (PN - 1) * (N - 1)) * N + Math.round(x / (PN - 1) * (N - 1)), k = y * PN + x, v = H[i]; h[k] = Math.max(0, v) / side * vex;
    let q; if (v <= 0) { const t = Math.min(1, -v / (relief * 0.18)); q = SEA.map((s, e) => s + (DEEP[e] - s) * t); } else if (bio) q = BIOMES[bio[i]].tones[0]; else { const t = Math.min(1, v / relief); q = [176 - 40 * t, 138 - 34 * t, 96 - 20 * t]; }
    c[k * 3] = q[0]; c[k * 3 + 1] = q[1]; c[k * 3 + 2] = q[2];
  } return { h, c, props: new Float32Array(0), start: null };
}
export const previewVex = (side, relief) => Math.max(1, 0.17 * side / relief);
export function previewOf(world) {
  const { side, relief } = world.m, vex = previewVex(side, relief), h = new Float32Array(PN * PN), c = new Uint8Array(PN * PN * 3), st = side / (PN - 1);
  for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) {
    const X = x * st - side / 2, Z = y * st - side / 2, S = world.sample(X, Z, st), k = y * PN + x, wet = S.water > S.h, v = S.h, w = S.water; h[k] = Math.max(-0.02, (wet ? w : v) / side * vex);
    let q; if (wet) { const t = Math.min(1, (w - v) / (relief * 0.18)); q = SEA.map((s, e) => s + (DEEP[e] - s) * t); } else { let b = world.landBiome(X, Z, st); if (b === B.OCEAN) b = B.BEACH; q = BIOMES[b].tones[0]; }
    c[k * 3] = q[0]; c[k * 3 + 1] = q[1]; c[k * 3 + 2] = q[2];
  }
  const t = buildTile(world, 0, 0, 0, { dense: true }), p = t.props.slice(); for (let i = 0; i < p.length; i += 8) { p[i] /= side; p[i + 1] = p[i + 1] / side * vex; p[i + 2] /= side; }
  return { h, c, props: p, start: t.start };
}
