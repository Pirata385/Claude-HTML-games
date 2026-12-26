// Brings fire close to the eye: finds what stands in every burning patch nearby, sets the flames on it, keeps the map of
// what turns black, and lets those who burn carry their flames with them.
import { U } from '../render/shaders.js';
import * as THREE from 'three';
import { Flames, NEAR } from '../render/flames.js';
import { throughLens } from '../render/grip.js';
import { kindling, alight, wasted, BurnMap, GRID } from './blaze.js';
import { beads } from './beads.js';
import { SPECIES } from '../creatures/species.js';
import { CULTURES } from './names.js';
import { standing } from './honour.js';
import { look, HIGH } from '../build/kinds.js';
import { BIOMES } from '../world/biomes.js';
const R = Math.random;
export class Burning {
  constructor(L) { this.L = L; this.flames = new Flames(); this.map = new BurnMap(); this.tex = new THREE.DataTexture(this.map.data, GRID, GRID, THREE.RGBAFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true; U.uBurn.value = this.tex; this.known = new Map(); this.crowd = 0; }
  clear() { this.map.clear(); this.known.clear(); U.uBurnAt.value.w = 0; this.flames.begin(0, 0, 0); this.flames.end(); }
  // What a patch holds. Looked up when it comes near, and again when its trees have fallen.
  _of(f, k) {
    let e = this.known.get(f); if (e && e.t > this.t - 4) return e.l; const L = this.L, w = L.world, T = L.app.terrain, s = w.sample(f.x, f.z, 1), b = BIOMES[w.landBiome(f.x, f.z, 1)];
    const env = { cell: L.sky.cell, grass: s.water > s.h ? 0 : b.grass, ground: (x, z) => w.sample(x, z, 1).h, trees: (x, z, r) => T.treesNear(x, z, r).slice(0, 4).map(([X, Z]) => { const p = T.propAt(X, Z); if (!p) return null; const d = L.woods.shape(p); return { x: p.x, y: p.y, z: p.z, tall: d.d.tall * p.scale * d.grow }; }).filter((q) => q && q.tall > 1), houses: (x, z, r) => this._houses(x, z, r) };
    e = { t: this.t + R(), l: kindling(f, env) }; this.known.set(f, e); if (this.known.size > 300) for (const q of this.known.keys()) if (!L.sky.fires.has(k) || q.f <= 0) this.known.delete(q); return e.l;
  }
  _houses(x, z, r) { const o = [], L = this.L; for (const t of L.life.towns) { if (!t.b || Math.abs(t.x - x) > 260 || Math.abs(t.z - z) > 260) continue; const style = CULTURES[t.cul].style; for (const b of standing(t)) if (b.p > 0.4 && b.t !== 'fire' && b.t !== 'dock' && b.t !== 'well' && Math.hypot(b.x - x, b.z - z) < r) { const [kind] = look(b, style, 0.5), [high, r] = this._size(kind); o.push({ x: b.x, y: L.world.sample(b.x, b.z, 1).h, z: b.z, r, high }); } } return o; }
  // How high and how wide a kind of house is, taken from its own shape.
  _size(kind) { this.sizes = this.sizes || new Map(); let q = this.sizes.get(kind); if (q) return q; const e = this.L.builds.kinds[kind], g = e && e[0] && e[0].geo && e[0].geo.getAttribute('position'); q = [HIGH[kind] || 4, 2.6]; if (g) { let h = 0, r = 0; for (let i = 0; i < g.count; i++) { const y = g.getY(i); h = Math.max(h, y); if (y > 0.6) r = Math.max(r, Math.min(Math.abs(g.getX(i)) + 0.01, 30), Math.min(Math.abs(g.getZ(i)), 30)); } q = [Math.min(h, 14), Math.min(r * 0.92, 9)]; } this.sizes.set(kind, q); return q; }
  // Somebody's clothes or fur catch fire.
  static set(a, secs) { a.ablaze = Math.max(a.ablaze || 0, secs); a.sear = a.sear || 0; }
  update(cam, dt, q) {
    const L = this.L, F = this.flames, c = cam.position, vex = U.uVex.value, near = U.uZoom.value < 1.6; F.most = q.flames || 80; F.begin(c.x, c.y, c.z); this.t = (this.t || 0) + dt; this.near = 0;
    if (L.sky) { const S = L.sky, on = this.map.update(S.fires, S.cell, c.x, c.z, dt); if (on) { this.tex.needsUpdate = true; const s = 1 / (GRID * S.cell); U.uBurnAt.value.set(this.map.i0 * S.cell, this.map.j0 * S.cell, s, near ? 1 : 0); } else U.uBurnAt.value.w = 0; if (near) for (const [k, f] of S.fires) { const d = Math.hypot(f.x - c.x, f.z - c.z); if (d > NEAR + 6 || Math.abs(f.y * vex - c.y) > NEAR) continue; this.near++; const g = wasted(f); for (const a of this._of(f, k)) { const s = alight(a, f); if (s > 0.03) F.put(a.x, a.y * vex, a.z, a.h * (0.75 + 0.35 * s), a.w, s, a.seed); if (dt > 0 && s > 0.3 && a.kind !== 'grass' && R() < dt * 0.9) L.fx.emit('ember', a.x, a.y * vex + a.h * 0.6, a.z, 1, { spread: a.w * 0.4, up: 2.6, scale: 1.3 }); if (dt > 0 && s > 0.2 && R() < dt * (a.kind === 'grass' ? 0.25 : 0.8) * (0.5 + g)) L.fx.emit('soot', a.x, a.y * vex + a.h * 0.9, a.z, 1, { spread: a.w * 0.3, up: 2.2, scale: 0.45 + a.h * 0.13, a: 0.75 }); } } }
    if (near) {
      for (const f of L.builds.fires) { const lit = this.lit; if (!lit) break; F.put(f[0], f[1] * vex + 0.22, f[2], 1.9, 1.7, 1, (f[0] * 3.7) % 40); F.put(f[0] + 0.25, f[1] * vex + 0.22, f[2] - 0.2, 1.35, 1.2, 0.95, (f[2] * 5.1) % 40); }
      if (L.deeps.items) F.things(L.deeps.items, vex); if (L.stead.things.items) F.things(L.stead.things.items, vex); this._bodies(dt, vex); this._hands(cam, vex); this._arts(vex);
    }
    F.end();
  }
  _bodies(dt, vex) { const L = this.L; for (const a of L.crowd.list) { if (!(a.ablaze > 0)) { if (a.sear > 0 && !a.dead) a.sear = Math.max(0, a.sear - dt * 0.05); continue; } a.ablaze -= dt; a.sear = Math.min(1, (a.sear || 0) + dt * 0.7); if (a.hide || a.gone) continue; const k = Math.min(1, a.ablaze * 1.5), low = a.dead ? 0.35 : 1, big = a.type === 'b' ? SPECIES[a.spec].big : 1.7, B = beads(a); for (let i = 0; i < B.length; i += 2) { const b = B[i]; this.flames.put(b.x, (a.y + (b.y0 - a.y) + (b.y1 - b.y0) * 0.12 * low) * vex, b.z, (b.y1 - b.y0) * 1.35 * low + 0.25, b.r * 3 + 0.25, k, (a.seed * 40 + i * 3) % 40); if (big > 1.2) this.flames.put(b.x + b.r * 0.5, (b.y0 + (b.y1 - b.y0) * 0.45 * low) * vex, b.z - b.r * 0.4, (b.y1 - b.y0) * 0.9 * low + 0.2, b.r * 2, k * 0.9, (a.seed * 71 + i * 5) % 40); } if (dt > 0 && R() < dt * 5) L.fx.emit('soot', a.x, (a.y + big) * vex, a.z, 1, { spread: 0.2, up: 1.6, scale: 0.3 + big * 0.12, a: 0.7 }); } }
  // Torches that are carried: at the end of somebody's arm, or before one's own eyes.
  _hands(cam, vex) { const F = this.flames, L = this.L, g = L.grip; L.figures.torches.forEach((q, i) => F.put(q[0], (q[1] - 0.04) * vex, q[2], 0.62, 0.34, 1, i * 7 + 3)); if (g.mesh.visible && g.flame) { const q = throughLens(g.flame, g.u.uLens.value, cam); F.put(q.x, q.y - 0.02 * q.k, q.z, 0.17 * q.k, 0.095 * q.k, 1, 5, null, 1); } }
  // Behind a door only what the house holds.
  inside(cam, items, dt) { const F = this.flames, c = cam.position; F.most = 60; F.begin(c.x, c.y, c.z); U.uBurnAt.value.w = 0; F.things(items); if (this.L.stead.things.items) F.things(this.L.stead.things.items); this._bodies(dt, 1); this._hands(cam, 1); this._arts(1); F.end(); }
  // Flames that somebody calls (life/arts.js). They are asked for anew every frame.
  _arts(vex) { const l = this.L.tongues; if (!l) return; for (const [x, y, z, ...q] of l) this.flames.put(x, y * vex, z, ...q); if (!(this.L.pace <= 0)) l.length = 0; }
  render(r, cam) { this.flames.render(r, cam); }
}
