// Everything one pulls out of the water: the rod with its bait, its depth and a fish that does not want to come, the casting
// net, the spear under water, and the pots for what crawls. What bites and what it weighs: fish.js. Who swims where: waters.js.
import { ITEMS } from './items.js';
import { watersOf } from '../life/waters.js';
import { seasonOf } from '../life/eras.js';
import { HOURS } from '../life/calendar.js';
import { hash2, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { BAIT, DEPTHS, bites, waitFor, sizeUp, fishId, kindOf, note, lineAt, KEEP, kgText, longOf, cmText, inOrder } from './fish.js';
import { MORE, isA } from './jobs.js';
const R = Math.random;
// far: how far one can cast, deep: metres of line below the float, hold: the weight it bears easily, run: how much line there is
export const RODS = [null, { far: 17, deep: 14, hold: 2.5, run: 32 }, { far: 27, deep: 92, hold: 7, run: 90 }];
export const POT = { full: 5, each: 5.5 }; // at most so many in a pot, and hours for each
// What sits in a pot after so many hours: [[id, how many]]. place: of waters.js, salt: a number of its own
export function potted(W, p, hours, salt) {
  const o = new Map(), t = W.table(p, 22).filter(([e]) => KEEP(e.s) && (e.t.mode === 3 || (e.t.lift && e.t.lift[1] <= 0.62) || e.s.id === 'octopus' || e.s.order === 'softarm') && (kindOf(fishId(e.s)) || { kg: 99 }).kg < 9).map(([e, w]) => [e, w * (e.t.mode === 3 ? 2.6 : 1)]); if (!t.length) return []; const n = Math.min(POT.full, Math.floor(hours / POT.each + hash2(salt, 1, 3) * 0.7)); for (let i = 0; i < n; i++) { const e = W.pick(t, hash2(salt, i, 7)), id = fishId(e.s, hash2(salt, i, 9) < 0.08 ? 1 : 0); o.set(id, (o.get(id) || 0) + 1); } return [...o];
}
// How a fish on the line behaves. Pure numbers, so that a test can play it. f: { kg, hold, far: metres of line out, run: most of it }
export class Fight {
  constructor({ kg, hold, far, run, lv = 0, dice = R }) { this.kg = kg; this.pull = clamp(Math.pow(kg, 0.45) / (hold * (1 + lv * 0.012)), 0.1, 1.5); this.far = far; this.most = run; this.tens = 0.35; this.tired = 0; this.over = this.slack = 0; this.runs = false; this.t = 0.6; this.dice = dice; this.age = 0; }
  // Returns '', 'won', 'snap', 'loose' or 'out'. reel: the line is being taken in
  tick(dt, reel) {
    this.age += dt; if ((this.t -= dt) < 0) { this.runs = !this.runs; this.t = this.runs ? 0.7 + this.dice() * 1.5 * (1 - this.tired * 0.5) : 1 + this.dice() * 1.6 + this.tired; } const f = this.pull * (this.runs ? 1 : 0.36) * (1 - 0.6 * this.tired), want = reel ? 0.34 + 0.95 * f : 0.05 + 0.24 * f; this.tens += (want - this.tens) * Math.min(1, dt * (reel ? 2 : 3)); this.force = f;
    this.tired = Math.min(1, this.tired + dt * (reel ? 0.045 + 0.085 * this.tens : 0.02) / (0.35 + this.pull)); this.far += (reel ? Math.max(-0.4, 2.7 - 2.5 * f) * -1 : this.runs ? f * 2.3 : -0.1) * dt; this.over = this.tens > 1 ? this.over + dt * (1 + (this.tens - 1) * 3) : Math.max(0, this.over - dt); this.slack = this.tens < 0.13 ? this.slack + dt : Math.max(0, this.slack - dt * 2);
    return this.over > 0.75 ? 'snap' : this.slack > 2.6 ? 'loose' : this.far > this.most ? 'out' : this.far < 1.9 ? 'won' : '';
  }
}
export class Angler {
  constructor(H) { this.H = H; this.nets = []; }
  begin() { this.nets = []; this.H.line3 = null; if (this.H.hud.reel) this.H.hud.reel(null); }
  get m() { return this.H.m; } get l() { return this.H.L.life; } get W() { return watersOf(this.H.L.life); } get rod() { return RODS[this.m.weapon().fish] || RODS[1]; }
  get lv() { return this.m.skill('fishing'); } get bait() { const b = this.m.bait; return b && this.m.has(b) && (b !== 'fish' || this._small()) ? b : ''; }
  // The smallest fish in the bag, if it is small enough for a hook.
  _small() { const k = inOrder(this.m.bag).filter((id) => id === 'fish' || ITEMS[id].kg < 0.7)[0]; return k || null; }
  baits() { return ['', ...Object.keys(BAIT).filter((b) => b && this.m.has(b) && (b !== 'fish' || this._small()))]; }
  nextBait() { const l = this.baits(), i = l.indexOf(this.bait), b = l[(i + 1) % l.length]; this.m.bait = b; this.H.app.sound.play('tap', 0.4); this.H.say(b ? `${BAIT[b].n} on the hook. ${BAIT[b].say}` : l.length > 1 ? BAIT[''].say : 'Nothing in your bag would do as bait. Bread, berries, raw meat, a small fish or a lure.', true); this.H.hud.fresh(); this.H.app.changed(); }
  // Water in front: [x, top, z]. far: how far off it may be
  water(far = this.rod.far, t = this.H.target) { const H = this.H, h = H.h, f = [-Math.sin(H.r.yaw), -Math.cos(H.r.yaw)], want = t && t.wet ? clamp(Math.hypot(t.x - h.x, t.z - h.z), 3, far) : Math.min(9, far); let best = null, m = 1e9; for (let d = h.boat ? 2.5 : 3; d <= far; d += 0.7) { const x = h.x + f[0] * d, z = h.z + f[1] * d, s = H.w.sample(x, z, 1); if (s.water < s.h + 0.35 || Math.abs(s.water - h.y) > 9) continue; if (Math.abs(d - want) < m) { m = Math.abs(d - want); best = [x, s.water, z]; } } return best; }
  place(x, z) { return this.W.dead ? null : this.W.place(x, z); }
  // ---- what the button offers
  offer() {
    const q = this.H.line3; if (q.f) return { t: 'Cut the line', go: () => this._lose('You cut the line.') }; const d = this._depths(q); return { t: q.bite > 0 ? 'Pull!' : 'Take in the line', go: () => this.pull(), hot: q.bite > 0, other: d.length > 1 && !(q.bite > 0) ? { t: `Hook ${DEPTHS[q.k]}`, go: () => { q.k = d[(d.indexOf(q.k) + 1) % d.length]; this._wait(q, 0.75); this.H.app.sound.play('tap', 0.4); this.H.say(`Your hook hangs ${DEPTHS[q.k]}, ${Math.max(1, Math.round(q.at))} metre${Math.round(q.at) > 1 ? 's' : ''} down.`); } } : null };
  }
  idle() { const H = this.H, m = this.m, w = m.weapon(), h = H.h; if (!(w.fish || w.net) || h.mode === 'swim' || h.mode === 'fly' || H.r.visit.on || !this.water(w.net ? 8.5 : undefined)) return null; return w.net ? { t: 'Throw the net', go: () => this.cast() } : { t: 'Cast the line', go: () => this.pull(), other: { t: `Bait: ${BAIT[this.bait].n.toLowerCase()}`, go: () => this.nextBait() } }; }
  _depths(q) { const o = [0]; if (q.d > 2.6) o.push(1); if (q.d > 1.5) o.push(2); return o; }
  // ---- the rod
  use(on) { if (!on) return; if (this.H.line3 && this.H.line3.f) return; this.pull(); }
  pull() {
    const H = this.H, m = this.m, q = H.line3; if (q) { if (q.f) return; H.act = { id: 'reel', a: 0 }; if (q.bite > 0) { this._hook(q); return; } H.line3 = null; if (q.late) H.say('It got away.'); H.app.sound.play('water', 0.3); return; }
    const to = this.water(); if (!to) { H.say('Look at the water to cast.'); return; } if (!m.tired(6)) { H.hud.puff(); return; } H.act = { id: 'reel', a: 0 }; const p = this.place(to[0], to[2]), d = p ? p.d : 0.4; const n = { x: to[0], y: to[1] + 0.02, z: to[2], p, d, k: 0, at: 0, t: 9, bite: 0, late: false, tab: [] }; H.line3 = n; if (this.deepest !== undefined && this._depths(n).includes(this.deepest)) n.k = this.deepest; this._wait(n); H.app.sound.play('water', 0.4); H.fx.emit('splash', n.x, n.y + 0.05, n.z, 5, { speed: 1, up: 1.4 }); if (!this.told && !this.bait) { this.told = 1; H.say('The hook is bare. Put some bait on it, and more will bite.', true); }
  }
  // Who is down there, and how long it takes one of them to see the hook.
  _wait(q, k = 1) {
    const H = this.H, hour = H.app.time, bait = this.bait; q.at = lineAt(q.d, q.k, this.rod.deep); this.deepest = q.k; q.late = false; q.bite = 0; const S = H.L.shoals, tab = q.p ? this.W.table(q.p, hour) : []; q.tab = bites(tab, { bait, at: q.at, d: q.d, season: seasonOf(this.l.year), strong: this.m.weapon().fish === 2 ? 8 : 1 });
    /* what swims beside the hook sees it first */ if (S && S.list) for (const s of S.list) { const l = Math.hypot(s.x - q.x, s.z - q.z); if (l < s.r + 6 && Math.abs(s.y - (q.y - q.at)) < 5) { const e = q.tab.find((o) => o[0].id === s.e.id); if (e) e[1] *= 2.5; } }
    const sum = q.tab.reduce((a, e) => a + e[1], 0); q.sum = sum; q.t = (sum > 0.01 ? waitFor(sum, bait, this.lv, R()) : 24) * (isA(this.m, 'fisher') ? MORE.bite : 1) * k; q.nib = 1;
  }
  _eaten() { const b = this.bait; if (!b || BAIT[b].kept) return; this.m.take(b === 'fish' ? this._small() : b, 1); if (!this.m.has(b)) this.H.say(`That was the last of the ${BAIT[b].n.toLowerCase().replace(/^a /, '')}. The hook is bare.`, true); this.H.hud.fresh(); }
  _hook(q) {
    const H = this.H, e = this.W.pick(q.tab, R()); q.bite = 0; if (!e) { H.line3 = null; return; } const id0 = fishId(e.s), k = kindOf(id0), more = clamp(this.lv * 0.012 + (isA(this.m, 'fisher') ? 0.35 : 0), 0, 1), [kg, g] = sizeUp(k, R(), R(), more); q.kind = k; q.kg = kg; q.id = fishId(e.s, g); if (!BAIT[this.bait].kept) this._eaten(); H.app.sound.play('water', 1); H.fx.emit('splash', q.x, q.y + 0.2, q.z, 10, { speed: 2, up: 4 });
    if (kg < 0.55 || longOf(k, kg) < 0.34) { H.line3 = null; this.land(q); return; } q.f = new Fight({ kg, hold: this.rod.hold, far: Math.max(4, Math.hypot(q.x - H.h.x, q.z - H.h.z)), run: this.rod.run, lv: this.lv }); q.dir = Math.atan2(q.x - H.h.x, q.z - H.h.z); q.sway = R() * 6; if (!this.taught) { this.taught = 1; H.say(H.r.pad.touch ? 'It is on! Hold the strike button to reel. Let go when the line sings.' : 'It is on! Hold the mouse button to reel. Let go when the line sings.', true); }
  }
  _lose(t) { const H = this.H; H.line3 = null; H.hud.reel(null); H.say(t, true); H.app.sound.play('tap', 0.5); }
  // It is out of the water.
  land(q) {
    const H = this.H, m = this.m, I = ITEMS[q.id], k = q.kind, where = this._where(), had = note(m.album, q.id, q.kg, this.l.year, where); H.hud.reel(null); H.act = { id: 'reel', a: 0 }; const n = 1 + (q.kg < 0.6 && R() < 0.12 + this.lv * 0.01 ? 1 : 0) + (q.kg < 0.9 && isA(m, 'fisher') ? MORE.fish(R()) : 0); H.give(q.id, n, true); H.learn('fishing', 4 + Math.min(40, I.v * 0.35)); H.hud.caught({ id: q.id, n, kg: q.kg, long: longOf(k, q.kg), first: had.first, best: had.best }); H.app.sound.play(had.first || had.best || I.grade === 2 ? 'bless' : 'water', had.first ? 0.5 : 0.8); H.app.changed();
  }
  _where() { let b = null, m = 420; const h = this.H.h; for (const t of this.l.towns) { const d = Math.hypot(t.x - h.x, t.z - h.z); if (d < m) { m = d; b = t; } } return b ? `near ${b.name}` : 'far from any town'; }
  // ---- the net
  cast() {
    const H = this.H, m = this.m, to = this.water(8.5); if (H.cool > 0) return; if (!to) { H.say('Look at water near you to throw the net.'); return; } if (!m.tired(m.weapon().tire)) { H.hud.puff(); return; } H.cool = m.weapon().rate; H.act = { id: 'throw', a: 0, k: 0.6 }; H.app.sound.play('swing', 0.6); this.nets.push({ x: to[0], y: to[1], z: to[2], t: -0.42, fx: H.h.x, fy: H.h.y + 1.3, fz: H.h.z, yaw: R() * 6 });
  }
  _netted(q) {
    const H = this.H, S = H.L.shoals, got = new Map(), most = 4 + Math.floor(this.lv / 7) + (isA(this.m, 'fisher') ? 2 : 0); H.app.sound.play('water', 0.9); H.fx.emit('splash', q.x, q.y + 0.1, q.z, 14, { ring: 1.6, speed: 1.6, up: 2 }); let kg = 0; const add = (s) => { const id = fishId(s, R() < 0.05 ? 1 : 0), k = id && kindOf(id); if (!k || k.kg > 14) return false; got.set(id, (got.get(id) || 0) + 1); kg += k.kg; return true; };
    if (S && S.list) for (let i = 0, n = 0; n < most && i < 24; i++) { const e = S.near(q.x, q.y - 1.6, q.z, 3.4); if (!e || e.y < q.y - 5) break; if (add(e.s.s)) n++; S.take(e); } if (!got.size && R() < 0.4) { const p = this.place(q.x, q.z), e = p && this.W.pick(bites(this.W.table(p, H.app.time, this.W.small), { bait: '', at: 1, d: p.d, season: seasonOf(this.l.year) }), R()); if (e) add(e.s); }
    if (!got.size) { H.say('The net comes up empty. Look for a shoal near the top.'); return; } let w = 0; for (const [id, n] of got) { const had = note(this.m.album, id, kindOf(id).kg, this.l.year, this._where(), n); H.give(id, n, true); w += ITEMS[id].v * n; H.hud.caught({ id, n, kg: kindOf(id).kg * n, first: had.first, net: 1 }); } H.learn('fishing', 3 + Math.min(16, w * 0.3)); H.app.changed();
  }
  // ---- a blade under water. True when something was hit.
  spear(w) {
    const H = this.H, h = H.h, S = H.L.shoals; if (!S || !S.list || h.mode !== 'swim') return false; const p = H.r.pitch || 0, f = [-Math.sin(H.r.yaw) * Math.cos(p), Math.sin(p), -Math.cos(H.r.yaw) * Math.cos(p)], y = h.y + 1.1; let e = null; for (const d of [0.7, 1.3, w.reach * 0.7, w.reach]) { const q = S.near(h.x + f[0] * d, y + f[1] * d, h.z + f[2] * d, 0.55 + 0.25 * d * 0.5 + (w.wet ? 0.3 : 0)); if (q && (!e || q.d < e.d)) e = q; } if (!e) return false; S.take(e); H.fx.emit('bubble', e.x, e.y * H.app.god.vexNow(), e.z, 8, { spread: 0.25, speed: 0.6, up: 0.4 });
    const id0 = fishId(e.s.s); if (!id0) return true; const k = kindOf(id0), [kg, g] = sizeUp(k, R(), R(), this.lv * 0.01), id = fishId(e.s.s, g), had = note(this.m.album, id, kg, this.l.year, this._where()); H.give(id, 1, true); H.learn('fishing', 3 + Math.min(20, ITEMS[id].v * 0.3)); H.hud.caught({ id, n: 1, kg, long: longOf(k, kg), first: had.first, best: had.best }); H.app.sound.play('hit', 0.4); H.app.changed(); return true;
  }
  // ---- pots
  hoursOf(p) { return Math.max(0, (this.l.year - (p.at0 || 0)) * HOURS); }
  pots(p) { const W = this.W, at = this.place(p.x, p.z); return at ? potted(W, at, this.hoursOf(p), seedFrom(`${Math.round(p.x * 10)}|${Math.round(p.z * 10)}|${Math.round((p.at0 || 0) * 1000)}`)) : []; }
  hauling(p) { const n = this.pots(p).reduce((a, e) => a + e[1], 0); return { t: n ? `Haul up the crab pot, ${n} inside` : 'Haul up the crab pot', hot: n > 0, go: () => this.haul(p) }; }
  haul(p) { const H = this.H, l = this.pots(p); H.act = { id: 'bend', a: 0 }; H.app.sound.play('water', 0.8); H.fx.emit('splash', p.x, p.y + 0.1, p.z, 8, { speed: 1.4, up: 2 }); if (!l.length) { const h = this.hoursOf(p); if (h < POT.each) { H.say(`Nothing yet. ${h < 1 ? 'It needs some hours.' : `It has been down for ${Math.round(h)} hour${Math.round(h) > 1 ? 's' : ''}.`} You take it along.`); H.unset(p); return; } H.say('Nothing crawls about down there. Try another place.'); H.unset(p); return; }
    let w = 0; for (const [id, n] of l) { const k = H.give(id, n, true); if (!k) return; w += ITEMS[id].v * n; const had = note(this.m.album, id, kindOf(id).kg, this.l.year, this._where(), n); H.hud.caught({ id, n, kg: kindOf(id).kg * n, first: had.first, net: 1 }); } p.at0 = this.l.year; H.learn('fishing', 2 + Math.min(20, w * 0.25)); H.app.changed(); }
  // ---- what goes on by itself
  tick(dt) {
    const H = this.H, q = H.line3, h = H.h; for (let i = this.nets.length - 1; i >= 0; i--) { const n = this.nets[i], was = n.t; n.t += dt; if (was < 0 && n.t >= 0) this._netted(n); if (n.t > 1.6) this.nets.splice(i, 1); }
    if (!q) return; const off = Math.hypot(q.x - h.x, q.z - h.z), rod = this.m.weapon().fish && this.rod; if (!rod || h.mode === 'swim' || h.mode === 'fly' || H.r.visit.on || (!q.f && off > rod.far + 9)) { if (q.f) this._lose('The line has gone slack, and the fish with it.'); else H.line3 = null; return; }
    if (q.f) { this._fight(q, dt, h); return; }
    if (q.bite > 0) { q.bite -= dt; if (q.bite <= 0) { q.late = true; const b = this.bait; if (b && !BAIT[b].kept && R() < 0.6) this._eaten(); const t = q.t; this._wait(q); q.late = true; q.t = Math.max(q.t, t); } return; }
    q.t -= dt; if (q.nib && q.t < 1.3 && q.t > 0 && q.sum > 0.01) { q.nib = 0; q.dip = 0.35; H.fx.emit('splash', q.x, q.y + 0.03, q.z, 2, { speed: 0.5, up: 0.6 }); } if (q.dip > 0) q.dip -= dt; if (q.t < 0) { if (!(q.sum > 0.01)) { this._wait(q); q.t = 22; H.say(!q.p ? 'This water is too shallow for anything to bite.' : this.W.dead ? 'Nothing has ever lived in this water.' : 'Nothing that hunts at this depth wants what is on your hook. Try another depth or another bait.'); return; } q.bite = 1.15 + this.lv * 0.006; H.app.sound.play('water', 0.7); H.fx.emit('splash', q.x, q.y + 0.05, q.z, 6, { speed: 1, up: 1.5 }); H.aimT = 0; }
  }
  _fight(q, dt, h) {
    const H = this.H, f = q.f, was = f.runs, e = f.tick(dt, !!H.held); q.sway += dt * (f.runs ? 1.5 : 0.5); q.dir += Math.cos(q.sway) * dt * (f.runs ? 0.34 : 0.1); const x = h.x + Math.sin(q.dir) * f.far, z = h.z + Math.cos(q.dir) * f.far, s = H.w.sample(x, z, 1); if (s.water > s.h + 0.2) { q.x = x; q.z = z; q.y = s.water + 0.02; } else q.dir -= Math.cos(q.sway) * dt * 0.8;
    if (f.runs && (!was || R() < dt * 5)) { H.fx.emit('splash', q.x, q.y + 0.05, q.z, was ? 3 : 9, { speed: 1.4 + f.force, up: 2 + 2 * f.force }); if (!was) H.app.sound.play('water', 0.5 + 0.4 * f.force); } if (f.tens > 0.86 && R() < dt * 9) H.app.sound.play('tap', 0.25 + 0.3 * f.tens); if (H.held && this.m.breath > 1 && !this.m.divine) this.m.breath = Math.max(1, this.m.breath - dt * (1.5 + 4 * f.pull)); if (H.act.id !== 'reel' && H.held) H.act = { id: 'reel', a: 0 };
    const known = !!this.m.album[q.kind.id]; H.hud.reel({ n: known ? q.kind.s.name : q.kg > 40 ? 'Something huge' : q.kg > 6 ? 'Something heavy' : 'Something lively', tens: f.tens, far: f.far, runs: f.runs, tired: f.tired });
    if (e === 'won') { H.line3 = null; H.fx.emit('splash', q.x, q.y + 0.2, q.z, 16, { speed: 2.4, up: 4 }); this.land(q); } else if (e) { H.learn('fishing', 2); this._lose(e === 'snap' ? `The line snaps. It was ${kgText(q.kg)}, at least.` : e === 'out' ? 'There is no more line on your rod, and off it goes.' : 'Too much slack. The hook came loose.'); }
  }
  signs(out) {
    const q = this.H.line3, t = this.H.h.t; if (q) out.push({ k: 'FLOAT', out: 1, s: 2.2, x: q.x, y: q.y - (q.f ? 0.16 + 0.06 * Math.sin(t * 24) : q.bite > 0 ? 0.12 + 0.05 * Math.sin(t * 30) : q.dip > 0 ? 0.06 : 0.02 * Math.sin(t * 2)), z: q.z });
    if (this.m && this.m.held === 'net' && !this.nets.length && !this.H.h.boat && !this.H.r.first) { const h = this.H.h, b = this.H.r.body, y = b && b.yaw !== undefined ? b.yaw : this.H.r.yaw + Math.PI, c = Math.cos(y), s = Math.sin(y); out.push({ k: 'NETFOLD', out: 1, x: h.x - c * 0.3 + s * 0.06, y: h.y + 0.86, z: h.z + s * 0.3 + c * 0.06, yaw: y }); }
    for (const n of this.nets) { const u = clamp(1 + n.t / 0.42, 0, 1); out.push(n.t < 0 ? { k: 'NETOUT', out: 1, x: n.fx + (n.x - n.fx) * u, y: n.fy + (n.y - n.fy) * u + Math.sin(u * 3.14) * 1.4, z: n.fz + (n.z - n.fz) * u, yaw: n.yaw + u * 3, s: 0.25 + 0.75 * u } : { k: 'NETOUT', out: 1, x: n.x, y: n.y + 0.04 - Math.max(0, n.t - 0.5) * 0.9, z: n.z, yaw: n.yaw, s: Math.max(0.2, 1 - Math.max(0, n.t - 0.5) * 0.7) }); }
  }
}
export { kgText, cmText };
