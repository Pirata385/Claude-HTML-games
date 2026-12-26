const test = require('node:test');
const assert = require('node:assert/strict');
const { invertPixels, fitSize } = require('../inverter.js');

const one = (rgb, opts) => Array.from(invertPixels(new Uint8ClampedArray([...rgb, 255]), opts)).slice(0, 3);
const LUZ = { luz: true }, COR = { cor: true }, AMBOS = { luz: true, cor: true };

// A spread of colours covering the whole cube, including the extremes.
const samples = [];
for (let r = 0; r <= 255; r += 51)
  for (let g = 0; g <= 255; g += 51)
    for (let b = 0; b <= 255; b += 51) samples.push([r, g, b]);
samples.push([1, 254, 128], [200, 100, 50]);

test('luz swaps black and white', () => {
  assert.deepEqual(one([0, 0, 0], LUZ), [255, 255, 255]);
  assert.deepEqual(one([255, 255, 255], LUZ), [0, 0, 0]);
});

test('luz turns a dark red into a light red', () => {
  assert.deepEqual(one([100, 0, 0], LUZ), [255, 155, 155]);
});

test('cor turns red into cyan', () => {
  assert.deepEqual(one([255, 0, 0], COR), [0, 255, 255]);
});

test('cor keeps the lightness of a mixed colour', () => {
  assert.deepEqual(one([200, 100, 50], COR), [50, 150, 200]);
});

test('cor leaves greys alone', () => {
  for (const v of [0, 30, 128, 255]) assert.deepEqual(one([v, v, v], COR), [v, v, v]);
});

test('both together give the plain negative', () => {
  for (const [r, g, b] of samples) assert.deepEqual(one([r, g, b], AMBOS), [255 - r, 255 - g, 255 - b]);
});

test('each inversion applied twice restores the original exactly', () => {
  for (const rgb of samples) {
    assert.deepEqual(one(one(rgb, LUZ), LUZ), rgb);
    assert.deepEqual(one(one(rgb, COR), COR), rgb);
  }
});

test('nothing selected changes nothing, alpha is kept and the input is not modified', () => {
  const input = new Uint8ClampedArray([10, 20, 30, 0, 40, 50, 60, 77]);
  assert.deepEqual(Array.from(invertPixels(input, {})), Array.from(input));
  const out = invertPixels(input, AMBOS);
  assert.equal(out[3], 0);
  assert.equal(out[7], 77);
  assert.deepEqual(Array.from(input), [10, 20, 30, 0, 40, 50, 60, 77]);
});

test('fitSize keeps small images and shrinks huge ones to the pixel limit', () => {
  assert.deepEqual(fitSize(800, 600, 1e6), { width: 800, height: 600 });
  assert.deepEqual(fitSize(4000, 2000, 2e6), { width: 2000, height: 1000 });
});
