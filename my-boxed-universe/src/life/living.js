// Ties the simulated life to the picture: keeps the marks on the ground in step, draws towns, runs the clock of history.
import * as THREE from 'three';
import { Life } from './life.js';
import { townMarks, roadMarks } from './marks.js';
import { HOURS_PER_YEAR } from './eras.js';
import { Builds } from '../render/builds.js';
import { Figures } from '../render/figures.js';
import { Crowd } from './crowd.js';
import { U } from '../render/shaders.js';
// Speeds of history: how many game hours pass in one real minute. Live is the 24-minute day.
export const FLOWS = [{ id: 'stop', name: 'Stop', rate: 0 }, { id: 'live', name: 'Live', rate: 1, note: 'A day lasts 24 minutes.' }, { id: 'hours', name: 'Hours', rate: 12, note: 'A day lasts 2 minutes.' }, { id: 'seasons', name: 'Seasons', rate: 120, note: 'A season passes in 12 seconds.' }, { id: 'years', name: 'Years', rate: 1200, note: 'A year passes in 5 seconds.' }];
export class Living {
  constructor(app) { this.app = app; this.builds = new Builds(); this.figures = new Figures(); this.crowd = new Crowd({ ground: (x, z) => this._ground(x, z), trees: (x, z, r) => app.terrain.treesNear(x, z, r) }); this.life = null; this.flow = 1; this.sent = new Map(); this.markWait = 0; this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); }
  // data: a saved life. Without one the box is seeded and its past is lived through; that part is handed out in slices.
  begin(world, data) { this.life = data ? Life.parse(world, data) : null; this.world = world; this.flow = 1; this.sent.clear(); return !!this.life; }
  async found(opt, onYear) { const l = this.life = new Life(this.world); l.seed(opt); const n = Math.round((opt.past || 0) * 12); let t = performance.now(); for (let i = 0; i < n; i++) { l.advance(1 / 12); if (performance.now() - t > 24) { if (onYear) onYear(l.year); await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } } }
  _ground(x, z) { const s = this.world.sample(x, z, 1); return { h: s.h, water: s.water }; }
  show() { this.builds.setLife(this.life); this.crowd.setLife(this.life); this.syncAll(); this.life.hear = (e) => { if (this.onEvent) this.onEvent(e); }; }
  clear() { this.life = null; this.world = null; this.builds.setLife(null); this.crowd.setLife(null); this.sent.clear(); U.uBorders.value = 0; }
  // ---- marks: what towns and roads do to the ground
  _marksOf(t) { return t.b ? townMarks(this.life, t) : [0, t.x, t.z, 34, 0, 0]; }
  syncAll() { const list = []; for (const t of this.life.towns) list.push([t.id, this._marksOf(t)]); for (const r of this.life.roads) list.push([`r${r.a}-${r.b}`, roadMarks(this.life, r)]); this.sent = new Map(list.map(([k, m]) => [k, m.join()])); this.app.terrain.setMarks(list, null); }
  _sync(dt) {
    this.markWait -= dt; if (this.markWait > 0) return; const l = this.life, c = this.app.god.cur, live = new Set(), jobs = []; for (const t of l.towns) { live.add(t.id); const v = `${t.v}|${l.fields(t)}|${t.b ? 1 : 0}`; if (t._v !== v) jobs.push([Math.hypot(t.x - c.x, t.z - c.z), t, v]); } this.roadKeys = this.roadKeys || []; if (this.roadN !== l.roads.length || l.roadsNew) { this.roadN = l.roads.length; l.roadsNew = false; for (const r of l.roads) { const k = `r${r.a}-${r.b}`; if (!this.sent.has(k)) { const m = roadMarks(l, r); this.sent.set(k, m.join()); this.app.terrain.setMarks([[k, m]], this._box(m)); } } }
    for (const r of l.roads) live.add(`r${r.a}-${r.b}`); for (const [k, s] of this.sent) if (!live.has(k)) { this.sent.delete(k); this.app.terrain.setMarks([[k, null]], this._box(s.split(',').map(Number))); this.markWait = 0.3; return; }
    if (!jobs.length) return; jobs.sort((a, b) => a[0] - b[0]); const [d, t, v] = jobs[0]; Object.defineProperty(t, '_v', { value: v, writable: true, enumerable: false, configurable: true }); const m = this._marksOf(t), s = m.join(), was = this.sent.get(t.id); this.markWait = d < 700 ? 0.12 : 0.05; if (s === was) return; this.sent.set(t.id, s); const box = this._box(was ? m.concat(was.split(',').map(Number)) : m); this.app.terrain.setMarks([[t.id, m]], box); this.markWait = this.flow > 3 ? 1.6 : 0.5;
  }
  _box(m) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < m.length; i += 6) { const e = m[i] === 1 ? m[i + 5] : m[i] === 2 ? 11 : m[i + 3] + 2, xs = m[i] === 1 ? [m[i + 1], m[i + 3]] : [m[i + 1]], zs = m[i] === 1 ? [m[i + 2], m[i + 4]] : [m[i + 2]]; for (const x of xs) { x0 = Math.min(x0, x - e); x1 = Math.max(x1, x + e); } for (const z of zs) { z0 = Math.min(z0, z - e); z1 = Math.max(z1, z + e); } } return { x0, z0, x1, z1 }; }
  // ---- frame. Returns how many hours the light should move.
  tick(dt) { const l = this.life, rate = FLOWS[this.flow].rate, dh = dt / 60 * rate; if (l && dh > 0) l.advance(dh / HOURS_PER_YEAR, dt); this._sync(dt); return dh; }
  frame(dt, cam) { if (!this.life) return; this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.m4); const { god, q, gfx, time } = this.app, D = god.cur.D, pace = dt * [0, 1, 2.2, 3, 3][this.flow]; this.builds.update(dt, cam, this.frustum, D, q, god.target); this.crowd.limit = q.crowd; this.crowd.near = q.crowdFar; this.crowd.update(pace, god.cur.x, god.cur.z, time, D < 340); this.figures.update(pace, this.crowd, this.life, cam, this.frustum, D, q, gfx.focal); this._fires(cam, time); }
  // The four flames nearest to the camera light what stands around them.
  _fires(cam, hour) { const c = cam.position, f = U.uFires.value, dark = 1 - Math.min(1, Math.max(0, (hour > 12 ? 19 - hour : hour - 5.2) / 1.6)), l = this.builds.fires.map((q) => [Math.hypot(q[0] - c.x, q[2] - c.z), q]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < 4; i++) { const q = l[i] && l[i][1]; if (q && dark > 0) f[i].set(q[0], (q[1] + 0.9) * U.uVex.value, q[2], (11 + 1.2 * Math.sin(U.uTime.value * 9 + i * 2) + Math.sin(U.uTime.value * 23 + i)) * dark + 0.01); else f[i].set(0, -1e5, 0, 1); } }
  shadow(r, cam) { this.builds.shadow(r, cam); this.figures.shadow(r, cam); }
  render(r, cam) { this.builds.render(r, cam); this.figures.render(r, cam); }
}
