// How a tame beast passes the time where it was told to wait. It does not sit there like a stone: it wanders about its
// place, eats what grows there, sniffs at the ground, stands and looks, yawns, sits and sleeps, and never goes far.
//   a.spree: { do: what, t: seconds left, x, z: where to }
import { clamp } from '../core/noise.js';
const TAU = Math.PI * 2, face = (dx, dz) => Math.atan2(-dx, dz);
// How far from its place it strays, in metres.
export const yardOf = (s) => clamp(3.2 + s.big * 1.1, 3.6, 13);
// What next, and for how long. was: what it did last, r: () => 0..1
export function pastime(s, hour, was, r) {
  const dark = hour > 21 || hour < 5.2, sleepy = s.night ? !dark : dark, W = sleepy ? { nap: 9, rest: 1.5, stand: 0.6, stroll: 0.7 } : { stroll: was === 'stroll' ? 0.4 : 3.2, eat: s.diet === 'plant' ? 3.4 : s.diet === 'both' ? 2 : 0, sniff: s.diet === 'plant' ? 0 : 1.4, stand: 1.8, rest: was === 'rest' || was === 'nap' ? 0.3 : 2.1, nap: was === 'nap' || was === 'rest' ? 0.2 : 1, yawn: was === 'rest' || was === 'nap' ? 1.2 : 0.4, pick: s.browse ? 1.6 : 0 }; W[was] = Math.min(W[was] || 0, sleepy ? 9 : 0.4);
  let sum = 0, k = 'stand'; for (const v of Object.values(W)) sum += v; let v = r() * sum; for (const [q, w] of Object.entries(W)) { v -= w; if (v <= 0) { k = q; break; } } const T = { stroll: [16, 0], eat: [5, 9], sniff: [2.5, 3], stand: [3, 7], rest: [12, 22], nap: [22, 40], yawn: [1.5, 0.3], pick: [6, 6] }[k]; return { do: k, t: T[0] + r() * T[1] };
}
// Which movement goes with it.
export const actOf = (k, sits) => ({ eat: 'graze', sniff: 'graze', rest: sits ? 'sit' : 'lie', nap: 'lie', yawn: 'yawn', pick: 'browse' })[k] || '';
// A dry, level spot around its place, or null. ground(x, z): { h, water }, shut(x, z): a wall
export function around(q, R, ground, shut, r, y) { for (let i = 0; i < 9; i++) { const w = r() * TAU, d = Math.sqrt(r()) * R, x = q.x + Math.cos(w) * d, z = q.z + Math.sin(w) * d, g = ground(x, z); if (g.water > g.h + 0.05 || (y !== undefined && Math.abs(g.h - y) > 0.8 + d * 0.45) || (shut && shut(x, z))) continue; return [x, z]; } return null; }
// One frame. F: fight.js, q: its place, s: its kind
export function linger(F, a, q, s, dt) {
  const c = F.c, R = yardOf(s), d = Math.hypot(q.x - a.x, q.z - a.z), r = c.rnd, still = () => { a.turnTo = a.turnTo === undefined ? null : a.turnTo; F._rest(a, dt); }; let p = a.spree;
  if (d > R + 2.5) { /* something has driven it away */ a.spree = null; a.act = ''; if ((a.lost = (a.lost || 0) + dt) > 8 + d / Math.max(0.8, s.walk) * 1.6) { a.x = q.x; a.z = q.z; a.hx = 1e9; a.fade = 0; a.lost = 0; } else F._home(a, q, d, s, dt); return true; } a.lost = 0;
  if (!p || (p.t -= dt) <= 0) {
    p = a.spree = p ? pastime(s, c.hour, p.do, r) : { do: 'rest', t: 9 + r() * 9 }; /* first it does as it was told */ a.idle = 0; a.route = null; a.turnTo = null; if (p.do === 'stroll' || p.do === 'pick') { const m = c.ways.around(q.x, q.z), y = c.env.ground(q.x, q.z).h, T = p.do === 'pick' ? c.env.trees(q.x, q.z, R + 2) : []; let to = null; if (T.length) { const t = T[Math.floor(r() * T.length)], w = Math.atan2(a.z - t[1], a.x - t[0]), e = 0.6 + s.big * 0.42; to = [t[0] + Math.cos(w) * e, t[1] + Math.sin(w) * e]; p.tree = t; } else if (p.do === 'pick') p.do = 'stand'; if (!to) to = around(q, R, c.env.ground, m && ((x, z) => m.shut(x, z)), r, y); if (to && p.do !== 'stand') { p.x = to[0]; p.z = to[1]; } else { p.do = 'stand'; p.t = 3 + r() * 5; } }
  }
  if (p.x !== undefined) { const e = Math.hypot(p.x - a.x, p.z - a.z); if (e > 0.4 + s.big * 0.22 && (p.way = (p.way || 0) + dt) < 15) { a.act = ''; const g = c._guide(a, p.x, p.z), [x, z] = g || [p.x, p.z]; F._move(a, x, z, s.walk * 0.85, dt); return true; } if (p.do === 'stroll') { p.t = 0; still(); return true; } if (p.tree) a.turnTo = face(p.tree[0] - a.x, p.tree[1] - a.z); }
  a.idle = (a.idle || 0) + dt; if (p.do === 'stand') { const me = F.me; /* it looks at whoever comes, or at something else */ if (me && !me.cave && Math.hypot(me.x - a.x, me.z - a.z) < 9) a.turnTo = face(me.x - a.x, me.z - a.z); else if (!p.eye) { p.eye = 1; a.turnTo = a.yaw + (r() - 0.5) * 2.4; } } still(); const was = a.act; a.act = a.idle < 0.5 ? '' : actOf(p.do, a.sits); if (a.act !== was) a.a = 0; return true;
}
