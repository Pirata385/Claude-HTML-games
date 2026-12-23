// What a cut through a world looks like from the ground: a canyon with fire at its bottom, all the way round. Cuts that
// were made from outside are dug when somebody comes down for the first time.
import { along } from './seam.js';
import { onMap } from './globe.js';
import { B } from '../world/biomes.js';
export const WIDE = 11; // half the width, metres
// Places on the flat map, close enough to each other to make one canyon.
export function course(cut, side) { const o = []; for (const p of along(cut, WIDE * 0.75 / (side / Math.PI))) { const q = onMap(Math.atan2(p[0], p[2]), Math.asin(Math.max(-1, Math.min(1, p[1]))), side), w = o[o.length - 1]; if (!w || Math.hypot(q[0] - w[0], q[1] - w[1]) > WIDE * 0.5) o.push(q); } return o; }
// Returns the box of land that changed.
export function dig(world, cut) {
  const l = course(cut, world.m.side), lim = world.edge - 1, tops = l.map(([x, z]) => world.sample(x, z, 1).h0), E = world.edits; let b = null; const add = (q) => { if (q) b = b ? { x0: Math.min(b.x0, q.x0), z0: Math.min(b.z0, q.z0), x1: Math.max(b.x1, q.x1), z1: Math.max(b.z1, q.z1) } : { ...q }; };
  E.quiet(() => { l.forEach(([x, z], i) => { if (Math.abs(x) > lim || Math.abs(z) > lim) return; const s = (t, r, o) => add(E.stamp(world, t, x, z, r, 1, o)); s('gash', WIDE, { top: tops[i], depth: 900, dry: true }); s('biome', WIDE * 1.08, { biome: B.ASH, keep: B.LAVA }); s('biome', WIDE * 0.72, { biome: B.LAVA }); s('forest', WIDE * 1.6, { clear: true }); }); }); return { box: b, way: l };
}
