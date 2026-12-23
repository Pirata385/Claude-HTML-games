// Everything the player changes. Brush strokes go into sparse grids whose spacing follows the brush size, so a 4 m
// and a 2 km stroke touch about the same number of points. Holes are kept as spheres and stay truly three-dimensional.
import { noise2, clamp, smooth } from '../core/noise.js';
// BOILED: ground that stays dry although it lies below the sea, as the bed of a cut that is still hot.
export const BOILED = -9000;
const NOWATER = -1e4, CH = 32, LIFT = 0, FLAT = 1, BIO = 2, WAT = 3, VEG = 4;
const DEFAULT = [0, 0, 0, NOWATER, 0], TYPES = [Float32Array, Float32Array, Uint8Array, Float32Array, Float32Array];
const keyOf = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

class Layer { // one spacing of one kind
  constructor(kind, L) { this.kind = kind; this.L = L; this.cell = 2 ** L; this.map = new Map(); this.lk = -1; this.lc = null; }
  chunk(cx, cz) { const k = keyOf(cx, cz); if (k === this.lk) return this.lc; this.lk = k; return (this.lc = this.map.get(k) || null); }
  get(i, j) { const c = this.chunk(i >> 5, j >> 5); return c ? c[(j & 31) * CH + (i & 31)] : DEFAULT[this.kind]; }
}

export class Edits {
  constructor() { this.layers = [[], [], [], [], []]; this.ops = []; this.buckets = new Map(); this.any = false; this.dirty = new Set(); this.opsSent = 0; this.opsReset = false; this.history = []; this.stroke = null; this.turn = 0; this.moved = []; this.undone = 0; }
  _layer(kind, L, make) { const list = this.layers[kind]; let l = list.find((q) => q.L === L); if (!l && make) { l = new Layer(kind, L); list.push(l); list.sort((a, b) => a.L - b.L); } return l; }
  // turn counts every change but plain digging: whoever remembers a piece of land asks whether it is still the same.
  _set(l, i, j, v) {
    this.turn++;
    const cx = i >> 5, cz = j >> 5, k = keyOf(cx, cz); let c = l.map.get(k);
    if (this.stroke) { const id = `${l.kind}|${l.L}|${k}`; if (!this.stroke.chunks.has(id)) this.stroke.chunks.set(id, c ? c.slice() : null); this.dirty.add(id); } else this.dirty.add(`${l.kind}|${l.L}|${k}`);
    if (!c) { c = new TYPES[l.kind](CH * CH).fill(DEFAULT[l.kind]); l.map.set(k, c); l.lk = -1; } c[(j & 31) * CH + (i & 31)] = v; this.any = true;
  }
  _put(kind, L, k, arr) { this.turn++; const l = this._layer(kind, L, true); if (arr) l.map.set(k, arr); else l.map.delete(k); l.lk = -1; }
  _refresh() { for (let k = 0; k < 5; k++) this.layers[k] = this.layers[k].filter((l) => l.map.size); this.any = this.ops.length > 0 || this.layers.some((l) => l.length > 0); }

  // ---- queries
  _sum(kind, x, z) { let s = 0; for (const l of this.layers[kind]) { const u = x / l.cell, v = z / l.cell, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; s += (l.get(i, j) * (1 - a) + l.get(i + 1, j) * a) * (1 - b) + (l.get(i, j + 1) * (1 - a) + l.get(i + 1, j + 1) * a) * b; } return s; }
  lift(x, z) { // smooth quadratic spline per spacing
    let s = 0; for (const l of this.layers[LIFT]) {
      const u = x / l.cell + 0.5, v = z / l.cell + 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, wx0 = 0.5 * (1 - a) * (1 - a), wx2 = 0.5 * a * a, wx1 = 1 - wx0 - wx2, wy0 = 0.5 * (1 - b) * (1 - b), wy2 = 0.5 * b * b, wy1 = 1 - wy0 - wy2;
      s += wy0 * (wx0 * l.get(i - 1, j - 1) + wx1 * l.get(i, j - 1) + wx2 * l.get(i + 1, j - 1)) + wy1 * (wx0 * l.get(i - 1, j) + wx1 * l.get(i, j) + wx2 * l.get(i + 1, j)) + wy2 * (wx0 * l.get(i - 1, j + 1) + wx1 * l.get(i, j + 1) + wx2 * l.get(i + 1, j + 1));
    } return s;
  }
  rough(x, z) { return this.layers[FLAT].length ? clamp(1 - this._sum(FLAT, x, z), 0, 1) : 1; }
  forest(x, z) { return this.layers[VEG].length ? clamp(this._sum(VEG, x, z), -1, 1) : 0; }
  water(x, z) { for (const l of this.layers[WAT]) { const i = Math.floor(x / l.cell), j = Math.floor(z / l.cell), w = Math.max(l.get(i, j), l.get(i + 1, j), l.get(i, j + 1), l.get(i + 1, j + 1)); if (w > NOWATER) return w; } return NOWATER; }
  biome(x, z) { for (const l of this.layers[BIO]) { const w = l.cell * 5, i = Math.round(x / l.cell + noise2(901, x / w, z / w) * 1.1), j = Math.round(z / l.cell + noise2(902, x / w, z / w) * 1.1), b = l.get(i, j); if (b) return b; } return 0; }
  _near(x, z) { return this.buckets.get(keyOf(Math.floor(x / 32), Math.floor(z / 32))); }
  opsIn(x0, z0, x1, z1) { const s = new Set(); if (this.ops.length) for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++) for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) { const b = this.buckets.get(keyOf(i, j)); if (b) for (const q of b) s.add(q); } return [...s].sort((a, b) => a - b).map((i) => this.ops[i]); }
  carve(x, z, h, c = 1) { const b = this.ops.length ? this._near(x, z) : null; if (b) for (const q of b) { const o = this.ops[q]; if (o[3] < 0.6 * c) continue; const dx = x - o[0], dz = z - o[2], d = o[3] * o[3] - dx * dx - dz * dz; if (d > 0) { const s = Math.sqrt(d); if (Math.abs(h - o[1]) < s) h = o[1] - s; } } return h; }
  solid(x, y, z, d) { const b = this.ops.length ? this._near(x, z) : null; if (b) for (const q of b) { const o = this.ops[q], dx = x - o[0], dy = y - o[1], dz = z - o[2], s = Math.sqrt(dx * dx + dy * dy + dz * dz) - o[3]; if (s < d && s < 2) d = s; } return d; }

  // ---- strokes
  begin() { this.stroke = { chunks: new Map(), ops: this.ops.length, area: null }; }
  // One act of the god: may come in several parts (same tag) and may happen while a brush stroke is under way.
  act(tag, fn) { const keep = this.stroke, last = this.history[this.history.length - 1]; if (last && last.tag === tag) { this.stroke = last; fn(); this.stroke = keep; return; } this.begin(); this.stroke.tag = tag; fn(); this.commit(); this.stroke = keep; }
  // Changes nobody asked for, such as woods burning down: they cannot be undone.
  quiet(fn) { const keep = this.stroke; this.stroke = null; fn(); this.stroke = keep; }
  _grow(b) { const s = this.stroke; if (s) s.area = s.area ? { x0: Math.min(s.area.x0, b.x0), z0: Math.min(s.area.z0, b.z0), x1: Math.max(s.area.x1, b.x1), z1: Math.max(s.area.z1, b.z1) } : { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 }; return b; }
  commit() { const s = this.stroke; this.stroke = null; if (!s || (!s.chunks.size && s.ops === this.ops.length)) return false; this.history.push(s); if (this.history.length > 24) this.history.shift(); return true; }
  undo() {
    const s = this.history.pop(); if (!s) return null; this.undone++;
    for (const [id, arr] of s.chunks) { const [k, L, key] = id.split('|').map(Number); this._put(k, L, key, arr); this.dirty.add(id); }
    if (this.ops.length > s.ops) { this.ops.length = s.ops; this.opsReset = true; this._index(); } this._refresh(); return s.area || true;
  }
  static spacing(r) { let L = 0; while (2 ** (L + 1) * 6 <= r) L++; return L; }

  // On a round world (side set) a stroke over the seam lands on both ends of the map.
  _images(x, z, r) { const S = this.side, H = S / 2, X = x - S * Math.floor((x + H) / S), Z = z - S * Math.floor((z + H) / S), l = [[X, Z]]; for (const a of [0, -S, S]) for (const b of [0, -S, S]) if ((a || b) && X + a - r < H && X + a + r > -H && Z + b - r < H && Z + b + r > -H) l.push([X + a, Z + b]); return l; }
  stamp(world, tool, x, z, r, strength, ctx) { const b = this._press(world, tool, x, z, r, strength, ctx); if (tool !== 'biome' && tool !== 'forest' && tool !== 'water' && tool !== 'gash') this._stir(b); return b; }
  _press(world, tool, x, z, r, strength, ctx) {
    if (!this.side) return this._stamp(world, tool, x, z, r, strength, ctx); const l = this._images(x, z, r + 5 * 2 ** Edits.spacing(r) + 8), first = this._stamp(world, tool, l[0][0], l[0][1], r, strength, ctx); for (const [X, Z] of l.slice(1)) first.samples += this._stamp(world, tool, X, Z, r, strength, ctx, true).samples; return first;
  }
  _stamp(world, tool, x, z, r, strength, ctx, again) {
    const L = Edits.spacing(r), cell = 2 ** L, R = world.m.relief, reach = tool === 'water' || (tool === 'gash' && ctx.dry) ? r + 2 * cell : r, i0 = Math.ceil((x - reach) / cell), i1 = Math.floor((x + reach) / cell), j0 = Math.ceil((z - reach) / cell), j1 = Math.floor((z + reach) / cell);
    const top = R * 2, bottom = world.floor + 5, lift = this._layer(LIFT, L, true), flat = this._layer(FLAT, L, true); let samples = 0;
    const each = (fn) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = i * cell - x, dz = j * cell - z, d = Math.sqrt(dx * dx + dz * dz) / r; if (d * r <= reach) { samples++; fn(i, j, d, i * cell, j * cell); } } };
    const wipeFiner = (kind) => { for (const l of this.layers[kind]) if (l.L < L) for (const [k, c] of [...l.map]) { const cx = Math.floor(k / 65536) - 32768, cz = (k % 65536) - 32768, s = l.cell; if ((cx + 1) * 32 * s < x - reach || cx * 32 * s > x + reach || (cz + 1) * 32 * s < z - reach || cz * 32 * s > z + reach) continue; for (let q = 0; q < 1024; q++) if (c[q] !== DEFAULT[kind] && !(kind === BIO && c[q] === ctx.keep + 1)) { const i = cx * 32 + (q & 31), j = cz * 32 + (q >> 5), dx = i * s - x, dz = j * s - z; if (dx * dx + dz * dz <= reach * reach) this._set(l, i, j, DEFAULT[kind]); } } };
    if (tool === 'raise' || tool === 'lower') {
      const amt = Math.min(r * 0.09, R * 0.045) * strength * (tool === 'raise' ? 1 : -1);
      each((i, j, d, X, Z) => { const f = 1 - d * d, h = world.sample(X, Z, cell).h0, a = clamp(amt * f * f, bottom - h, Math.max(0, top - h)); this._set(lift, i, j, lift.get(i, j) + a); });
    // Straight down from ctx.top to ctx.depth below it, with steep sides. The same place never gets deeper by cutting twice.
    } else if (tool === 'gash') {
      const bed = Math.max(world.floor + 2, ctx.top - ctx.depth), rim = ctx.top - bed, wat = ctx.dry ? this._layer(WAT, L, true) : null, plan = []; each((i, j, d, X, Z) => { const S = world.sample(X, Z, cell), h = S.h0, to = bed + rim * smooth(0.5, 1, d); if (h > to) plan.push(i, j, to - h); if (wat && S.water <= h && bed < 2) this._set(wat, i, j, BOILED); }); for (let q = 0; q < plan.length; q += 3) this._set(lift, plan[q], plan[q + 1], lift.get(plan[q], plan[q + 1]) + plan[q + 2]);
    } else if (tool === 'flatten') {
      if (ctx.level === undefined) { const s = world.sample(x, z, cell); ctx.level = Math.max(s.h0, s.water > s.h0 ? s.water + 0.6 : -1e9); }
      const plan = []; each((i, j, d, X, Z) => { const f = 1 - smooth(0.55, 1, d), h = world.sample(X, Z, cell).h0; plan.push(i, j, (ctx.level - h) * f * (0.2 + 0.5 * strength), f * 0.3); });
      for (let q = 0; q < plan.length; q += 4) { this._set(lift, plan[q], plan[q + 1], lift.get(plan[q], plan[q + 1]) + plan[q + 2]); this._set(flat, plan[q], plan[q + 1], Math.min(1, flat.get(plan[q], plan[q + 1]) + plan[q + 3])); }
    } else if (tool === 'smooth') {
      const w = i1 - i0 + 5, H = new Float32Array(w * (j1 - j0 + 5)); for (let j = j0 - 2; j <= j1 + 2; j++) for (let i = i0 - 2; i <= i1 + 2; i++) H[(j - j0 + 2) * w + i - i0 + 2] = world.sample(i * cell, j * cell, cell).h0;
      each((i, j, d) => { const f = 1 - smooth(0.5, 1, d), q = (j - j0 + 2) * w + i - i0 + 2, avg = (H[q - 1] + H[q + 1] + H[q - w] + H[q + w] + 0.7 * (H[q - 2] + H[q + 2] + H[q - 2 * w] + H[q + 2 * w])) / 6.8; this._set(lift, i, j, lift.get(i, j) + (avg - H[q]) * f * (0.3 + 0.6 * strength)); this._set(flat, i, j, Math.min(1, flat.get(i, j) + f * 0.06)); });
    } else if (tool === 'water') {
      // The pool may rise to its lowest dry bank. If it touches water already there, it takes that water's level.
      let rim = 1e9, wet = 1e9; const out = (reach + 1.6 * cell) / r;
      for (let a = 0; a < 32; a++) for (const q of [0.5, 1.02, (1 + out) / 2, out]) { const S = world.sample(x + Math.cos(a / 32 * 6.2832) * r * q, z + Math.sin(a / 32 * 6.2832) * r * q, cell); if (S.water > S.h0) wet = Math.min(wet, S.water); else if (q > 1) rim = Math.min(rim, S.h0); }
      rim = Math.min(rim - 0.2, wet); const jump = Math.max(2, 0.2 * r); ctx.level = ctx.level === undefined || rim < ctx.level || rim - ctx.level > jump ? rim : ctx.level;
      const dep = Math.min(1.2 + 0.14 * r * (0.5 + strength), R * 0.25), wat = this._layer(WAT, L, true); wipeFiner(WAT);
      const plan = []; each((i, j, d, X, Z) => { if (d < 1) { const h = world.sample(X, Z, cell).h0, bed = Math.max(bottom, ctx.level - dep * (1 - d * d)); if (h > bed) plan.push(i, j, bed - h); } });
      for (let q = 0; q < plan.length; q += 3) this._set(lift, plan[q], plan[q + 1], lift.get(plan[q], plan[q + 1]) + plan[q + 2]); each((i, j) => this._set(wat, i, j, ctx.level));
    } else if (tool === 'drain') {
      const plan = []; let any = false; each((i, j, d, X, Z) => { const S = world.sample(X, Z, cell); if (S.water > S.h0 - 0.4) { any = true; plan.push(i, j, (S.water + 0.9 - S.h0) * (d < 0.75 ? 1 : 1 - smooth(0.75, 1, d))); } });
      for (let q = 0; q < plan.length; q += 3) this._set(lift, plan[q], plan[q + 1], lift.get(plan[q], plan[q + 1]) + plan[q + 2]);
      if (any && this.layers[WAT].length) { wipeFiner(WAT); for (const l of this.layers[WAT]) if (l.L === L) each((i, j, d) => { if (d < 0.9 && l.get(i, j) > NOWATER) this._set(l, i, j, NOWATER); }); }
    } else if (tool === 'biome') { const l = this._layer(BIO, L, true); wipeFiner(BIO); each((i, j) => { const was = l.get(i, j); if (was !== ctx.biome + 1 && was !== ctx.keep + 1) this._set(l, i, j, ctx.biome + 1); });
    } else if (tool === 'forest') { const l = this._layer(VEG, L, true); each((i, j, d) => { const f = (1 - smooth(0.6, 1, d)) * (0.15 + 0.4 * strength) * (ctx.clear ? -1 : 1); this._set(l, i, j, clamp(l.get(i, j) + f, -1, 1)); }); }
    this._refresh(); const e = reach + 3 * cell, done = (b) => (again ? b : this._grow(b)); return done({ samples, x0: x - e, z0: z - e, x1: x + e, z1: z + e });
  }
  // Ground that was taken away or moved, for the water to look at.
  _stir(b) { if (b && this.moved.length < 200) this.moved.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 }); return b; }
  dig(x, y, z, r) { return this._stir(this._hole(x, y, z, r)); }
  _hole(x, y, z, r) {
    if (this.side) { const l = this._images(x, z, r + 40); let a = null; for (const [X, Z] of l) { const b = this._dig(X, y, Z, r, a ? null : this.ops[this.lastDig]); if (!a) { if (!b) return null; a = b; this.lastDig = this.ops.length - 1; } } return a; }
    return this._dig(x, y, z, r, this.ops[this.ops.length - 1]);
  }
  _dig(x, y, z, r, last) {
    if (last && last[3] === Math.fround(r)) { const d = Math.sqrt((last[0] - x) ** 2 + (last[1] - y) ** 2 + (last[2] - z) ** 2); if (d < r * 0.3) return null; }
    this.ops.push([x, y, z, r].map(Math.fround)); this._indexOne(this.ops.length - 1); this.any = true; return this._grow({ x0: x - r - 2, z0: z - r - 2, x1: x + r + 2, z1: z + r + 2 });
  }
  _indexOne(q) { const [x, , z, r] = this.ops[q], e = r + 2; for (let i = Math.floor((x - e) / 32); i <= Math.floor((x + e) / 32); i++) for (let j = Math.floor((z - e) / 32); j <= Math.floor((z + e) / 32); j++) { const k = keyOf(i, j); let b = this.buckets.get(k); if (!b) this.buckets.set(k, (b = [])); b.push(q); } }
  _index() { this.turn++; this.buckets.clear(); for (let q = 0; q < this.ops.length; q++) this._indexOne(q); }

  // ---- keeping workers in step
  drain() {
    const chunks = []; for (const id of this.dirty) { const [k, L, key] = id.split('|').map(Number), l = this._layer(k, L); chunks.push([k, L, key, (l && l.map.get(key)) || null]); } this.dirty.clear();
    const p = { chunks, reset: this.opsReset, ops: this.opsReset ? this.ops : this.ops.slice(this.opsSent) }; this.opsReset = false; this.opsSent = this.ops.length; return p;
  }
  apply(p) { for (const [k, L, key, arr] of p.chunks) this._put(k, L, key, arr); if (p.reset) { this.ops = p.ops.slice(); this._index(); } else for (const o of p.ops) { this.ops.push(o); this._indexOne(this.ops.length - 1); } this._refresh(); }

  // ---- saving
  serialize() {
    const list = []; let size = 0; for (const kind of this.layers) for (const l of kind) for (const [k, c] of l.map) { list.push([l.kind, l.L, k]); size += c.byteLength; }
    const head = new TextEncoder().encode(JSON.stringify({ v: 1, list, ops: this.ops.length })), out = new Uint8Array(4 + head.length + size + this.ops.length * 16), dv = new DataView(out.buffer); dv.setUint32(0, head.length, true); out.set(head, 4); let at = 4 + head.length;
    for (const kind of this.layers) for (const l of kind) for (const c of l.map.values()) { out.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), at); at += c.byteLength; } for (const o of this.ops) for (const v of o) { dv.setFloat32(at, v, true); at += 4; } return out;
  }
  static parse(buf) {
    const e = new Edits(), b = buf.slice(), dv = new DataView(b.buffer), n = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n;
    for (const [k, L, key] of head.list) { if (!TYPES[k]) throw new Error('unknown layer'); const c = new TYPES[k](CH * CH), bytes = new Uint8Array(c.buffer); if (at + bytes.length > b.length) throw new Error('save is cut short'); bytes.set(b.subarray(at, at + bytes.length)); at += bytes.length; e._put(k, L, key, c); }
    for (let i = 0; i < head.ops; i++) { e.ops.push([0, 4, 8, 12].map((o) => dv.getFloat32(at + o, true))); at += 16; } e._index(); e._refresh(); e.opsSent = 0; return e;
  }
  // Everything as one patch, for a worker that starts from nothing.
  full() { const chunks = []; for (const kind of this.layers) for (const l of kind) for (const [k, c] of l.map) chunks.push([l.kind, l.L, k, c]); this.dirty.clear(); this.opsReset = false; this.opsSent = this.ops.length; return { chunks, reset: true, ops: this.ops }; }
}
