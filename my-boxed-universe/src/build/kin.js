// Houses of the Astranthropus: slim round towers of pale stone with a door for guests below and a round one above, where a
// ledge runs around the wall for those who come through the air. Their gathering place is a ring of tall stones.
import { K } from './kinds.js';
import { put } from './modern.js';
import { LIT, STONE, DARK, WHITE, PLANK, IRON, k, g, slab, door, pane, round, peak } from './parts.js';
const PALE = [206, 208, 214], COOL = [172, 180, 196], STAR = [190, 224, 255], GOLD = [255, 226, 150];
// A tower: foot, ledge, upper room, roof with a point of light. n: sides.
const tower = (q, x, z, r, h, n, fine) => {
  round(q, x, z, r, r * 0.84, -1.6, h * 0.52, n, PALE, 0, false); if (fine) { round(q, x, z, r * 1.28, r * 1.28, h * 0.52, h * 0.52 + 0.14, n, COOL, 0, true); round(q, x, z, r * 0.84, r * 1.28, h * 0.52 - 0.5, h * 0.52, n, k(COOL, 0.8), 0, false); }
  round(q, x, z, r * 0.82, r * 0.74, h * 0.52, h, n, k(PALE, 1.05), 0, false); peak(q, x, z, r * 1.02, h - 0.12, h * 0.62, n); const top = h * 1.62 - 0.12; if (fine) { q.tube([x, top - 0.25, z], [x, top + 0.7, z], 0.04, 0.03, 4, IRON); q.blob([x, top + 0.85, z], 0.17, STAR, LIT, 0, 1, 0, 5); } return q;
};
const eye = (q, at, x, y, r) => { pane(q, 0, at - 0.02, x, y - r - 0.09, r * 2 + 0.18, r * 2 + 0.18, k(COOL, 0.72)); return pane(q, 0, at, x, y - r, r * 2, r * 2, GOLD, LIT); };
for (const [id, near, far] of [
  [K.EYRIE, () => { const q = tower(g(), 0, 0, 2.5, 5.2, 10, true); door(q, 2.32, 0, 0.95, 1.8); eye(q, 1.92, 0, 3.75, 0.42); for (const s of [2, 3]) pane(q, s, s === 2 ? 2.02 : -2.02, 0, 3.5, 0.5, 0.75, GOLD, LIT); return slab(q, -0.75, 2.3, 0.75, 3.1, -1.4, 0.06, DARK); }, () => tower(g(), 0, 0, 2.5, 5.2, 6, false)],
  [K.TWIN, () => { const q = tower(g(), -1.5, 0, 2, 4.2, 9, true); tower(q, 1.75, -0.5, 1.6, 7, 8, true); slab(q, -0.6, -0.95, 1, 0, 2.4, 2.62, PLANK); door(q, 1.86, -1.5, 0.9, 1.75); eye(q, 1.52, -1.5, 3.05, 0.34); return pane(q, 2, 3.12, -0.5, 5, 0.45, 0.8, GOLD, LIT); }, () => tower(tower(g(), -1.5, 0, 2, 4.2, 5, false), 1.75, -0.5, 1.6, 7, 5, false)],
  [K.ORRERY, () => { const q = round(g(), 0, 0, 5.6, 5.2, -3, 0.12, 14, STONE, 0, true); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832 + 0.224, c = Math.cos(a), s = Math.sin(a), h = 3 + (i % 3) * 0.7; q.tube([c * 4.4, 0, s * 4.4], [c * 3.7, h, s * 3.7], 0.36, 0.2, 5, i & 1 ? PALE : WHITE); q.blob([c * 3.66, h + 0.16, s * 3.66], 0.2, STAR, LIT, 0, 1, 0, 5); } round(q, 0, 0, 1.15, 0.8, 0.12, 0.8, 9, COOL, 0, true); q.tube([0, 0.8, 0], [0, 1.5, 0], 0.07, 0.05, 4, IRON); q.blob([0, 1.95, 0], 0.46, STAR, LIT, 1, 1, 0, 7); for (const [r, y] of [[0.85, 1.95], [1.25, 1.95]]) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, b = (i + 1) / 10 * 6.2832, t = r > 1 ? 0.5 : -0.4; q.tube([Math.cos(a) * r, y + Math.sin(a) * r * t, Math.sin(a) * r], [Math.cos(b) * r, y + Math.sin(b) * r * t, Math.sin(b) * r], 0.035, 0.035, 3, GOLD); } return q; }, () => { const q = round(g(), 0, 0, 5.5, 5.2, -3, 0.12, 7, STONE, 0, true); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832 + 0.224; q.tube([Math.cos(a) * 4.4, 0, Math.sin(a) * 4.4], [Math.cos(a) * 3.7, 3.6, Math.sin(a) * 3.7], 0.34, 0.2, 3, PALE); } return q.blob([0, 1.95, 0], 0.6, STAR, LIT, 0, 1, 0, 5); }],
]) put(id, near, far);
