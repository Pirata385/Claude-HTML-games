// Things torn loose from the world: trees, lumps of ground and whole houses. They hang in the air while the mind holds
// them, fly when thrown, and break where they land.
import * as THREE from 'three';
import { looseMaterial, groundDepth } from '../render/shaders.js';
import { buildings } from '../build/models.js';
import { Geo } from '../render/geo.js';
import { clamp } from '../core/noise.js';
import { press, faces, shapeAt } from './squeeze.js';
const MAX = 14, ROCK = [0.5, 0.4, 0.33], UP = new THREE.Vector3(0, 1, 0), rgb = (C) => new THREE.Vector3(Math.floor(C / 65536) / 255, (Math.floor(C / 256) % 256) / 255, (C % 256) / 255);
export class Loose {
  shift(dx, dz) { for (const b of this.list) { b.x += dx; b.z += dz; } }
  constructor(app) { this.app = app; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.list = []; this.geos = new Map(); this.depth = groundDepth(); this.houses = null; }
  // Shapes go with their world: the same name means another tree in the next one.
  clear() { for (const o of this.list) { this.group.remove(o.mesh); if (o.own) o.own.dispose(); } this.list.length = 0; for (const g of this.geos.values()) g.dispose(); this.geos.clear(); }
  _geo(kind, type, make) {
    const k = `${kind}${type}`; let g = this.geos.get(k); if (g) return g; if (make) { g = make().build(); if (this.geos.size > 60) for (const [q, o] of this.geos) if (!this.list.some((b) => b.mesh.geometry === o)) { o.dispose(); this.geos.delete(q); break; } } else if (kind === 'house') { this.houses = this.houses || buildings(); g = this.houses[type][0].build(); } else g = new Geo().blob([0, 0, 0], 1, [128, 102, 84], 0, 1, 0.8, 0.16, 7).blob([0, 0.42, 0], 0.8, [255, 255, 255], 1, 0, 0.55, 0.1, 9).build(); this.geos.set(k, g); return g;
  }
  // kind: tree | branch | rock | house. make: builds the shape of a tree or branch. light: does no harm where it lands.
  // sag: how far the origin may be under the ground, for a trunk that lies on its side (its origin is its foot).
  // topple: angle of a trunk that is tipping over, way: where to. r: how big it is, for hits. low: how far its middle is above its origin.
  add(kind, type, x, y, z, o = {}) {
    if (this.list.length >= MAX) this._drop(this.list.find((q) => !q.held) || this.list[0]); const u = { uTint: { value: rgb(o.tint || 0xffffff) }, uFlag: { value: rgb(o.flag || 0xffffff) }, uKind: { value: kind === 'house' ? 1 : 0 }, uHot: { value: 0 } }, mesh = new THREE.Mesh(this._geo(kind, type, o.make), looseMaterial(u)); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.group.add(mesh);
    const b = { kind, type, mesh, x, y, z, vx: 0, vy: 0, vz: 0, r: o.r || 1, scale: o.scale || 1, low: o.low || 0, yaw: o.yaw || 0, rx: 0, rz: 0, sx: 0, sz: 0, held: false, t: 0, rest: 0, mine: true, ...o }; this.list.push(b); return b;
  }
  _drop(b) { const i = this.list.indexOf(b); if (i >= 0) this.list.splice(i, 1); this.group.remove(b.mesh); b.mesh.material.dispose(); if (b.own) b.own.dispose(); b.gone = true; }
  // Pressed by the mind, 0..1. The thing gets corners of its own, since others of its kind share theirs.
  squeeze(b, k) { if (!b.own) { b.own = b.mesh.geometry.clone(); b.raw = b.own.getAttribute('position').array.slice(); b.tone = b.mesh.material.uniforms.uTint.value.toArray(); b.mesh.geometry = b.own; } const p = b.own.getAttribute('position'), n = b.own.getAttribute('aN'), S = shapeAt(b.kind, k); press(b.kind, b.raw, k, p.array); faces(p.array, n.array); p.needsUpdate = n.needsUpdate = true; b.point = S.point; b.packed = k; const u = b.mesh.material.uniforms; u.uHot.value = S.hot; if (b.kind === 'rock') u.uTint.value.set(...b.tone.map((v, i) => v + (ROCK[i] - v) * S.pack)); }
  // hit(b, speed): called once when something thrown strikes the ground or a house.
  // spike: metres of rock and walls it still goes through; this.pierce(b, house) opens the way, this.pass(b) sees whom it meets.
  update(dt, hit) {
    const w = this.app.world, q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), H = w.edge - 1; for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]; b.t += dt; if (b.topple !== undefined && !b.rest) { b.spin = (b.spin || 0.05) + b.spin * dt * 2.6 + dt * 0.1; b.topple += b.spin * dt; if (b.topple >= 1.45) { b.topple = 1.45; b.rest = 0.001; hit(b, 14, false); } } else if (!b.held && !b.rest) {
        const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy, b.vz) * dt / 1.2)), h = dt / n; for (let k = 0; k < n && !b.rest && !b.gone; k++) { b.vy -= (b.fall === undefined ? 20 : b.fall) * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; if (b.spike > 0 && this.pass) this.pass(b); let wall = false; if (Math.abs(b.x) > H || Math.abs(b.z) > H) { b.x = clamp(b.x, -H, H); b.z = clamp(b.z, -H, H); wall = true; } const g = w.sample(b.x, b.z, 1), y = Math.max(g.h, g.water - 0.5), house = this.solid && Math.hypot(b.vx, b.vz) > 9 && this.solid(b.x, b.y + b.low, b.z, b); if (wall || house || (b.y + (b.sag || 0) <= y && w.density(b.x, b.y + (b.sag || 0) + 0.1, b.z) > -0.2)) { const v = Math.hypot(b.vx, b.vy, b.vz); if (b.spike > 0 && !wall && v > 14 && b.y > w.floor + 3) { const m = b.last ? Math.min(4, Math.hypot(b.x - b.last[0], b.y - b.last[1], b.z - b.last[2])) : v * h, s = Math.exp(-m * 0.011); /* the hole it makes is longer than one step */ b.last = [b.x, b.y, b.z]; b.spike -= house ? m + 1.5 : m; b.vx *= s; b.vy *= s; b.vz *= s; if (this.pierce) this.pierce(b, house || null); if (b.spike > 0) continue; } if (!wall && !house && !b.point) b.y = y - (b.sag || 0); b.rest = 0.001; b.vx = b.vy = b.vz = 0; hit(b, v, g.water > g.h + 0.5 && !house); } }
        b.rx += b.sx * dt; b.rz += b.sz * dt;
      } else if (b.rest) { b.rest += dt; if (b.rest > 9) b.scale *= Math.exp(-dt * 3); if (b.rest > 11) { this._drop(b); continue; } }
      if (b.gone) continue; e.set(b.rx, -b.yaw, b.rz, 'YXZ'); q.setFromEuler(e); if (b.topple !== undefined) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(b.way), 0, Math.sin(b.way)), b.topple)); if (b.point) { const l = b.held ? b.ahead : [b.vx, b.vy, b.vz], m = l ? Math.hypot(...l) : 0; if (m > 0.5) b.dir = (b.dir || new THREE.Vector3()).set(...l).divideScalar(m); if (b.dir) q.slerp(new THREE.Quaternion().setFromUnitVectors(UP, b.dir), b.point); } s.setScalar(b.scale); const m = b.low * b.scale; p.set(0, -m, 0).applyQuaternion(q); b.mesh.matrix.compose(new THREE.Vector3(b.x + p.x, b.y + p.y + m, b.z + p.z), q, s); b.mesh.matrixWorld.copy(b.mesh.matrix);
    }
    if (this.flush) this.flush();
  }
  render(r, cam) { if (this.list.length) r.render(this.group, cam); }
  shadow(r, cam) { if (!this.list.length) return; for (const b of this.list) { b.mat = b.mesh.material; b.mesh.material = this.depth; } r.render(this.group, cam); for (const b of this.list) b.mesh.material = b.mat; }
}
