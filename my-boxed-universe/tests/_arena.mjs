// A plain on which the arts of the elements are tried out without a screen.
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Life } from '../src/life/life.js';
import { Crowd } from '../src/life/crowd.js';
import { ArtWorld } from '../src/life/arts.js';
import { ARTS } from '../src/mortal/elements.js';
const w = new World(generateMacro({ ...defaultParams(), seed: 'x3', size: 'medium' }), new Edits());
// A flat plain at height 0, with a lake where z < -30 and a cliff at x > 60. The caster stands at the origin and looks along +x.
export const setup = (o = {}) => {
  const l = new Life(w); l.opt.beasts = 'none'; const ground = (x, z) => ({ h: z < -30 ? -4 : 0, water: z < -30 ? -0.2 : -99 }), c = new Crowd({ ground, trees: () => [], random: () => 0.5 }); c.setLife(l); c.limit = 60; const log = { fx: 0, rays: [], sounds: [], lit: [], out: [], grown: [], cut: [], bites: [], flings: [], breaths: 0, funnels: [], held: [], dropped: [], carved: [], raised: [], lava: [], fetched: [], disarmed: [], dim: null };
  const W = new ArtWorld({ crowd: c, fx: { emit: (k, x, y, z, n = 1) => { assert.ok([x, y, z].every(Number.isFinite), k); log.fx += n; }, ray: (...q) => log.rays.push(q) }, sound: (...q) => log.sounds.push(q), lens: () => {}, flame: () => {}, density: (x, y, z) => (x > 60 ? 1 : ground(x, z).h - y), sample: (x, z) => ground(x, z), ignite: (...q) => log.lit.push(q), quench: (...q) => log.out.push(q), grow: (...q) => log.grown.push(q), cut: (...q) => { log.cut.push(q); return false; }, breath: () => log.breaths++, fling: (...q) => log.flings.push(q), rnd: () => 0.5, funnel: (...q) => log.funnels.push(q), hold: (...q) => log.held.push(q), drop: (id) => log.dropped.push(id), carve: (...q) => log.carved.push(q), raise: (...q) => log.raised.push(q), lava: (...q) => log.lava.push(q), dim: (k, mine) => { log.dim = [k, mine]; }, fetch: (...q) => log.fetched.push(q), disarm: (...q) => log.disarmed.push(q), shake: () => {}, shine: () => {} });
  c.arts = W; const me = { x: 0, y: 0, z: 0, hp: 50, hist: [], jump: null, dash: null, state: {} }, F = c.fight; F.me = { x: 0, y: 0, z: 0 }; F.onBite = (a, d, el) => log.bites.push([a, d, el]);
  const C = (id, q = {}) => ({ me: true, id, el: ARTS[id].el, k: 1, at: () => ({ o: [me.x, me.y + 1.4, me.z], d: q.d || [1, 0, 0], feet: [me.x, me.y, me.z] }), mark: q.mark || null, spare: (b) => !!(b.pet || b.role === 'friend'), hit: (b, d, e) => { me.hist.push([b, d]); return F.strike(b, d, 'me', e); }, heal: (n) => { me.hp += n; }, lift: (v) => { me.up = v; }, dash: (d, v, t) => { me.dash = [d, v, t]; }, jump: (x, y, z) => { me.jump = [x, y, z]; me.x = x; me.z = z; }, state: (k, t) => { me.state[k] = t; }, ...q.c });
  const man = (x, z = 0, q = {}) => { const a = c.host({ type: 'p', role: q.role || 'foe', job: 'soldier', who: { name: 'x', sex: 0, age: 30, roll: 0.3 }, age: 30, x, z, hp: 100, hate: 30, i: 1, ...q }); a.y = ground(x, z).h; a.yaw = q.yaw === undefined ? Math.PI / 2 : q.yaw; /* towards -x */ return a; }, run = (s, dt = 0.05) => { for (let t = 0; t < s; t += dt) W.update(dt); }; return { l, c, F, W, C, me, log, man, run, ...o };
};
