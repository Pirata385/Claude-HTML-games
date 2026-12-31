// What the Hyrans live in. While they wander: round tents of felt on a frame of laths, with a painted band, the marks of the
// clan and a tail of horsehair on top, and a stall under an awning for whoever has something to sell. Once they stay: long
// houses whose roof beams cross over the gable as two horses' heads, with a round room at one end, because nobody who was
// born in a tent sleeps well in a corner. Same rules as models.js.
import { K } from './kinds.js';
import { put } from './modern.js';
import { ROOF, FLAG, LIT, W, PLANK, PLASTER, BEAM, STONE, DOOR, k, g, wall, slab, roof, pane, win, round, peak, post, chimney } from './parts.js';
const FELT = [226, 216, 194], WOOL = [204, 188, 158], LATH = [168, 116, 70], HAIR = [74, 50, 36], BRASS = [214, 172, 86], GLOW = [255, 210, 134], DARK = [38, 28, 22], N = 14;
const at = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
// A round tent: r its radius, h the wall, up the roof. gap: which way is the door (+z)
function yurt(q, r, h, up, fine) {
  const n = fine ? N : 7, t = Math.PI / 2 + Math.PI / n, R = r + 0.16, top = h + up; round(q, 0, 0, r, r * 0.985, -1.2, h, n, FELT, 0, false, t); if (!fine) return peak(q, 0, 0, R, h - 0.06, up + 0.25, n, W, ROOF, t);
  // the roof, its crown, and the rope that holds the felt
  round(q, 0, 0, R, 0.62, h - 0.08, top, n, W, ROOF, false, t); round(q, 0, 0, R - 0.02, R, h - 0.24, h - 0.08, n, k(W, 0.72), ROOF, false, t); round(q, 0, 0, 0.68, 0.6, top - 0.06, top + 0.16, 10, LATH, 0, false); round(q, 0, 0, 0.6, 0.1, top + 0.16, top + 0.42, 10, DARK, 0, true); round(q, 0, 0, r + 0.03, r + 0.03, h * 0.42, h * 0.42 + 0.09, n, k(LATH, 1.1), 0, false, t);
  // a band in the colour of the roof and the marks of the clan on it
  round(q, 0, 0, r + 0.04, r + 0.03, h * 0.6, h * 0.86, n, k(W, 0.9), ROOF, false, t); for (let i = 1; i < n; i++) { const a = t + (i + 0.5) / n * 6.28318 - Math.PI / n, m = (r + 0.07) * Math.cos(Math.PI / n), y = h * 0.73, e = h * 0.14, f = 6.28318 / n * 0.24; if (Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) < 0.36) continue; const A = at(m + 0.055, y, a - f), B = at(m + 0.05, y - e, a), C = at(m + 0.055, y, a + f), D = at(m + 0.05, y + e, a); q.quad(C, B, A, D, W, FLAG); }
  // the door in its frame, and a mat before it
  const z = r * Math.cos(Math.PI / n); slab(q, -0.72, z - 0.35, 0.72, z + 0.16, -0.4, 1.86, LATH); pane(q, 0, z + 0.14, 0, 0.02, 1.02, 1.66, DOOR); pane(q, 0, z + 0.155, -0.26, 0.2, 0.36, 1.26, k(PLANK, 0.95)); pane(q, 0, z + 0.155, 0.26, 0.2, 0.36, 1.26, k(PLANK, 0.95)); pane(q, 0, z + 0.17, 0, 0.8, 0.12, 0.12, BRASS); slab(q, -0.6, z + 0.2, 0.6, z + 1.05, -0.4, 0.05, k(WOOL, 0.86));
  // ropes from the roof to pegs in the ground
  for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + (i + 0.5) / 6 * 6.28318, A = at(r * 0.72, h + up * 0.42, a), B = at(r + 0.62, 0.02, a); q.tube(A, B, 0.018, 0.018, 3, LATH); q.tube([B[0], -0.2, B[2]], [B[0] * 1.03, 0.16, B[2] * 1.03], 0.035, 0.03, 3, BEAM); } return q;
}
// A pole with a tail of horsehair under a brass ball.
const tail = (q, x, y, z, h) => { q.tube([x, y, z], [x, y + h, z], 0.035, 0.028, 4, LATH); q.blob([x, y + h + 0.06, z], 0.08, BRASS, 0, 0, 1, 0, 3); q.tube([x, y + h - 0.02, z], [x + 0.05, y + h - 0.22, z], 0.1, 0.13, 6, HAIR); return q.tube([x + 0.05, y + h - 0.22, z], [x + 0.16, y + h - 0.86, z + 0.03], 0.13, 0.02, 6, HAIR); };
put(K.YURT, () => tail(yurt(g(), 2.45, 1.72, 1.15, true), 0, 3.2, 0, 1), () => yurt(g(), 2.45, 1.72, 1.15, false));
put(K.YURT2, () => {
  const q = yurt(g(), 2.85, 1.95, 1.35, true), z = 2.78; tail(q, 0, 3.7, 0, 1.2); // an awning before the door, with bells on its edge
  q.quad([-1.35, 1.72, z + 1.75], [1.35, 1.72, z + 1.75], [1.35, 2.2, z - 0.02], [-1.35, 2.2, z - 0.02], W, FLAG); q.quad([1.35, 1.7, z + 1.75], [-1.35, 1.7, z + 1.75], [-1.35, 2.18, z - 0.02], [1.35, 2.18, z - 0.02], k(W, 0.55), FLAG); for (const x of [-1.28, 1.28]) q.tube([x, -0.5, z + 1.68], [x, 1.86, z + 1.68], 0.05, 0.045, 5, LATH); for (const x of [-0.95, -0.32, 0.32, 0.95]) { q.tube([x, 1.72, z + 1.75], [x, 1.62, z + 1.75], 0.012, 0.012, 3, BEAM); q.tube([x, 1.62, z + 1.75], [x, 1.47, z + 1.75], 0.03, 0.07, 6, BRASS); } return q;
}, () => yurt(g(), 2.85, 1.95, 1.35, false));
// A stall in the camp: hides on a frame, a board with the goods to the left, the way in on the right.
put(K.WORKYURT, () => {
  const q = wall(g(), -2.9, -2.4, 2.9, 1.2, -1.2, 1.95, FELT); peak(q, 0, -0.6, 4.1, 1.9, 1.9, 4, W, ROOF, Math.PI / 4); for (const x of [-2.9, 2.9]) for (const z of [-2.4, 1.2]) q.tube([x, -0.6, z], [x, 2.05, z], 0.07, 0.06, 5, LATH); for (const s of [0, 1]) pane(q, s, s ? -2.4 : 1.2, 0, 1.45, 5.8, 0.3, k(W, 0.9), ROOF); for (const s of [2, 3]) pane(q, s, s === 2 ? 2.9 : -2.9, -0.6, 1.45, 3.6, 0.3, k(W, 0.9), ROOF);
  pane(q, 0, 1.22, -1.3, 0.75, 2.6, 1.15, DARK); pane(q, 0, 1.24, 1.6, 0, 1.15, 1.85, DOOR); pane(q, 0, 1.26, 1.36, 0.1, 0.5, 1.66, k(WOOL, 0.8)); q.quad([-2.8, 1.62, 2.75], [2.7, 1.62, 2.75], [2.7, 2.1, 1.1], [-2.8, 2.1, 1.1], W, FLAG); q.quad([2.7, 1.6, 2.75], [-2.8, 1.6, 2.75], [-2.8, 2.08, 1.1], [2.7, 2.08, 1.1], k(W, 0.55), FLAG); for (const x of [-2.72, 0.35, 2.62]) q.tube([x, -0.5, 2.68], [x, 1.76, 2.68], 0.05, 0.045, 5, LATH);
  slab(q, -2.55, 1.7, 0, 2.4, 0.62, 0.74, PLANK); for (const x of [-2.4, -0.15]) post(q, x, 2.1, -0.4, 0.62, 0.06, LATH); [[206, 66, 48], [236, 176, 60], [96, 150, 62], [150, 78, 120], [222, 190, 120]].forEach((c, i) => q.blob([-2.25 + i * 0.5, 0.86, 2.05 + (i % 2) * 0.12], 0.17, c, 0, 0, 0.9, 0.12, i)); q.tube([-2.1, 1.55, 2.6], [-2.1, 1.2, 2.6], 0.05, 0.14, 6, [150, 168, 96]); q.tube([-1.4, 1.55, 2.6], [-1.4, 1.22, 2.6], 0.05, 0.12, 6, [190, 150, 196]); return q;
}, () => peak(wall(g(), -2.9, -2.4, 2.9, 1.2, -1, 1.95, FELT), 0, -0.6, 4.1, 1.9, 1.9, 4, W, ROOF, Math.PI / 4));
// Two boards that cross over a gable and end as horses' heads. x: the gable, s: which way it looks, y: the ridge, z: its middle
function heads(q, x, s, y, z, c = LATH) {
  for (const e of [-1, 1]) { const P = (u, v) => [x + s * 0.12 * (e > 0 ? 1 : 1.9), y + v, z + e * u], L = [[-0.5, -0.62], [0.42, 0.42], [0.62, 0.86], [1.12, 0.62], [1.2, 0.42], [0.86, 0.36], [0.72, 0.02], [-0.22, -0.78]].map((p) => P(...p)), f = (A, B, C) => q.both(A, B, C, c); f(L[0], L[1], L[7]); f(L[1], L[6], L[7]); f(L[1], L[2], L[6]); f(L[2], L[5], L[6]); f(L[2], L[3], L[5]); f(L[3], L[4], L[5]); f(L[2], P(0.64, 1.08), P(0.78, 0.8)); /* the ear */ }
  return q;
}
// The long house of the Age of Castles.
put(K.RIDGE, () => {
  const q = wall(g(), -2, -2.3, 3.7, 2.3, -1.4, 0.55, STONE); wall(q, -1.95, -2.25, 3.65, 2.25, 0.55, 2.35, k(PLANK, 1.02)); for (const z of [2.25, -2.25]) for (const x of [-1.9, -0.5, 0.9, 2.3, 3.6]) pane(q, z > 0 ? 0 : 1, z, x, 0.55, 0.16, 1.8, BEAM); roof(q, -2, -2.3, 3.7, 2.3, 2.35, 2.7, 0.62, k(PLANK, 0.86)); heads(q, 4.3, 1, 5.02, 0);
  // the round room at the other end
  round(q, -2.3, 0, 2.15, 2.15, -1.4, 0.55, 12, STONE, 0, false); round(q, -2.3, 0, 2.08, 2.05, 0.55, 2.7, 12, PLASTER, 0, false); round(q, -2.3, 0, 2.12, 2.1, 2.1, 2.45, 12, k(W, 0.9), ROOF, false); peak(q, -2.3, 0, 2.62, 2.6, 2.2, 12, W, ROOF); tail(q, -2.3, 4.7, 0, 0.9); for (const a of [Math.PI * 0.72, Math.PI, Math.PI * 1.28]) { const c = Math.cos(a), s = Math.sin(a), P = (u, y, o) => [-2.3 + c * (2.0 + o) - s * u, y, s * (2.0 + o) + c * u]; for (const [w, y0, y1, o, col, l] of [[0.42, 1.05, 2.05, 0.07, BEAM, 0], [0.3, 1.15, 1.95, 0.1, GLOW, LIT]]) q.quad(P(-w, y0, o), P(w, y0, o), P(w, y1, o), P(-w, y1, o), col, l); }
  // the door under a little roof on two posts
  pane(q, 0, 2.3, 0.9, 0, 1.3, 2.1, BEAM); pane(q, 0, 2.33, 0.9, 0, 1, 1.95, DOOR); pane(q, 0, 2.36, 1.2, 0.95, 0.12, 0.12, BRASS); for (const x of [0, 1.8]) post(q, x, 3.2, -0.8, 2.1, 0.09, LATH); q.quad([-0.3, 2.02, 3.5], [2.1, 2.02, 3.5], [2.1, 2.62, 2.1], [-0.3, 2.62, 2.1], W, ROOF); q.quad([2.1, 1.96, 3.5], [-0.3, 1.96, 3.5], [-0.3, 2.56, 2.1], [2.1, 2.56, 2.1], k(W, 0.5), ROOF); slab(q, 0.1, 2.3, 1.7, 3.3, -0.9, 0.06, STONE);
  win(q, 0, 2.25, 2.95, 1.1, 0.7, 0.8); win(q, 0, 2.25, -1.2, 1.1, 0.6, 0.8); win(q, 1, -2.25, 1.6, 1.1, 0.8, 0.8); win(q, 2, 3.65, 0, 1.1, 0.9, 0.9); win(q, 2, 3.65, 0, 2.7, 0.6, 0.7); return chimney(q, 2.6, -0.7, 3.4, 5.7, STONE);
}, () => peak(round(roof(wall(g(), -2, -2.3, 3.7, 2.3, -1, 2.35, PLANK), -2, -2.3, 3.7, 2.3, 2.35, 2.7, 0.62, k(PLANK, 0.86)), -2.3, 0, 2.1, 2.1, -1, 2.7, 6, PLASTER, 0, false), -2.3, 0, 2.62, 2.6, 2.2, 6, W, ROOF));
// The house of the Age of Powder: two floors, and the round room has become a tower.
put(K.MANE, () => {
  const q = wall(g(), -1.6, -2.6, 3.6, 2.6, -1.4, 2.9, k(STONE, 1.12)); wall(q, -1.75, -2.75, 3.75, 2.75, 2.9, 5.1, PLASTER); for (const z of [2.75, -2.75]) { pane(q, z > 0 ? 0 : 1, z, 1, 2.9, 5.5, 0.2, BEAM); for (const x of [-1.65, -0.3, 1, 2.3, 3.65]) pane(q, z > 0 ? 0 : 1, z, x, 2.9, 0.17, 2.2, BEAM); } roof(q, -1.75, -2.75, 3.75, 2.75, 5.1, 2.7, 0.55, PLASTER); heads(q, 4.3, 1, 7.76, 0);
  round(q, -2.1, 0.7, 1.75, 1.7, -1.4, 5.9, 12, k(STONE, 1.05), 0, false); round(q, -2.1, 0.7, 1.77, 1.76, 5.3, 5.62, 12, k(W, 0.9), ROOF, false); peak(q, -2.1, 0.7, 2.15, 5.8, 2.5, 12, W, ROOF); tail(q, -2.1, 8.2, 0.7, 0.9);
  for (const y of [1.2, 3.6]) for (const a of [Math.PI * 0.55, Math.PI * 0.95, Math.PI * 1.35]) { const c = Math.cos(a), s = Math.sin(a), P = (u, v, o) => [-2.1 + c * (1.66 + o) - s * u, v, 0.7 + s * (1.66 + o) + c * u]; for (const [w, o, e, col, l] of [[0.36, 0.08, 0.1, BEAM, 0], [0.25, 0.11, 0, GLOW, LIT]]) q.quad(P(-w, y - e, o), P(w, y - e, o), P(w, y + 1.1 + e, o), P(-w, y + 1.1 + e, o), col, l); }
  pane(q, 0, 2.62, 1, 0, 1.5, 2.35, BEAM); pane(q, 0, 2.65, 1, 0, 1.15, 2.15, [70, 84, 66]); pane(q, 0, 2.68, 1.34, 1, 0.12, 0.12, BRASS); slab(q, 0.1, 2.6, 1.9, 3.45, -0.9, 0.14, STONE); for (const x of [-0.35, 2.7]) win(q, 0, 2.6, x, 1, 0.75, 1.1); for (const x of [0.35, 1.65, 3]) win(q, 0, 2.75, x, 3.5, 0.75, 1); for (const x of [-0.97, 0.35, 1.65, 3]) win(q, 1, -2.75, x, 3.5, 0.75, 1); for (const z of [-1.3, 1.3]) { win(q, 2, 3.75, z, 3.5, 0.75, 1); win(q, 2, 3.6, z, 1, 0.75, 1.1); } chimney(q, 2.8, -1, 6, 8.7, STONE); return q;
}, () => peak(round(roof(wall(g(), -1.7, -2.7, 3.7, 2.7, -1, 5.1, PLASTER), -1.7, -2.7, 3.7, 2.7, 5.1, 2.7, 0.55, PLASTER), -2.1, 0.7, 1.75, 1.7, -1, 5.9, 6, STONE, 0, false), -2.1, 0.7, 2.15, 5.8, 2.5, 6, W, ROOF));
