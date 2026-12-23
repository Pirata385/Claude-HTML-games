// Aiming over the shoulder in narrow places: what is behind the head is never the target.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { ahead, through } from '../src/hero/sight.js';
// A tunnel deep in the rock, twenty metres long.
const w = makeWorld('x3', 'small', { mountains: 0.4 }), P = (() => { for (let i = 0; i < 4000; i++) { const x = Math.sin(i * 1.7) * 150, z = Math.cos(i * 0.9) * 150, s = w.sample(x, z, 1); if (s.h > 12 && s.h > s.water + 5) return [x, s.h - 11, z]; } return null; })(); w.edits.act('t', () => { for (let i = 0; i <= 20; i++) w.edits.dig(P[0], P[1], P[2] - i, 1.7); });
const eye = [P[0], P[1] + 0.3, P[2] - 3];
test('a wall between the camera and the head is not what one looks at', () => { const cam = [P[0] + 0.5, P[1] + 0.8, P[2] - 1.2], d = [0, 0, -1], behind = { x: P[0] + 1.4, y: P[1] + 0.9, z: P[2] - 2.2, t: 1 }, g = ahead(w, behind, eye, cam, d, 100); assert.ok(g, 'the end of the tunnel'); assert.ok(g.z < eye[2] - 12, `it ends ahead, at ${eye[2] - g.z} m`); assert.ok(Math.abs(g.t - (cam[2] - g.z)) < 0.01); });
test('what lies ahead stays what it is', () => { const hit = { x: P[0], y: P[1], z: P[2] - 9, t: 7 }; assert.equal(ahead(w, hit, eye, [P[0], P[1] + 1, P[2]], [0, 0, -1], 100), hit); assert.equal(ahead(w, null, eye, [0, 0, 0], [0, 0, -1], 100), null); });
test('a wall right beside the head does not turn the ray aside', () => { const side = { x: P[0] + 1.5, y: P[1] + 0.3, z: P[2] - 4.4, t: 2 }, g = ahead(w, side, eye, [P[0] + 0.5, P[1] + 0.8, P[2] - 1.2], [0, 0, -1], 100); assert.ok(Math.abs(g.x - eye[0]) < 0.05, `it leaves the line by ${g.x - eye[0]} m`); });
test('a line meets the walls of a house where they stand', () => { const c = Math.cos(0.6), s = Math.sin(0.6), o = { x: 10, z: 0, hx: 3, hz: 2, c, s }, [a, b] = through(o, 0, 0, 1, 0); assert.ok(a > 5.5 && a < 8.5 && b > 11.5 && b < 14.5, `${a} ${b}`); for (const t of [a, b]) { const X = t - 10, u = X * c, v = -X * s; assert.ok(Math.abs(Math.abs(u) - 3) < 1e-6 || Math.abs(Math.abs(v) - 2) < 1e-6); } assert.equal(through(o, 0, 6, 1, 0), null); assert.deepEqual(through({ x: 5, z: 0, r: 1 }, 0, 0, 1, 0), [4, 6]); const q = through(o, 10, 0, 1, 0); assert.ok(q[0] < 0 && q[1] > 0, 'from inside'); });
