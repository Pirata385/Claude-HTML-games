// What a mortal can sit in and steer: cars on their wheels, a plane in the air. Works on the hero that is in it (h) and on
// the thing itself (b = h.boat). Like the hero, b.yaw 0 looks towards -z; b.pitch is how far the nose is up, b.lean the
// way it tips over to the side. Knows nothing about drawing.
import { clamp } from '../core/noise.js';
import { gapTo } from '../build/foot.js';
const G = 22, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), soft = (k, dt) => 1 - Math.exp(-dt * k);
export const LIFT = 19; // m/s a plane needs to leave the ground
// The ground under a point: rock, boards or, for planes, water.
function under(h, x, z, y, up, wet) { const f = h.floor(x, z, y + up, y - 1.6); if (Number.isNaN(f)) return NaN; if (!wet) return f; const s = h.w.sample(x, z, 1); return s.water > s.h && s.water > y - 1.6 && !(f > s.water) ? s.water : f; }
// What the front runs into at a point: a wall of rock, a house, a trunk. Returns its id, true for rock, or null.
function wall(h, x, z, y) { if (h.solid(x, y + 1, z) > 0) return true; for (const o of h.env.near ? h.env.near(h.x, h.z) : []) if (!(o.top < y + 0.45) && !(o.low > y + 1.3) && gapTo(o, x, z).d < 0.12) return o.id === undefined ? true : o.id; return null; }
// Lays the thing on the ground as the ground lies.
function settle(h, b, dt, wet) {
  const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), l = b.long * 0.7, w = b.wide * 0.8, at = (u, v) => { const f = under(h, b.x - sy * v + cy * u, b.z - cy * v - sy * u, b.y, 1.5, wet); return f === null || Number.isNaN(f) ? b.y : f; }, F = at(0, l), B = at(0, -l), L = at(-w, 0), R = at(w, 0), k = soft(10, dt); b.pitch += (Math.atan2(F - B, 2 * l) - b.pitch) * k; b.lean += (Math.atan2(R - L, 2 * w) - b.lean) * k; return Math.max((F + B) / 2, (L + R) / 2);
}
function put(h, b, dt, vy = 0) { h.vx = (b.x - h.x) / dt; h.vz = (b.z - h.z) / dt; h.vy = vy; h.x = b.x; h.y = b.y; h.z = b.z; h.speed = Math.abs(b.v); h.ground = !b.air; h.wet = false; }
// The trunks that something heavy goes over instead of into. Their ids are two numbers with a line between them (rider.js).
const trunk = (id) => typeof id === 'string' && /^-?[\d.]+\|-?[\d.]+$/.test(id);
// One moment on wheels. top: how fast it may go here.
function roll(h, b, dt, ev, wet) {
  const n = Math.max(1, Math.ceil(Math.abs(b.v) * dt / 0.45)), k = dt / n, dir = Math.sign(b.v) || 1, lim = h.w.edge - b.long - 1; for (let e = 0; e < n; e++) {
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), x = b.x - sy * b.v * k, z = b.z - cy * b.v * k; let hit = null; for (const u of [0, -b.wide * 0.8, b.wide * 0.8]) { const X = x - sy * dir * b.long + cy * u, Z = z - cy * dir * b.long - sy * u; hit = wall(h, X, Z, b.y); if (b.heavy && trunk(hit)) { if (!(b.fell || (b.fell = new Set())).has(hit)) { b.fell.add(hit); if (b.fell.size > 40) b.fell.clear(); ev.push({ k: 'crush', id: hit }); b.v *= 0.9; } hit = null; } if (hit !== null) break; }
    if (hit === null) { const f = under(h, x, z, b.y, 1.1, wet); if (Number.isNaN(f) || (f !== null && f - b.y > 0.62)) hit = true; else { const s = h.w.sample(x, z, 1); if (!wet && s.water > s.h && s.water > (f === null ? b.y - 1.6 : f) + 0.55 && b.y < s.water + 1) { if (Math.abs(b.v) > 2) ev.push({ k: 'shore', v: Math.abs(b.v) }); b.v *= -0.2; return; } b.x = x; b.z = z; if (Math.abs(x) > lim || Math.abs(z) > lim) { b.x = clamp(x, -lim, lim); b.z = clamp(z, -lim, lim); b.v = 0; return; }
      if (f === null) { b.fall = (b.fall || 0) + G * k; b.y -= b.fall * k; b.off = true; } else if (b.off && b.y - f > 0.05 && b.fall < 60) { b.fall += G * k; b.y = Math.max(f, b.y - b.fall * k); if (b.y === f) down(b, ev); } else { if (b.off) down(b, ev); b.y = f; } } }
    if (hit !== null) { const v = Math.abs(b.v); if (v > 2.5) ev.push({ k: 'ram', v, id: hit === true ? null : hit, x: b.x - sy * dir * b.long, z: b.z - cy * dir * b.long }); b.v *= v > 2.5 ? -0.22 : 0; if (v <= 2.5) b.v = -dir * 0.6; return; }
  }
}
function down(b, ev) { if (b.fall > 7) { ev.push({ k: 'ram', v: b.fall, fall: true }); b.v *= 0.6; } b.fall = 0; b.off = false; }
export function drive(h, dt, i, ev) {
  const b = h.boat, top = b.top * (i.run ? 1 : 0.68) * (b.grip || 1), v = b.v, want = i.mz > 0 ? top * i.mz : i.mz < 0 ? (v > 1 ? 0 : i.mz * 6.5) : 0, brake = v * want < 0 || (i.mz < 0 && v > 1); b.wheel += (i.mx - b.wheel) * soft(7, dt);
  if (!b.off) { b.v += (want - v) * soft(brake ? 2.4 : Math.abs(i.mz) < 0.05 ? 0.42 : v > want ? 0.7 : 0.62, dt); if (!i.mz && Math.abs(b.v) < 0.25) b.v = 0; b.v -= 7 * Math.sin(b.pitch) * dt * (Math.abs(b.v) > 0.5 || Math.abs(b.pitch) > 0.45 ? 1 : 0) * (b.tracks ? 0.35 : 1); b.yaw -= b.tracks ? b.wheel * (b.v < -0.5 ? -1 : 1) * 1.05 * dt : b.wheel * b.v / (4.4 + Math.abs(b.v) * 0.48) * dt; /* one track forward, one back */ }
  roll(h, b, dt, ev, false); if (!b.off) { const y = settle(h, b, dt, false); if (Math.abs(y - b.y) < 0.5) b.y += (y - b.y) * soft(18, dt); } put(h, b, dt, -(b.fall || 0));
}
export function pilot(h, dt, i, ev) {
  const b = h.boat; b.gas = clamp((b.gas === undefined ? 0 : b.gas) + i.mz * dt * 0.7, 0, 1); const boost = i.run && b.gas > 0.5 ? 1.25 : 1;
  if (!b.air) { const want = b.gas * 34; b.v += (want - b.v) * soft(want > b.v ? 0.55 : i.mz < 0 ? 1.1 : 0.35, dt); if (b.gas < 0.02 && b.v < 0.4) b.v = 0; const turn = i.mx * 1 + clamp(-wrap(i.yaw - b.yaw) * 1.6, -1, 1) * (b.v > 2 ? 0.8 : 0); b.wheel += (clamp(turn, -1, 1) - b.wheel) * soft(6, dt); b.yaw -= b.wheel * b.v / (7 + b.v * 0.9) * dt; roll(h, b, dt, ev, true); if (!b.off) { const y = settle(h, b, dt, true); if (Math.abs(y - b.y) < 0.6) b.y += (y - b.y) * soft(14, dt); } if (b.v > LIFT && (i.pitch > 0.04 || b.v > 31)) { b.air = true; b.fall = 0; b.off = false; b.y += 0.12; b.pitch = Math.max(b.pitch, 0.06); } put(h, b, dt); return; }
  const d = wrap(i.yaw - b.yaw), w = clamp(d * 1.5, -0.95, 0.95) * clamp(b.v / 26, 0.5, 1), up = b.y > h.ceiling - 12 ? Math.min(i.pitch, -0.05) : i.pitch, stall = clamp((17 - b.v) / 6, 0, 1), P = clamp(up, -0.95, 0.72) * (1 - stall) - 0.55 * stall; const G0 = h.w.sample(b.x, b.z, 1), alt = b.y - Math.max(G0.h, G0.water); b.yaw += w * dt; /* close to the ground the wings stay level */ b.lean += (w * 0.95 * clamp(alt / 9, 0.08, 1) - b.lean) * soft(alt < 6 ? 5 : 3.2, dt); b.pitch += clamp((P - b.pitch) * 2.4, -1.1, 1.1) * dt;
  const want = b.top * (0.36 + 0.64 * b.gas) * boost; b.v += (want - b.v) * soft(0.5, dt); b.v = clamp(b.v - 13 * Math.sin(b.pitch) * dt, 6, b.top * 1.5); const cp = Math.cos(b.pitch), vy = Math.sin(b.pitch) * b.v - Math.max(0, 19 - b.v) * 0.55, n = Math.max(1, Math.ceil(b.v * dt / 0.7)), k = dt / n, lim = h.w.edge - 4;
  for (let e = 0; e < n; e++) {
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw); let x = b.x - sy * cp * b.v * k, z = b.z - cy * cp * b.v * k; const y = Math.min(b.y + vy * k, h.ceiling); if (Math.abs(x) > lim || Math.abs(z) > lim) { x = clamp(x, -lim, lim); z = clamp(z, -lim, lim); b.yaw += dt * 1.6 / n; }
    let hit = null; for (const [u, v, q] of [[0, b.long, 0.9], [b.wide * 0.8, 0, 1.3], [-b.wide * 0.8, 0, 1.3]]) { const c = Math.cos(b.lean), X = x - sy * v + cy * u * c, Z = z - cy * v - sy * u * c, Y = y + v * Math.sin(b.pitch) + u * Math.sin(b.lean) + q - 1; if (h.solid(X, Y + 1, Z) > 0) { hit = true; break; } for (const o of h.env.near ? h.env.near(b.x, b.z) : []) if (o.top > Y + 0.3 && o.low < Y + 1 && gapTo(o, X, Z).d < 0.1) { hit = o.id === undefined ? true : o.id; break; } if (hit !== null) break; }
    const f = under(h, x, z, y, 1.4, true), low = f !== null && !Number.isNaN(f) && y <= f + 0.06; if (Number.isNaN(f) || (hit !== null && !(low && b.pitch > -0.2)) || (low && (-vy > 6.5 || b.pitch < -0.32 || Math.abs(b.lean) > 0.7))) { const v = Math.max(b.v * (hit !== null || Number.isNaN(f) ? 0.9 : 0.45), -vy * 1.4); b.air = false; b.v = 0; b.gas = 0; b.fall = 0; b.lean *= 0.4; b.y = f !== null && !Number.isNaN(f) ? Math.max(f, b.y) : b.y; b.off = true; ev.push({ k: 'ram', v, wreck: true, id: hit === true ? null : hit, x: b.x - sy * b.long, z: b.z - cy * b.long }); break; }
    b.x = x; b.z = z; b.y = y; if (low) { b.y = f; b.air = false; b.fall = 0; b.off = false; b.lean = 0; ev.push({ k: 'touch', v: b.v }); break; }
  }
  put(h, b, dt, vy);
}
