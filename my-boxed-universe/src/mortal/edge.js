// What the metals do in a fight: true strikes, lightning that leaps, blades that glow, blows thrown back. H: the hands.
import { SPECIES } from '../creatures/species.js';
const UNDEAD = new Set(['dead', 'knight', 'king']), PHI = [[0, 0.5], [0.8, 0.75], [1.6, 0.4]];
export const undead = (a) => !!a && a.type === 'p' && UNDEAD.has(a.look);
export class Edge {
  constructor(H) { this.H = H; this.rnd = Math.random; this.clear(); }
  clear() { this.hot = 0; this.n = 0; this.burning = []; this.shockT = 0; }
  get p() { const m = this.H.m; return (m && m.perks) || {}; }
  // How hard a blow lands. d: before anything of this, o: what _hit was told; what the fight has to know is added to it.
  aim(a, d, o) {
    const p = this.p; if (o.art || o.spell) return d * (1 + (p.art || 0)); if (!o.w || !o.w.id || o.w.gun) return d; if (p.heavy && o.heavy) d *= 1 + p.heavy; if (p.dead && undead(a)) d *= 1 + p.dead; if (p.heat) d *= 1 + 0.25 * p.heat * this.hot; if (p.crit && this.rnd() < p.crit) { d *= 2.2; o.crit = true; } if (p.pierce) o.pierce = p.pierce; return d;
  }
  // After it has landed. r: what came of it.
  landed(a, r, o) {
    const p = this.p, H = this.H, m = H.m, y = a.y + (a.type === 'b' ? SPECIES[a.spec].big : 1.7) * 0.6; if (!o.w || !o.w.id || o.w.gun || !r.dealt) return; if (o.crit) { H.fx.emit('spark', a.x, y, a.z, 16, { speed: 6, up: 2, scale: 1.4, col: [255, 244, 214] }); H.app.sound.play('clang', 0.4); }
    if (p.leech) { const v = Math.min(m.maxHp - m.hp, r.dealt * p.leech); if (v > 0) { m.hp += v; H.fx.emit('light', H.h.x, H.h.y + 1, H.h.z, 3, { spread: 0.4, up: 0.8, scale: 0.7, col: [120, 236, 160] }); } }
    if (p.heat) { this.hot = Math.min(1, this.hot + 0.22 * p.heat); if (this.hot > 0.55) { H.fx.emit('ember', a.x, y, a.z, 8, { spread: 0.3, speed: 3, up: 1.5 }); if (!r.dead) this.ignite(a, 3.2, 5 + 7 * p.heat); } } if (p.knock && !r.dead && (o.heavy || this.rnd() < p.knock)) H._knock(a);
    if (p.spark && ++this.n % 4 === 0) this.leap(a, r.dealt * p.spark);
  }
  ignite(a, secs, dps) { if (a.kid) return; a.ablaze = Math.max(a.ablaze || 0, secs); const q = this.burning.find((e) => e.a === a); if (q) { q.t = Math.max(q.t, secs); q.dps = Math.max(q.dps, dps); } else this.burning.push({ a, t: secs, dps, tick: 0.5 }); }
  // Lightning from one enemy to the next, never to somebody who has done nothing.
  leap(a, d) {
    const H = this.H, C = H.L.crowd, was = new Set([a]); let from = a; const pts = [[a.x, a.y + 1.1, a.z]]; for (let i = 0; i < 3; i++) { let best = null, far = 7; for (const b of C.list) { if (was.has(b) || b.dead || b.gone || b.hide || b.held || b.pet || b.kid || b.role === 'friend' || !(b.hate > 0 || b.role === 'foe')) continue; const l = Math.hypot(b.x - from.x, b.z - from.z); if (l < far && Math.abs(b.y - from.y) < 4) { far = l; best = b; } } if (!best) break; was.add(best); pts.push([best.x, best.y + 1.1, best.z]); from = best; }
    H.app.sound.play('crack', 0.6); H.fx.emit('spark', a.x, a.y + 1.2, a.z, 14, { speed: 5, up: 2, scale: 1.2, col: [150, 200, 255] }); if (pts.length < 2) { H.F.strike(a, d * 0.6, 'me', { stun: 0.4 }); return 0; } for (let i = 0; i + 1 < pts.length; i++) { const A = pts[i], B = pts[i + 1], l = [A]; for (let k = 1; k < 5; k++) l.push(A.map((v, e) => v + (B[e] - v) * k / 5 + (this.rnd() - 0.5) * 0.5)); l.push(B); H.fx.ray(l, 0.035, [150, 200, 255], 0.14); } let n = 0; for (const b of was) if (b !== a) { n++; H.F.strike(b, d, 'me', { stun: 0.5 }); H.fx.emit('spark', b.x, b.y + 1.1, b.z, 10, { speed: 4, up: 2, col: [150, 200, 255] }); } return n;
  }
  // Somebody has struck the bearer. q: what mortal.hurt() returned, d: how hard it was.
  struck(a, d, q) {
    const p = this.p, H = this.H; if (!a || a.dead || a.kid || q.dodged) return; if (p.mirror && d > 0) { H.F.strike(a, d * p.mirror, 'me', {}); H.fx.emit('spark', a.x, a.y + 1.2, a.z, 5, { speed: 3, col: [220, 246, 255] }); }
    if (p.shock && !a.dead && this.shockT <= 0) { this.shockT = 0.6; H.F.strike(a, p.shock, 'me', { stun: 0.7, push: 2 }); H.app.sound.play('crack', 0.45); for (const [t, y] of PHI) H.fx.ray([[H.h.x, H.h.y + 0.7 + y, H.h.z], [(H.h.x + a.x) / 2 + Math.sin(t * 9) * 0.2, H.h.y + 1.1 + y * 0.6, (H.h.z + a.z) / 2 + Math.cos(t * 7) * 0.2], [a.x, a.y + 0.6 + y, a.z]], 0.02, [150, 200, 255], 0.12); H.fx.emit('spark', a.x, a.y + 1.1, a.z, 10, { speed: 4, col: [150, 200, 255] }); }
  }
  // An arrow or a bullet on its way into the bearer: does the mirror turn it? It flies back to where it came from.
  turns(o) { const p = this.p, H = this.H; if (!p.deflect || !(this.rnd() < p.deflect)) return false; const s = o.from, v = Math.hypot(o.vx, o.vy, o.vz) * 0.8, d = s ? [s.x - o.x, s.y + 1.1 - o.y, s.z - o.z] : [-o.vx, -o.vy, -o.vz], l = Math.hypot(...d) || 1; o.vx = d[0] / l * v; o.vy = d[1] / l * v + (o.g || 0) * l / v / 2; o.vz = d[2] / l * v; o.mine = true; o.t = 0; H.app.sound.play('clang', 0.7); H.fx.emit('spark', o.x, o.y, o.z, 10, { speed: 5, col: [230, 250, 255] }); return true; }
  tick(dt) {
    const H = this.H, h = H.h; this.shockT -= dt; if (this.hot > 0) { this.hot = Math.max(0, this.hot - dt * 0.12); if (!this.p.heat) this.hot = 0; else if (this.hot > 0.45 && this.rnd() < dt * 14 * this.hot) { const y = H.r.yaw; H.fx.emit('ember', h.x - Math.sin(y) * 0.5 + Math.cos(y) * 0.32, h.y + 1.2, h.z - Math.cos(y) * 0.5 - Math.sin(y) * 0.32, 1, { spread: 0.15, up: 0.8 }); } }
    if (this.burning.length) this.burning = this.burning.filter((q) => { const a = q.a; if (a.dead || a.gone) return false; q.t -= dt; if ((q.tick -= dt) <= 0) { q.tick += 0.5; H.F.strike(a, q.dps * 0.5, 'me', { quiet: true }); } return q.t > 0; });
  }
}
