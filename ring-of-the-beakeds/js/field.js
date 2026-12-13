// field.js — field sports. Falconry: birds of prey that hunt wild birds for you out on the map,
// the drills at the Flying Field that sharpen them, and the Falconer's Tent that sells them. Fishing:
// sea birds diving for fish off the pier at the Fishing Ranch, and the ranch's fishing races. The map
// and the sites draw and drive all this (scenes/map.js, sites.js, fishing.js, drill.js); no DOM here.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp, clamp01, hashStr } = RB.core;
  const ST = () => RB.state;

  // ---- falconry
  // A hunter is any flying bird with a raptor's talons and hooked bill (its genes say so, so a cross
  // can be one too). Its hunting numbers: speed (quick, pointed wings), stamina (wind), wits (eye and
  // head). Drills at the Flying Field add FAL_STEP to one of them a day, up to FAL_MAX.
  const FAL_MAX = 0.4, FAL_STEP = 0.04, DRILL_FEE = 25, GLOVE = 'glove', HOOD = 'falconhood', SILVER = 'silverglove';
  // The glove: everyone has one from the start (level 1); Old Tibúrcio sells four upgrades, to level
  // GLOVE_MAX, each a catch more a day for every bird flown from it. The silver glove (Old Bira's
  // prize, handed over by Tibúrcio) adds two more and stands in for a hood: nothing bates off it.
  const GLOVE_MAX = 5, SILVER_CATCHES = 2;
  const gloveLevel = (S) => (S.equip[GLOVE] ? 1 + Math.min(GLOVE_MAX - 1, (S.up && S.up.glove) || 0) : 0);
  // Weight classes (phenotype.js): a hunter takes its own class or lighter and brings it back; one
  // class up it knocks the bird down and pins it for you to collect; two up only a well-trained one
  // (WELL in drills, all told) manages that. Titan- and Colossalweights are for the heavy net alone.
  const TITAN = 6, WELL = 0.6, PIN_TIME = 10, PIN_REACH = 190;
  const DRILLS = [
    ['speed', 'Lure chase', 'Tibúrcio swings a lure on a line, faster every pass: speed.'],
    ['stamina', 'Long flights', 'Out to the far post and back, again and again: stamina.'],
    ['wits', 'Hidden lure', 'The lure pops up where it is least expected: wits.'],
  ];
  // what the Falconer's Tent sells: falcons, owls and eagles
  const RAPTOR_KINDS = ['falcon', 'kestrel', 'merlin', 'gyrfalcon', 'caracara', 'owl', 'barnowl', 'snowyowl', 'burrowingowl', 'pygmyowl', 'eagle', 'harpy'];
  const HUNT_RANGE = 1700; // how far a raptor flies out

  const isRaptorP = (P) => !!P && !P.person && !P.mutant && P.canFly && P.talon >= 0.7 && P.hook >= 0.7;
  const isRaptor = (c) => !!c && !c.person && isRaptorP(ST().pheno(c));
  const falOf = (c) => Object.assign({ speed: 0, stamina: 0, wits: 0 }, c.fal || {});
  const hooded = (c) => !!c && c.hat === HOOD;
  // night hunters (a kind that comes out at night, or big eyes: most owls) are at home in the dark
  // and a little dazzled by day
  const nightHunter = (P) => !!(P.species && RB.species.SPECIES[P.species.id] && RB.species.SPECIES[P.species.id].night) || P.eye >= 1.5;
  // Its hunting numbers, 0..100.
  function huntStats(c) {
    const P = ST().pheno(c), f = falOf(c);
    const speed = 100 * clamp01(0.2 + 0.32 * clamp01((P.reflex - 0.8) / 0.8) + 0.28 * clamp01(P.wingPoint) + 0.2 * clamp01(P.wingLoad / 4));
    const stamina = 100 * clamp01(0.15 + 0.85 * (P.rateCap.stamina ? P.rate.stamina / P.rateCap.stamina : 0.45));
    const wits = P.rate.wits;
    return { speed: Math.round(Math.min(100, speed * (1 + f.speed))), stamina: Math.round(Math.min(100, stamina * (1 + f.stamina))), wits: Math.round(Math.min(100, wits * (1 + f.wits))) };
  }
  const huntSkill = (h) => (0.4 * h.speed + 0.25 * h.stamina + 0.35 * h.wits) / 100;
  const wellTrained = (c) => { const f = falOf(c); return f.speed + f.stamina + f.wits >= WELL - 1e-9; };
  // catches a day (misses do not count): 2 to 4 by stamina, a catch more for each glove level, and
  // two more from the silver glove
  const huntsMax = (S, c) => 2 + Math.floor(huntStats(c).stamina / 40) + Math.max(0, gloveLevel(S) - 1) + (S.equip[SILVER] ? SILVER_CATCHES : 0);
  const huntsToday = (S, c) => (c.huntDay === S.day ? c.huntN || 0 : 0);
  const huntsLeft = (S, c) => Math.max(0, huntsMax(S, c) - huntsToday(S, c));
  // a hunter that ages no more (the tonic of eternal vigor) goes on hunting once it has retired
  const huntRetired = (c) => ST().isRetired(c) && !c.eternal;
  // '' if it can be flown now, or why not
  function canHunt(S, c) {
    if (!isRaptor(c)) return c.name + ' has not got the talons and the hooked bill of a hunter.';
    if (!S.equip[GLOVE]) return 'You need a falconer\'s glove to fly a bird of prey. The Falconer\'s Tent sells them.';
    if (!ST().isAdult(c)) return c.name + ' is too young to hunt.';
    if (huntRetired(c)) return c.name + ' is retired: its hunting days are over. (The tonic of eternal vigor would keep it hunting.)';
    if (c.hp < 0.5) return c.name + ' is too badly hurt to hunt. The vet can see to it.';
    if (!huntsLeft(S, c)) return c.name + ' has made all its catches for today.' + (gloveLevel(S) < GLOVE_MAX ? ' (A better glove from the Falconer\'s Tent lets it make more.)' : '');
    return '';
  }
  // How c takes a bird of wP's weight: 'carry' (brought back to the glove), 'pin' (knocked down and
  // held until you come for it), or '' (it cannot).
  function takeOf(c, wP) {
    const rc = ST().pheno(c).weightClass, pc = wP.weightClass;
    if (wP.person || pc >= TITAN) return '';
    if (pc <= rc) return 'carry';
    if (pc === rc + 1 || (pc === rc + 2 && wellTrained(c))) return 'pin';
    return '';
  }
  // '' if c could take wP (the wild bird's phenotype), or why not
  function preyWhy(c, wP, o) {
    o = o || {};
    if (o.legend) return 'Shades is too clever for any bird of prey: only a heavy net holds him.';
    if (wP.person) return 'It will not hunt people: only a heavy net takes a person.';
    if (wP.weightClass >= TITAN) return 'Far too heavy: only a heavy net holds a Titan- or Colossalweight.';
    const rc = ST().pheno(c).weightClass;
    if (wP.weightClass === rc + 2 && !wellTrained(c)) return 'Two weight classes up: only a well-trained bird takes that on (drills at the Flying Field).';
    if (wP.weightClass > rc + 2) return 'Far too big for ' + c.name + ' to take.';
    return '';
  }
  // The chance a flight ends with the prey: the hunter's numbers against the prey's wariness, its
  // size against the hunter's, how far it trusts you, the hour, and a hood (calm until it is cast off).
  // o: { night, hood }
  function huntChance(S, c, wP, o) {
    o = o || {};
    const P = ST().pheno(c), h = huntStats(c);
    if (!takeOf(c, wP)) return 0;
    const up = wP.weightClass - P.weightClass, size = up <= 0 ? 1 : up === 1 ? 0.75 : 0.55;
    const evade = 0.2 + 0.35 * clamp01(wP.focus) + 0.25 * clamp01((wP.reflex - 0.7) / 0.8) + (wP.canFly ? 0.1 : 0);
    const nightOwl = nightHunter(P), hour = o.night ? (nightOwl ? 1.1 : 0.6) : nightOwl ? 0.8 : 1;
    const calm = o.hood === undefined ? hooded(c) : o.hood;
    const p = (0.15 + 0.85 * huntSkill(h) - 0.55 * evade) * size * (0.6 + 0.4 * clamp01(c.bond)) * hour * (calm ? 1.1 : 1);
    return clamp(p, 0.03, 0.95);
  }
  // A raptor that does not trust you yet may bate off the glove instead of flying. A hood keeps it calm.
  const refuseChance = (c, S) => (hooded(c) || (S && S.equip[SILVER]) ? 0 : clamp((0.35 - clamp01(c.bond)) * 1.5, 0, 0.5));
  // A pinned bird waits this long (seconds) for the truck; a sharper bird holds it a little longer.
  const pinTime = (c) => PIN_TIME + huntStats(c).wits / 20;
  // A flight flown: a catch counts towards the day's catches; every flight builds trust (a catch more).
  function flown(S, c, caught) {
    if (c.huntDay !== S.day) { c.huntDay = S.day; c.huntN = 0; }
    if (caught) c.huntN++;
    ST().trust(c, caught ? 0.03 : 0.01);
    if (caught) {
      c.kills = (c.kills || 0) + 1;
      if (c.kills === 1) ST().note(S, c, 'brought down its first bird on the wing');
      if (c.kills === 10) ST().title(c, 'Ten on the wing');
    }
  }
  // A drill at the Flying Field: '' if done, or why not. One a day for each bird.
  function drill(S, c, kind) {
    if (!isRaptor(c)) return c.name + ' is no bird of prey.';
    if (!ST().isAdult(c)) return c.name + ' is too young.';
    if (huntRetired(c)) return c.name + ' is retired.';
    if (c.falDay === S.day) return c.name + ' has had its drill for today.';
    const f = falOf(c);
    if (f[kind] >= FAL_MAX - 1e-9) return c.name + ' cannot get any better at that.';
    const fee = S.sandbox ? 0 : DRILL_FEE;
    if (S.money < fee) return 'A drill costs $' + fee + '.';
    S.money -= fee;
    f[kind] = Math.min(FAL_MAX, +(f[kind] + FAL_STEP).toFixed(3));
    c.fal = f; c.falDay = S.day;
    ST().trust(c, hooded(c) ? 0.05 : 0.03); // a hooded bird is calm, and takes to the work sooner
    return '';
  }
  // Every game starts with a trained falcon in the truck, and the glove to fly it from (saves from before
  // nets went out get one too: state.js). Its numbers come from its own seed, so nothing else shifts.
  const STARTER = 'Flecha';
  function starterFalcon(S, at) {
    const r = new Rng((S.seed ^ hashStr('first falcon')) >>> 0);
    const c = ST().addBird(S, RB.species.make('falcon', r, { sex: 'F', sport: 0 }), { name: STARTER, bond: 0.6, origin: 'start', at: at || 'cage' });
    c.fal = { speed: FAL_MAX, stamina: FAL_MAX, wits: FAL_MAX }; // fully drilled
    c.bond = 1;
    c.eternal = S.sandbox ? 2 : 1; // the tonic of eternal vigor, built in (state.js: 'vigor')
    c._P = null;
    c.log = (c.log || []).concat([{ d: S.day, t: 'drank the tonic of eternal vigor' }]);
    c.titles = (c.titles || []).concat('Eternal vigor');
    S.equip[GLOVE] = true;
    S.codex.species.falcon = true;
    return c;
  }
  // The tent's birds of prey: five, new ones every three days.
  const period = (S) => Math.floor((S.day - 1) / 3);
  function mewsStock(S) {
    const st = S.mews = S.mews || { sold: {} }, out = [];
    for (let i = 0; i < 5; i++) {
      const key = period(S) + ':' + i;
      if (st.sold[key]) continue;
      const r = new Rng((S.seed ^ hashStr('mews') ^ Math.imul(period(S) + 5, 15485863) ^ i) >>> 0);
      const kind = RAPTOR_KINDS[i === 4 && r.chance(0.5) ? r.int(10, 11) : r.int(0, 9)];
      const g = RB.species.make(kind, r, { sport: 0.08 });
      const c = { g, age: 4, train: {}, cond: 1, wins: 0, hp: 1, _P: null };
      out.push({ key, g, kind, name: r.pick(ST().BIRD_NAMES), P: ST().pheno(c), price: Math.round(RB.economy.value(c) * 2.1) });
    }
    return out;
  }

  // ---- fishing
  // The catch: [id, kg, ...] in the items list (items.js, kind 'fish'), sold at the ranch's market.
  // pick: how a fish is chosen by a bird of weight W and fishing number r (0..1).
  const FISH = {
    sardine: { kg: 0.05, w: () => 10 },
    mackerel: { kg: 0.4, w: (W) => (W > 0.25 ? 6 : 1) },
    squid: { kg: 0.6, w: (W, r) => (W > 0.4 ? 3 + 2 * r : 0) },
    snapper: { kg: 1.6, w: (W, r) => (W > 1 ? 2 + 3 * r : 0) },
    tuna: { kg: 7, w: (W, r) => (W > 3.5 && r > 0.55 ? 1.5 * r : 0) },
    oyster: { kg: 0.2, w: (W, r, dive) => (dive ? 0.25 : 0) }, // now and then, a pearl
    boot: { kg: 0.5, w: () => 0.4 }, // and now and then, an old boot
  };
  const FISH_TRIPS = 2, TRIP_HOURS = 1;
  // How good a fisher a bird is, 0..100: webbed feet (or long legs and a long bill to wade and spear
  // with), a long bill or a pouch, a keen eye, quickness.
  function fishRating(P) {
    if (P.person || P.mutant) return 0;
    const bill = clamp01((P.t.beakLen - 0.5) / 1.5), wade = clamp01((P.t.legLen - 1.2) / 0.8) * clamp01((P.t.beakLen - 0.9) / 0.8);
    const water = Math.max(clamp01(P.web), 0.8 * wade);
    let r = 0.08 + 0.42 * water + 0.2 * bill + 0.15 * clamp01(P.pouch) + 0.15 * clamp01(P.focus) + 0.1 * clamp01((P.reflex - 0.8) / 0.7);
    if (water < 0.3) r *= 0.6; // a bird that can neither swim nor wade only snatches at the edge
    return Math.round(100 * clamp01(r));
  }
  const divesUnder = (P) => P.web > 0.8; // a diver goes right under (and finds oysters)
  const tripsToday = (S, c) => (c.fishDay === S.day ? c.fishN || 0 : 0);
  function canFish(S, c) {
    if (c.person) return 'People fish with rods. Bring a bird.';
    if (c.mutant) return c.name + ' is not going anywhere near water.';
    if (!ST().isAdult(c)) return c.name + ' is too young to fish.';
    if (tripsToday(S, c) >= FISH_TRIPS) return c.name + ' has fished twice today. Let it dry off.';
    return '';
  }
  function pickFish(rng, W, r, dive) {
    const list = Object.keys(FISH).map((id) => [id, FISH[id].w(W, r, dive)]).filter((x) => x[1] > 0);
    return rng.weighted(list, (x) => x[1])[0];
  }
  // One trip off the pier: its dives, each a catch or a miss, in order. (Nothing is given yet.)
  function fishTrip(S, c, rng) {
    const P = ST().pheno(c), r = fishRating(P) / 100, W = P.weightKg, dive = divesUnder(P);
    const n = 4 + Math.round(r * 4), dives = [];
    for (let i = 0; i < n; i++) {
      const ok = rng.chance(0.2 + 0.65 * r);
      dives.push({ ok, fish: ok ? pickFish(rng, W, r, dive) : null });
    }
    return { c, dives, r };
  }
  // Land a trip: the fish into your bag, trust for the work, an hour gone.
  function landTrip(S, trip) {
    const c = trip.c, got = trip.dives.filter((d) => d.ok).map((d) => d.fish);
    for (const id of got) ST().give(S, id, 1);
    if (c.fishDay !== S.day) { c.fishDay = S.day; c.fishN = 0; }
    c.fishN++;
    c.fishKg = +((c.fishKg || 0) + got.reduce((s, id) => s + FISH[id].kg, 0)).toFixed(2);
    ST().trust(c, 0.02);
    S.time = Math.min(29.9, S.time + TRIP_HOURS);
    return got;
  }
  const fishValue = (ids) => ids.reduce((s, id) => s + (RB.items.ITEMS[id] ? RB.items.ITEMS[id].price : 0), 0);

  // ---- the fishing race: four birds off the pier, the first to land RACE_FISH fish wins (and if
  // nobody does in time, the most fish). One race a day; the ranch's regulars are the same all day.
  const RACE_FISH = 5, RACE_TIME = 45, RACE_FEE = 40, RACE_PRIZE = [200, 70, 0, 0];
  const RACE_KINDS = ['gull', 'pelican', 'cormorant', 'penguin', 'puffin', 'booby', 'skimmer', 'heron', 'albatross'];
  const RANCH_NAMES = ['Seu Tainha', 'Dona Ostra', 'Zé Anzol', 'Neide Rede', 'Tiao Boia', 'Rosa Maré'];
  function raceRivals(S) {
    const r = new Rng((S.seed ^ hashStr('ranch') ^ Math.imul(S.day + 11, 2654435761)) >>> 0), out = [];
    const names = r.shuffle(RANCH_NAMES.slice());
    for (let i = 0; i < 3; i++) {
      const g = RB.species.make(r.pick(RACE_KINDS), r, { sport: 0 });
      const c = { id: -1 - i, name: r.pick(ST().BIRD_NAMES), g, age: 6, train: {}, cond: 1, wins: 0, hp: 1, _P: null };
      out.push({ c, owner: names[i] });
    }
    return out;
  }
  const racedToday = (S) => !!(S.ranch && S.ranch.raced === S.day);
  // A race: { ents: [{ c, me, name, who, P, r, n (fish), kg, next (time of the next dive), under, fin }], t, done, events }
  function makeRace(S, c, seed) {
    const rng = new Rng(seed >>> 0), riv = raceRivals(S);
    const ents = [{ c, owner: 'you' }].concat(riv).map((e, i) => {
      const P = ST().pheno(e.c), r = fishRating(P) / 100;
      return { i, c: e.c, me: i === 0, name: e.c.name, who: e.owner, P, r, n: 0, kg: 0, got: [], next: rng.range(0.6, 2), under: 0, fin: null };
    });
    return { rng, ents, t: 0, done: false, events: [], ranked: null, W: ents.map((e) => e.P.weightKg) };
  }
  // dives come quicker for a better fisher; each is under for a moment, then a fish or nothing
  function stepRace(k, dt) {
    if (k.done) return;
    k.t += dt;
    for (const e of k.ents) {
      if (e.fin !== null) continue;
      if (e.under > 0) {
        e.under -= dt;
        if (e.under <= 0) {
          if (k.rng.chance(0.2 + 0.65 * e.r)) {
            const id = pickFish(k.rng, e.P.weightKg, e.r, divesUnder(e.P));
            if (id !== 'boot') { e.n++; e.kg += FISH[id].kg; }
            e.got.push(id);
            k.events.push({ t: k.t, i: e.i, kind: id === 'boot' ? 'boot' : 'fish', fish: id });
            if (e.n >= RACE_FISH) { e.fin = k.t; k.events.push({ t: k.t, i: e.i, kind: 'done' }); }
          } else k.events.push({ t: k.t, i: e.i, kind: 'miss' });
          e.next = k.t + k.rng.range(0.6, 1.2) * (4.2 - 2.6 * e.r);
        }
      } else if (k.t >= e.next) { e.under = k.rng.range(0.8, 1.4); k.events.push({ t: k.t, i: e.i, kind: 'dive' }); }
    }
    if (k.ents.every((e) => e.fin !== null) || k.t >= RACE_TIME) { k.done = true; rankRace(k); }
  }
  function rankRace(k) {
    const order = k.ents.slice().sort((a, b) => (a.fin === null ? Infinity : a.fin) - (b.fin === null ? Infinity : b.fin) || b.n - a.n || b.kg - a.kg);
    order.forEach((e, i) => { e.place = i + 1; });
    k.ranked = order;
  }
  function runRace(k, dt) { for (let i = 0; i < 20000 && !k.done; i++) stepRace(k, dt || 1 / 30); return k; }
  // Pay out a finished race: the prize, trust, the fish your bird landed. Returns your place.
  function settleRace(S, k) {
    const me = k.ents[0], c = me.c;
    S.ranch = S.ranch || {}; S.ranch.raced = S.day;
    const prize = RACE_PRIZE[me.place - 1] || 0;
    if (prize) { S.money += prize; S.stats.earned += prize; }
    for (const id of me.got) ST().give(S, id, 1);
    ST().trust(c, me.place === 1 ? 0.04 : 0.02);
    if (me.place === 1) { c.fishWins = (c.fishWins || 0) + 1; if (c.fishWins === 1) ST().note(S, c, 'won a fishing race at the ranch'); if (c.fishWins === 5) ST().title(c, 'Fishing champion'); }
    S.time = Math.min(29.9, S.time + TRIP_HOURS);
    return { place: me.place, prize };
  }

  RB.field = { FAL_MAX, FAL_STEP, DRILL_FEE, DRILLS, GLOVE, HOOD, SILVER, SILVER_CATCHES, GLOVE_MAX, gloveLevel, TITAN, WELL, PIN_TIME, PIN_REACH, pinTime, wellTrained, takeOf, huntRetired,
    RAPTOR_KINDS, HUNT_RANGE, isRaptor, isRaptorP, falOf, hooded, nightHunter, huntStats, huntSkill, huntsMax, huntsToday, huntsLeft,
    canHunt, preyWhy, huntChance, refuseChance, flown, STARTER, starterFalcon, drill, mewsStock, FISH, FISH_TRIPS, TRIP_HOURS, fishRating, divesUnder, tripsToday, canFish, pickFish, fishTrip, landTrip, fishValue,
    RACE_FISH, RACE_TIME, RACE_FEE, RACE_PRIZE, RACE_KINDS, raceRivals, racedToday, makeRace, stepRace, runRace, settleRace };
})();
