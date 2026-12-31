// The render distance: what is too far away is not drawn, and it goes and comes little by little.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Builds } from '../src/render/builds.js';
import { Terrain } from '../src/terrain/manager.js';
import { K } from '../src/build/kinds.js';
import { PRESETS } from '../src/save/settings.js';
const B = Object.assign(Object.create(Builds.prototype), { _size: (k) => ({ tall: k === K.SKY ? 42 : 7 }) }), at = (k, x, y = 0) => B._there(k, [x, 0, 0, 1], { x: 0, y, z: 0 }, 1);
test('a house sinks into the ground towards the end of what is drawn, a tower is seen from farther away', () => { B.most = 400; assert.equal(at(K.BRICK, 300), 1); const a = at(K.BRICK, 360), b = at(K.BRICK, 385); assert.ok(a < 1 && b < a && b > 0); assert.equal(at(K.BRICK, 401), 0); assert.equal(at(K.SKY, 500), 1); assert.equal(at(K.SKY, 740), 0); B.most = 1e9; assert.equal(at(K.BRICK, 5000), 1, 'whoever looks from above the box sees all of it'); });
test('from high up one still sees what lies below', () => { for (const q of Object.values(PRESETS)) { B.most = q.townFar; assert.ok(at(K.BRICK, 0, 212) > 0.9, 'a town under somebody who flies 212 metres up'); assert.equal(at(K.BRICK, q.townFar * 1.05, 212), 0); } });
test('plants of a square that is too far away are left out, near ones never', () => { const T = Object.assign(Object.create(Terrain.prototype), { woodFar: 320 }), n = (x) => ({ woods: [x, 0, 0, x + 64, 20, 64] }), c = { x: 0, y: 2, z: 30 }; assert.equal(T._gone(n(200), c, 1), false); assert.equal(T._gone(n(319), c, 1), false); assert.equal(T._gone(n(350), c, 1), true); assert.equal(T._gone(n(-60), { ...c, y: 230 }, 1), false); T.woodFar = 1e9; assert.equal(T._gone(n(9000), c, 1), false); });
