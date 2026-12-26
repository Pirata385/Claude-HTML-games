// Heat vision. Five levels: a look that only sets things alight, one that cuts, one that melts rock, one that goes deep and
// leaves nothing of the living, and one that splits whole worlds: the one underfoot, or any that hangs in the sky.
import { inTown } from '../life/district.js';
import { SPECIES } from '../creatures/species.js';
import { CULTURES } from '../life/names.js';
import { YARD } from '../life/marks.js';
import { standing } from '../life/honour.js';
import { look as shapeOf, HIGH } from '../build/kinds.js';
import { B } from '../world/biomes.js';
import { U } from '../render/shaders.js';
import { Beam } from '../render/beam.js';
import { lonLat, overGlobe } from '../cosmos/globe.js';
import { Blade } from './blade.js';
import { Burning } from '../life/burning.js';
const R = Math.random, WOOD = [206, 164, 104];
// wide: of the beam. deep: metres under the surface. r: half the width of the cut. far: how far it still bites. burn: seconds until a body gives in.
export const LEVELS = [
  { id: 'burn', name: 'Burn', wide: 0.6, deep: 0, r: 0, far: 420, burn: 1.7, loud: 0.55, edge: [0.62, 0.09, 0.02], core: [1, 0.42, 0.16], halo: 0 },
  { id: 'cut', name: 'Cut', wide: 1, deep: 1.6, r: 0.9, far: 420, burn: 0.7, loud: 1, edge: [1, 0.13, 0.05], core: [1, 0.8, 0.55], halo: 0, start: true },
  { id: 'melt', name: 'Melt', wide: 1.7, deep: 2.6, r: 2.9, far: 700, burn: 0.3, loud: 1.3, edge: [0.85, 0.22, 0.02], core: [1, 0.85, 0.4], halo: 0.12 },
  { id: 'vapor', name: 'Vaporize', wide: 2.7, deep: 34, r: 3.6, far: 1500, burn: 0, loud: 1.7, edge: [0.16, 0.34, 0.9], core: [0.75, 0.9, 1], halo: 0.16 },
  { id: 'sunder', name: 'Split worlds', wide: 4, deep: 900, r: 12, far: 2600, burn: 0, loud: 2.4, edge: [0.34, 0.1, 0.8], core: [0.95, 0.8, 1], halo: 0.2 },
];
const TOLD = { burn: 'This only burns. Grass, trees, roofs and clothes catch fire.', melt: 'Rock melts under this. Hold it in one place and a pool of lava grows.', vapor: 'This goes thirty metres deep, and nothing is left of the living it crosses.', sunder: 'This cuts through worlds, exactly where you look. Draw a line across a moon or a planet in the sky; hold it on the ground and the cut runs all the way round.' };
// Points along a line that was drawn since the last picture. Leaps further than `most` are not lines.
export function trail(from, to, step, most) { if (!from) return [to]; const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]); if (d > most) return [to]; const n = Math.max(1, Math.ceil(d / step - 1e-6)); return Array.from({ length: n }, (_, i) => to.map((v, e) => from[e] + (v - from[e]) * (i + 1) / n)); }
// The strongest cut runs on by itself, straight ahead, until a wall of the box stops it or it has gone round the world.
export class Run {
  constructor(x, z, dir, { side, wrap, step, edge = Infinity }) { this.x = x; this.z = z; this.d = dir; this.side = side; this.wrap = wrap; this.step = step; this.edge = edge; this.v = Math.max(110, side / 8); this.gone = 0; this.left = 0; this.wall = false; this.round = false; }
  get part() { return this.wrap ? Math.min(1, this.gone / this.side) : 0; }
  go(dt) { const o = []; if (this.wall || this.round) return o; this.left += Math.min(this.v * dt, this.step * 12); while (this.left >= this.step) { this.left -= this.step; const X = this.x + this.d[0] * this.step, Z = this.z + this.d[1] * this.step; if (Math.abs(X) > this.edge || Math.abs(Z) > this.edge) { this.wall = true; break; } this.x = X; this.z = Z; this.gone += this.step; o.push([X, Z]); if (this.wrap && this.gone >= this.side) { this.round = true; break; } } return o; }
}
// The line that was drawn on the ground, led on both ways in the direction of the cut.
export const ringPoints = (l, d, side) => { const a = l[0], z = l[l.length - 1], k = side * 0.09; return [[a[0] - d[0] * k, a[1] - d[1] * k], ...l, [z[0] + d[0] * k, z[1] + d[1] * k]]; };
export class Heat {
  constructor(powers) { this.p = powers; this.app = powers.app; this.blade = new Blade(); this.beam = null; this.lit = new Map(); this.used = 0; this.reset(); }
  reset() { this.blade.on.clear(); this.lit.clear(); this.line = null; this.cut = null; this.spot = null; this.run = null; this.hold = 0; this.flowT = 0; this.rayT = 0; this.meter = 0; this.sunT = 0; if (this.beam) this.beam.hide(); }
  get n() { return Math.max(0, LEVELS.findIndex((l) => l.id === this.p.kind.heatray)); } get L() { return this.p.L; } get w() { return this.p.w; } get fx() { return this.p.fx; }
  get far() { return LEVELS[this.n].far; } get loud() { return LEVELS[this.n].loud; }
  chosen() { const p = this.p, id = p.kind.heatray, k = `heat-${id}`; if (!TOLD[id] || p.told.has(k)) return; p.told.add(k); this.app.ui.toast(TOLD[id], id === 'sunder' ? 8500 : 4500); }
  shift(dx, dz) { this.line = this.cut = this.spot = null; if (this.run) { this.run.x += dx; this.run.z += dz; } }
  begin() { this.track = []; this.line = this.p._look(); this.cut = this.spot = this.run = null; this.hold = 0; this.meter = 0; this.sunT = 0; this.blade.on.clear(); }
  // The stroke counts from the press to the release, also when it is quicker than the picture.
  end() { if (this.p.act.id === 'heat' && this.p.act.a > 0.25) this.used++; if (this.line && this.n) this._edge(this.p.aim(), this.p._look()); for (const c of this.blade.end()) this._slice(c); this.line = null; this.run = null; this.meter = 0; if (this.beam) this.beam.hide(); }
  hide() { if (this.beam && this.beam.mesh.visible) this.beam.hide(); }
  // ---- frame while the eyes burn
  update(dt) {
    const p = this.p, n = this.n, K = LEVELS[n], o = p.target, h = p.h, e = p.r.head, d = o.dir, rx = Math.cos(p.r.yaw), rz = -Math.sin(p.r.yaw), first = p.r.first, cam = this.app.gfx.cam; if (!this.beam) { this.beam = new Beam(); this.fx.group.add(this.beam.mesh); } if (p.act.id !== 'heat') p.act = { id: 'heat', a: 0 }; const eyes = [-1, 1].map((s) => [e[0] + rx * s * (first ? 0.16 : 0.035) + d[0] * 0.13, e[1] - (first ? 0.1 : -0.02), e[2] + rz * s * (first ? 0.16 : 0.035) + d[2] * 0.13]), c = cam.position, T = Math.min(o.t, 90);
    // Into the sky the ray ends close by: seen from here that is the same place, and the round of the world does not bend it.
    this.beam.show(eyes, o.sky ? [c.x + d[0] * T, c.y + d[1] * T, c.z + d[2] * T] : [o.x, o.y, o.z], cam, K); if (n > 2) this.app.god.shake = Math.max(this.app.god.shake || 0, n > 3 ? 0.2 : 0.09); if (!this.L.flow) return; if (n) this._edge(o); this.meter = 0; if (n === 4 && o.sky && this._heaven(d, dt)) return; if (this.run) this._go(dt); if (o.sky) return; const fx = this.fx, S = 1 + n * 0.35;
    if (o.wet && !o.body && !o.house) { if (R() < dt * (40 + 30 * n)) fx.emit('smoke', o.x, o.y + 0.2, o.z, 1 + n, { spread: 0.8 + n, up: 3 + 2 * n, scale: 1.6 * S }); if (n < 4) return; } else { if (n && R() < dt * 50) fx.emit('magma', o.x, o.y, o.z, n > 1 ? 2 : 1, { speed: 3 + 2 * n, up: 2 + 2 * n, scale: 0.8 * S }); if (R() < dt * 26) fx.emit('smoke', o.x, o.y + 0.2, o.z, 1, { spread: 0.2, up: 1.4, scale: 0.8 * S }); if (R() < dt * 30) fx.emit('flame', o.x, o.y, o.z, 1, { spread: 0.3 * S, scale: 1.2 * S }); if (n > 2 && R() < dt * 40) fx.emit('light', o.x, o.y + 0.3, o.z, 2, { spread: n, speed: 6 + 3 * n, up: 4, scale: 1.8 }); }
    if (o.body) this._sear(o.body, dt, K); if (p.tick > 0) return; p.tick = 0.09; p._sound('sizzle', o.x, o.z, 0.5); const at = this.spot; if (!at || Math.hypot(at[0] - o.x, at[1] - o.z) > 1.4) this.spot = [o.x, o.z, 0]; else if ((at[2] += 0.09) > (n ? 0.4 : 0.15)) { at[2] = 0; this.L.sky.ignite(o.x, o.z, n ? 1.5 : 2.6); }
    if (o.house) { if (n > 2) this._raze(o.x, o.z, 3 + n); else if (n) p._wreck(o.x, o.y, o.z, 0.4, 0.1 * n * n, null); else this.L.sky.ignite(o.house.x, o.house.z, 2); fx.emit('ember', o.x, o.y, o.z, 6, { spread: 0.6, up: 2, scale: 1.3 }); } if (o.tree && n > 1) { const q = this.app.terrain.propAt(...o.tree); if (q) this._ash(q); }
    if (o.ground && (n > 2 || (!o.body && !o.house && !o.tree))) this._ground(o, n, K, d);
  }
  // Also when the eyes are at rest: whoever caught fire runs, and falls.
  tick(dt) { if (!dt || !this.lit.size || !this.L.flow) return; for (const [a, t] of this.lit) { if (a.dead || a.gone || a.held) { this.lit.delete(a); continue; } const s = this.w.sample(a.x, a.z, 1); if (s.water > s.h + 0.2 || (this.L.here && this.L.here.rain > 0.5)) { this.lit.delete(a); this.fx.emit('smoke', a.x, a.y + 1, a.z, 8, { spread: 0.4, up: 1.5 }); continue; } a.fear = Math.max(a.fear, 2); Burning.set(a, 0.4); if (t - dt <= 0) { Burning.set(a, 7); this.lit.delete(a); a.mine = true; this.L.crowd._die(a); this.fx.emit('soot', a.x, a.y + 1, a.z, 5, { spread: 0.4, up: 1.5, scale: 0.6 }); } else this.lit.set(a, t - dt); } }
  _sear(b, dt, K) {
    const s = b.type === 'b' ? SPECIES[b.spec] : null, big = s ? s.big : 1, fx = this.fx; if (!s || s.realm === 'land') { b.fear = Math.max(b.fear, 2); b.fx = this.p.h.x; b.fz = this.p.h.z; } if (b.kid && this.n) return; if (this.n > 2) { this._vapor(b); return; } b.burn = (b.burn || 0) + dt * (b.star ? 0.3 : 1); if (!this.n) { if (b.burn > 0.35 + big * 0.05 && !this.lit.has(b) && !b.kid) this.lit.set(b, K.burn + big * 0.5 + 1.5); return; }
    if (this.n) Burning.set(b, 0.7); if (b.burn > K.burn + big * 0.12) { b.mine = true; this.L.crowd._die(b); Burning.set(b, 7); fx.emit('flame', b.x, b.y + 0.8, b.z, 8, { spread: 0.5, up: 2, scale: 1.4 }); fx.emit('soot', b.x, b.y + 1, b.z, 5, { spread: 0.4, up: 1.5, scale: 0.6 }); }
  }
  // Nothing stays of a body but a breath of hot air. Children are never harmed; they are found standing beside it.
  _vapor(a, away) { if (a.dead || a.gone) return; if (a.kid) { if (away) { a.x += away[0]; a.z += away[1]; } a.fear = 6; return; } const s = a.type === 'b' ? SPECIES[a.spec] : null, big = s ? s.big : 1.75, y = a.y * U.uVex.value + big * 0.4; this.L.remains._take(a); const m = Math.min(4, big); this.fx.emit('light', a.x, y, a.z, 8 + 4 * m, { spread: big * 0.25, speed: 3, up: 3, scale: 1 + m * 0.3, life: 0.5 }); this.fx.emit('smoke', a.x, y, a.z, 6 + 3 * m, { spread: big * 0.3, up: 3.5, scale: 0.6 + m * 0.5 }); this.fx.emit('ember', a.x, y, a.z, 6, { spread: big * 0.3, up: 2 }); this.p._sound('steam', a.x, a.z, 0.8); }
  _ash(q) { const s = this.L.woods.fell(q), k = q.scale * s.grow; this.fx.emit('ember', q.x, q.y + 2.5 * k, q.z, 10, { spread: 1.2 * k, up: 2.5, scale: 1.4 }); this.fx.emit('smoke', q.x, q.y + 2 * k, q.z, 4, { spread: k, up: 2, scale: 1.6 * k }); }
  // ---- what the beam does to the ground
  _ground(o, n, K, d) {
    const p = this.p, was = this.cut, P = [o.x, o.y, o.z], w = this.w, moved = was ? Math.hypot(P[0] - was[0], P[1] - was[1], P[2] - was[2]) : 9; if (!n) { if (moved < 1.3) return; this.cut = P; const y = this.L.life.year, S = this.L.sky.scars; S.push([Math.round(o.x), Math.round(o.z), 1, y, 0]); this.L.sky.ignite(o.x, o.z, 0); if (this.L.sky.onBurn) this.L.sky.onBurn({ x0: o.x - 3, z0: o.z - 3, x1: o.x + 3, z1: o.z + 3 }); return; }
    if (n === 1) { if (moved < 0.55 || w.edits.ops.length >= 6000) return; const r = K.r + Math.min(0.5, o.t * 0.004), l = moved < 34 ? trail(was, P, 0.85, 34).slice(-18) : [P]; p._shape(p.tag, (s) => { l.forEach(([X, Y, Z]) => { const g = w.sample(X, Z, 1).h0, y = Math.abs(g - Y) < 2.5 ? g : Y; s.dig(X + d[0] * r * 0.35, y + d[1] * r * 0.35, Z + d[2] * r * 0.35, r); if (l.length > 1 && R() < 0.5) this.fx.emit('ember', X, y + 0.2, Z, 1, { spread: 0.3, up: 1.4 }); }); }); this.cut = P; return; }
    const under = w.sample(o.x, o.z, 1).h0 - o.y > 3.5 && !this._open(o); if (under) { if (moved < K.r * 0.5 || w.edits.ops.length >= 6000) return; const r = n === 2 ? 1.8 : n === 3 ? 2.3 : 4.5, m = n === 2 ? 1 : n === 3 ? 9 : 16; p._shape(p.tag, (s) => { for (let i = 0; i < m; i++) s.dig(o.x + d[0] * i * r * 1.1, o.y + d[1] * i * r * 1.1, o.z + d[2] * i * r * 1.1, r); }); this.fx.emit('rock', o.x, o.y, o.z, 10, { spread: r, speed: 6, up: 3, scale: 1.6 }); this.cut = P; return; }
    if (n === 4 && this.track) { const T = this.track, w0 = T[T.length - 1]; if (!w0 || Math.hypot(o.x - w0[0], o.z - w0[1]) > 7) { if (T.length < 160) T.push([o.x, o.z]); } }
    const still = moved < K.r * 0.45; this.hold = still ? this.hold + 0.09 : 0; if (still && (this.wait = (this.wait || 0) - 1) > 0) return; this.wait = 4; const step = K.r * (n === 4 ? 0.62 : 0.6), l = trail(was, P, step, n === 4 ? 160 : 70).slice(-10); let ux = was ? P[0] - was[0] : 0, uz = was ? P[2] - was[2] : 0; if (Math.hypot(ux, uz) < 0.2) { ux = d[0]; uz = d[2]; }
    const grow = n === 2 ? Math.min(5, this.hold * 1.5) : 0, deep = K.deep + (n === 2 ? Math.min(4, this.hold * 0.8) : this.hold * 22); this.L.wrath.together(() => { for (const [X, , Z] of l) this._gash(X, Z, ux, uz, n, K.r + grow, deep); if (n > 2 && !still) this._pierce(o, d, n, K); }); this.cut = P;
    if (n === 2 && (this.flowT -= 0.09) < 0) { this.flowT = 1; this.L.wrath.melt(o.x, o.z); } if (n === 4 && !this.run) { const q = Math.hypot(d[0], d[2]) || 1, H = Math.hypot(d[0], d[2]) > 0.05 ? [d[0] / q, d[2] / q] : this._heading(); this.run = new Run(o.x, o.z, H, { side: w.m.side, wrap: !!w.wrap, step, edge: w.edge - 3 }); this.from = [o.x, o.z]; p._sound('rumble', o.x, o.z, 1); }
  }
  // Is this the bed of something open to the sky, however deep?
  _open(o) { const s = this.w.sample(o.x, o.z, 1); return Math.abs(s.h - o.y) < 2.5; }
  _heading() { return [-Math.sin(this.p.r.yaw), -Math.cos(this.p.r.yaw)]; }
  // Height of the ground beside a cut that runs along u: the cut itself may be there already.
  _rim(x, z, ux, uz, r) { const l = Math.hypot(ux, uz) || 1, a = -uz / l * r * 1.6, b = ux / l * r * 1.6, w = this.w; return (w.sample(x + a, z + b, 1).h0 + w.sample(x - a, z - b, 1).h0) / 2; }
  _gash(x, z, ux, uz, n, r, deep) {
    const p = this.p, top = this._rim(x, z, ux, uz, r), y = this.L.life.year, lava = n === 2 ? r * 0.75 : r * 0.72; p._shape(p.tag, (s) => { s('gash', x, z, r, 1, { top, depth: deep, dry: n !== 3 }); if (n > 2) s('biome', x, z, r * 1.05, 1, { biome: B.ASH, keep: B.LAVA }); if (n !== 3) s('biome', x, z, lava, 1, { biome: B.LAVA }); s('forest', x, z, r * 1.5, 1, { clear: true }); }); if (n !== 3) { const S = this.L.sky.scars, q = S[S.length - 1]; if (!q || q[4] !== 1 || Math.hypot(q[0] - x, q[1] - z) > r * 0.6) S.push([Math.round(x), Math.round(z), Math.max(2, Math.round(lava)), y, 1]); }
    this._raze(x, z, r, ux, uz); if (R() < 0.6) this.fx.emit(n === 3 ? 'smoke' : 'magma', x, top, z, n > 3 ? 8 : 3, { spread: r * 0.6, speed: 4 + 2 * n, up: 6 + 3 * n, scale: 1 + n * 0.5 }); if (n > 2) this.fx.emit('dust', x, top + 0.5, z, 3, { ring: r, speed: 4, scale: 1.5 + n * 0.4 });
  }
  // Rock that stands behind the point the beam touches is cut down to the line of the beam: a gap through the ridge.
  _pierce(o, d, n, K) { if (Math.abs(d[1]) > 0.55) return; const w = this.w, most = n === 4 ? 160 : 70, st = K.r * 0.7; let k = 0; for (let s = st; s < most && k < 16; s += st) { const x = o.x + d[0] * s, y = o.y + d[1] * s, z = o.z + d[2] * s; if (Math.abs(x) > w.edge - 3 || Math.abs(z) > w.edge - 3) break; const h = w.sample(x, z, 1).h0; if (h < y - 1.5) break; k++; this._gash(x, z, d[0], d[2], n, K.r, Math.max(K.deep * 0.3, h - y + 3)); } }
  // Whoever and whatever stands within r.
  _raze(x, z, r, ux = 0, uz = 0) {
    const L = this.L, p = this.p, n = this.n, l = Math.hypot(ux, uz) || 1; for (const a of L.crowd.list) { if (a.hide || a.gone || a.dead || a.held) continue; const X = a.x - x, Z = a.z - z; if (X * X + Z * Z > r * r) continue; const s = -uz / l * X + ux / l * Z < 0 ? -1 : 1, off = [-uz / l * s * (r + 2), ux / l * s * (r + 2)]; if (n > 2) this._vapor(a, off); else if (a.kid) { a.x += off[0]; a.z += off[1]; a.fear = 6; } else { a.mine = true; L.crowd._die(a); this.fx.emit('flame', a.x, a.y + 0.7, a.z, 14, { spread: 0.4, up: 2, scale: 1.8 }); } }
    for (const q of this.app.terrain.treesNear(x, z, r * 1.2).slice(0, 14)) { const t = this.app.terrain.propAt(q[0], q[1]); if (t) this._ash(t); }
    const now = p.h.t, hit = L.life.strike(x, z, r + 2, { power: 3, cause: 'heat', people: 1, quiet: now - (this.toldAt || -99) < 6 }); if (hit.towns.length || hit.houses) { this.toldAt = now; for (const t of hit.towns) p.wrong(t); L.builds.force = true; if (hit.houses) { p._sound('crash', x, z, 0.7); this.fx.emit('ember', x, this.w.sample(x, z, 1).h + 3, z, 24, { spread: r, speed: 3, up: 4, scale: 1.6 }); } } if ((this.scare = (this.scare || 0) + 1) % 4 === 1) L.crowd.stir(x, z, 40 + r * 3, 'fear', 6);
  }
  // ---- the great cut
  _go(dt) {
    const r = this.run, w = this.w, K = LEVELS[4]; const way = r.go(dt); if (way.length) this.L.wrath.together(() => { for (const [x, z] of way) this._gash(x, z, r.d[0], r.d[1], 4, K.r, K.deep); }); this.meter = r.part; const p = this.p, own = this.app.planet; if (r.wall && !r.said) { r.said = true; p._sound('wall', r.x, r.z, 1); this.app.ui.toast('The cardboard smokes, but the box holds.', 4500); } if (!r.wrap) return; if (r.part > 0.22 && !r.warned) { r.warned = true; this.app.ui.toast(`The cut runs around ${own ? own.name : 'the world'}. Let go now, or it comes apart.`, 6000); } if (r.warned && (this.groan = (this.groan || 0) - dt) < 0) { this.groan = 1.6; this.app.sound.play('rumble', 1); } if (r.warned) this.app.god.shake = Math.max(this.app.god.shake || 0, 0.25 + 0.6 * r.part);
    if (r.round) { this.run = null; const S = w.m.side, f = this.from; const l = (this.track || []).filter((q) => Math.hypot(q[0] - f[0], q[1] - f[1]) < S * 0.2); p.use(false); this.app.cosmos.cutHere(ringPoints(l.length ? l : [f], r.d, S).map(([x, z]) => overGlobe(...lonLat(w.at(x), w.at(z), S)))).catch((e) => console.error(e)); }
  }
  // Worlds in the sky, and the bulb.
  _heaven(d, dt) {
    const a = this.app, C = a.cosmos; if (!a.planet || !C.on) return false; const s = a.heavens.pick(d), u = a.gfx.cam.matrixWorld.elements; if (s) { if (C.sunder.broken(s.id) || C.over.gone.has(s.id)) return true; this.meter = C.sunder.strike(s.id, s.dir.map((v) => -v / s.wide), d, [u[4], u[5], u[6]], dt, 0.03); return true; }
    const q = a.heavens.hub.clone().sub(a.gfx.cam.position).normalize(), star = a.planet.id.split('.').slice(0, 3).join('.'); if (C.lit(a.planet.id) && q.x * d[0] + q.y * d[1] + q.z * d[2] > 0.9985) { this.sunT += dt; this.meter = Math.min(1, this.sunT / 2.6); if (this.sunT > 2.6) { this.sunT = 0; C.cord(star); a.sound.play('crash', 1); a.ui.toast('The bulb goes out. It will get very cold here.', 5000); } return true; } this.sunT = 0; return false;
  }
  // ---- the line the beam draws, and what it goes across on the way
  _edge(o, d = o.dir) {
    const c = this.app.gfx.cam.position, e = [c.x, c.y, c.z], was = this.line || d; this.line = d; const far = (o.ground ? o.t : 220) + 3, T = [], ahead = (x, z, r) => { const X = x - e[0], Z = z - e[2], q = Math.hypot(X, Z); return q < far && (q < 6 + r || (X * d[0] + Z * d[2]) > -q * 0.2); };
    for (const a of this.L.crowd.list) { if (a.hide || a.gone || a.dead || a.held || !ahead(a.x, a.z, 1)) continue; const s = a.type === 'b' ? SPECIES[a.spec] : null, big = s ? s.big : a.kid ? 1.2 : 1.75; T.push({ id: a.key, body: a, x: a.x, z: a.z, y0: s && s.realm !== 'land' ? a.y - big * 0.3 : a.y, y1: s && s.realm !== 'land' ? a.y + big * 0.3 : a.y + big, r: s ? big * 0.42 : 0.3 }); }
    const near = Math.min(60, far); for (const q of this.app.terrain.treesNear(e[0] + d[0] * near * 0.5, e[2] + d[2] * near * 0.5, near * 0.5 + 4).slice(0, 60)) { const p = this.app.terrain.propAt(q[0], q[1]); if (!p) continue; const f = this.L.woods.flora[p.type]; T.push({ id: `${q[0]}|${q[1]}`, tree: p, x: p.x, z: p.z, y0: p.y, y1: p.y + f.tall * p.scale * 0.8, r: Math.max(0.3, (f.girth || 0.3) * p.scale * 1.3) }); }
    for (const t of this.L.life.towns) { if (!inTown(t, e[0], e[2], 260)) continue; const style = CULTURES[t.cul].style; for (const b of standing(t)) { if (b.p < 0.99 || b.t === 'fire' || b.t === 'dock' || b.t === 'market' || !ahead(b.x, b.z, 4)) continue; const y = b.y || (b.y = this.w.sample(b.x, b.z, 1).h), [k] = shapeOf(b, style, 0.5); T.push({ id: b, house: b, town: t, x: b.x, z: b.z, y0: y, y1: y + (HIGH[k] || 5), r: (YARD[b.t] || 4) * 0.55 }); } }
    T.push(...this.L.remains.targets(e[0], e[2], far)); for (const q of this.blade.sweep(e, was, d, T)) this._slice(q);
  }
  _slice({ target: t, plane }) {
    const p = this.p, h = p.h, L = this.L, X = t.x - h.x, Z = t.z - h.z, l = Math.hypot(X, Z) || 1, away = [X / l, Z / l], hot = this.n > 2; if (t.body) { const a = t.body; if (a.kid) { L.crowd.stir(a.x, a.z, 2, 'fear', 6); return; } if (hot) this._vapor(a); else if (!L.remains.cutBody(a, plane) && !a.dead && !a.gone) { a.mine = true; L.crowd._die(a); this.fx.emit('flame', a.x, a.y + 0.8, a.z, 12, { spread: 0.4, up: 2, scale: 1.6 }); } L.crowd.stir(t.x, t.z, 22, 'fear', 5); }
    else if (t.tree) { const q = this.app.terrain.propAt(t.tree.x, t.tree.z); if (!q) return; if (hot) { this._ash(q); return; } const s = L.woods.fell(q), k = q.scale * s.grow; if (!L.remains.cutThing(s.make(), plane, { x: q.x, y: q.y, z: q.z, q: [0, -Math.sin(q.rot / 2), 0, Math.cos(q.rot / 2)], scale: k, tint: p.tone(q.tint), flesh: WOOD, stay: true, away: [away[0] * 1.3, away[1] * 1.3], tip: 0.3 })) p.loose.add('tree', s.key, q.x, q.y, q.z, { make: s.make, tint: q.tint, scale: k, yaw: q.rot, r: 1.5, low: 0, topple: 0.02, way: Math.atan2(-away[0], away[1]), light: true }); p._sound('slice', q.x, q.z, 0.6); p._sound('crack', q.x, q.z, 0.6); this.fx.emit('ember', q.x, q.y + 1.2, q.z, 10, { spread: 0.4, speed: 1.4, up: 1 }); }
    else if (t.house) { if (hot) { this._raze(t.x, t.z, 3); return; } const m = p._model(t.house, t.town); p._fallen(t.house, t.town); L.remains.cutThing(m.geo, plane, { ...m, flesh: [116, 84, 60], stay: true, away: [away[0] * 1.8, away[1] * 1.8], tip: 0.12, onHit: (s, v) => { if (v > 5) L.crowd.stir(s.c.p[0], s.c.p[2], 26, 'fear', 5); } }); p._sound('slice', t.x, t.z, 0.8); p._sound('crash', t.x, t.z, 0.6); this.fx.emit('ember', t.x, t.y0 + 2, t.z, 24, { spread: 2.5, speed: 2, up: 1.4, scale: 1.4 }); L.crowd.stir(t.x, t.z, 34, 'fear', 6); } else if (t.slab) { if (hot) { L.remains._drop(t.slab); this.fx.emit('ember', t.x, t.y0 + 1, t.z, 12, { spread: 1, up: 2 }); } else if (L.remains.cutSlab(t.slab, plane)) p._sound('slice', t.x, t.z, 0.6); }
  }
}
