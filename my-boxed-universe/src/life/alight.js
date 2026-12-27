// Birds, winged reptiles and insects near the camera. A flock circles for a while, then somebody finds a place, and one after
// the other they glide down, hold out their feet, beat back the air and fold their wings. On the ground they look about,
// peck, walk a little, clean their feathers, sleep when it is dark; those that live off fish keep to the shore or float.
// Then the first one leaves, or something frightens them all. a.wing: 'fly', 'come' down, 'sit', 'go' up. The feet are at a.y.
import { SPECIES } from '../creatures/species.js';
import { clamp, lerp, smooth } from '../core/noise.js';
const TAU = Math.PI * 2, face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), level = (g) => Math.max(g.h, g.water), odd = (a) => Math.floor(a.seed * 97) & 1;
export const UP = [40, 95], DOWN = [55, 125]; // seconds a flock stays in the air, and on the ground
const span = (c, [a, b]) => a + (b - a) * c.rnd();
// ---- the flock. What it is about is kept for each herd while somebody is near.
const flocks = new WeakMap();
export const asleep = (s, hour) => (s.night ? hour > 6.5 && hour < 18.5 : hour > 20.8 || hour < 5.1);
export function flockOf(c, h, s) {
  let F = flocks.get(h); if (!F) { F = { up: true, left: span(c, UP) * c.rnd(), t: c.t, n: 0, spot: null }; flocks.set(h, F); if (asleep(s, c.hour) || c.rnd() < 0.42) descendAll(c, F, h, s, c.rnd()); } const dt = c.t - F.t; if (!(dt > 0)) return F; F.t = c.t; F.left -= dt;
  if (F.up) { if (s.scav && !F.meat && c.rnd() < dt * 0.6) { const b = c.list.find((q) => q.dead && q.type === 'b' && !q.gone && !q.v && !q.water && Math.hypot(q.x - h.x, q.z - h.z) < 60); if (b) { F.meat = b; F.left = Math.min(F.left, 7); } } if (F.left <= 0 || asleep(s, c.hour)) descendAll(c, F, h, s); }
  else if (F.left <= 0 && !asleep(s, c.hour)) ascendAll(c, F); return F;
}
function descendAll(c, F, h, s, part = 1) { const b = F.meat && !F.meat.gone ? F.meat : null; F.meat = null; F.spot = (b && firm(c, b.x, b.z, s, 'land') && [b.x, b.z, 'land']) || haven(c, h, s); if (!F.spot) { F.left = 9; return; } F.up = false; F.left = span(c, DOWN) * part; F.n = 0; F.turn = c.rnd() * TAU; }
export function ascendAll(c, F) { F.up = true; F.left = span(c, UP); F.spot = null; F.n = 0; }
// ---- places
// Can one of them stand (kind 'land') or float ('water') here?
export function firm(c, x, z, s, kind) {
  const w = c.life.w, H = w.edge - 4; if (!w.wrap && (Math.abs(x) > H || Math.abs(z) > H)) return false; if (w.open && w.open(x, z)) return false; const g = c.env.ground(x, z), r = 0.5 + s.big * 0.35; if (kind === 'water') return g.water - g.h > 0.45; if (g.water > g.h - 0.04) return false;
  for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const q = c.env.ground(x + a, z + b); if (Math.abs(q.h - g.h) > 0.35 + r * 0.42) return false; } const m = c.ways && c.ways.around(x, z); return !(m && m.shut(x, z)) && !(c.env.clutter && c.env.clutter(x, z, 0.7 + s.big * 0.42));
}
// Where a flock comes down: open ground without trees, not in anybody's way, and where the player has a chance to see it.
export function haven(c, h, s) {
  const me = c.fight.me || (c.cx === undefined ? null : { x: c.cx, z: c.cz }), fish = s.diet === 'fish'; let best = null, m = 1e9; for (let i = 0; i < 30; i++) {
    const q = c.rnd() * TAU, r = 6 + 44 * Math.sqrt(c.rnd()), x = h.x + Math.cos(q) * r, z = h.z + Math.sin(q) * r, g = c.env.ground(x, z), wet = g.water > g.h; if (wet && (!fish || s.big > 1.9)) continue; const kind = wet ? 'water' : 'land'; if (!firm(c, x, z, s, kind)) continue; let v = c.rnd() * 9 + r * 0.08; if (me) { const d = Math.hypot(x - me.x, z - me.z); v += d < 11 ? 40 : Math.abs(d - 27) * 0.22; } if (fish && !wet) { let near = false; for (let k = 0; k < 6 && !near; k++) { const o = c.env.ground(x + Math.cos(k * 1.047) * 9, z + Math.sin(k * 1.047) * 9); near = o.water > o.h + 0.1; } if (!near) v += 15; }
    if (v >= m) continue; if (!wet && c.env.trees && c.env.trees(x, z, 1.6 + s.big * 1.7).length) continue; if (c.life.towns && c.life.towns.some((t) => Math.hypot(t.x - x, t.z - z) < 34)) v += 14; if (v < m) { m = v; best = [x, z, kind]; } } return best;
}
// A place of one's own in the flock: rings of a sunflower, so that wings have room.
function slot(c, F, s) { for (let i = 0; i < 9; i++) { const n = F.n++, q = F.turn + n * 2.4, r = (0.55 + s.big * 0.62) * Math.sqrt(n) * 1.25 + (n ? c.rnd() * 0.5 : 0), x = F.spot[0] + Math.cos(q) * r, z = F.spot[1] + Math.sin(q) * r; if (firm(c, x, z, s, F.spot[2])) return [x, z, F.spot[2]]; } return null; }
// How deep a floating bird sits in the water.
const draught = (s, a) => 0.13 * s.big * (a.size || 1);
const floor = (c, a, s, kind) => { const g = c.env.ground(a.x, a.z); return kind === 'water' ? Math.max(g.h, g.water - draught(s, a)) : level(g); };
// ---- one of them, each frame
export function flight(c, a, s, dt) {
  const h = a.home, F = flockOf(c, h, s); if (!a.wing) { const p = !F.up && F.spot && slot(c, F, s); if (p) { a.x = p[0]; a.z = p[1]; a.slot = p; settle(c, a, s); a.air = 0; a.wait = c.rnd() * 3; } else { a.wing = 'fly'; a.air = 1; a.y = level(c.env.ground(a.x, a.z)) + a.alt; } }
  if (a.fear > 0) { a.fear -= dt; if (a.wing === 'sit') { leap(c, a, s, [a.fx, a.fz]); startle(c, a, F, h); } else if (a.wing === 'come') { a.wing = 'fly'; a.slot = null; a.hold = 6; } else if (a.wing === 'fly') a.alt = Math.min(40, a.alt + dt * 6); }
  if (a.wing === 'fly') { if (a.y < level(c.env.ground(a.x, a.z)) + 0.3) { leap(c, a, s); return; } circle(c, a, s, h, dt); if (F.up || a.fear > 0) { a.hold = undefined; return; } if (a.hold === undefined) a.hold = c.rnd() * 2 + F.n++ % 9 * 0.8; if ((a.hold -= dt) < 0) { a.slot = slot(c, F, s); a.T = 0; if (a.slot) a.wing = 'come'; else a.hold = 4; } }
  else if (a.wing === 'come') { if (descend(c, a, s, dt)) settle(c, a, s, true); else if (a.T > 34) { a.wing = 'fly'; a.hold = 3; a.slot = null; } }
  else if (a.wing === 'go') rise(c, a, s, dt, Math.min(a.alt * 0.55, 8));
  else { dwell(c, a, s, dt, F.spot || a.slot, asleep(s, c.hour)); if (F.up && !(a.fed > 0)) { if (a.off === undefined) a.off = c.rnd() * 2.6; if ((a.off -= dt) < 0) leap(c, a, s); } else a.off = undefined; if ((a.probe = (a.probe || 0) - dt) < 0) { a.probe = 0.5; const b = danger(c, a, s); if (b) { leap(c, a, s, [b.x, b.z]); startle(c, a, F, h); } } }
}
const bold = (b) => b.type === 'b' && !b.dead && !b.gone && !b.pet && !b.role && !b.az && !b.pen; // whoever is wild and awake
function danger(c, a, s) { for (const b of c.list) { if (b === a || !bold(b) || b.herd === a.herd) continue; const o = SPECIES[b.spec]; if (o.realm !== 'land' || !(o.fang >= 1) || o.diet === 'plant' || o.big < s.big * 0.35) continue; /* no hunter on foot catches a bird, but the bird does not wait to see */ if (Math.hypot(b.x - a.x, b.z - a.z) < 4 + o.big * 1.6 + (b.sp > 2.5 ? 5 : 0) && Math.abs(b.y - a.y) < 4) return b; } return null; }
// One flies up, and the others go with it.
function startle(c, a, F, h) { ascendAll(c, F); for (const b of c.list) if (b !== a && b.home === h && b.wing === 'sit' && Math.hypot(b.x - a.x, b.z - a.z) < 22) { b.off = c.rnd() * 0.7; b.fed = 0; } }
// Round and round over the place where the herd lives.
function circle(c, a, s, h, dt) {
  const R = s.low ? 6 : 14 + s.big * 7, side = odd(a) ? -1 : 1; a.orbit += dt * s.walk / R * side * 0.8; const w = c.t * 0.13 + a.seed, x = h.x + Math.cos(a.orbit) * R * (1 + 0.4 * Math.sin(w)), z = h.z + Math.sin(a.orbit + a.seed) * R, d = Math.hypot(x - a.x, z - a.z) || 1; steer(a, x, z, clamp(d * 0.4, s.walk * 0.7, s.run), dt); const g = level(c.env.ground(a.x, a.z)); lift(a, g + a.alt * (1 + 0.2 * Math.sin(c.t * 0.4 + a.seed)), 3.5, g + 0.7, dt); a.air = Math.min(1, a.air + dt * 3); a.feet = a.effort = 0; if (a.fear <= 0 && a.alt > 24) a.alt -= dt * 0.4;
  a.flap = s.low || a.vy > 0.7 || a.fear > 0 ? 1 : Math.sin(c.t * 0.5 + a.seed) > -0.1 ? 0.85 : 0;
}
// Towards a point, with a turn that leans into the curve.
function steer(a, x, z, v, dt, quick = 1) { const was = a.yaw, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz) || 1e-6; a.yaw += clamp(wrap(face(dx / d, dz / d) - a.yaw), -1.4, 1.4) * Math.min(1, dt * 1.7 * quick); a.roll = lerp(a.roll || 0, clamp(wrap(a.yaw - was) / Math.max(dt, 1e-3) * -0.55, -0.7, 0.7), Math.min(1, dt * 3)); a.sp += (v - a.sp) * Math.min(1, dt * 2.2); a.x -= Math.sin(a.yaw) * a.sp * dt; a.z += Math.cos(a.yaw) * a.sp * dt; a.run = 0; a.act = ''; return d; }
// Up or down to a height, and the nose with it.
function lift(a, y, most, low, dt, down = most, quick = 0.8) { const v = clamp((y - a.y) * quick, -down, most); a.vy = (a.vy || 0) + (v - (a.vy || 0)) * Math.min(1, dt * (quick > 1 ? 6 : 2.5)); a.y = Math.max(low, a.y + a.vy * dt); a.pitch = lerp(a.pitch || 0, clamp(-a.vy / Math.max(5, a.sp) * 0.8, -0.5, 0.45), Math.min(1, dt * 4)); }
// Down to a.slot. Whoever is too high for the way that is left sinks in a circle around it first. True on touching down.
export function descend(c, a, s, dt) {
  const [X, Z, kind] = a.slot, g = c.env.ground(X, Z), G = kind === 'water' ? g.water - draught(s, a) : level(g), d = Math.hypot(X - a.x, Z - a.z), up = a.y - G, gate = (s.low ? 3 : 9) + s.big * 3.5, here = floor(c, a, s, kind); a.T = (a.T || 0) + dt; a.air = Math.min(1, a.air + dt * 3);
  if (up > d * 0.5 + 2.2 || (a.around && up > d * 0.34 + 0.6 && d < gate * 2)) { a.around = true; const q = Math.atan2(a.z - Z, a.x - X) + (odd(a) ? -0.9 : 0.9); steer(a, X + Math.cos(q) * gate, Z + Math.sin(q) * gate, s.walk, dt, 1.7); lift(a, G, 1, here + 0.8, dt, 3.6 + s.big * 0.4); a.flap = Math.sin(c.t * 1.1 + a.seed) > 0.75 ? 0.6 : 0.04; a.feet = 0; return false; }
  a.around = false; const near = 1 - smooth(0.6, (s.low ? 1 : 2.6) + s.big * 1.7, d), v = Math.min(s.walk * 1.1, (0.75 + s.big * 0.25) * smooth(0.1, 1.1, d) + 0.12 + d * (s.low ? 1.3 : 0.72)); steer(a, X, Z, v, dt, 2.4 + near * 3); lift(a, G + Math.max(0, d - 0.6) * 0.3 - 0.15 /* the last bit is a flutter straight down */, 3, Math.min(a.y, here), dt, lerp(5, 1.3 + s.big * 0.2, near), 2.4); a.feet = 1 - smooth(1.5, 4 + s.big * 2.2, d); a.effort = near; a.flap = near > 0.08 || up < d * 0.2 ? 1 : 0.05; if (!s.low) a.pitch = lerp(a.pitch, -0.75, near * 0.85); a.roll *= 1 - near;
  return a.y - here < 0.04 && d < 2.2 + s.big * 0.4;
}
// It stands, or floats. fresh: just now, with some way on it
function settle(c, a, s, fresh) { const kind = a.slot ? a.slot[2] : 'land'; a.wing = 'sit'; a.y = floor(c, a, s, kind); a.vy = 0; a.roll = 0; a.effort = a.feet = 0; a.tx = a.x; a.tz = a.z; a.do = ''; a.act = ''; a.off = undefined; a.swim = kind === 'water' ? 1 : 0; a.wait = 1.2 + c.rnd(); a.skid = fresh && !a.swim && !s.low ? 0.5 : 0; a.spread = fresh ? 1 : 0; a.flap = 0; a.hx = 1e9; if (a.snack) { a.snack = false; a.do = 'eat'; a.wait = 4; } if (fresh && c.env.alit) c.env.alit(a, !!a.swim); }
const ease = (a, k, to, v) => { a[k] = (a[k] || 0) + (to - (a[k] || 0)) * v; };
// Life on the ground. at: middle of the flock, or null; sleep: it is their time for it.
export function dwell(c, a, s, dt, at, sleep) {
  const kind = a.swim ? 'water' : 'land', me = c.fight.me, k = a.size || 1; a.air = Math.max(0, a.air - dt * 3); a.pitch = lerp(a.pitch || 0, 0, Math.min(1, dt * 6)); if (a.fed > 0) a.fed -= dt; a.wait -= dt; let v = 0;
  if (a.skid > 0) { a.skid -= dt; v = 0.9 + s.big * 0.3; } else if (a.do === 'step') { const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz); if (d < 0.12 + s.big * 0.05 || a.wait < -9) { a.do = a.snack ? 'eat' : ''; a.wait = a.snack ? 3.5 : 0.6 + c.rnd() * 2; a.snack = false; } else { const q = wrap(face(dx, dz) - a.yaw); a.yaw += clamp(q, -1, 1) * Math.min(1, dt * 5); v = Math.abs(q) > 1.2 ? 0 : a.swim ? 0.45 : (0.3 + 0.28 * s.big) * (a.hurry ? 1.9 : 1); } }
  else if (a.wait < 0 && !s.low) { a.hurry = false; const r = c.rnd(); a.do = ''; a.wait = 1.4 + c.rnd() * 3; if (sleep && a.do !== 'sleep' && !(a.fed > 0)) { a.do = 'sleep'; a.wait = 9 + c.rnd() * 16; a.side = c.rnd() < 0.5 ? -1 : 1; } else if (r < 0.28) { a.do = 'peck'; a.wait = 1.6 + c.rnd() * 2.4; } else if (r < 0.55) { const o = at || [a.x, a.z], q = c.rnd() * TAU, m = 1 + c.rnd() * 2.5, R = 3 + s.big * 2, x = a.x + Math.cos(q) * m, z = a.z + Math.sin(q) * m; if (Math.hypot(x - o[0], z - o[1]) < R + 3 && firm(c, x, z, s, kind) && !c.list.some((b) => b !== a && b.wing === 'sit' && Math.hypot(b.x - x, b.z - z) < 0.3 + s.big * 0.85)) { a.do = 'step'; a.tx = x; a.tz = z; a.wait = 0; } } else if (r < 0.7) { a.do = 'preen'; a.wait = 2 + c.rnd() * 2.5; a.side = c.rnd() < 0.5 ? -1 : 1; } else if (r < 0.78) { a.do = 'stretch'; a.wait = 1.5; } }
  a.sp += (v - a.sp) * Math.min(1, dt * 7); if (a.sp > 0.03) { const x = a.x - Math.sin(a.yaw) * a.sp * dt, z = a.z + Math.cos(a.yaw) * a.sp * dt; const g = c.env.ground(x, z), H = c.life.w.edge - 4; if (a.skid > 0 || ((kind === 'water') === (g.water > g.h + 0.02) && Math.abs(g.h - a.y) < 1.2 + s.big && (c.life.w.wrap || Math.max(Math.abs(x), Math.abs(z)) < H))) { a.x = x; a.z = z; a.ph = (a.ph + a.sp * dt / (s.big * k * 0.27)) % 1; } else if (a.do === 'step') { a.do = ''; a.wait = 1; } } a.run = 0;
  a.act = a.do === 'peck' || a.do === 'eat' ? 'graze' : a.do === 'sleep' ? 'lie' : ''; const e = Math.min(1, dt * 5); ease(a, 'tuck', a.do === 'preen' ? a.side * (0.8 + 0.2 * Math.sin(c.t * 5)) : a.do === 'sleep' ? a.side : 0, e * 0.7); ease(a, 'spread', a.do === 'stretch' ? 1 : 0, a.do === 'stretch' ? e * 0.7 : Math.min(1, dt * 3.2)); /* it watches whoever comes near */ const near = me && !me.cave && a.do !== 'preen' && a.do !== 'sleep' && Math.hypot(me.x - a.x, me.z - a.z) < 9; ease(a, 'gaze', near ? clamp(wrap(face(me.x - a.x, me.z - a.z) - a.yaw), -1.3, 1.3) : 0, e * 0.8); a.watch = !!near;
  a.y += (floor(c, a, s, kind) + (a.swim ? 0.02 * Math.sin(c.t * 1.7 + a.seed * 5) : 0) - a.y) * Math.min(1, dt * 12); a.flap = 0;
}
// Off the ground: it ducks, jumps, and beats its wings as hard as it can. from: what it flees from, [x, z]
export function leap(c, a, s, from) {
  let best = a.yaw, m = 1e9; const y0 = c.env.ground(a.x, a.z); for (let i = 0; i < 9; i++) { const q = a.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.7, X = -Math.sin(q), Z = Math.cos(q); let v = Math.ceil(i / 2) * 0.35; for (const r of [4, 9]) v += Math.max(0, level(c.env.ground(a.x + X * r, a.z + Z * r)) - level(y0)) * 0.8; if (c.env.trees && c.env.trees(a.x + X * 5, a.z + Z * 5, 2.2).length) v += 1.5; if (from) v += 1.6 * (1 - (X * (a.x - from[0]) + Z * (a.z - from[1])) / (Math.hypot(a.x - from[0], a.z - from[1]) || 1)); if (v < m) { m = v; best = q; } }
  a.wing = 'go'; a.T = 0; a.head = best; a.vy = 0; a.do = ''; a.act = ''; a.slot = null; a.hold = undefined; a.tuck = 0; a.watch = false; a.gaze = 0; if (a.air === undefined) a.air = 0;
}
export function rise(c, a, s, dt, to) {
  a.T += dt; const duck = s.low ? 0.05 : 0.2, g = level(c.env.ground(a.x, a.z)); if (a.T < duck) { a.l = 0.3; a.yaw += wrap(a.head - a.yaw) * Math.min(1, dt * 8); a.sp *= 1 - Math.min(1, dt * 8); return; } if (!a.vy) { a.vy = 3 + s.big * 0.5; a.sp = Math.max(a.sp, 1.2); if (c.env.aloft) c.env.aloft(a, !!a.swim); a.swim = 0; } const k = Math.min(1, (a.T - duck) / 1.4);
  a.air = Math.min(1, a.air + dt * 6); a.effort = 1 - 0.7 * k; a.flap = 1; a.feet = Math.max(0, 0.6 - k); a.spread = 0; a.vy += ((s.low ? 1.4 : 2.7 + s.big * 0.25) - a.vy) * Math.min(1, dt * 1.8); a.y = Math.max(g, a.y + a.vy * dt); const v = s.walk * (0.35 + 0.75 * k); steer(a, a.x - Math.sin(a.head) * 9, a.z + Math.cos(a.head) * 9, v, dt, 2); a.head += dt * 0.22 * (odd(a) ? -1 : 1); a.pitch = lerp(-0.6, -0.25, k); if (a.y - g > to || a.T > 7) { a.wing = 'fly'; a.effort = a.feet = 0; const h = a.home; if (h) a.orbit = Math.atan2(a.z - h.z, a.x - h.x); }
}
// ---- food. It sees what is thrown, and comes down to it; the others think that there is more.
export function lure(c, a, x, z) {
  const s = SPECIES[a.spec], g = c.env.ground(x, z), kind = g.water > g.h ? 'water' : 'land', F = a.home && !a.role ? flockOf(c, a.home, s) : null; if (F) { if (F.up) { F.up = false; F.spot = [x, z, kind]; F.turn = c.rnd() * TAU; F.n = 1; } F.left = Math.max(F.left, 50); } a.fed = 40; a.fear = 0; a.off = undefined; a.snack = true; a.hurry = true; if (a.wing === 'sit') { const d = Math.hypot(x - a.x, z - a.z), k = Math.max(0, d - s.big * 0.35) / (d || 1); a.tx = a.x + (x - a.x) * k; a.tz = a.z + (z - a.z) * k; a.do = 'step'; a.wait = 0; } else { a.slot = [x, z, kind]; a.T = 0; a.wing = 'come'; a.around = false; }
}
// ---- a tame one keeps up through the air and comes down where its person stops.
export function heel(c, a, dt) {
  const s = SPECIES[a.spec], me = a.post || c.fight.me; /* told to wait: that place is where it belongs */ if (!a.wing) { a.wing = 'sit'; a.air = 0; a.do = ''; a.wait = 1; a.swim = 0; } if (a.alt > 20) a.alt = 14; const d = me ? Math.hypot(me.x - a.x, me.z - a.z) : 0, far = 2.2 + s.big * 0.8; a.a += dt; if (me) { const v = a.mx === undefined ? 0 : Math.hypot(me.x - a.mx, me.z - a.mz, me.y - a.my) / Math.max(dt, 1e-3); a.mv = lerp(a.mv || 0, Math.min(v, 30), Math.min(1, dt * 2)); a.mx = me.x; a.mz = me.z; a.my = me.y; } const high = me && !me.cave && me.y - level(c.env.ground(me.x, me.z)) > 4, wait = !me || (a.stay === true && !a.post) || a.lies || me.cave;
  if (a.wing === 'sit') { dwell(c, a, s, dt, me && !wait ? [me.x, me.z] : null, !!a.lies || (!!a.post && d < far + 2 && (c.hour > 21 || c.hour < 5.2 || (c.t * 0.009 + a.seed) % 1 < 0.22))); if (!wait && (d > far + 6 || high)) { a.restless = (a.restless || 0) + dt; if (a.restless > (d > far + 14 ? 0.2 : 0.9)) { a.restless = 0; leap(c, a, s); a.head = face(me.x - a.x, me.z - a.z); } } else a.restless = 0; return true; }
  if (a.wing === 'go') { rise(c, a, s, dt, 2.2); return true; } if (!me) { circle(c, a, s, a.home || (a.home = { x: a.x, z: a.z }), dt); return true; }
  if (d > 80) { const q = c.rnd() * TAU; a.x = me.x + Math.cos(q) * 24; a.z = me.z + Math.sin(q) * 24; a.y = me.y + 9; a.vy = 0; a.fade = 0; a.wing = 'fly'; a.slot = null; return true; }
  if (a.wing === 'come') { if (!a.slot || a.mv > 5 || high || Math.hypot(a.slot[0] - me.x, a.slot[1] - me.z) > far + 8) { a.wing = 'fly'; a.slot = null; } else if (descend(c, a, s, dt)) settle(c, a, s, true); else if (a.T > 30) { a.wing = 'fly'; a.slot = null; } return true; }
  const q = c.t * 0.55 + a.seed * 6, R = 4 + s.big * 2, x = me.x + Math.cos(q) * R, z = me.z + Math.sin(q) * R, g = level(c.env.ground(a.x, a.z)); steer(a, x, z, clamp(d * 0.85, s.walk * 0.75, Math.max(s.run * 1.25, a.mv * 1.15)), dt, 1.6); lift(a, Math.max(me.y + (high ? 1.5 : 3 + s.big * 0.6), g + 2), 7, g + 0.6, dt); a.air = Math.min(1, a.air + dt * 3); a.feet = a.effort = 0; a.flap = a.vy > 0.6 || a.sp > s.walk ? 1 : Math.sin(c.t * 0.7 + a.seed) > 0 ? 0.8 : 0.05;
  a.calm = a.mv < 1.5 && !high && d < 26 ? (a.calm || 0) + dt : 0; if (a.calm > 1.1) { for (let i = 0; i < 12; i++) { const w = c.rnd() * TAU, r = far * (0.9 + c.rnd() * 0.7), X = me.x + Math.cos(w) * r, Z = me.z + Math.sin(w) * r, o = c.env.ground(X, Z), kind = o.water > o.h ? 'water' : 'land'; if ((kind === 'land' || s.diet === 'fish') && firm(c, X, Z, s, kind)) { a.slot = [X, Z, kind]; a.T = 0; a.wing = 'come'; a.calm = 0; break; } } if (a.calm > 0) a.calm = -2; } return true;
}
// In a fight it goes for its foe on the wing.
export function swoop(c, a, s, x, z, v, dt) { const g = level(c.env.ground(a.x, a.z)); if (a.air === undefined) a.air = 1; a.wing = 'fly'; steer(a, x, z, v, dt, 2.6); lift(a, g + 0.5 + s.big * 0.15, 6, g + 0.2, dt); a.air = Math.min(1, a.air + dt * 4); a.flap = 1; a.feet = 0.6; a.effort = 0.5; }
