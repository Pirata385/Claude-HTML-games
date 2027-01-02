// The Azhurans near the camera. In the human form they live like any villager, and those with wings use them: over the
// roofs, up to a ledge. Then there is the other form. Guards go round as dragons, porters fetch timber as one, children
// play as young ones, and whoever is attacked fights as one. While it lasts the agent is a beast of its dragon's kind for
// everybody else (type 'b'), with its person kept (who, town, az); it always ends as a person again, and dies as one.
import { hash2 } from '../core/rng.js';
import { SPECIES } from '../creatures/species.js';
import { BODIES } from '../creatures/dragons.js';
import { RACES } from './races.js';
import { bloodOf, bloodWith, jobOf } from './azhuran.js';
import { seated } from './court.js';
import { personName } from './names.js';
import { Rng, hashInt } from '../core/rng.js';
import { rise, fly, perch } from './wyrm.js';
import { K, look } from '../build/kinds.js';
import { scaleOf } from '../build/foot.js';
import { humanAge, looksAged, slotLife } from './ages.js';
const TAU = Math.PI * 2, face = (dx, dz) => Math.atan2(-dx, dz), R = RACES.azhuran;
export const PLAIN = { ...R, soar: 0 }, WINGED = { ...R, soar: R.wings * 0.75 }; // on foot, and over the roofs
export const starOf = (blood) => (blood.wings ? WINGED : PLAIN);
const SPAN = 74, ADULT = 0.62, YOUNG = 0.26; // years a slot is held; how large a townsman's dragon is beside a wild one
// Who lives in slot i of a town of theirs.
export function hornWho(c, t, i) {
  const l = c.life, k = l.realm(t.k), s = i < 18 ? seated(l, t).get(i) || null : null;
  if (s && s[0].b) { const p = s[0], age = Math.max(0, Math.floor(l.year - p.born)), job = s[1] === 'ruler' || s[1] === 'regent' ? 'ruler' : age < 14 ? 'child' : s[1] === 'chosen' ? 'chosen' : 'noble'; return { cul: t.cul, name: p.name, sex: p.sex, age: Math.max(1, age), job, roll: p.roll, blood: p.b, seat: s[1], ...(s[2] ? { house: s[2] } : {}), ...(p.el ? { el: p.el } : {}) }; }
  const { turn: turnNo, age } = slotLife(t, i, l.year, SPAN), roll = hash2(t.seed, i, turnNo + 50), sex = hash2(t.seed + 1, i, turnNo) < 0.5 ? 0 : 1, blood = bloodOf(roll, l.year - age >= (l.opt.sea === undefined ? Infinity : l.opt.sea)), job = age < 14 ? 'child' : humanAge(age, t.cul) > 64 ? 'elder' : jobOf(blood, hash2(t.seed + 2, i, turnNo), k ? k.era : 0); return { cul: t.cul, name: personName(t.cul, new Rng((roll * 1e9) | 0)), sex, age: Math.max(1, Math.floor(age)), job: job === 'fisher' && !(t.plan && t.plan.dock) ? 'gatherer' : job === 'captain' ? 'guard' : job, roll, blood };
}
// Somebody of an army or on the way to a new home.
export const marchBlood = (id, i, job) => { const r = new Rng(hashInt(id, i, 313)), h = job === 'captain' ? 8 + r.int(3) : job === 'soldier' || job === 'archer' ? 5 + r.int(3) : 0; if (!h) return bloodOf(r.next()); let b = bloodWith(h, r); if (i % 6 === 3) for (let n = 0; n < 40 && !(SPECIES[b.body].wings && b.body !== 'hydra'); n++) b = bloodWith(h, r); /* those who fly ahead */ return b; };
// ---- from one form into the other
export const formed = (a) => !!a.az && a.type === 'b';
// Somebody to talk to, in whichever shape: no beast that one feeds, tames or skins.
export const somebody = (a) => a.type === 'p' || (formed(a) && !!a.who);
const count = (c) => c.list.reduce((n, a) => n + (formed(a) && !a.gone ? 1 : 0), 0);
// Is there room, and may one more be drawn? sure: in a fight nobody counts.
export function mayTurn(c, a, sure = false) { if (!a.az || a.type !== 'p' || a.dead || a.gone || a.held || a.v || a.stun > 0 || a.cave || a.role === 'home' || a.hide || c.within) return false; if (BODIES[a.who.blood.body].water) return false; /* what would a serpent do on dry land? */ if (count(c) >= (c.wyrmMost === undefined ? 4 : c.wyrmMost) + (sure ? 1 : 0)) return false; const s = SPECIES[a.who.blood.body], r = s.front * (a.kid ? YOUNG : ADULT) * 0.7, m = c.ways.around(a.x, a.z); if (m) for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; if (m.shut(a.x + Math.cos(q) * r, a.z + Math.sin(q) * r)) return false; } return true; }
export function turn(c, a, on) {
  if (!a.az || on === (a.type === 'b')) return; const F = c.fight, share = a.hp === undefined ? 1 : a.hp / F.health(a), B = a.who.blood; a.top = undefined; const seen = c.env.turned && !a.unseen && !a.dead && !a.v && !a.held && !(a.stun > 0); a.was = seen && !on ? { type: 'b', spec: a.spec, coat: a.coat, el: a.el, size: a.size, skin: a.skin, tint: a.tint, lay: a.lay } : null; a.shift = seen ? (on ? 0 : 1) : undefined; a.toward = on ? 1 : -1; /* the change itself takes a while where somebody can see it */ if (on) { a.type = 'b'; a.spec = B.body; a.coat = B.coat; a.el = B.els[0]; a.pure = B.horns === 1 && !a.kid ? 1 : 0; /* the chosen are their element */ a.size = (a.kid ? YOUNG : ADULT) * (0.94 + 0.12 * B.hue); a.tint = undefined; a.air = 0; a.up = false; a.roll = 0; a.pitch = undefined; a.cool = 1.2; a.meal = 1e9; a.orbit = 0; a.fighting = false; a.load = false; a.carry = false; a.aloft = 0; } else { a.type = 'p'; a.pure = 0; a.up = false; a.air = 0; a.gasp = a.blow = 0; a.jet = null; a.plan = undefined; a.form = null; a.over = false; a.wind = 0; a.dk = null; a.spec = undefined; a.pitch = undefined; a.roll = 0; a.slope = 0; a.act = ''; }
  if (share < 1) a.hp = Math.max(1, share * F.health(a)); else a.hp = undefined; a.doll = null; a.rise = null; a.route = null; a.hx = 1e9; a.there = false; if (c.env.turned) c.env.turned(a, on);
}
// Before anything else each frame: whoever is struck down in the other form is a person again.
export function settle(c, a) { if (a.type === 'b' && (a.dead || a.v || a.held || a.stun > 0)) { const v = a.v, d = a.dead; turn(c, a, false); a.v = v; a.dead = d; if (d) a.act = 'dead'; else if (v || a.held) a.act = 'fall'; } }
// Attacked: those who can fight do it with teeth.
export function rouse(c, a) { if (a.type !== 'p' || a.kid || a.tried > c.t || looksAged(a) > 62) return; a.tried = c.t + 6; const b = a.who.blood, will = a.job === 'guard' || a.job === 'soldier' || a.job === 'captain' ? 0.85 : a.job === 'archer' ? 0.3 : b.horns >= 5 || b.horns === 1 ? 0.7 : 0.35; if (c.rnd() < will && mayTurn(c, a, true)) turn(c, a, true); }
// ---- a plan for the next while. True when it was made; the rest of the day is that of any villager.
const roofs = (t) => { const l = []; for (const b of t.b) { if (!(b.p >= 1)) continue; const [k] = look(b, 'azhur', 0.5), s = scaleOf(b, t.seed), at = { [K.ZHOLD]: [3.05, 3.0, 0], [K.ZMANOR]: [3.5, 3.2, -0.7], [K.ZPRISM]: [8.55, 2.3, 0], [K.ZROOST]: [5.2, 3.6, 0], [K.ZPALACE]: [4.75, 5.6, 0] }[k]; if (at) l.push([b, at[0] * s, at[1] * s, at[2] * s, k === K.ZPRISM || k === K.ZROOST]); } return l; };
export function plan(c, a) {
  const t = a.town, r = c.rnd, h = c.hour, B = a.who.blood, late = (hash2(t.seed, a.i, 7) - 0.5) * 1.4, night = h + late > 21.2 || h + late < 5.3; a.perch = 0; a.form = null; if (c.life.units.some((u) => u.state === 'siege' && u.to === t.id)) return false; if (night && a.job !== 'guard') return false;
  if (a.job === 'guard' && r() < 0.42 && mayTurn(c, a)) return go(c, a, 'watch'); if (a.kid && a.age > 3 && r() < 0.3 && mayTurn(c, a)) return go(c, a, 'play'); if (a.job === 'woodcutter' && r() < 0.35 && mayTurn(c, a)) return go(c, a, 'haul');
  if (!B.wings || a.kid) return false; if (a.job === 'guard' && r() < 0.5) { const q = r() * TAU, d = 20 + r() * 22; a.perch = 8 + r() * 7; c._go(a, t.x + Math.cos(q) * d, t.z + Math.sin(q) * d, 'hover', 7 + r() * 10, face(Math.cos(q), Math.sin(q))); return true; }
  if (r() < 0.3) { const l = roofs(t); if (l.length) { const [b, y, z, x, flat] = l[Math.floor(r() * l.length)], u = flat ? (r() - 0.5) * 2.4 : x, v = flat ? z * 0.6 + r() * 1.4 : z, cs = Math.cos(b.r), sn = Math.sin(b.r), X = b.x + u * cs - v * sn, Z = b.z + u * sn + v * cs; a.perch = Math.max(0, c.env.ground(b.x, b.z).h + y - c.env.ground(X, Z).h); a.tx = X; a.tz = Z; a.route = null; a.next = 'ledge'; a.wait = 9 + r() * 16; a.turnTo = b.r; a.there = false; a.act = ''; return true; } }
  return false;
}
// A place with room first, then the change.
function go(c, a, form) { const p = perch(c, a.x, a.z, a.kid ? 1 : 3, a.kid ? 14 : 30); if (!p) return false; c._go(a, p[0], p[1], 'turning', 1.1); a.form = form; return true; }
// While somebody gathers strength: turns when the time has come.
export function brood(c, a, dt) { if (a.type !== 'p' || a.act !== 'turning' || !a.there) return false; a.a += dt; a.wait -= dt; c._stand(a, dt); if (a.wait > 0) return true; const f = a.form; if (f && mayTurn(c, a)) { turn(c, a, true); a.form = f; a.left = f === 'watch' ? 26 + c.rnd() * 30 : f === 'play' ? 16 + c.rnd() * 14 : 3; a.way = null; a.T = 0; a.leg2 = 0; if (f === 'watch' && SPECIES[a.spec].wings) rise(a); return true; } a.form = null; a.act = ''; c._plan(a); return true; }
const gait = (s, a) => (s.stride || Math.max(0.12, s.big * 0.5)) * a.size;
const end = (c, a) => { turn(c, a, false); a.wait = 0; a.there = false; if (a.town) c._plan(a); };
// Down to a free place and back into the human form.
function home(c, a, s, dt) {
  if (!a.up) { end(c, a); return; } if (!a.spot || (a.T += dt) > 22) { a.spot = perch(c, a.town ? a.town.x : a.x, a.town ? a.town.z : a.z, 6, 44) || perch(c, a.x, a.z, 0, 60); a.T = 0; if (!a.spot) { fly(c, a, s, a.x - Math.sin(a.yaw + 0.5) * 40, a.y + 2, a.z + Math.cos(a.yaw + 0.5) * 40, s.wings * 0.5, dt); return; } } const [x, z] = a.spot, g = c.env.ground(x, z).h, d = Math.hypot(x - a.x, z - a.z), far = d > 26; fly(c, a, s, x, far ? g + 9 + (d - 26) * 0.2 : g + Math.max(0, d - 2) * 0.3, z, far ? s.wings * 0.55 : Math.max(3.5, Math.min(s.wings * 0.42, d * 0.6)), dt, far ? 1.2 : 2.6, far ? 3 : 0); const here = c.env.ground(a.x, a.z); if (a.y - here.h < 1.6 && here.water < here.h + 0.2 && d < 12) { a.y = here.h; a.spot = null; end(c, a); }
}
// One of an army that goes ahead through the air.
export function enlist(c, a) { turn(c, a, true); a.form = 'march'; a.way = null; a.T = 0; rise(a); a.y += 12; }
function march(c, a, s, dt) { const u = a.unit; if ((!c.life.units.includes(u) && !(u.post && !u.lost && (c.life.post || []).includes(u))) || u.sea) { if (!a.gone) a.gone = 0.001; return; } const siege = u.state === 'siege', g = siege && u.gate ? u.gate : [u.x + (u.fx || 0) * 8, u.z + (u.fz || 0) * 8], q = c.t * 0.42 + a.i, k = siege ? 24 : 16, x = g[0] + Math.cos(q) * k, z = g[1] + Math.sin(q) * k, e = c.env.ground(x, z); if (Math.hypot(a.x - g[0], a.z - g[1]) > 60) { a.x = x; a.z = z; a.y = Math.max(e.h, e.water) + 15; a.fade = 0; } fly(c, a, s, x, Math.max(e.h, e.water) + 13 + (a.i % 3) * 3, z, s.wings * 0.55, dt, 2, 8); }
// A courier with a letter (posting.js): up from the door, straight over whatever lies between, and down where it is to go.
function bring(c, a, s, dt) {
  const u = a.unit; if (u.lost || !(c.life.post || []).includes(u)) { if (!a.gone) a.gone = 0.001; return; } c._rank(u, 0); const rem = Math.min(u.gone, u.left), at = (x, z) => { const g = c.env.ground(x, z); return Math.max(g.h, g.water); }; let d = Math.hypot(u.x - a.x, u.z - a.z);
  if (d > 75) { a.x = u.x; a.z = u.z; a.y = at(u.x, u.z) + 1 + Math.min(20, rem * 0.5); a.yaw = face(u.fx, u.fz); a.sp = 10; a.fade = 0; d = 0; } if (!a.up) { if (u.halt) { turn(c, a, false); return; } rise(a); }
  if (u.halt || (u.back && u.left < 110 /* early enough to be home in time */)) { const p = u.path, [x, z] = u.halt ? [u.x, u.z] : p.slice(-2), g = c.env.ground(x, z); d = Math.hypot(x - a.x, z - a.z); fly(c, a, s, x, Math.max(g.h, g.water) + Math.min(20, Math.max(0, d - 3) * 0.45), z, Math.max(3.5, Math.min(s.wings * 0.95, d * 0.6)), dt, 2.8, d < 30 ? 0 : 4); const e = c.env.ground(a.x, a.z); if (a.y - e.h < 1.6 && e.water < e.h + 0.2 && d < 9) { a.y = e.h; a.up = false; a.landed = u.back; turn(c, a, false); } return; }
  const x = u.x + u.fx * 14, z = u.z + u.fz * 14, on = (u.x - a.x) * u.fx + (u.z - a.z) * u.fz; fly(c, a, s, x, at(x, z) + 4 + Math.min(20, rem * 0.4), z, Math.max(4, Math.min(s.wings * 1.4, 11 + on * 0.8)), dt, 2.2, Math.min(7, 1 + rem * 0.2));
}
// One frame as a dragon in peace.
export function live(c, a, dt) {
  const s = SPECIES[a.spec], t = a.town; a.fear = 0; a.a += dt; if (a.listen > 0 && !a.up) { /* the player stands before it and wants a word */ a.listen -= dt; const me = c.fight.me; a.act = ''; if (me) a.turnTo = face(me.x - a.x, me.z - a.z); c._stand(a, dt); return; } a.turnTo = null; if (a.form === 'march' && a.unit) { march(c, a, s, dt); return; } if (a.form === 'post' && a.unit) { bring(c, a, s, dt); return; } if (a.over || !a.form || !t || c.wyrmMost === 0) { home(c, a, s, dt); return; } a.left -= dt;
  if (a.form === 'watch' && s.wings) { if (a.left < 0) { a.over = true; a.spot = null; return; } if (!a.way) { a.turnA = (a.turnA === undefined ? c.rnd() * TAU : a.turnA) + 0.9; const R0 = 34 + c.rnd() * 22; a.way = [t.x + Math.cos(a.turnA) * R0, t.z + Math.sin(a.turnA) * R0, 15 + c.rnd() * 12]; a.T = 0; } const [x, z, up] = a.way, g = c.env.ground(x, z); if (fly(c, a, s, x, Math.max(g.h, g.water) + up, z, s.wings * 0.5, dt, 1.5, 8) < 13 || (a.T += dt) > 12) a.way = null; return; }
  // On its feet: round the town, to the wood and back, or after another child.
  const at = a.way; if (!at || Math.hypot(at[0] - a.x, at[1] - a.z) < 1.5 + s.big * 0.3 || (a.T += dt) > 9) { a.T = 0; if (a.form === 'watch' ? a.left < 0 : a.form === 'play' ? a.left < 0 : a.leg2 >= 3) { a.over = true; return; } a.leg2++; let p = null; if (a.form === 'play') { const pals = c.list.filter((b) => b !== a && b.kid && b.town === t && !b.hide && Math.hypot(b.x - a.x, b.z - a.z) < 30); if (pals.length && c.rnd() < 0.6) { const b = pals[Math.floor(c.rnd() * pals.length)]; p = [b.x + (c.rnd() - 0.5) * 3, b.z + (c.rnd() - 0.5) * 3]; } else p = [a.x + (c.rnd() - 0.5) * 14, a.z + (c.rnd() - 0.5) * 14]; } else if (a.form === 'haul') p = a.leg2 === 2 ? c._drySpot(t, 32, 60) : [t.x + (c.rnd() - 0.5) * 24, t.z + (c.rnd() - 0.5) * 24]; else { a.turnA = (a.turnA === undefined ? c.rnd() * TAU : a.turnA) + 0.7; const R0 = 32 + c.rnd() * 14; p = [t.x + Math.cos(a.turnA) * R0, t.z + Math.sin(a.turnA) * R0]; } if (!p) { a.over = true; return; } const m = c.ways.around(...p); if (m && m.shut(...p)) { a.leg2--; a.way = null; a.T = 0; c._stand(a, dt); if ((a.lost = (a.lost || 0) + 1) > 40) { a.over = true; a.lost = 0; } return; } a.way = p; return; }
  c._roam(a, at[0], at[1], (a.form === 'play' ? s.run * 0.6 : s.walk * 1.5) * Math.sqrt(a.size), dt, gait(s, a));
}
