// moves.js — the moves a bird has in a bout, and who has which. A move goes with the body, never
// with the name of a kind: a kind is only a region of the gene space, so a cross whose body is built
// for a move has it (a goose-gamecock cross may bite and scratch sand). The fight runs them
// (fight.js); the card, the codex and the ring show them. No DOM.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const G = 1400; // the world's gravity (physics.js), for the leap a flying kick needs

  // [id]: name, what it does, cooldown in seconds (0: the bird's own pace, as ever), once a bout,
  // where else it is used ('hunt', 'fish'), and the kinds the codex shows it with.
  const MOVES = {
    peck: { name: 'Peck', cd: 0, use: ['fight'], demo: 'gamecock',
      text: 'A stab of the bill: the bread and butter of every bird with one. Toothy jaws bite hardest, a spoon barely hurts.' },
    buffet: { name: 'Wing buffet', cd: 0, use: ['fight'], demo: 'swan',
      text: 'A heavy blow of the wing. When it lands the foe takes a step back, and the bird gets back 18% of the wind it has lost.' },
    flykick: { name: 'Flying kick', cd: 7, use: ['fight'], demo: 'heron',
      text: 'Long-legged waders only, and only when the foe hesitates or falls back: two steps back, then a long low leap feet first that knocks the foe flat and slams it into the wall.' },
    stoop: { name: 'Stoop', cd: 0, once: true, use: ['fight', 'hunt'], demo: 'falcon',
      text: 'Falcons and birds of prey their size. Once a bout: up into the air, then a dive at the foe. A hit lands hard, with impact frames; dodged, the diver takes the blow. On the hunt it costs wind, makes sure of prey its own class or lighter, and gives +16% on prey a class heavier.' },
    sand: { name: 'Sand scratch', cd: 12, use: ['fight'], demo: 'gamecock',
      text: 'Chickens, gamecocks, pheasants and the like scratch sand into the foe\'s eyes. No harm done, but for 4 s it will not listen to its owner, and for 8 s its blows are 30% less accurate.' },
    backkick: { name: 'Back kick', cd: 7, use: ['fight'], demo: 'ostrich',
      text: 'Ostriches, emus, terror birds and the other big runners turn their back and kick out behind: damage, and the foe is thrown back.' },
    bite: { name: 'Bite', cd: 10, use: ['fight', 'fish'], demo: 'trex',
      text: 'Teeth or a serrated bill. Teeth leave the foe bleeding, 1.5% of its health a second for 6 s (a new bite starts the bleeding over, it does not add to it); a serrated bill (geese, swans) holds on and beats its wings for 2 to 4 s. Fishing, a fish it has caught never gets away.' },
    plunge: { name: 'Plunge', cd: 14, use: ['fight', 'fish'], demo: 'booby',
      text: 'Flying sea birds (not pelicans): a dive like a stoop, surer but much lighter. On a hit it grabs the foe and pummels it with wings and bill for up to 3 s. Fishing, it dives after the fish.' },
    skydrop: { name: 'Sky drop', cd: 0, once: true, use: ['fight'], demo: 'haast',
      text: 'Haast\'s eagle, and any eagle grown to Heavyweight. Once a bout: grabs the foe, climbs and lets go. A foe that cannot fly takes damage by its weight; one that can flies off unhurt.' },
    fan: { name: 'Fan display', cd: 15, use: ['fight'], demo: 'peafowl',
      text: 'Peacocks only. The great train goes up: the foe is afraid and hesitant for 5 s, and the peacock gets its wind back 1.15 times faster while it shows off.' },
    lance: { name: 'Lance', cd: 10, use: ['fight'], demo: 'heron',
      text: 'Birds with a long thin bill fly at the foe bill first. A hit does good damage; a miss costs a quarter of it back and sticks the bill in the wall for 4 s.' },
    scythe: { name: 'Scythe bill', cd: 8, use: ['fight'], demo: 'ibis',
      text: 'A curved bill swung like a scythe. It leaves the foe bleeding, 1.2% of its health a second for 5 s.' },
    // The kick of a bird with spurs or talons. It used to come as fast as the bird could leap and land
    // like a hammer; now it waits its cooldown (the bird pecks and buffets in between), lands about half
    // as hard, and a quick foe may sidestep it (specials.js: STRIKE).
    spur: { name: 'Spur strike', cd: 2.5, use: ['fight'], demo: 'gamecock',
      text: 'Gamecocks, chickens, pheasants, turkeys and the other spurred fowl leap and rake the foe with their spurs. A good blow, but the foe can see it coming and may sidestep it, and the bird needs 2.5 s before the next one: it pecks in between.' },
    talon: { name: 'Talon strike', cd: 2.5, use: ['fight'], demo: 'owl',
      text: 'Birds of prey, and anything with talons as sharp (a cassowary, a terror bird, the toothy dinosaurs), leap and drive their talons in. A good blow, but the foe may sidestep it, and the bird needs 2.5 s before the next one.' },
  };
  const IDS = Object.keys(MOVES);

  // Long-legged waders and stilt-walkers: legs long for the body and a leap that carries far past a
  // standing kick (the flying kick's birds; fight.js reads the same numbers).
  function reach(P) {
    const kickR = 0.4 * P.LL + 0.95 * P.jumpV * P.jumpV / G, standR = 0.45 * P.LL + 0.25 * P.TL;
    return { kickR, standR, leggy: P.legPairs === 1 && P.LLv / P.TL >= 1.25 && kickR / standR >= 3.5 };
  }
  const raptor = (P) => P.canFly && P.talon >= 0.7 && P.hook >= 0.7;
  const bodied = (P) => !P.person && !P.mutant;
  // teeth (the switch, or a tyrannosaur's or a spinosaur's jaws) or a serrated bill (a goose's or a swan's)
  function biteKind(P) {
    if (!bodied(P) || !P.hasBeak) return null;
    if ((P.sw && P.sw.teeth) || P.shape === 'jaws' || P.shape === 'snout') return 'teeth';
    if (P.flat >= 0.4 && P.t.neckLen >= 1.5 && P.web >= 0.8) return 'serrated';
    return null;
  }
  const RULES = {
    peck: (P) => bodied(P) && P.hasBeak,
    buffet: (P) => !P.person && P.WL > 4,
    flykick: (P) => bodied(P) && reach(P).leggy,
    stoop: (P) => bodied(P) && raptor(P) && P.weightClass <= 3,
    sand: (P) => bodied(P) && (P.comb >= 0.15 || P.wattle >= 0.3) && P.web < 0.5 && P.talon < 0.6 && P.hook < 0.6 && P.wingLoad < 2 && !reach(P).leggy,
    backkick: (P) => bodied(P) && !P.canFly && P.legPairs === 1 && P.t.legLen >= 1.4 && P.t.legThick >= 1.15 && P.weightClass >= 4,
    bite: (P) => !!biteKind(P),
    plunge: (P) => bodied(P) && P.canFly && P.web >= 0.7 && P.flat < 0.5 && P.pouch < 0.5 && !reach(P).leggy,
    skydrop: (P) => bodied(P) && P.talon >= 0.7 && P.hook >= 0.7 && P.wingLoad >= 0.75 && P.weightClass >= 5, // (a Haast's eagle can be heavy for its wings)
    fan: (P) => bodied(P) && P.sex === 'M' && P.t.tailLen >= 2 && P.tailFan >= 0.8 && P.weightClass >= 3,
    lance: (P) => bodied(P) && P.canFly && P.hasBeak && P.t.beakLen >= 1.6 && P.t.beakDepth <= 0.75 && P.hook < 0.3 && P.flat < 0.3 && !['spoon', 'down', 'up', 'crossed', 'skimmer'].includes(P.shape),
    scythe: (P) => bodied(P) && P.hasBeak && P.t.beakLen >= 0.5 && (P.shape === 'down' || P.hook >= 0.75),
    spur: (P) => bodied(P) && P.spur >= 0.35 && P.talon < 0.75,
    talon: (P) => bodied(P) && P.talon >= 0.75,
  };
  // the strike a bird's kick is, if it has one (spurs or talons), else null: an ordinary kick
  const strikeOf = (P) => (has(P, 'talon') ? 'talon' : has(P, 'spur') ? 'spur' : null);
  const has = (P, id) => !!(P && RULES[id] && RULES[id](P));
  const movesOf = (P) => IDS.filter((id) => has(P, id));

  RB.moves = { MOVES, IDS, has, movesOf, biteKind, reach, raptor, strikeOf };
})();
