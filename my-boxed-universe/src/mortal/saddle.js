// On the back of a beast. A saddle is made or bought, laid on an animal once, and stays there; with it a ride is what it
// always was. Without one it works too, only that nothing holds the rider: the beast is slower to listen and never quite goes
// where it is told, and whoever gallops, turns hard, jumps or is hit loses balance bit by bit and comes off in the end.
import { SPECIES } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { armed, SIT } from '../creatures/seat.js';
import { seatFor, PAD } from '../creatures/tack.js';
import { clamp } from '../core/noise.js';
import { WAYS, wayOf, springOf } from '../creatures/moves.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// ---- who carries somebody
const strong = (s) => s.big >= (s.realm === 'air' ? 1.6 : 1.15) && !s.low;
export const small = (p) => !!p && p.born !== undefined && (p.size || 1) < 0.75; // a calf that has yet to grow
export const ridable = (id) => !!SPECIES[id] && strong(SPECIES[id]) && !armed(GENOMES[id]);
// Why a beast that is large enough cannot be ridden all the same, in words, or ''.
export const barred = (id) => (SPECIES[id] && strong(SPECIES[id]) && armed(GENOMES[id])) || '';
// ---- how it goes. bare: what is left of its pace without a saddle; hold: how quickly it follows (4 with a saddle)
export const BARE = { walk: 0.85, run: 0.66, wings: 0.72, hold: 1.5 }, SLIP = 0.35, DOWN = 1.35;
// On foot whoever flies is slow, on four or on two.
export function paces(s, skill, saddled) { const K = 1 + skill * 0.006, b = saddled ? { walk: 1, run: 1, wings: 1 } : BARE; return { realm: s.realm, walk: s.walk * b.walk, run: Math.min(16, s.run * K) * b.run, ...(s.wings ? { wings: s.wings * K * b.wings } : {}), ...(s.crawl ? { crawl: s.crawl } : {}), ...(saddled ? {} : { hold: BARE.hold }) }; }
// How much practice takes off every trouble: half of it at 20.
export const ease = (skill) => 1 / (1 + skill * 0.05);
// Balance a moment later. b: 0..1, o: { pace: share of the top speed, spin: radians a second, air, skill }
export function balance(b, dt, o) { const p = clamp(o.pace, 0, 1.2), loss = (p > 0.5 ? 0.05 + 0.26 * (p - 0.5) : 0) + Math.min(3, Math.abs(o.spin)) * 0.09 * clamp(p * 2, 0, 1) + (o.air ? 0.02 : 0), gain = p < 0.25 ? 0.4 : p < 0.55 ? 0.14 : 0; return clamp(b + (gain - loss * ease(o.skill)) * dt, 0, 1); }
// Where the beast strays to by itself: a share of full speed, to the side.
export const stray = (t, pace, b, skill) => (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1.1) * 0.4) * (0.12 + 0.34 * clamp(pace, 0, 1) + 0.25 * (1 - b)) * ease(skill * 0.6);
export class Riding {
  constructor(H) { this.H = H; this.down = 0; }
  get bare() { const q = this.H.mount; return !!q && !q.self && !q.p.saddle; }
  // What the body does after a fall, until it stands again.
  get pose() { return this.down > 0 ? 'up' : ''; }
  begin() { this.down = 0; }
  // ---- the saddle itself
  offer(a) {
    const H = this.H, p = a.pet, s = SPECIES[a.spec]; if (!ridable(a.spec)) return { t: `Stroke ${p.n}`, go: () => { H.app.sound.call(H.L._voice(s), 0.12); H.act = { id: 'bend', a: 0 }; const w = barred(a.spec); if (w && !H.told2.barred) { H.told2.barred = 1; H.say(`Nobody can ride a beast with ${w}.`); } } };
    return this.bags(p);
  }
  bags(p) { return { t: `${p.n}: saddle and bags`, go: () => this.H.hud.packs.open(p) }; }
  // The nearest animal one could get up on, from any side, or null.
  near() {
    const H = this.H, h = H.h, m = H.m; if (!m || H.mount || !h || h.boat || h.mode === 'fly' || this.down > 0 || H.dying || H.asleep || H.dragon.on || H.r.visit.on || H.line3 || (H.star && H.star.load)) return null; let b = null, best = 9;
    for (const p of m.pets) { if (!ridable(p.s) || small(p)) continue; const a = H.keep.body(p); if (!a || a.dead || a.gone || a.game || Math.abs(a.y - h.y) > 3.2) continue; const s = SPECIES[a.spec], X = a.x - h.x, Z = a.z - h.z, l = Math.hypot(X, Z) || 1, d = l - Math.max(s.big, (s.long || 0) * 0.6) * 0.5 * (a.size || 1); if (d > 3) continue; /* of two, the one that is looked at */ const v = Math.max(0, d) + 1.6 * (1 + (X * Math.sin(H.r.yaw) + Z * Math.cos(H.r.yaw)) / l); if (v < best) { best = v; b = a; } } return b;
  }
  // The round button and its key: up, and down again.
  toggle() { const H = this.H; if (!H.m || H.dying || H.app.ui.modal) return false; if (H.mount) { H.dismount(); return true; } const a = this.near(); if (!a) return false; H.ride(a); return true; }
  harness(p, on) {
    const H = this.H, m = H.m; if (!!p.saddle === on || (on && (!ridable(p.s) || !m.take('saddle', 1)))) return false; if (on) p.saddle = 1; else { if (!m.add('saddle', 1)) { H.say('Your bag is full.', true); return false; } delete p.saddle; } H.app.sound.play('chop', 0.35); if (on) { H.act = { id: 'bend', a: 0 }; H.say(`${p.n} wears a saddle now.`); } const q = H.mount; if (q && q.p === p) this.sit(q); H.hud.fresh(); H.app.changed(); return true;
  }
  // ---- up, along and down again
  sit(q) { const H = this.H; q.b = 1; q.calm = 0; q.legs = seatFor(q.a.spec).legs; q.loose = !q.p.saddle; H.h.mount = { ...paces(q.s, H.m.skill('sailing'), !!q.p.saddle), jump: q.s.wings || q.s.realm === 'air' ? 8 : springOf(q.a.spec) }; this.place(q, 1); }
  // Height of the seat over the feet of the rider, and of the beast in water: its back stays just above it.
  place(q, k) {
    const H = this.H, h = H.h, a = q.a, o = seatFor(a.spec), size = a.size || 1; let up = 0; a.afloat = undefined; if (h.mode === 'swim') { const deep = Math.max(0.2, o.y * size - 0.1), top = h.y + 1.35, floor = H.w.sample(h.x, h.z, 1).h; if (top - deep > floor || q.s.realm === 'sea') { a.afloat = deep; up = top - deep - h.y; } else up = floor - h.y; }
    q.up = q.up === undefined ? up : q.up + (up - q.up) * k; a.y = h.y + q.up; q.fore = o.z * size; q.seat = q.up + o.y * size + (q.p.saddle ? PAD : 0) - SIT;
  }
  // Whoever has got off stands at its flank and not inside it. The beast makes room, to the side the player looks from.
  beside(q) { const a = q.a, c = Math.cos(a.yaw), s = Math.sin(a.yaw), y = this.H.r.yaw, w = c * Math.cos(y) - s * Math.sin(y) < 0 ? -1 : 1, o = seatFor(a.spec), d = w * (Math.max(o.R.wide(o.z), o.R.wide(0)) * (a.size || 1) + 0.75); a.x += c * d; a.z += s * d; }
  steer(i) {
    const H = this.H, q = H.mount, h = H.h; if (this.down > 0) { i.mx = i.mz = i.up = 0; i.run = i.jump = i.hold = false; return; } if (!this.bare) return; if (q.calm) { /* it brings a rider down who only holds on */ i.run = i.jump = i.hold = false; i.mz = Math.min(i.mz, 0.4); i.up = -1; return; }
    if (!i.mx && !i.mz) return; const w = stray(h.t, q.pace || 0, q.b, H.m.skill('sailing')); i.mx += w * Math.abs(i.mz || 0.5); i.mz += w * 0.5 * Math.abs(i.mx); const l = Math.hypot(i.mx, i.mz); if (l > 1) { i.mx /= l; i.mz /= l; }
  }
  tick(dt) { if (this.down > 0) { this.down -= dt; this.H.r.body.st.wa = Math.max(0, DOWN - this.down - 0.55); } }
  update(dt, q) {
    this.place(q, 1 - Math.exp(-dt * 7)); if (!this.bare || !(dt > 0)) return; const H = this.H, h = H.h, a = q.a, m = h.mount, air = h.mode === 'fly', top = air ? m.wings || m.run : m.run, v = Math.hypot(h.vx, h.vz, air ? h.vy : 0), spin = q.was === undefined ? 0 : wrap(a.yaw - q.was) / dt; q.was = a.yaw; q.spin = (q.spin || 0) + (spin - (q.spin || 0)) * Math.min(1, dt * 6); q.pace = v / top;
    q.b = balance(q.b, dt, { pace: q.pace, spin: q.spin, air, skill: H.m.skill('sailing') }); if (q.b < SLIP && !q.warned) { q.warned = true; H.hud.slip(); H.say('You are slipping!', true); } else if (q.b > 0.6) q.warned = false;
    if (q.calm) { const up = h.y - Math.max(H.w.sample(h.x, h.z, 1).h, H.w.sample(h.x, h.z, 1).water); if (!air || up < 1.3) this.fall(q, 0); return; } if (q.b <= 0) { if (air && h.y - H.w.sample(h.x, h.z, 1).h > 2) { q.calm = 1; H.say(`You hang on to ${q.p.n} with both hands. It takes you down.`, true); } else this.fall(q, Math.hypot(h.vx, h.vz)); }
  }
  // A mount with wings and no other way to get about: it walks on the ground, takes off with a jump, and lands where the
  // rider brings it down slowly.
  wing(dt, q, air) {
    const H = this.H, h = H.h, a = q.a, g = H.w.sample(h.x, h.z, 1), up = h.y - Math.max(g.h, g.water); a.wing = air ? 'fly' : 'sit'; a.swim = !air && h.mode === 'swim' ? 1 : 0; a.do = ''; a.tuck = a.gaze = 0; a.spread = 0; a.watch = false; a.air = clamp((a.air || 0) + (air ? dt * 5 : -dt * 3), 0, 1); a.rose = air ? (a.rose || 0) + dt : 0; a.effort = air ? clamp(1 - a.rose, 0, 1) : 0; a.feet = air ? clamp(1 - up / 3, 0, 1) * (h.vy < 0.3 ? 1 : 0.4) : 0; if (!air) a.pitch = 0;
    if (air && up < 0.7 && h.vy <= 0.5 && g.water < g.h + 0.4 && (H.r.pad.read().up < 0 || h.speed < 4.5) && a.rose > 1) h.fly(false);
  }
  // ---- the beast fights as well, each kind in its own way (creatures/moves.js), beside whatever the rider has in hand
  strike(heavy = false) {
    const H = this.H, q = H.mount, h = H.h; if (!q || q.self || q.blow || q.calm || q.rest > h.t || h.mode === 'fly' || (q.s.realm === 'sea' && h.mode !== 'swim')) return false; const a = q.a, w = WAYS[wayOf(a.spec)]; q.blow = { t: 0, w, heavy, done: false }; a.lead = -(a.lead || 1); a.a = 0; a.act = 'attack'; H.app.sound.call(H.L._voice(q.s), heavy ? 0.2 : 0.11); this.jolt(0.1); return true;
  }
  // How hard: teeth and claws where it has some, else its weight. A run gives it more.
  force(q) { const s = q.s, v = Math.hypot(this.H.h.vx, this.H.h.vz); return Math.max(this.H.F.bite(q.a), 6 + Math.min(6, s.big) * 4.5 * (q.a.size || 1)) * q.blow.w.k * (q.blow.heavy ? 1.55 : 1) * (1 + Math.min(0.5, v * 0.035)); }
  // Every frame while somebody rides: the blow goes on, and turns to where the rider looks until it lands.
  fight(dt, q) {
    const b = q.blow, H = this.H, a = q.a; if (!b) return; b.t += dt; if (!b.done) { a.yaw += wrap(Math.atan2(Math.sin(H.r.yaw), -Math.cos(H.r.yaw)) - a.yaw) * Math.min(1, dt * 9); if (b.t >= b.w.secs * b.w.hit) { b.done = true; this.land(q, b); } } if (b.t >= b.w.secs) { q.blow = null; q.rest = H.h.t + 0.12; }
  }
  land(q, b) {
    const H = this.H, a = q.a, w = b.w, size = a.size || 1, f = [-Math.sin(a.yaw), Math.cos(a.yaw)], reach = H.F.reach(a) + w.far * size, L = []; for (const e of H.L.crowd.list) { if (e === a || e.dead || e.gone || e.hide || e.held || e.pet || e.role === 'friend' || e.role === 'pet') continue; const X = e.x - a.x, Z = e.z - a.z, d = Math.hypot(X, Z) || 1e-6, wide = e.type === 'b' ? SPECIES[e.spec].big * 0.38 * (e.size || 1) : 0.3; if (d - wide > reach || Math.abs(e.y - a.y) > 2.2 + q.s.big * 0.4 || (X * f[0] + Z * f[1]) / d < (!(e.hate > 0) && e.role !== 'foe' ? Math.max(w.wide, 0.6) /* a wide blow spares those who only stand near */ : d < 1 + wide + q.s.big * 0.3 ? Math.min(w.wide, 0) : w.wide)) continue; L.push([d - wide, e]); }
    L.sort((x, y) => x[0] - y[0]); const heavy = b.heavy, hits = L.slice(0, w.many + (heavy ? 1 : 0)), dmg = this.force(q); for (const [, e] of hits) { H._hit(e, dmg * (0.9 + Math.random() * 0.2), { push: w.push * (heavy ? 1.3 : 1), stun: w.stun, heavy }); if (heavy && w.push > 5) H._knock(e); } const at = [a.x + f[0] * reach * 0.6, a.z + f[1] * reach * 0.6], g = H.w.sample(at[0], at[1], 1); if (q.s.realm === 'land' && g.water < g.h && w !== WAYS.bite && w !== WAYS.peck) { H.fx.emit('dust', at[0], g.h + 0.1, at[1], 6 + Math.round(q.s.big * 2), { ring: 0.6, speed: 2.4, flat: true, scale: 0.7 }); H.app.sound.play('thud', Math.min(0.8, 0.3 + q.s.big * 0.1)); H.app.god.shake = Math.max(H.app.god.shake || 0, Math.min(0.25, q.s.big * 0.03)); } if (hits.length) H.learn('sailing', 1.5);
  }
  // Off the ground with all feet: how much of a leap it is, and whether it still goes up.
  spring(dt, q) { const h = this.H.h, a = q.a, up = q.s.realm === 'land' && h.mode === 'walk' && !h.ground; q.air = up ? (q.air || 0) + dt : 0; const on = q.air > 0.04; a.leap = (a.leap || 0) + ((on ? 1 : 0) - (a.leap || 0)) * Math.min(1, dt * (on ? 13 : 9)); if (a.leap < 0.01) a.leap = 0; if (on) a.arc = clamp(h.vy / ((h.mount && h.mount.jump) || 8), -1, 1); return on; }
  // Something shook them: a hard landing, a blow. k: how much of the balance it costs
  jolt(k) { if (!this.bare) return; const q = this.H.mount; q.b = Math.max(0, q.b - k * ease(this.H.m.skill('sailing') * 0.5)); this.H.hud.slip(); }
  // Off it, over the side. v: how fast it went. Hurts, and never kills.
  fall(q, v) {
    const H = this.H, h = H.h, m = H.m, wet = h.mode === 'swim', k = [h.vx, h.vz]; H.dismount(); /* it runs on a little, the rider rolls away from it */ const X = h.x - q.a.x, Z = h.z - q.a.z, l = Math.hypot(X, Z) || 1; q.a.x += k[0] * 0.12; q.a.z += k[1] * 0.12; h.vx = k[0] * 0.35 + X / l * 2; h.vz = k[1] * 0.35 + Z / l * 2; H.learn('sailing', 4); H.app.sound.call(H.L._voice(q.s), 0.12); if (wet) { H.app.sound.play('water', 0.8); H.say(`You slide off ${q.p.n} into the water.`, true); return; }
    H.use(false); H.alt(false); this.down = DOWN; H.r.body.st.wa = 0; H.soft = 1.5; H.app.sound.play('thud', 0.7); H.fx.emit('dust', h.x, h.y + 0.1, h.z, 10, { ring: 0.5, speed: 2, flat: true, scale: 0.8 }); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.2); H.say(`You fall off ${q.p.n}.${H.told2.fell ? '' : ' A saddle would have held you.'}`, true); H.told2.fell = 1; const d = Math.min(2 + v * 1.1, m.hp - 1); if (d > 0 && !m.charm.fall && !m.perks.fall) H._pain(m.hurt(d, 'a fall', { raw: true }), d);
  }
}
