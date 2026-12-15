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
  // can be one too). Its hunter numbers run alongside its fighting ones (its Hunter tab on the card):
  // fly speed (as speed is in the ring), stamina, agility (as wits) and burst (how fast it reaches its
  // top speed). Each has a limit set by the bird's size: small birds of prey can fly far faster (a fly
  // speed limit of 170 to 220) but tire sooner; big ones last longer (stamina 150 to 180) and get off
  // the mark a little harder, but turn less sharply. The tonic of eternal vigor raises every limit by a
  // tenth. Drills at the Flying Field (three a day) add FAL_STEP of training to one number, and a bonus
  // on top when its minigame goes well (DRILL_BONUS by grade), up to FAL_MAX.
  const FAL_MAX = 0.4, FAL_STEP = 0.04, DRILL_FEE = 25, DRILLS_A_DAY = 3, GLOVE = 'glove', HOOD = 'falconhood', SILVER = 'silverglove';
  const HSTATS = [['fly', 'Fly speed'], ['stamina', 'Stamina'], ['agility', 'Agility'], ['burst', 'Burst']];
  // The glove: everyone has one from the start (level 1, CATCHES catches a day for every bird); Old
  // Tibúrcio sells four upgrades, to level GLOVE_MAX, each CATCHES_STEP more. The silver glove (Old
  // Bira's prize, handed over by Tibúrcio) has no daily limit at all, and nothing bates off it.
  const GLOVE_MAX = 5, CATCHES = 10, CATCHES_STEP = 3;
  const gloveLevel = (S) => (S.equip[GLOVE] ? 1 + Math.min(GLOVE_MAX - 1, (S.up && S.up.glove) || 0) : 0);
  // Weight classes (phenotype.js): a hunter takes its own class or lighter and brings it back; one
  // class up it knocks the bird down and pins it for you to collect; two up only a well-trained one
  // (WELL in drills, all told) manages that. Titanweights only Haast's eagle takes; Colossalweights and
  // people are for the heavy net alone.
  const HEAVY = 5, TITAN = 6, COLOSSAL = 7, WELL = 0.8, PIN_TIME = 10, PIN_REACH = 190;
  const DRILLS = [
    ['fly', 'Lure chase', 'Tibúrcio swings a lure on a line, faster every pass: fly speed.'],
    ['stamina', 'Long flights', 'Out to the far post and back, again and again: stamina.'],
    ['agility', 'Hidden lure', 'The lure pops up where it is least expected: agility.'],
    ['burst', 'Quick starts', 'Off the glove at a word, flat out from a standstill, again and again: burst.'],
  ];
  // what the Falconer's Tent sells: falcons, owls and eagles
  const RAPTOR_KINDS = ['falcon', 'kestrel', 'merlin', 'gyrfalcon', 'caracara', 'owl', 'barnowl', 'snowyowl', 'burrowingowl', 'pygmyowl', 'eagle', 'harpy'];
  const HUNT_RANGE = 1700; // how far a raptor flies out

  const isRaptorP = (P) => !!P && !P.person && !P.mutant && P.canFly && P.talon >= 0.7 && P.hook >= 0.7;
  const isRaptor = (c) => !!c && !c.person && isRaptorP(ST().pheno(c));
  const isHaast = (P) => !!(P.species && P.species.id === 'haast');
  // its drills so far (saves from before the four hunter numbers kept speed and wits)
  const falOf = (c) => { const f = c.fal || {}; return { fly: f.fly !== undefined ? f.fly : f.speed || 0, stamina: f.stamina || 0, agility: f.agility !== undefined ? f.agility : f.wits || 0, burst: f.burst || 0 }; };
  // night hunters (a kind that comes out at night, or very big eyes) are at home in the dark and a
  // little dazzled by day; the snowy, burrowing and pygmy owls hunt by day like the falcons
  const nightHunter = (P) => !!(P.species && RB.species.SPECIES[P.species.id] && RB.species.SPECIES[P.species.id].night) || P.eye >= 1.75;
  // how big a bird of prey it is: 0 (a pygmy owl) to 1 (an eagle of 15 kg and more)
  const sizeOf = (P) => clamp01(Math.log(Math.max(0.05, P.weightKg) / 0.1) / Math.log(150));
  function hunterCaps(P, eternal) {
    const s = sizeOf(P), k = eternal ? 1.1 : 1;
    return { fly: Math.round((100 + 120 * (1 - s)) * k), stamina: Math.round((70 + 110 * Math.pow(s, 0.9)) * k), agility: Math.round((105 - 35 * s) * k), burst: Math.round((100 + 25 * s) * k) };
  }
  // how much each number its genes give it, 0..1: pointed wings, a quick nerve and light wing loading
  // to fly fast; the same wind as in the ring; a sharp head and quick reflexes to turn; muscle to burst
  function huntGenes(P) {
    const q = clamp01((P.reflex - 0.8) / 0.8);
    return {
      fly: clamp01(0.3 * q + 0.4 * clamp01(P.wingPoint) + 0.3 * clamp01(P.wingLoad / 4)),
      stamina: clamp01(P.rateCap && P.rateCap.stamina ? P.rate.stamina / P.rateCap.stamina : 0.45),
      agility: clamp01(0.7 * P.rate.wits / 100 + 0.3 * q),
      burst: clamp01(0.5 * clamp01((P.muscle - 0.7) / 0.8) + 0.5 * q),
    };
  }
  // Its hunter numbers, each up to its limit (cap): an untrained bird shows about half its limits, a
  // fully drilled one most of them. { fly, stamina, agility, burst, cap }
  function huntStats(c) {
    const P = ST().pheno(c), g = huntGenes(P), f = falOf(c), cap = hunterCaps(P, !!c.eternal), out = { cap };
    for (const [k] of HSTATS) out[k] = Math.round(cap[k] * Math.min(1, 0.35 + 0.25 * g[k] + 0.4 * f[k] / FAL_MAX));
    return out;
  }
  // what the numbers mean out on the map: top speed (units a second; wild birds fly at about 520),
  // how fast it gets there, how sharply it turns (radians a second) and how long it can fly (seconds)
  function flightOf(c) {
    const h = huntStats(c);
    return { speed: 260 + 6.5 * h.fly, accel: 500 + 15 * h.burst, turn: 1.2 + h.agility / 30, endurance: 4 + h.stamina / 8 };
  }
  const wellTrained = (c) => { const f = falOf(c); return f.fly + f.stamina + f.agility + f.burst >= WELL - 1e-9; };
  // catches a day (misses do not count): CATCHES, more for each glove upgrade, and no limit at all
  // (Infinity) with the silver glove
  const huntsMax = (S, c) => (S.equip[SILVER] ? Infinity : CATCHES + CATCHES_STEP * Math.max(0, gloveLevel(S) - 1));
  const huntsToday = (S, c) => (c.huntDay === S.day ? c.huntN || 0 : 0);
  const huntsLeft = (S, c) => Math.max(0, huntsMax(S, c) - huntsToday(S, c));
  // a retired bird of prey still hunts; it only stops drilling, unless it drank the tonic of eternal vigor
  const drillRetired = (c) => ST().isRetired(c) && !c.eternal;
  const huntRetired = () => false;

  // ---- each bird of prey has its own hood, in leathers and a plume of your choosing (its Hunter tab).
  // Hooded it rests: it cannot fly, but gets its wind back three times as fast. The button above the
  // glove on the map takes it off (then tap a bird to fly at) or puts it back on.
  const HOOD_LEATHER = ['#8a5a34', '#4a3324', '#7a2f2f', '#2f4a3a', '#23314a', '#c9a56a', '#e9e1cf'];
  const HOOD_PLUME = ['#d7372f', '#e9b44c', '#2a9d8f', '#f4f1e8', '#6d4c7d', '#23314a', '#7fb069'];
  const hoodOf = (c) => Object.assign({ on: true, leather: 0, plume: 0 }, c.hood || {});
  const hooded = (c) => !!c && isRaptor(c) && hoodOf(c).on;
  // its wind out on the hunt: c.hs (0..1) as it was at c.hsAt (the clock, in hours); it comes back
  // with time, STAM_REST seconds for a full recovery, STAM_HOOD hooded. It needs STAM_MIN to fly.
  const STAM_REST = 60, STAM_HOOD = 18, STAM_MIN = 0.3;
  const clockH = (S) => S.day * 24 + S.time;
  function staminaNow(S, c) {
    if (c.hs === undefined) return 1;
    const secs = Math.max(0, clockH(S) - (c.hsAt || 0)) * ST().hourSeconds(S.time);
    return Math.min(1, c.hs + secs / (hoodOf(c).on ? STAM_HOOD : STAM_REST));
  }
  function setStamina(S, c, v) { c.hs = clamp01(v); c.hsAt = clockH(S); }
  // hood on or off (its wind so far is settled first, at the old pace)
  function setHood(S, c, on) { setStamina(S, c, staminaNow(S, c)); c.hood = Object.assign(hoodOf(c), { on: !!on }); }

  // '' if it can be flown now, or why not
  function canHunt(S, c) {
    if (!isRaptor(c)) return c.name + ' has not got the talons and the hooked bill of a hunter.';
    if (!S.equip[GLOVE]) return 'You need a falconer\'s glove to fly a bird of prey. The Falconer\'s Tent sells them.';
    if (!ST().isAdult(c)) return c.name + ' is too young to hunt.';
    if (c.hp < 0.5) return c.name + ' is too badly hurt to hunt. The vet can see to it.';
    if (!huntsLeft(S, c)) return c.name + ' has made all its catches for today.' + (gloveLevel(S) < GLOVE_MAX ? ' (A better glove from the Falconer\'s Tent lets it make more.)' : '');
    if (staminaNow(S, c) < STAM_MIN) return c.name + ' is out of wind. Let it rest a while (hooded, it gets its wind back three times as fast).';
    return '';
  }
  // How c takes a bird of wP's weight: 'carry' (brought back to the glove), 'pin' (knocked down and
  // held until you come for it), or '' (it cannot).
  function takeOf(c, wP) {
    const P = ST().pheno(c), rc = P.weightClass, pc = wP.weightClass;
    if (wP.person || pc >= COLOSSAL || (pc === TITAN && !isHaast(P))) return '';
    if (pc <= rc) return 'carry';
    if (pc === rc + 1 || (pc === rc + 2 && wellTrained(c))) return 'pin';
    return '';
  }
  // '' if c could take wP (the wild bird's phenotype), or why not
  function preyWhy(c, wP, o) {
    o = o || {};
    if (o.legend) return 'Shades is too clever for any bird of prey: only a heavy net holds him.';
    if (wP.person) return 'It will not hunt people: only a heavy net takes a person.';
    if (wP.weightClass >= COLOSSAL) return 'Far too heavy: only a heavy net holds a Colossalweight.';
    const P = ST().pheno(c), rc = P.weightClass;
    if (wP.weightClass === TITAN && !isHaast(P)) return 'Only a Haast\'s eagle takes a Titanweight. Anything else needs a heavy net.';
    if (wP.weightClass === rc + 2 && !wellTrained(c)) return 'Two weight classes up: only a well-trained bird takes that on (drills at the Flying Field).';
    if (wP.weightClass > rc + 2) return 'Far too big for ' + c.name + ' to take.';
    return '';
  }
  // The chance a strike takes the prey once the bird has caught up with it (the chase itself is flown
  // out on the map, with the bird's fly speed, burst and stamina): its agility against the prey's
  // wariness, the prey's weight against its own, how far it trusts you, and the hour. o: { night }
  // o.stoop: sent up to dive on it (default: the bird's own stoop switch, setStoop)
  function huntChance(S, c, wP, o) {
    o = o || {};
    const P = ST().pheno(c), h = huntStats(c);
    if (!takeOf(c, wP)) return 0;
    const up = wP.weightClass - P.weightClass, size = up <= 0 ? 1 : up === 1 ? 0.75 : 0.55;
    const stoop = o.stoop === undefined ? stooping(c) : !!o.stoop && canStoop(c);
    if (stoop && up <= 0) return 1; // a stoop makes sure of prey its own weight or lighter
    const evade = 0.2 + 0.35 * clamp01(wP.focus) + 0.25 * clamp01((wP.reflex - 0.7) / 0.8) + (wP.canFly ? 0.1 : 0);
    const nightOwl = nightHunter(P), hour = o.night ? (nightOwl ? 1.1 : 0.6) : nightOwl ? 0.8 : 1;
    const p = clamp((0.2 + 0.75 * clamp01(h.agility / 110) - 0.5 * evade) * size * (0.6 + 0.4 * clamp01(c.bond)) * hour, 0.03, 0.95);
    return stoop && up === 1 ? Math.min(1, p + STOOP_UP) : p; // a class up it helps a little; two up, not at all
  }
  // The stoop (moves.js), on the hunt: a bird that has it can be sent up to dive on the prey instead
  // of chasing it down. Sure of prey its own class or lighter, +16% on prey a class heavier, nothing
  // two up; but the climb costs STOOP_WIND at once and it tires STOOP_DRAIN times as fast meanwhile.
  // Switched on and off by the hood (map.js: G); short of wind for the climb, it chases as ever.
  const STOOP_UP = 0.16, STOOP_WIND = 0.15, STOOP_DRAIN = 1.35;
  const canStoop = (c) => !!c && !c.person && RB.moves.has(ST().pheno(c), 'stoop');
  const stooping = (c) => !!(c && c.stoop) && canStoop(c);
  function setStoop(c, on) { c.stoop = !!on && canStoop(c); }
  const windDrain = (c) => (stooping(c) ? STOOP_DRAIN : 1);
  // a flight's start: { p (the strike's chance), wind (what it sets off with), stoop (diving or not) }. o: { night }
  function flightStart(S, c, wP, o) {
    const wind = staminaNow(S, c), stoop = stooping(c) && wind >= STAM_MIN + STOOP_WIND;
    return { p: huntChance(S, c, wP, Object.assign({}, o, { stoop })), wind: stoop ? wind - STOOP_WIND : wind, stoop };
  }
  // A raptor that does not trust you yet may bate off the glove instead of flying (never off the silver glove).
  const refuseChance = (c, S) => (S && S.equip[SILVER] ? 0 : clamp((0.35 - clamp01(c.bond)) * 1.5, 0, 0.5));
  // A pinned bird waits this long (seconds) for the truck; a nimbler bird holds it a little longer.
  const pinTime = (c) => PIN_TIME + huntStats(c).agility / 20;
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
  // A drill at the Flying Field: '' if done, or why not. Three a day for each bird; each counts its
  // FAL_STEP at once, and its minigame may add a bonus after (drillBonus).
  const drillsToday = (S, c) => (c.falDay === S.day ? c.falN || 1 : 0); // (saves from before kept one a day, no count)
  function drill(S, c, kind) {
    if (!isRaptor(c)) return c.name + ' is no bird of prey.';
    if (!ST().isAdult(c)) return c.name + ' is too young.';
    if (drillRetired(c)) return c.name + ' is retired: it still hunts, but its drilling days are over (the tonic of eternal vigor would let it go on).';
    const n = drillsToday(S, c);
    if (n >= DRILLS_A_DAY) return c.name + ' has had its ' + DRILLS_A_DAY + ' drills for today.';
    const f = falOf(c);
    if (f[kind] === undefined) return 'No such drill.';
    if (f[kind] >= FAL_MAX - 1e-9) return c.name + ' cannot get any better at that.';
    const fee = S.sandbox ? 0 : DRILL_FEE;
    if (S.money < fee) return 'A drill costs $' + fee + '.';
    S.money -= fee;
    f[kind] = Math.min(FAL_MAX, +(f[kind] + FAL_STEP).toFixed(3));
    c.fal = f; c.falDay = S.day; c.falN = n + 1; c.falPend = kind; // the minigame's bonus is still to come
    ST().trust(c, 0.03);
    return '';
  }
  // How the drill's minigame went: score 0..1 -> grade 0 (fair: the drill as it is), 1 (good) or 2
  // (excellent), and the bonus each adds on top of FAL_STEP.
  const DRILL_GRADES = ['Fair', 'Good', 'Excellent'], DRILL_BONUS = [0, 0.02, 0.04];
  const drillGrade = (score) => (score >= 0.85 ? 2 : score >= 0.5 ? 1 : 0);
  // The bonus for the drill just counted (once: a second call adds nothing). Returns { grade, bonus, total }.
  function drillBonus(S, c, kind, score) {
    const grade = drillGrade(score || 0);
    if (c.falPend !== kind) return { grade, bonus: 0, total: 0 };
    delete c.falPend;
    const f = falOf(c), bonus = Math.max(0, Math.min(FAL_MAX - f[kind], DRILL_BONUS[grade]));
    f[kind] = +(f[kind] + bonus).toFixed(3); c.fal = f;
    if (grade === 2) ST().trust(c, 0.01);
    return { grade, bonus, total: FAL_STEP + bonus };
  }
  // Every game starts with a trained falcon in the truck, and the glove to fly it from (saves from before
  // nets went out get one too: state.js). Its numbers come from its own seed, so nothing else shifts.
  const STARTER = 'Flecha';
  function starterFalcon(S, at) {
    const r = new Rng((S.seed ^ hashStr('first falcon')) >>> 0);
    const c = ST().addBird(S, RB.species.make('falcon', r, { sex: 'F', sport: 0 }), { name: STARTER, bond: 0.6, origin: 'start', at: at || 'cage' });
    c.fal = { fly: FAL_MAX, stamina: FAL_MAX, agility: FAL_MAX, burst: FAL_MAX }; // fully drilled
    c.keep = true; // yours for good: never sold, traded, freed or lost (state.js: bound)
    c.at = 'hawk'; c.house = 0; // rides in the truck's hawk box; her cage in the house is the first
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
  // who can race: the birds along with you, in the truck's cage or the boat's fishing cabin (no people)
  const raceEntrants = (S) => S.birds.filter((c) => (c.at === 'cage' || c.at === 'fish') && !c.person);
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

  RB.field = { FAL_MAX, FAL_STEP, DRILL_FEE, DRILLS_A_DAY, DRILL_GRADES, DRILL_BONUS, drillGrade, drillBonus, drillsToday, DRILLS, GLOVE, HOOD, SILVER, GLOVE_MAX, CATCHES, CATCHES_STEP, gloveLevel, HEAVY, TITAN, COLOSSAL, WELL, PIN_TIME, PIN_REACH, pinTime, wellTrained, takeOf, huntRetired, drillRetired,
    HSTATS, sizeOf, hunterCaps, huntGenes, flightOf, isHaast, HOOD_LEATHER, HOOD_PLUME, hoodOf, setHood, STAM_REST, STAM_HOOD, STAM_MIN, staminaNow, setStamina,
    RAPTOR_KINDS, HUNT_RANGE, isRaptor, isRaptorP, falOf, hooded, nightHunter, huntStats, huntsMax, huntsToday, huntsLeft,
    canHunt, preyWhy, huntChance, STOOP_UP, STOOP_WIND, STOOP_DRAIN, canStoop, stooping, setStoop, windDrain, flightStart, refuseChance, flown, STARTER, starterFalcon, drill, mewsStock, FISH, FISH_TRIPS, TRIP_HOURS, fishRating, divesUnder, tripsToday, canFish, pickFish, fishTrip, landTrip, fishValue,
    RACE_FISH, RACE_TIME, RACE_FEE, RACE_PRIZE, RACE_KINDS, raceRivals, racedToday, raceEntrants, makeRace, stepRace, runRace, settleRace };
})();
