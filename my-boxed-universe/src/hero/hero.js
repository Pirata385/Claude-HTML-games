// The body of the demigod: walks, runs, jumps, swims and flies through the same density that builds the ground, so
// caves, tunnels and holes are as real for the feet as for the eyes. Knows nothing about drawing or input devices.
// yaw and pitch follow the camera: at yaw 0 forward is -z, a positive pitch looks up. y is where the feet are.
import { clamp } from '../core/noise.js';
export const MACH = 343, BREAK = 50; // m/s: the speed of sound, and the speed above which rock gives way
const G = 22, WALK = 4.6, RUN = 19, CRUISE = 16, STEP = 0.75, TALL = 1.8, WIDE = 0.35;
export class Hero {
  // env.near(x, z) -> [{x, z, r, top, id}]: round things that stand in the way (houses, trunks)
  constructor(world, env = {}) { this.w = world; this.env = env; this.x = this.y = this.z = 0; this.vx = this.vy = this.vz = 0; this.mode = 'walk'; this.ground = false; this.wet = false; this.speed = 0; this.top = 0; this.sonic = false; this.inRock = 0; this.bored = 1e9; this.touch = new Set(); this.hitAt = new Map(); this.t = 0; this.push = 0; this.aim = null; } // push: how long a boost has been held against rock
  get maxSpeed() { return clamp(this.w.m.side * 0.34, 380, 1600); }
  get ceiling() { return Math.max(this.w.m.relief * 3, this.w.half * 0.9); }
  place(x, z) { const w = this.w, l = w.half - 1.5; this.x = clamp(x, -l, l); this.z = clamp(z, -l, l); const s = w.sample(this.x, this.z, 1), water = s.water, h = w.footing(this.x, this.z); this.y = water > h + 1.35 ? water - 1.35 : h; this.vx = this.vy = this.vz = 0; this.mode = water > h + 1.35 ? 'swim' : 'walk'; this.ground = this.mode === 'walk'; this.wet = this.mode === 'swim'; this.speed = 0; this.sonic = false; }
  fly(on) { if (on === (this.mode === 'fly')) return; this.mode = on ? 'fly' : 'walk'; this.ground = false; if (on && this.vy < 2) this.vy = Math.max(this.vy, 0); }
  solid(x, y, z) { return this.w.density(x, y, z); }
  // First solid height between two heights, looking down; null when there is none, NaN when it starts inside rock.
  floor(x, z, from, to) { if (this.solid(x, from, z) > 0) return NaN; let a = from; while (a > to) { const b = Math.max(to, a - 0.3); if (this.solid(x, b, z) > 0) { let hi = a, lo = b; for (let i = 0; i < 6; i++) { const m = (hi + lo) / 2; if (this.solid(x, m, z) > 0) lo = m; else hi = m; } return hi; } a = b; } return null; }
  _blocked(x, y, z, dx, dz) { const l = Math.hypot(dx, dz) || 1, ox = dx / l * WIDE, oz = dz / l * WIDE; for (const h of this.mode === 'fly' ? [0.15, 0.95, 1.7] : [0.95, 1.7]) if (this.solid(x + ox, y + h, z + oz) > 0) return [x + ox, y + h, z + oz]; return null; }
  _normal(p) { const e = 0.45, f = (x, y, z) => this.solid(x, y, z), n = [f(p[0] - e, p[1], p[2]) - f(p[0] + e, p[1], p[2]), f(p[0], p[1] - e, p[2]) - f(p[0], p[1] + e, p[2]), f(p[0], p[1], p[2] - e) - f(p[0], p[1], p[2] + e)], l = Math.hypot(...n) || 1; return n.map((v) => v / l); }
  // Ground may rise around the feet: up they go.
  _free() { for (let i = 0; i < 40 && this.solid(this.x, this.y + 0.7, this.z) > 0; i++) this.y += 0.25; }
  // i: mx, mz (-1..1 right and forward), up (-1..1), run, jump (pressed now), hold (jump held), yaw, pitch
  step(dt, i) {
    const ev = [], sy = Math.sin(i.yaw), cy = Math.cos(i.yaw), cp = Math.cos(i.pitch), sp = Math.sin(i.pitch), fx = -sy, fz = -cy, rx = cy, rz = -sy; this.t += dt; if (dt <= 0) return ev; let ml = Math.hypot(i.mx, i.mz); if (ml > 1) { i = { ...i, mx: i.mx / ml, mz: i.mz / ml }; ml = 1; } if (this.speed < BREAK) this._free();
    if (i.jump) { if (this.mode === 'swim') { this.vy = 9.5; this.mode = 'walk'; this.ground = false; this.dry = 0.35; ev.push({ k: 'jump' }); } else if (this.mode === 'walk' && this.ground) { this.vy = 10.5 + Math.hypot(this.vx, this.vz) * 0.2; this.ground = false; ev.push({ k: 'jump' }); } else if (this.mode === 'walk') { this.fly(true); ev.push({ k: 'fly' }); } }
    this.dry = Math.max(0, (this.dry || 0) - dt); const s = this.w.sample(this.x, this.z, 1), water = s.water, wet = water > this.y + 0.9 && this.y + 0.5 > s.h - 0.4; if (wet !== this.wet) { this.wet = wet; const v = Math.hypot(this.vx, this.vy, this.vz); if (v > 3) ev.push({ k: 'splash', v, y: water }); } if (this.mode === 'walk' && wet && !this.dry) { this.mode = 'swim'; this.ground = false; } else if (this.mode === 'swim' && !(water > this.y + 0.7 && water - s.h > 1.15)) this.mode = 'walk';
    if (this.mode === 'fly') {
      let X = fx * cp * i.mz + rx * i.mx, Y = sp * i.mz + i.up, Z = fz * cp * i.mz + rz * i.mx; const l = Math.hypot(X, Y, Z), v = Math.hypot(this.vx, this.vy, this.vz), boost = i.run && l > 0.1; if (l > 0.05) { X /= l; Y /= l; Z /= l; let want; if (boost) want = Math.min(this.wet ? 150 : this.maxSpeed, Math.max(v, CRUISE) + (28 + v * 1.1) * dt); else want = v > CRUISE ? CRUISE + (v - CRUISE) * Math.exp(-dt * 1.5) : CRUISE * Math.min(1, l); const k = 1 - Math.exp(-dt * (v > 60 ? 3.4 : 6)); let nx = this.vx + (X * want - this.vx) * k, ny = this.vy + (Y * want - this.vy) * k, nz = this.vz + (Z * want - this.vz) * k; if (boost || v > CRUISE) { const q = Math.hypot(nx, ny, nz) || 1, g = want / q; nx *= g; ny *= g; nz *= g; } if (boost && this.push > 0.3) { nx = X * 64; ny = Y * 64; nz = Z * 64; this.push = 0.2; } this.aim = boost ? [X, Y, Z] : null; this.vx = nx; this.vy = ny; this.vz = nz; } else { const k = Math.exp(-dt * (v > 60 ? 2.2 : 4)); this.vx *= k; this.vy *= k; this.vz *= k; }
      if (this.inRock > 0) { const k = Math.exp(-dt * 0.25); this.vx *= k; this.vy *= k; this.vz *= k; }
    } else {
      const swim = this.mode === 'swim', want = (swim ? (i.run ? 13 : 3.2) : i.run ? RUN : WALK), k = 1 - Math.exp(-dt * (this.ground || swim ? 10 : 2.2)); this.vx += ((fx * i.mz + rx * i.mx) * want - this.vx) * k; this.vz += ((fz * i.mz + rz * i.mx) * want - this.vz) * k; if (swim) { this.vy += ((water - 1.35 - this.y) * 7 - this.vy) * (1 - Math.exp(-dt * 6)); } else if (!this.ground) this.vy = Math.max(-60, this.vy - G * (i.hold && this.vy > 0 ? 0.5 : 1) * dt);
    }
    this.dir = [fx * cp, sp, fz * cp]; const v = Math.hypot(this.vx, this.vy, this.vz), fast = this.mode === 'fly' && v > BREAK, n = Math.max(1, Math.ceil(v * dt / (fast ? 1.8 : 0.45))), h = dt / n; for (let q = 0; q < n; q++) this._move(h, fast, ev, i); this._stand(ev);
    this.speed = Math.hypot(this.vx, this.vy, this.vz); const A = this.mode === 'fly' && this.aim; if (A && this.vx * A[0] + this.vy * A[1] + this.vz * A[2] < 13 && Math.hypot(this.touch.has('x') ? 0 : A[0], this.touch.has('y') ? 0 : A[1], this.touch.has('z') ? 0 : A[2]) > 0.4) this.push += dt; else if (this.speed > BREAK || !A) this.push = 0; for (const k of this.touch) if (k === 'y' ? this.y > this.w.floor + 3 : Math.abs(this[k]) < this.w.half - 4) this.touch.delete(k); this.top = Math.max(this.top, this.speed); if (this.speed > MACH && !this.sonic) { this.sonic = true; ev.push({ k: 'mach' }); } else if (this.speed < MACH * 0.85) this.sonic = false; return ev;
  }
  _move(dt, fast, ev, i) {
    let dx = this.vx * dt, dy = this.vy * dt, dz = this.vz * dt; const v = Math.hypot(this.vx, this.vy, this.vz);
    if (fast) {
      const X = this.x + dx, Y = this.y + dy, Z = this.z + dz, d = Math.hypot(dx, dy, dz); if (this.solid(X, Y + 1, Z) > -0.5) { this.inRock = 0.15; this.bored += d; const r = 2.6 + clamp((v - BREAK) / 160, 0, 2); if (this.bored > r * 0.85) { this.bored = 0; ev.push({ k: 'bore', x: X + this.vx / v * 1.5, y: Y + 1 + this.vy / v * 1.5, z: Z + this.vz / v * 1.5, r, v }); } } else { this.inRock = Math.max(0, this.inRock - dt); this.bored = 1e9; }
      this.x = X; this.y = Y; this.z = Z; this._bounds(ev, v); return;
    }
    this.inRock = 0; this.bored = 1e9; const walk = this.mode !== 'fly'; for (let a = 0; a < 3 && (dx || dz || dy); a++) { const hit = this._blocked(this.x + dx, this.y + (walk && this.ground ? 0 : dy), this.z + dz, dx, dz); if (!hit) break; if (a === 2) { dx = dz = 0; if (!walk) dy = 0; this.vx *= 0.5; this.vz *= 0.5; break; } const n = this._normal(hit); if (walk) { n[1] = 0; const l = Math.hypot(n[0], n[2]); if (l < 0.05) { dx = dz = 0; break; } n[0] /= l; n[2] /= l; } const k = dx * n[0] + dy * n[1] + dz * n[2], q = this.vx * n[0] + this.vy * n[1] + this.vz * n[2]; if (k < 0) { dx -= n[0] * k * 1.05; dy -= n[1] * k * 1.05; dz -= n[2] * k * 1.05; } else { dx = dz = 0; } if (q < 0) { this.vx -= n[0] * q; this.vy -= n[1] * q; this.vz -= n[2] * q; } }
    const X = this.x + dx, Z = this.z + dz; if (this.mode === 'swim') { const f = this.floor(X, Z, this.y + STEP + 0.6, this.y - 0.4); if (Number.isNaN(f)) { this.vx *= 0.3; this.vz *= 0.3; } else { this.x = X; this.z = Z; this.y += dy; if (f !== null && this.y < f) { this.y = f; } } this._bounds(ev, v); return; }
    if (this.mode === 'fly') { const f = dy < 0 || v < 30 ? this.floor(X, Z, this.y + 0.5, this.y + dy - 0.05) : null; this.x = X; this.z = Z; this.y += dy; if (f !== null && !Number.isNaN(f) && this.vy <= 0.5 && this.y <= f + 0.05) { if (this.vy < -1.5 || i.up < 0) { this.y = f; this.mode = 'walk'; this.ground = true; ev.push({ k: 'land', v: Math.max(0, -this.vy) }); this.vy = 0; } else this.y = Math.max(this.y, f + 0.05); } else if (Number.isNaN(f)) this.y += 0.2; this._bounds(ev, v); return; }
    if (this.ground) { const f = this.floor(X, Z, this.y + STEP, this.y - STEP); if (Number.isNaN(f)) { this.vx *= 0.2; this.vz *= 0.2; } else { this.x = X; this.z = Z; if (f === null) { this.ground = false; this.vy = 0; } else this.y = f; } }
    else { const roof = dy > 0 && this.solid(X, this.y + dy + TALL + 0.1, Z) > 0; if (roof) { this.vy = 0; dy = 0; } const f = this.floor(X, Z, this.y + Math.min(STEP, 0.4), this.y + dy); if (Number.isNaN(f)) { this.vx *= 0.2; this.vz *= 0.2; const g = this.floor(this.x, this.z, this.y + 0.3, this.y + dy); if (g !== null && !Number.isNaN(g)) this._land(g, ev); else if (!Number.isNaN(g)) this.y += dy; else this.y += 0.15; } else { this.x = X; this.z = Z; if (f !== null && dy <= 0) this._land(f, ev); else this.y += dy; } }
    this._bounds(ev, v);
  }
  _land(y, ev) { this.y = y; this.ground = true; if (this.vy < -4) ev.push({ k: 'land', v: -this.vy }); this.vy = 0; }
  _bounds(ev, v) {
    const l = this.w.half - 1; const hit = (k, q) => { if (q > 15 && !this.touch.has(k)) ev.push({ k: 'wall', v: Math.max(q, v) }); this.touch.add(k); }; for (const k of ['x', 'z']) if (Math.abs(this[k]) > l) { hit(k, Math.abs(this[`v${k}`])); this[k] = clamp(this[k], -l, l); this[`v${k}`] = 0; } const lo = this.w.floor + 1; if (this.y < lo) { hit('y', -this.vy); this.y = lo; this.vy = 0; if (this.mode === 'walk') this.ground = true; } if (this.y > this.ceiling) { this.y = this.ceiling; this.vy = Math.min(0, this.vy); }
  }
  // Houses and trunks: a walk goes around them or lands on their roofs, a fast flight goes through.
  _stand(ev) {
    const l = this.env.near ? this.env.near(this.x, this.z) : null; if (!l) return; const v = Math.hypot(this.vx, this.vy, this.vz); for (const o of l) {
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz) || 1e-6, r = o.r + WIDE; if (d > r || this.y > o.top) continue; if (v > 32 && this.mode === 'fly') { if (!(this.hitAt.get(o.id) > this.t - 1.5)) { this.hitAt.set(o.id, this.t); ev.push({ k: 'smash', o, v }); } continue; }
      if (this.y > o.top - 0.9 - Math.max(0, -this.vy) * 0.05 && this.vy <= 0 && o.flat) { this.y = o.top; if (this.mode === 'walk') { if (!this.ground && this.vy < -4) ev.push({ k: 'land', v: -this.vy, roof: o }); this.ground = true; this.vy = 0; } continue; }
      this.x = o.x + dx / d * r; this.z = o.z + dz / d * r; const q = (this.vx * dx + this.vz * dz) / d; if (q < 0) { this.vx -= dx / d * q; this.vz -= dz / d * q; }
    }
  }
}
