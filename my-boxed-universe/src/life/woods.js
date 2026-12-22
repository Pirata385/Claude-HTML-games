// What happens to trees near the camera: dry branches let go, storms break green ones, tall beasts tear off what they
// eat, woodcutters bring trunks down. Tells the grove, which remembers, and shows the fall.
import { Grove } from '../plants/grove.js';
import { variantOf, luckOf, ageOf, stageAt, lifeOf } from '../plants/age.js';
import { plantMesh, treeMesh, stepOf, skeleton } from '../plants/mesh.js';
import { Geo } from '../render/geo.js';
import { P } from '../plants/types.js';
import { clamp } from '../core/noise.js';
import * as THREE from 'three';
import { bent } from '../render/bend.js';
const R = Math.random, W = [255, 255, 255], WOODY = new Set(['tree', 'palm', 'spire', 'cactus', 'shroom']);
// A branch on its own: forked wood, with a tuft while it is green.
const branch = (bark, dry) => () => { const c = dry ? [138, 126, 112] : bark, q = new Geo().tube([0, 0, -1], [0, 0.12, 0.2], 0.09, 0.055, 4, c).tube([0, 0.1, 0.1], [0.42, 0.3, 0.9], 0.05, 0.015, 3, c).tube([0, 0.12, 0.15], [-0.3, 0.24, 0.95], 0.05, 0.015, 3, c).tube([0, 0.06, -0.4], [0.35, 0.2, -0.1], 0.04, 0.012, 3, c); return dry ? q : q.blob([0.3, 0.36, 0.8], 0.5, W, 1, 0, 0.7, 0.2, 3).blob([-0.25, 0.3, 0.75], 0.42, [232, 232, 232], 1, 0, 0.7, 0.2, 4); };
export class Woods {
  constructor(living) { this.L = living; this.app = living.app; this.grove = null; this.wait = 1; this.old = 0; }
  show(saved) { const w = this.L.world; this.flora = w.flora; this.grove = this.app.terrain.grove = Grove.parse(w.flora, saved, w); this.wait = 1; }
  clear() { this.grove = this.app.terrain.grove = null; this.app.terrain.extra = []; this.ivySig = ''; }
  get year() { return this.L.life.year; }
  // The mesh of one tree as it stands, for when it leaves the ground.
  shape(p) { const d = this.flora[p.type], u = luckOf(p.scale), t = this.grove.at(p.x, p.z), v = variantOf(d, p.rot, u); let [s, grow] = ageOf(d, this.year, p.q, u); if (t && t.fell !== undefined) [s, grow] = stageAt(Math.min(0.99, (this.year - t.fell) / d.life)); const cuts = t && t.cuts.length ? t.cuts : null; return { d, s, grow, key: `${p.type}|${v}|${s}|${cuts ? `${t.key}/${cuts.length}` : ''}`, make: () => (cuts && d.kind === 'tree' ? treeMesh(d, skeleton(d, v, cuts, stepOf(s)), s, 0) : plantMesh(d, v, s, 0)) }; }
  drop(p, b, push = null, quiet = false) { const L = this.L, big = clamp(b.long * 0.55, 0.35, 1.5), vex = this.app.god.vexNow(); L.loose.add('branch', `${b.dry ? 'dry' : 'green'}${p.type}`, b.x, p.y + b.y, b.z, { make: branch(b.d.bark, b.dry), tint: p.tint, scale: big, r: 0.4, low: 0.1, yaw: R() * 6.28, vx: push ? push[0] : (R() - 0.5) * 0.8, vy: push ? push[1] : 0, vz: push ? push[2] : (R() - 0.5) * 0.8, sx: (R() - 0.5) * 2, sz: (R() - 0.5) * 2, light: true }); L.fx.emit(b.dry ? 'chip' : 'leaf', b.x, (p.y + b.y) * vex, b.z, b.dry ? 4 : 9, { spread: big * 0.6, speed: 0.8 }); if (!quiet) this._near('crack', b.x, b.z, b.dry ? 0.3 : 0.6, 70); this.app.terrain.woods(); this.app.changed(); }
  _near(name, x, z, k, far) { const c = this.app.gfx.cam.position, d = Math.hypot(c.x - x, c.z - z); if (d < far) this.app.sound.play(name, k, k * (1 - d / far)); }
  // Breaks a living branch at some height; returns whether there was one.
  snap(p, height, push, quiet) { const b = this.grove.snap(p, this.year, height); if (!b) return false; this.drop(p, b, push, quiet); return true; }
  // Takes a whole tree out of the ground. Returns what is needed to show it lying or flying.
  fell(p) { const s = this.shape(p); this.grove.fell(p, this.year); this.app.terrain.woods(); this.app.changed(); return s; }
  // A trunk cut through at the foot tips over, away from whoever cut it.
  topple(p, fx, fz) { const s = this.fell(p), yaw = Math.atan2(-(p.x - fx), p.z - fz); this.L.loose.add('tree', s.key, p.x, p.y, p.z, { make: s.make, tint: p.tint, scale: p.scale * s.grow, yaw: p.rot, r: 1.5, low: 0, topple: 0.02, way: yaw, light: true }); this._near('crack', p.x, p.z, 0.8, 90); }
  // Wind, or the edge of an explosion: some trees go over, others lose branches. power 0..1, push: which way things fly.
  // Returns how many were hurt. Only a few are shown flying; the others are simply gone when the dust settles.
  blast(x, z, r, power, push = null) {
    if (!this.grove) return 0; let n = 0, shown = 0; for (const q of this.app.terrain.treesNear(x, z, r)) { if (n >= 40) break; const p = this.app.terrain.propAt(q[0], q[1]); if (!p || !WOODY.has(this.flora[p.type].kind)) continue; const d = Math.hypot(p.x - x, p.z - z) / r, k = power * (1 - 0.6 * d); if (R() > k + 0.12) continue; n++; const v = push || [(p.x - x) / r * 6, (p.z - z) / r * 6]; if (R() < k * 0.75) { const s = this.fell(p); if (shown++ < 8) this.L.loose.add('tree', s.key, p.x, p.y, p.z, { make: s.make, tint: p.tint, scale: p.scale * s.grow, yaw: p.rot, r: 1.6, low: 1, vx: v[0] * (0.6 + R() * 0.7), vy: 3 + 6 * k * R(), vz: v[1] * (0.6 + R() * 0.7), sx: (R() - 0.5) * 2, sz: (R() - 0.5) * 2, light: true }); } else if (shown < 8 && this.snap(p, 2 + R() * 6, [v[0] * 0.8, 1.5, v[1] * 0.8], n > 2)) shown++; } return n;
  }
  // Lightning runs down the nearest tree: its crown breaks, sometimes the whole trunk splits.
  struck(x, z) { if (!this.grove) return false; for (const q of this.app.terrain.treesNear(x, z, 7)) { const p = this.app.terrain.propAt(q[0], q[1]); if (!p || !WOODY.has(this.flora[p.type].kind)) continue; if (R() < 0.35 || !this.snap(p, 40, [(R() - 0.5) * 5, 3, (R() - 0.5) * 5])) this.topple(p, p.x + R() - 0.5, p.z + R() - 0.5); else this.snap(p, 4, null, true); return true; } return false; }
  // A tall beast at a tree: leaves go down its throat, and now and then the branch comes off with them.
  browse(a, x, z, reach, heavy) { const p = this.app.terrain.propAt(x, z); if (!p) return; const d = this.flora[p.type], y = Math.min(reach, d.tall * p.scale * 0.8); this.L.fx.emit('leaf', x + (a.x - x) * 0.3, (p.y + y) * this.app.god.vexNow(), z + (a.z - z) * 0.3, 5, { spread: 0.5, speed: 0.6 }); if (R() < (heavy ? 0.5 : 0.22)) this.snap(p, y, [(a.x - x) * 0.25, 0.5, (a.z - z) * 0.25]); }
  cut(a) { if (R() < 0.4) return; const l = this.app.terrain.treesNear(a.x, a.z, 2.4); if (!l.length) return; const p = this.app.terrain.propAt(l[0][0], l[0][1]); if (p && ['tree', 'palm'].includes(this.flora[p.type].kind)) this.topple(p, a.x, a.z); }
  // What people leave behind is taken over by climbers, a little more every year.
  _ivy() { const l = this.L.life, c = this.app.god.cur, d = this.flora[P.IVY], [r, g, b] = d.leaf.tint, tint = (Math.min(255, r) << 16) + (Math.min(255, g) << 8) + Math.min(255, b), o = []; for (const q of l.ruins) { const k = clamp((l.year - q.y) / 18, 0, 1); if (k < 0.05 || Math.hypot(q.x - c.x, q.z - c.z) > 260) continue; q.b.forEach((h, i) => { if (o.length < 40 && (i * 7) % 5 < 4) { const s = this.L.world.sample(h[0], h[1], 1); if (s.h > s.water) o.push([P.IVY, h[0], s.h - 0.1, h[1], 0.5 + 0.9 * k, i * 2.3, tint]); } }); } const sig = o.map((e) => e[1] + e[4]).join(); if (sig !== this.ivySig) { this.ivySig = sig; this.app.terrain.extra = o; this.app.terrain.woods(); } }
  tick(dt, flow, here) {
    if (!this.grove) return; if ((this.old += dt) > 4) { this.old = 0; this.grove.age(this.year); this._ivy(); } if (!flow || this.app.god.cur.D > 160) return; this.wait -= dt * (1 + 9 * here.bolts + 4 * here.snow + (flow > 2 ? 3 : flow - 1)); if (this.wait > 0) return; this.wait = 5 + R() * 6; const c = this.app.god.cur, l = this.app.terrain.treesNear(c.x, c.z, 34); for (let k = 0; k < 6 && l.length; k++) { const q = l[Math.floor(R() * l.length)], p = this.app.terrain.propAt(q[0], q[1]); if (!p) continue; const b = this.grove.shed(p, this.year); if (b) { this.drop(p, b); return; } if (here.bolts > 0.3 && this.snap(p, 2 + R() * 6)) return; }
  }
  // The tree under the finger, if any: the one whose trunk or crown comes closest on the screen.
  under(nx, ny, p, cam) {
    const c = cam.position, vex = this.app.god.vexNow(), W = window.innerWidth / 2, H = window.innerHeight / 2, v = new THREE.Vector3(), at = (x, y, z) => { bent(v.set(x, y * vex, z)).project(cam); return v.z > 1 ? null : [(v.x - nx) * W, (v.y - ny) * H]; }, D = Math.hypot(p.x - c.x, p.z - c.z); let best = null, m = 14; if (D > 260) return null;
    for (const q of this.app.terrain.treesNear((p.x * 3 + c.x) / 4, (p.z * 3 + c.z) / 4, Math.min(90, D * 0.4 + 14))) { const t = this.app.terrain.propAt(q[0], q[1]); if (!t) continue; const d = this.flora[t.type], h = d.tall * t.scale * 0.8, a = at(t.x, t.y, t.z), b = at(t.x, t.y + h, t.z); if (!a || !b) continue; const L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, k = clamp(-(a[0] * (b[0] - a[0]) + a[1] * (b[1] - a[1])) / L, 0, 1), e = Math.hypot(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k) - Math.sqrt(L) * 0.2 * k; if (e < m) { m = e; best = t; } } return best;
  }
  // Words for the card. p: the prop that was tapped.
  about(p) { if (this.grove.stage(p, this.year) < 0) return null; const d = this.flora[p.type], u = luckOf(p.scale), t = this.grove.at(p.x, p.z), s = this.shape(p); let age = (ageOf(d, this.year, p.q, u)[2]) * d.life; if (t && t.fell !== undefined) age = this.year - t.fell; const stage = ['A sapling', 'Young', 'In its prime', 'Old', 'Dead wood, still standing'][s.s], st = this.grove.tree(p, this.year); let dry = 0; if (st) for (let i = 1; i < st.t.n; i++) if (st.t.dead[i] && !st.t.gone[i] && !st.t.dead[st.t.parent[i]]) dry++; return { name: d.name, life: lifeOf(d, this.year, p.q, u), text: `${stage}, ${Math.max(1, Math.round(age))} ${Math.round(age) === 1 ? 'year' : 'years'} old, ${Math.max(0.3, d.tall * p.scale * s.grow * [0.36, 0.6, 0.85, 1, 0.8][s.s]).toFixed(1)} m tall.${d.variants > 2 ? (p.rot >= 100 ? ' Grew up in a crowd and reached for the light.' : ' Grew with room on all sides.') : ''}${dry ? ` ${dry} dry ${dry === 1 ? 'branch' : 'branches'}.` : ''}${t && t.cuts.length ? ` Lost ${t.cuts.length} ${t.cuts.length === 1 ? 'branch' : 'branches'}.` : ''} Its kind lives about ${Math.round(d.life / 10) * 10 || d.life} years.` }; }
}
