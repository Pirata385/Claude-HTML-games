// world.js — the overworld, built from the save's seed: biomes as smooth blobs, a sea, ponds, the
// sites (shops, arenas, lab, BFC, houses), roads, what lives where and what is buried where.
// No DOM: the map scene draws what this describes.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, hash2, TAU } = RB.core;

  // The mainland grew (it was 12000 by 8000, about an eighth of the land): every land on it spread
  // out with it, K times as far each way, but the town (home, the shops, the City Arena and the
  // Backyard Pit) moved as one and kept its own size, so the errands are no further apart than before.
  const W = 33000, H = 22000, CELL = 96;
  const OLD = { W: 12000, H: 8000 }, K = W / OLD.W;
  const TOWN = ['home', 'feed', 'tools', 'bfc', 'garage', 'hatter', 'vet', 'bank', 'city', 'backyard', 'roost', 'oddities'];
  const HOME0 = { x: 5600, y: 4400 }, TOWN_D = { x: HOME0.x * (K - 1), y: HOME0.y * (K - 1) };
  // where something of the old map is now: the town moved as one, everything else spread out
  const grow = (x, y) => ({ x: x * K, y: y * K });
  const shift = (x, y) => ({ x: x + TOWN_D.x, y: y + TOWN_D.y });
  // the old town's ground, for moving what an older save remembers there (a bird you let go by home)
  const inOldTown = (x, y) => x > 4300 && x < 8700 && y > 3500 && y < 5900;
  // A spot an older save remembers: on the old mainland it moves with its land (or with the town);
  // out at sea it moves out with the coast, keeping its distance from the shore (see toNew).
  function fromOld(x, y) {
    if (x >= 0 && x <= OLD.W && y >= 0 && y <= OLD.H) return inOldTown(x, y) ? shift(x, y) : grow(x, y);
    return toNew(x, y);
  }
  // The sea was charted round the old mainland. Every island keeps its distance from the coast: one
  // off a side moves out by as much as the land grew that way (and, along the side, spreads out with
  // it), one off a corner moves out with the corner. toNew and toOld go between the two charts.
  const axisNew = (v, old, now) => (v < 0 ? v : v > old ? v + (now - old) : v * (now / old));
  const axisOld = (v, old, now) => (v < 0 ? v : v > now ? v - (now - old) : v * (old / now));
  const toNew = (x, y) => ({ x: axisNew(x, OLD.W, W), y: axisNew(y, OLD.H, H) });
  const toOld = (x, y) => ({ x: axisOld(x, OLD.W, W), y: axisOld(y, OLD.H, H) });
  const BIOMES = {
    farm: { name: 'Farmland', ground: '#b9cf7a', dark: '#a6c067', slow: 1 },
    wetland: { name: 'Wetland', ground: '#8fbf8a', dark: '#79ad79', slow: 0.62 },
    savanna: { name: 'Savanna', ground: '#e3c878', dark: '#d4b663', slow: 0.8 },
    highlands: { name: 'Highlands', ground: '#b7b9a4', dark: '#a3a590', slow: 0.85 },
    coast: { name: 'Coast', ground: '#efdfae', dark: '#e3d09a', slow: 0.7 },
    jungle: { name: 'Jungle', ground: '#5fa56b', dark: '#4f945c', slow: 0.7 },
    water: { name: 'Water', ground: '#6fc3d6', dark: '#5fb3c8', slow: 0.3 },
    town: { name: 'Town', ground: '#d9cdb4', dark: '#cbbd9f', slow: 1 },
    // only on islands out at sea
    tundra: { name: 'Tundra', ground: '#e9f0f3', dark: '#d3dee6', slow: 0.8 },
    volcanic: { name: 'Volcanic', ground: '#6a6270', dark: '#57505e', slow: 0.9 },
    desert: { name: 'Desert', ground: '#efd593', dark: '#e2c579', slow: 0.75 },
  };
  // Who turns up where: [species, weight]. By day the day list; after dark the night list takes
  // over (the day birds roost and the night birds come out in their place).
  const FAUNA = {
    farm: { day: [['chicken', 30], ['bantam', 10], ['quail', 12], ['pheasant', 8], ['turkey', 6], ['gamecock', 3], ['raven', 8], ['duck', 5], ['goose', 4], ['kookaburra', 4], ['kestrel', 5]], night: [['owl', 14], ['nightjar', 10], ['thickknee', 5], ['frogmouth', 5], ['barnowl', 8]] },
    wetland: { day: [['greatcormorant', 6], ['duck', 25], ['goose', 14], ['swan', 6], ['heron', 14], ['flamingo', 8], ['pelican', 4], ['raven', 3], ['shoebill', 4], ['crane', 5], ['marabou', 3], ['spoonbill', 5], ['ibis', 5]], night: [['owl', 8], ['kiwi', 6], ['heron', 5], ['nightjar', 4], ['boatbill', 9], ['barnowl', 4]] },
    savanna: { day: [['ostrich', 10], ['emu', 8], ['roadrunner', 14], ['secretary', 5], ['vulture', 10], ['quail', 10], ['turkey', 4], ['crane', 6], ['marabou', 6], ['kookaburra', 5], ['hornbill', 3], ['caracara', 6], ['burrowingowl', 6], ['kestrel', 4]], night: [['owl', 8], ['nightjar', 12], ['thickknee', 10], ['frogmouth', 6], ['barnowl', 5]] },
    highlands: { day: [['falcon', 12], ['eagle', 7], ['vulture', 10], ['raven', 14], ['pheasant', 8], ['condor', 4], ['crossbill', 8], ['swordbill', 5], ['gyrfalcon', 3], ['merlin', 6], ['kestrel', 5], ['pygmyowl', 3], ['snowyowl', 2]], night: [['owl', 20], ['nightjar', 5], ['kakapo', 4], ['oilbird', 6]] },
    coast: { day: [['gull', 30], ['pelican', 12], ['penguin', 8], ['flamingo', 8], ['heron', 6], ['cormorant', 10], ['greatcormorant', 6], ['avocet', 6], ['skimmer', 6], ['ibis', 3]], night: [['owl', 4], ['penguin', 6], ['kiwi', 3], ['gull', 3], ['thickknee', 6], ['boatbill', 3]] },
    jungle: { day: [['parrot', 14], ['toucan', 12], ['peafowl', 8], ['cassowary', 4], ['hummingbird', 12], ['pheasant', 4], ['harpy', 3], ['kookaburra', 4], ['hornbill', 6], ['paradise', 5], ['kingparadise', 5], ['pygmyowl', 4]], night: [['kiwi', 16], ['owl', 8], ['potoo', 12], ['kakapo', 6], ['oilbird', 8], ['frogmouth', 6]] },
    town: { day: [['chicken', 10], ['raven', 10], ['gull', 4], ['marabou', 2]], night: [['owl', 6], ['nightjar', 4], ['barnowl', 6]] },
    tundra: { day: [['penguin', 20], ['goose', 10], ['swan', 8], ['raven', 8], ['falcon', 6], ['owl', 6], ['gull', 8], ['cormorant', 5], ['crossbill', 6], ['snowyowl', 10], ['gyrfalcon', 6]], night: [['owl', 20], ['penguin', 6], ['snowyowl', 4]] },
    volcanic: { day: [['vulture', 12], ['condor', 8], ['raven', 10], ['eagle', 6], ['cassowary', 4], ['gull', 4], ['gyrfalcon', 3]], night: [['owl', 10], ['nightjar', 8], ['oilbird', 5]] },
    desert: { day: [['ostrich', 10], ['roadrunner', 16], ['vulture', 10], ['quail', 10], ['falcon', 6], ['emu', 6], ['burrowingowl', 8], ['caracara', 6], ['kestrel', 3]], night: [['owl', 10], ['nightjar', 14], ['thickknee', 10]] },
  };
  const FOSSIL_BIOME = { farm: 'gastornis', coast: 'dodo', savanna: 'terror', jungle: 'moa', wetland: 'archaeo', highlands: 'raptor', tundra: 'moa', volcanic: 'trex', desert: 'elephant' };
  // A second set that also lies under some lands, half the time: the Spinosaurus, under desert islands
  // (its rivers dried up long ago).
  const FOSSIL_ALSO = { desert: 'spino' };

  function blob(r, x, y, R) {
    const harm = [];
    for (let k = 2; k <= 5; k++) harm.push([k, r.range(0.04, 0.13) / Math.sqrt(k - 1), r.range(0, TAU)]);
    return { x, y, R, harm };
  }
  function blobR(b, th) { let s = 1; for (const h of b.harm) s += h[1] * Math.sin(h[0] * th + h[2]); return b.R * s; }
  function inBlob(b, x, y) {
    const dx = x - b.x, dy = y - b.y, d2 = dx * dx + dy * dy;
    if (d2 > b.R * b.R * 1.7) return false;
    const r = blobR(b, Math.atan2(dy, dx));
    return d2 < r * r;
  }

  const SITES = [
    // id, kind, name, x, y
    ['home', 'home', 'Home Coop', 5600, 4400], ['feed', 'shop', 'Feed & Seed', 6080, 4120], ['tools', 'shop', 'Net & Spade', 6520, 4480], ['bfc', 'bfc', 'BFC', 6960, 4040],
    ['garage', 'garage', 'Biu\'s Garage', 7300, 4500], ['hatter', 'shop', 'Odete\'s Hats', 7680, 4430], ['vet', 'vet', 'Dr. Ivo, Vet', 7940, 4760], ['bank', 'bank', 'Big Wattle Loans', 7500, 5020],
    ['city', 'arena', 'City Arena', 8040, 5180], ['backyard', 'arena', 'Backyard Pit', 5100, 4880], ['county', 'arena', 'County Ring', 8950, 3300], ['carnival', 'carnival', 'Sideshow', 9850, 4250],
    ['lab', 'lab', 'The Lab', 3950, 3050], ['cellar', 'arena', 'The Cellar', 2450, 6250], ['grand', 'arena', 'Grand Ring', 6000, 1150], ['market', 'shop', 'Night Market', 4350, 6820],
  ];
  // Opened after the first release: id, kind, name, x, y, road, keeper [name, sex, hat]
  // keeper: [name, sex, hat, role (default 'keeper')]
  // (they are placed on the old map too, and move with it)
  const LATER = [['roost', 'roost', 'Sunset Roost', 4880, 4120, ['home', 'roost'], ['Dona Nina', 'F', null]],
    ['oddities', 'exotic', 'Curio Aviary', 7120, 5300, ['bank', 'oddities'], ['Madame Zuleica', 'F', 'tophat', 'exotic']],
    ['quarry', 'quarry', 'Bone Quarry', 10450, 5500, ['carnival', 'quarry'], ['Dr. Ossa', 'F', 'cowboy']]];
  // The Bone Quarry's dig: a pit south of the paleontologist's tent where most finds are fossils.
  const QUARRY_R = 560, QUARRY_DY = 430;
  function inQuarry(world, x, y) { const q = world.site && world.site.quarry; return !!q && Math.hypot(x - q.x, y - (q.y + QUARRY_DY)) < QUARRY_R; }
  const QUARRY_SETS = [['elephant', 28], ['trex', 9], ['gallimimus', 9], ['spino', 9], ['dodo', 9], ['terror', 9], ['moa', 9], ['archaeo', 9], ['raptor', 9]];
  // the first twelve households, where they stood on the old map (they spread out with the land)
  const HOUSES = [[5050, 3700], [4500, 4500], [6400, 5250], [5800, 5600], [6700, 3500], [9700, 2500], [10300, 3500], [2700, 2700], [2900, 5300], [5600, 6700], [8300, 6750], [6900, 1500]];
  // the households that moved in when the land grew, on the new map: [x, y, role] (house12 on;
  // which arena each fights for: stable.js REGION). Every arena has six households now.
  const MORE_HOUSES = [
    // around the Backyard Pit: the farmland west and south of home
    [11800, 14600, 'trainer'], [13600, 16900, 'collector'], [10600, 10600, 'breeder'],
    // the City Arena's: the town's east side and the farms south of it
    [19800, 11000, 'villager'], [20400, 14800, 'breeder'], [19300, 16900, 'collector'], [21800, 12600, 'villager'],
    // the County Ring's, out on the savanna
    [23000, 5600, 'villager'], [25200, 12000, 'collector'], [29800, 5400, 'trainer'], [27200, 3900, 'villager'],
    // the Grand Ring's, up in the highlands and below them
    [12600, 3200, 'trainer'], [20800, 2400, 'trainer'], [14200, 6200, 'villager'], [16600, 7400, 'breeder'],
    // the Cellar's, in the jungle and the wetland's edge
    [4200, 15000, 'trainer'], [9800, 18600, 'breeder'], [4600, 18900, 'trainer'],
  ];
  // Opened with falconry and fishing, on the new map: [id, kind, name, x, y, road, keeper [name, sex, hat] or null].
  // The Falconer's Tent and its Flying Field up in the highlands west of the Grand Ring; the Fishing
  // Ranch on the beach south of the city, its pier out into the sea.
  const FIELD_SITES = [
    ['mews', 'mews', 'Falconer\'s Tent', 13400, 1750, ['grand', 'mews'], ['Old Tibúrcio', 'M', 'cowl']],
    ['flyfield', 'flyfield', 'Flying Field', 14900, 1150, ['mews', 'flyfield'], null],
    ['ranch', 'ranch', 'Fishing Ranch', 17200, 20650, ['city', 'ranch'], ['Seu Tainha', 'M', 'fisher']],
  ];
  // ponds on the new ground: [x, y, radius]
  const MORE_PONDS = [[21000, 7200, 520], [11200, 16600, 460], [25600, 16600, 540], [3600, 9200, 600], [19600, 19200, 420], [30600, 13200, 480], [8800, 11200, 380]];
  const ROADS = [
    ['home', 'feed', 'tools', 'bfc', 'garage', 'hatter', 'vet', 'city'], ['garage', 'bank', 'city'], ['home', 'backyard'], ['bfc', 'county', 'carnival'],
    ['home', 'lab'], ['backyard', 'market'], ['backyard', 'cellar'], ['feed', 'grand'],
  ];

  // (Every number below is drawn in the same order as on the old map, so the people, the places'
  // little offsets and the treasure are what they were; what came with the bigger land draws its own.)
  function generate(seed) {
    const r = new Rng((seed ^ 0x77a1d) >>> 0);
    const world = { seed, w: W, h: H, cell: CELL };
    const big = (x, y, R) => { const p = grow(x, y); return blob(r, p.x, p.y, R * K); };
    const town = shift(7650, 4760);
    world.blobs = [
      ['highlands', big(6000, 950, 1750)], ['wetland', big(2600, 2400, 2000)], ['savanna', big(9500, 2700, 2300)], ['jungle', big(2500, 5800, 1850)],
      ['town', blob(r, town.x, town.y, 950)],
    ];
    // the old ponds, wider (not K times: they would be lakes), and more of them on the new ground below
    const pond = (x, y, R) => { const p = grow(x, y); return blob(r, p.x, p.y, R * 2); };
    world.ponds = [pond(2200, 2000, 420), pond(3100, 2900, 300), pond(2000, 3200, 260), pond(4900, 5300, 230), pond(9300, 1900, 240), pond(2100, 5500, 250)];
    world.sea = { y: H - 950, a1: r.range(60, 110), k1: r.range(0.0012, 0.0019), p1: r.range(0, TAU), a2: r.range(25, 50), k2: r.range(0.004, 0.006), p2: r.range(0, TAU) };
    world.sites = [];
    world.site = {};
    const place = (id, x, y) => (TOWN.includes(id) ? shift(x, y) : grow(x, y));
    for (const s of SITES) {
      const p = place(s[0], s[3], s[4]);
      const site = { id: s[0], kind: s[1], name: s[2], x: p.x + r.range(-40, 40), y: p.y + r.range(-40, 40), r: 120 };
      world.sites.push(site); world.site[site.id] = site;
    }
    HOUSES.forEach((h, i) => {
      const p = grow(h[0], h[1]);
      const site = { id: 'house' + i, kind: 'house', name: 'House', x: p.x + r.range(-90, 90), y: p.y + r.range(-90, 90), r: 100 };
      world.sites.push(site); world.site[site.id] = site;
    });
    const road = (ids, rr) => {
      const pts = [];
      for (let i = 0; i < ids.length; i++) {
        const s = world.site[ids[i]];
        if (i > 0) { // a gentle bend between sites
          const p = pts[pts.length - 1], mx = (p.x + s.x) / 2, my = (p.y + s.y) / 2, d = Math.hypot(s.x - p.x, s.y - p.y);
          pts.push({ x: mx + rr.range(-0.12, 0.12) * d, y: my + rr.range(-0.12, 0.12) * d });
        }
        pts.push({ x: s.x, y: s.y + 70 });
      }
      return pts;
    };
    world.roads = ROADS.map((ids) => road(ids, r));
    // treasure marks: a guaranteed find under each
    // (each remembers where it lay on the old map, ox and oy, so an older save knows which it dug up)
    const lab = world.site.lab, lab0 = { x: lab.x - grow(3950, 3050).x + 3950, y: lab.y - grow(3950, 3050).y + 3050 };
    world.marks = [
      { x: lab.x + 330, y: lab.y + 260, ox: lab0.x + 330, oy: lab0.y + 260, loot: { type: 'item', id: 'fuse' } },
      { x: 9100, y: 1500, loot: { type: 'item', id: 'bones', n: 2 } }, { x: 1500, y: 4700, loot: { type: 'chest', money: 400 } },
      { x: 10600, y: 6500, loot: { type: 'item', id: 'bones', n: 2 } }, { x: 4700, y: 1300, loot: { type: 'item', id: 'oldspur' } }, { x: 7300, y: 6300, loot: { type: 'chest', money: 250 } },
    ];
    for (const m of world.marks) {
      if (m.ox === undefined) { m.ox = m.x; m.oy = m.y; const p = grow(m.x, m.y); m.x = p.x; m.y = p.y; }
      const jx = r.range(-60, 60), jy = r.range(-60, 60);
      m.x += jx; m.y += jy; m.ox += jx; m.oy += jy;
      m.cx = Math.floor(m.x / CELL); m.cy = Math.floor(m.y / CELL);
    }
    world.npcs = RB.npc ? RB.npc.populate(world, r) : [];
    // Sites opened later draw from their own numbers, so the rest of an older save's map stays put.
    const r2 = new Rng((seed ^ 0x5007e) >>> 0);
    for (const s of LATER) {
      const p = place(s[0], s[3], s[4]);
      const site = { id: s[0], kind: s[1], name: s[2], x: p.x + r2.range(-40, 40), y: p.y + r2.range(-40, 40), r: 120 };
      world.sites.push(site); world.site[site.id] = site;
      world.roads.push(road(s[5], r2));
      if (RB.npc) world.npcs.push(RB.npc.make(r2, 'k_' + s[0], s[6][0], s[6][3] || 'keeper', s[0], s[6][1], s[6][2]));
    }
    // What came with the bigger land, from numbers of its own: more ponds, and new households in the
    // parts of the county that had few (their people and arenas: npc.js, stable.js).
    const r3 = new Rng((seed ^ 0x1a2d5) >>> 0);
    for (const q of MORE_PONDS) world.ponds.push(blob(r3, q[0], q[1], q[2]));
    MORE_HOUSES.forEach((h, k) => {
      const i = HOUSES.length + k, site = { id: 'house' + i, kind: 'house', name: 'House', x: h[0] + r3.range(-90, 90), y: h[1] + r3.range(-90, 90), r: 100 };
      world.sites.push(site); world.site[site.id] = site;
    });
    if (RB.npc) world.npcs.push(...RB.npc.moreNeighbours(world, r3, HOUSES.length, MORE_HOUSES.map((h) => h[2])));
    // the falconer's and the fishing ranch's, from numbers of their own again
    const r4 = new Rng((seed ^ 0x6a1c3) >>> 0);
    for (const s of FIELD_SITES) {
      const site = { id: s[0], kind: s[1], name: s[2], x: s[3] + r4.range(-40, 40), y: s[4] + r4.range(-40, 40), r: 120 };
      world.sites.push(site); world.site[site.id] = site;
      world.roads.push(road(s[5], r4));
      if (RB.npc && s[6]) world.npcs.push(RB.npc.fieldKeeper(r4, s[0], s[6]));
    }
    return world;
  }

  // how deep the coast's strip of beach runs inland from the sea line (620 on the old map)
  const COAST = 1300;
  const seaY = (world, x) => { const s = world.sea; return s.y + s.a1 * Math.sin(x * s.k1 + s.p1) + s.a2 * Math.sin(x * s.k2 + s.p2); };
  // Past the old map's edges: a ragged beach around the mainland (above the sea line), then the
  // open sea, which has islands in it (see sea.js).
  const shoreW = (x, y) => 260 + 150 * Math.sin(x * 0.0023 + 1.3) * Math.sin(y * 0.0019 + 0.4) + 80 * Math.sin((x + y) * 0.006);
  const inMain = (x, y) => x >= 0 && x <= W && y >= 0 && y <= H;
  function outside(world, x, y) {
    const cx = Math.min(W, Math.max(0, x)), cy = Math.min(H, Math.max(0, y));
    if (cy < seaY(world, cx) - 40 && Math.hypot(x - cx, y - cy) < shoreW(x, y)) return 'coast';
    return (RB.sea && RB.sea.biomeAt(world, x, y)) || 'water';
  }
  function biomeAt(world, x, y) {
    if (!inMain(x, y)) return outside(world, x, y);
    const sy = seaY(world, x);
    if (y > sy) return 'water';
    for (const p of world.ponds) if (inBlob(p, x, y)) return 'water';
    if (y > sy - COAST) return 'coast';
    for (const b of world.blobs) if (inBlob(b[1], x, y)) return b[0];
    return 'farm';
  }
  function onRoad(world, x, y) {
    if (!inMain(x, y)) return RB.sea ? RB.sea.onRoad(world, x, y) : false;
    for (const road of world.roads) {
      for (let i = 0; i < road.length - 1; i++) {
        const a = road[i], b = road[i + 1], t = RB.physics.closestT(x, y, a.x, a.y, b.x, b.y);
        if (Math.hypot(x - (a.x + (b.x - a.x) * t), y - (a.y + (b.y - a.y) * t)) < 46) return true;
      }
    }
    return false;
  }
  function nearestSite(world, x, y, maxD) {
    let best = null, bd = maxD === undefined ? Infinity : maxD;
    for (const s of world.sites) { const d = Math.hypot(s.x - x, s.y + 70 - y); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  // Pick a species for a wild animal here. night: after dark.
  function spawnSpecies(world, x, y, night, rng) {
    const b = biomeAt(world, x, y);
    if (b === 'water') return null;
    const f = FAUNA[b];
    return rng.weighted(night ? f.night : f.day, (e) => e[1])[0];
  }

  // The treasure mark (red X) in a cell, if there is one.
  const markAt = (world, cx, cy) => world.marks.find((m) => m.cx === cx && m.cy === cy) || null;
  // What is buried in a cell on a given day. Ordinary holes fill back in overnight and the ground
  // holds something new the next day; a treasure mark always holds its own find.
  // Returns null or { type: 'money' | 'item' | 'fossil' | 'chest' | 'creature', ..., metal }.
  // The day birds of a spot's land, as [[species, weight], ...] (for neighbours' stock).
  function faunaAt(world, x, y) {
    const b = biomeAt(world, x, y);
    return (FAUNA[b] || FAUNA.farm).day;
  }
  function lootAt(world, cx, cy, day) {
    const m = markAt(world, cx, cy);
    if (m) return Object.assign({ metal: m.loot.type !== 'fossil' && m.loot.id !== 'bones', marked: true }, m.loot);
    const ds = (world.seed + Math.imul(day || 0, 7919)) | 0;
    const u = hash2(cx, cy, ds), v = hash2(cx, cy, ds + 91), x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL;
    if (u > 0.97) return null; // coming up empty is rare
    const b = biomeAt(world, x, y);
    if (b === 'water') return null;
    // At the Bone Quarry nobody digs: the brush (scenes/brush.js) uncovers what lies under the dust:
    // a fossil fragment two times in five (a third of them from the elephant bird), mysterious bones,
    // a relic, or nothing at all.
    if (inQuarry(world, x, y)) return quarryFind(u, v);
    const k = u / 0.97;
    if (k < 0.34) return { type: 'money', money: 4 + Math.floor(v * 34), metal: true };
    if (k < 0.52) return { type: 'item', id: 'worm', n: 1 + Math.floor(v * 3) };
    if (k < 0.62) return { type: 'item', id: 'cap', metal: true };
    if (k < 0.69) return { type: 'item', id: 'boot' };
    if (k < 0.76) return { type: 'item', id: 'shard' };
    if (k < 0.84) {
      // Fossils lie only out on the islands (and at the Bone Quarry): most are the sea's own, Haast's
      // eagle, the great auk, Pelagornis and Pteranodon. On the mainland, now and then, mysterious bones.
      if (!inMain(x, y)) {
        if (k >= 0.825) return { type: 'item', id: 'bones' };
        const sv = hash2(cx, cy, ds + 177), F = RB.sea.SEA_FOSSILS;
        return { type: 'fossil', set: sv < 0.75 ? F[Math.min(F.length - 1, Math.floor(sv / 0.75 * F.length))] : FOSSIL_ALSO[b] && sv > 0.875 ? FOSSIL_ALSO[b] : FOSSIL_BIOME[b] || 'pelagornis' };
      }
      return k < 0.78 ? { type: 'item', id: 'bones' } : { type: 'item', id: 'worm', n: 2 };
    }
    if (k < 0.9) return b === 'jungle' || b === 'wetland' ? { type: 'item', id: 'mushroom' } : { type: 'money', money: 20 + Math.floor(v * 40), metal: true };
    if (k < 0.925) return { type: 'item', id: 'oldspur', metal: true };
    if (k < 0.945) return { type: 'item', id: 'fuse', metal: true };
    if (k < 0.965) return { type: 'chest', money: 150 + Math.floor(v * 350), metal: true };
    if (k < 0.99) return { type: 'creature' };
    return { type: 'item', id: 'idol', metal: true };
  }
  function quarryFind(u, v) {
    if (u < 0.42) {
      let w = v * 100;
      for (const e of QUARRY_SETS) { if (w < e[1]) return { type: 'fossil', set: e[0], quarry: true }; w -= e[1]; }
      return { type: 'fossil', set: 'elephant', quarry: true };
    }
    if (u < 0.56) return { type: 'item', id: 'bones', quarry: true };
    if (u < 0.7) return { type: 'item', id: 'shard', quarry: true };
    if (u < 0.76) return { type: 'item', id: 'oldspur', quarry: true };
    if (u < 0.785) return { type: 'item', id: 'idol', quarry: true };
    if (u < 0.86) return { type: 'item', id: 'cap', quarry: true };
    return null; // just dust
  }
  const cellOf = (x, y) => ({ cx: Math.floor(x / CELL), cy: Math.floor(y / CELL) });

  // The day's wild population: groups of animals spread over the land, the same for a given save
  // and day, so they stay put while you go in and out of places and are renewed each morning.
  // Some groups only come out at night. Very rarely (about one animal in 170) a wild bird is
  // a natural cross of two kinds. Entries: { id, sp, g, x, y, night, cross }
  const CROSS_RATE = 0.006;
  // Birds you set free leave their genes in the wild: from the next day on, an animal born within
  // GENE_REACH of where one was let go is, now and then (GENE_FLOW), a young of it and a wild one.
  const GENE_FLOW = 0.025, GENE_REACH = 2400;
  // A young of two genomes whatever their sexes (two males or two females: one stands in for the
  // other sex, a female father with her Z doubled). Returns { g, momFirst }.
  function youngOf(g1, g2, r) {
    let mom = g1.sex === 'F' ? g1 : g2.sex === 'F' ? g2 : null, dad = mom === g1 ? g2 : g1;
    if (!mom) { mom = { a: g1.a, b: g1.b, sex: 'F' }; dad = g2; }
    if (dad.sex === 'F') {
      const GN = RB.genome, o = GN.Z_CHR * GN.CHR_LEN, b = dad.b.slice();
      b.set(dad.a.subarray(o, o + GN.CHR_LEN), o);
      dad = { a: dad.a, b, sex: 'M' };
    }
    return { g: RB.genome.breed(mom, dad, r), momFirst: mom === g1 || mom.a === g1.a };
  }
  // The land is cut into square tiles, each with its own day's animals (as many to the tile as the
  // old map had over the same ground), so the map only makes the ones near the truck; population()
  // makes them all, or those of the tiles near a point. Entry ids name the tile: 'm3_2:17'.
  const TILE = 4000, TILES_X = Math.ceil(W / TILE), TILES_Y = Math.ceil(H / TILE);
  const GROUPS_PER_TILE = 50;
  const tileOf = (x, y) => ({ tx: clampI(Math.floor(x / TILE), 0, TILES_X - 1), ty: clampI(Math.floor(y / TILE), 0, TILES_Y - 1) });
  const clampI = (v, a, b) => Math.max(a, Math.min(b, v));
  // The tiles within reach of a point: [[tx, ty], ...], nearest first.
  function tilesNear(x, y, reach) {
    const out = [], a = tileOf(x - reach, y - reach), b = tileOf(x + reach, y + reach);
    for (let tx = a.tx; tx <= b.tx; tx++) for (let ty = a.ty; ty <= b.ty; ty++) out.push([tx, ty]);
    const d = (t) => Math.hypot((t[0] + 0.5) * TILE - x, (t[1] + 0.5) * TILE - y);
    return out.sort((p, q) => d(p) - d(q));
  }
  // pool: released birds' genes ({ g, x, y, name, key, label }), from RB.state.genePool.
  // near: { x, y, reach } for only the tiles round a point (the map, and quick checks).
  function population(world, day, groups, pool, near) {
    const list = near ? tilesNear(near.x, near.y, near.reach) : [];
    if (!near) for (let tx = 0; tx < TILES_X; tx++) for (let ty = 0; ty < TILES_Y; ty++) list.push([tx, ty]);
    const out = [];
    for (const t of list) out.push(...tilePopulation(world, day, t[0], t[1], pool, groups));
    return out;
  }
  function tilePopulation(world, day, tx, ty, pool, groups) {
    const r = new Rng((world.seed ^ Math.imul((day || 0) + 1, 2654435761) ^ Math.imul(tx + 1, 73856093) ^ Math.imul(ty + 1, 19349663) ^ 0x51d) >>> 0);
    const out = [], ids = RB.species.IDS.filter((id) => !RB.species.SPECIES[id].extinct && !RB.species.SPECIES[id].person && !RB.species.SPECIES[id].legend);
    const x0 = Math.max(150, tx * TILE), x1 = Math.min(W - 150, (tx + 1) * TILE), y0 = Math.max(150, ty * TILE), y1 = Math.min(H - 150, (ty + 1) * TILE);
    const want = Math.round((groups || GROUPS_PER_TILE) * (x1 - x0) * (y1 - y0) / (TILE * TILE)), pre = 'm' + tx + '_' + ty + ':';
    let made = 0;
    for (let tries = 0; made < want && tries < want * 30; tries++) {
      const x = r.range(x0, x1), y = r.range(y0, y1);
      if (biomeAt(world, x, y) === 'water' || nearestSite(world, x, y, 260)) continue;
      // a day group here, and the night group that comes out in its place after dark
      const night = r.chance(0.5), sp = spawnSpecies(world, x, y, night, r);
      if (!sp) continue;
      made++;
      const n = r.int(1, RB.species.SPECIES[sp].tier <= 2 ? 3 : 2);
      for (let i = 0; i < n; i++) {
        const ax = x + r.range(-90, 90), ay = y + r.range(-70, 70);
        if (biomeAt(world, ax, ay) === 'water') continue;
        let g, cross = null;
        if (r.chance(CROSS_RATE)) {
          // a natural cross: this kind and another from the same land (or, rarely, from anywhere)
          const b = biomeAt(world, ax, ay), f = FAUNA[b] ? FAUNA[b].day.map((e) => e[0]).filter((id) => id !== sp) : [];
          const other = r.chance(0.7) && f.length ? r.pick(f) : r.pick(ids.filter((id) => id !== sp));
          const momFirst = r.chance(0.5), momId = momFirst ? sp : other, dadId = momFirst ? other : sp;
          g = RB.genome.breed(RB.species.make(momId, r, { sex: 'F', sport: 0 }), RB.species.make(dadId, r, { sex: 'M', sport: 0 }), r);
          cross = { momKey: momId, dadKey: dadId, mom: RB.species.generic(momId), dad: RB.species.generic(dadId) };
        } else g = RB.species.make(sp, r, { sport: 0.07 });
        out.push({ id: pre + out.length, sp, g, x: ax, y: ay, night, cross });
      }
    }
    // genes from birds set free, drawn from numbers of their own so the rest of the day stays put
    if (pool && pool.length) {
      const rg = new Rng((world.seed ^ Math.imul((day || 0) + 1, 40503) ^ Math.imul(tx + 1, 83492791) ^ Math.imul(ty + 1, 2971215073) ^ 0x9e3) >>> 0);
      for (const e of out) {
        if (e.cross) continue;
        const near = pool.filter((p) => Math.hypot(p.x - e.x, p.y - e.y) < GENE_REACH);
        if (!near.length || !rg.chance(GENE_FLOW)) continue;
        const p = rg.pick(near), y = youngOf(e.g, p.g, rg);
        e.g = y.g; e.kin = { name: p.name, key: p.key, label: p.label };
        if (e.sp !== p.key) {
          const w = { key: e.sp, label: RB.species.generic(e.sp) }, f = { key: p.key, label: p.label };
          const mom = y.momFirst ? w : f, dad = y.momFirst ? f : w;
          e.cross = { momKey: mom.key, dadKey: dad.key, mom: mom.label, dad: dad.label };
        }
      }
    }
    return out;
  }

  // Scenery for one cell of the decor grid (a coarser grid than the loot cells): [{ kind, x, y, s }]
  const DECOR = {
    farm: ['tree', 'bush', 'hay', 'flower', 'flower'], wetland: ['reed', 'reed', 'willow', 'bush'], savanna: ['acacia', 'drybush', 'rock', 'mound'],
    highlands: ['pine', 'pine', 'rock', 'boulder'], coast: ['palm', 'shell', 'rock'], jungle: ['bigleaf', 'bigleaf', 'fern', 'tree'], town: ['bush', 'flower'], water: ['lily'],
    tundra: ['snowpine', 'snowpine', 'snowrock', 'drift'], volcanic: ['lavarock', 'deadtree', 'fumarole', 'lavarock'], desert: ['cactus', 'cactus', 'dune', 'drybush'],
  };
  function decorAt(world, gx, gy, size) {
    const out = [], n = hash2(gx, gy, world.seed + 5) < 0.55 ? 1 : hash2(gx, gy, world.seed + 6) < 0.5 ? 2 : 0;
    for (let i = 0; i < n; i++) {
      const x = (gx + hash2(gx * 3 + i, gy, world.seed + 7)) * size, y = (gy + hash2(gx, gy * 3 + i, world.seed + 8)) * size;
      const b = biomeAt(world, x, y), list = DECOR[b];
      if (b === 'water' && (!inMain(x, y) || (biomeAt(world, x, y - 200) === 'water' && y > seaY(world, x)))) continue; // open sea stays empty
      if (onRoad(world, x, y) || nearestSite(world, x, y, 190) || inQuarry(world, x, y)) continue;
      out.push({ kind: list[Math.floor(hash2(gx + i, gy - i, world.seed + 9) * list.length)], x, y, s: 0.8 + 0.5 * hash2(gx - i, gy + i, world.seed + 10) });
    }
    return out;
  }

  RB.world = { FIELD_SITES, OLD, K, TOWN, grow, shift, fromOld, toNew, toOld, COAST, TILE, TILES_X, TILES_Y, tileOf, tilesNear, tilePopulation, MORE_HOUSES, HOUSES, FOSSIL_BIOME, FOSSIL_ALSO, QUARRY_SETS, inQuarry, QUARRY_R, QUARRY_DY, faunaAt, blob, shoreW, inMain, W, H, CELL, BIOMES, FAUNA, CROSS_RATE, GENE_FLOW, GENE_REACH, youngOf, generate, biomeAt, seaY, inBlob, blobR, onRoad, nearestSite, spawnSpecies, markAt, lootAt, cellOf, population, decorAt };
})();
