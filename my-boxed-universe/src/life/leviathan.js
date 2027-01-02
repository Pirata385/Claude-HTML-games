// A sea serpent near the camera. All of the water is its own, from the bed to the surface and into the caves below: it goes
// its rounds, lies at the surface with its head raised, hunts what swims, and sleeps in its den. It knows nothing of the land
// except that prey stands there. What it does in the world while nobody looks is in brood.js, its breath in breath.js.
import { SPECIES } from '../creatures/species.js';
import { clamp } from '../core/noise.js';
import { bottomed } from '../creatures/dragons.js';
import { eats } from './web.js';
import { lairOf } from './brood.js';
import { rangeOf } from './breath.js';
const face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), TAU = Math.PI * 2;
export const AWASH = 0.38, SHOAL = 2.2; // how much of its height is under water at the surface; water it does not go into of its own will
export const seaborne = (s) => !!s.dragon && s.realm === 'sea';
// How high its belly may be at most and at least over this ground.
export const band = (g, s, k = 1) => { const top = g.water - s.big * AWASH * k, low = g.h + 0.25; return [Math.min(low, top), top]; };
// In the water or ashore, with a little patience at the edge. d: how deep the water is.
export const wetted = (a, d, k = 1) => (a.wet = a.wet ? (d > 0.9 * k ? 1 : 0) : d > 1.5 * k ? 1 : 0);
// The beat of the body, so that a change of speed never makes it jump.
export const beat = (a, dt) => { a.beat = (a.beat === undefined ? a.seed * 3 : a.beat) + dt * (0.9 + 2.6 * clamp(a.sp / 9, 0, 1)); };
// Towards a point in the water with wide turns, around land and shallows. Returns the metres still to go.
export function glide(c, a, s, x, y, z, v, dt, tight = 1) {
  const k = a.size || 1, w = c.life.w, H = w.edge - 6, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz) || 1e-6, need = Math.max(SHOAL, s.big * 0.8 * k); let want = face(dx / d, dz / d);
  if ((a.probe = (a.probe || 0) - dt) < 0) { a.probe = 0.25; c._bearing(a, want, 5 + Math.min(16, a.sp * 1.1), (X, Z) => { if (!w.wrap && (Math.abs(X) > H || Math.abs(Z) > H)) return 50; const g = c.env.ground(X, Z); return Math.max(0, need - (g.water - g.h)); }); } if (a.block) want = a.steer === null ? a.yaw + 1.2 : a.steer;
  const q = wrap(want - a.yaw), rate = (0.55 + 6 / (s.long + 2)) * tight, t = clamp(q * 1.5, -rate, rate); a.yaw += t * dt; a.turn = clamp(t / rate, -1, 1); a.roll = (a.roll || 0) + (clamp(-t * 0.5, -0.5, 0.5) - (a.roll || 0)) * Math.min(1, dt * 2.5); a.sp += (v * (1 - 0.45 * Math.min(1, Math.abs(q))) * (a.block && a.steer === null ? 0.3 : 1) - a.sp) * Math.min(1, dt * 1.1);
  const m = a.sp * dt, X = a.x - Math.sin(a.yaw) * m, Z = a.z + Math.cos(a.yaw) * m, g = c.env.ground(X, Z); if (g.water - g.h > 1.1 * k && (w.wrap || (Math.abs(X) < H && Math.abs(Z) < H))) { a.x = X; a.z = Z; } else a.sp *= Math.exp(-dt * 6);
  const n = c.env.ground(a.x - Math.sin(a.yaw) * a.sp * 0.8, a.z + Math.cos(a.yaw) * a.sp * 0.8), [lo, hi] = band(c.env.ground(a.x, a.z), s, k), [next] = band(n, s, k), Y = clamp(Math.max(y, next + 0.6), lo, hi), vy = clamp((Y - a.y) * 1.1, -2 - a.sp * 0.6, 2 + a.sp * 0.6); a.vy = (a.vy || 0) + (vy - (a.vy || 0)) * Math.min(1, dt * 2.4); a.y = clamp(a.y + a.vy * dt, lo, hi); a.pitch = clamp(-a.vy / Math.max(4, a.sp) * 0.9, -0.7, 0.7); a.wet = 1; a.run = 0; a.a += dt; beat(a, dt); a.ph = (a.ph + dt * 0.3) % 1; return Math.hypot(d, 0);
}
// It stays where it is, at height y, and only turns its head or itself.
export function hover(c, a, s, y, dt, yaw = null) { const [lo, hi] = band(c.env.ground(a.x, a.z), s, a.size || 1), q = yaw === null ? 0 : clamp(wrap(yaw - a.yaw) * 1.2, -0.9, 0.9); a.sp += (0 - a.sp) * Math.min(1, dt * 1.6); a.yaw += q * dt; a.turn = clamp(q, -1, 1); a.roll = (a.roll || 0) * Math.exp(-dt * 2); const m = a.sp * dt, X = a.x - Math.sin(a.yaw) * m, Z = a.z + Math.cos(a.yaw) * m, g = c.env.ground(X, Z); if (g.water - g.h > SHOAL) { a.x = X; a.z = Z; } a.vy = (a.vy || 0) + (clamp((y - a.y) * 0.9, -2.2, 2.2) - (a.vy || 0)) * Math.min(1, dt * 2); a.y = clamp(a.y + a.vy * dt, lo, hi); a.pitch = clamp(-a.vy * 0.12, -0.3, 0.3); a.wet = 1; a.a += dt; beat(a, dt); }
// Through a cave, from one point of its way to the next: there is no bed and no surface to keep to. True once it is through.
function thread(a, s, way, v, dt) {
  const p = way[a.leg = a.leg || 0]; if (!p) return true; const dx = p[0] - a.x, dy = p[1] - a.y, dz = p[2] - a.z, d = Math.hypot(dx, dy, dz) || 1e-6; if (d < 1.2 + a.sp * 0.12) { a.leg++; return a.leg >= way.length; } const q = wrap(face(dx, dz) - a.yaw); a.sp += (Math.min(v, d * 1.5 + 1) * (1 - 0.6 * Math.min(1, Math.abs(q))) - a.sp) * Math.min(1, dt * 1.4); if (Math.hypot(dx, dz) > 0.6) a.yaw += clamp(q * 2, -1.5, 1.5) * dt; a.turn = clamp(q, -1, 1); const m = Math.min(d, a.sp * dt); a.x += dx / d * m; a.y += dy / d * m; a.z += dz / d * m; a.pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz) + 0.5), -0.7, 0.7); a.roll = 0; a.vy = 0; a.wet = 1; a.a += dt; beat(a, dt); return false;
}
// The den of this one, if it has a cave for it: the way in, point by point, and where it sleeps.
export const caveOf = (l, h) => { const D = l.w.deep; if (!D || !h || !D.grotto) return null; const L = lairOf(l, h); return D.grotto(L[0], L[1], 60); };
// Is somebody in there with it? Rock keeps everybody else out of sight and out of reach.
export const inside = (c, a, t) => !!a.den && !!c.life.w.pool && c.life.w.pool(t.x, (t.y || 0) + 0.6, t.z) !== null;
const asleep = (hour) => hour > 21 || hour < 5;
// A body that has only just been made: at night, and now and then by day, it is found asleep in its den.
function wake(c, a) { a.plan = 'round'; a.left = 1 + Math.floor(c.rnd() * 3); a.goal = null; a.T = 0; const K = caveOf(c.life, a.herd); if (a.born || !K || c.rnd() > (asleep(c.hour) ? 0.9 : 0.4)) { a.born = 1; return; } a.born = 1; const p = K.way[K.way.length - 1], q = K.way[K.way.length - 2], me = c.fight && c.fight.me; if (me && Math.hypot(me.x - p[0], me.z - p[2]) < 22 && Math.abs(me.y - p[1]) < 12) return; a.den = K; [a.x, a.y, a.z] = p; a.yaw = face(q[0] - p[0], q[2] - p[2]); a.sp = 0; a.plan = 'rest'; a.act = 'lie'; a.l = 1; a.T = c.rnd() * 30; }
function quarry(c, a, s) { let best = null, m = 95; for (const b of c.list) { if (b === a || b.type !== 'b' || b.dead || b.gone || b.v || b.held || b.pet || b.role || SPECIES[b.spec].realm !== 'sea' || SPECIES[b.spec].dragon || !eats(s, SPECIES[b.spec])) continue; const g = c.env.ground(b.x, b.z); if (g.water - g.h < SHOAL) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < m) { m = d; best = b; } } return best; }
const mouthAt = (a, s) => { const k = a.size || 1, f = s.front * k; return [a.x - Math.sin(a.yaw) * f, a.y + s.head * 0.55 * k, a.z + Math.cos(a.yaw) * f]; };
// A point of its rounds: [x, z, share of the depth]. Not far from the lair, where the water is deep enough.
function round(c, a, s) { const L = a.herd ? lairOf(c.life, a.herd) : [a.x, a.z], w = c.life.w, H = w.inner - 16; for (let i = 0; i < 12; i++) { const q = c.rnd() * TAU, r = 35 + c.rnd() * 150, x = L[0] + Math.cos(q) * r, z = L[1] + Math.sin(q) * r; if (!w.wrap && (Math.abs(x) > H || Math.abs(z) > H)) continue; const g = c.env.ground(x, z); if (g.water - g.h > Math.max(SHOAL, s.big)) return [x, z, c.rnd()]; } return [L[0], L[1], 0.5]; }
// ---- a life in peace
export function drift(c, a, s, dt) {
  const h = a.herd; a.fear = 0; if (a.hp !== undefined && a.hp < c.fight.health(a)) a.hp += dt * c.fight.health(a) * 0.004; if (h && !h.wild) { h.x = a.x; h.z = a.z; } if (a.snack === undefined) a.snack = 30 + c.rnd() * 90; a.snack -= dt;
  if (!a.plan || !PLANS[a.plan]) wake(c, a); if (a.den && a.plan !== 'rest' && a.plan !== 'enter' && a.plan !== 'leave') next(a, 'leave'); return PLANS[a.plan](c, a, s, dt);
}
const next = (a, plan, T = 0) => { a.plan = plan; a.T = T; a.goal = null; a.leg = 0; a.act = ''; return true; };
const PLANS = {
  // From one place to the next, now deep, now high.
  round(c, a, s, dt) { if (a.snack < 0) { const p = quarry(c, a, s); if (p) { a.quarry = p; return next(a, 'hunt'); } a.snack = 20; } if (!a.goal) { a.goal = round(c, a, s); a.T = 0; } const [x, z, u] = a.goal, [lo, hi] = band(c.env.ground(a.x, a.z), s, a.size), d = glide(c, a, s, x, lo + (hi - lo) * u, z, s.walk * (a.brisk || 1), dt); if (d < 9 || (a.T += dt) > 40) { a.goal = null; if (--a.left <= 0) { const dark = asleep(c.hour); return next(a, dark ? 'home' : c.rnd() < 0.6 ? 'bask' : 'home', 0); } } return true; },
  // At the surface with its head high, looking around.
  bask(c, a, s, dt) { a.T += dt; hover(c, a, s, 1e9, dt); a.watch = false; if (a.T > 6 && a.act !== 'roar' && c.rnd() < dt * 0.012) { a.act = 'roar'; a.a = 0; } if (a.act === 'roar' && a.a > 1.6) a.act = ''; if (a.T > 26 + a.seed * 4) { a.left = 2 + Math.floor(c.rnd() * 3); return next(a, 'round'); } return true; },
  // To the den, into the cave if it has one, and there it sleeps.
  home(c, a, s, dt) { const L = lairOf(c.life, a.herd), K = caveOf(c.life, a.herd), g = c.env.ground(L[0], L[1]), x = K ? K.way[0][0] : L[0], z = K ? K.way[0][2] : L[1], y = K ? K.way[0][1] : g.h + 0.4, d = glide(c, a, s, x, d3(a, x, z) < 30 ? y : y + 4, z, s.walk, dt, 1.3); if (d < 7 && Math.abs(a.y - y) < 4) return next(a, K ? 'enter' : 'rest'); if ((a.T += dt) > 90) return next(a, 'rest'); return true; },
  enter(c, a, s, dt) { const K = caveOf(c.life, a.herd); if (!K) return next(a, 'round'); a.den = K; if (thread(a, s, K.way, s.walk * 0.8, dt) || (a.T += dt) > 60) { a.T = 0; a.plan = 'rest'; } return true; },
  rest(c, a, s, dt) { a.T += dt; a.sp += (0 - a.sp) * Math.min(1, dt); a.turn = 0; a.pitch = (a.pitch || 0) * Math.exp(-dt); a.roll = (a.roll || 0) * Math.exp(-dt); a.wet = 1; a.a += dt; a.act = 'lie'; beat(a, dt * 0.3); if (!a.den) hover(c, a, s, -1e9, dt); const dark = asleep(c.hour); if (a.T > (dark ? 150 : 45 + a.seed * 6)) { a.act = ''; a.left = 2 + Math.floor(c.rnd() * 4); return next(a, a.den ? 'leave' : 'round'); } return true; },
  leave(c, a, s, dt) { const K = a.den; if (!K || thread(a, s, K.out, s.walk, dt) || (a.T += dt) > 60) { a.den = null; a.hx = 1e9; return next(a, 'round'); } return true; },
  hunt(c, a, s, dt) { const b = a.quarry; if (!b || b.gone || b.v || (a.T += dt) > 32) { a.snack = 60 + c.rnd() * 90; a.left = 1; return next(a, 'round'); } const d = glide(c, a, s, b.x, b.y - 0.4, b.z, b.dead ? s.walk * 1.4 : s.run, dt, 1.7), m = mouthAt(a, s), e = Math.hypot(b.x - m[0], b.y - m[1], b.z - m[2]); if (!b.dead && d < 30) { b.fear = Math.max(b.fear, 2); b.fx = a.x; b.fz = a.z; } if (e < 2 + SPECIES[b.spec].big * 0.4 || (b.dead && d < s.front + 1)) { if (!b.dead) { a.act = 'attack'; a.a = 0; c._die(b); if (b.herd) { if (b.herd.wild) c.life.lose(b); else b.herd.n = Math.max(0.6, b.herd.n - 1); } } if (a.herd) a.herd.f = 1; a.snack = 110 + c.rnd() * 160; a.left = 1; a.T = 0; a.plan = 'round'; a.goal = null; } if (a.act === 'attack' && a.a > 0.8) a.act = ''; return true; },
};
const d3 = (a, x, z) => Math.hypot(x - a.x, z - a.z);
// ---- war. It circles, comes in with its mouth open and turns away again; from a distance, and at whoever stands on a shore
// or on a deck, it spits. Somebody out of reach for long is forgotten. Returns true: it has nothing to do with feet.
export function surge(F, a, t, dt, inhale) {
  const c = F.c, s = SPECIES[a.spec], k = a.size || 1, g = c.env.ground(t.x, t.z), ty = t.y || 0, dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz), deep = g.water - g.h, open = deep > SHOAL && ty < g.water + 2.5, R = rangeOf(a), off = Math.abs(wrap(face(dx, dz) - a.yaw)); a.pause = Math.max(0, (a.pause || 0) - dt); if (a.den) return besieged(F, a, t, dt, inhale, off, d, R); if (!PLANS[a.plan]) a.plan = 'round';
  if (a.act === 'attack' && a.a > 0.8) a.act = ''; const m = mouthAt(a, s), e = Math.hypot(t.x - m[0], (ty + 0.6 - m[1]) * 0.8, t.z - m[2]); if (e < 2.1 * k + (t === F.me ? t.wide || 0 : t.type === 'b' ? SPECIES[t.spec].big * 0.4 : 0) && !(a.pause > 0)) { a.pause = 1.5; a.act = 'attack'; a.a = 0; F._land(a, t); const q = a.yaw + (c.rnd() < 0.5 ? 1 : -1) * (0.5 + c.rnd() * 0.7); a.out = [a.x - Math.sin(q) * 26, a.z + Math.cos(q) * 26]; a.T = 0; }
  if (!(a.cool > 0) && off < 0.6 && d < R * 0.85 && d > s.front * k + 2 && (!open || c.rnd() < dt * 0.5)) { inhale(a, t, 0.5); if (!open) a.cool += 1; return true; }
  if (!open) { /* it comes as near as the water lets it, with its head out */ a.bored = (a.bored || 0) + dt; if (a.bored > 24 && a.role !== 'pet') { a.hate = 0; a.foe = null; a.bored = 0; a.quiet = 25; a.left = 1; next(a, 'round'); return true; } if (d > R * 0.7 && !(a.block && a.steer === null)) glide(c, a, s, t.x, 1e9, t.z, s.run * 0.7, dt, 1.4); else hover(c, a, s, 1e9, dt, face(dx, dz)); return true; } a.bored = 0;
  if (a.out) { const r = glide(c, a, s, a.out[0], ty + (a.seed % 2 > 1 ? 1.5 : -2), a.out[1], s.run * 0.8, dt, 1.4); if (r < 8 || (a.T += dt) > 3.2) a.out = null; return true; } glide(c, a, s, t.x, ty + 0.6 - s.head * 0.35 * k, t.z, s.run * (off < 0.5 ? 1 : 0.55), dt, 2.1); return true;
}
// In its own cave it does not run about: it rears up over its coils, turns with whoever came in, bites and breathes. When
// they are gone it waits a little and goes out to look for them.
function besieged(F, a, t, dt, inhale, off, d, R) {
  const c = F.c, s = SPECIES[a.spec], k = a.size || 1, want = face(t.x - a.x, t.z - a.z); a.wet = 1; a.a += dt; beat(a, dt); if (a.act === 'lie' || (a.act === 'attack' && a.a > 0.8)) a.act = ''; if (!inside(c, a, t)) { a.lost = (a.lost || 0) + dt; if (a.lost < 3) return true; if (thread(a, s, a.den.out, s.run * 0.7, dt)) { a.den = null; a.lost = 0; a.leg = 0; } return true; } a.lost = 0; a.leg = 0; if (a.plan !== 'rest') a.plan = 'rest'; a.T = 0; const q = clamp(wrap(want - a.yaw) * 2, -1.5, 1.5); a.yaw += q * dt; a.turn = clamp(q, -1, 1); a.pitch = 0; a.roll = 0;
  const m = mouthAt(a, s), e = Math.hypot(t.x - m[0], ((t.y || 0) + 0.6 - m[1]) * 0.6, t.z - m[2]); if (e < 3.2 * k && !(a.pause > 0)) { a.pause = 1.7; a.act = 'attack'; a.a = 0; F._land(a, t); } else if (!(a.cool > 0) && off < 0.5 && d < R) inhale(a, t, 0.7); else if (d > s.front * k + 1) { const f = Math.min(d, s.walk * 0.5 * dt), X = a.x + (t.x - a.x) / d * f, Z = a.z + (t.z - a.z) / d * f, P = c.life.w.pool(X, a.y + 0.6, Z); if (P && Math.hypot(X - a.den.way[a.den.way.length - 1][0], Z - a.den.way[a.den.way.length - 1][2]) < 5) { a.x = X; a.z = Z; } } return true;
}
// A tame one goes along as long as there is water; where there is none it waits at the edge of it.
export function follow(F, a, dt) { const c = F.c, s = SPECIES[a.spec], me = F.me; if (!me || (a.stay && !a.post)) { hover(c, a, s, a.y, dt); return true; } const d = Math.hypot(me.x - a.x, me.z - a.z), g = c.env.ground(me.x, me.z), swims = g.water - g.h > SHOAL; if (d > 180 && swims) { a.x = me.x - 30; a.z = me.z; a.y = Math.min(me.y, g.water - 2); a.fade = 0; } const q = c.t * 0.25 + a.seed, r = 7 + s.long * 0.45; if (d < r * 1.6 && !swims) hover(c, a, s, 1e9, dt, face(me.x - a.x, me.z - a.z)); else glide(c, a, s, swims ? me.x + Math.cos(q) * r : me.x, swims ? me.y - 0.5 : 1e9, swims ? me.z + Math.sin(q) * r : me.z, clamp(d * 0.6, s.walk, s.run * 1.25), dt, 1.5); return true; }
// ---- a basilisk with water in its blood. It breathes down there and has the weight for it: it walks on the bottom of lakes
// and bays as others walk in a wood, and comes out again to lie in the sun.
export { bottomed };
const WADE = 75, SINK = [1.6, 14];
// It looks for water not far from where it lives, and takes a walk in it. False when there is none: then it lives like the others.
export function wade(c, a, s) {
  const r = c.rnd, h = a.home; if (r() < 0.25) return false; for (let i = 0; i < 9; i++) { const q = r() * TAU, d = 8 + r() * WADE, x = (i & 1 ? a.x : h.x) + Math.cos(q) * d, z = (i & 1 ? a.z : h.z) + Math.sin(q) * d, H = c.life.w.edge - 8; if (Math.abs(x) > H || Math.abs(z) > H) continue; const g = c.env.ground(x, z), deep = g.water - g.h; if (deep < SINK[0] || deep > SINK[1]) continue; c._go(a, x, z, r() < 0.5 ? 'lie' : '', 6 + r() * 16); return true; } return false;
}
