// Children and the tame animals of the player. They race each other, a stick is thrown and brought back, somebody holds out grass
// or strokes a neck, and the large and toothy ones are looked at from where it is safe. A child of the player who may brush a mount
// goes there and does it, from one side and then from the other.
//   G: { k: 'chase' | 'fetch' | 'feed' | 'pat' | 'brush' | 'gaze', kid, pet: bodies in the crowd, t: seconds so far, at: 'come' | what they do now, s: seconds in it }
import { SPECIES } from '../creatures/species.js';
import { seatFor } from '../creatures/tack.js';
import { ridable } from './saddle.js';
import { sits } from './keep.js';
import { around, yardOf } from '../life/leisure.js';
import { inTown } from '../life/district.js';
import { clamp } from '../core/noise.js';
import { DAY } from '../life/calendar.js';
export const BRUSH = 34, MOST = 3, FAR = 46; // seconds of brushing, games at a time, metres
export { DAY };
const face = (dx, dz) => Math.atan2(-dx, dz), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = (l, r) => l[Math.min(l.length - 1, Math.floor(r * l.length))];
// Does a child dare to go near? own: a child of whoever tamed it knows no fear, up to a certain size.
export const dares = (s, own) => (own ? s.big <= 4.7 : s.big <= 2.5 && s.fang <= 2);
// What the two of them could do, and how much they feel like it. free: may it run about, or does it stand in its stable?
export function choices(id, own, free) {
  const s = SPECIES[id]; if (!s) return {}; if (!dares(s, own)) return { gaze: 1 }; const land = s.realm === 'land' && !s.wings; return { ...(free && land && s.big <= 2.8 ? { chase: 3 } : {}), ...(free && land && sits(id) && s.big <= 2.6 ? { fetch: 4 } : {}), ...(s.diet !== 'meat' && s.diet !== 'fish' ? { feed: 2 } : {}), pat: 2 };
}
export function choose(W, r) { let sum = 0; for (const v of Object.values(W)) sum += v; let v = r * sum; for (const [k, w] of Object.entries(W)) { v -= w; if (v <= 0) return k; } return ''; }
// How far a kind of beast reaches: { wide: half of it, at the flanks, front, back: from the middle, y: the height of its back }
const sizes = new Map();
export function reachOf(id) {
  let q = sizes.get(id); if (q) return q; const s = SPECIES[id], o = seatFor(id), P = o && o.skin.p; q = { wide: s.big * 0.3, front: s.big, back: -s.big * 0.7, y: s.big * 0.75 }; if (P) { let w = 0, f = 0, b = 0; for (let i = 0; i < P.length; i += 3) { const x = Math.abs(P[i]), y = P[i + 1], z = P[i + 2]; if (Math.abs(z - o.z) < 0.25 * o.y && y > o.y * 0.35 && y < o.y) w = Math.max(w, x); f = Math.max(f, z); b = Math.min(b, z); } q = { wide: Math.min(w, s.big * 0.4), front: f, back: Math.max(b, -f), y: o.y }; } sizes.set(id, q); return q;
}
// Where one stands beside a beast, or before its head. side: 1 or -1, along: -1 (rump) to 1 (shoulder)
export function beside(a, side, along) { const q = reachOf(a.spec), S = a.size || 1, out = side * (q.wide * S + 0.36), on = (q.back * 0.65 + (q.front * 0.3 - q.back * 0.65) * (along + 1) / 2) * S, c = Math.cos(a.yaw), n = Math.sin(a.yaw); return [a.x + c * out - n * on, a.z + n * out + c * on]; }
export function before(a, more = 0.35) { const d = reachOf(a.spec).front * (a.size || 1) + more; return [a.x - Math.sin(a.yaw) * d, a.z + Math.cos(a.yaw) * d]; }
export class Games {
  constructor(H) { this.H = H; this.reset(); }
  reset() { this.list = []; this.due = null; this.t = 4; this.rest = new Map(); }
  get c() { return this.H.L.crowd; }
  body(p) { return this.H.hosts.find((a) => a.pet === p && !a.gone && !a.dead) || null; }
  // ---- who plays with whom
  calm(a) { return !a.dead && !a.gone && !a.held && !(a.hate > 0) && !a.foe && !a.fighting && !(a.fear > 0) && !(a.stun > 0) && !a.v; }
  open(a) { return this.calm(a) && !a.game && !a.lies && !a.cave && !(SPECIES[a.spec].realm === 'air' && a.wing !== 'sit') && !a.up && !(a.air > 0.05); }
  kid(a) { return a.type === 'p' && a.kid && a.age >= 4 && a.town && !a.role && !a.city && !a.call && !a.game && !a.hide && a.shift === undefined && this.calm(a) && !(a.daze > 0); }
  mine(a) { return !!(a.who && a.who.kin && this.H.m && a.who.kin === this.H.m.uid); }
  // Is it told to wait, or does it follow somebody who stands still?
  idle(a) { const h = this.H.h; return a.post ? (this.c.t - (a.since || 0) > 20 ? 1 : 0) /* first it does as it was told */ : this.still > 8 && far(a, h) < 5 + SPECIES[a.spec].big ? 0.7 : 0; } /* whoever is called comes first and plays afterwards */
  start(k, kid, pet, o = {}) { const G = { k, kid, pet, t: 0, at: 'come', s: 0, n: 0, own: this.mine(kid), side: this.c.rnd() < 0.5 ? 1 : -1, base: pet.post ? { x: pet.post.x, z: pet.post.z } : { x: pet.x, z: pet.z }, ...o }; kid.game = pet.game = G; if (k === 'feed') G.spot = before(pet); else if (k === 'pat' || k === 'brush') G.spot = beside(pet, this._side(G), 0.4); /* from the first step on: a way once found is kept */ kid.there = false; kid.pal = null; kid.route = null; kid.act = ''; kid.late = 0; pet.spree = null; pet.route = null; pet.turnTo = null; if (pet.act !== 'sit') pet.act = ''; this.list.push(G); return G; }
  stop(G) { const i = this.list.indexOf(G); if (i >= 0) this.list.splice(i, 1); const { kid, pet } = G; if (kid.game === G) { kid.game = null; kid.act = ''; if (kid.town && !kid.dead && !kid.gone) this.c._plan(kid); } if (pet.game === G) { pet.game = null; pet.act = ''; pet.spree = null; pet.turnTo = null; } this.rest.set(kid.key, this.c.t + 40 + this.c.rnd() * 60); this.rest.set(pet.key, this.c.t + 14 + this.c.rnd() * 30); }
  // The stable, or a place in the street: does the beast stay where it is?
  _free(a) { return !a.post || a.post.kind !== 'barn'; }
  _seek() {
    const H = this.H, c = this.c, hour = H.app.time; if (this.list.length >= MOST || hour < 6.5 || hour > 20 || c.list.some((a) => a.hate > 0 && !a.dead && far(a, H.h) < 40)) return; const rested = (a) => !((this.rest.get(a.key) || 0) > c.t); const P = H.hosts.filter((a) => a.pet && this.open(a) && rested(a) && this.idle(a)), K = P.length ? c.list.filter((a) => this.kid(a) && rested(a)) : []; if (!K.length) return;
    const a = pick(P, c.rnd()), N = K.map((k) => [far(k, a) * (this.mine(k) ? 0.5 : 1), k]).filter((q) => far(q[1], a) < FAR).sort((x, y) => x[0] - y[0]); if (!N.length || c.rnd() > 0.34 * this.idle(a)) return; const kid = N[0][1], k = choose(choices(a.spec, this.mine(kid), this._free(a)), c.rnd()); if (k) this.start(k, kid, a);
  }
  // ---- once a frame
  update(dt) {
    const H = this.H, h = H.h; if (!H.m || !h || !(dt > 0)) return; this.still = Math.hypot(h.vx, h.vz) < 0.4 && h.mode === 'walk' ? (this.still || 0) + dt : 0; if (H.r.visit.on) { for (const G of this.list.slice()) this.stop(G); this._later(dt); return; }
    for (const G of this.list.slice()) { G.t += dt; const { kid, pet } = G; if (!this.calm(kid) || !this.calm(pet) || kid.call || kid.game !== G || pet.game !== G || G.t > (G.k === 'brush' ? 170 : 75) || (G.k !== 'brush' && !pet.post && far(pet, h) > 17) || far(kid, pet) > 60) { const done = G.at === 'bye'; if (!done && this.calm(kid) && G.t > 3 && pet.held) kid.lookAt = [pet.x, pet.z]; this.stop(G); continue; } if (!G.hold) this._run(G, dt); if (G.at === 'bye' && G.s > 2.4) this.stop(G); }
    this._later(dt); if ((this.t -= dt) > 0) return; this.t = 1.1; this._seek();
  }
  to(G, at) { G.at = at; G.s = 0; }
  _run(G, dt) {
    const c = this.c, H = this.H, { kid, pet } = G, s = SPECIES[pet.spec]; G.s += dt; if (G.at === 'come') { const d = far(kid, pet); G.want = G.k === 'gaze' ? 5 + s.big : G.k === 'chase' || G.k === 'fetch' ? 2.4 + s.big * 0.5 : 0; if (G.want) { if (d < G.want + 0.6) this.to(G, { gaze: 'gaze', chase: 'run', fetch: 'aim' }[G.k]); } else { const p = G.k === 'feed' ? before(pet) : beside(pet, this._side(G), G.k === 'brush' ? 0.8 : 0.4); G.spot = p; if (Math.hypot(kid.x - p[0], kid.z - p[1]) < 0.5) this.to(G, G.k === 'feed' ? 'offer' : 'stroke'); } if (G.s > 26) this.stop(G); return; }
    if (G.k === 'chase') this._chase(G, s); else if (G.k === 'fetch') this._fetch(G, s); else if (G.k === 'gaze') { if (G.s > 9) this.to(G, 'bye'); } else if (G.k === 'feed') { if (G.s > 7.5) { G.k = 'pat'; this.to(G, 'come'); } else if (c.rnd() < dt * 3) H.fx.emit('chip', ...this._hand(G), 1, { speed: 0.5, up: 0.4, scale: 0.35, col: [150, 190, 90] }); } else if (G.k === 'pat') { if (G.at === 'stroke' && c.rnd() < dt * 0.8) this._joy(G); if (G.at === 'stroke' && G.s > 8.5) { this.voice(G, 0.6); this.to(G, 'bye'); } } else this._brush(G, dt);
  }
  _side(G) { if (G.sided === undefined) { const { kid, pet } = G, u = (kid.x - pet.x) * Math.cos(pet.yaw) + (kid.z - pet.z) * Math.sin(pet.yaw); G.sided = u >= 0 ? 1 : -1; } return G.sided; }
  _hand(G) { const k = G.kid, f = [-Math.sin(k.yaw), Math.cos(k.yaw)]; return [k.x + f[0] * 0.5, k.y + 0.85 - (G.k === 'fetch' ? 0 : (k.low || 0) * 0.4), k.z + f[1] * 0.5]; }
  _joy(G) { const [x, y, z] = this._hand(G); this.H.fx.emit('light', x, y + 0.5, z, 2, { spread: 0.25, up: 0.7, scale: 0.7, col: [255, 176, 196] }); }
  voice(G, v = 1) { const d = far(G.pet, this.H.h); if (d < 40) this.H.app.sound.call(this.H.L._voice(SPECIES[G.pet.spec]), 0.11 * v * (1 - d / 44)); }
  // A place to run to, near where they play and away from whoever comes after.
  _away(G, from) { const c = this.c, b = G.base, R = clamp(yardOf(SPECIES[G.pet.spec]) * 1.1, 6, 10), m = c.ways.around(b.x, b.z), y = c.env.ground(b.x, b.z).h; let best = null, v = -1; for (let i = 0; i < 6; i++) { const q = around(b, R, c.env.ground, m && ((x, z) => m.shut(x, z)), c.rnd, y); if (!q) continue; const d = Math.hypot(q[0] - from.x, q[1] - from.z); if (d > v) { v = d; best = q; } } return best; }
  // ---- races: one runs, the other comes after, and then the other way round
  _chase(G, s) { if (G.at === 'run') { const [a, b] = G.n % 2 ? [G.pet, G.kid] : [G.kid, G.pet]; if (!G.goal || Math.hypot(a.x - G.goal[0], a.z - G.goal[1]) < 1.1 || (G.fresh = (G.fresh || 0) + 1) > 170) { G.goal = this._away(G, b); G.fresh = 0; if (!G.goal) { G.k = 'pat'; this.to(G, 'come'); return; } } if ((G.s > 3.5 && far(a, b) < 1 + s.big * 0.42) || G.s > 9) { this.to(G, 'got'); this.voice(G, 0.8); } } else if (G.at === 'got' && G.s > 1.5) { G.n++; G.goal = null; if (G.n > 3) { G.k = 'pat'; this.to(G, 'come'); } else this.to(G, 'run'); } }
  // ---- the stick
  _fetch(G) {
    const c = this.c, { kid, pet } = G; if (G.at === 'aim') { if (!G.goal) { G.goal = this._away(G, kid); if (!G.goal) { G.k = 'pat'; this.to(G, 'come'); return; } } if (G.s > 0.9) this.to(G, 'throw'); } else if (G.at === 'throw' && G.s > 0.35) { const [x, y, z] = this._hand(G), g = c.env.ground(...G.goal); G.stick = { from: [x, y + 0.5, z], to: [G.goal[0], g.h + 0.06, G.goal[1]], t: 0 }; this.to(G, 'fly'); if (far(kid, this.H.h) < 25) this.H.app.sound.play('gust', 0.15); }
    else if (G.at === 'fly') { G.stick.t = Math.min(1, G.s / 0.95); if (Math.hypot(pet.x - G.goal[0], pet.z - G.goal[1]) < 0.7 + SPECIES[pet.spec].big * 0.4 && G.stick.t >= 1) this.to(G, 'take'); else if (G.s > 11) this.to(G, 'take'); } else if (G.at === 'take' && G.s > 0.7) { G.stick.mouth = true; this.to(G, 'bring'); } else if (G.at === 'bring' && (far(pet, kid) < 1.5 + SPECIES[pet.spec].big * 0.45 || G.s > 12)) { G.stick = null; G.goal = null; G.n++; this.voice(G, 0.7); this.to(G, 'thanks'); } else if (G.at === 'thanks' && G.s > 1.7) { if (G.n > 2) { G.k = 'pat'; this.to(G, 'come'); } else this.to(G, 'aim'); }
  }
  // ---- the brush
  _brush(G, dt) {
    const c = this.c, H = this.H, h = H.h; if (G.at !== 'stroke' && G.at !== 'round') return; if (G.at === 'round') { const p = G.via ? G.spot : before(G.pet, 0.6); if (!G.via && Math.hypot(G.kid.x - p[0], G.kid.z - p[1]) < 0.7) { G.via = 1; G.sided = -G.sided; } G.spot = beside(G.pet, G.sided, 0.8); if ((G.via && Math.hypot(G.kid.x - G.spot[0], G.kid.z - G.spot[1]) < 0.5) || G.s > 14) this.to(G, 'stroke'); return; }
    if (G.together && far(G.pet, h) > 9) { G.s -= dt; G.waits = true; if ((G.asked = (G.asked || 0) + dt) > 70) G.together = false; return; } G.waits = false; const half = BRUSH / 2; G.done = (G.done || 0) + dt; G.along = Math.cos(G.s / half * Math.PI * 2.5); G.spot = beside(G.pet, G.sided, G.along * 0.85); if (c.rnd() < dt * 5) { const [x, y, z] = this._hand(G); H.fx.emit(c.rnd() < 0.7 ? 'dust' : 'light', x, y + 0.15, z, 1, { spread: 0.2, speed: 0.4, scale: 0.4, up: 0.3 }); } if (far(G.kid, h) < 18 && (G.tick = (G.tick || 0) - dt) < 0) { G.tick = 0.62; H.app.sound.play('leaf', 0.16); }
    if (G.s > half) { if (G.turned) this._shine(G); else { G.turned = true; this.to(G, 'round'); G.via = 0; } }
  }
  _shine(G) { const H = this.H, p = G.pet.pet, a = G.pet, s = SPECIES[a.spec], n = G.kid.who.name; p.groom = { y: H.L.life.year, by: n }; for (let i = 0; i < 10; i++) { const [x, z] = beside(a, i & 1 ? 1 : -1, (i / 9) * 2 - 1); H.fx.emit('light', x, a.y + s.big * 0.5, z, 2, { spread: 0.3, up: 0.8, scale: 0.8, col: [255, 236, 170] }); } this.voice(G, 1); H.app.sound.play('bless', 0.3); H.say(`${n} has brushed ${p.n}. You can see yourself in the coat.`, true); H.m.bond(H._key(G.kid), 2); H.app.changed(); this.to(G, 'bye'); }
  // ---- a child of the player may brush this one. Out of the house it goes first, if need be.
  near(p) { const H = this.H, h = H.r.visit.on ? H.r.visit.street : H.h, a = this.body(p), s = a || H.keep.spot(p) || (H.r.visit.on && !H.keep.staying(p) ? h : null); return !!s && !!h && p.home === undefined && SPECIES[p.s].big <= 4.7 && (!a || !a.cave || H.r.visit.on) && Math.hypot(s.x - h.x, s.z - h.z) < 95 && H.L.life.towns.some((t) => inTown(t, s.x, s.z, 80)); }
  // Those a child would ask for: mounts before all others.
  wishes(l) { const near = l.filter((p) => this.near(p)), R = near.filter((p) => ridable(p.s)); return R.length ? R : near; }
  allow(kid, p, together) { this.due = { key: this.H._key(kid), p, together, t: 200 }; const V = this.H.r.visit; if (V.on && kid.role === 'home') V.send(kid); }
  _later(dt) { const D = this.due, H = this.H; if (!D) return; if ((D.t -= dt) < 0 || !H.m.pets.includes(D.p)) { this.due = null; return; } if (H.r.visit.on) return; const pet = this.body(D.p), kid = this.c.list.find((a) => a.type === 'p' && !a.gone && !a.dead && !a.role && this.H._key(a) === D.key); if (!pet || !kid || !this.calm(kid) || !this.calm(pet) || kid.call) return; if (pet.game) this.stop(pet.game); if (kid.game) this.stop(kid.game); kid.hide = false; this.due = null; this.start('brush', kid, pet, { together: D.together }); }
  // The player speaks to a child in the middle of it.
  hush(a) { const G = a.game; if (G) G.hold = true; }
  line(a, r) { const G = a.game; if (!G || !G.pet.pet) return ''; const n = G.pet.pet.n; return pick({ chase: [`I cannot talk, ${n} is behind me!`, `${n} has four legs. That is not fair. I am winning anyway.`], fetch: [`Look how far I can throw! ${n} always finds it.`, 'It is the same stick every time. It is a very good stick.'], feed: [`${n} eats out of my hand! It tickles. It is also wet.`], pat: [`${n} is so warm! You can hear everything inside, if you put your ear there.`, `Does ${n} like me? I think that ${n} likes me.`], brush: [`Not now, I am not done with this side. Or with the other side.`, `${n} has to stand still. I am the one who may move.`], gaze: [`Is that ${n}? It is so BIG. Does it eat children?`, 'I am not afraid. I am only standing here. This is where I like to stand.'] }[G.k] || [], r) || ''; }
  // ---- how the two of them move. Called by the crowd, once for each of them.
  child(a, dt) {
    const c = this.c, G = a.game, h = this.H.h, pet = G.pet, act = (k) => { if (a.act !== k) { a.act = k; a.a = 0; } }, go = (x, z, v) => { act(''); if (Math.hypot(x - a.x, z - a.z) < 1.3) { /* the last step: no way round, and no way kept from before */ a.route = null; const d = Math.hypot(x - a.x, z - a.z) || 1, s = Math.min(d, Math.min(v, 1.5) * dt); a.x += (x - a.x) / d * s; a.z += (z - a.z) / d * s; a.turnTo = face(x - a.x, z - a.z); c._stand(a, dt); a.sp = d > 0.15 ? 1.2 : 0; return; } c._walk(a, x, z, v, dt); }, stay = (k, to) => { act(k); if (to) a.turnTo = face(to.x - a.x, to.z - a.z); c._stand(a, dt); }; a.hide = false; a.low = clamp((1.15 - reachOf(pet.spec).y * (pet.size || 1)) * 0.95, 0, 0.75);
    if (G.hold) { if (!this.H.app.ui.modal) G.hold = false; stay('talk', h); return; } if (G.at === 'come' || G.at === 'round') { if (G.want) go(pet.x, pet.z, 3.4); else { const p = G.at === 'round' && !G.via ? before(pet, 0.6) : G.spot || [pet.x, pet.z]; if (G.at === 'come' && this._through(a, pet, p)) { const q = before(pet, 0.6); go(...q, 2.4); } else go(...p, G.at === 'come' && Math.hypot(p[0] - a.x, p[1] - a.z) > 4 ? 3.4 : 1.5); } return; }
    if (G.at === 'bye') { stay('cheer', pet); return; } if (G.k === 'chase') { if (G.at === 'got') { stay(G.n % 2 ? 'cheer' : 'cheer', pet); return; } if (G.n % 2) go(pet.x, pet.z, Math.min(4.2, 2.9 + G.s * 0.2)); else if (G.goal) go(...G.goal, 3.4); return; } if (G.k === 'fetch') { if (G.at === 'throw') stay('throw', { x: G.goal[0], z: G.goal[1] }); else if (G.at === 'aim') stay('', G.goal ? { x: G.goal[0], z: G.goal[1] } : pet); else if (G.at === 'thanks') stay('stroke', pet); else stay(G.at === 'bring' ? 'cheer' : '', pet); return; }
    if (G.k === 'gaze') { const d = far(a, pet), least = 3.4 + SPECIES[pet.spec].big; if (d < least) { go(a.x * 2 - pet.x, a.z * 2 - pet.z, 2.4); return; } stay(G.s % 4 > 2.6 ? 'cheer' : '', pet); return; } if (G.k === 'feed') { const p = before(pet); if (Math.hypot(p[0] - a.x, p[1] - a.z) > 0.7) go(...p, 1.3); else stay('offer', pet); return; }
    if (G.waits) { stay((G.asked || 0) % 5 < 1.6 ? 'cheer' : '', h); return; } const p = G.spot || beside(pet, this._side(G), 0.4), d = Math.hypot(p[0] - a.x, p[1] - a.z); if (d > 0.9) { go(...p, 1.5); return; } a.x += (p[0] - a.x) * Math.min(1, dt * 3); a.z += (p[1] - a.z) * Math.min(1, dt * 3); const u = Math.cos(pet.yaw) * -this._side(G), v = Math.sin(pet.yaw) * -this._side(G); stay(G.k === 'brush' ? 'brush' : 'stroke', { x: a.x + u, z: a.z + v });
  }
  // Would the way lead under its belly?
  _through(a, pet, p) { const ex = p[0] - a.x, ez = p[1] - a.z, l = Math.hypot(ex, ez); if (l < 1) return false; const k = clamp(((pet.x - a.x) * ex + (pet.z - a.z) * ez) / (l * l), 0, 1); return k > 0.05 && k < 0.95 && Math.hypot(a.x + ex * k - pet.x, a.z + ez * k - pet.z) < reachOf(pet.spec).front * 0.7 && this._sideOf(a, pet) !== this._sideOf({ x: p[0], z: p[1] }, pet); }
  _sideOf(a, pet) { return Math.sign((a.x - pet.x) * Math.cos(pet.yaw) + (a.z - pet.z) * Math.sin(pet.yaw)); }
  beast(a, dt) {
    const F = this.c.fight, G = a.game, kid = G.kid, s = SPECIES[a.spec], act = (k) => { if (a.act !== k) { a.act = k; a.a = 0; } }, go = (x, z, v) => { act(''); a.turnTo = null; F._move(a, x, z, v, dt); }, stay = (k = '', look = true) => { act(k); a.turnTo = look ? face(kid.x - a.x, kid.z - a.z) : null; F._rest(a, dt); }; a.a += dt; a.fighting = false; a.idle = 0;
    if (G.k === 'chase') { if (G.at === 'run') { if (G.n % 2) { if (G.goal) go(...G.goal, Math.min(s.run, 4.1)); else stay(); } else if (G.s < 0.5) stay(); else go(kid.x, kid.z, Math.min(s.run, 2.8 + G.s * 0.28)); } else stay(); return true; } if (G.k === 'fetch' && G.at !== 'bye' && G.at !== 'come') { if (G.at === 'fly') { if (G.s < 0.25) stay('', false); else go(...G.goal, Math.min(s.run, 6.4)); } else if (G.at === 'take') stay('graze', false); else if (G.at === 'bring') go(kid.x, kid.z, Math.min(s.run, 4.6)); else stay(sits(a.spec) && G.at === 'aim' && G.s > 0.3 ? 'sit' : ''); return true; }
    if (G.k === 'feed' && G.at === 'offer') { stay('graze', false); return true; } if ((G.k === 'pat' || G.k === 'brush') && G.at !== 'bye') { stay(G.k === 'pat' && G.at === 'stroke' && a.sits ? 'sit' : '', false); return true; } if (G.k === 'gaze' || G.k === 'feed') { stay('', G.k === 'gaze' && G.at === 'gaze'); return true; } stay('', false); return true;
  }
  // The stick and the brush, for the list of things that are drawn.
  items(out) {
    for (const G of this.list) { const q = G.stick; if (q && q.mouth) { const a = G.pet, o = reachOf(a.spec), S = a.size || 1, d = o.front * 0.92 * S, y = o.y * 1.02 * S; out.push({ k: 'STICK', x: a.x - Math.sin(a.yaw) * d, y: a.y + y, z: a.z + Math.cos(a.yaw) * d, yaw: a.yaw, s: 1, out: 1 }); } else if (q) { const t = q.t, x = q.from[0] + (q.to[0] - q.from[0]) * t, z = q.from[2] + (q.to[2] - q.from[2]) * t; out.push({ k: 'STICK', x, y: q.from[1] + (q.to[1] - q.from[1]) * t + 2.2 * 4 * t * (1 - t) * 0.5, z, yaw: t * 14, s: 1, out: 1 }); } else if (G.k === 'fetch' && (G.at === 'aim' || G.at === 'throw')) { const [x, y, z] = this._hand(G); out.push({ k: 'STICK', x, y: y + (G.at === 'throw' ? 0.35 : -0.1), z, yaw: G.kid.yaw, s: 1, out: 1 }); }
      if (G.k === 'brush' && G.at === 'stroke' && !G.waits) { const k = G.kid, f = [-Math.sin(k.yaw), Math.cos(k.yaw)], w = Math.sin(k.a * 4); out.push({ k: 'BRUSH', x: k.x + f[0] * 0.42 + Math.cos(k.yaw) * 0.16, y: k.y + 0.98 - (k.low || 0) * 0.52 + 0.13 * w, z: k.z + f[1] * 0.42 + Math.sin(k.yaw) * 0.16, yaw: k.yaw, s: 1, out: 1 }); } }
  }
}
export const cleanGroom = (g) => (g && Number.isFinite(g.y) && typeof g.by === 'string' ? { y: g.y, by: g.by.slice(0, 40) } : null);
// In words, for the list of animals.
export const groomed = (p, year) => (p.groom && year - p.groom.y < DAY && year >= p.groom.y ? `Brushed by ${p.groom.by}` : '');
