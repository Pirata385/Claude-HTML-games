import test from 'node:test';
import assert from 'node:assert/strict';
import { packBox, unpackBox } from '../src/save/file.js';
import { generateMacro, defaultParams, GEN_VERSION } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { previewOf } from '../src/terrain/preview.js';
const params = { ...defaultParams(), seed: 'lamp', size: 'small' }, w = new World(generateMacro(params), new Edits());
w.edits.begin(); w.edits.stamp(w, 'raise', 20, 30, 25, 0.8, {}); w.edits.dig(10, w.height(10, 10), 10, 5); w.edits.commit();
const box = { v: 1, gen: GEN_VERSION, name: 'Paper Valley — é', params, time: 14.5, cycle: true, bright: 1.2, cam: { x: 1, z: 2, D: 300, yaw: 0.5, pitch: 0.7 }, edits: w.edits.serialize(), preview: previewOf(w), created: 1, played: 2, minutes: 3 };

test('a box survives export and import with the same terrain', async () => {
  const back = await unpackBox(await packBox(box)); assert.equal(back.name, box.name); assert.deepEqual(back.params, params); assert.deepEqual(back.cam, box.cam); assert.deepEqual([...back.edits], [...box.edits]); assert.equal(back.preview.h.length, box.preview.h.length);
  const v = new World(generateMacro(back.params), Edits.parse(back.edits)); for (let i = 0; i < 300; i++) { const x = -200 + (i * 37) % 400, z = -200 + (i * 91) % 400; assert.equal(v.height(x, z), w.height(x, z)); }
});
test('damaged, cut or foreign files are refused with a clear message', async () => {
  const good = new Uint8Array(await packBox(box)); const flip = good.slice(); flip[flip.length >> 1] ^= 0x5a;
  await assert.rejects(unpackBox(flip.buffer), /damaged/i); await assert.rejects(unpackBox(good.slice(0, good.length - 200).buffer), /damaged/i); await assert.rejects(unpackBox(new TextEncoder().encode('hello there, not a box').buffer), /not a box/i); await assert.rejects(unpackBox(new ArrayBuffer(0)), /not a box/i);
});
test('nonsense values inside a valid file are brought back into range', async () => {
  const back = await unpackBox(await packBox({ ...box, name: 'x'.repeat(500), time: 'NaN', bright: 99, params: { ...params, size: 'galaxy', land: 7 } })); assert.ok(back.name.length <= 40); assert.ok(back.time >= 0 && back.time < 24); assert.ok(back.bright <= 2); assert.equal(back.params.size, 'small'); assert.ok(back.params.land <= 0.92);
});
