// The neighbours' own birds (stable.js): who fights at each arena, and how those birds live.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const ST = RB.state, EC = RB.economy, SB = RB.stable;

const night = (S) => { S.feeder = 999; return ST.sleep(S); };
const regionBirds = (S, arenaId) => SB.housesOf(arenaId).flatMap((id) => SB.stableOf(S, id).birds);

test('every house belongs to one arena, and its people keep real birds for it', () => {
  const S = ST.create(301), w = SB.worldOf(S);
  const houses = w.npcs.filter((n) => /^h_\d+$/.test(n.id));
  assert.strictEqual(houses.length, SB.REGION.length);
  for (const a of EC.ARENAS) assert.ok(SB.housesOf(a.id).length >= 2, a.id + ' has too few households');
  for (const n of houses) {
    const rec = SB.stableOf(S, n.id);
    assert.ok(SB.regionOf(n.id));
    assert.strictEqual(rec.birds.length, SB.target(n), n.id + ' ' + n.role);
    for (const c of rec.birds) {
      assert.ok(c.g && c.g.a && c.id && c.name && c.owner === n.id && c.at === 'stable');
      assert.ok(['caught', 'bought'].includes(c.from), c.from);
      assert.ok(!ST.isRetired(c) && ST.pheno(c).hpMax > 0);
    }
  }
  // the same game sets up the same birds
  const T = ST.create(301);
  assert.deepStrictEqual(SB.stableOf(T, 'h_3').birds.map((c) => c.name + ST.pheno(c).species.id + c.age), SB.stableOf(S, 'h_3').birds.map((c) => c.name + ST.pheno(c).species.id + c.age));
  // shops and the Curio Aviary keep no ring birds
  assert.strictEqual(SB.stableOf(S, 'k_feed'), null);
  assert.strictEqual(SB.regionOf('k_oddities'), null);
});

test('heavier classes are more common at the higher arenas', () => {
  const mean = {};
  for (let seed = 1; seed <= 6; seed++) {
    const S = ST.create(seed);
    for (const a of EC.ARENAS) { const m = (mean[a.id] = mean[a.id] || []); for (const c of regionBirds(S, a.id)) m.push(ST.pheno(c).weightClass); }
  }
  const avg = EC.ARENAS.map((a) => mean[a.id].reduce((s, x) => s + x, 0) / mean[a.id].length);
  for (let i = 1; i < avg.length; i++) assert.ok(avg[i] > avg[i - 1], 'mean weight class by arena: ' + avg.map((x) => x.toFixed(2)).join(', '));
  assert.ok(avg[avg.length - 1] - avg[0] > 1.5);
});

test('a bird you sell or trade to a neighbour joins their stable and can fight at their arena', () => {
  const S = ST.create(303), w = SB.worldOf(S);
  const npc = w.npcs.find((n) => n.id === 'h_1'), arena = EC.ARENA[SB.regionOf('h_1')];
  const c = S.birds[0], before = SB.stableOf(S, 'h_1').birds.length;
  c.wins = 4;
  assert.ok(SB.join(S, 'h_1', c, 'sold'));
  ST.removeBird(S, c);
  const rec = SB.stableOf(S, 'h_1');
  assert.strictEqual(rec.birds.length, before + 1);
  assert.ok(rec.birds.includes(c) && c.owner === 'h_1' && c.from === 'yours' && c.wins === 4);
  assert.ok(c.log.some((n) => n.t === 'sold to ' + npc.name));
  // it is one of the arena's birds now: on a card, or in an exhibition, any day it is fit
  let seenOn = 0;
  for (let d = 0; d < 12 && !seenOn; d++) {
    const card = EC.cards(S, arena).find((k) => k.nb === c.id);
    const ex = [0, 1, 2].map((i) => EC.exhibition(S, arena, i)).find((e) => e && (e.a.nb === c || e.b.nb === c));
    if (card) { const opp = EC.opponentFor(S, arena, card); assert.ok(opp.nb === c && opp.trainer === npc.name); seenOn = 1; }
    if (ex) seenOn = 1;
    night(S);
  }
  assert.ok(seenOn, 'never turned up at ' + arena.name);
  // a person, or a bird too old to fight, does not join anyone's stable
  const old = ST.addBird(S, RB.species.make('chicken', S._rng, { sport: 0 }));
  old.age = ST.pheno(old).lifespan;
  assert.strictEqual(SB.join(S, 'h_1', old, 'traded'), false);
  assert.strictEqual(SB.join(S, 'k_feed', S.birds[0], 'sold'), false);
});

test('the neighbours\' birds grow old and retire, and new ones take their place', () => {
  const S = ST.create(307), id = 'h_6', rec = SB.stableOf(S, id), npc = SB.worldOf(S).npcs.find((n) => n.id === id);
  const mine = S.birds[1];
  ST.fameCheck(S);
  SB.join(S, id, mine, 'traded'); ST.removeBird(S, mine);
  // your bird retires too, and you hear of it
  mine.age = ST.pheno(mine).lifespan - 1;
  const r0 = night(S);
  assert.ok(!rec.birds.includes(mine));
  assert.ok(r0.lines.some((l) => l.includes(mine.name) && l.includes('retired')), r0.lines.join(' / '));
  const e = ST.fameOf(S, mine.id);
  if (e) assert.match(e.status, /Retired from the ring/);
  const oldies = rec.birds.slice(0, 3);
  for (const c of oldies) c.age = ST.pheno(c).lifespan - 1;
  const ages = rec.birds.map((c) => c.age);
  const r = night(S);
  for (const c of oldies) assert.ok(!rec.birds.includes(c), c.name + ' still in the stable');
  assert.ok(rec.birds.every((c, i) => !oldies.includes(c)));
  void ages;
  // one new bird a night until the stable is full again
  const n0 = rec.birds.length;
  assert.ok(n0 < SB.target(npc) + 1);
  for (let i = 0; i < 6; i++) night(S);
  assert.ok(rec.birds.length >= SB.target(npc), 'the stable did not fill back up');
  const fresh = rec.birds.filter((c) => c.since > 1);
  assert.ok(fresh.length >= 2 && fresh.every((c) => ['caught', 'bought', 'bred'].includes(c.from)));
  // chicks raised at home have the stable's birds as parents, and grow up before they fight
  for (let i = 0; i < 40; i++) night(S);
  const all = SB.housesOf('county').flatMap((h) => SB.stableOf(S, h).birds);
  const chick = all.find((c) => c.from === 'bred');
  assert.ok(chick && chick.ma && chick.pa, 'nobody raised a chick in forty days');
  void r;
});

test('bouts count for the neighbours\' birds: a loser rests a day before it fights again', () => {
  const S = ST.create(311), arena = EC.ARENA.backyard;
  const theirs = () => EC.cards(S, arena).find((k) => !SB.isArena(k.owner) && !k.boss); // a household's bird, not the arena's own
  const card = theirs(), c = EC.opponentFor(S, arena, card).nb;
  SB.afterBout(S, [null, c], 0, arena.name); // your bird won
  assert.strictEqual(c.losses, 1);
  assert.strictEqual(c.fought, S.day);
  // still listed today (as fought), gone tomorrow, back the day after
  assert.ok(EC.cards(S, arena).some((k) => k.nb === c.id));
  night(S);
  assert.ok(!SB.entrants(S, 'backyard', S.day).some((e) => e.c === c), 'a beaten bird fought the next day');
  night(S);
  assert.ok(SB.entrants(S, 'backyard', S.day).some((e) => e.c === c) || ST.isRetired(c));
  // a winner fights again the next day
  const d = EC.opponentFor(S, arena, theirs()).nb, w0 = d.wins;
  SB.afterBout(S, [null, d], 1, arena.name);
  assert.strictEqual(d.wins, w0 + 1);
  night(S);
  assert.ok(SB.entrants(S, 'backyard', S.day).some((e) => e.c === d) || ST.isRetired(d));
});

test('the exhibitions nobody watched are fought anyway, overnight', () => {
  const S = ST.create(313);
  const before = EC.ARENAS.map((a) => SB.pairs(S, a.id, S.day).length).reduce((s, x) => s + x, 0);
  const total = () => EC.ARENAS.flatMap((a) => regionBirds(S, a.id)).reduce((s, c) => s + c.wins + c.losses, 0);
  const t0 = total();
  night(S);
  assert.ok(before > 0);
  assert.strictEqual(total() - t0, before * 2, 'each unwatched pair fought once');
});

test('netted neighbours send no birds, a newcomer brings their own, and a trainer duels with a bird of theirs', () => {
  const S = ST.create(317), w = SB.worldOf(S);
  const id = 'h_0', arena = EC.ARENA[SB.regionOf(id)];
  const theirs = new Set(SB.stableOf(S, id).birds.map((c) => c.id));
  RB.npc.info(S, id).gone = true;
  assert.ok(!SB.entrants(S, arena.id, S.day).some((e) => theirs.has(e.c.id)));
  RB.npc.info(S, id).gone = false; RB.npc.info(S, id).soldOff = true; RB.npc.info(S, id).soldDay = S.day;
  for (let i = 0; i < 3; i++) night(S);
  assert.ok(RB.npc.info(S, id).gen === 1);
  assert.ok(!SB.stableOf(S, id).birds.some((c) => theirs.has(c.id)), 'the newcomer kept the old birds');
  assert.strictEqual(SB.stableOf(S, id).gen, 1);
  // trainers fight you with their own birds
  const trainer = w.npcs.find((n) => n.role === 'trainer');
  const ch = RB.npc.challengeOf(S, RB.npc.current(S, trainer));
  assert.ok(ch && ch.opp.nb && ch.opp.nb.owner === trainer.id && ch.wc === ST.pheno(ch.opp.nb).weightClass);
});

test('the neighbours\' birds are saved and loaded, packed small', () => {
  const S = ST.create(319);
  for (const a of EC.ARENAS) EC.cards(S, a);
  for (let i = 0; i < 3; i++) night(S);
  const o = ST.serialize(S), back = ST.deserialize(JSON.parse(JSON.stringify(o)));
  assert.deepStrictEqual(ST.serialize(back), o);
  const a = SB.stableOf(S, 'h_2').birds[0], b = SB.stableOf(back, 'h_2').birds[0];
  assert.deepStrictEqual(Array.from(b.g.a), Array.from(a.g.a));
  assert.deepStrictEqual(ST.pheno(b).rate, ST.pheno(a).rate);
  // about a kilobyte a bird
  const n = Object.values(S.stables).reduce((s, r) => s + r.birds.length, 0);
  assert.ok(JSON.stringify(o.stables).length / n < 900, (JSON.stringify(o.stables).length / n).toFixed(0) + ' bytes a bird');
  // a save from before the neighbours kept birds sets them up when first needed
  const old = ST.serialize(ST.create(321)); delete old.stables;
  const O = ST.deserialize(JSON.parse(JSON.stringify(old)));
  assert.ok(EC.cards(O, EC.ARENA.backyard).length > 0 && O.stables.h_0);
});

test('every arena keeps birds of its own, so every weight class has a bout on every day\'s card', () => {
  const S = ST.create(41), n = RB.pheno.WEIGHT_CLASSES.length;
  for (let d = 0; d < 30; d++) {
    for (const a of EC.ARENAS) {
      const cards = EC.cards(S, a).filter((c) => !c.boss), classes = new Set(cards.map((c) => c.wc));
      assert.strictEqual(classes.size, n, a.id + ' on day ' + S.day + ' covers ' + [...classes].join(','));
      for (const card of cards) {
        const opp = EC.opponentFor(S, a, card);
        assert.strictEqual(opp.P.weightClass, card.wc);
        if (!SB.isArena(card.owner)) continue;
        // the arena's own bird stands in only for a class none of the households' birds on the card is in
        assert.ok(!cards.some((o) => o !== card && !SB.isArena(o.owner) && o.wc === card.wc), a.id + ': a stand-in where a neighbour fights');
        assert.strictEqual(opp.trainer, a.name);
        assert.strictEqual(SB.regionOf(card.owner), a.id);
      }
      // you beat every one of the arena's own birds you meet
      for (const card of cards) if (SB.isArena(card.owner)) SB.afterBout(S, [null, SB.find(S, card.nb).c], 0, a.name);
    }
    night(S);
  }
  // they grow old and new ones come in from the circuit: never more than two of a class waiting about
  for (const a of EC.ARENAS) {
    const rec = SB.arenaStable(S, a.id);
    assert.ok(rec.birds.length >= n && rec.birds.length <= n * SB.PER_CLASS, a.id + ' keeps ' + rec.birds.length);
    assert.ok(rec.birds.some((c) => c.since > 1), a.id + ': nobody new in a month');
    assert.ok(rec.birds.every((c) => c.owner === SB.arenaKey(a.id) && !ST.isRetired(c)));
  }
  // the island arenas have none
  assert.strictEqual(SB.arenaStable(S, 'a_nowhere'), null);
});

test('an arena trades its birds only for one of the same weight about as good or better, and never buys or sells', () => {
  const S = ST.create(42), rec = SB.arenaStable(S, 'county');
  const theirs = rec.birds.find((c) => ST.pheno(c).weightClass === 4), Pt = ST.pheno(theirs);
  const make = (sp, train) => { const c = ST.addBird(S, RB.species.make(sp, S._rng, { sport: 0 }), { at: 'cage' }); c.age = ST.pheno(c).growDays + 4; Object.assign(c.train, train || {}); c._P = null; return c; };
  // a bird of the wrong weight is turned away, whatever it is like
  const light = make('quail');
  assert.match(SB.tradeWhy(S, light, theirs), /Not a Middleweight/);
  // the same weight, but much worse, is turned away; much better is welcome
  let weak = null, strong = null;
  for (let i = 0; i < 300 && (!weak || !strong); i++) {
    const c = make(RB.species.IDS.filter((id) => EC.speciesByClass()[4].includes(id))[i % EC.speciesByClass()[4].length]);
    const P = ST.pheno(c);
    if (P.weightClass !== 4 || !ST.isAdult(c) || ST.isRetired(c)) { ST.removeBird(S, c); continue; }
    const k = EC.fightScore(P) / EC.fightScore(Pt);
    if (!weak && k < SB.TRADE_MIN * 0.95) weak = c; else if (!strong && k > 1.15) strong = c; else ST.removeBird(S, c);
  }
  if (!strong) { strong = make('goose', { muscle: 0.35, reflex: 0.35, lungs: 0.35, courage: 0.35, tough: 0.35 }); }
  assert.ok(weak && strong, 'birds to offer');
  assert.match(SB.tradeWhy(S, weak, theirs), /Not as good/);
  assert.strictEqual(SB.tradeWhy(S, strong, theirs), '', 'a much better bird is taken');
  const money = S.money, before = rec.birds.length;
  assert.strictEqual(SB.tradeArena(S, 'county', strong, theirs), '');
  assert.strictEqual(S.money, money, 'no money changes hands');
  assert.strictEqual(rec.birds.length, before);
  assert.ok(rec.birds.includes(strong) && strong.owner === SB.arenaKey('county') && strong.from === 'yours' && !S.birds.includes(strong));
  assert.ok(S.birds.includes(theirs) && theirs.at === 'cage' && !theirs.owner && !theirs.from);
  // yours fights for the arena now, under its name
  assert.strictEqual(SB.fighter(S, strong).trainer, 'County Ring');
  // people and the old are not traded
  const old = make('goose'); old.age = 999; old._P = null;
  assert.match(SB.tradeWhy(S, old, rec.birds[0]), /Retired/);
  // and it is all kept in the save
  const back = SB.load(JSON.parse(JSON.stringify(SB.save(S))));
  assert.deepStrictEqual(back[SB.arenaKey('county')].birds.map((c) => c.id), rec.birds.map((c) => c.id));
});
