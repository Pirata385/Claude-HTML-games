// Somebody who waits far from every town: a tent, a fire, and the land around it. By day one sits at the fire, looks for wood and
// herbs, walks about and looks at the sky, by night one lies before the tent. Under the ground there is only the sitting.
//   a.camp: { x, z, y, cave, tent: [x, z, yaw], fire: [x, z] }, a.spree: { do, t: seconds left, x, z: where }
const TAU = Math.PI * 2, face = (dx, dz) => Math.atan2(-dx, dz);
export const WIDE = 15; // metres one strays from the fire
// A dry, open and level place for a camp near x, z. w: the world. Returns a.camp, or null where there is only water.
export function campAt(w, x, z, yaw = 0) {
  const dry = (X, Z) => { const s = w.sample(X, Z, 1); return s.h > s.water + 0.25 && !w.open(X, Z); }; let best = null, top = 1e9;
  for (let r = 0; r <= 90; r += r < 12 ? 3 : 9) { const n = r ? 8 : 1; for (let i = 0; i < n; i++) { const q = yaw + i / n * TAU, X = x + Math.cos(q) * r, Z = z + Math.sin(q) * r; if (!dry(X, Z)) continue; const y = w.sample(X, Z, 1).h; let steep = 0; for (const [a, b] of [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) steep = Math.max(steep, dry(X + a, Z + b) ? Math.abs(w.sample(X + a, Z + b, 1).h - y) : 3); const v = r * 0.25 + steep * 4; if (v < top) { top = v; best = [X, Z, y]; } } if (best && top < 6 + r * 0.1) break; }
  if (!best) return null; const [X, Z, y] = best, s = Math.sin(yaw), c = Math.cos(yaw); return { x: X, z: Z, y, cave: false, fire: [X + s * 1.5, Z - c * 1.5], tent: [X - s * 2.2, Z + c * 2.2, Math.atan2(s, -c)] };
}
// What next: { do, t, x, z }. was: what was done last
export function pastime(K, hour, was, r) {
  const night = hour > 21.4 || hour < 5.4, by = (q, d) => { const w = r() * TAU; return [q[0] + Math.cos(w) * d, q[1] + Math.sin(w) * d]; }; if (night) { const s = Math.sin(K.tent[2]), c = Math.cos(K.tent[2]); return { do: 'sleep', t: 30 + r() * 30, x: K.tent[0] + s * 1.5, z: K.tent[1] + c * 1.5 }; }
  const W = { sit: was === 'sit' ? 0.4 : hour > 18 ? 5 : 2.4, gather: 2, stroll: was === 'stroll' ? 0.6 : 2.2, look: 1, hammer: 0.5 }, sum = Object.values(W).reduce((a, b) => a + b, 0); let v = r() * sum, k = 'sit'; for (const [q, w] of Object.entries(W)) { v -= w; if (v <= 0) { k = q; break; } }
  const [x, z] = k === 'sit' ? by(K.fire, 1.5) : k === 'hammer' ? by(K.tent, 1.9) : by([K.x, K.z], 4 + r() * (WIDE - 4)); return { do: k, t: { sit: 14, gather: 5, stroll: 1.5, look: 6, hammer: 7 }[k] + r() * 8, x, z };
}
// One frame. F: fight.js
export function camp(F, a, dt) {
  const c = F.c, K = a.camp, me = F.me; a.a += dt; a.fighting = false; if (a.act === 'sword' || a.act === 'stab') a.act = ''; if (K.cave) { a.cave = true; const near = me && Math.hypot(me.x - a.x, me.z - a.z) < 5; a.turnTo = near ? face(me.x - a.x, me.z - a.z) : null; const act = near ? '' : 'sit'; if (a.act !== act) { a.act = act; a.a = 0; } F._rest(a, dt); return; }
  if (a.heed > 0) { /* spoken to */ a.heed -= dt; if (a.act !== 'talk') { a.act = 'talk'; a.a = 0; } if (me) a.turnTo = face(me.x - a.x, me.z - a.z); F._rest(a, dt); return; }
  let p = a.spree; if (!p || (p.t -= p.there ? dt : 0) <= 0) { p = a.spree = pastime(K, c.hour, p ? p.do : '', c.rnd); const g = c.env.ground(p.x, p.z); if (g.water > g.h - 0.1 || Math.abs(g.h - K.y) > 7) { p.x = K.x; p.z = K.z; } a.route = null; a.turnTo = null; if (a.act) { a.act = ''; a.a = 0; } }
  const d = Math.hypot(p.x - a.x, p.z - a.z); if (!p.there) { if (d > 0.5 && (p.way = (p.way || 0) + dt) < 30) { a.act = ''; const g = c._guide(a, p.x, p.z), [x, z] = g || [p.x, p.z]; c._walk(a, x, z, 1.2, dt); return; } p.there = true; a.a = 0; a.turnTo = p.do === 'sit' ? face(K.fire[0] - a.x, K.fire[1] - a.z) : p.do === 'sleep' ? K.tent[2] : p.do === 'hammer' ? face(K.tent[0] - a.x, K.tent[1] - a.z) : null; }
  a.act = p.do === 'stroll' || p.do === 'look' ? '' : p.do; F._rest(a, dt);
}
