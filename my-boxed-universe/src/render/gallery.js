// Pictures of those who ruled: what they looked like, painted small with large strokes, and hung in their frames as one mesh of
// coloured dabs, lit like everything else in the room.
import { Geo } from './geo.js';
import { dress } from '../creatures/human.js';
import { dressAzhuran } from '../creatures/azhuran.js';
import { bloodWith } from '../life/azhuran.js';
import { raceOf } from '../life/races.js';
import { BANNERS } from '../life/names.js';
import { ELEMENTS } from '../mortal/magic.js';
import { lineage } from '../life/memory.js';
import { turned } from '../inside/kit.js';
import { Rng, seedFrom, hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const SEEN = 16, HATED = -26, DABS = [30, 40]; // how fondly somebody must be remembered to hang on a wall, and when the face is cut out
// Who hangs in the houses of a realm: the one of today, then the best, and at the end one whom they would rather forget.
export function sitters(l, k) { const all = lineage(l, k), now = all.pop(), good = all.filter((q) => q.r >= SEEN).sort((a, b) => b.r - a.r), bad = all.filter((q) => !q.x && q.r <= HATED).sort((a, b) => a.r - b.r)[0]; return [now, ...good.slice(0, 7), ...(bad ? [{ ...bad, cut: true }] : [])]; }
const GROUND = { bold: [104, 46, 38], wise: [44, 62, 84], kind: [74, 84, 52], cruel: [52, 34, 44], pious: [98, 82, 52], builder: [92, 66, 44], idle: [82, 66, 88], restless: [46, 82, 82] };
// Clothes and blood of somebody, from the little that is known.
export function likeness(q, k) {
  /* an archmage of the school of magic (life/halls.js) */ if (q.arch) { const s = seedFrom(q.n); return { dress: q.d || dress({ roll: q.o, cul: k.cul, era: 2, job: 'mage', sex: q.s, old: q.old }), blood: null, ground: ELEMENTS[q.el] ? ELEMENTS[q.el].c.map((v) => v * 0.34) : [60, 52, 84], seed: s % 97 }; }
  const race = raceOf(k.cul).id, s = seedFrom(`${q.n}|${q.s}`), roll = q.o === undefined ? hash2(s, 1, 2) : q.o, era = clamp(q.x ? 2 : q.e ? q.e[1] : 2, 1, 6), slow = raceOf(k.cul).age || 1, old = clamp(((Math.min(q.z, q.b + 90 * slow) - q.b) / slow - 34) / 30, 0, 1), o = { roll, cul: k.cul, era, job: 'ruler', sex: q.s, old, banner: BANNERS[k.color] }; if (race !== 'azhuran') return { dress: dress(o), blood: null, ground: GROUND[q.t], seed: s % 97 }; const blood = q.bl || bloodWith(11, new Rng(s)); return { dress: dressAzhuran({ ...o, blood, own: true }), blood: { ...blood, wings: false }, ground: GROUND[q.t], seed: s % 97 };
}
export function paint(portraits, q, k, canvas) { const L = likeness(q, k); try { portraits.person(canvas, L.dress, L.blood, L.ground, L.seed); } catch (e) { return false; } if (q.cut) { const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height; for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#1d1512' : '#3a2a22'; g.save(); g.translate(w * (0.5 + (hash2(L.seed, i, 1) - 0.5) * 0.12), h * (0.36 + (hash2(L.seed, i, 2) - 0.5) * 0.2)); g.rotate((hash2(L.seed, i, 3) - 0.5) * 1.6); g.fillRect(-w * 0.24, -h * 0.018, w * 0.48, h * (0.03 + hash2(L.seed, i, 4) * 0.05)); g.restore(); } } return true; }
// list: [{ p: the frame, q: who }]. One mesh in the axes of the house, or null.
export function dabs(portraits, k, list) {
  const [W, H] = DABS, g = new Geo(); for (const { p, q } of list) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; if (!paint(portraits, q, k, c)) continue; const d = c.getContext('2d').getImageData(0, 0, W, H).data, at = (u, v) => { const [x, z] = turned(u * 0.72 - 0.36, 0.034, p.turn); return [p.x + x, p.y + 1.06 - v * 0.97, p.z + z]; }, tone = (i) => [0, 1, 2].map((e) => Math.round(d[i * 4 + e] / 12) * 12); for (let y = 0; y < H; y++) for (let x = 0; x < W;) { const a = tone(y * W + x); let e = x + 1; while (e < W && tone(y * W + e).every((v, i) => v === a[i])) e++; g.quad(at(x / W, (y + 1) / H), at(e / W, (y + 1) / H), at(e / W, y / H), at(x / W, y / H), a); x = e; }
  } return g.count ? g : null;
}
