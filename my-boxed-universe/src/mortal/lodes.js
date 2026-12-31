// Boulders with ore in them, where they come to light: on the walls of caves and mines, and in every tunnel that is dug past
// one. Each lies in a fixed place that follows from the seed, and digging does not take it away, so what is left in it can
// be remembered (book.mined). Knows nothing about drawing; render/lodes.js shows the list.
import { CELL, ORES, veinOf, kindOf, bouldersOf, crowded } from './ore.js';
import { partDist } from '../world/deep.js';
import { clamp } from '../core/noise.js';
const LEAST = 1.2, REACH = 1.3, BLAST = 1.6, MOST = 2600, IN_MINES = ['iron_ore', 'silver_ore', 'gold_ore']; // metres below the grass, how far from its place a wall may be, holes larger than any pick's destroy it
const NEAR = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [6, 0], [-6, 0], [0, 6], [0, -6]], DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) DIRS.push([x, y, z].map((v) => v / Math.sqrt(3)));
const jut = (k) => (ORES[k].geode ? 0.5 : ORES[k].crest ? 0.3 : 0.12); // how far its middle stands out of the wall, in radii
export class Lodes {
  constructor() { this.set(null, null); }
  // book: { mined: { id: what is left }, opened }
  set(world, book) { this.w = world; this.book = book || { mined: {}, opened: {} }; this.cells = new Map(); this.list = []; this.falling = []; this.v = 0; this.from = null; this.work = 0; this.stale = false; this.turn = world ? world.edits.turn : 0; }
  left(q) { const n = this.book.mined[q.id]; return n === undefined ? q.full : n; }
  // The land has changed inside a rectangle. Holes only bring something to light; anything else may move the walls themselves.
  forget(b) { if (!this.w) return; this.from = null; if (this.turn !== this.w.edits.turn || !b || b.x0 === undefined) { this.turn = this.w.edits.turn; this.cells.clear(); this.stale = true; return; } const S = this.w.wrap ? this.w.m.side : 0; for (const c of this.cells.values()) for (const q of c) { let x = q.x, z = q.z; if (S) { x += S * Math.round((b.x0 - x) / S); z += S * Math.round((b.z0 - z) / S); } if (x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3 && q.seen !== undefined) { q.was = q.seen; q.seen = undefined; } } }
  // Every lode within r metres that has been worked out so far, also those that no light reaches.
  hidden(x, y, z, r) { const o = [], S = this.w && this.w.wrap ? this.w.m.side : 0; for (const c of this.cells.values()) for (const q of c) { let X = q.x, Z = q.z; if (S) { X += S * Math.round((x - X) / S); Z += S * Math.round((z - Z) / S); } if (Math.hypot(X - x, q.y - y, Z - z) < r && this.left(q) > 0) o.push([X, q.y, Z, q]); } return o; }
  // ---- once per picture. What lies within `far` metres of here; most: how much may be worked out now. True when the list is new.
  tick(x, y, z, far, most = 700) {
    const w = this.w; if (!w) return false; const f = this.from, above = y > w.sample(x, z, 1).h0 + 0.3; /* whoever stands on the grass sees no more than what lies in the light. In a shaft one is below it, open to the sky or not */ if (f && !this.todo && Math.hypot(x - f[0], y - f[1], z - f[2]) < 3 && f[3] === far && f[4] === above) return false; this.work = most; this.todo = false; const list = [], S = w.m.side, H = w.half, up = Math.min(far, 40);
    // On a round world the map is looked at from both ends of its seam.
    for (const X of w.wrap ? [-S, 0, S] : [0]) for (const Z of w.wrap ? [-S, 0, S] : [0]) { const px = x - X, pz = z - Z; if (px < -H - far || px > H + far || pz < -H - far || pz > H + far) continue; const near = []; for (let i = Math.floor((px - far) / CELL); i <= Math.floor((px + far) / CELL); i++) for (let k = Math.floor((pz - far) / CELL); k <= Math.floor((pz + far) / CELL); k++) { const d = Math.hypot((i + 0.5) * CELL - px, (k + 0.5) * CELL - pz); if (d > far + CELL * 0.7) continue; for (let j = Math.floor((y - up) / CELL); j <= Math.floor((y + up) / CELL); j++) near.push([d + Math.abs((j + 0.5) * CELL - y), i, j, k]); } near.sort((a, b) => a[0] - b[0]);
      for (const [, i, j, k] of near) for (const q of this._cell(i, j, k)) { if (q.seen === undefined) { if (this.work > 0) this._look(q); else this.todo = true; } if ((q.seen === undefined ? q.was : q.seen) && (q.day || !above) && this.left(q) > 0) { q.X = q.x + X; q.Z = q.z + Z; if (Math.hypot(q.X - x, q.Z - z) < far) list.push(q); } }
      if (w.deep) for (const b of w.deep.near(px, pz, far)) b.props.forEach((p, n) => { if (p.k !== 'ORE' || p.gone || Math.hypot(p.x - px, p.z - pz) > far || Math.abs(p.y - y) > up) return; const q = p.lode || (p.lode = { id: `${b.d.seed}:${n}`, k: IN_MINES[p.hue || 0], x: p.x, y: p.y + 0.15 + p.s * 0.3, z: p.z, r: 0.12 + p.s * 0.5, full: Math.round(5 + 4 * (p.s - 0.9)), turn: p.yaw, prop: p, seen: 1, sky: 0 }); if (!above && this.left(q) > 0) { q.X = q.x + X; q.Z = q.z + Z; list.push(q); } }); }
    this.from = [x, y, z, far, above]; if (this.cells.size > MOST) for (const [key, c] of this.cells) if (Math.hypot(w.way(x, (c.i + 0.5) * CELL), w.way(z, (c.k + 0.5) * CELL)) > far + 2 * CELL) this.cells.delete(key); if (this.stale && this.todo) return false; /* the land has changed: the old picture stays until the new one is whole */ this.stale = false; const same = list.length === this.list.length && list.every((q, i) => q === this.list[i]); this.list = list; if (!same) this.v++; return !same;
  }
  _cell(i, j, k) {
    const key = (i + 32768) * 4294967296 + (k + 32768) * 65536 + j + 32768; let c = this.cells.get(key); if (c) return c; const w = this.w, v = veinOf(w.m.seed, i, j, k); if (!v) return []; if (this.work <= 0) { this.todo = true; return []; }
    c = []; c.i = i; c.k = k; this.work--; const h0 = w.sample(v.x, v.z, 1).h0, holds = (q) => { const h = q === v ? h0 : w.sample(w.at(q.x), w.at(q.z), 1).h0; return h - q.y > 0 ? kindOf(q, h - q.y, h - w.floor) : null; }, kind = holds(v); if (kind && !crowded(w.m.seed, v, kind, holds)) for (const q of bouldersOf(v, kind)) if (this._place(q, kind)) { q.k = kind; c.push(q); } this.cells.set(key, c); return c;
  }
  // Where it belongs in the ground as it grew. Near a cave it sits on the wall and juts out; otherwise it lies buried.
  _place(q, k) {
    const w = this.w, H = w.half - 1; if (Math.abs(q.x) > H || Math.abs(q.z) > H || q.y < w.floor + 3 || w.sample(q.x, q.z, 1).h0 - q.y < LEAST) return false; const D = (x, y, z) => { this.work--; return w.grown(w.at(x), y, w.at(z)); }; let p = [q.x, q.y, q.z], d = D(...p); const s = d > 0 ? -1 : 1; let n = null;
    if (Math.abs(d) < REACH * 2.2) for (let t = 0; t < REACH / 0.45 && !n; t++) { const e = 0.3, g = [D(p[0] + e, p[1], p[2]) - d, D(p[0], p[1] + e, p[2]) - d, D(p[0], p[1], p[2] + e) - d], l = Math.hypot(...g); if (l < 1e-4) break; const to = p.map((v, i) => v + s * g[i] / l * 0.45), f = D(...to); if (f > 0 !== d > 0) { let a = p, b = to; for (let i = 0; i < 4; i++) { const m = a.map((v, o) => (v + b[o]) / 2); if (D(...m) > 0 === d > 0) a = m; else b = m; } p = b; n = g.map((v) => -v / l); } else { p = to; d = f; } }
    if (n && Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) < REACH && w.sample(w.at(p[0]), w.at(p[2]), 1).h0 - p[1] >= LEAST) { const o = q.r * jut(k); this._put(q, p.map((v, e) => v + n[e] * o)); q.wall = true; const f = [0, 0, 0]; if (ORES[k].geode || ORES[k].crest) { for (const a of DIRS) if (D(q.x + a[0] * q.r * 0.92, q.y + a[1] * q.r * 0.92, q.z + a[2] * q.r * 0.92) < 0) for (let e = 0; e < 3; e++) f[e] += a[e]; q.k = k; this._front(q, f); } } else if (s > 0) return false; // in the middle of a cave, with nothing to hold on to
    // Nothing grows in halls and crypts, and whoever lives in the rock has dug it out long ago.
    if (w.deep) for (const o of w.deep.partsIn(q.x - 3, q.z - 3, q.x + 3, q.z + 3)) if (o.k !== 'mine' && partDist(o, q.x, q.y, q.z) < 1.7) return false; q.home = [q.x, q.y, q.z]; return true;
  }
  // Which way it opens, for those that have a front: to where the air is.
  _front(q, f) { const O = ORES[q.k]; if ((O.geode || O.crest) && Math.hypot(f[0], f[2]) > 0.3) q.turn = Math.atan2(f[0], f[2]); }
  // Where it lies, and whether it is seen: seen 1 when some of it is in the air, sky: how much daylight gets there. Its place
  // follows from the ground as it grew, or from the first hole that touched it. Digging on moves it no more, but what nothing
  // holds any longer falls.
  _look(q) {
    const w = this.w, E = w.edits, [hx, hy, hz] = q.home, D = (x, y, z) => { this.work--; return w.density(x, y, z); }; q.seen = 0; q.lost = false; let first = null; if (E.ops.length) for (const i of E._near(hx, hz) || []) { const o = E.ops[i], d = Math.hypot(o[0] - hx, o[1] - hy, o[2] - hz); if (o[3] > BLAST && d < o[3] - q.r * 0.3) { q.lost = true; q.to = undefined; return; } if (!first && d < o[3] + q.r) first = o; }
    let p = q.home; if (!q.wall && !first) { this._put(q, p); q.to = undefined; return; }
    // A tunnel that has only just touched it: it stands out of the wall as far as those in caves do.
    if (!q.wall) { const v = [first[0] - hx, first[1] - hy, first[2] - hz], d = Math.hypot(...v); if (d > 0.05) { const f = v.map((e) => e / d), go = Math.min(q.r * 1.2, d - first[3] + q.r * jut(q.k)); if (go > 0) p = p.map((e, i) => e + f[i] * go); this._front(q, f); } }
    let n = 0, below = false; for (const d of DIRS) if (D(p[0] + d[0] * q.r * 0.92, p[1] + d[1] * q.r * 0.92, p[2] + d[2] * q.r * 0.92) >= 0) { n++; if (d[1] < -0.3) below = true; } if (n === DIRS.length) { this._put(q, p); q.to = undefined; return; }
    // Nothing holds it any more: it comes to rest on the floor below. Whoever is there sees it fall.
    let y = p[1]; if (first && !below && n < 2 && D(...p) < 0) { const air = (e) => D(p[0], e - q.r * 0.6, p[2]) < 0; for (let i = 0; i < 400 && air(y); i++) y -= 0.25; let a = y, b = Math.min(p[1], y + 0.25); for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (air(m)) b = m; else a = m; } y = b; }
    q.seen = 1; const S = w.sample(p[0], p[2], 1), under = S.h - 1.6 - y; q.sky = under <= 0 ? 1 : 1 / (1 + 0.3 * under); q.day = NEAR.some(([a, b]) => { this.work--; return w.sample(p[0] + a, p[2] + b, 1).h - y < 3.5 || w.open(p[0] + a, p[2] + b); }); // near a cave mouth or a pit
    const from = q.was ? q.y : q.was === 0 ? p[1] : y; if (from > y + 0.02) { this._put(q, [p[0], from, p[2]]); q.to = y; if (!this.falling.includes(q)) { q.v = 0; q.hang = 0.14; this.falling.push(q); } } else { this._put(q, [p[0], y, p[2]]); q.to = undefined; }
  }
  // Boulders on their way down, once per picture. Returns what happened: { k: 'loose' | 'land', q, v: how fast }.
  fall(dt) {
    if (!(dt > 0) || !this.falling.length) return []; const ev = []; this.falling = this.falling.filter((q) => { if (q.to === undefined || this.left(q) <= 0) return false; if (q.hang > 0) { if (q.hang === 0.14) ev.push({ k: 'loose', q, v: 0 }); q.hang -= dt; return true; } q.v = Math.min(19, q.v + 16 * dt); q.y = Math.max(q.to, q.y - q.v * Math.min(dt, 0.034)); if (q.y > q.to + 1e-6) return true; q.y = q.to; q.to = undefined; ev.push({ k: 'land', q, v: q.v }); return false; }); this.v++; return ev;
  }
  _put(q, p) { q.x = this.w.at(p[0]); q.y = p[1]; q.z = this.w.at(p[2]); }
  // ---- for eyes, hands and feet
  // The first one a line meets. c: where it starts, d: its direction, far: how long it is, me: whoever reaches for it, arm: how far.
  meet(c, d, far, me, arm) { let best = null, m = 1e9; for (const q of this.list) { if (this.left(q) <= 0 || Math.hypot(q.X - me[0], q.y - me[1], q.Z - me[2]) - q.r > arm) continue; const x = q.X - c[0], y = q.y - c[1], z = q.Z - c[2], t = x * d[0] + y * d[1] + z * d[2], r = q.r * (ORES[q.k].crest ? 1.5 : 1.2) + 0.2, /* a little wider than it looks: a near miss still counts */ o = x * x + y * y + z * z - t * t; if (t < 0 || o > r * r) continue; const at = t - Math.sqrt(r * r - o); if (at > far + 0.4 || at >= m) continue; m = at; best = q; } return best && { q: best, t: Math.max(0, m) }; }
  // Round things to walk around. A body fits below what hangs from the ceiling and over what hardly rises from the floor.
  blocks(x, z, o) { for (const q of this.list) if (this.left(q) > 0 && Math.hypot(q.X - x, q.Z - z) < 9) o.push({ x: q.X, z: q.Z, r: q.r * 0.6, top: q.y + q.r * 0.7, low: q.y - q.r * 0.7 - 1.75, id: q.id, lode: q }); }
  // Something still hidden near a point, for whoever has just struck the rock beside it.
  behind(x, y, z, r) { let best = null, m = r; const S = this.w && this.w.wrap ? this.w.m.side : 0; for (const c of this.cells.values()) for (const q of c) { if (q.seen !== 0 || q.lost || this.left(q) <= 0) continue; let X = q.x - x, Z = q.z - z; if (S) { X -= S * Math.round(X / S); Z -= S * Math.round(Z / S); } const d = Math.hypot(X, q.y - y, Z) - q.r; if (d < m) { m = d; best = q; } } return best; }
  // n of it are gone. Returns what is left.
  take(q, n) { const l = clamp(this.left(q) - n, 0, q.full); if (l <= 0 && q.prop) { delete this.book.mined[q.id]; this.book.opened[q.id] = 1; q.prop.gone = true; q.full = 0; } else this.book.mined[q.id] = l; if (l <= 0) this.from = null; this.v++; return l; }
}
// How far gone it looks: 0 full, 1 half, 2 nearly empty. A geode shows how far it is open.
export const stageOf = (q, left) => { const f = left / q.full; return ORES[q.k].geode ? (f > 0.99 ? 0 : f > 0.5 ? 1 : 2) : f > 0.67 ? 0 : f > 0.34 ? 1 : 2; };
