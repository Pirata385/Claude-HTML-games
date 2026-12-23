import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Life } from '../src/life/life.js';
import { Crowd } from '../src/life/crowd.js';
import { Rng } from '../src/core/rng.js';
const w = new World(generateMacro({ ...defaultParams(), seed: 'lamp', size: 'small' }), new Edits());
// A plain with water where `wet` says so. depth in metres.
const plain = (wet) => { const l = new Life(w); l.opt.beasts = 'none'; const r = new Rng(3), c = new Crowd({ ground: (x, z) => { const d = wet(x, z); return { h: d > 0 ? -d : 0.3, water: 0 }; }, trees: () => [], random: () => r.next() }, 200); c.setLife(l); return c; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Lives for a while and says how far each one turned in all, and in the worst five seconds.
const turns = (c, a, secs, keep) => { let was = a.yaw, sum = 0; const win = []; let worst = 0; for (let i = 0; i < secs * 30; i++) { if (keep) keep(a); c.update(1 / 30, 0, 0, 10, true); const d = wrap(a.yaw - was); was = a.yaw; sum += Math.abs(d); win.push(d); if (win.length > 150) win.shift(); worst = Math.max(worst, Math.abs(win.reduce((p, q) => p + q, 0))); } return { sum, worst }; };
const beast = (c, spec, x, z, o = {}) => c.host({ type: 'b', spec, home: { x, z, n: 3, s: spec }, x, z, own: true, ...o });
const river = (x) => (Math.abs(x) < 3.5 ? 1.2 - Math.abs(x) * 0.2 : 0);
test('a beast that wants to cross a river does not spin on its bank', () => { for (const spec of ['deer', 'mammoth', 'horse']) { const c = plain(river), a = beast(c, spec, -9, 0); const t = turns(c, a, 24, (q) => { if (q.there) q.there = false; q.tx = 12; q.tz = 2; q.wait = 5; q.late = 0; q.meal = 99; }); assert.ok(t.worst < 5.5, `${spec}: turned ${t.worst.toFixed(1)} rad one way within five seconds`); assert.ok(t.sum < 40, `${spec}: ${t.sum.toFixed(0)} rad in all`); } });
test('one that stands in the water walks out of it', () => { for (const [x, z] of [[0, 0], [2, 5], [-1.5, -4]]) { const c = plain(river), a = beast(c, 'deer', -12, 0); a.x = x; a.z = z; a.hx = 1e9; a.tx = -12; a.tz = 0; a.there = false; const t = turns(c, a, 8); assert.ok(river(a.x) <= 0.1, `still in the water at ${a.x.toFixed(1)}`); assert.ok(t.worst < 6.3, `${t.worst.toFixed(1)} rad`); } });
test('fright at the water sends it along the bank, not round in circles', () => { const c = plain(river), a = beast(c, 'deer', -5, 0); const t = turns(c, a, 6, (q) => { q.fear = 3; q.fx = -14; q.fz = q.z; }); assert.ok(t.worst < 5.5, `${t.worst.toFixed(1)} rad`); assert.ok(Math.hypot(a.x + 5, a.z) > 6, 'it got away'); });
test('on a small island or a spit it calms down instead of turning for ever', () => { const isle = (x, z) => (Math.hypot(x, z) > 4 ? 1.5 : 0), c = plain(isle), a = beast(c, 'mammoth', 0, 0); const t = turns(c, a, 40, (q) => { if (q.there && q.wait < 1) { q.there = false; q.tx = 30; q.tz = 0; } }); assert.ok(t.sum / 40 < 0.9, `${(t.sum / 40).toFixed(2)} rad a second`); assert.ok(t.worst < 7); });
test('fish in a pool turn wide, and not on the spot', () => { const pool = (x, z) => (Math.hypot(x, z) < 11 ? 5 : 0), c = plain(pool), a = beast(c, 'dolphin', 0, 0, { water: true }); const t = turns(c, a, 40); assert.ok(pool(a.x, a.z) > 0, 'still in the water'); assert.ok(t.sum / 40 < 0.9, `${(t.sum / 40).toFixed(2)} rad a second`); });
test('a fish in a narrow river swims up and down it', () => { const c = plain((x) => (Math.abs(x) < 4 ? 5 - Math.abs(x) : 0)), a = beast(c, 'dolphin', 0, 0, { water: true }); const t = turns(c, a, 40); assert.ok(Math.abs(a.x) < 4.5, `${a.x}`); assert.ok(t.sum / 40 < 0.8, `${(t.sum / 40).toFixed(2)} rad a second`); });
