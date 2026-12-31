// The boards of the people of the woods: a platform before and round every house on posts, and bridges of rope from one to the next
// where they lie near enough and nothing stands between. All of it follows from where the houses stand, so nothing is saved.
import { CULTURES } from './names.js';
import { standing } from './honour.js';
import { loftOf, groundOf } from '../build/foot.js';
import { look, HIGH } from '../build/kinds.js';
import { flatness } from './layout.js';
import { hashInt } from '../core/rng.js';
import { B } from '../world/biomes.js';
import { kept } from './nomads.js';
export const LONGEST = 13, HALF = 0.55; // how long a bridge may be, and half its width
const G = 8, key = (i, j) => (i + 4096) * 8192 + (j + 4096), NONE = { list: [], spans: [], grid: new Map() }, known = new WeakMap();
export const lofty = (cul) => CULTURES[cul].style === 'aerie';
// Do two lines on the ground cross?
const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
const toSeg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); };
// Height of a bridge at f (0..1): it hangs through a little.
export const sagOf = (s, f) => s.ya + (s.yb - s.ya) * f - s.sag * 4 * f * (1 - f);
// { list: the platforms, each as loftOf says and with its house b, spans: the bridges { a, b, ya, yb, len, sag } } of a town.
export function loftsOf(l, t) {
  if (!t || !t.b || t.trek || !lofty(t.cul)) return NONE; const mark = `${t.v}|${t.x}|${t.z}`, had = known.get(t); if (had && had.mark === mark) return had; const w = l.w, style = CULTURES[t.cul].style, all = standing(t).filter((b) => b.p > -1), o = { mark, list: [], spans: [], grid: new Map() };
  for (const b of t.b) { if (b.t !== 'home' || b.p < 1) continue; const q = loftOf(b, t.seed, style); if (q) { q.up = q.y; q.y += groundOf(w, b.x, b.z); q.b = b; o.list.push(q); } }
  const ways = []; o.list.forEach((A, i) => { for (let j = i + 1; j < o.list.length; j++) { const B = o.list[j]; if (Math.hypot(A.x - B.x, A.z - B.z) > LONGEST + 9) continue; A.gates.forEach((p, m) => B.gates.forEach((q, n) => { const dx = q.p[0] - p.p[0], dz = q.p[1] - p.p[1], len = Math.hypot(dx, dz), rise = Math.abs(A.y - B.y); if (len < 0.9 || len > LONGEST || rise > len * 0.34 || (dx * p.n[0] + dz * p.n[1]) / len < 0.5 || -(dx * q.n[0] + dz * q.n[1]) / len < 0.5) return; ways.push({ i, j, m, n, v: len + rise * 2, a: p.p, b: q.p, ya: A.y, yb: B.y, len, sag: len * 0.05 }); })); } });
  const used = new Set(); for (const s of ways.sort((a, b) => a.v - b.v)) {
    const A = o.list[s.i], B = o.list[s.j], p = `${s.i}.${s.m}`, q = `${s.j}.${s.n}`, pair = `${s.i}-${s.j}`; if (used.has(p) || used.has(q) || used.has(pair) || o.spans.some((e) => cross(s.a, s.b, e.a, e.b))) continue; const low = Math.min(s.ya, s.yb) - s.sag;
    if (all.some((b) => { const d = toSeg(b.x, b.z, s.a, s.b); if (b === A.b || b === B.b) return d < 1.9; if (b.t === 'home') return d < 4.6; return d < 11 && groundOf(w, b.x, b.z) + (HIGH[look(b, style, 0.5)[0]] || 5) > low - 0.5 && d < (b.t === 'fire' || b.t === 'well' ? 2 : b.s <= -2 ? 9 : 5.5); })) continue;
    let free = true; for (let f = 0.1; f < 1; f += 0.2) if (w.sample(s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f, 1).h > sagOf(s, f) - 2.4) free = false; if (!free) continue; used.add(p).add(q).add(pair); o.spans.push({ a: s.a, b: s.b, ya: s.ya, yb: s.yb, len: s.len, sag: s.sag });
  }
  const put = (e, x, z, r) => { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const k = key(i, j); let c = o.grid.get(k); if (!c) o.grid.set(k, (c = [])); c.push(e); } }; for (const q of o.list) put(q, q.x - t.x, q.z - t.z, Math.hypot(q.u, Math.max(-q.v0, q.v1))); for (const s of o.spans) put(s, (s.a[0] + s.b[0]) / 2 - t.x, (s.a[1] + s.b[1]) / 2 - t.z, s.len / 2 + HALF); known.set(t, o); return o;
}
// The boards over a point: the highest that do not lie above `under`, or null. ds: what else to look through, for tests.
export function boardsAt(l, x, z, under = 1e9) {
  const w = l.w; if (w.wrap) { x = w.at(x); z = w.at(z); } let y = null; for (const t of l.towns) {
    if (!t.b || Math.abs(x - t.x) > 190 || Math.abs(z - t.z) > 190 || !lofty(t.cul)) continue; const c = loftsOf(l, t).grid.get(key(Math.floor((x - t.x) / G), Math.floor((z - t.z) / G))); if (!c) continue; for (const e of c) {
      let h; if (e.len === undefined) { const X = x - e.x, Z = z - e.z, u = X * e.c + Z * e.s, v = -X * e.s + Z * e.c; if (Math.abs(u) > e.u || v < e.v0 || v > e.v1) continue; h = e.y; } else { const ex = e.b[0] - e.a[0], ez = e.b[1] - e.a[1], f = ((x - e.a[0]) * ex + (z - e.a[1]) * ez) / (e.len * e.len); if (f < -0.04 || f > 1.04 || Math.abs((x - e.a[0]) * ez - (z - e.a[1]) * ex) / e.len > HALF) continue; h = sagOf(e, Math.max(0, Math.min(1, f))); } if (h <= under && !(y >= h)) y = h; } } return y;
}
// The house on posts whose door is at a place, or null. r: how near
export function loftBy(l, t, x, z, r = 1.2) { let best = null, m = r; for (const q of loftsOf(l, t).list) { const d = Math.hypot(q.door[0] - x, q.door[1] - z); if (d < m) { m = d; best = q; } } return best; }
// The ladder somebody stands before: { q, up: true from below } or null.
export function ladderBy(l, x, y, z) {
  for (const t of l.towns) { if (!t.b || Math.abs(x - t.x) > 190 || Math.abs(z - t.z) > 190 || !lofty(t.cul)) continue; for (const q of loftsOf(l, t).list) { const b = Math.hypot(q.foot[0] - x, q.foot[1] - z), h = Math.hypot(q.head[0] - x, q.head[1] - z); if (b < 1.35 && y < q.y - 2) return { q, up: true }; if (h < 1.05 && Math.abs(y - q.y) < 0.8) return { q, up: false }; } } return null;
}
// ---- a place among trees, even enough for posts of about the same length
const WOODED = { [B.FOREST]: 1, [B.AUTUMN]: 0.95, [B.TAIGA]: 0.9, [B.JUNGLE]: 0.85, [B.GLOAM]: 0.8, [B.SWAMP]: 0.3, [B.GLASS]: 0.3, [B.GRASS]: 0.12, [B.SAVANNA]: 0.05 };
export function glade(l, x, z, far, gap) {
  const L = l.land; if (L.dirty) L.enrich(L.reach); const lim = l.w.inner - 46, taken = [...l.towns, ...kept(l), ...l.units.filter((u) => u.goal).map((u) => ({ x: u.goal[0], z: u.goal[1] }))], best = []; for (let i = 0; i < L.fert.length; i++) {
    const p = WOODED[L.bio[i]]; if (!p || L.wet[i] || L.slope[i] > 0.42) continue; const [X, Z] = L.at(i), d = Math.hypot(X - x, Z - z); if (d > far || Math.abs(X) > lim || Math.abs(Z) > lim || taken.some((t) => (t.x - X) ** 2 + (t.z - Z) ** 2 < gap * gap)) continue;
    best.push([p * 1.3 + L.rich[i] * 0.4 + L.fresh[i] * 0.15 - L.slope[i] * 0.7 - (far < 1e8 ? d / far * 0.3 : 0) + ((hashInt(l.w.m.seed, i, l.next) & 255) / 255) * 0.2, X, Z]); }
  best.sort((a, b) => b[0] - a[0]); for (const [, X, Z] of best.slice(0, 40)) for (let k = 0; k < 5; k++) { const a = k * 1.571, q = k ? L.cell * 0.32 : 0, px = X + Math.cos(a) * q, pz = Z + Math.sin(a) * q; if (flatness(l.w, px, pz) > 0.52 && l.w.sample(px, pz, 1).h > l.w.S.water + 0.6 && !l.w.open(px, pz)) return [Math.round(px), Math.round(pz)]; } return null;
}
