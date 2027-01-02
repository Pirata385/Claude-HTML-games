// Hand to hand on a deck. Whoever fights there belongs to the ship: places are kept in its metres, ways go over its boards and
// stairs, and who is pushed over the side is gone. Fists, blades and wounds are those of everybody else (life/fight.js).
import { floorAt, solidsOn, halfAt, postsOf } from '../life/ships.js';
import { personName, CULTURES } from '../life/names.js';
import { Rng, hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const CELL = 0.5, grids = new WeakMap(), face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// The boards of a ship in squares of half a metre: where one can stand and from where to where one can step.
export class Boards {
  constructor(S) { this.S = S; const B = solidsOn(S), nu = this.nu = Math.ceil(S.W / CELL) * 2 + 1, nw = this.nw = Math.ceil(S.L / CELL) * 2 + 1, Y = this.y = new Float32Array(nu * nw).fill(-99); this.u0 = -(nu - 1) / 2 * CELL; this.w0 = -(nw - 1) / 2 * CELL; for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const u = this.u0 + i * CELL, w = this.w0 + j * CELL, y = floorAt(S, u, w); if (y === null || Math.abs(u) > halfAt(S, w) - 0.4) continue; if (B.every((b) => b.y0 > y + 1.6 || b.y1 < y + 0.35 || (b.r !== undefined ? Math.hypot(b.x - u, b.z - w) > b.r + 0.24 : Math.abs(b.x - u) > b.hx + 0.2 || Math.abs(b.z - w) > b.hz + 0.2))) Y[j * nu + i] = y; } }
  at(u, w) { const i = clamp(Math.round((u - this.u0) / CELL), 0, this.nu - 1), j = clamp(Math.round((w - this.w0) / CELL), 0, this.nw - 1); return j * this.nu + i; }
  // The square nearest to a place that somebody can stand on.
  near(u, w) { const k = this.at(u, w); if (this.y[k] > -90) return k; let best = -1, m = 1e9; for (let q = 0; q < this.y.length; q++) { if (this.y[q] < -90) continue; const d = ((q % this.nu) * CELL + this.u0 - u) ** 2 + (((q / this.nu) | 0) * CELL + this.w0 - w) ** 2; if (d < m) { m = d; best = q; } } return best; }
  spot(k) { return [(k % this.nu) * CELL + this.u0, ((k / this.nu) | 0) * CELL + this.w0]; }
  // How many steps it is from everywhere to one place.
  flow(u, w) { const { nu, nw, y } = this, F = new Int16Array(y.length).fill(-1), s = this.near(u, w), Q = [s]; if (s < 0) return F; F[s] = 0; for (let h = 0; h < Q.length; h++) { const k = Q[h], i = k % nu, j = (k / nu) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = i + a, Z = j + b, q = Z * nu + X; if (X < 0 || Z < 0 || X >= nu || Z >= nw || F[q] >= 0 || y[q] < -90 || Math.abs(y[q] - y[k]) > 0.62) continue; F[q] = F[k] + 1; Q.push(q); } } return F; }
  // The next place on the way there, for somebody who stands at u, w: or null when there is none.
  next(F, u, w) { const { nu, nw, y } = this, k = this.near(u, w), i = k % nu, j = (k / nu) | 0; if (k < 0 || F[k] < 0) return null; if (F[k] === 0) return this.spot(k); let best = k, m = F[k]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = i + a, Z = j + b, q = Z * nu + X; if (X < 0 || Z < 0 || X >= nu || Z >= nw || F[q] < 0 || Math.abs(y[q] - y[k]) > 0.85) continue; if (a && b && (F[j * nu + X] < 0 || F[Z * nu + i] < 0)) continue; const v = F[q] + (a && b ? 0.4 : 0); if (v < m) { m = v; best = q; } } return this.spot(best); }
}
export const boardsOf = (S) => { let g = grids.get(S); if (!g) grids.set(S, (g = new Boards(S))); return g; };
// How many of a crew one sees in a fight, and for how many each of them stands.
export const figures = (crew, most) => { const n = Math.max(0, Math.min(most, crew)); return [n, n ? crew / n : 0]; };
// ---- the fight itself
export class Melee {
  // ship: whose deck it is, on: 1 when it is the player's own deck, ours and theirs: the two ships, side: from which side (u) the boarders come, out: aboard.js' way from the deck into the world
  constructor(H, { ship, S, ours, theirs, side, out, w = 0, most = 8 }) {
    this.H = H; this.ship = ship; this.S = S; this.G = boardsOf(S); this.ours = ours; this.theirs = theirs; this.out = out; this.t = 0; this.men = []; this.state = 'on'; const P = postsOf(S), home = ship === theirs, [n, k] = figures(theirs.crew || 1, most), [m, j] = figures(Math.max(0, (ours.crew || 0) - (home ? 1 : 0)), Math.max(3, most - 2)); this.k = [0, j, k]; this.n0 = n;
    const edge = (i, all) => this.G.spot(this.G.near(side * (halfAt(S, w) - 0.7), clamp(w + (i - (all - 1) / 2) * 1.1, -S.L * 0.7, S.L * 0.6))), post = (i) => { const q = P[i % P.length]; return this.G.spot(this.G.near(q[0], q[1])); };
    for (let i = 0; i < n; i++) this._man(2, i, theirs, home ? post(i) : edge(i, n), i === 0); for (let i = 0; i < m; i++) this._man(1, i, ours, home ? edge(i + 1, m + 1) : post(i + 1), false);
  }
  _man(side, i, s, [u, w], chief) {
    const cul = CULTURES[s.cul] ? s.cul : 0, sex = hash2(s.id, i, 9) > 0.72 ? 1 : 0, y = floorAt(this.S, u, w) || 0, [x, Y, z] = this.out(u, y, w), age = 20 + Math.floor(hash2(s.id, i, 4) * 32), navy = s.r === 'war' || side === 1, a = this.H.L.crowd.host({ type: 'p', role: side === 2 ? 'foe' : 'friend', key: `raid${s.id}.${side}.${i}`, x, y: Y, z, unit: { kind: 'crew', id: s.id, k: side === 1 && this.theirs.k === s.k ? 0 : s.k /* one has to know who is who */, cul, name: s.name }, i, job: chief ? 'captain' : navy || i % 2 === 0 ? 'guard' : 'fisher', who: { name: chief && s.cap ? s.cap : personName(cul, new Rng(s.id * 97 + i)), sex, age, job: 'sailor', roll: hash2(s.id, i, 3) }, age, kid: false, home: null });
    a.deck = s.id; a.hate = side === 2 ? 60 : 0; if (a.star) a.star = null; const f = { a, side, u, w, y, du: 0, dw: 0, cool: 0.3 + this.H.L.crowd.rnd() * 0.8, wind: 0, foe: null, look: 0, F: null, T: 0, down: 0, chief }; this.men.push(f); return f;
  }
  alive(side) { return this.men.filter((f) => f.side === side && !f.a.dead && !f.a.gone && !f.out); }
  // me: [u, w] of the player when they stand on this deck, or null
  update(dt, me) {
    const H = this.H, C = H.L.crowd, F = H.F, G = this.G, S = this.S; this.t += dt; for (const f of this.men) {
      const a = f.a; if (f.out || a.gone) continue; /* what pushes people about elsewhere pushes them over these boards */ const v = a.v || a.shove; if (v) { const n = a.v ? 1 : 0.55, c = Math.cos(this.yaw), s = Math.sin(this.yaw), X = v[0] * n, Z = (a.v ? v[2] : v[1]) * n; f.du += c * X + s * Z; f.dw += -s * X + c * Z; if (a.v) f.down = Math.max(f.down, 1.5); a.v = null; a.shove = null; }
      if (f.du || f.dw) { const u = f.u + f.du * dt, w = f.w + f.dw * dt, hard = Math.hypot(f.du, f.dw); if (Math.abs(u) > halfAt(S, w) - 0.3 && hard > 3.4 && !(f.chief && !a.dead)) { this._over(f); continue; } const y = floorAt(S, u, w); if (y !== null && Math.abs(u) < halfAt(S, w) - 0.35 && Math.abs(y - f.y) < 1.4 && G.y[G.at(u, w)] > -90) { f.u = u; f.w = w; } else f.du = f.dw = 0; const k = Math.exp(-dt * 4); f.du *= k; f.dw *= k; if (Math.hypot(f.du, f.dw) < 0.1) f.du = f.dw = 0; }
      if (a.dead) { if (!f.dead) { f.dead = true; this._lost(f); } this._put(f, dt); continue; } if (this.state !== 'on' && f.side === 2) { a.act = this.state === 'won' ? 'pray' : ''; a.hate = 0; this._put(f, dt); continue; } if (f.down > 0) { f.down -= dt; a.act = f.down > 0.5 ? 'dead' : 'up'; if (f.down <= 0) a.act = ''; this._put(f, dt); continue; } if (a.flinch > 0) { a.flinch -= dt; f.wind = 0; a.act = ''; this._put(f, dt); continue; } if (this.state !== 'on') { a.act = a.act === 'attack' ? '' : a.act; a.sp = 0; this._put(f, dt); continue; }
      this._act(f, dt, me, C, F, G); this._put(f, dt);
    }
    if (this.state !== 'on') return this.state; const them = this.alive(2), us = this.alive(1); if (!them.length || (them.length <= this.n0 * 0.34 && this.t > 2 && C.rnd() < dt * 0.5)) this._end('won'); else if (!us.length && !me) this._end('lost'); return this.state;
  }
  _end(how) { this.state = how; for (const f of this.men) { f.a.hate = 0; if (!f.a.dead && f.side === 1 && how === 'won') { f.a.act = 'cheer'; f.a.a = 0; } } if (how === 'won') this.theirs.crew = Math.max(0, Math.round(this.alive(2).length * this.k[2])); }
  _act(f, dt, me, C, F, G) {
    const a = f.a; f.cool -= dt; if ((f.look -= dt) < 0) { f.look = 0.5 + C.rnd() * 0.3; let best = null, m = 1e9; const all = f.side === 2 && me ? [{ me: true, u: me[0], w: me[1] }] : []; for (const q of [...all, ...this.men.filter((q) => q.side !== f.side && !q.a.dead && !q.out && !q.a.gone)]) { const d = Math.hypot(q.u - f.u, q.w - f.w) + (q === f.foe || (q.me && f.foe && f.foe.me) ? -1 : 0) + 1.1 * this.men.filter((e) => e !== f && e.side === f.side && e.foe && (e.foe === q || (e.foe.me && q.me))).length; if (d < m) { m = d; best = q; } } f.foe = best; f.F = best ? G.flow(best.u, best.w) : null; }
    const q = f.foe; if (!q || (!q.me && (q.a.dead || q.out)) || (q.me && !me)) { f.foe = null; a.act = ''; a.sp = 0; return; } if (q.me) { q.u = me[0]; q.w = me[1]; } const du = q.u - f.u, dw = q.w - f.w, d = Math.hypot(du, dw), yaw = this.yaw + face(du, dw);
    if (f.wind > 0) { f.wind -= dt; a.yaw += wrap(yaw - a.yaw) * Math.min(1, dt * 6); a.sp = 0; if (f.wind <= 0 && d < 2.3) { const k = F.bite(a) * (0.85 + C.rnd() * 0.3) * (f.side === 1 ? 1.15 : 1); if (q.me) { if (F.onBite) F.onBite(a, k); } else F.strike(q.a, k * 0.5, a, { push: 1.2 }); } /* they wear each other down slowly: whoever plays decides how it ends */ return; }
    if (d < 1.75) { a.sp = 0; a.yaw += wrap(yaw - a.yaw) * Math.min(1, dt * 8); if (f.cool <= 0) { f.cool = 1.25 + C.rnd() * 0.8; f.wind = 0.38; a.act = 'attack'; a.a = 0; } else if (a.act === 'attack' && a.a > 0.7) a.act = ''; return; }
    a.act = ''; const to = d < 3 && Math.abs(floorAt(this.S, q.u, q.w) - f.y) < 0.4 ? [q.u, q.w] : f.F && G.next(f.F, f.u, f.w); if (!to) { a.sp = 0; return; } let x = to[0] - f.u, z = to[1] - f.w; const l = Math.hypot(x, z) || 1, v = 2.5 * (f.chief ? 1.1 : 1); x /= l; z /= l; /* room for each other */ for (const e of this.men) { if (e === f || e.out || e.a.dead) continue; const X = f.u - e.u, Z = f.w - e.w, r = Math.hypot(X, Z); if (r < 0.8 && r > 0.01) { x += X / r * (0.8 - r) * 1.6; z += Z / r * (0.8 - r) * 1.6; } }
    const step = (p, r) => { const Y = floorAt(this.S, p, r); if (Y === null || G.y[G.at(p, r)] < -90 || Math.abs(Y - f.y) > 0.5) return false; f.u = p; f.w = r; return true; }; if (!step(f.u + x * v * dt, f.w + z * v * dt) && !step(f.u + x * v * dt, f.w) && !step(f.u, f.w + z * v * dt)) { const c = G.spot(G.near(f.u, f.w)); f.u += (c[0] - f.u) * Math.min(1, dt * 6); f.w += (c[1] - f.w) * Math.min(1, dt * 6); } a.sp = v; a.yaw += wrap(this.yaw + face(x, z) - a.yaw) * Math.min(1, dt * 8);
  }
  _put(f, dt) { const a = f.a, y = floorAt(this.S, f.u, f.w); if (y !== null) f.y += (y - f.y) * Math.min(1, dt * 14); const [X, Y, Z] = this.out(f.u, f.y, f.w); a.x = a.tx = X; a.y = Y; a.z = a.tz = Z; const go = !a.dead && a.sp > 0 ? a.sp : 0; a.run = (a.run || 0) + ((go > 1.6 ? 0.5 : 0) - (a.run || 0)) * Math.min(1, dt * 6); if (go) a.ph = ((a.ph || 0) + go * dt / (1.35 + 1.15 * a.run)) % 1; }
  _lost(f) { const s = f.side === 2 ? this.theirs : this.ours, k = this.k[f.side]; f.T = 1; s.crew = Math.max(0, Math.round((s.crew || 0) - k)); }
  _over(f) { f.out = true; const a = f.a, [x, , z] = this.out(f.u + Math.sign(f.u) * 1.6, 0, f.w); if (!a.dead) this._lost(f); this.H.fx.emit('splash', x, 0.1, z, 16, { spread: 0.6, speed: 3, up: 4 }); this.H.app.sound.play('water', 0.8); a.deck = 0; this.H.L.crowd.dismiss(a); if (f.side === 2 && !a.dead) this.H.say(`${a.who.name} goes over the side.`); }
  get yaw() { return this.pose ? this.pose.yaw : 0; }
  end() { for (const f of this.men) { if (f.a.gone || f.out) continue; f.a.deck = 0; this.H.L.crowd.dismiss(f.a); } this.men = []; }
}
