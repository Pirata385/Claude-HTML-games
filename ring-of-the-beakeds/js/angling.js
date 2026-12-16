// angling.js — fishing from the boat: the fish of the lakes and of the open sea, a fishing bird's four
// numbers (its card's Fishing tab) and what a trip to a school of fish brings back. The lake scene
// (scenes/lake.js) draws it. No DOM.
//
// A bird's numbers, from its body (and, for a great cormorant, from how far it trusts you):
//   precision 1-100  how quickly and surely it takes a fish
//   quantity  1-12   how many it brings back in one trip
//   capacity  1-100  how big a fish it can take; it pulls against quantity (many small or a few big)
//   depth     1-100  how deep it goes; the deeper fish are worth more
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, clamp01 } = RB.core;
  const ST = () => RB.state;

  // size: 1 small, 2 medium, 3 big, 4 huge (SIZE_CAP: the capacity each needs); depth 0 (the shallows) .. 1 (the bottom)
  const LAKE_FISH = {
    minnow: { size: 1, depth: 0.1, w: 10 },
    tilapia: { size: 2, depth: 0.3, w: 7 },
    carp: { size: 2, depth: 0.5, w: 5 },
    peacockbass: { size: 3, depth: 0.55, w: 3 },
    catfish: { size: 3, depth: 0.85, w: 3 },
    arapaima: { size: 4, depth: 0.95, w: 1 },
  };
  const SEA_FISH = {
    sardine: { size: 1, depth: 0.1, w: 10 },
    mackerel: { size: 2, depth: 0.35, w: 7 },
    squid: { size: 2, depth: 0.6, w: 5 },
    snapper: { size: 3, depth: 0.7, w: 4 },
    grouper: { size: 3, depth: 0.9, w: 2 },
    tuna: { size: 4, depth: 0.6, w: 1.5 },
    swordfish: { size: 4, depth: 0.9, w: 0.8 },
    oyster: { size: 1, depth: 1, w: 1 }, // a pearl oyster, off the bottom
  };
  const FISH = Object.assign({}, LAKE_FISH, SEA_FISH);
  const SIZE_CAP = [0, 1, 25, 50, 75];
  const FULL_TRUST = 0.95; // a great cormorant that trusts you this far needs no collar

  const isGreat = (P) => !!(P && P.species && P.species.id === 'greatcormorant' && !P.person && !P.mutant);
  // a bird that fishes: the water birds (field.js: fishRating), and any great cormorant
  const isFisher = (P) => !!P && !P.person && !P.mutant && (RB.field.fishRating(P) >= 40 || isGreat(P));

  // its numbers from its body alone, 0..1 each
  function body(P) {
    const r = RB.field.fishRating(P) / 100, diver = P.web > 0.8 ? 1 : 0, swimmer = !P.canFly && P.web > 0.7 ? 1 : 0;
    const lungs = clamp01((P.lungs - 0.7) / 0.9), big = clamp01((Math.log(Math.max(0.05, P.weightKg)) + 1) / 4.5);
    const budget = 0.35 + 0.65 * r; // how much it brings, shared out between many fish and big ones
    const lean = clamp01(0.45 + 0.5 * clamp01(P.pouch) + 0.4 * swimmer - 0.35 * big - 0.25 * clamp01(P.hook)); // towards many
    return {
      precision: clamp01(0.1 + 0.55 * r + 0.2 * clamp01(P.focus) + 0.1 * clamp01((P.reflex - 0.8) / 0.7) + (RB.moves.has(P, 'plunge') ? 0.1 : 0)),
      quantity: clamp01(budget * lean * 1.5),
      capacity: clamp01(budget * (1 - lean) * 1.4 + 0.25 * big),
      depth: clamp01(0.05 + 0.3 * diver + 0.2 * swimmer + 0.25 * lungs * (0.4 + 0.6 * diver) + 0.15 * r),
    };
  }
  const n100 = (v) => Math.round(1 + 99 * clamp01(v)), n12 = (v, top) => Math.round(1 + (top - 1) * clamp01(v));
  // A great cormorant fishes by trust: at little trust far below the other sea birds, at full trust
  // far above them all (its STAR numbers). Quantity 1 to 6, small fish to big.
  const STAR = { precision: 0.98, quantity: 1, capacity: 0.92, depth: 0.93 };
  function stats(c, S) {
    const P = ST().pheno(c), b = body(P);
    if (isGreat(P)) {
      const g = Math.pow(clamp01(c.bond), 1.6), m = (k) => 0.45 * b[k] * (1 - g) + STAR[k] * g;
      return { precision: n100(m('precision')), quantity: n12(m('quantity'), 6), capacity: n100(m('capacity')), depth: n100(m('depth')) };
    }
    return { precision: n100(b.precision), quantity: n12(b.quantity, 12), capacity: n100(b.capacity), depth: n100(b.depth) };
  }
  // one number to compare fishers by (the card shows the four)
  const score = (s) => s.precision + s.capacity + s.depth + s.quantity * 100 / 12;

  // '' if it can go out from the boat, or why not
  function canFish(S, c) {
    if (c.person) return 'People fish with rods. Bring a bird.';
    const P = ST().pheno(c);
    if (c.mutant || P.mutant) return c.name + ' is not going anywhere near water.';
    if (!isFisher(P)) return c.name + ' is no fisher.';
    if (!ST().isAdult(c)) return c.name + ' is too young to fish.';
    if (c.hp < 0.5) return c.name + ' is too badly hurt to fish. The vet can see to it.';
    if (ST().isRetired(c) && !c.eternal) return c.name + ' is retired from fishing (the tonic of eternal vigor would keep it at it).';
    return '';
  }

  // Whether a great cormorant swallows what it takes: without the collar (and short of full trust)
  // every big fish; with the collar only small ones slip down; at full trust one small fish, its share.
  function swallows(c, P, size, ateSmall) {
    if (!isGreat(P)) return false;
    if (c.bond >= FULL_TRUST) return size === 1 && !ateSmall;
    return c.collar ? size === 1 : size >= 3;
  }

  // A trip to a school: { secs (how long it is gone), fish: [ids brought back], eaten: [ids it swallowed],
  // escaped (fish that wriggled free), why (if it could not fish there) }. school: { fish, depth, n }
  function trip(S, c, school, rng) {
    const P = ST().pheno(c), s = stats(c, S), F = FISH[school.fish], depth = school.depth === undefined ? F.depth : school.depth;
    const out = { secs: Math.round(3 + 9 * (1 - s.precision / 100) + 5 * depth), fish: [], eaten: [], escaped: 0, why: '' };
    if (depth * 100 > s.depth + 5) { out.why = 'too deep for it'; out.secs = 3; return out; }
    if (s.capacity < SIZE_CAP[F.size]) { out.why = 'too big for it'; out.secs = 3; return out; }
    const bite = RB.moves.has(P, 'bite'); // a bite holds on: a fish once caught never gets away
    const tries = Math.min(school.n === undefined ? 99 : school.n, Math.max(1, Math.round(s.quantity * [1, 1, 0.5, 0.3, 0.15][F.size])));
    const hit = clamp(0.3 + 0.65 * s.precision / 100 - (depth * 100 > s.depth * 0.8 ? 0.1 : 0), 0.05, 0.97);
    let ateSmall = false;
    for (let i = 0; i < tries; i++) {
      if (!rng.chance(hit)) continue;
      if (!bite && rng.chance(0.06 + 0.05 * F.size)) { out.escaped++; continue; }
      if (swallows(c, P, F.size, ateSmall)) { out.eaten.push(school.fish); if (F.size === 1) ateSmall = true; }
      else out.fish.push(school.fish);
    }
    return out;
  }

  // ---- the water, seen from the boat: schools of fish in three bands of depth. COUNT of them at a time,
  // a new one swimming in every RESPAWN seconds while there is room; the ranch's wares change that:
  // fish bait (BAIT: for an hour they swim in three times as fast, two more at a time), chum (CHUM: for an
  // hour they come half as big again) and the fish finder (FINDER: the big fish turn up twice as often).
  const WATER = { count: { lake: 6, sea: 7 }, respawn: 25 };
  const BAIT = { hours: 1, faster: 3, more: 2 }, CHUM = { hours: 1, bigger: 1.5 }, FINDER = 2;
  // how many schools at a time, and how many seconds for the next one: o { bait }
  const water = (kind, o) => ({ count: WATER.count[kind] + (o && o.bait ? BAIT.more : 0), respawn: WATER.respawn / (o && o.bait ? BAIT.faster : 1) });
  // scatter one of the bag's bait or chum over the side: '' or why not
  function scatter(S, id) {
    if (id !== 'bait' && id !== 'chum') return 'Only bait and chum go over the side.';
    if (!ST().take(S, id)) return 'No ' + RB.items.ITEMS[id].name.toLowerCase() + ' left. The Fishing Ranch sells it.';
    return '';
  }
  const BANDS = [['Shallows', 0, 0.34], ['Middle', 0.34, 0.67], ['Deep water', 0.67, 1]];
  const bandOf = (depth) => (depth < BANDS[1][1] ? 0 : depth < BANDS[2][1] ? 1 : 2);
  const SCHOOL = [null, [8, 16], [4, 9], [2, 4], [1, 2]]; // how many swim together, by size
  // n schools of a lake's fish (kind 'lake') or the sea's ('sea'), each { fish, depth, n, x (0..1 across) },
  // spread out from each other and from those already swimming there (others)
  // o: { chum (the schools are half as big again), finder (the big fish turn up twice as often) }
  function schools(kind, rng, n, others, o) {
    o = o || {};
    const T = kind === 'sea' ? SEA_FISH : LAKE_FISH, ids = Object.keys(T), out = [], all = (others || []).slice();
    const w = (id) => T[id].w * (o.finder && T[id].size >= 3 ? FINDER : 1);
    const total = ids.reduce((s, id) => s + w(id), 0);
    for (let i = 0; i < n; i++) {
      let r = rng.next() * total, id = ids[0];
      for (const k of ids) { r -= w(k); if (r <= 0) { id = k; break; } }
      const F = T[id], sz = SCHOOL[F.size];
      const depth = +clamp(F.depth + rng.range(-0.07, 0.07), 0.04, 1).toFixed(3);
      let x = 0.5, best = -1;
      for (let k = 0; k < 8; k++) { // the clearest of a few spots
        const tx = +rng.range(0.08, 0.92).toFixed(3), gap = all.reduce((m, o) => Math.min(m, Math.hypot((o.x - tx) * 1.2, (o.depth - depth) * 2)), 9);
        if (gap > best) { best = gap; x = tx; }
        if (gap > 0.3) break;
      }
      const sc = { fish: id, depth, n: Math.ceil(rng.int(sz[0], sz[1]) * (o.chum ? CHUM.bigger : 1)), x };
      out.push(sc); all.push(sc);
    }
    return out;
  }
  // Bring a trip home: its fish into the boat's hold as far as there is room (the rest go back in the
  // water), and a little trust for the work: FISH_TRUST a trip, at most FISH_TRUST_DAY a day.
  const FISH_TRUST = 0.01, FISH_TRUST_DAY = 0.04;
  function land(S, c, out) {
    const room = ST().holdRoom(S), kept = out.fish.slice(0, room);
    for (const id of kept) ST().give(S, id, 1);
    if (c.boatDay !== S.day) { c.boatDay = S.day; c.boatTrust = 0; c.boatN = 0; }
    c.boatN = (c.boatN || 0) + 1;
    const add = Math.min(FISH_TRUST, FISH_TRUST_DAY - c.boatTrust);
    if (add > 0) { ST().trust(c, add); c.boatTrust = +(c.boatTrust + add).toFixed(4); }
    return { kept, over: out.fish.length - kept.length };
  }

  // trips from the boat today
  const tripsToday = (S, c) => (c.boatDay === S.day ? c.boatN || 0 : 0);
  // The fishing collar on a great cormorant (from the bag) or off it (back in the bag): '' or why not.
  function setCollar(S, c, on) {
    if (!!c.collar === !!on) return '';
    if (on) {
      if (!isGreat(ST().pheno(c))) return 'Only a great cormorant needs a fishing collar.';
      if (!ST().take(S, 'collar', 1)) return 'No fishing collar in the bag. The Fishing Ranch sells them.';
      c.collar = true;
    } else { c.collar = false; ST().give(S, 'collar', 1); }
    return '';
  }

  RB.angling = { WATER, BAIT, CHUM, FINDER, water, scatter, tripsToday, setCollar, LAKE_FISH, SEA_FISH, FISH, SIZE_CAP, FULL_TRUST, STAR, isGreat, isFisher, stats, score, canFish, trip, BANDS, bandOf, schools, FISH_TRUST, FISH_TRUST_DAY, land };
})();
