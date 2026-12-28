// Azhurans and wild dragons who use the arts of their element in a fight. What an art does stands in arts.js; here is who
// knows which, when it is worth it, and the moment of warning before it comes.
import { ARTS, TREES, READY, depthOf, powerOf } from '../mortal/elements.js';
import { ELS } from './elements.js';
import { SPECIES } from '../creatures/species.js';
import { mouthOf } from './breath.js';
import { clamp } from '../core/noise.js';
export const WARN = 0.55; // seconds between the first glow in the hand and the blow
// How near and how far it is worth while. hurt: only below this share of health. Those that are missing are for the player.
export const USE = { gust: [0, 11], airblades: [3, 28], waterjet: [0, 14], healingrain: [0, 40, 0.65], freeze: [0, 9], thorns: [0, 22], roots: [2, 20], regrowth: [0, 40, 0.55], stonethrow: [0, 32], rockwall: [6, 26, 0.6], stoneskin: [0, 14, 0.75], firestream: [0, 9], fireball: [5, 34], flamedash: [4, 13], flash: [0, 10], lightlance: [3, 42], shadowstep: [0, 15], lifedrain: [0, 11], arc: [0, 15], chargedbody: [0, 10], plasmaorb: [3, 20],
  vacuum: [4, 28], cyclone: [6, 40], whirlpool: [3, 24], greatwave: [2, 34], spores: [5, 26], livingforest: [2, 22], fissure: [3, 20], firewall: [3, 17], eruption: [5, 38], sanctuary: [0, 40, 0.5], sunfall: [6, 50], grasp: [0, 11], eclipse: [4, 34, 0.8], magnet: [2, 14], nova: [0, 12] };
const AFOOT = new Set(['flamedash', 'shadowstep', 'rockwall']); // not for a body of ten metres
const FIGHTS = new Set(['guard', 'soldier', 'archer', 'captain', 'noble', 'ruler', 'chosen', 'priest']), face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bloodOf = (a) => (a.az && a.who && a.who.blood) || null;
export function knows(a) { if (a.arts) return a.arts; if (a.kid || a.job === 'child') return []; const b = bloodOf(a); if (!b) return a.type === 'b' && SPECIES[a.spec].dragon && ELS.includes(a.el) ? TREES[a.el].slice(0, READY).filter((k) => USE[k] && !AFOOT.has(k)).slice(0, 2) : []; const n = Math.min(READY, depthOf(b.horns), a.age < 20 ? 1 : FIGHTS.has(a.job) || b.horns >= 8 || b.horns === 1 ? READY : 1); return b.els.flatMap((e) => TREES[e].slice(0, n)).filter((k) => USE[k]); }
export const forceOf = (a) => { const b = bloodOf(a); return b ? (0.3 + 0.38 * powerOf(b.horns)) * (a.pure ? 1.25 : 1) : 0.9 * Math.sqrt(a.size || 1); };
const height = (t) => (t.type === 'b' ? SPECIES[t.spec].big * 0.55 * (t.size || 1) : 1.1);
function caller(F, a, t, id) {
  const c = F.c, me = t === F.me, aim = { v: null, t: -1 }, hero = me ? { hero: true, x: t.x, y: t.y, z: t.z, wide: t.wide, tall: t.tall } : t, k = (a.town || a.unit || {}).k; return {
    me: false, a, pure: !!a.pure, id, el: ARTS[id].el, k: forceOf(a), big: a.type === 'b' ? 1.6 * (a.size || 1) : 1, mark: { x: t.x, y: (t.y || 0) + (me ? 0.1 : 0), z: t.z, b: hero }, gone: () => a.dead || a.gone || a.stun > 0 || !!a.v,
    // A stream follows whoever runs from it, but not at once.
    at: () => { const o = a.type === 'b' ? mouthOf(a) : [a.x - Math.sin(a.yaw) * 0.5, a.y + 1.35, a.z + Math.cos(a.yaw) * 0.5], T = me ? F.me || t : t, v = [T.x - o[0], (T.y || 0) + (me ? 1.1 : height(T)) - o[1], T.z - o[2]], l = Math.hypot(...v) || 1, d = v.map((q) => q / l); if (!aim.v) aim.v = d; else if (c.t !== aim.t) { const q = Math.min(1, (c.t - aim.t) * 2.2), u = aim.v.map((e, i) => e + (d[i] - e) * q), m = Math.hypot(...u) || 1; aim.v = u.map((e) => e / m); } aim.t = c.t; return { o, d: aim.v, feet: [a.x, a.y, a.z] }; },
    spare: (b) => { if (b.hero) return !me && !(a.hate > 0 && !a.foe); if (b === a.foe || b === t) return false; if (b.role === 'home') return true; if (a.role) return a.role === b.role || !!b.role; if (!bloodOf(a)) return !!(a.herd && b.herd === a.herd); return !b.role && (b.town || b.unit || {}).k === k; },
    hit: (b, d, o) => { const r = F.strike(b, d, a, o); if (r.dead && !b.role && c.life) c.life.lose(b); return r; }, heal: (n) => { const top = F.health(a); if (a.hp !== undefined) a.hp = Math.min(top, a.hp + n * top / 100); }, lift() {}, state: (s, secs) => { if (s === 'stone') a.stone = secs * 0.6; else if (s === 'charge') a.charge = secs; },
    dash: (d, v, secs) => { a.dash = [d[0] * v, d[2] * v, secs]; }, jump: (x, y, z) => { a.x = x; a.y = y; a.z = z; a.hx = 1e9; a.route = null; a.yaw = face(t.x - x, t.z - z); },
  };
}
// Once a frame for whoever fights. Returns true while somebody stands there and gathers strength.
export function conjure(F, a, t, dt) {
  const c = F.c, W = c.arts; if (a.stone > 0) a.stone -= dt; if (a.charge > 0) a.charge -= dt; if (a.dash) { const q = a.dash; a.x += q[0] * dt; a.z += q[1] * dt; a.yaw = face(q[0], q[1]); a.sp = 6; if ((q[2] -= dt) <= 0) a.dash = null; c._floor(a, dt); return true; } if (!W || a.role === 'pet' || a.decoy || a.flinch > 0 || a.gasp > 0 || a.blow > 0) return false; const beast = a.type === 'b', d = Math.hypot(t.x - a.x, t.z - a.z);
  if (a.spell) { const s = a.spell; s.t += dt; if (W.e.fx && c.rnd() < dt * 40) { const o = beast ? mouthOf(a) : [a.x - Math.sin(a.yaw) * 0.55, a.y + 1.5, a.z + Math.cos(a.yaw) * 0.55]; W.e.fx.emit('light', o[0], o[1], o[2], 1, { spread: 0.2, scale: beast ? 1.6 : 0.9, life: 0.25, col: s.c }); } a.turnTo = face(t.x - a.x, t.z - a.z); if (!beast) { a.act = 'point'; a.a += dt; F._rest(a, dt); a.turnTo = face(t.x - a.x, t.z - a.z); } if (s.t < WARN) return !beast; a.spell = null; a.warned = s.t; a.art = c.t + 5 + c.rnd() * 6 - (bloodOf(a) && bloodOf(a).horns === 1 ? 2 : 0); if (Math.abs(wrap(face(t.x - a.x, t.z - a.z) - a.yaw)) < 1.2) W.cast(s.id, caller(F, a, t, s.id)); a.act = ''; a.pause = Math.max(a.pause || 0, 0.5); return !beast; }
  if (a.art === undefined) a.art = c.t + 1 + c.rnd() * 3; if (c.t < a.art || c.t < (c.artT || 0) || a.wind > 0) return false; const share = a.hp === undefined ? 1 : a.hp / F.health(a), can = knows(a).filter((k) => { const u = USE[k]; return d >= u[0] && d <= u[1] && (!u[2] || share < u[2]) && !(k === 'stoneskin' && a.stone > 0) && !(k === 'chargedbody' && a.charge > 0) && !(beast && AFOOT.has(k)); }); if (!can.length) { a.art = c.t + 0.7; return false; }
  const mend = can.filter((k) => USE[k][2]), id = mend.length && c.rnd() < 0.6 ? mend[Math.floor(c.rnd() * mend.length)] : can[Math.floor(c.rnd() * can.length)]; c.artT = c.t + 0.6; a.spell = { id, t: 0, c: null }; a.spell.c = COL[ARTS[id].el]; if (!beast) a.a = 0; return !beast;
}
const COL = { air: [226, 242, 248], water: [120, 200, 250], plant: [140, 214, 96], earth: [214, 170, 120], fire: [255, 160, 60], light: [255, 240, 180], shadow: [170, 110, 250], plasma: [240, 140, 255] };
// Whoever strikes one that is charged.
export function spark(F, a, by) { if (!(a.charge > 0) || !by || !F.c.arts) return; const W = F.c.arts, b = by === F.me ? { hero: true, x: by.x, y: by.y, z: by.z } : by; if (Math.hypot(b.x - a.x, b.z - a.z) > 4.5) return; W._zap([a.x, a.y + 1.1, a.z], W._mid(b), 0.05, 0.16); W._hurt(caller(F, a, by, 'chargedbody'), b, ARTS.chargedbody.dmg * clamp(forceOf(a), 0.4, 2), { stun: 0.6 }); }
