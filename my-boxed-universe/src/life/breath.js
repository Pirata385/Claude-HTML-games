// What comes out of a dragon's mouth: eight kinds, one for each element. A breath is a cone (or a line) from the mouth; a few
// times a second it takes hold of everybody inside. How it looks and what it sets on fire is up to the outside (env.breath).
import { SPECIES } from '../creatures/species.js';
import { AFFINITY, ELS } from './elements.js';
import { beads } from './beads.js';
import { clamp } from '../core/noise.js';
const face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// dmg: share of a bite over a whole breath. far: of the usual reach. wide: how it opens. push: metres a second. hold: seconds
// rooted to the spot. blind: seconds dazed. drain: share of the harm that heals the dragon. leap: metres it jumps on to others.
export const BREATHS = {
  gale: { dmg: 0.5, far: 1.15, wide: 0.26, push: 15 }, flood: { dmg: 0.8, far: 1, wide: 0.16, push: 8 }, thorns: { dmg: 0.85, far: 0.95, wide: 0.2, hold: 1.7 }, gravel: { dmg: 1.1, far: 0.95, wide: 0.22, push: 4 }, fire: { dmg: 1.2, far: 1, wide: 0.22, burn: true }, beam: { dmg: 1.25, far: 1.7, wide: 0.03, blind: 3 }, dark: { dmg: 1, far: 1, wide: 0.24, drain: 0.5 }, arc: { dmg: 1.25, far: 1.2, wide: 0.06, leap: 9, hold: 0.5 },
};
export const LAST = 1.3, TICK = 0.2; // seconds a breath lasts, and between two bites of it
export const breathOf = (a) => BREATHS[AFFINITY[ELS.includes(a.el) ? a.el : 'fire'].breath];
export const rangeOf = (a) => (7 + SPECIES[a.spec].long * 0.95 * (a.size || 1)) * breathOf(a).far;
// The first mouth. The figure tells where it really is while it is drawn; otherwise it is reckoned from the body at rest.
export function mouthOf(a) { if (a.snouts && a.snouts.length && a.snoutT > 0) return a.snouts[0]; const s = SPECIES[a.spec], k = a.size || 1, f = s.front * k * (a.air > 0.5 ? 1.1 : 1); return [a.x - Math.sin(a.yaw) * f, a.y + (a.air > 0.5 ? Math.min(s.head, s.head * 0.7) : s.head * 0.9) * k, a.z + Math.cos(a.yaw) * f]; }
const tall = (b) => (b.type === 'b' ? SPECIES[b.spec].big * 0.5 * (b.size || 1) : b.kid ? 0.6 : 1), thick = (b) => (b.type === 'b' ? SPECIES[b.spec].big * 0.35 : 0.35), kin = (a, b) => !!a.az && a.town !== undefined && a.town === b.town && a.foe !== b /* a guard's breath spares the town */, friend = (b) => !!(b.pet || b.role === 'friend' || b.role === 'pet' || b.role === 'home');
// Where it goes: from the mouth to the mark, but never far to the side of where the head points. { o, d, far, end }
export function aimOf(c, a) {
  const o = mouthOf(a), far = rangeOf(a), sea = SPECIES[a.spec].realm === 'sea'; let d = a.aim; if (!d) { const m = a.mark; if (!m) return null; const y = (m.y || 0) + (m === c.fight.me ? 1.1 : m.type ? tall(m) : 0.6); d = [m.x - o[0], y - o[1], m.z - o[2]]; } const flat = Math.hypot(d[0], d[2]) || 1e-6, q = clamp(wrap(face(d[0], d[2]) - a.yaw), -0.75, 0.75), up = clamp(Math.atan2(d[1], flat), -1.25, 0.95), yaw = a.yaw + q, k = Math.cos(up), v = [-Math.sin(yaw) * k, Math.sin(up), Math.cos(yaw) * k]; let L = far, end = false; for (let t = 1.5; t < far; t += 1.5) { const g = c.env.ground(o[0] + v[0] * t, o[2] + v[2] * t); if ((sea || o[1] < g.water - 0.4 ? g.h : Math.max(g.h, g.water)) > o[1] + v[1] * t + 0.3) /* who lives in the water also spits under it */ { L = t; end = true; break; } } return { o, d: v, far: L, end };
}
// One moment of it. a.blow counts down; a.mark is who it is meant for, or a.aim the way it goes.
export function breathe(c, a, dt) {
  const J = aimOf(c, a), k = breathOf(a), F = c.fight, first = !(a.puff > 0); a.puff = (a.puff || 0) + dt; a.blow -= dt; if (!J || a.blow <= 0) { a.blow = 0; a.puff = 0; a.tick = 0; a.jet = null; return; } a.jet = J; J.leaps = null; if (c.env.breath) c.env.breath(a, J, dt, first); if ((a.tick = (a.tick || 0) - dt) > 0) return; a.tick += TICK; const { o, d } = J, dmg = F.bite(a) * k.dmg * TICK / LAST, mine = friend(a), hits = [];
  const inside = (x, y, z, r) => { const v = [x - o[0], y - o[1], z - o[2]], t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; if (t < -0.6 || t > J.far + r) return false; return Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t) < 0.5 + k.wide * Math.max(0, t) + r; };
  for (const b of c.list) if (b !== a && !b.dead && !b.gone && !b.held && !b.hide && !(mine && friend(b)) && !kin(a, b) && (b.type === 'b' && SPECIES[b.spec].front ? beads(b).some((g) => inside(g.x, (g.y0 + g.y1) / 2, g.z, g.r)) : inside(b.x, b.y + tall(b), b.z, thick(b)))) hits.push(b); if (k.leap && hits.length) { const from = hits[0], n = c.list.filter((b) => b !== a && !hits.includes(b) && !b.dead && !b.gone && !b.held && !b.hide && !(mine && friend(b)) && !kin(a, b) && Math.hypot(b.x - from.x, b.z - from.z) < k.leap).slice(0, 3); J.leaps = n.map((b) => [from, b]); for (const b of n) hurt(c, a, b, dmg * 0.6, k); }
  for (const b of hits) hurt(c, a, b, dmg, k); const me = F.me; if (me && !mine && !(a.az && a.foe) && !me.cave && inside(me.x, me.y + 1, me.z, 0.35) && F.onBite) F.onBite(a, dmg, a.el);
}
function hurt(c, a, b, dmg, k) {
  if (b === a.quarry || b === a.prey) dmg *= 4; /* it knows how to bring down a meal */ const r = c.fight.strike(b, dmg, a, { ...(k.push ? { push: k.push } : {}), ...(k.hold ? { stun: k.hold } : {}) }); if (k.burn && !b.kid && r.dealt) b.ablaze = Math.max(b.ablaze || 0, r.dead ? 8 : 2.6); if (r.dead) { if (b === a.prey) { a.clean = true; a.chase = 18; } a.toll = (a.toll || 0) + (b.type === 'p' ? 1 : 0); if (!b.role && c.life) c.life.lose(b); return; } if (b.kid || !r.dealt) return; if (k.drain) a.hp = Math.min(c.fight.health(a), (a.hp === undefined ? c.fight.health(a) : a.hp) + r.dealt * k.drain); if (k.blind && b.type === 'p') { b.daze = Math.max(b.daze || 0, k.blind); } if (k.burn && b.type === 'b' && !SPECIES[b.spec].dragon) { b.fear = Math.max(b.fear, 4); b.fx = a.x; b.fz = a.z; }
}
