'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');
const G = load(['core', 'materials', 'rig', 'spritegen']);

function legPart() {
  // a 6x20 leg drawn straight down from (3,0)
  const w = 8, h = 22, px = new Array(w * h).fill(0);
  for (let y = 1; y < 21; y++) for (let x = 2; x < 6; x++) px[y * w + x] = 0xff884422;
  return { id: 'L', type: 'leg', w, h, px, pivot: [4, 1], parent: 'T', attach: [8, 14], layer: 1, joint: 0.5, bend: 1 };
}
function torsoPart() {
  const w = 16, h = 16, px = new Array(w * h).fill(0);
  for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) px[y * w + x] = 0xff3366aa;
  return { id: 'T', type: 'torso', w, h, px, pivot: [8, 8], parent: null, attach: [0, 0], layer: 1 };
}
const opaque = (p) => p.px.filter((v) => v).length;

test('limbs split into two segments that keep every pixel exactly once', () => {
  const leg = legPart();
  const sp = G.splitPart(leg);
  assert.strictEqual(sp.segs.length, 2);
  let total = 0;
  const seen = new Uint8Array(leg.w * leg.h);
  for (const s of sp.segs) for (let i = 0; i < s.mask.length; i++) if (s.mask[i]) { total++; seen[i]++; }
  assert.strictEqual(total, opaque(leg));
  for (let i = 0; i < seen.length; i++) assert.ok(seen[i] <= 1);
  assert.ok(Math.abs(sp.L - 19) <= 1.5, 'length ' + sp.L);
  assert.ok(Math.abs(sp.restAng - Math.PI / 2) < 0.15, 'leg points down');
});

test('tails split into 4 to 8 chained segments', () => {
  const w = 40, h = 8, px = new Array(w * h).fill(0);
  for (let y = 2; y < 6; y++) for (let x = 1; x < 39; x++) px[y * w + x] = 0xff00ff00;
  const tail = { id: 'tl', type: 'tail', w, h, px, pivot: [1, 4], parent: 'T', attach: [2, 8], layer: 0 };
  const sp = G.splitPart(tail);
  assert.ok(sp.segs.length >= 4 && sp.segs.length <= 8);
  const total = sp.segs.reduce((a, s) => a + s.mask.reduce((b, v) => b + v, 0), 0);
  assert.strictEqual(total, opaque(tail));
});

test('two-bone IK reaches reachable targets and keeps bone lengths', () => {
  for (const [tx, ty] of [[10, 25], [-8, 20], [0, 30], [15, 5]]) {
    const r = G.ik2(0, 0, tx, ty, 16, 16, 1);
    assert.ok(Math.abs(Math.hypot(r.kx, r.ky) - 16) < 1e-6);
    assert.ok(Math.abs(Math.hypot(r.ex - r.kx, r.ey - r.ky) - 16) < 1e-6);
    assert.ok(Math.hypot(r.ex - tx, r.ey - ty) < 1e-6, 'reaches ' + tx + ',' + ty);
  }
  const far = G.ik2(0, 0, 100, 0, 16, 16, 1);
  assert.ok(Math.hypot(far.ex, far.ey) <= 32 + 1e-6);
});

test('a rig walks on flat ground without NaNs and plants its feet', () => {
  for (const design of G.PRESETS.map((p) => p.make())) {
    const rig = new G.Rig(design);
    const groundY = 200;
    const st = { x: 0, y: groundY - rig.box.y1, vx: 80, vy: 0, f: 1, aim: 0, grounded: true, time: 0, ground: (x, y0, y1) => (y1 >= groundY && y0 <= groundY ? groundY : null) };
    for (let i = 0; i < 180; i++) { st.time += 1 / 60; st.x += st.vx / 60; rig.update(1 / 60, st); }
    for (const p of rig.parts) for (const s of p.segs) {
      assert.ok(Number.isFinite(s.wx) && Number.isFinite(s.wy) && Number.isFinite(s.rho), design.name + ' ' + p.type);
    }
    for (const p of rig.parts) if (p.type === 'leg' && p.foot.planted) assert.ok(Math.abs(p.foot.y - groundY) <= 1.5, design.name + ' foot at ' + p.foot.y);
  }
});

test('body stats follow the drawn body', () => {
  const T = torsoPart(), L = legPart();
  const legless = G.bodyStats(new G.Rig({ name: 'a', parts: [T] }));
  const L2 = Object.assign(legPart(), { id: 'L2', layer: 0 });
  const legged = G.bodyStats(new G.Rig({ name: 'b', parts: [T, L, L2] }));
  assert.ok(legged.speed > legless.speed, 'legs make it faster');
  assert.ok(legged.legs === 2 && legless.legs === 0);
  const w = 30, h = 20, px = new Array(w * h).fill(0);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) if (y < 20 - x / 2) px[y * w + x] = 0xffeeeeee;
  const wing = { id: 'W', type: 'wing', w, h, px, pivot: [1, 18], parent: 'T', attach: [6, 4], layer: 0 };
  const winged = G.bodyStats(new G.Rig({ name: 'c', parts: [T, L, L2, wing] }));
  assert.ok(winged.flight !== 'none');
  assert.ok(winged.maxHp > legless.maxHp);
});

test('pixel damage removes pixels and severs a limb that loses most of them', () => {
  const rig = new G.Rig({ name: 'd', parts: [torsoPart(), legPart()] });
  const st = { x: 50, y: 50, vx: 0, vy: 0, f: 1, aim: 0, grounded: false, time: 0, ground: () => null };
  rig.update(1 / 60, st);
  const leg = rig.parts.find((p) => p.type === 'leg');
  const before = leg.alive;
  const s = leg.segs[0];
  const pt = G.segToWorld(s, rig.f, s.start[0], s.start[1] + 3);
  const hit = rig.hit(pt.x, pt.y, 2);
  assert.ok(hit && hit.part === leg);
  const removed = rig.damage(hit, 3, 20);
  assert.ok(removed.length > 0 && leg.alive === before - removed.length);
  let gibs = null;
  for (let k = 0; k < 40 && !gibs; k++) {
    for (const sg of leg.segs) {
      const p = G.segToWorld(sg, rig.f, sg.start[0], sg.start[1] + 4);
      const h = rig.hit(p.x, p.y, 6);
      if (h && h.part === leg) { rig.damage(h, 6, 30); gibs = rig.checkSever(leg); if (gibs) break; }
    }
  }
  assert.ok(gibs && gibs.length >= 1, 'leg severed');
  assert.ok(leg.lost);
  rig.restore();
  assert.ok(!leg.lost && leg.alive === leg.total);
});

test('designs survive the export code round trip', () => {
  const d = G.PRESETS[0].make();
  const back = G.Design.decode(G.Design.encode(d));
  assert.strictEqual(back.parts.length, d.parts.length);
  for (let i = 0; i < d.parts.length; i++) {
    const a = d.parts[i], b = back.parts[i];
    assert.strictEqual(a.type, b.type);
    assert.strictEqual(a.w, b.w);
    assert.strictEqual(JSON.stringify(Array.from(a.px)), JSON.stringify(Array.from(b.px)));
    assert.strictEqual(JSON.stringify(a.pivot), JSON.stringify(b.pivot));
  }
});
