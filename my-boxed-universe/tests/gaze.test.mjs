import test from 'node:test';
import assert from 'node:assert/strict';
import { through, eyes } from '../src/mortal/gaze.js';
const at = (yaw, pitch, o = {}) => ({ r: { first: true, head: [0, 1.62, 0], yaw, pitch, pad: { touch: false }, ...o } });
test('out of one’s own eyes only what is looked at counts', () => {
  const bench = [0, 0, -1.6, 0.95, 0.9]; assert.ok(eyes(at(0, -0.6), ...bench), 'down at the bench'); assert.ok(!eyes(at(0, 0), ...bench), 'over it'); assert.ok(!eyes(at(1.4, -0.6), ...bench), 'beside it'); assert.ok(!eyes(at(Math.PI, -0.6), ...bench), 'the other way');
  const man = [0.2, 0, -2, 0.42, 1.9]; assert.ok(eyes(at(0, 0), ...man)); assert.ok(!eyes(at(0.6, 0), ...man)); assert.ok(!eyes(at(0, 0.6), ...man), 'at the sky over his head'); const herb = [0, 0, -0.9, 0.55, 0.5]; assert.ok(!eyes(at(0, 0), ...herb)); assert.ok(eyes(at(0, -0.9), ...herb)); assert.ok(eyes(at(0, -1.5), 0, 0, 0.1, 0.55, 0.5), 'at one’s own feet');
  assert.ok(!through([0, 1.6, 0], [0, 0, -1], 0, 0, -30, 1, 3), 'too far away'); assert.ok(through([0, 1.6, 0], [0, -1, 0], 0.1, 0, 0, 0.5, 0.3)); assert.ok(!through([0, 1.6, 0], [0, 1, 0], 0.1, 0, 0, 0.5, 0.3));
});
test('from behind, through a glass and before there is a head everything is as it was', () => { const far = [5, 0, 5, 0.1, 0.1]; assert.ok(eyes(at(0, 0, { first: false }), ...far)); assert.ok(eyes({ ...at(0, 0), scoping: true }, ...far)); assert.ok(eyes({ r: { first: true } }, ...far)); assert.ok(eyes({}, ...far)); assert.ok(!eyes(at(0, 0), ...far)); });
test('a finger aims less well than a mouse', () => { const q = [0.62, 0, -2, 0.42, 1.9]; assert.ok(!eyes(at(0, 0), ...q)); assert.ok(eyes(at(0, 0, { pad: { touch: true } }), ...q)); });
