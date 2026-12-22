// A generated world for tests that need real land; the slow part is kept between calls.
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
const kept = {};
export const makeWorld = (seed = 'lamp', size = 'small', o = {}) => { const k = seed + size + JSON.stringify(o); return new World(kept[k] || (kept[k] = generateMacro({ ...defaultParams(), seed, size, ...o })), new Edits()); };
