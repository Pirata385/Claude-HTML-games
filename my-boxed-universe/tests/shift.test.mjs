// From a person into a dragon: at one end the person, at the other the dragon, and no jump between them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBody } from '../src/creatures/body.js';
import { GENOMES } from '../src/creatures/genomes.js';
import { poseBody } from '../src/creatures/pose.js';
import { poseHero } from '../src/creatures/human.js';
import { azRig } from '../src/creatures/azhuran.js';
import { BODIES } from '../src/creatures/dragons.js';
import '../src/creatures/species.js';
import { girth } from '../src/life/doll.js';
import { plan, shift, partOf } from '../src/creatures/shift.js';
const spot = (M, b, p) => [0, 4, 8].map((o) => M[b * 12 + o] * p[0] + M[b * 12 + o + 1] * p[1] + M[b * 12 + o + 2] * p[2] + M[b * 12 + o + 3]), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), K = 1.6;
const made = (id, wings) => { const { rig, skin } = buildBody(GENOMES[id], 1); rig.flesh = girth(skin, rig); const n = rig.bones.length, D = new Float32Array(n * 12), H = new Float32Array(azRig.bones.length * 12); poseBody(rig, { ph: 0, sp: 0, run: 0, t: 1, seed: 1, g: 0, lie: 0, dead: 0, atk: 0, jaw: 0, air: 0, look: 0, turn: 0, pitch: 0, roll: 0, flap: 0 }, D, 0); poseHero({ t: 1, air: '', tilt: 0, roll: 0, boost: 0, ph: 0, sp: 0, run: 0, act: '', a: 0, charge: 0, aim: 0, look: 0 }, H, 0, azRig); const pl = plan(rig, skin, wings); return { rig, D, H, pl, at: (u) => { const d = new Float32Array(n * 12), h = new Float32Array(azRig.bones.length * 12); shift(pl, rig, D, H, 1 / K, u, d, 0, h, 0, azRig); return { d, h }; } }; };
const ALL = Object.keys(BODIES).flatMap((id) => [[id, false], [id, true]]);
test('at the end every bone is where the dragon has it, and at the start inside the person', () => {
  for (const [id, wings] of ALL) { const q = made(id, wings), a = q.at(0), z = q.at(1); for (let i = 0; i < q.D.length; i++) assert.ok(Math.abs(z.d[i] - q.D[i]) < 1e-3, `${id} ${i}`); q.rig.bones.forEach((b, i) => { const [x, y, w] = spot(a.d, i, [b.x, b.y, b.z]).map((v) => v * K); assert.ok(Math.abs(x) < (wings ? 0.8 : 0.4) && y > -0.05 && y < 2 && Math.abs(w) < 1.1, `${id}${wings ? ' with wings' : ''}: bone ${i} at ${[x, y, w].map((v) => v.toFixed(2))}`); }); for (let i = 0; i < 13 * 12; i++) if (![3, 7, 11].includes(i % 12)) assert.ok(Math.abs(a.h[i] - q.H[i]) < 0.12, `${id}: the person stands as before, ${i}`); }
});
test('nothing breaks and nothing jumps on the way, and both bodies go together', () => {
  for (const [id, wings] of ALL) { const q = made(id, wings), n = q.rig.bones.length, N = 50, pos = (M) => q.rig.bones.map((b, i) => spot(M, i, [b.x, b.y, b.z])); let was = null, whole = 0; const size = Math.max(...pos(q.D).map((p) => far(p, [0, 1, 0]))); for (let s = 0; s <= N; s++) { const { d, h } = q.at(s / N); assert.ok(d.every(Number.isFinite) && h.every(Number.isFinite), `${id} ${s}`); const now = pos(d); if (was) { const m = Math.max(...now.map((p, i) => far(p, was[i]))); assert.ok(m < size * 0.09, `${id}${wings ? 'w' : ''} at ${s / N}: ${m.toFixed(2)} of ${size.toFixed(1)}`); whole += m; } was = now;
    q.rig.bones.forEach((b, i) => { if (b.p >= 0 && !q.pl.P[i].ride) { const p = spot(d, b.p, [b.x, b.y, b.z]), e = q.pl.P[b.p]; if (e && e.next === i) assert.ok(far(p, now[i]) < size * 0.02 + 0.02, `${id}: ${b.p} holds on to ${i} at ${s / N}`); } });
    const head = spot(h, 2, [0, 1.6, -0.01]).map((v) => v / K); assert.ok(far(head, now[q.rig.head]) < 0.05 + size * 0.02, `${id}: one head at ${s / N}`); if (q.pl.feet.length) { const low = Math.min(...q.pl.feet.map((f) => Math.min(spot(d, f, q.pl.rest[f].end)[1], now[f][1]))); assert.ok(low > -0.25 && low < 0.45, `${id}: on the ground at ${s / N}: ${low}`); } } assert.ok(whole > size * 0.3); assert.ok(n > 10); }
});
test('the tail is first, the wings are last, and all of it is done at the end', () => { assert.ok(partOf('tail', 0.25) > partOf('body', 0.25) && partOf('body', 0.4) > partOf('wing', 0.4)); for (const p of ['tail', 'body', 'fore', 'hind', 'neck', 'head', 'wing', 'more']) { assert.equal(partOf(p, 0), 0); assert.equal(partOf(p, 1), 1); } });
