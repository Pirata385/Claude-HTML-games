// Flight on feathers, for the Harpins. Wings that beat take whoever they carry where they look, and cost breath. Wings that are
// only held out cost next to nothing: one glides, a little lower with every second, or swaps speed for height and back. Wings
// that are drawn in are a fall with a direction, up to 380 kilometres an hour; and before the ground comes they open by themselves.
import { clamp, lerp, smooth } from '../core/noise.js';
export const HOLD = 11, SOAR = 18.5; // below this one has to beat the wings; what a level glide settles at
const G = 22, SINK = 0.12, STOOP = 42; // how steep a level glide goes down, and how hard a dive pulls
const draw = (p) => smooth(0.42, 0.95, p); // how far the wings are drawn in, by how steeply one looks down (sine)
// One frame of it. h: the hero, i: what is asked for, f, r: ahead and right on the ground (unit vectors). Sets the speed of the body and
// h.how: '' hanging in the air, 'flap', 'glide' or 'dive'. h.prey: [x, y, z] of what is dived at, or null: then the wings open when it is over.
export function feathers(h, dt, i, f, r) {
  const cp = Math.cos(i.pitch), sp = Math.sin(i.pitch), top = h.maxSpeed, dives = Math.max(top, (h.star.dives || top) * h.laden), tired = !!h.spent; let v = Math.hypot(h.vx, h.vy, h.vz), X = f[0] * cp * i.mz + r[0] * i.mx, Y = sp * i.mz + i.up, Z = f[1] * cp * i.mz + r[1] * i.mx; const l = Math.hypot(X, Y, Z), ask = l > 0.05, flat = Math.hypot(X, Z), beat = i.run && ask && !tired; if (ask) { X /= l; Y /= l; Z /= l; } if (h.prey && ask) { /* the last bit of the way finds itself */ const x = h.prey[0] - h.x, y = h.prey[1] - h.y, z = h.prey[2] - h.z, d = Math.hypot(x, y, z) || 1, k = 1 - smooth(25, 70, d); if (k > 0 && x * X + y * Y + z * Z > d * 0.9) { X += (x / d - X) * k; Y += (y / d - Y) * k; Z += (z / d - Z) * k; const m = Math.hypot(X, Y, Z); X /= m; Y /= m; Z /= m; if (d < 45) { h.vx = X * v; h.vy = Y * v; h.vz = Z * v; } } }
  let most = 1; if (ask && v > 13 && !(i.up < 0)) { /* whoever still looks at the grass when it is there is carried along above it */ most = sinks(h, v, X, Math.min(Y, -0.1), Z) / v; if (-Y > most) { const m = Math.hypot(X, Z), c = Math.sqrt(1 - most * most); if (m > 0.02) { X *= c / m; Z *= c / m; } else { X = f[0] * c; Z = f[1] * c; } Y = -most; } }
  const steer = (x, y, z, want, hold) => { const k = 1 - Math.exp(-dt * hold); h.vx += (x * want - h.vx) * k; h.vy += (y * want - h.vy) * k; h.vz += (z * want - h.vz) * k; const q = Math.hypot(h.vx, h.vy, h.vz); if (q > 1e-6 && (q < want || want > 13)) { /* the way turns bit by bit, the speed is what it is */ const g = Math.min(want / q, 1 + dt * (v > 20 ? 14 : 4)); h.vx *= g; h.vy *= g; h.vz *= g; } }, hold = clamp(150 / Math.max(v, 20), 1.7, 6), steep = ask ? draw(-Y) : 0;
  h.aim = null; if (beat || (ask && Y < -0.3 && flat > 0.02)) h.aim = [X, Y, Z];
  if (steep > 0.02 && ask && i.mz > 0) { // down, with the wings drawn in as far as one looks down
    const end = lerp(Math.max(SOAR, beat ? top : 0), dives * 1.03, steep), pull = STOOP * -Y * steep + (beat ? 10 : 0), q = v + (pull * (1 - (v / Math.max(end, 1)) ** 2)) * dt; h.how = steep > 0.35 ? 'dive' : 'glide'; steer(X, Y, Z, clamp(q, 6, dives), hold);
  } else if (beat) { // where one looks, as fast as the wings can
    const want = v > top ? Math.max(top, v - (v - top) * 0.35 * dt) : Math.min(top, Math.max(v, 12) + (14 + v * 0.5) * dt); h.how = 'flap'; steer(X, Y, Z, want - Math.max(0, Y) * 9 * dt, hold);
  } else if (ask && flat > 0.1 && !(i.up > 0)) { // held out: down a little, or up as long as there is speed for it
    const slow = v < HOLD, up = Math.min(Y, slow ? (tired ? -0.25 : 0.25) : 0.75); if (slow && !tired) { h.how = 'flap'; const m = Math.hypot(X, Z) || 1, c = Math.sqrt(1 - up * up); steer(X / m * c, up, Z / m * c, Math.min(HOLD + 1.5, v + 14 * dt), 5); }
    else { const y = Math.max(-most, up - SINK * (0.75 + 1.6 * clamp((SOAR - v) / (SOAR - HOLD), 0, 1) * (up > -0.05 ? 1 : 0))), m = Math.hypot(X, Z) || 1, c = Math.sqrt(Math.max(0.05, 1 - y * y)), drag = G * SINK * Math.pow(v / SOAR, v > SOAR ? 0.9 : 2), q = Math.max(6, v + (-y * G - drag) * dt); h.how = 'glide'; steer(X / m * c, y, Z / m * c, q, hold); }
  } else if (tired) { /* nothing left to beat them with: a slow way down */ h.how = 'glide'; const k = Math.exp(-dt * 0.5); h.vx *= k; h.vz *= k; h.vy += (-3.2 - h.vy) * (1 - Math.exp(-dt * 2)); }
  else { // up, down, or nowhere: beating on the spot
    h.how = i.up || v > 6 ? 'flap' : ''; const want = i.up > 0 ? Math.min(10, top) : i.up < 0 ? 11 : 0; if (want) steer(X * 0.7, Y, Z * 0.7, want, 3); else { const k = Math.exp(-dt * (v > 25 ? 0.9 : 1.7)); h.vx *= k; h.vz *= k; h.vy *= Math.exp(-dt * 3.2); }
  }
  open(h, dt, i);
}
// How fast one may go down, so that there is still time to open the wings: they turn a fall round in a curve.
const TURN = 105, LOW = 1.5;
function sinks(h, v, X, Y, Z) { if (h.prey) return 1e9; let clear = 1e9; for (const t of [0, 0.25, 0.5]) { const x = h.x + X * v * t, z = h.z + Z * v * t, s = h.w.sample(x, z, 1); clear = Math.min(clear, h.y - Math.max(s.h, s.water) - LOW); } return clear > 0 ? Math.sqrt(2 * TURN * clear) * Math.min(1, 0.35 + clear * 0.2) : 0; }
// The ground comes nearer than is good: what was going down goes ahead instead, and most of the speed is kept.
function open(h, dt, i) {
  const v = Math.hypot(h.vx, h.vy, h.vz); if (!(h.vy < (v > 24 ? -2 : -9)) || i.up < 0) return; const most = sinks(h, v, h.vx / v, h.vy / v, h.vz / v); if (-h.vy <= most) return;
  const k = 1 - Math.exp(-dt * 30), y = h.vy + (-most - h.vy) * k, flat = Math.sqrt(Math.max(1, (v * (1 - 0.25 * dt)) ** 2 - y * y)), m = Math.hypot(h.vx, h.vz), x = m > 0.5 ? h.vx / m : -Math.sin(i.yaw), z = m > 0.5 ? h.vz / m : -Math.cos(i.yaw); h.vx = x * flat; h.vz = z * flat; h.vy = y; h.opened = h.t;
}
