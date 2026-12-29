// The little world of the box that opens before the menu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { little, heightAt } from '../src/basement/little.js';
import { PN } from '../src/terrain/preview.js';
import { P, PROP_COUNT } from '../src/plants/types.js';
test('it is whole: land, sea and snow, always the same, and it fits into its box', () => {
  const p = little(), q = little(); assert.deepEqual(p, q); assert.equal(p.h.length, PN * PN); assert.equal(p.c.length, PN * PN * 3); assert.ok(p.h.every((v) => v >= 0 && v < 0.5)); let sea = 0, snow = 0, green = 0; for (let i = 0; i < p.c.length; i += 3) { const [r, g, b] = p.c.subarray(i, i + 3); if (b > r + 90) sea++; else if (r > 240 && b > 240) snow++; else if (g > r + 30 && g > b + 60) green++; } const all = PN * PN; assert.ok(sea > all * 0.15 && sea < all * 0.5 && snow > all * 0.005 && green > all * 0.25, [sea, snow, green, all].join());
});
test('trees and houses stand on dry land, and every tree is found under its kind', () => {
  const p = little(), dry = (x, z) => Math.abs(x) < 0.5 && Math.abs(z) < 0.5 && heightAt(x, z).wet < 0.1; assert.equal(p.start.length, PROP_COUNT + 1); assert.equal(p.start[PROP_COUNT] * 8, p.props.length); for (let i = 0; i < p.props.length; i += 8) assert.ok(dry(p.props[i], p.props[i + 2]), `tree ${i / 8}`); for (let i = 0; i < p.homes.length; i += 8) assert.ok(dry(p.homes[i], p.homes[i + 2]) && p.homes[i + 5] >= 0, `house ${i / 8}`); assert.ok(p.start[P.PINE + 1] > p.start[P.PINE] && p.start[P.OAK + 1] > p.start[P.OAK]);
});
