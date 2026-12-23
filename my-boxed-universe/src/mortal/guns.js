// Pistols, revolvers, rifles and shotguns in the hands of the player, and the shots of guards and soldiers.
import { SPECIES } from '../creatures/species.js';
import { ITEMS } from './items.js';
import { clamp } from '../core/noise.js';
const R = Math.random;
// The first body on a line of so many metres: { a, d }. Children are never hit.
export function trace(e, f, far, list) {
  const l = Math.hypot(...f) || 1, x = f[0] / l, y = f[1] / l, z = f[2] / l; let best = null, m = far; for (const a of list) { if (a.dead || a.gone || a.hide || a.held || a.kid || a.pet || a.role === 'friend' || a.role === 'pet') continue; const big = a.type === 'b' ? SPECIES[a.spec].big * (a.size || 1) : 1.78, r = a.type === 'b' ? big * 0.36 : 0.36, X = a.x - e[0], Z = a.z - e[2], h = Math.hypot(x, z); let t = h > 0.05 ? (X * x + Z * z) / (h * h) : 0; if (t < -r) continue; t = Math.max(0, t - r * 0.6); if (t >= m || Math.hypot(X - x * (t + r * 0.6), Z - z * (t + r * 0.6)) > r + 0.06) continue; const Y = e[1] + y * t; if (Y < a.y - 0.08 || Y > a.y + big * 1.03) continue; m = t; best = a; } return { a: best, d: m };
}
// A direction somewhere within a cone around f.
export function scatter(f, wide, rnd = R) { const l = Math.hypot(...f) || 1, d = f.map((v) => v / l), up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], q = Math.hypot(...u), U = u.map((v) => v / q), V = [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], a = rnd() * 6.2832, r = Math.sqrt(rnd()) * Math.tan(wide), o = d.map((v, i) => v + (U[i] * Math.cos(a) + V[i] * Math.sin(a)) * r), n = Math.hypot(...o); return o.map((v) => v / n); }
// What is loaded in each gun. Rounds stay in the bag until they are fired, so nothing is lost when a life is saved.
export class Drum {
  constructor() { this.in = new Map(); }
  left(m, w) { return Math.min(this.in.get(w.id) || 0, m.count(w.gun.ammo)); }
  fill(m, w) { const n = Math.min(w.gun.mag, m.count(w.gun.ammo)); this.in.set(w.id, n); return n; }
  shoot(m, w) { const n = this.left(m, w); if (n < 1 || !m.take(w.gun.ammo, 1)) return false; this.in.set(w.id, n - 1); return true; }
}
// Chance that a soldier hits somebody d metres off who moves with v metres a second.
export const luck = (d, v) => clamp(0.82 - d * 0.017 - v * 0.06, 0.04, 0.85);
export class Guns {
  constructor(hands) { this.H = hands; this.drum = new Drum(); this.busy = 0; }
  get w() { const m = this.H.m, w = m && m.weapon(); return w && w.gun ? w : null; }
  stop() { this.busy = 0; }
  // Text for the belt: loaded and in the bag.
  tally() { const w = this.w; if (!w) return ''; const n = this.drum.left(this.H.m, w); return this.busy > 0 ? '...' : `${n}/${this.H.m.count(w.gun.ammo) - n}`; }
  load() { const w = this.w, m = this.H.m; if (!w || this.busy > 0) return false; const have = m.count(w.gun.ammo), n = this.drum.left(m, w); if (!have) { this.H.app.sound.play('click', 0.5); this.H.say(`You have no ${ITEMS[w.gun.ammo].n.toLowerCase()}.`, true); return false; } if (n >= Math.min(w.gun.mag, have)) return false; this.busy = w.gun.load; this.for = w.id; this.H.act = { id: 'load', a: 0, k: w.gun.load }; this.H.app.sound.play('load', 0.6); return true; }
  update(dt) { const H = this.H, w = this.w; if (this.busy > 0) { if (!w || w.id !== this.for) { this.busy = 0; return; } this.busy -= dt; if (this.busy <= 0) { this.busy = 0; this.drum.fill(H.m, w); H.app.sound.play('cock', 0.6); H.hud.fresh(); } } else if (w && H.held && H.cool <= 0 && !H.h.boat) this.fire(); }
  // One pull of the trigger.
  fire() {
    const H = this.H, w = this.w, m = H.m, h = H.h; if (!w || this.busy > 0 || H.cool > 0 || h.mode === 'swim') return; if (!this.drum.shoot(m, w)) { if (!this.load()) H.cool = 0.5; return; } H.cool = w.rate; H.guardT = -1; H.act = { id: 'shot', a: 0, k: Math.min(0.5, w.rate) }; const e = H.r.head, g = w.gun, far = Math.min(g.far, H.target && !H.target.body && H.target.x !== undefined ? Math.hypot(H.target.x - e[0], H.target.y - e[1], H.target.z - e[2]) + 0.4 : g.far), aim = H._look(), side = [Math.cos(H.r.yaw), -Math.sin(H.r.yaw)], L = w.two ? 1.15 : 0.95, M = [h.x + aim[0] * L + side[0] * 0.16, h.y + 1.43 + aim[1] * L, h.z + aim[2] * L + side[1] * 0.16], hurt = new Map(), eye = H.r.app.gfx.cam.position, from = [eye.x, eye.y, eye.z], skip = Math.hypot(eye.x - e[0], eye.y - e[1], eye.z - e[2]);
    const list = H.L.crowd.list.filter((a) => !(H.r.visit.on && H.r.visit.walled(a, h))); let mark = null; for (let i = 0; i < g.pellets; i++) { const d = scatter(aim, g.spread * (H.still ? 1 : 1.9) * (1 - m.skill('archery') * 0.008)), q = trace(from, d, far + skip, list); if (q.a) hurt.set(q.a, (hurt.get(q.a) || 0) + 1); else mark = d; }
    H.app.sound.play(g.pellets > 1 ? 'shotgun' : 'shot', w.dmg > 60 ? 1 : 0.7); H.fx.emit('flame', M[0], M[1], M[2], g.pellets > 1 ? 7 : 4, { spread: 0.03, speed: 1, scale: 0.22 }); H.fx.emit('smoke', M[0], M[1], M[2], 2, { spread: 0.06, scale: 0.6, up: 0.4 }); H.r.turn((R() - 0.5) * 0.012, w.dmg > 60 || g.pellets > 1 ? 0.035 : 0.014); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.08); H.L.crowd.stir(h.x, h.z, 34, 'fear', 5);
    for (const [a, n] of hurt) H._hit(a, w.dmg * n * (H.divine ? 2 : 1) * (0.9 + R() * 0.2), { push: Math.min(6, 1 + n * 0.7), stun: n > 4 ? 0.9 : 0, w }); const t = H.target; if (mark && t && !t.body && t.x !== undefined && Math.hypot(t.x - e[0], t.y - e[1], t.z - e[2]) < g.far) { H.fx.emit(t.tree ? 'chip' : t.wet ? 'splash' : t.house ? 'chip' : 'dust', t.x, t.y + 0.05, t.z, 3 + g.pellets, { spread: g.pellets > 1 ? 0.5 : 0.08, speed: 2, up: 1.2, scale: 0.6 }); } H.hud.fresh();
  }
  // Somebody with a gun fires at the player.
  shotBy(a) { const H = this.H, h = H.h, d = Math.hypot(h.x - a.x, h.z - a.z), v = Math.hypot(h.vx, h.vz), f = [-Math.sin(a.yaw), Math.cos(a.yaw)]; H.app.sound.play('shot', 0.6, clamp(1.2 - d / 60, 0.2, 1)); H.fx.emit('flame', a.x + f[0] * 0.9, a.y + 1.35, a.z + f[1] * 0.9, 3, { spread: 0.04, speed: 1, scale: 0.3 }); H.fx.emit('smoke', a.x + f[0], a.y + 1.4, a.z + f[1], 1, { spread: 0.05, scale: 0.6 }); if (R() < luck(d, H.evade > 0.1 ? 14 : v)) { H._bitten(a, H.F.bite(a) * 0.8); return true; } H.fx.emit('dust', h.x + (R() - 0.5) * 2.4, h.y + 0.1, h.z + (R() - 0.5) * 2.4, 3, { speed: 1.5, up: 1, scale: 0.5 }); return false; }
}
