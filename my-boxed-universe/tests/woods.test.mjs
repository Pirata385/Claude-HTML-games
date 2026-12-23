import test from 'node:test'; import assert from 'node:assert/strict';
import { Woods } from '../src/life/woods.js';
import { makeFlora } from '../src/plants/flora.js';
import { P } from '../src/plants/types.js';
// A little wood on flat ground, with everything that draws or sounds replaced by counters.
function wood(n = 12) {
  const flora = makeFlora({ seed: 'w', heat: 0, rain: 0, strange: 0 }), props = []; for (let i = 0; i < n; i++) props.push({ x: (i % 4) * 6, z: (i >> 2) * 6, y: 2, type: i % 2 ? P.OAK : P.PINE, scale: 1, rot: 5, tint: 0xffffff, q: 0.3 + i * 0.002 });
  const loose = [], L = { world: { flora }, life: { year: 60 }, loose: { add: (kind, key, x, y, z, o) => { loose.push({ kind, x, y, z, ...o }); return o; } }, fx: { emit() {} } }, app = { terrain: { woods() {}, treesNear: (x, z, r) => props.filter((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r && !(W.grove.at(p.x, p.z) || {}).fell).sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2).map((p) => [p.x, p.z]), propAt: (x, z) => props.find((p) => p.x === x && p.z === z) || null }, god: { vexNow: () => 1, cur: { x: 9, z: 6, D: 30 } }, gfx: { cam: { position: { x: 0, y: 0, z: 0 } } }, sound: { play() {} }, changed() {} }; L.app = app; const W = new Woods(L); W.show(null); return { W, props, loose };
}
test('a gale fells some trees, breaks branches off others and leaves the rest', () => { const { W, props, loose } = wood(); const n = W.blast(9, 6, 14, 0.6, [6, 0]); assert.ok(n > 0); assert.ok(loose.length > 0 && loose.length <= 12); assert.ok(W.grove.size > 0 && W.grove.size <= props.length); });
test('lightning takes the tree it hits, and only that one', () => { const { W, loose } = wood(); assert.ok(W.struck(0.5, 0.2)); assert.equal(W.grove.size, 1); assert.ok(loose.length >= 1); assert.equal(W.struck(200, 200), false); });
test('what falls is limited, however large the storm', () => { const { W, loose } = wood(80); for (let i = 0; i < 6; i++) W.blast(9, 20, 90, 1); assert.ok(loose.length <= 6 * 8, `${loose.length}`); });
test('the card tells kind, age and what the tree went through', () => { const { W, props } = wood(); const p = props[1]; W.snap(p, 3); const a = W.about(p); assert.match(a.text, /years? old, [\d.]+ m tall/); assert.match(a.text, /Lost 1 branch\./); assert.equal(a.name, W.flora[P.OAK].name); W.fell(p); assert.equal(W.about(p), null, 'nothing stands there now'); });
import { Loose } from '../src/hero/loose.js';
import { Geo } from '../src/render/geo.js';
test('shapes of fallen trees do not outlive their world', () => { const l = new Loose({ world: {} }), size = (b) => b.mesh.geometry.getAttribute('position').count, a = l.add('tree', '0|1|2|', 0, 0, 0, { make: () => new Geo().blob([0, 0, 0], 1, [9, 9, 9]) }), n = size(a); assert.equal(size(l.add('tree', '0|1|2|', 0, 0, 0, { make: () => assert.fail('made twice') })), n); l.clear(); const b = l.add('tree', '0|1|2|', 0, 0, 0, { make: () => new Geo().blob([0, 0, 0], 1, [9, 9, 9], 0, 1) }); assert.notEqual(size(b), n, 'another world, another tree'); });
