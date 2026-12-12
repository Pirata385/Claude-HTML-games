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

test('regeneration brings hp back, closes wounds, mends bones and grows lost parts back (the belly first)', () => {
  const D = HR.Damage;
  const b = D.newBody();
  D.apply(b, { part: 'chest', type: 'slash', amount: 14 }, { rng: () => 0.5 });   // an open wound
  D.apply(b, { part: 'legFN', type: 'crush', amount: 6 }, { rng: () => 0.5 });    // a broken leg
  D.apply(b, { part: 'tail', type: 'slash', amount: 99 }, { rng: () => 0.5 });    // severed
  D.apply(b, { part: 'belly', type: 'slash', amount: 99 }, { rng: () => 0.5 });   // cut in half: the bum and back legs go too
  assert.ok(b.halved && b.parts.butt.gone && b.parts.legBN.gone && b.parts.legFN.broken);
  const hp0 = b.parts.chest.hp;
  const first = D.regen(b, D.REGEN.amount);
  assert.strictEqual(first.regrown, 'belly', 'the belly grows back first');
  assert.ok(first.unhalved && !b.halved);
  assert.ok(b.parts.chest.hp > hp0, 'hp comes back');
  const grown = [];
  for (let i = 0; i < 40; i++) { const r = D.regen(b, D.REGEN.amount); if (r.regrown) grown.push(r.regrown); }
  assert.ok(grown.indexOf('butt') < grown.indexOf('legBN') && grown.indexOf('butt') < grown.indexOf('tail'), 'a part before what hangs from it: ' + grown);
  for (const k of D.ORDER) { assert.ok(!b.parts[k].gone, k + ' is back'); assert.strictEqual(b.parts[k].hp, b.parts[k].max, k + ' full'); }
  assert.strictEqual(b.parts.chest.marks.length, 0, 'the wound closed');
  assert.ok(!b.parts.legFN.broken, 'the bone mended');
  assert.strictEqual(D.locomotion(b).mode, 'run');
  // a dead body stays dead
  const d = D.newBody();
  D.apply(d, { part: 'head', type: 'crush', amount: 999 }, { rng: () => 0.5 });
  assert.strictEqual(D.regen(d, 5).changed, false);
});

test('burns build up: a singed part that keeps burning past half its health chars', () => {
  const b = D.newBody();
  const r = rng();
  const outs1 = D.apply(b, hit('chest', 'burn', 3.2), { rng: r });
  assert.deepStrictEqual(kinds(outs1), ['singe']);
  let last = [];
  for (let i = 0; i < 4; i++) last = D.apply(b, hit('chest', 'burn', 3.2), { rng: r });
  assert.ok(b.parts.chest.hp < b.parts.chest.max * 0.6);
  for (let i = 0; i < 2; i++) last = D.apply(b, hit('chest', 'burn', 3.2), { rng: r });
  assert.ok(kinds(last).includes('char'), 'charred: ' + kinds(last));
  assert.strictEqual(b.parts.chest.charred, 2);
});
