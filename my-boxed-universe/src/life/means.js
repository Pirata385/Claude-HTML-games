// What the arts of the elements may do to the world, to the eye and to the ear. arts.js and mastery.js know nothing of
// drawing; everything they touch goes through this. L: Living
import { exhale } from '../render/exhale.js';
import { U } from '../render/shaders.js';
import { inTown } from './district.js';
import { metalOf } from '../mortal/items.js';
import { clamp } from '../core/noise.js';
const DRY = { h: -1e5, water: -1e6 };
export function meansOf(L) {
  const a = L.app, V = () => U.uVex.value, under = () => a.rider.on && (a.rider.depth > 2 || a.rider.visit.on), firm = (x, z, r) => !under() && Math.max(Math.abs(x), Math.abs(z)) < (L.world.wrap ? 1e9 : L.world.edge - r - 2) && !L.life.towns.some((t) => inTown(t, x, z, r + 26) || Math.hypot(t.x - x, t.z - z) < r + 20), near = (x, z, far) => Math.max(0, 1 - Math.hypot(a.gfx.cam.position.x - x, a.gfx.cam.position.z - z) / far); return {
    get crowd() { return L.crowd; }, rnd: Math.random, fx: { emit: (k, x, y, z, n, o) => L.fx.emit(k, x, y * V(), z, n, o), ray: (p, w, c, t) => L.fx.ray(p.map((q) => [q[0], q[1] * V(), q[2]]), w, c, t), pillar: (...q) => { if (L.fx.pillar) L.fx.pillar(...q); } }, sound: (name, k, x, z) => { const n = near(x, z, 110); if (n > 0.03) a.sound.play(name, k, n); }, flame: (...q) => { if (L.tongues.length < 60) L.tongues.push(q); },
    density: (x, y, z) => L.world.density(x, y, z), sample: (x, z) => (a.rider.on && a.rider.visit.on ? DRY /* a house has no sea */ : L.world.sample(x, z, 1)), firm, ignite: (x, z, r) => { if (!under()) L.sky.ignite(x, z, r); }, quench: (x, z, r) => { if (!under()) L.sky.quench(x, z, r); }, breath: (g, J, dt, first) => exhale(L, g, J, dt, first), glow: (x, y, z) => { L.lamps = L.lamps || []; L.lamps.push([x, y - 0.6, z, 12]); },
    grow: (x, z, r) => { if (under() || L.life.towns.some((t) => inTown(t, x, z, 4)) || (L.world.m.params.planet && L.world.m.params.planet.dead)) return; L.wrath._shape('regrowth', (s) => { for (let i = 0; i < 2; i++) s('forest', x, z, r, 1); }); },
    cut: (x, y, z, d) => { for (const q of a.terrain.treesNear(x, z, 1.1)) { const p = a.terrain.propAt(q[0], q[1]); if (!p || Math.hypot(p.x - x, p.z - z) > 1.1) continue; const F = L.woods.flora[p.type], s = L.woods.shape(p); if (!['tree', 'palm'].includes(F.kind) || !s || !(s.s > 0.9) || y - p.y > F.tall * p.scale * 0.6 || y < p.y - 1) continue; if (F.girth * p.scale > 0.75) { L.fx.emit('chip', p.x, y * V(), p.z, 8, { speed: 3 }); return true; } L.woods.topple(p, p.x - d[0], p.z - d[2]); L.fx.emit('leaf', p.x, (y + 2) * V(), p.z, 12, { spread: 1, speed: 2 }); return true; } return false; },
    // The player is thrown, or loses the ground under the feet for a moment.
    fling: (v, hold) => { const r = a.rider, h = r.on && r.hero; if (!h || !r.mortal || r.hands.dying || h.boat) return; const k = r.hands.dragon.on ? 0.35 : r.hands.mount ? 0.3 : 1; if (v[0] || v[1] || v[2]) { h.vx += v[0] * k; h.vz += v[2] * k; h.vy = Math.max(h.vy, Math.min(12, v[1] * k)); if (v[1] * k > 2) h.ground = false; r.hands.soft = 0; } if (hold) r.hands.snare = Math.max(r.hands.snare || 0, hold); },
    shine: (o, r) => { const c = a.gfx.cam.position, d = Math.hypot(c.x - o[0], c.y - o[1] * V(), c.z - o[2]); U.uFlash.value = Math.max(U.uFlash.value, 0.9 * clamp(1 - d / (r * 2.5), 0, 1)); },
  // ---- the great arts (mastery.js)
    eye: () => { const c = a.gfx.cam.position; return [c.x, c.y / V(), c.z]; }, shake: (x, z, k) => L.wrath._shake(x, z, k), funnel: (x, y, z, r, f) => { L.wrath.whirls.push([x, y, z, r, f]); }, dim: (k, mine) => { L.dusk = [k, mine]; }, disarm: (secs) => { if (a.rider.mortal) a.rider.hands.disarm(secs); },
    // The ground gives way along P: [[x, z]]. Not in a town and not below the ground. Returns whether it did.
    carve: (P, r, deep) => { const w = L.world; if (!P.every(([x, z], i) => i % 3 || firm(x, z, r))) return false; const rim = P.map(([x, z], i) => { const [u, v] = P[Math.min(P.length - 1, i + 1)], [p, q] = P[Math.max(0, i - 1)], l = Math.hypot(u - p, v - q) || 1, a1 = -(v - q) / l * r * 1.8, b1 = (u - p) / l * r * 1.8; return Math.min(w.sample(x + a1, z + b1, 1).h0, w.sample(x - a1, z - b1, 1).h0); }), tag = `fissure${++L.wrath.count}`; L.wrath.together(() => L.wrath._shape(tag, (s) => P.forEach(([x, z], i) => { const k = Math.min(1, (P.length - i) / 4, (i + 2) / 4); s('gash', x, z, r * (0.7 + 0.3 * k), 1, { top: rim[i], depth: deep * (0.4 + 0.6 * k) }); s('forest', x, z, r * 1.4, 1, { clear: true }); }))); return true; },
    // A round hole with a rim, where something has come down. Not in a town and not below the ground.
    crater: (x, z, r, mine) => { if (!mine || !firm(x, z, r) || L.world.sample(x, z, 1).h < L.world.sample(x, z, 1).water) return false; L.wrath._shape(`crater${++L.wrath.count}`, (s) => { for (let i = 0; i < 4; i++) s('lower', x, z, r, 1); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; s('raise', x + Math.cos(a) * r, z + Math.sin(a) * r, r * 0.4, 1); } s('forest', x, z, r * 1.6, 1, { clear: true }); }); return true; },
    raise: (x, z, r, i) => { if (!firm(x, z, r)) return; if (i === 0) L.wrath.count++; L.wrath._shape(`mountain${L.wrath.count}`, (s) => { for (let n = 0; n < 2; n++) s('raise', x, z, r * (n ? 0.62 : 1), 1); if (i === 2) s('forest', x, z, r * 0.8, 1, { clear: true }); }); },
    lava: (x, z, r, mine) => { if (mine && firm(x, z, r) && L.world.sample(x, z, 1).h > L.world.sample(x, z, 1).water) L.wrath._lava(`vent${++L.wrath.count}`, x, z, r); },
    // What is of metal and lies about comes to the feet.
    fetch: (x, y, z, r) => { L.stead.book.drops.forEach((q, i) => { if (!metalOf(q.k) || Math.hypot(q.x - x, q.z - z) > r) return; q.x = x + Math.cos(i * 2.4) * 0.6; q.z = z + Math.sin(i * 2.4) * 0.6; q.y = L.world.sample(q.x, q.z, 1).h; }); },
  };
}
