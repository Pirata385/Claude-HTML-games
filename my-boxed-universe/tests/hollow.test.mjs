// Below the ground: whoever is struck, thrown or pushed stays between floor, walls and ceiling, and nobody comes out on the grass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Life } from '../src/life/life.js';
import { Crowd } from '../src/life/crowd.js';
import { Dolls } from '../src/life/dolls.js';
import { poseHuman } from '../src/creatures/human.js';
import { planDeep, Deep } from '../src/world/deep.js';
import { bottom, edge, hurl, release, shove } from '../src/life/hollow.js';
const M = new Float32Array(16 * 12); poseHuman({ ph: 0.2, sp: 0, run: 0, t: 1, a: 0, act: '', seed: 0.3 }, M, 0); const FIGURES = { bodyOf: () => ({ M: M.slice(), scale: 1 }) };
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, who = { name: 'Bones', sex: 0, age: 30, roll: 0.4 };
const w = makeWorld('x3', 'medium'); w.deep = new Deep(planDeep(w)); const l = new Life(w); l.opt.beasts = 'none'; const D = (x, y, z) => w.density(x, y, z);
const crowd = (rnd, d = D) => { const c = new Crowd({ ground: (x, z) => { const s = w.sample(x, z, 1); return { h: s.h, water: s.water }; }, density: d, trees: () => [], random: rnd }); c.setLife(l); c.limit = 0; c.below = true; return c; };
const foe = (c, x, y, z, o = {}) => { const a = c.host({ type: 'p', role: 'foe', job: 'soldier', cave: true, x, y, z, who, age: 30, hp: 1e6, still: true, ...o }); a.y = y; return a; };
// Free spots in rooms, close to their walls, and in the passages between them.
const spots = (b, rnd) => { const o = []; for (const r of b.rooms) for (let i = 0; i < 5; i++) { const a = rnd() * 6.283, m = 0.2 + rnd() * 0.33, c = Math.cos(b.d.yaw), s = Math.sin(b.d.yaw), u = Math.cos(a) * r.w * m, v = Math.sin(a) * r.l * m; o.push([r.x + u * c + v * s, r.y, r.z - u * s + v * c]); } for (const p of b.parts) if (p.t === 1) for (const t of [0.2, 0.5, 0.8]) o.push([p.ax + p.dx * p.l * t, p.ay + (p.by - p.ay) * t, p.az + p.dz * p.l * t]); return o.map(([x, y, z]) => [x, bottom(D, x, y + 1, z, 3), z]).filter((q) => q[1] !== null && D(q[0], q[1] + 1.6, q[2]) < 0); };
const line = (d, a, b) => { for (let i = 0; i <= 6; i++) { const k = i / 6; if (d(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 0.5, a[2] + (b[2] - a[2]) * k) > 0.12 /* the edge of a pillar may be brushed */) return false; } return true; };
const clear = (d, a, b) => line(d, a, b) || [[b[0], a[1], a[2]], [a[0], a[1], b[2]]].some((m) => line(d, a, m) && line(d, m, b)); // or round a corner, along the wall
// One blow, and then every frame of it: never in the rock, never through it.
function follow(c, a, secs, d, doll, note) {
  const dolls = doll ? new Dolls(FIGURES, () => 0, () => -1e9, d) : null; for (let t = 0; t < secs; t += 1 / 30) {
    const was = [a.x, a.y, a.z]; if (a.dead) c._corpse(a, 1 / 30); else if (a.v) c._tossed(a, 1 / 30); else if (a.stun > 0) c._down(a, 1 / 30); else if (!c.fight.act(a, 1 / 30)) c.fight.idle(a, 1 / 30); if (dolls) dolls.update(1 / 30, [a], l, { x: a.x, y: a.y, z: a.z }, { dolls: 9, dollFar: 80, actNear: 20 });
    const now = [a.x, a.y, a.z]; assert.ok(d(a.x, a.y + 0.5, a.z) <= 0.03, `${note}: in the rock after ${t.toFixed(2)} s`); assert.ok(clear(d, was, now), `${note}: through the wall after ${t.toFixed(2)} s, ${was.map((v) => v.toFixed(1))} to ${now.map((v) => v.toFixed(1))}`); if (dolls && a.doll && a.doll.s) for (let i = 0; i < a.doll.p.length; i += 3) assert.ok(d(a.doll.p[i], a.doll.p[i + 1], a.doll.p[i + 2]) <= 0.02, `${note}: a limb in the wall`);
  }
}
const BLOWS = { 'a knock': [4.2, 3.4], 'a gust': [26, 6.6], 'an updraft': [3, 18], 'a throw': [21, 4], 'the ground shaking': [15, 14.7] };
for (const [name, v] of Object.entries(BLOWS)) test(`${name} in mines, crypts and halls leaves everybody below, body and limbs`, () => {
  const rnd = dice(7); let n = 0; for (const b of w.deep.all) for (const [x, y, z] of spots(b, rnd).filter((_, i) => i % 5 === 0)) { const c = crowd(rnd), a = foe(c, x, y, z), g = rnd() * 6.283; c.toss(a, [Math.cos(g) * v[0], v[1], Math.sin(g) * v[0]]); follow(c, a, 3.5, D, true, `${b.d.k} ${x.toFixed(0)},${z.toFixed(0)}`); n++; } assert.ok(n > 25, `${n}`);
});
test('those who are pushed, and the dead, stay where air is', () => { const rnd = dice(3); for (const b of w.deep.all) for (const [x, y, z] of spots(b, rnd)) { const c = crowd(rnd), a = foe(c, x, y, z), g = rnd() * 6.283; a.shove = [Math.cos(g) * 15, Math.sin(g) * 15]; a.flinch = 0.8; follow(c, a, 1.2, D, false, 'pushed'); c._die(a, [Math.sin(g) * 12, 6, Math.cos(g) * 12]); follow(c, a, 2, D, false, 'dead'); } });
// Two rooms with a wall of forty centimetres between them.
const two = (x, y, z) => (y > 0 && y < 2.6 && Math.abs(z) < 3 && ((x > -6 && x < 0) || (x > 0.4 && x < 6)) ? -1 : 1);
test('a thin wall holds, too, and so does a low ceiling', () => { for (const v of [[26, 4, 0], [40, 0, 3], [9, 18, 1]]) { const c = crowd(dice(5), two), a = foe(c, -0.8, 0, 0); c.toss(a, v); follow(c, a, 4, two, true, `${v}`); assert.ok(a.x < 0 && a.y < 0.3, `${a.x} ${a.y}`); } const c = crowd(dice(5), two), a = foe(c, -0.8, 0, 0); assert.equal(shove(two, a, 3, 0), false); assert.ok(a.x < 0); });
test('nobody climbs through the rock: who is inside it comes back into the nearest hollow or stays', () => { const c = crowd(dice(5), two), a = foe(c, -6.8, 0, 0); assert.equal(c._base(a, 0.9).h, 0); assert.ok(release(two, a) && a.x > -6 && Math.abs(a.y) < 0.05, `${a.x} ${a.y}`); const b = foe(c, 40, 0, 0); assert.ok(!release(two, b)); for (let i = 0; i < 90; i++) c._floor(b, 1 / 30); assert.ok(Math.abs(b.y) < 1e-6); assert.equal(bottom(two, 40, 1, 0), null); assert.ok(Math.abs(edge(two, -3, 0, 1, -1)) < 0.03); const v = [0, -5, 0], q = foe(c, -3, 1.5, 0); let down = false; for (let i = 0; i < 40 && !down; i++) down = hurl(two, q, v, 1 / 30); assert.ok(down && Math.abs(q.y) < 0.03); });
