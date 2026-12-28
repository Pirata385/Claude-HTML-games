// At the wheel of a machine of war (arsenal.js): the turret that turns where one looks, bullets, shells and rockets, what
// becomes of the hull, and mending it. Here is also everything else that goes bang: what a grenade leaves, a gun on three
// legs that sees to itself, and smoke. Belongs to the hands (H); getting in and out is the garage's.
import { ITEMS } from './items.js';
import { K } from '../build/kinds.js';
import { MACHINES, PAINT, MEND, RAISE, stance, lob, words, brief } from './arsenal.js';
import { trace, scatter } from './guns.js';
import { levelIn } from './classes.js';
import { SPECIES } from '../creatures/species.js';
import { gapTo } from '../life/beads.js';
import { solidsOf, gapTo as offWall } from '../build/foot.js';
import { standing } from '../life/honour.js';
import { CULTURES } from '../life/names.js';
import { Burning } from '../life/burning.js';
import { clamp } from '../core/noise.js';
const R = Math.random, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), tall = (a) => (a.type === 'b' ? SPECIES[a.spec].big * (a.size || 1) : 1.75), wide = (a) => (a.type === 'b' ? SPECIES[a.spec].big * 0.34 * (a.size || 1) : 0.34), spared = (a) => a.dead || a.gone || a.hide || a.held || a.kid || a.pet || a.role === 'friend' || a.role === 'pet';
export const SPECIAL = 5, SENTRY = { t: 30, far: 24, rate: 0.17 }, CLOUD = { t: 12, r: 6.5 }; // special shells (five bullets count as one), a turret, a cloud
export class War {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.shells = []; this.cool = this.cool2 = 0; this.rack = 0; this.loading = 0; this.hot = 0; this.sentry = null; this.clouds = []; this.kick = 0; this.want = [0, 0]; this.second = false; const m = this.H.m; if (m) m.plate = null; }
  stop() { this.begin(); }
  shift(dx, dz) { for (const q of [...this.shells, ...this.clouds, ...(this.sentry ? [this.sentry] : [])]) { q.x += dx; q.z += dz; } }
  get L() { return this.H.L; } get fx() { return this.H.fx; }
  play(n, k = 0.6, v) { this.H.app.sound.play(n, k, v); }
  // The machine one sits in, as an item of the world, or null.
  get at() { const b = this.H.h && this.H.h.boat; return b && b.item && MACHINES[b.item.k] ? b.item : null; }
  get on() { return !!this.at; } get M() { const q = this.at; return q && MACHINES[q.k]; }
  // How far foes have to stay away from the middle of it.
  get girth() { const M = this.M; return M ? (M.craft.long + M.craft.wide) * 0.42 : 0; }
  hullOf(q) { const M = MACHINES[q.k]; return q.hp === undefined ? M.hull : q.hp; }
  perk(k) { const m = this.H.m; return (m && m.perks[k]) || 0; }
  // ---- in and out
  enter(q) { const m = this.H.m, M = MACHINES[q.k], b = this.H.h.boat; this.rack = M.main.n || 0; this.loading = 0; this.cool = 0.4; this.cool2 = 0; this.kick = 0; this.second = false; b.top = M.craft.top * (1 + this.perk('drive')); if (M.craft.tracks) b.grip = 1; m.plate = (d, by, o) => this.take(d, by, o); this.want = [this.H.r.yaw, 0]; }
  leave() { const m = this.H.m; if (m) m.plate = null; this.second = false; }
  // A blow meant for whoever sits inside. The steel takes all of it that comes through.
  take(d, by, o = {}) {
    const q = this.at; if (!q) return { dealt: 0 }; const M = MACHINES[q.k], H = this.H, k = by === 'a crash' ? d * 0.8 : d * (1 - M.plate) * (o.magic || o.fire ? 1.25 : 1) * (1 - Math.min(0.7, this.perk('plate'))); q.hp = Math.max(0, this.hullOf(q) - k); const h = H.h; if (!(this.rung > h.t)) { this.rung = h.t + 0.12; this.play('clang', clamp(0.25 + k / 40, 0.25, 1)); this.fx.emit('spark', h.x + (R() - 0.5) * M.craft.wide * 2, h.y + 1.2, h.z + (R() - 0.5) * M.craft.wide * 2, 6, { speed: 4 }); H.app.god.shake = Math.max(H.app.god.shake || 0, clamp(k / 60, 0.04, 0.4)); } if (q.hp <= 0) this.gone = true; return { dealt: 0, hull: k };
  }
  // It burns out. Whoever sat in it gets out with less hair.
  _wreck(q) { const H = this.H, h = H.h, m = H.m, M = MACHINES[q.k], y = h.y + 1; this.gone = false; q.hp = 0; H.garage.leave(); this.bang(q.x, y, q.z, 4.5, 1); H.say(`The ${M.n.toLowerCase()} has burnt out! Four bars of iron and two of steel would raise it again.`, true); H.soft = 2; h.vy = Math.max(h.vy, 5); h.ground = false; if (!m.divine) { const d = Math.min(m.hp - m.maxHp * 0.12, m.maxHp * 0.3); if (d > 0) { m.hp -= d; H._pain({ dealt: d, seared: true }, d); } } }
  // ---- mending
  // What it costs with one's hands: { need, gain } or null when nothing is missing.
  bill(q) { const M = MACHINES[q.k], hp = this.hullOf(q); if (hp >= M.hull - 1) return null; return hp <= 0 ? { need: RAISE, gain: M.hull * 0.35 } : { need: MEND, gain: M.hull * 0.25 }; }
  fix(q, gain, need) { const H = this.H, m = H.m, M = MACHINES[q.k]; for (const [k, n] of Object.entries(need || {})) if (!m.has(k, n) && !m.divine) { H.say(`That takes ${words(need)}.`, true); this.play('undo', 0.4); return false; } if (!m.divine) for (const [k, n] of Object.entries(need || {})) m.take(k, n); q.hp = Math.min(M.hull, this.hullOf(q) + gain * (1 + this.perk('fix'))); this.play('clang', 0.7); this.play('clack', 0.6); this.fx.emit('spark', q.x, q.y + 1.2, q.z, 26, { spread: 1, speed: 4, up: 2 }); H.learn('craft', 3); H.hud.fresh(); H.app.changed(); H.say(q.hp >= M.hull ? `The ${M.n.toLowerCase()} is whole.` : `The ${M.n.toLowerCase()} stands ${Math.round(q.hp / M.hull * 100)} percent.`); return true; }
  // What the act button says beside one: { t, go }, with the other thing one could do.
  offer(q) { const M = MACHINES[q.k], n = M.n.toLowerCase(), c = this.bill(q), mend = c && { t: `${this.hullOf(q) <= 0 ? 'Raise' : 'Mend'} the ${n} (${brief(c.need)})`, go: () => this.fix(q, c.gain, c.need) }; return this.hullOf(q) <= 0 ? mend : { t: `Get into the ${n}`, go: () => this.H.garage.board(q), other: mend }; }
  // The nearest machine for quick hands: the one around them, or one within reach.
  nearest(far = 5) { if (this.at) return this.at; const h = this.H.h; let best = null, m = far; for (const q of this.H.S.book.placed) { if (!MACHINES[q.k]) continue; const d = Math.hypot(q.x - h.x, q.z - h.z) - MACHINES[q.k].craft.long * 0.6; if (d < m) { m = d; best = q; } } return best; }
  // ---- the two buttons
  // Where one looks: { at: [x, y, z] or null, d: the way there }
  _goal() { const H = this.H, t = H.target, e = H.r.head; if (t && !t.sky && Math.hypot(t.x - H.h.x, t.z - H.h.z) > (this.M.craft.long + 1)) { const b = t.body && !t.body.dead ? t.body : null; return b ? [b.x, b.y + tall(b) * 0.55, b.z] : [t.x, t.y, t.z]; } const d = H._look(); return [e[0] + d[0] * 160, e[1] + d[1] * 160, e[2] + d[2] * 160]; }
  // How it stands and points this very moment. yaw: as in the shapes, see garage.js
  pose(q, back = 0) { const M = MACHINES[q.k], y = q === this.at ? -this.H.h.boat.yaw - Math.PI : -q.yaw; return stance(M, { x: q.x, y: q.y, z: q.z, yaw: y, pitch: q.pitch || 0, roll: -(q.lean || 0) }, q.ty || 0, q.tp === undefined ? (M.main.k === 'rockets' ? 0.1 : 0.02) : q.tp, back); }
  // The parts that turn, for whoever draws the traffic.
  parts(q, e) { const M = MACHINES[q.k], P = this.pose(q, q === this.at ? this.kick : 0), o = (k, p) => ({ ...e, k, x: p.at[0], y: p.at[1], z: p.at[2], yaw: p.yaw, pitch: p.pitch, roll: p.roll, v: 0, part: 1 }); return [o(K[`${M.model}T`], P.turret), o(K[`${M.model}B`], P.barrel)]; }
  colour(q) { return this.hullOf(q) <= 0 ? [44, 40, 40] : PAINT[Math.abs(q.c || 0) % PAINT.length]; }
  _turn(dt, q, M, b) {
    const P = this.pose(q), G = this._goal(), x = G[0] - P.root[0], y = G[1] - P.root[1], z = G[2] - P.root[2], d = Math.hypot(x, z), W = M.main, up = W.k === 'rockets' ? lob(d, y, W)[1] : Math.atan2(y, d), hull = -b.yaw - Math.PI, f = Math.atan2(-x, z) - hull, k = Math.exp(-dt * 14); this.goal = G;
    // On a slope the turret is tipped with the hull: what is up there is not quite up here.
    const fx = -Math.sin(f), fz = Math.cos(f), tilt = (q.pitch || 0) * fz + (q.lean || 0) * -fx, step = M.turn * (1 + this.perk('drive')) * dt, off = wrap(f - (q.ty || 0)); q.ty = wrap((q.ty || 0) + clamp(off, -step, step)); const tp = clamp(up - tilt, M.low, M.high); q.tp = tp + ((q.tp === undefined ? 0 : q.tp) - tp) * k; this.off = Math.abs(off) + Math.abs(tp - q.tp) * 0.5 + (up - tilt > M.high + 0.02 || up - tilt < M.low - 0.05 ? 0.4 : 0);
  }
  _ammo(id, n = 1) { const m = this.H.m; if (m.divine) return true; if (!m.has(id, n)) { if (!(this.told > this.H.h.t)) { this.told = this.H.h.t + 3; this.play('click', 0.6); this.H.say(`You have no ${ITEMS[id].n.toLowerCase()}.`, true); } return false; } m.take(id, n); return true; }
  // Is the next one a special one? Bullets count five to one.
  _special(n) { if (!(this.hot > 0)) return false; this.hot = Math.max(0, this.hot - n); if (this.hot <= 1e-6) { this.hot = 0; this.H.say('That was the last of the special ones.'); } return true; }
  _gun(W, at, M) {
    const H = this.H, h = H.h; if (!this._ammo(W.ammo)) { this[W === M.side ? 'cool2' : 'cool'] = 0.6; return; } this[W === M.side ? 'cool2' : 'cool'] = W.rate; const P = this.pose(this.at), G = this.goal, close = this.off < 0.09, d0 = close ? [G[0] - at[0], G[1] - at[1], G[2] - at[2]] : P.ahead, d = scatter(d0, W.spread * (1 - this.perk('steady'))), list = H.L.crowd.list, q = trace(at, d, W.far, list), far = q.a ? q.d : this._wall(at, d, W.far), end = d.map((v, i) => at[i] + v * far), hot = this._special(1 / 5);
    this.play('shot', 0.8); this.fx.emit('flame', at[0], at[1], at[2], 3, { spread: 0.05, speed: 1.4, scale: 0.35 }); this.fx.ray([at, end], 0.018, [255, 226, 150], 0.05); if (R() < 0.3) this.fx.emit('smoke', at[0], at[1], at[2], 1, { spread: 0.1, scale: 0.6, up: 0.5 }); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.05); this.kick = Math.max(this.kick, 0.05); H.L.crowd.stir(h.x, h.z, 40, 'fear', 5); const dmg = W.dmg * (1 + this.perk('cannon')) * (hot ? 1.5 : 1) * (H.divine ? 2 : 1); if (q.a) this._strike(q.a, dmg * (0.9 + R() * 0.2), { push: 1.2 }, hot); else if (far < W.far - 1) this.fx.emit('dust', end[0], end[1], end[2], 3, { spread: 0.1, speed: 2, up: 1.2, scale: 0.6 }); if (hot) this.bang(end[0], end[1], end[2], 1.2, 0.25, true); if (hot && !q.a) this.burst(end[0], end[1], end[2], dmg * 0.7, 1.6, { quiet: 1, hot });
  }
  _strike(a, d, o, hot) { const r = this.H._hit(a, d, { w: { id: 'machine', gun: 1, skill: 'archery' }, far: true, ...o }); if (hot && !r.dead && !a.kid) this.light(a, 3); return r; }
  // Clothes and fur on fire: it goes on hurting for a while.
  light(a, secs) { if (a.gone || a.dead || a.stony) return; Burning.set(a, secs); this.lit = (this.lit || []).filter((q) => q.a !== a); this.lit.push({ a, t: secs, n: 0 }); }
  _shell(M, W) { const q = this.at, P = this.pose(q), hot = this._special(1), d = scatter(P.ahead, 0.002), v = W.v; this.cool = W.rate * (1 - Math.min(0.4, this.perk('load'))); this.kick = 0.42; this.shells.push({ k: 'SHELL', x: P.muzzle[0], y: P.muzzle[1], z: P.muzzle[2], vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, g: 0.6, t: 0, dmg: W.dmg * (1 + this.perk('cannon')) * (hot ? 1.5 : 1), r: W.blast * (hot ? 1.35 : 1), hot }); this.play('boom', 0.75); this.play('crack', 0.6); this.fx.emit('flame', ...P.muzzle, 16, { spread: 0.25, speed: 5, scale: 1.3 }); this.fx.emit('smoke', ...P.muzzle, 10, { spread: 0.5, speed: 2.5, scale: 1.4, up: 0.6 }); this.fx.emit('dust', q.x, q.y + 0.2, q.z, 16, { ring: M.craft.wide + 0.6, speed: 4, flat: true, scale: 1 }); this.H.app.god.shake = Math.max(this.H.app.god.shake || 0, 0.35); const b = this.H.h.boat; if (b && !b.air) b.v -= d[0] * -Math.sin(b.yaw) * 1.1 + d[2] * -Math.cos(b.yaw) * 1.1; }
  _rocket(W) { const q = this.at, P = this.pose(q), hot = this._special(1), n = this.rack, H = this.H, G = this.goal, side = ((n % 4) - 1.5) * 0.3, X = Math.cos(P.barrel.yaw), Z = Math.sin(P.barrel.yaw), at = [P.muzzle[0] + X * side, P.muzzle[1] + (n & 1 ? 0.18 : -0.12), P.muzzle[2] + Z * side], b = H.target && H.target.body, y = G[1] - at[1], T = lob(Math.hypot(G[0] - at[0], G[2] - at[2]), y, W), secs = Math.hypot(G[0] - at[0], G[2] - at[2]) / (T[0] * Math.cos(T[1])), run = b && !b.dead ? (b.sp || 0) * secs * 0.8 : 0 /* where they will be */, x = G[0] - Math.sin(b ? b.yaw : 0) * run + (R() - 0.5) * 3.4 - at[0], z = G[2] + Math.cos(b ? b.yaw : 0) * run + (R() - 0.5) * 3.4 - at[2], far = Math.hypot(x, z), [v, up] = this.off < 0.35 ? lob(far, y, W) : [W.v * 0.7, P.barrel.pitch], f = this.off < 0.35 ? [x / far, z / far] : [P.ahead[0], P.ahead[2]], l = Math.hypot(...f) || 1, c = Math.cos(up) * v; this.rack--; this.cool = W.gap; this.shells.push({ k: 'ROCKET', x: at[0], y: at[1], z: at[2], vx: f[0] / l * c, vy: Math.sin(up) * v, vz: f[1] / l * c, g: W.g, t: 0, dmg: W.dmg * (1 + this.perk('cannon')) * (hot ? 1.5 : 1), r: W.blast * (hot ? 1.35 : 1), hot, trail: 1 }); this.play('whistle', 0.12); this.play('gust', 0.7); this.play('fire', 0.5); this.fx.emit('smoke', ...at, 6, { spread: 0.3, speed: 1.5, scale: 1.2 }); this.fx.emit('flame', ...at, 6, { spread: 0.15, speed: 2, scale: 0.8 }); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.12); }
  // ---- what flies
  // How far a line gets before rock or a house stops it.
  _wall(e, d, far) { const l = Math.hypot(...d) || 1, D = d.map((v) => v / l); for (let t = 0.6; t < far; t += t < 30 ? 0.6 : 1.4) if (this.solid(e[0] + D[0] * t, e[1] + D[1] * t, e[2] + D[2] * t)) return t; return far; }
  solid(x, y, z) { const H = this.H, w = H.w; if (w.density(x, y, z) > 0) return true; const s = w.sample(x, z, 1); if (s.water > s.h && y < s.water) return true; return this.house(x, y, z); }
  house(x, y, z) { const l = this.L.life; for (const t of l.towns) { if (!t.b || Math.hypot(t.x - x, t.z - z) > 170) continue; const style = CULTURES[t.cul].style; for (const b of standing(t)) { if (b.p < 0.3 || Math.abs(b.x - x) > 14 || Math.abs(b.z - z) > 14) continue; const g = this.H.w.sample(b.x, b.z, 1).h; if (y > g + 16) continue; for (const o of solidsOf(b, t.seed, style)) if (y < g + o.top && y > g + o.low && offWall(o, x, z).d < 0.05) return true; } } return false; }
  // A grenade out of the hand of somebody.
  toss(from, d, v, o) { this.shells.push({ k: 'GRENADE', x: from[0], y: from[1], z: from[2], vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, g: 14, t: 0, fuse: 1.6, ...o }); }
  _fly(dt) {
    const C = this.L.crowd; for (let i = this.shells.length - 1; i >= 0; i--) {
      const o = this.shells[i]; o.t += dt; let end = o.t > 9; const n = Math.max(1, Math.ceil(Math.hypot(o.vx, o.vy, o.vz) * dt / 0.7)), k = dt / n; for (let e = 0; e < n && !end; e++) {
        o.vy -= o.g * k; const was = [o.x, o.y, o.z]; o.x += o.vx * k; o.y += o.vy * k; o.z += o.vz * k; if (this.solid(o.x, o.y, o.z)) { if (o.k === 'GRENADE') { [o.x, o.y, o.z] = was; const up = this.solid(o.x, o.y - 0.3, o.z); if (up) { o.vy = Math.abs(o.vy) > 2 ? Math.abs(o.vy) * 0.3 : 0; o.vx *= 0.55; o.vz *= 0.55; } else { o.vx *= -0.35; o.vz *= -0.35; } if (!o.down) { o.down = true; o.fuse = Math.min(o.fuse, o.t + 0.55); /* it has been thinking on the way */ } if (Math.abs(o.vy) > 0.8) this.play('tap', 0.3); if (up && o.vy === 0) o.g = 0; break; } [o.x, o.y, o.z] = was; end = true; break; }
        for (const a of C.list) { if (spared(a) || Math.abs(a.x - o.x) > 6 || Math.abs(a.z - o.z) > 6 || o.y < a.y - 0.2 || o.y > a.y + tall(a) + 0.15) continue; const long = a.type === 'b' && SPECIES[a.spec].front, d = long ? gapTo(a, o.x, o.z).d : Math.hypot(a.x - o.x, a.z - o.z) - wide(a); if (d < 0.25) { end = true; break; } } if (o.k === 'GRENADE' && o.t >= o.fuse) end = true;
      }
      if (o.trail && R() < dt * 60) this.fx.emit(R() < 0.4 ? 'flame' : 'smoke', o.x, o.y, o.z, 1, { spread: 0.08, scale: 0.7 }); if (end) { this.shells.splice(i, 1); this.burst(o.x, o.y, o.z, o.dmg, o.r, o); }
    }
  }
  // ---- what bursts
  // Only the sight and the sound of it. size: metres, k: how loud
  bang(x, y, z, size, k = 1, small) {
    const H = this.H, c = H.h, d = Math.hypot(x - c.x, z - c.z), near = clamp(1 - d / 150, 0.12, 1), n = (v) => Math.max(1, Math.round(v * size / 4)); this.fx.emit('flame', x, y + 0.3, z, n(30), { spread: size * 0.14, speed: size * 1.3, up: 1.5, scale: clamp(size * 0.5, 0.5, 2.6) }); this.fx.emit('spark', x, y + 0.3, z, n(26), { speed: size * 2.2, up: 2 }); if (small) { this.play('pop', k * near); return; } this.fx.emit('soot', x, y + 0.6, z, n(12), { spread: size * 0.2, speed: 2, up: 2.6, scale: 0.8 }); this.fx.emit('dust', x, y + 0.1, z, n(26), { ring: size * 0.3, speed: size * 2, flat: true, scale: 1.1 }); this.fx.emit('rock', x, y + 0.3, z, n(16), { ring: size * 0.25, speed: size * 1.5, up: 5, scale: 0.5 });
    this.play('boom', k * near); if (d < 40) this.play('crash', 0.35 * k * near); H.app.god.shake = Math.max(H.app.god.shake || 0, clamp(0.55 * k * (1 - d / 60), 0, 0.6)); this.L.remains.stain(x, z, size * 0.36, [62, 52, 46], y); if (this.L.woods && this.L.woods.blast) this.L.woods.blast(x, z, size * 0.9, 0.55 * k);
  }
  // Everybody within r of it, less the further away. o: hot: it burns too, own: whoever threw it may be hurt as well
  burst(x, y, z, dmg, r, o = {}) {
    const H = this.H, C = this.L.crowd; if (!o.quiet) this.bang(x, y, z, r); let n = 0; for (const a of C.list.slice()) { if (spared(a) || Math.abs(a.y - y) > r + tall(a)) continue; const long = a.type === 'b' && SPECIES[a.spec].front, g = long ? gapTo(a, x, z) : null, d = Math.max(0, g ? g.d : Math.hypot(a.x - x, a.z - z) - wide(a)); if (d > r) continue; const k = 1 - 0.65 * d / r, t = this._strike(a, dmg * k, { w: undefined, boom: 1, push: 0, stun: o.quiet ? 0.2 : 0.9 * k, heavy: true }, o.hot); n++; if (o.quiet || t.dead || !(t.dealt > 0) || a.v || a.held || tall(a) > 2.6 || k < 0.45) continue; const X = a.x - x, Z = a.z - z, l = Math.hypot(X, Z) || 1; C.toss(a, [X / l * 6 * k, 4.6 * k, Z / l * 6 * k]); a.soft = true; }
    if (!o.quiet) C.stir(x, z, r * 9, 'fear', 6); const h = H.h, m = H.m, d = Math.hypot(h.x - x, h.z - z); if (o.own && m && !m.divine && !this.on && d < r && Math.abs(h.y - y) < r) { const k = 1 - 0.7 * d / r, q = m.hurt(Math.min(dmg * 0.3 * k, m.hp * 0.6), 'their own grenade', { dodge: H.evade > 0.1 }); H._pain(q, q.dealt); } return n;
  }
  // ---- a gun on three legs
  // Whom it may shoot at: whoever is after the player, or a foe.
  _prey(s) { let best = null, m = SENTRY.far; for (const a of this.L.crowd.list) { if (spared(a) || a.master || !(a.hate > 0 || a.role === 'foe')) continue; const d = Math.hypot(a.x - s.x, a.z - s.z); if (d < m && Math.abs(a.y - s.y) < 9 && this._sees(s, a)) { m = d; best = a; } } return best; }
  _sees(s, a) { const x = a.x - s.x, y = a.y + tall(a) * 0.55 - s.y - 1.15, z = a.z - s.z, d = Math.hypot(x, y, z) || 1; return this._wall([s.x + x / d * 0.7, s.y + 1.15 + y / d * 0.7, s.z + z / d * 0.7], [x, y, z], d - 1) >= d - 1.1; }
  plant(x, y, z, yaw) { const m = this.H.m, l = levelIn(m) || 1; this.sentry = { x, y, z, yaw, t: SENTRY.t + this.perk('guns'), cool: 0.8, look: 0, a: null, dmg: (9 + l * 0.75) * (1 + this.perk('cannon') * 0.6), up: 0 }; }
  _guard(dt) {
    const s = this.sentry; if (!s) return; s.t -= dt; s.up = Math.min(1, s.up + dt * 2.5); if (s.t <= 0) { this.sentry = null; this.fx.emit('smoke', s.x, s.y + 0.8, s.z, 8, { spread: 0.4, scale: 1 }); this.play('click', 0.5); return; } if (s.a && (s.a.dead || s.a.gone || s.a.hide)) s.a = null; if ((s.look -= dt) < 0) { s.look = 0.3; s.a = this._prey(s); } if (!s.a) { s.yaw += dt * 0.5; return; } const x = s.a.x - s.x, z = s.a.z - s.z, want = Math.atan2(x, z), off = wrap(want - s.yaw); s.yaw += clamp(off, -dt * 5, dt * 5); if ((s.cool -= dt) > 0 || Math.abs(off) > 0.25) return; s.cool = SENTRY.rate; const e = [s.x + Math.sin(s.yaw) * 0.75, s.y + 1.15, s.z + Math.cos(s.yaw) * 0.75], t = [s.a.x + (R() - 0.5) * 0.5, s.a.y + tall(s.a) * 0.55 + (R() - 0.5) * 0.3, s.a.z + (R() - 0.5) * 0.5]; this.fx.ray([e, t], 0.016, [255, 226, 150], 0.05); this.fx.emit('flame', ...e, 2, { spread: 0.03, speed: 1, scale: 0.25 }); this.play('shot', 0.35, clamp(1 - Math.hypot(s.x - this.H.h.x, s.z - this.H.h.z) / 60, 0.1, 0.7)); if (R() < 0.82) this._strike(s.a, s.dmg, { push: 0.3, boom: 1, w: undefined }, false);
  }
  // ---- smoke
  puff(x, y, z) { this.clouds.push({ x, y, z, t: CLOUD.t }); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i % 3 * 2; this.fx.emit('fog', x + Math.cos(a) * r, y + 0.5, z + Math.sin(a) * r, 5, { spread: 1.4, speed: 2.2, up: 0.1, high: 1.2 }); } this.play('gust', 0.7); this.play('sizzle', 0.5); this._lose(x, z); }
  _lose(x, z) { const F = this.H.F; for (const a of this.L.crowd.list) if (a.hate > 0 && !a.master && !a.dead && Math.hypot(a.x - x, a.z - z) > 3.2 && !(a.hate > 50)) { F._calm(a); a.late = 0; if (a.type === 'p') { a.act = ''; a.flinch = 0.6; } } }
  _haze(dt) { const h = this.H.h; this.clouds = this.clouds.filter((q) => (q.t -= dt) > 0); for (const q of this.clouds) { for (let n = dt * 34 * Math.min(1, q.t / 3); n > R(); n--) { const a = R() * 6.28, r = Math.sqrt(R()) * CLOUD.r; this.fx.emit('fog', q.x + Math.cos(a) * r, q.y + 0.3 + R() * 1.6, q.z + Math.sin(a) * r, 1, { spread: 0.5, speed: 0.3 }); } if (Math.hypot(h.x - q.x, h.z - q.z) < CLOUD.r + this.girth * 0.5) this.H.hide = Math.max(this.H.hide || 0, 0.4); } }
  // ---- what is to be seen of all this (render/things.js)
  signs(out) { for (const o of this.shells) { const l = Math.hypot(o.vx, o.vy, o.vz) || 1; out.push({ k: o.k, out: 1, x: o.x, y: o.y, z: o.z, yaw: Math.atan2(o.vx, o.vz) + (o.k === 'GRENADE' ? o.t * 9 : 0), tilt: o.k === 'GRENADE' ? o.t * 7 * (o.g ? 1 : 0) : Math.asin(clamp(o.vy / l, -1, 1)), s: 1 }); } const s = this.sentry; if (s) { const y = s.y - 1.2 * (1 - s.up); out.push({ k: 'TRIPOD', out: 1, x: s.x, y, z: s.z, yaw: 0.4, s: 1 }, { k: 'SENTRY', out: 1, x: s.x, y: y + 1.12, z: s.z, yaw: s.yaw, s: 1 }); } }
  // Text for the page of a machine: { hull 0..1, main, side, wait }
  tally() { const q = this.at, m = this.H.m; if (!q) return null; const M = MACHINES[q.k], n = (id) => (m.divine ? '∞' : m.count(id)); return { n: M.n, hull: this.hullOf(q) / M.hull, main: M.main.k === 'rockets' ? (this.loading > 0 ? 'loading' : `${this.rack} of ${M.main.n}, ${n(M.main.ammo)} left`) : `${n(M.main.ammo)} ${ITEMS[M.main.ammo].n.toLowerCase()}`, side: M.side && M.side.ammo !== M.main.ammo ? `${n(M.side.ammo)} ${ITEMS[M.side.ammo].n.toLowerCase()}` : '', ready: M.main.k === 'rockets' ? (this.loading > 0 ? 1 - this.loading / M.main.load : 1) : clamp(1 - this.cool / Math.max(0.3, M.main.rate), 0, 1), hot: Math.ceil(this.hot) }; }
  // ---- every frame
  update(dt) {
    const H = this.H, h = H.h, q = this.at; if (!H.m || !(dt > 0)) return; this._fly(dt); this._guard(dt); this._haze(dt); if (this.lit && this.lit.length) for (const e of this.lit.slice()) { e.t -= dt; e.n += dt; if (e.t <= 0 || e.a.dead || e.a.gone) { this.lit.splice(this.lit.indexOf(e), 1); continue; } if (e.n > 0.5) { e.n = 0; H.F.strike(e.a, 4, 'me', {}); } }
    for (const e of H.S.book.placed) if (MACHINES[e.k] && e.hp === 0 && Math.hypot(e.x - h.x, e.z - h.z) < 80 && R() < dt * 5) this.fx.emit('soot', e.x, e.y + 1.6, e.z, 1, { spread: 0.6, up: 1.4, scale: 0.8 });
    if (!q) { this.kick = 0; return; } if (this.gone) { this._wreck(q); return; } const M = MACHINES[q.k], b = h.boat, W = M.main; this.cool -= dt; this.cool2 -= dt; this.kick *= Math.exp(-dt * 5); this._turn(dt, q, M, b); if (H.app.ui.modal && !H.divine) return; if (W.k === 'rockets') { if (this.loading > 0) { this.loading -= dt; if (this.loading <= 0) { this.rack = W.n; this.play('load', 0.6); } } else if (this.rack <= 0) { this.loading = W.load * (1 - Math.min(0.4, this.perk('load'))); this.play('load', 0.4); } }
    if (H.held && this.cool <= 0) { if (W.k === 'gun') this._gun(W, this.pose(q).muzzle, M); else if (W.k === 'shell') { if (this.off > 0.2) { /* it is still turning */ } else if (this._ammo(W.ammo)) this._shell(M, W); else this.cool = 0.6; } else if (this.rack > 0 && !(this.loading > 0)) { if (this.off > 0.5) { /* still turning */ } else if (this._ammo(W.ammo)) this._rocket(W); else this.cool = 0.6; } } if (this.second && M.side && this.cool2 <= 0) this._gun(M.side, this.pose(q).side, M);
  }
}
