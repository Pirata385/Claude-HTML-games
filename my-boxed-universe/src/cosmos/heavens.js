// What hangs over a planet: its bulb, the moons and the world it goes around, and the black that comes through when one
// climbs out of the air.
import * as THREE from 'three';
import { U } from '../render/shaders.js';
import { Lamp } from './lamp.js';
import { STARS, systemOf } from './universe.js';
import { airOf } from '../render/bend.js';
import { clamp, smooth } from '../core/noise.js';
export class Heavens {
  constructor(app) { this.app = app; this.group = new THREE.Group(); this.lamp = new Lamp(); this.group.add(this.lamp.group); this.v = new THREE.Vector3(); this.keep = new THREE.Vector3(); this.hub = new THREE.Vector3(); this.black = 0; }
  // Where the bulb stands: it comes up in the east. Called before the light of the hour is bent by the weather.
  sun(o) { const S = this.app.world.m.side, c = this.app.gfx.cam.position; this.hub.set(-o.dir[0] * 0.95, o.dir[1], 0.3).normalize().multiplyScalar(S * 4).add(c); U.uBulb.value.copy(this.hub); this.now = o; }
  // The higher, the darker the sky and the more stars. 1 at the edge of the air.
  veil(su, sun) { const up = this.app.gfx.cam.position.y, own = this.app.world.m.params.planet, t = this.black = own.air ? smooth(0.32, 1, up / airOf(this.app.world.m.side)) : 1; if (own.air) { su.uZen.value.multiplyScalar(1 - 0.985 * t); su.uHor.value.multiplyScalar(1 - 0.93 * t * t); U.uFogMax.value *= 1 - 0.8 * t; } else U.uFogMax.value *= 0.12; su.uNight.value = Math.max(su.uNight.value, t); su.uVoid.value = t; U.uGlow.value.multiplyScalar(1 - 0.6 * t); void sun; }
  render(r, cam) {
    const a = this.app, C = a.cosmos, S = a.world.m.side, o = this.now, b = a.planet, sys = systemOf(C.seed, b.id), star = STARS[sys.star.cls], lit = C.lit(b.id), k = clamp(o.ember * 0.35 + o.on, this.black, 1) * lit; this.lamp.group.position.copy(this.hub); this.lamp.set(S * 4 * 0.034 * Math.sqrt(star.r / 10), star.glow.map((v, i) => v * 0.6 + o.sun[i] * 0.25), Math.max(0.05 * lit, k), 0.8, 7); this.lamp.group.lookAt(cam.position.x, this.hub.y, cam.position.z); r.render(this.group, cam); this._others(r, cam, star, lit);
  }
  // Which of them lies along a look, for the beam that reaches that far.
  pick(d) { let best = null, m = 1e9; for (const s of this.shown || []) { const a = Math.acos(clamp(s.dir[0] * d[0] + s.dir[1] * d[1] + s.dir[2] * d[2], -1, 1)); if (a < s.wide + 0.02 && a - s.wide < m) { m = a - s.wide; best = s; } } return best; }
  // The moons of this world, or the one it goes around and its sisters. They keep their own hours.
  _others(r, cam, star, lit) {
    const C = this.app.cosmos, sp = C.space, me = sp.of(this.app.planet.id); this.shown = []; if (!me || !sp.s) return; const l = sp.list.filter((q) => q !== me && q.mesh && (q.b.around === me.b.id || (me.b.around && (q.b.id === me.b.around || q.b.around === me.b.around)))).slice(0, 4); if (!l.length) return; const S = this.app.world.m.side, sun = U.uSun.value.clone(), sky = U.uSky.value.clone(), at = U.uBulb.value.clone(), t = C.S.t + this.app.time / 24 * 60, day = this.now.air === false ? 0 : this.now.on * (1 - this.black); U.uSun.value.set(...star.light).multiplyScalar(1.5 * lit); U.uSky.value.set(0.05, 0.06, 0.09); U.uBulb.value.copy(this.hub);
    l.forEach((q, i) => { const big = q.b.id === me.b.around, a = q.b.phase + (this.app.time / 24 + i * 0.37) * 6.283 + C.S.t * 0.002, tilt = 0.25 + 0.5 * Math.sin(q.b.phase * 5); this.v.set(-Math.sin(a), Math.cos(a), tilt).normalize(); if (this.v.y < -0.35) return; const size = S * 3.4 * (big ? 0.17 + 0.03 * q.b.r : 0.035 + 0.045 * q.b.r); const p = q.group.position.clone(); this.shown.push({ id: q.b.id, dir: this.v.toArray(), wide: size / (S * 3.4) }); q.group.position.copy(cam.position).addScaledVector(this.v, S * 3.4); sp.size(q, size); C.clench.bend(q.b.id, q.group.position, size); if (!q.gone) { if (!q.split) q.mesh.geometry = q.high || q.low; q.u.uLook.value.w = day * 0.55; } const from = q.group.parent; this.group.children[0].visible = false; this.group.add(q.group); r.render(this.group, cam); from.add(q.group); this.group.children[0].visible = true; if (!q.gone) q.u.uLook.value.w = 0; q.group.position.copy(p); sp.size(q, q.r); });
    U.uSun.value.copy(sun); U.uSky.value.copy(sky); U.uBulb.value.copy(at); void t;
  }
}
