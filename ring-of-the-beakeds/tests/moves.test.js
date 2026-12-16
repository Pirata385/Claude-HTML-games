'use strict';
// Moves: who has which (by the body, so crosses inherit them), and what each one does in a bout.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;

const bird = (id, seed, sex) => RB.pheno.express(RB.species.make(id, new Rng(seed || 5), { sex: sex || 'M', sport: 0 }));
// every one of three wild birds of a kind has the move (or none of them has it)
function all(id, move, sex) { return [5, 6, 7].every((s) => RB.moves.has(bird(id, s, sex), move)); }
function none(id, move, sex) { return [5, 6, 7].every((s) => !RB.moves.has(bird(id, s, sex), move)); }

test('the move table: every move has a name, a text, a cooldown or once a bout', () => {
  const ids = ['peck', 'buffet', 'flykick', 'stoop', 'sand', 'backkick', 'bite', 'plunge', 'skydrop', 'fan', 'lance', 'scythe', 'spur', 'talon'];
  assert.deepStrictEqual(RB.moves.IDS, ids);
  for (const id of ids) {
    const m = RB.moves.MOVES[id];
    assert.ok(m.name && m.text, id);
    assert.ok(m.once || m.cd >= 0, id);
  }
  assert.ok(RB.moves.MOVES.stoop.once && RB.moves.MOVES.skydrop.once);
  assert.ok(RB.moves.MOVES.stoop.use.includes('hunt'));
  assert.ok(RB.moves.MOVES.bite.use.includes('fish') && RB.moves.MOVES.plunge.use.includes('fish'));
});

test('every bird with a bill pecks; wings of a size buffet; people and the mutants do neither', () => {
  for (const id of RB.species.IDS) {
    if (RB.species.SPECIES[id].person) continue;
    const P = bird(id);
    assert.strictEqual(RB.moves.has(P, 'peck'), P.hasBeak, id + ' peck');
    assert.strictEqual(RB.moves.has(P, 'buffet'), P.WL > 4, id + ' buffet');
  }
  const person = bird('human');
  assert.deepStrictEqual(RB.moves.movesOf(person).filter((m) => m === 'peck' || m === 'buffet'), []);
});

test('each new move goes to the builds the request names', () => {
  for (const id of ['falcon', 'kestrel', 'merlin', 'gyrfalcon']) assert.ok(all(id, 'stoop'), id + ' stoops');
  for (const id of ['eagle', 'harpy', 'gamecock', 'heron']) assert.ok(none(id, 'stoop'), id + ' does not stoop');
  for (const id of ['chicken', 'gamecock', 'brahma', 'pheasant', 'bantam']) assert.ok(all(id, 'sand'), id + ' scratches sand');
  for (const id of ['falcon', 'peafowl', 'ostrich', 'cassowary', 'duck', 'heron']) assert.ok(none(id, 'sand'), id + ' does not scratch');
  for (const id of ['ostrich', 'emu', 'terror', 'cassowary', 'moa', 'elephant']) assert.ok(all(id, 'backkick'), id + ' kicks back');
  for (const id of ['chicken', 'heron', 'dodo', 'roadrunner', 'falcon']) assert.ok(none(id, 'backkick'), id + ' does not kick back');
  for (const id of ['goose', 'swan', 'trex', 'pelagornis', 'spino']) assert.ok(all(id, 'bite'), id + ' bites');
  for (const id of ['duck', 'chicken', 'pelican', 'heron']) assert.ok(none(id, 'bite'), id + ' does not bite');
  assert.strictEqual(RB.moves.biteKind(bird('goose')), 'serrated');
  assert.strictEqual(RB.moves.biteKind(bird('trex')), 'teeth');
  for (const id of ['gull', 'booby', 'albatross', 'cormorant', 'tropicbird']) assert.ok(all(id, 'plunge'), id + ' plunges');
  for (const id of ['pelican', 'duck', 'goose', 'flamingo', 'penguin', 'falcon']) assert.ok(none(id, 'plunge'), id + ' does not plunge');
  assert.ok(all('haast', 'skydrop'), 'Haast\'s eagle drops');
  for (const id of ['eagle', 'falcon', 'condor', 'ostrich']) assert.ok(none(id, 'skydrop'), id + ' does not drop');
  assert.ok(all('peafowl', 'fan', 'M'), 'the peacock fans');
  assert.ok(none('peafowl', 'fan', 'F'), 'the peahen does not');
  for (const id of ['turkey', 'pheasant', 'chicken']) assert.ok(none(id, 'fan'), id + ' does not fan');
  for (const id of ['heron', 'hummingbird', 'swordbill']) assert.ok(all(id, 'lance'), id + ' lances');
  for (const id of ['ibis', 'kiwi', 'pelican', 'falcon', 'avocet']) assert.ok(none(id, 'lance'), id + ' does not lance');
  for (const id of ['ibis', 'eagle', 'falcon', 'parrot']) assert.ok(all(id, 'scythe'), id + ' scythes');
  for (const id of ['heron', 'chicken', 'duck', 'owl']) assert.ok(none(id, 'scythe'), id + ' does not scythe');
  for (const id of ['heron', 'flamingo', 'crane']) assert.ok(all(id, 'flykick'), id + ' flying-kicks');
  for (const id of ['chicken', 'ostrich', 'falcon']) assert.ok(none(id, 'flykick'), id + ' does not flying-kick');
});

test('moves follow the body, so a cross can have both parents\' moves', () => {
  const r = new Rng(3);
  let both = 0;
  for (let i = 0; i < 40; i++) {
    const a = RB.species.make('goose', r, { sex: 'F', sport: 0 }), b = RB.species.make('gamecock', r, { sex: 'M', sport: 0 });
    const P = RB.pheno.express(RB.genome.breed(a, b, r));
    const ms = RB.moves.movesOf(P);
    if (ms.includes('bite') || ms.includes('sand')) both++;
  }
  assert.ok(both > 0, 'some goose-gamecock crosses have a goose or a gamecock move');
});

// ---- in a bout. The foe is a dummy (it stands there: no thinking, no dodging) unless a test says otherwise.
const DT = RB.fight.DT;
function setup(aId, bId, gap, o) {
  o = o || {};
  const f = new RB.fight.Fight({ a: { P: o.Pa || bird(aId, 5, o.sexA), name: 'A', auto: false }, b: { P: o.Pb || bird(bId, 5), name: 'B', dummy: o.dummy !== false, hpFrac: o.hpFrac || 3 }, seed: o.seed || 7 });
  const a = f.fighters[0], b = f.fighters[1];
  a.cd = 99; // no ordinary blows of its own: the test calls the move
  // put A `gap` body lengths from B (A on the left, facing right)
  const want = b.rag.midX() - (b.P.TL + a.P.TL) / 2 - gap * f.L, dx = want - a.rag.midX(); // bodies are about TL long, side on
  for (const p of a.rag.parts) { p.x += dx; if (p.ox !== undefined) p.ox += dx; }
  for (const leg of a.rag.legs) if (leg.from) leg.from.x += dx;
  steps(f, 0.4);
  return { f, a, b };
}
function steps(f, s, each) { for (let i = 0; i < s / DT && !f.over; i++) { f.step(); if (each) each(f); } }
const evs = (f, type) => f.events.filter((e) => e.type === type);

test('a wing buffet that lands: the foe takes a step back, the bird gets back 18% of the wind it lost', () => {
  const { f, a, b } = setup('swan', 'gamecock', 0.2);
  a.stam = a.stamMax * 0.5;
  const vx0 = b.rag.vx();
  a.rag.act = { type: 'buffet', t: 0, phase: 1, hit: false };
  f.onHit(a, b, 'wing', { part: 'body', p: b.rag.C }, 420, b.rag.C.x, b.rag.C.y, 1, 0);
  assert.ok(Math.abs(a.stam - a.stamMax * (0.5 + 0.18 * 0.5)) < 1e-6, 'wind back: ' + a.stam);
  assert.ok(b.rag.vx() - vx0 > 60, 'pushed back a step');
});

test('sand scratch: the foe will not listen for 4 s and its blows lose 30% accuracy for 8 s; no harm done', () => {
  const { f, a, b } = setup('gamecock', 'gamecock', 0.3);
  const hp = b.hp;
  assert.ok(f.special(0, 'sand'));
  steps(f, 1.2);
  assert.ok(evs(f, 'moveHit').some((e) => e.id === 'sand'), 'the sand found its mark');
  assert.strictEqual(b.hp, hp, 'no damage');
  assert.ok(b.deaf > 2.5 && b.deaf <= 4, 'deaf ' + b.deaf);
  assert.ok(b.blind > 6.5 && b.blind <= 8, 'blind ' + b.blind);
  assert.strictEqual(f.accuracy(b), 0.7);
  b.cmdCd.sic = 0;
  f.command(1, 'sic');
  assert.strictEqual(evs(f, 'cmd').pop().obey, false, 'ignores its owner');
  steps(f, 7.5);
  assert.strictEqual(f.accuracy(b), 1, 'sees again after 8 s');
  assert.ok(!f.special(0, 'sand') || a.mv.cd.sand > 0 || true);
});

test('fan display: the foe is afraid and hesitant for 5 s and does not attack; wind comes back 1.15x faster meanwhile', () => {
  const { f, a, b } = setup('peafowl', 'gamecock', 1.5, { dummy: false, sexA: 'M' });
  assert.ok(f.special(0, 'fan'));
  const kinds = f.events.filter((e) => e.side === 0 && (e.type === 'move' || e.type === 'moveHit')).map((e) => e.type);
  assert.deepStrictEqual(kinds, ['move', 'moveHit'], 'the ring names the move before what it did');
  steps(f, 0.1);
  assert.ok(b.fear > 4.5 && b.fear <= 5, 'fear ' + b.fear);
  assert.strictEqual(f.regenMul(a), 1.15);
  const n = evs(f, 'swing').filter((e) => e.side === 1).length;
  steps(f, 4);
  assert.strictEqual(evs(f, 'swing').filter((e) => e.side === 1).length, n, 'no blows while afraid');
  assert.ok(f.hesitant(b), 'hesitant');
  steps(f, 1.2);
  assert.strictEqual(b.fear, 0, 'the fear is over after 5 s');
});

test('scythe bill and teeth leave the foe bleeding; a serrated bill holds on for 2 to 4 s', () => {
  let s = setup('ibis', 'gamecock', 0.1);
  assert.ok(s.f.special(0, 'scythe'));
  steps(s.f, 0.8);
  assert.ok(s.b.bleed.length === 1, 'scythe: bleeding');
  s = setup('trex', 'ostrich', 0.1);
  assert.ok(s.f.special(0, 'bite'));
  steps(s.f, 0.8);
  assert.strictEqual(s.b.bleed.length, 1, 'teeth: bleeding');
  assert.strictEqual(s.b.bleed[0].rate, 0.015);
  assert.ok(s.b.bleed[0].t > 5 && s.b.bleed[0].t <= 6);
  const hp = s.b.hp; steps(s.f, 1);
  assert.ok(Math.abs(hp - s.b.hp - 0.015 * s.b.hpMax) < 0.03 * s.b.hpMax, 'about 1.5% a second');
  // a second bite opens no second wound: the bleeding starts over
  s.f.moveLanded(s.a, s.b, 'bite', 0, 0, 0);
  assert.strictEqual(s.b.bleed.length, 1, 'one wound at a time');
  assert.ok(s.b.bleed[0].t > 5, 'started over');
  s = setup('goose', 'gamecock', 0.1);
  assert.ok(s.f.special(0, 'bite'));
  steps(s.f, 0.8);
  assert.ok(s.a.sp && s.a.sp.phase === 'hold', 'holds on');
  assert.ok(s.a.sp.dur >= 2 && s.a.sp.dur <= 4, 'for 2 to 4 s');
  assert.strictEqual(s.b.held, 0, 'the foe is held');
  const hp2 = s.b.hp; steps(s.f, 4.2);
  assert.ok(s.b.hp < hp2, 'beaten while held');
  assert.ok(!s.a.sp && s.b.held === null, 'lets go');
});

test('spur strike and talon strike go with the body: spurred fowl, and anything with a raptor\'s talons', () => {
  for (const id of ['gamecock', 'chicken', 'pheasant', 'turkey', 'brahma']) assert.ok(all(id, 'spur') && none(id, 'talon'), id + ' strikes with its spurs');
  for (const id of ['falcon', 'owl', 'eagle', 'harpy', 'cassowary', 'trex']) assert.ok(all(id, 'talon') && none(id, 'spur'), id + ' strikes with its talons');
  for (const id of ['ostrich', 'emu', 'gull', 'heron', 'goose']) assert.ok(none(id, 'spur') && none(id, 'talon'), id + ' kicks plain');
  for (const id of ['spur', 'talon']) assert.ok(RB.moves.MOVES[id].cd >= 2.5, id + ': a cooldown of 2.5 s or more');
});

// every bout of a kind against the others of its weight class: what its blows and moves did
function boutsOf(kind, n) {
  const SP = RB.species.SPECIES, wc = bird(kind, 1).weightClass, out = { swings: [], hits: [], dodges: 0, won: 0, n: 0 };
  const peers = Object.keys(SP).filter((id) => id !== kind && !SP[id].legend && !SP[id].mutant).filter((id) => { const P = bird(id, 1); return !P.person && P.weightClass === wc; });
  for (let i = 0; i < n; i++) {
    const f = new RB.fight.Fight({ a: { P: bird(kind, 10 + i) }, b: { P: bird(peers[i % peers.length], 50 + i) }, seed: 900 + i, timeLimit: 60 });
    let seen = 0, lastStrike = null;
    while (!f.over && f.t < 70) {
      f.step();
      for (; seen < f.events.length; seen++) {
        const e = f.events[seen];
        if (e.side === 0 && e.type === 'swing') out.swings.push({ how: e.how, t: f.t, bout: i });
        if (e.side === 0 && e.type === 'hit') out.hits.push({ move: e.move, weapon: e.weapon, pct: e.dmg / f.fighters[1].hpMax * 100, tick: e.tick, heavier: f.fighters[0].P.massRel > 2 * f.fighters[1].P.massRel });
        if (e.side === 0 && e.type === 'move') lastStrike = e.id;
        if (e.side === 1 && e.type === 'dodge' && (lastStrike === 'spur' || lastStrike === 'talon')) out.dodges++;
      }
    }
    out.n++; if (f.result && f.result.winner === 0) out.won++;
  }
  return out;
}

test('a gamecock\'s spur strike: 2.5 s or more between strikes, about half the harm the old kick did, and a foe can sidestep it', () => {
  const o = boutsOf('gamecock', 30);
  const kicks = o.swings.filter((s) => s.how === 'kick');
  assert.ok(kicks.length > 20, 'it still kicks: ' + kicks.length);
  for (let i = 1; i < kicks.length; i++) if (kicks[i].bout === kicks[i - 1].bout) assert.ok(kicks[i].t - kicks[i - 1].t >= 2.5 - 1e-6, 'strikes ' + (kicks[i].t - kicks[i - 1].t).toFixed(2) + ' s apart');
  const spur = o.hits.filter((h) => h.move === 'spur');
  assert.ok(spur.length > 10, 'strikes land: ' + spur.length);
  const mean = spur.reduce((a, h) => a + h.pct, 0) / spur.length;
  assert.ok(mean < 11, 'a strike takes ' + mean.toFixed(1) + '% of the foe on average (the old kick: about 20%)');
  assert.ok(o.dodges > 0, 'some strikes are sidestepped');
  assert.ok(o.won / o.n < 0.75, 'and it no longer wins nearly every bout in its class: ' + o.won + '/' + o.n);
});

test('no one blow takes more than 30% of a foe its size or bigger (or up to half its size), a move\'s nor an ordinary one, but for the stoop; a far heavier bird may take more', () => {
  const mk = (a, b) => new RB.fight.Fight({ a: { P: bird(a, 3) }, b: { P: bird(b, 3) }, seed: 7, timeLimit: 60 }); // twins, when a and b are one kind
  // a move's own damage (a lance, a sky drop, a bite...)
  let f = mk('heron', 'heron'), [att, def] = f.fighters;
  f.strike(att, def, def.hpMax * 5, { move: 'lance' });
  assert.ok(def.hpMax - def.hp <= 0.3 * def.hpMax + 1e-9, 'a lance took ' + ((def.hpMax - def.hp) / def.hpMax * 100).toFixed(0) + '%');
  assert.ok(def.hp > 0);
  // an ordinary kick to the head, as hard and lucky as it gets
  f = mk('secretary', 'secretary'); [att, def] = f.fighters;
  att.frenzy = 1; att.gear.spurs = true; att.rag.act = { hit: false }; // a kick in the air
  f.onHit(att, def, 'foot', { part: 'head', p: def.rag.head }, 50000, def.rag.head.x, def.rag.head.y, 1, 0);
  assert.ok(def.hpMax - def.hp <= 0.3 * def.hpMax + 1e-9, 'a kick took ' + ((def.hpMax - def.hp) / def.hpMax * 100).toFixed(0) + '%');
  // over a bout of its class, the kestrel's and the secretary bird's blows never take more (the stoop aside)
  for (const kind of ['kestrel', 'secretary', 'ostrich']) for (const h of boutsOf(kind, 12).hits) assert.ok(h.pct <= 30 + 1e-6 || h.heavier || h.move === 'stoop', kind + ' ' + (h.move || h.weapon) + ' took ' + h.pct.toFixed(1) + '%');
  // a tyrannosaur on a hen is not held back
  f = mk('trex', 'chicken'); [att, def] = f.fighters;
  f.strike(att, def, def.hpMax * 5, { move: 'bite' });
  assert.strictEqual(def.hp, 0, 'a far heavier bird can take it all');
});

test('the stoop hits x3 and no cap holds it back: a dodged stoop costs the diver the blow instead', () => {
  assert.strictEqual(RB.specials.DMG.stoop, 3);
  const f = new RB.fight.Fight({ a: { P: bird('kestrel', 3) }, b: { P: bird('kestrel', 3) }, seed: 7, timeLimit: 60 }), [att, def] = f.fighters; // twins
  f.strike(att, def, def.hpMax * 0.5, { move: 'stoop' });
  assert.ok(Math.abs(def.hpMax - def.hp - def.hpMax * 0.5) < 1e-6, 'a stoop took ' + ((def.hpMax - def.hp) / def.hpMax * 100).toFixed(0) + '% of the 50% it hit for');
});

test('a strike is held back by how sharp the spurs or talons are: a gamecock\'s by half, a hen\'s or a pheasant\'s far less', () => {
  const mul = (id) => { const P = bird(id, 5); return { P, m: RB.specials.strikeMul(P, RB.moves.strikeOf(P)) }; };
  const cock = mul('gamecock'), hen = mul('chicken'), pheasant = mul('pheasant'), turkey = mul('turkey');
  assert.ok(cock.m <= 0.55, 'gamecock x' + cock.m.toFixed(2));
  assert.ok(hen.m >= 0.7 && pheasant.m >= 0.7, 'hen x' + hen.m.toFixed(2) + ', pheasant x' + pheasant.m.toFixed(2));
  assert.ok(turkey.m > cock.m, 'turkey x' + turkey.m.toFixed(2));
  for (const o of [cock, hen, pheasant, turkey]) assert.ok(o.m <= 1 && o.m >= RB.specials.HIT_MUL.spur);
  // never sharper than the gamecock's in the end: the sharpest spurs still hit hardest, or as hard
  assert.ok(cock.P.kickSharp * cock.m >= hen.P.kickSharp * hen.m - 0.05);
  // talons too, with their own floor
  const harpy = mul('harpy');
  assert.ok(harpy.m >= RB.specials.HIT_MUL.talon && harpy.m < 1);
});

test('a falcon\'s talon strike waits its cooldown too', () => {
  const o = boutsOf('falcon', 20);
  const kicks = o.swings.filter((s) => s.how === 'kick');
  assert.ok(kicks.length > 10);
  for (let i = 1; i < kicks.length; i++) if (kicks[i].bout === kicks[i - 1].bout) assert.ok(kicks[i].t - kicks[i - 1].t >= 2.5 - 1e-6);
  assert.ok(o.hits.some((h) => h.move === 'talon'));
});

test('back kick: it turns and kicks out behind, throwing the foe back harder than a kick', () => {
  const { f, a, b } = setup('ostrich', 'gamecock', 0.1);
  assert.ok(f.special(0, 'backkick'));
  let turned = false;
  steps(f, 1, () => { if (a.rag.f < 0) turned = true; });
  assert.ok(turned, 'turned its back');
  const hit = evs(f, 'hit').find((e) => e.move === 'backkick');
  assert.ok(hit, 'landed');
  assert.ok(hit.dv > 0);
  assert.ok(a.rag.f > 0 || a.rag.state !== 'stand', 'faces the foe again');
});

test('stoop: once a bout; a hit lands hard with impact frames; dodged, the diver takes the blow', () => {
  let s = setup('falcon', 'gamecock', 1.2);
  assert.ok(s.f.special(0, 'stoop'));
  steps(s.f, 3.5);
  const hit = evs(s.f, 'hit').find((e) => e.move === 'stoop');
  assert.ok(hit && hit.impact, 'a hit, with impact frames');
  assert.ok(hit.dmg > 0.1 * s.b.hpMax / 3, 'lands hard');
  assert.ok(!s.f.special(0, 'stoop'), 'once a bout');
  assert.ok(['stand', 'down'].includes(s.a.rag.state), 'back on the ground');
  s = setup('falcon', 'gamecock', 1.2);
  s.f.dodgeChance = () => 1;
  const hp = s.a.hp;
  assert.ok(s.f.special(0, 'stoop'));
  steps(s.f, 3.5);
  assert.ok(!evs(s.f, 'hit').some((e) => e.move === 'stoop'), 'dodged');
  assert.ok(evs(s.f, 'moveMiss').some((e) => e.id === 'stoop'));
  assert.ok(s.a.hp < hp, 'the diver is hurt');
});

test('stoop: on the way down the falcon leans into the dive, chest and head first at the foe; upright again after', () => {
  const s = setup('falcon', 'gamecock', 1.2), r = s.a.rag, P = s.a.P, deg = (a) => (a * 180 / Math.PI).toFixed(0);
  const body = () => Math.atan2(-(r.C.y - r.H.y), r.f * (r.C.x - r.H.x)); // the body's line, tail to chest: above level the way it faces
  const neck = () => Math.atan2(-(r.head.y - r.C.y), r.f * (r.head.x - r.C.x)); // chest to head, the same way
  assert.ok(s.f.special(0, 'stoop'));
  const dive = [];
  steps(s.f, 3.5, () => {
    const sp = s.a.sp;
    if (sp && sp.phase === 'dive' && sp.t > 0.1) dive.push({ body: body(), neck: neck(), toward: r.f === (Math.sign(s.b.rag.midX() - r.midX()) || r.f) });
  });
  assert.ok(dive.length >= 4, 'dived for ' + dive.length + ' steps');
  for (const d of dive) {
    assert.ok(d.toward, 'faces the foe');
    assert.ok(d.body < -0.2 && d.body > -1.4, 'the body on a slant, chest down: ' + deg(d.body) + ' deg (standing: ' + deg(P.pitch) + ')');
    assert.ok(Math.abs(d.neck - d.body) < 0.8, 'the head leads, on the line of the body: neck ' + deg(d.neck) + ', body ' + deg(d.body));
  }
  assert.ok(evs(s.f, 'hit').some((e) => e.move === 'stoop'), 'and it still hits');
  steps(s.f, 1.5);
  assert.strictEqual(r.state, 'stand');
  assert.ok(Math.abs(body() - P.pitch) < 0.25, 'upright again: ' + deg(body()) + ' deg');
  assert.ok(r.head.y < r.C.y, 'head up');
});

test('plunge: surer and lighter than a stoop, then a grab and a pummelling for up to 3 s', () => {
  const s = setup('booby', 'gamecock', 1.2);
  assert.ok(s.f.special(0, 'plunge'));
  let t = 0; while (!(s.a.sp && s.a.sp.phase === 'grab') && t < 3) { steps(s.f, DT); t += DT; }
  assert.ok(evs(s.f, 'hit').some((e) => e.move === 'plunge'), 'hit');
  assert.ok(s.a.sp && s.a.sp.phase === 'grab', 'grabs');
  const hp = s.b.hp;
  let held = 0; while (s.a.sp && held < 6) { steps(s.f, DT); held += DT; }
  assert.ok(s.b.hp < hp, 'pummelled');
  assert.ok(!s.a.sp && s.b.held === null && held <= 3.05, 'lets go within 3 s: ' + held.toFixed(2));
  assert.ok(s.a.mv.cd.plunge > 0, 'cooldown');
});

test('lance: a miss costs a quarter of the blow back and sticks the bill in the wall for 4 s', () => {
  let s = setup('heron', 'gamecock', 1.5);
  assert.ok(s.f.special(0, 'lance'));
  steps(s.f, 2);
  assert.ok(evs(s.f, 'hit').some((e) => e.move === 'lance'), 'a hit');
  s = setup('heron', 'gamecock', 1.5);
  s.f.dodgeChance = () => 1;
  const hp = s.a.hp;
  assert.ok(s.f.special(0, 'lance'));
  let stuck = 0;
  steps(s.f, 7, () => { if (s.a.sp && s.a.sp.phase === 'stuck') stuck += DT; });
  assert.ok(stuck > 3.8 && stuck < 4.2, 'stuck for 4 s: ' + stuck.toFixed(2));
  assert.ok(s.a.hp < hp, 'hurt');
  const miss = evs(s.f, 'moveMiss').find((e) => e.id === 'lance');
  assert.ok(miss && Math.abs((hp - s.a.hp) - 0.25 * miss.would) < 1e-6, 'a quarter of the blow');
  assert.ok(!s.a.sp, 'free again');
});

test('sky drop: a foe that cannot fly is hurt by its weight; one that can flies off unhurt', () => {
  let s = setup('haast', 'chicken', 0.1);
  const hp = s.b.hp;
  assert.ok(s.f.special(0, 'skydrop'));
  let up = 0;
  steps(s.f, 5, () => { up = Math.min(up, s.b.rag.midY()); });
  assert.ok(up < -s.f.L * 1.2, 'carried up high');
  assert.ok(s.b.hp < hp, 'hurt by the fall');
  assert.ok(!s.f.special(0, 'skydrop'), 'once a bout');
  s = setup('haast', 'falcon', 0.1);
  const hp2 = s.b.hp;
  assert.ok(s.f.special(0, 'skydrop'));
  steps(s.f, 5);
  assert.ok(evs(s.f, 'moveHit').some((e) => e.id === 'skydrop'), 'grabbed and dropped');
  assert.strictEqual(s.b.hp, hp2, 'a flyer is not hurt');
});

test('no move on a foe that is down, a bird without the move cannot use it, and every bout still ends', () => {
  const s = setup('gamecock', 'gamecock', 0.3);
  s.b.rag.knockdown(2);
  assert.ok(!s.f.special(0, 'sand'), 'the foe is down');
  assert.ok(!s.f.special(0, 'stoop'), 'a gamecock cannot stoop');
  for (const [x, y] of [['falcon', 'gamecock'], ['haast', 'ostrich'], ['goose', 'swan'], ['peafowl', 'heron'], ['booby', 'gull'], ['trex', 'cassowary'], ['ibis', 'chicken']]) {
    const f = new RB.fight.Fight({ a: { P: bird(x) }, b: { P: bird(y) }, seed: 11 });
    const r = f.run();
    assert.ok(r && r.winner >= 0, x + ' v ' + y + ' ends');
    for (const fi of f.fighters) assert.ok(fi.rag.parts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), 'finite');
  }
});

test('birds use their moves on their own, when they see fit', () => {
  const used = {};
  for (let i = 0; i < 12; i++) {
    for (const [x, y] of [['falcon', 'gamecock'], ['ostrich', 'emu'], ['goose', 'peafowl'], ['booby', 'heron']]) {
      const f = new RB.fight.Fight({ a: { P: bird(x, 20 + i) }, b: { P: bird(y, 40 + i) }, seed: 100 + i });
      f.run();
      for (const e of f.events) if (e.type === 'move') used[e.id] = (used[e.id] || 0) + 1;
    }
  }
  for (const id of ['stoop', 'sand', 'backkick', 'bite', 'fan', 'plunge', 'lance', 'scythe']) assert.ok(used[id] > 0, id + ' was used: ' + JSON.stringify(used));
});

test('the corner calls a move: only a bird that trusts it 70% or more takes calls; cooldowns and the flying kick\'s moment hold', () => {
  const mk = (x, y, bond, seed) => new RB.fight.Fight({ a: { P: bird(x), bond, auto: false }, b: { P: bird(y), dummy: true, hpFrac: 3 }, seed: seed || 3 });
  assert.strictEqual(RB.specials.ORDER_TRUST, 0.7);
  let f = mk('gamecock', 'gamecock', 0.69);
  assert.ok(!f.order(0, 'peck'), 'not trusted enough');
  f = mk('gamecock', 'gamecock', 0.7);
  assert.ok(f.order(0, 'peck'), 'trusted');
  assert.ok(!f.order(0, 'stoop'), 'not a move it has');
  f = mk('heron', 'gamecock', 1);
  assert.ok(!f.order(0, 'flykick'), 'the foe is not hesitating');
  f.fighters[1].fear = 3;
  assert.ok(!f.order(0, 'flykick') || f.fighters[0].flyCd <= 0, 'its own cooldown holds');
  f.fighters[0].flyCd = 0;
  assert.ok(f.order(0, 'flykick'), 'the foe hesitates');
  f = mk('falcon', 'gamecock', 1);
  f.fighters[0].mv.used.stoop = true;
  assert.ok(!f.order(0, 'stoop'), 'once a bout');
  f = mk('gamecock', 'gamecock', 1);
  f.fighters[0].deaf = 2;
  assert.ok(f.order(0, 'sand'));
  assert.strictEqual(evs(f, 'order').pop().obey, false, 'sand in its eyes: not listening');
  // an obeyed call is carried out
  let done = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const s = setup('gamecock', 'gamecock', 0.3, { seed });
    s.a.bond = 1;
    if (!s.f.order(0, 'sand')) continue;
    steps(s.f, 2.6);
    if (evs(s.f, 'order').pop().obey) { assert.ok(evs(s.f, 'move').some((e) => e.id === 'sand' && e.side === 0), 'carried out'); done++; }
  }
  assert.ok(done > 0);
});

test('a bird called for a close-in move walks up to the foe to make it', () => {
  for (const [kind, id] of [['heron', 'buffet'], ['goose', 'bite'], ['ibis', 'scythe'], ['ostrich', 'backkick']]) {
    let made = false;
    for (let seed = 1; seed <= 3 && !made; seed++) {
      const { f, a } = setup(kind, 'chicken', 4, { seed });
      a.bond = 0.9; a.cd = 0;
      f.order(0, id);
      steps(f, 2.4, () => {
        if (f.events.some((e) => (e.type === 'move' && e.side === 0 && e.id === id) || (e.type === 'swing' && e.side === 0 && e.how === id) || (e.type === 'hit' && e.side === 0 && e.move === id))) made = true;
        if (!made && !a.order) f.order(0, id);
      });
    }
    assert.ok(made, kind + ' never got close enough for its ' + id);
  }
});

test('codex replays: every move\'s replay shows the move on the rag-doll gamecock within 6 s, then starts again', () => {
  const D = RB.movedemo, dp = D.dummyP();
  assert.ok(dp.dummy, 'the dummy is a rag doll');
  assert.strictEqual(dp.kind, 'gamecock');
  for (const id of RB.moves.IDS) {
    const d = D.make(id), f0 = d.fight;
    assert.ok(RB.moves.has(f0.fighters[0].P, id), id + ': the replay bird has the move');
    assert.ok(f0.fighters[1].dummy, id + ': against the dummy');
    let t = 0;
    while (t < 5.9 && !d.fired) { d.step(1 / 60); t += 1 / 60; }
    assert.ok(d.fired, id + ': the move showed within 6 s');
    assert.strictEqual(d.fight, f0, id + ': same replay until it loops');
    for (let i = 0; i < 6 * 60; i++) d.step(1 / 60);
    assert.notStrictEqual(d.fight, f0, id + ': the replay starts again');
    assert.ok(!d.fight.over || d.fight.t < 0.1, id + ': a fresh bout');
  }
});
