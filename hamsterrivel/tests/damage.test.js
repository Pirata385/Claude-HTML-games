const test = require('node:test');
const assert = require('node:assert');
const HR = require('./load')();
const D = HR.Damage;
const rng = () => HR.rng(7);
const hit = (part, type, amount, extra) => Object.assign({ part, type, amount }, extra || {});
const kinds = (outs) => [...outs].map((o) => o.k);

test('a light slash scratches, a medium one opens a wound, a heavy one severs', () => {
  let b = D.newBody();
  assert.deepStrictEqual(kinds(D.apply(b, hit('legFN', 'slash', 2), { rng: rng() })), ['scratch']);
  b = D.newBody();
  assert.deepStrictEqual(kinds(D.apply(b, hit('legFN', 'slash', 5), { rng: rng() })), ['wound']);
  b = D.newBody();
  const outs = D.apply(b, hit('legFN', 'slash', 14), { rng: rng() });
  assert.deepStrictEqual(kinds(outs), ['sever']);
  assert.ok(b.parts.legFN.gone);
  assert.strictEqual(outs[0].removed[0].part, 'legFN');
});

test('accumulated slashes escalate to a sever', () => {
  const b = D.newBody();
  const r = rng();
  const seen = [];
  for (let i = 0; i < 6 && !b.parts.tail.gone; i++) seen.push(...kinds(D.apply(b, hit('tail', 'slash', 2.5), { rng: r })));
  assert.ok(seen.includes('scratch') || seen.includes('wound'));
  assert.ok(b.parts.tail.gone, 'tail severed after repeated cuts');
});

test('crush: bruise, then broken bone, then burst', () => {
  let b = D.newBody();
  assert.deepStrictEqual(kinds(D.apply(b, hit('legBN', 'crush', 2), { rng: rng() })), ['bruise']);
  b = D.newBody();
  assert.deepStrictEqual(kinds(D.apply(b, hit('legBN', 'crush', 6), { rng: rng() })), ['break']);
  assert.ok(b.parts.legBN.broken);
  b = D.newBody();
  assert.deepStrictEqual(kinds(D.apply(b, hit('butt', 'crush', 40), { rng: rng() })), ['burst']);
  assert.ok(b.parts.butt.gone && b.parts.tail.gone && b.parts.legBN.gone && b.parts.legBF.gone, 'children go with the butt');
});

test('pierce pins, burn chars, shock stuns', () => {
  let b = D.newBody();
  assert.ok(kinds(D.apply(b, hit('chest', 'pierce', 12), { rng: rng() })).includes('pin'));
  b = D.newBody();
  assert.deepStrictEqual(kinds(D.apply(b, hit('belly', 'burn', 10), { rng: rng() })), ['char']);
  assert.strictEqual(b.parts.belly.charred, 2);
  b = D.newBody();
  assert.ok(kinds(D.apply(b, hit('chest', 'shock', 4), { rng: rng() })).includes('stun'));
});

test('cutting the belly bisects the hamster, who survives and crawls on the front paws', () => {
  const b = D.newBody();
  const outs = D.apply(b, hit('belly', 'slash', 30), { rng: rng() });
  assert.ok(kinds(outs).includes('bisect'));
  assert.ok(!kinds(outs).includes('death'));
  assert.ok(b.halved && !D.isDead(b));
  const loco = D.locomotion(b);
  assert.strictEqual(loco.mode, 'crawl');
  assert.strictEqual(loco.speed, 0.45);
  assert.ok(!loco.incap);
});

test('death: the head or chest destroyed', () => {
  let b = D.newBody();
  assert.ok(kinds(D.apply(b, hit('head', 'crush', 40), { rng: rng() })).includes('death'));
  b = D.newBody();
  assert.ok(kinds(D.apply(b, hit('chest', 'slash', 40), { rng: rng() })).includes('death'));
  b = D.newBody();
  D.apply(b, hit('head', 'slash', 10), { rng: rng() });
  assert.ok(!D.isDead(b), 'a cut on the head is survivable');
});

test('locomotion follows the legs that are left', () => {
  const b = D.newBody();
  assert.strictEqual(D.locomotion(b).mode, 'run');
  b.parts.legFN.gone = true;
  assert.deepStrictEqual([D.locomotion(b).mode, D.locomotion(b).speed], ['limp', 0.75]);
  b.parts.legBN.gone = true; b.parts.legBF.gone = true;
  assert.deepStrictEqual([D.locomotion(b).mode, D.locomotion(b).speed], ['drag', 0.4 * Math.min(1, 1 / 2 + 0.3)]);
  const c = D.newBody(); c.parts.legFN.gone = true; c.parts.legFF.gone = true;
  assert.strictEqual(D.locomotion(c).mode, 'hop');
  for (const k of ['legBN', 'legBF']) c.parts[k].gone = true;
  const w = D.locomotion(c);
  assert.strictEqual(w.mode, 'worm'); assert.ok(w.incap, 'no legs: incapacitated');
  assert.ok(D.locomotion(D.newBody(), { stun: 0.5 }).incap, 'stunned: incapacitated');
});

test('the cage is safe: no severing, no broken bones, no death', () => {
  for (const type of ['slash', 'crush', 'pierce', 'burn', 'shock', 'blast', 'bite', 'fall']) {
    for (const part of D.ORDER) {
      const b = D.newBody();
      const outs = D.apply(b, hit(part, type, 999), { rng: rng(), safe: true });
      for (const o of outs) assert.match(o.k, /^(scratch|wound|hole|bruise|singe|char|stun|spill)$/, type + ' on ' + part + ' gave ' + o.k);
      assert.ok(!D.isDead(b) && !b.parts[part].gone && !b.parts[part].broken && b.eye === 0 && b.teeth === 0, type + ' on ' + part);
    }
  }
});

test('pack/unpack round-trips the body', () => {
  const b = D.newBody();
  const r = rng();
  D.apply(b, hit('legFN', 'slash', 14), { rng: r });
  D.apply(b, hit('belly', 'burn', 10), { rng: r });
  D.apply(b, hit('head', 'crush', 9), { rng: r });
  const u = D.unpack(JSON.parse(JSON.stringify(D.pack(b))));
  assert.strictEqual(u.parts.legFN.gone, true);
  assert.strictEqual(u.parts.belly.charred, 2);
  assert.strictEqual(u.eye + u.teeth, b.eye + b.teeth);
  assert.strictEqual(u.parts.belly.marks.length, b.parts.belly.marks.length);
});
