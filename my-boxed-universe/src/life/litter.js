// Beasts are born, grow up, live with their herd and die. Every one of them has a year of birth, a sex, and a year in which its
// time is over (a.life). The young stay with their mother, drink, play and grow; in autumn the males measure themselves against
// each other and court; in spring there are calves; the old lie down one day and do not get up. What happens here near the
// camera is counted by the herd: one less who has died, one more who is born (web.js, wilds.js).
import { SPECIES } from '../creatures/species.js';
import { clamp, lerp, smooth } from '../core/noise.js';
// Years somebody of this size may reach, and until it is as large as its parents. (A year is some four days long.)
export const spanOf = (s) => clamp(2 + 5.5 * Math.pow(s.big, 1.2), 3, 60);
export const grownAt = (s) => clamp(spanOf(s) * 0.1, 0.35, 3);
const LAST = 16, SMALL = 0.36, face = (dx, dz) => Math.atan2(-dx, dz); // LAST: seconds from lying down to the end; SMALL: how large a newborn is
// Who this is about: wild ones and their herds, no dragons, nobody's pets, no cattle.
export const mortal = (a) => !!a.life && !a.dead && !a.gone && !a.own && !a.pen;
// Someone who is there already, of any age; or one that has just been born. r: random numbers
export function begin(a, year, r, fresh = false) {
  const s = SPECIES[a.spec]; if (s.dragon) return a; const long = spanOf(s) * (0.3 + 0.8 * r()), slow = s.big > 0.8; let y = year; if (!fresh) { y = year - long * r(); if (slow) { /* large ones are born in spring */ const t = Math.floor(y) + 0.02 + 0.22 * r(); y = t > year ? t - 1 : t; } } let end = y + long; if (slow) end = Math.floor(end) + 0.55 + 0.4 * r(); /* and few are left behind by a summer */
  a.life = { y, end: end > year + 0.02 ? end : year + 0.05 + long * 0.5 * r(), dam: r() < 0.55 }; a.base = (0.9 + 0.17 * r()) * (a.life.dam ? 0.97 : 1.04); age(a, year); return a;
}
// How far it is from being grown: 1 on the day of its birth, 0 for all the rest of its life. Sets its size as well.
const sizeAt = (s, base, born, year) => { const k = clamp((year - born) / grownAt(s), 0, 1); return [1 - k, base * lerp(SMALL, 1, smooth(0, 1, k * 0.5 + 0.25 * k * (1 + k)))]; };
export function age(a, year) { [a.young, a.size] = sizeAt(SPECIES[a.spec], a.base, a.life.y, year); return a.young; }
// A tame one that was taken in as a calf: { size, born: the year, full: how large it will be }. Grows on with its new family.
export const calfOf = (a) => (a.life && a.young > 0 ? { born: Math.round(a.life.y * 1000) / 1000, full: Math.round(a.base * 100) / 100 } : {});
export function raise(p, year) { if (p.born === undefined) return p.size || 1; const [young, size] = sizeAt(SPECIES[p.s], p.full, p.born, year); p.size = Math.round(size * 100) / 100; if (young <= 0) { p.size = p.full; delete p.born; delete p.full; } return p.size; }
// Who can have young: a grown female with room at her side.
export function motherOf(list, a) { let best = null, m = 60; for (const b of list) { if (b === a || !b.life || b.herd !== a.herd || !b.life.dam || b.young > 0 || b.dead || b.gone) continue; const d = Math.hypot(b.x - a.x, b.z - a.z) + (b.calf && !b.calf.dead && !b.calf.gone && b.calf.young > 0 ? 25 : 0); if (d < m) { m = d; best = b; } } return best; }
const free = (a) => !(a.fear > 0) && !(a.hate > 0) && !a.prey && !a.dead && !a.gone && !a.v && !a.held && !(a.stun > 0) && !a.dying && !a.game, near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
// A beast of the land chooses what to do next. Returns true when it is something of these.
export function choose(c, a) {
  if (!a.life || a.pen) return false; const s = SPECIES[a.spec], r = c.rnd, dark = c.hour > 21 || c.hour < 5; if (s.realm !== 'land' || dark !== !!s.night) return false; a.brisk = 1;
  if (a.young > 0) {
    if (!a.mum || a.mum.dead || a.mum.gone || a.mum.herd !== a.herd) { a.mum = motherOf(c.list, a); if (a.mum) a.mum.calf = a; } const M = a.mum, q = r();
    if (q < 0.3) { /* off it goes, round and round, with another one if there is one */ const f = c.list.find((b) => b !== a && b.herd === a.herd && b.young > 0.15 && free(b) && near(a, b, 22)), o = r() * 6.283, d = 4 + s.big * 2.5; if (f) { f.brisk = 2.2; c._go(f, a.x + Math.cos(o) * d, a.z + Math.sin(o) * d, '', 0.3); f.brisk = 2.2; } a.brisk = 2.4; c._go(a, a.x + Math.cos(o + 0.5) * d, a.z + Math.sin(o + 0.5) * d, '', 0.2 + r()); return true; }
    if (!M) return false; const k = 0.3 + s.big * 0.42, side = r() < 0.5 ? 1 : -1, cx = Math.cos(M.yaw) * side, cz = Math.sin(M.yaw) * side, x = M.x + cx * k, z = M.z + cz * k; if (q < 0.62 && a.young > 0.35 && free(M) && M.sp < 0.3 && s.diet !== 'fish') { /* it drinks */ c._go(a, x, z, 'graze', 6 + r() * 5, face(-cx, -cz)); M.wait = Math.max(M.wait, 9); return true; } c._go(a, x + cx * s.big * 0.5, z + cz * s.big * 0.5, r() < 0.4 ? 'lie' : 'graze', 3 + r() * 5); return true;
  }
  const f = ((c.life.year % 1) + 1) % 1; if (f < 0.5 || f > 0.78 || a.life.dam || s.big < 0.5 || r() > 0.2) return false; const rival = r() < 0.45, b = c.list.find((e) => e !== a && e.herd === a.herd && e.life && e.young === 0 && e.life.dam === !rival && free(e) && near(a, e, 28)); if (!b) return false;
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, k = 0.35 + s.big * (rival ? 0.62 : 0.4); if (rival) { /* nobody is hurt; it is about who gives way */ const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; for (const [e, q] of [[a, -1], [b, 1]]) { c._go(e, x + dx / d * k * q, z + dz / d * k * q, 'roar', 9, face(-dx * q, -dz * q)); e.spar = 8; } return true; }
  c._go(a, b.x - dx / d * k, b.z - dz / d * k, 'graze', 6 + r() * 4, b.yaw); b.wait = Math.max(b.wait, 7); return true;
}
// Every frame, before anything else. Returns true when it is busy with dying.
export function live(c, a, dt) {
  if (!a.life) return false; const s = SPECIES[a.spec], year = c.life.year; if ((a.agedT = (a.agedT || 0) - dt) < 0) { a.agedT = 1.5 + c.rnd(); if (a.young > 0) age(a, year); a.awake = (a.awake || 0) + 1; if (!a.dying && year > a.life.end) { if (a.awake > 12 && free(a) && !a.water && s.realm === 'land') { a.dying = LAST; a.next = ''; } else if (a.awake <= 12) a.life.end = year + spanOf(s) * (0.04 + 0.3 * c.rnd()); /* it grew old while nobody was here: then it has some time left */ } }
  if (a.spar > 0) { if (!free(a)) a.spar = 0; else if (a.there) { a.spar -= dt; if (a.act === 'roar' && a.a > 1.7) { a.act = 'attack'; a.a = 0; } else if (a.act === 'attack' && a.a > 1.1 + 0.4 * a.seed % 0.5) { a.act = a.spar > 2.5 ? 'attack' : ''; a.a = 0; } if (a.spar <= 0) { a.act = ''; a.wait = 0.2; } } }
  if (!a.dying) return false; if (a.fear > 0 || a.hate > 0) { a.dying = LAST; return false; } a.dying -= dt; a.act = 'lie'; a.there = true; a.turnTo = null; c._stand(a, dt); if (a.dying <= 0) { const h = a.herd; a.old = true; c._die(a); if (h) { h.n = Math.max(0.4, h.n - 1); h.due = Math.min(6, (h.due || 0) + 1); /* in spring there will be a calf */ } c.life.web.fall(a.x, a.z, s.big ** 1.7); } return true;
}
// Once in a while for everybody at once: fear goes round in a herd, and a calf does not lose its mother.
export function rouse(list) { for (const a of list) { if (a.type !== 'b' || !a.herd || !(a.fear > 2) || a.dead) continue; const r = 14 + SPECIES[a.spec].big * 4; for (const b of list) if (b.herd === a.herd && b !== a && !(b.fear > 0) && !b.dead && !b.prey && !(b.hate > 0) && near(a, b, r)) { b.fear = a.fear * 0.75; b.fx = a.fx; b.fz = a.fz; } } }
// A pack hunts together, and all of them eat. prey: what one of them is after, or has brought down
export function share(list, a, prey) { for (const b of list) if (b !== a && b.herd === a.herd && b.type === 'b' && !b.dead && !(b.fear > 0) && !(b.hate > 0) && !b.pen && !b.own && b.young < 0.5 && b.meal !== undefined && b.prey !== prey && near(a, b, 60)) { b.prey = prey; b.clean = !!prey.dead; b.hush = a.hush; b.chase = prey.dead ? 18 : a.chase + 4; } }
// How much of its speed somebody has: calves and the very old are slower, and so is whoever is hurt.
export const pace = (a, year) => (!a.life ? 1 : a.young > 0 ? 1 - 0.32 * a.young : year > a.life.end - 0.6 ? 0.84 : 1) * (a.hp !== undefined && a.top && a.hp < a.top * 0.6 ? 0.85 : 1);
// How tempting somebody is beside the others at the same distance: the young, the old and the hurt are easier.
export const easy = (b, year, hurt) => (b.life ? (b.young > 0 ? 0.6 : year > b.life.end - 0.6 ? 0.7 : 1) : 1) * (hurt ? 0.7 : 1);
