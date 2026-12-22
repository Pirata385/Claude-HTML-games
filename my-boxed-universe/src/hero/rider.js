// The god inside a body: brings the avatar down, moves it, keeps the camera behind its shoulder (or in its eyes) and
// tells everything else where the view is, so that towns, crowds and terrain follow as they do for the god.
import * as THREE from 'three';
import { Hero } from './hero.js';
import { Pad } from './pad.js';
import { Powers } from './powers.js';
import { cleanLook, dressHero } from './look.js';
import { U } from '../render/shaders.js';
import { saveSettings } from '../save/settings.js';
import { zoomScale } from '../god/camera.js';
import { HIGH, look as shapeOf } from '../build/kinds.js';
import { CULTURES } from '../life/names.js';
import { YARD } from '../life/marks.js';
import { clamp, lerp, smooth } from '../core/noise.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), face = (dx, dz) => Math.atan2(-dx, dz);
export class Rider {
  constructor(app) { this.app = app; this.on = false; this.coming = null; this.hero = null; this.yaw = 0; this.pitch = 0; this.zoom = 5; this.first = false; this.look = cleanLook(); this.pad = new Pad(app, this); this.powers = new Powers(app, this); this.body = { show: false, x: 0, y: 0, z: 0, yaw: 0, dress: dressHero(this.look), st: { t: 0, air: '', tilt: 0, roll: 0, boost: 0, ph: 0, sp: 0, run: 0, act: '', a: 0, charge: 0, aim: 0, look: 0 } }; this.v = new THREE.Vector3(); this.under = 0; this.cover = 0; this.depth = 0; this.sunk = 0; this.facing = false; this.fov = 54; this.dist = 5; this.eye = 0; this.near = { t: 0, l: [] }; }
  dressUp(look) { this.look = cleanLook(look); this.body.dress = dressHero(this.look); }
  // ---- coming and going
  descend(x, z) {
    const a = this.app, g = a.god; if (this.on || this.coming || a.mode !== 'play') return; a.tools.end(); a.living.follow = null; a.living.showMap && a.ui.map(); const l = a.world.half - 3; x = clamp(x, -l, l); z = clamp(z, -l, l); this.flowWas = a.living.flow; if (a.living.flow > 1) a.living.setFlow(1); this.coming = { x, z, t: 0 }; g.set({ x, z, D: 6, pitch: 0.24 }); a.ui.descending(); a.sound.play('bless', 0.6);
  }
  _begin() {
    const a = this.app, { x, z } = this.coming, g = a.god; this.coming = null; this.hero = new Hero(a.world, { near: (X, Z) => this._near(X, Z) }); this.hero.place(x, z); this.setLimit(a.settings.flight, true); this.setPace(a.settings.rush, true); this.on = true; this.yaw = g.cur.yaw; this.pitch = -0.1; this.dist = g.cur.D; this.eye = this.hero.y; this.fov = a.gfx.cam.fov; this.powers.reset(); this.pad.reset(); this.body.show = true; this.body.yaw = face(-Math.sin(this.yaw), -Math.cos(this.yaw)); a.living.figures.hero = this.body; a.ui.hero(); this.under = this.cover = this.sunk = 0;
    a.living.fx.emit('light', x, this.hero.y + 1, z, 30, { spread: 1.2, up: 2, scale: 1.4 }); a.living.fx.emit('dust', x, this.hero.y + 0.1, z, 14, { ring: 1, speed: 4, flat: true, scale: 0.8 }); a.living.crowd.stir(x, z, 60, 'awe', 8); this.greet = 0;
  }
  rise(now) {
    if (this.coming) { this.coming = null; if (!now) this.app.ui.play(); return; } if (!this.on) return; const a = this.app, h = this.hero, g = a.god; this.powers.stop(); this.pad.reset(); this.on = false; this.body.show = false; a.living.figures.hero = null; a.terrain.under = a.terrain.buried = false; U.uUnder.value = 0; a.gfx.postU.uFadeOut.value = 1; this.rock = 0; this.cover = 0; this.under = this.depth = 0; U.uSense.value = 0; a.gfx.lens(0); if (a.living.flow < 1) a.living.setFlow(1); const alt = h.y - a.world.sample(h.x, h.z, 1).h; g.set({ x: h.x, z: h.z, D: Math.max(this.dist, alt * 1.1), pitch: clamp(-this.pitch, 0.2, 1.4), yaw: this.yaw }, true); g.set({ D: Math.max(110, alt * 1.2), pitch: 0.62 }); a.living.fx.emit('light', h.x, h.y + 1, h.z, 24, { spread: 0.8, up: 6, scale: 1.4 }); if (!now) { a.sound.play('bless', 0.5); a.ui.play(true); } this.hero = null; a.changed();
  }
  turn(dy, dp) { this.yaw += dy; this.pitch = clamp(this.pitch + dp, -1.45, 1.45); }
  zoomBy(f) { if (this.first) { if (f > 1.02) { this.first = false; this.zoom = 2.6; } } else { this.zoom = clamp(this.zoom * f, 1.8, 16); if (this.zoom <= 1.85 && f < 1) this.first = true; } this.app.ui.hud.sync(); }
  view() { this.first = !this.first; if (!this.first && this.zoom < 3) this.zoom = 5; this.app.ui.hud.sync(); }
  use(on) { if (this.on) this.powers.use(on); } alt() { if (this.on) this.powers.alt(); }
  // Houses and trunks around the avatar; asked for again after every few metres.
  _near(x, z) {
    const n = this.near, l = this.app.living.life; if (n.x !== undefined && Math.hypot(x - n.x, z - n.z) < 5 && this.hero.t - n.t < 0.6 && this.hero.t >= n.t) return n.l; n.x = x; n.z = z; n.t = this.hero.t; const o = n.l = [], w = this.app.world; for (const t of l.towns) { if (!t.b || Math.hypot(t.x - x, t.z - z) > 190) continue; const style = CULTURES[t.cul].style; for (const b of t.b) { if (b.p < 0 || b.t === 'fire' || b.t === 'dock' || b.t === 'market' || Math.hypot(b.x - x, b.z - z) > 26) continue; const [k] = shapeOf(b, style, 0.5), high = HIGH[k] || (b.t === 'well' || b.t === 'idol' || b.t === 'store' ? 3 : 2.6 + (b.l || 0) * 0.9); o.push({ x: b.x, z: b.z, r: (YARD[b.t] || 4) * (b.t === 'forge' ? 0.45 : 0.66), top: w.sample(b.x, b.z, 1).h + high, flat: true, id: b, b, t }); } }
    for (const [X, Z] of this.app.terrain.treesNear(x, z, 12)) o.push({ x: X, z: Z, r: 0.12, top: w.sample(X, Z, 1).h + 4.5, id: `${X.toFixed(1)}|${Z.toFixed(1)}`, tree: true }); return o;
  }
  // ---- frame
  update(dt) {
    const a = this.app; if (this.coming) { this.coming.t += dt; a.god.update(dt); if (a.god.cur.D < 7.2 || this.coming.t > 3) this._begin(); return; }
    const h = this.hero, i = this.pad.read(), p = this.powers; if (a.ui.modal) { i.mx = i.mz = i.up = 0; i.run = i.jump = i.hold = false; } i.yaw = this.yaw; i.pitch = this.pitch; i.rush = p.held && p.id === 'speed'; const left = Math.min(dt, 0.1); for (const e of h.step(left, i)) p.felt(e); p.update(dt); this._pose(dt, i); this._camera(dt); this._world(dt); a.ui.hud.frame(dt);
  }
  // Jump to the gate of a place under the ground.
  visit(d) { const h = this.hero, s = d.k === 'mine' ? 9 : 7; this.powers.alt(); h.fly(false); h.place(d.x - Math.sin(d.yaw) * s, d.z - Math.cos(d.yaw) * s); this.eye = h.y; this.yaw = Math.atan2(-Math.sin(d.yaw), -Math.cos(d.yaw)); this.pitch = -0.1; this.app.living.crowd.jump = true; this.app.living.fx.emit('light', h.x, h.y + 1, h.z, 24, { spread: 1, up: 2, scale: 0.8 }); this.app.sound.play('gust', 0.8); }
  // f: 0..1 on a scale where every step feels alike, from a stroll to all this box has room for.
  // The same for super speed.
  setPace(f, quiet) { const a = this.app, [lo, hi] = Hero.sprint; f = clamp(f, 0, 1); this.hero.pace = lo * Math.pow(hi / lo, f); if (quiet) return; a.settings.rush = f; saveSettings(a.settings); a.ui.hud.limited(true); }
  // The brackets and the wheel change whichever of the two is in use.
  faster(d) { if (this.powers.id === 'speed' && this.hero.mode !== 'fly') this.setPace(this.app.settings.rush + d); else this.setLimit(this.app.settings.flight + d); }
  setLimit(f, quiet) { const a = this.app, top = Hero.fastest(a.world.m.side); f = clamp(f, 0, 1); this.hero.limit = 6 * Math.pow(top / 6, f); if (quiet) return; a.settings.flight = f; saveSettings(a.settings); a.ui.hud.limited(); }
  toggleFly() { const h = this.hero; if (!this.on) return; if (h.mode === 'fly') { h.fly(false); this.pad.boost = false; } else { h.fly(true); if (h.vy < 5) h.vy = 5; this.app.sound.play('gust', 0.6); } this.app.ui.hud.sync(); }
  _pose(dt, i) {
    const h = this.hero, b = this.body, s = b.st, p = this.powers, sp = Math.hypot(h.vx, h.vz), air = h.mode === 'fly' ? 'fly' : h.mode === 'swim' ? 'swim' : h.ground ? '' : 'fall', k = 1 - Math.exp(-dt * 9), mach = h.speed; s.t += dt; b.x = h.x; b.y = h.y; b.z = h.z; const act = p.act; s.act = act.id; s.a = act.a; s.charge = p.charge; s.aim = this.pitch;
    const f = [-Math.sin(this.yaw), -Math.cos(this.yaw)], back = h.vx * f[0] + h.vz * f[1] < -0.5, busy = !!act.id || this.first; let want = b.yaw; if (busy || (air === 'fly' && sp < 3)) want = face(f[0], f[1]); else if (sp > 0.4) want = back && air !== 'fly' && sp < 6 ? face(-h.vx, -h.vz) : face(h.vx, h.vz); const was = b.yaw; b.yaw += wrap(want - b.yaw) * (1 - Math.exp(-dt * (busy ? 16 : air ? 7 : 11)));
    s.boost += ((air === 'fly' && mach > 26 ? 1 : 0) - s.boost) * (1 - Math.exp(-dt * 6)); let tilt = 0; if (air === 'fly') { const lean = Math.acos(clamp(h.vy / Math.max(mach, 0.1), -1, 1)); tilt = lerp(0.08 + Math.min(sp, 12) * 0.035, lean, smooth(8, 24, mach)); if (busy && mach < 20) tilt *= 0.4; } else if (air === 'swim') tilt = 0.2 + 1.15 * clamp(sp / 2, 0, 1); else if (air === 'fall') tilt = clamp(0.1 + sp * 0.015, 0, 0.5); s.tilt += (tilt - s.tilt) * k; s.roll += (clamp(wrap(b.yaw - was) / Math.max(dt, 1e-3) * 0.22, -0.9, 0.9) * (air === 'fly' ? 1 : 0) - s.roll) * (1 - Math.exp(-dt * 5)); s.air = air === 'fall' ? 'fly' : air;
    s.sp = sp; s.run += ((sp > 6 ? 1 : 0) - s.run) * k; s.ph = (s.ph + (air === 'swim' ? dt * (0.35 + sp * 0.12) : sp * dt * (back ? -1 : 1) / (sp > 6 ? 2.5 + sp * 0.09 : 1.5)) + 1) % 1; s.look = busy ? 0 : clamp(wrap(face(f[0], f[1]) - b.yaw), -0.9, 0.9) * (air === 'fly' && mach > 12 ? 0 : 0.8);
    if (!air && sp > 1 && h.ground) { const foot = Math.floor(s.ph * 2); if (foot !== this.foot) { this.foot = foot; this.app.sound.play('step', clamp(sp / 14, 0.25, 1)); if (sp > 12) this.app.living.fx.emit('dust', h.x, h.y + 0.1, h.z, 2, { spread: 0.3, speed: 1.2, scale: 0.5 }); } }
  }
  // How open the way from a to b is, 0..1, through real density.
  _clear(ax, ay, az, bx, by, bz, pad = 0.2) { const w = this.app.world, l = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(2, Math.ceil(l / 0.35)); for (let i = 1; i <= n; i++) { const t = i / n; if (w.density(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t) > -pad) return Math.max(0, (i - 1.2) / n); } return 1; }
  _camera(dt) {
    const a = this.app, h = this.hero, g = a.god, cam = a.gfx.cam, cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), fast = clamp(h.speed / 420, 0, 1); this.eye += (h.y - this.eye) * (1 - Math.exp(-dt * (h.ground ? 16 : 60))); if (Math.abs(this.eye - h.y) > 1.5) this.eye = h.y; const swim = h.mode === 'swim', ey = this.eye + (swim ? 1.5 : 1.62); this.head = [h.x, ey, h.z]; const tall = a.gfx.w < a.gfx.h, base = tall ? 64 : 54, want = base + 20 * smooth(0.15, 1, fast); this.fov += (want - this.fov) * (1 - Math.exp(-dt * 4)); a.gfx.lens(this.fov);
    if (this.facing) { const y = this.body.yaw, tallv = tall, D = tallv ? 4.6 : 3.7, X = h.x - Math.sin(y) * D, Z = h.z + Math.cos(y) * D, s = a.world.sample(X, Z, 1), Y = Math.max(h.y + 1.35, s.h + 0.4), f = [h.x - X, h.z - Z], l = Math.hypot(...f), ox = tallv ? 0 : -f[1] / l * 0.85, oz = tallv ? 0 : f[0] / l * 0.85; cam.position.set(X, Y, Z); cam.lookAt(this.v.set(h.x + ox, h.y + (tallv ? 0.15 : 0.95), h.z + oz)); cam.near = 0.1; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.body.show = true; this.dist = this.zoom; this.dir = [dx, dy, dz]; a.living.figures.clear = 3; return; } a.living.figures.clear = 0.8;
    if (this.first) { this.dist = 0; cam.position.set(h.x + dx * 0.16, ey, h.z + dz * 0.16); } else {
      const D = this.zoom * (1 + 0.9 * fast), side = Math.min(0.62, D * 0.13) * (tall ? 0.55 : 1) * (1 - 0.7 * fast); this.dist += (D - this.dist) * (1 - Math.exp(-dt * 6)); const px = h.x + rx * side, pz = h.z + rz * side, py = ey + 0.16 + 0.02 * D, m = this.dist, X = px - dx * m, Y = py - dy * m, Z = pz - dz * m, open = h.inRock > 0 ? 1 : this._clear(h.x, ey, h.z, X, Y, Z); if (open < 1) { this.dist = Math.max(0.3, Math.min(this.dist, m * Math.max(open, 0.08) * 1.02)); const t = Math.max(open, 0.06); cam.position.set(h.x + (X - h.x) * t, ey + (Y - ey) * t, h.z + (Z - h.z) * t); } else cam.position.set(X, Y, Z);
    }
    const c = cam.position, lim = a.world.half - 0.4; c.x = clamp(c.x, -lim, lim); c.z = clamp(c.z, -lim, lim); if (!h.wet || swim) { const s = a.world.sample(c.x, c.z, 1); if (s.water > s.h && c.y < s.water + 0.25 && c.y > s.h) c.y = s.water + 0.25; } if (g.shake > 0.004) { g.shake *= Math.exp(-dt * 2.8); const q = g.shake * 0.35; c.x += (Math.random() - 0.5) * q; c.y += (Math.random() - 0.5) * q; c.z += (Math.random() - 0.5) * q; } else g.shake = 0; cam.lookAt(this.v.set(c.x + dx, c.y + dy, c.z + dz)); cam.near = 0.1; cam.far = Math.max(a.god.S * 5, 4000); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.dir = [dx, dy, dz]; this.body.show = !this.first && this.dist > 0.95;
    // What the rest of the game reads from the god's camera
    const s = a.world.sample(c.x, c.z, 1), ground = Math.max(s.h, s.water), alt = Math.max(0, c.y - ground), D = clamp(this.zoom * 0.8 + 3 + alt * 1.1, 7, g.S * 0.55); g.alt = Math.max(0.5, alt); g.inside = 1; g.cur.x = h.x; g.cur.z = h.z; g.cur.D = D; g.cur.yaw = this.yaw; g.cur.pitch = clamp(-this.pitch, 0.1, 1.4); Object.assign(g.goal, g.cur, { D: Math.max(60, alt), pitch: 0.6 }); g.target.set(h.x, h.y + 1, h.z); g.ground = ground; U.uVex.value = 1; U.uZoom.value = zoomScale(D);
  }
  _world(dt) {
    const a = this.app, h = this.hero, w = a.world, c = a.gfx.cam.position, k = 1 - Math.exp(-dt * 5), roof = (x, y, z) => { const top = w.sample(x, z, 1).h0; if (y > top - 1.5) return false; for (let q = y + 2; q < top - 0.3; q += 1.5) if (w.density(x, q, z) > 0) return true; return false; }, roofed = roof(c.x, c.y, c.z), s = w.sample(c.x, c.z, 1); this.under += ((roofed ? 1 : 0) - this.under) * k; this.cover += ((roof(h.x, h.y + 1.5, h.z) ? 1 : 0) - this.cover) * k; U.uUnder.value = Math.max(this.under, this.cover * 0.8); this.rock = (this.rock || 0) + ((h.inRock > 0 && h.speed > 45 ? 1 : 0) - (this.rock || 0)) * (1 - Math.exp(-dt * 16)); a.gfx.postU.uFadeOut.value = 1 - 0.8 * this.rock; this.sunk = s.water > c.y && c.y > s.h - 0.3 && !roofed ? 1 : 0; this.depth = Math.max(0, w.sample(h.x, h.z, 1).h0 - h.y); a.terrain.under = this.depth > 1.5; a.terrain.buried = this.under > 0.96 && this.cover > 0.96;
    if (this.cover > 0.9 && (this.findT = (this.findT || 0) - dt) < 0) { this.findT = 1; const b = w.deep && w.deep.near(h.x, h.z, 0).find((q) => q.rooms.some((o) => Math.hypot(o.x - h.x, o.z - h.z) < Math.max(o.w, o.l) * 0.6 && Math.abs(o.y - h.y) < 4)); if (b && this.at !== b.d) { this.at = b.d; a.ui.toast(b.d.name, 3600); if (!b.d.found) { b.d.found = 1; a.changed(); } } } else if (this.depth < 1) this.at = null;
    if ((this.greet = (this.greet || 0) - dt) < 0 && a.living.flow) { this.greet = 2.5; const l = a.living, t = l.life.near(h.x, h.z, 110)[0]; if (t && h.speed < 40) l.crowd.regard(h.x, h.z, t); }
  }
  // Bends light and fog while under water or under ground.
  mood(o, su) { const u = Math.max(this.under, this.cover * 0.75), s = this.sunk; if (u > 0.01) { const m = (v, q) => v + (q - v) * u; U.uFog.value.set(m(U.uFog.value.x, 0.004), m(U.uFog.value.y, 0.004), m(U.uFog.value.z, 0.007), m(U.uFog.value.w, 1 / 60)); for (const q of [su.uZen.value, su.uHor.value, U.uGlow.value]) q.multiplyScalar(1 - 0.97 * u); } if (s) { const d = clamp(o.on, 0.12, 1); U.uFog.value.set(0.015 * d, 0.13 * d, 0.2 * d, 1 / 30); su.uZen.value.set(0.03 * d, 0.2 * d, 0.28 * d); su.uHor.value.set(0.015 * d, 0.13 * d, 0.2 * d); U.uGlow.value.multiplyScalar(0.3); } }
}
