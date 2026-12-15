// stable.js — the neighbours' own birds, the ones that fight at the arenas. Every house belongs to
// the part of the county around one arena, and its people keep a few birds for that arena's cards.
// Those birds are real: they grow up, get older and retire, and the neighbour replaces them with a
// bird caught near the house, one bought, or a chick raised from a pair of their own. A bird you
// sell or trade to a neighbour joins their stable and may turn up on their arena's cards.
// Each mainland arena also keeps a few birds of its own, one or two of every weight class, so that a
// class nobody around the arena has on the day's card still has a bout; the arena trades those for
// birds of yours, but never buys or sells.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, hashStr } = RB.core;
  const ST = () => RB.state, EC = () => RB.economy;

  // the arena each house's people fight at, by house number: the first twelve (house0 .. house11),
  // then the eighteen who moved in when the land grew (world.js MORE_HOUSES), six to every arena
  const REGION = ['backyard', 'backyard', 'city', 'backyard', 'grand', 'county', 'county', 'cellar', 'cellar', 'cellar', 'city', 'grand',
    'backyard', 'backyard', 'backyard', 'city', 'city', 'city', 'city', 'county', 'county', 'county', 'county', 'grand', 'grand', 'grand', 'grand', 'cellar', 'cellar', 'cellar'];
  // how many birds each keeps (one more where only two households share an arena; with six to an
  // arena now, a few less than when there were two or three)
  const SIZE = { trainer: 5, breeder: 4, collector: 3, villager: 3 };
  // how common each weight class is among an arena's birds, by its tier: heavier the higher you go
  const CLASS_MIX = [
    [2, 3, 4, 4, 2, 1, 0, 0],
    [1, 2, 3, 4, 4, 2, 0.5, 0],
    [0, 1, 2, 3, 4, 4, 1.5, 0],
    [0, 0, 1, 2, 3, 4, 4, 0.5],
    [0, 0, 0, 1, 3, 4, 4, 1.5],
  ];
  // how each kind of neighbour comes by a new bird: [caught, bought, raised]
  const HOW = { villager: [6, 2, 2], breeder: [2, 2, 6], trainer: [3, 5, 2], collector: [2, 6, 2] };
  // the share of an arena's fit birds on the day's cards (the rest fight the exhibitions)
  const CARD_SHARE = 0.45;

  const houseNo = (id) => (/^h_\d+$/.test(id) ? +id.slice(2) : -1);
  // an arena's own birds are kept under 'ar_' and its id
  const isArena = (id) => typeof id === 'string' && id.startsWith('ar_');
  const arenaKey = (arenaId) => 'ar_' + arenaId;
  const regionOf = (id) => (isArena(id) ? (REGION.includes(id.slice(3)) ? id.slice(3) : null) : REGION[houseNo(id)] || null);
  const housesOf = (arenaId) => REGION.map((a, i) => (a === arenaId ? 'h_' + i : null)).filter(Boolean);
  const hasRegion = (arenaId) => REGION.includes(arenaId);
  const tierOf = (id) => { const a = EC().ARENA[regionOf(id)]; return a ? a.tier : 0; };
  const target = (npc) => (SIZE[npc.role] || 4) + (housesOf(regionOf(npc.id)).length <= 2 ? 1 : 0);

  // The world of a game (its people and houses): the one in play, or one made again from the seed.
  const worlds = new Map();
  function worldOf(S) {
    if (RB.game && RB.game.S === S && RB.game.world) return RB.game.world;
    let w = worlds.get(S.seed);
    if (!w) { if (worlds.size > 3) worlds.clear(); w = RB.world.generate(S.seed); worlds.set(S.seed, w); }
    return w;
  }
  const npcOf = (S, id) => worldOf(S).npcs.find((n) => n.id === id) || null;
  const ownerName = (S, id) => { if (isArena(id)) { const a = EC().ARENA[id.slice(3)]; return a ? a.name : 'the arena'; } const n = npcOf(S, id); return n ? RB.npc.current(S, n).name : 'a neighbour'; };
  // 'the Backyard Pit' (an arena, with its article) or 'Dona Lu' (a neighbour)
  const the = (name) => (/^The /.test(name) ? name : 'the ' + name);
  const ownerRef = (S, id) => (isArena(id) ? the(ownerName(S, id)) : ownerName(S, id));
  // where a bird is kept: 'at the Backyard Pit' or 'at Dona Lu\'s'
  const keptAt = (S, id) => 'at ' + (isArena(id) ? ownerRef(S, id) : ownerName(S, id) + '\'s');

  // Which weight class each kind normally makes.
  let classOfKind = null;
  function kindClass(id) {
    if (!classOfKind) { classOfKind = {}; EC().speciesByClass().forEach((ids, wc) => { for (const k of ids) classOfKind[k] = wc; }); }
    return classOfKind[id];
  }

  // ---- new birds
  const TRAIN = ['muscle', 'reflex', 'lungs', 'courage', 'tough'];
  const trainCap = (role, tier) => (role === 'trainer' ? 0.1 + 0.05 * tier : 0.04 + 0.03 * tier);
  function freeName(rec, r) {
    const used = new Set(rec.birds.map((b) => b.name));
    for (let i = 0; i < 20; i++) { const n = r.pick(ST().BIRD_NAMES); if (!used.has(n)) return n; }
    return r.pick(ST().BIRD_NAMES) + ' ' + (2 + r.int(0, 97));
  }
  // A bird joins a neighbour's stable. o: { from, age, mom, dad, momKey, dadKey, ma, pa }
  function newBird(S, npc, rec, g, o, r) {
    const c = ST().makeBird(S, g, { name: freeName(rec, r), bond: 0.3, origin: o.from === 'bred' ? 'bred' : o.from === 'caught' ? 'wild' : 'bought', mom: o.mom, dad: o.dad, momKey: o.momKey, dadKey: o.dadKey, ma: o.ma, pa: o.pa, age: 0 });
    const P0 = ST().pheno(c);
    c.age = o.age === undefined ? r.int(P0.growDays + 1, Math.max(P0.growDays + 2, Math.round(P0.lifespan * 0.5))) : o.age;
    const cap = trainCap(npc.role, tierOf(npc.id));
    if (c.age > P0.growDays) for (const k of TRAIN) c.train[k] = +(cap * r.range(0.3, 1)).toFixed(2);
    c.at = 'stable'; c.owner = npc.id; c.from = o.from; c.since = S.day; c._P = null;
    return c;
  }
  // A kind from the land around the house, leaning to the arena's weights; null if none would do.
  function caughtKind(S, npc, r) {
    const w = worldOf(S), site = w.site[npc.site], mix = CLASS_MIX[Math.min(4, tierOf(npc.id))];
    const list = RB.world.faunaAt(w, site.x, site.y).map((e) => { const m = mix[kindClass(e[0])] || 0; return [e[0], e[1] * m * m]; }).filter((e) => e[1] > 0);
    return list.length ? r.weighted(list, (e) => e[1])[0] : null;
  }
  // A pair of the stable's grown birds that could raise a chick, or null.
  function pairOf(rec, r) {
    const ok = (c) => ST().isAdult(c) && !ST().isRetired(c);
    const hens = rec.birds.filter((c) => ok(c) && c.g.sex === 'F'), cocks = rec.birds.filter((c) => ok(c) && c.g.sex === 'M');
    return hens.length && cocks.length ? [r.pick(hens), r.pick(cocks)] : null;
  }
  // A new bird for a neighbour: caught, bought or raised at home. start: when the stable is first set up
  // (no chicks then, and the birds are of every age, so they do not all retire at once).
  function arrival(S, npc, rec, r, start) {
    const tier = Math.min(4, tierOf(npc.id)), w = HOW[npc.role] || HOW.villager;
    // they keep both hens and cocks, so there is always a pair to raise chicks from
    const hens = rec.birds.filter((c) => c.g.sex === 'F').length, sex = r.chance(0.75) === (hens * 2 < rec.birds.length) ? 'F' : 'M';
    let how = r.weighted([['caught', w[0] * Math.max(0.25, 1 - 0.2 * tier)], ['bought', w[1]], ['bred', start ? 0 : w[2]]], (e) => e[1])[0]; // up at the big arenas, birds are bought more than caught
    if (how === 'bred') {
      const pair = pairOf(rec, r);
      if (pair) {
        const [mom, dad] = pair, lb = ST().label, kk = ST().kindKey;
        const g = RB.genome.breed(mom.g, dad.g, r);
        return newBird(S, npc, rec, g, { from: 'bred', age: 0, mom: lb(mom), dad: lb(dad), momKey: kk(mom), dadKey: kk(dad), ma: { id: mom.id, name: mom.name, sex: 'F' }, pa: { id: dad.id, name: dad.name, sex: 'M' } }, r);
      }
      how = 'bought';
    }
    if (how === 'caught') {
      const id = caughtKind(S, npc, r);
      if (id) return newBird(S, npc, rec, RB.species.make(id, r, { sex, sport: 0.02 * tier }), { from: 'caught' }, r);
    }
    // bought: a collector now and then comes home with something strange from the Curio Aviary
    if (npc.role === 'collector' && r.chance(0.35)) {
      const e = RB.npc.exotic(r);
      return newBird(S, npc, rec, e.g, { from: 'bought', mom: e.mom, dad: e.dad, momKey: e.momKey, dadKey: e.dadKey }, r);
    }
    const wc = r.weighted(CLASS_MIX[tier].map((x, i) => [i, x]).filter((e) => e[1] > 0), (e) => e[1])[0];
    return newBird(S, npc, rec, EC().pickFighter(r, wc, tier, false, sex).g, { from: 'bought' }, r);
  }
  // A household's stable as it stands when you first meet it, or when someone new moves into the house.
  function build(S, npc, gen) {
    const r = new Rng((S.seed ^ hashStr('stable:' + npc.id + ':' + gen)) >>> 0), rec = { gen, birds: [] };
    for (let i = 0, n = target(npc); i < n; i++) rec.birds.push(arrival(S, npc, rec, r, true));
    // a few are still growing up
    for (const c of rec.birds) if (r.chance(0.15)) { const P = ST().pheno(c); c.age = r.int(1, P.growDays); for (const k of TRAIN) c.train[k] = 0; c._P = null; }
    return rec;
  }
  // A household's birds: { gen, birds }, set up the first time anyone asks (and again for a newcomer).
  // An arena's own ('ar_' + its id): see arenaStable.
  function stableOf(S, id) {
    if (isArena(id)) return regionOf(id) ? arenaStable(S, id.slice(3)) : null;
    if (houseNo(id) < 0) return null;
    S.stables = S.stables || {};
    const gen = RB.npc.info(S, id).gen || 0;
    let rec = S.stables[id];
    if (!rec || rec.gen !== gen) { const npc = npcOf(S, id); if (!npc) return null; rec = S.stables[id] = build(S, npc, gen); }
    return rec;
  }
  // Where a stable bird is, and who keeps it: { c, id, rec }, or null.
  function find(S, birdId) {
    for (const id of Object.keys(S.stables || {})) { const rec = S.stables[id], c = rec.birds.find((b) => b.id === birdId); if (c) return { c, id, rec }; }
    return null;
  }

  // ---- the arena's own birds
  const NCLASS = () => RB.pheno.WEIGHT_CLASSES.length;
  const PER_CLASS = 2; // the most it keeps of one class: a second comes in only while the first rests
  // A bird in from the circuit: the pick of a few of the weight, trained for the arena's level.
  function circuit(S, arenaId, rec, wc, r, start) {
    const tier = EC().ARENA[arenaId].tier, sex = r.chance(0.5) ? 'M' : 'F';
    let P = EC().pickFighter(r, wc, tier, false, sex);
    for (let i = 0; i < 6 && P.weightClass !== wc; i++) P = EC().pickFighter(r, wc, tier, false, sex); // it has to make the weight
    const c = ST().makeBird(S, P.g, { name: freeName(rec, r), bond: 0.3, origin: 'bought', age: 0 }), P0 = ST().pheno(c);
    // grown, and of any age at first (so they do not all retire at once); later ones arrive in their prime
    c.age = r.int(P0.growDays + 1, Math.max(P0.growDays + 2, Math.round(P0.lifespan * (start ? 0.5 : 0.3))));
    Object.assign(c.train, EC().trainOf(tier));
    c.at = 'stable'; c.owner = arenaKey(arenaId); c.from = 'circuit'; c.since = S.day; c._P = null;
    return c;
  }
  // An arena's own birds: { gen, birds }, one of every weight class to begin with.
  function arenaStable(S, arenaId) {
    if (!hasRegion(arenaId)) return null;
    S.stables = S.stables || {};
    const id = arenaKey(arenaId);
    let rec = S.stables[id];
    if (!rec) {
      const r = new Rng((S.seed ^ hashStr('stable:' + id)) >>> 0);
      rec = S.stables[id] = { gen: 0, birds: [] };
      for (let wc = 0; wc < NCLASS(); wc++) rec.birds.push(circuit(S, arenaId, rec, wc, r, true));
    }
    return rec;
  }
  // The arena's birds that stand in on a day's card: one for each weight class that none of the
  // households' birds on the card is in, if it has one fit to fight. (The one that fought today stays
  // on the card for the rest of the day.) [{ c, id }]
  function cover(S, arenaId, day, onCard) {
    const rec = arenaStable(S, arenaId);
    if (!rec) return [];
    const have = new Set((onCard || split(S, arenaId, day).cards).map((e) => ST().pheno(e.c).weightClass)), pick = new Map();
    for (const c of rec.birds.slice().sort((a, b) => (b.fought === day) - (a.fought === day) || a.id - b.id)) {
      if (!fit(S, c, day)) continue;
      const wc = ST().pheno(c).weightClass;
      if (!have.has(wc) && !pick.has(wc)) pick.set(wc, c);
    }
    return [...pick.values()].map((c) => ({ c, id: arenaKey(arenaId) }));
  }
  // Every night: older, rested, the old ones retired, and a new one in from the circuit for any class
  // that has nobody fit to fight tomorrow.
  function arenaNight(S, id, r, lines) {
    const rec = S.stables[id], arenaId = id.slice(3);
    if (!regionOf(id)) return;
    for (const c of rec.birds.slice()) {
      if (c.rest > 0) c.rest--;
      c.tired = false; c.hp = 1;
      if (ST().isRetired(c)) { retire(S, rec, c, lines); continue; }
      c.age++; c._P = null;
      if (ST().isRetired(c)) retire(S, rec, c, lines);
    }
    for (let wc = 0; wc < NCLASS(); wc++) {
      const of = rec.birds.filter((c) => ST().pheno(c).weightClass === wc && ST().isAdult(c)), ready = of.filter((c) => c.rest <= 0);
      if (of.length < PER_CLASS && !ready.length) rec.birds.push(circuit(S, arenaId, rec, wc, r, false));
      // once two of a class are fit again, the one that came in last goes back out on the circuit
      else if (ready.length >= 2) { const spare = ready.filter((c) => c.from === 'circuit').sort((a, b) => b.since - a.since || b.id - a.id)[0]; if (spare) rec.birds.splice(rec.birds.indexOf(spare), 1); }
    }
  }
  // Would the arena take this bird of yours for that one of theirs? '' or why not. They trade only
  // within a weight class, and only for a bird about as good as theirs or better (by the numbers that
  // win bouts: not much less, though it may be a great deal more).
  const TRADE_MIN = 0.9;
  function tradeWhy(S, mine, theirs) {
    if (mine.person) return 'They trade birds, not people.';
    if (mine.visitor) return 'Not yours to trade.';
    if (mine.keep) return 'Yours for good: not for trading.';
    if (ST().isRetired(mine)) return 'Retired: too old to fight.';
    if (!ST().isAdult(mine)) return 'Too young.';
    const Pm = ST().pheno(mine), Pt = ST().pheno(theirs);
    if (Pm.weightClass !== Pt.weightClass) return 'Not a ' + EC().className(Pt.weightClass) + '.';
    if (EC().fightScore(Pm) < EC().fightScore(Pt) * TRADE_MIN) return 'Not as good as ' + theirs.name + '.';
    return '';
  }
  // The swap itself: theirs into your truck, yours into the arena's stable. Returns '' or why not.
  function tradeArena(S, arenaId, mine, theirs) {
    const rec = arenaStable(S, arenaId), why = rec && rec.birds.includes(theirs) ? tradeWhy(S, mine, theirs) : 'They do not have that bird.';
    if (why) return why;
    const where = the(EC().ARENA[arenaId].name);
    rec.birds.splice(rec.birds.indexOf(theirs), 1);
    ST().fameLeave(S, mine, 'Traded to ' + where);
    join(S, arenaKey(arenaId), mine, 'traded');
    ST().removeBird(S, mine);
    for (const k of ['owner', 'from', 'since', 'fought']) delete theirs[k];
    theirs.at = 'cage'; theirs._P = null;
    S.birds.push(theirs);
    ST().note(S, theirs, 'traded from ' + where + ' (' + theirs.wins + '–' + theirs.losses + ' there)');
    return '';
  }

  // ---- a bird of yours goes to a neighbour (sold or traded): it joins their stable, if it can still fight
  function join(S, id, c, how) {
    if (c.person || c.visitor || ST().isRetired(c)) return false;
    const rec = stableOf(S, id);
    if (!rec) return false;
    c.at = 'stable'; c.owner = id; c.from = 'yours'; c.since = S.day; c.tired = false; c.love = false; c.buff = null; c.fed = false; c.hungry = 0;
    ST().note(S, c, (how === 'traded' ? 'traded to ' : 'sold to ') + ownerRef(S, id));
    rec.birds.push(c);
    return true;
  }

  // ---- the arena's day
  const fit = (S, c, day) => ST().isAdult(c) && !ST().isRetired(c) && (c.rest <= 0 || c.fought === day);
  // Every bird of an arena's households that is fit to fight that day (theirs, with everyone at home):
  // [{ c, id }]. Households whose people are away (netted, sold, moved out) do not send any.
  function entrants(S, arenaId, day) {
    const out = [];
    for (const id of housesOf(arenaId)) {
      const npc = npcOf(S, id);
      if (!npc || RB.npc.vacancy(S, npc) !== '') continue;
      for (const c of stableOf(S, id).birds) if (fit(S, c, day)) out.push({ c, id });
    }
    return out;
  }
  const coin = (S, c, day, salt) => new Rng((S.seed ^ Math.imul(day, 7919) ^ Math.imul(c.id + 1, 104729) ^ salt) >>> 0);
  // The day's split: about half the fit birds are on the cards, to fight you; the rest fight each other.
  function split(S, arenaId, day) {
    const all = entrants(S, arenaId, day), cards = [], pool = [];
    for (const e of all) (coin(S, e.c, day, 0x51).chance(CARD_SHARE) ? cards : pool).push(e);
    return { cards, pool };
  }
  // Today's exhibitions: pairs of the birds left off the cards that have not fought yet, each with one
  // of its own weight or the next. [[a, b], ...] in the order they are shown.
  function pairs(S, arenaId, day) {
    const free = split(S, arenaId, day).pool.filter((e) => e.c.fought !== day), wc = (e) => ST().pheno(e.c).weightClass;
    const order = new Map(free.map((e) => [e, coin(S, e.c, day, 0x77).next()]));
    free.sort((a, b) => order.get(a) - order.get(b));
    const out = [], used = new Set();
    for (let i = 0; i < free.length; i++) {
      if (used.has(i)) continue;
      let best = -1;
      for (let j = i + 1; j < free.length; j++) if (!used.has(j) && Math.abs(wc(free[i]) - wc(free[j])) <= 1 && (best < 0 || Math.abs(wc(free[i]) - wc(free[j])) < Math.abs(wc(free[i]) - wc(free[best])))) best = j;
      if (best >= 0) { used.add(i); used.add(best); out.push([free[i], free[best]]); }
    }
    return out;
  }
  // A stable bird as a fighter for the ring: { P, name, trainer, nb (the bird), gear, hat, acc, clothes }
  function fighter(S, c, id) {
    return { P: ST().pheno(c), name: c.name, trainer: ownerName(S, id || c.owner), nb: c, gear: c.gear ? { [c.gear]: true } : {}, hat: c.hat || null, acc: c.acc || null, clothes: c.clothes || null, from: c.from };
  }
  // A household's best bird fit to fight today (a trainer's duel), or null.
  function bestOf(S, id) {
    const npc = npcOf(S, id);
    if (!npc) return null;
    let best = null, bs = -1;
    for (const c of stableOf(S, id).birds) if (fit(S, c, S.day) && c.fought !== S.day) { const s = EC().fightScore(ST().pheno(c)); if (s > bs) { bs = s; best = c; } }
    return best;
  }
  // After a bout (day: the day it was fought, today unless said): the neighbours' birds in it count
  // the result and rest, the rest of the day after a win and the next day too after a loss.
  function afterBout(S, birds, winner, where, day) {
    day = day === undefined ? S.day : day;
    birds.forEach((c, s) => {
      if (!c || !c.owner) return;
      c.fought = day;
      if (s === winner) { c.wins++; c.rest = Math.max(c.rest, 1); if (c.from === 'yours') ST().note(S, c, 'won a bout' + (where ? ' at ' + the(where) : '') + (isArena(c.owner) ? '' : ' for ' + ownerName(S, c.owner))); }
      else { c.losses++; c.rest = Math.max(c.rest, 2); }
    });
  }

  // ---- every night: the birds get a day older, the old ones retire, the unwatched exhibitions are
  // fought, and each household that is a bird short finds one more (one a night).
  function night(S, lines) {
    if (!S.stables) return;
    const day = S.day - 1, r = new Rng((S.seed ^ Math.imul(S.day, 2654435761) ^ 0x5ab1e) >>> 0);
    // the bouts nobody came to watch happen anyway
    for (const a of EC().ARENAS) {
      if (!housesOf(a.id).every((id) => S.stables[id])) continue;
      for (const [x, y] of pairs(S, a.id, day)) {
        const Px = ST().pheno(x.c), Py = ST().pheno(y.c);
        afterBout(S, [x.c, y.c], r.chance(EC().winChance(Px, Py, 1, 1)) ? 0 : 1, a.name, day);
      }
    }
    for (const id of Object.keys(S.stables)) {
      if (isArena(id)) { arenaNight(S, id, r, lines); continue; }
      const npc = npcOf(S, id);
      if (!npc) continue;
      const rec = stableOf(S, id);
      for (const c of rec.birds.slice()) {
        if (c.rest > 0) c.rest--;
        c.tired = false; c.hp = 1;
        if (ST().isRetired(c)) { retire(S, rec, c, lines); continue; }
        c.age++; c._P = null;
        if (ST().isRetired(c)) { retire(S, rec, c, lines); continue; }
        if (ST().isAdult(c)) { const k = r.pick(TRAIN), cap = trainCap(npc.role, tierOf(id)); if (c.train[k] < cap && r.chance(npc.role === 'trainer' ? 0.6 : 0.25)) { c.train[k] = +Math.min(cap, c.train[k] + 0.01).toFixed(2); c._P = null; } }
      }
      if (RB.npc.vacancy(S, npc) === '' && rec.birds.length < target(npc)) rec.birds.push(arrival(S, npc, rec, r, false));
    }
  }
  function retire(S, rec, c, lines) {
    rec.birds.splice(rec.birds.indexOf(c), 1);
    if (c.from !== 'yours') return;
    const at = keptAt(S, c.owner), e = ST().fameOf(S, c.id);
    lines.push(c.name + ', once yours, has retired from the ring ' + at + ' (' + c.wins + '–' + c.losses + ').');
    if (e) e.status = 'Retired from the ring ' + at + ' on day ' + S.day;
  }

  // ---- the save: the birds as plain data, without the fields that are only ever empty, and with the
  // genome packed three bases to a character (a stable holds a lot of birds), and back
  const EMPTY = { hat: null, gear: null, buff: null, love: false, person: null, clothes: null, mom: null, dad: null, momKey: null, dadKey: null, ma: null, pa: null, tired: false, fed: false, trained: false, hungry: 0, bouts: 0, inj: 0 };
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function dense(s) { let out = ''; for (let i = 0; i < s.length; i += 3) out += B64[(s[i] & 3) | ((s[i + 1] & 3) << 2) | ((s[i + 2] & 3) << 4)]; return out; }
  function sparse(str, n) { const s = new Uint8Array(n); for (let i = 0; i < n; i++) s[i] = (B64.indexOf(str[Math.floor(i / 3)]) >> (2 * (i % 3))) & 3; return s; }
  function pack(rec) {
    return { gen: rec.gen, birds: rec.birds.map((c) => {
      const b = {};
      for (const k of Object.keys(c)) if (k[0] !== '_' && k !== 'g' && !(k in EMPTY && c[k] === EMPTY[k])) b[k] = c[k];
      b.g = { n: c.g.a.length, a: dense(c.g.a), b: dense(c.g.b), s: c.g.sex };
      return b;
    }) };
  }
  function unpack(o) {
    return { gen: o.gen || 0, birds: (o.birds || []).map((b) => {
      const c = Object.assign({}, EMPTY, JSON.parse(JSON.stringify(Object.assign({}, b, { g: null }))));
      c.g = b.g && b.g.n ? { a: sparse(b.g.a, b.g.n), b: sparse(b.g.b, b.g.n), sex: b.g.s === 'F' ? 'F' : 'M' } : RB.genome.deserialize(b.g);
      c._P = null;
      return c;
    }) };
  }
  const save = (S) => { const o = {}; for (const id of Object.keys(S.stables || {})) o[id] = pack(S.stables[id]); return o; };
  const load = (o) => { const S = {}; for (const id of Object.keys(o || {})) S[id] = unpack(o[id]); return S; };

  // n of the households' grown birds for a sideshow contest (from all over the county, a different
  // household for each where it can), the same all day for the same contest.
  function showRivals(S, salt, n) {
    const all = [];
    REGION.forEach((a, i) => {
      const id = 'h_' + i, npc = npcOf(S, id);
      if (!npc || RB.npc.vacancy(S, npc) !== '') return;
      for (const c of stableOf(S, id).birds) if (ST().isAdult(c) && !ST().isRetired(c)) all.push(c);
    });
    new Rng((S.seed ^ Math.imul(S.day, 15485863) ^ hashStr('show:' + salt)) >>> 0).shuffle(all);
    const out = [], owners = new Set();
    for (const c of all) if (out.length < n && !owners.has(c.owner)) { out.push(c); owners.add(c.owner); }
    for (const c of all) if (out.length < n && !out.includes(c)) out.push(c);
    return out;
  }

  // What a household's bird is doing, in a word or two (for its card at the house).
  function status(S, c) {
    if (ST().isRetired(c)) return 'retired';
    if (!ST().isAdult(c)) return 'growing up';
    if (c.fought === S.day) return 'fought today';
    if (c.rest > 0) return 'resting';
    return 'fit to fight';
  }
  const FROM = { caught: 'caught nearby', bought: 'bought', bred: 'raised here', yours: 'from you', circuit: 'from the circuit' };

  RB.stable = { REGION, SIZE, CLASS_MIX, CARD_SHARE, FROM, PER_CLASS, TRADE_MIN, regionOf, housesOf, hasRegion, tierOf, target, worldOf, stableOf, find, join, entrants, split, pairs, fighter, bestOf, afterBout, night, save, load, status, ownerName, ownerRef, showRivals,
    isArena, arenaKey, arenaStable, cover, tradeWhy, tradeArena };
})();
