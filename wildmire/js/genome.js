// Wildmire — species generation: body plans, mutated traits, names and the food web.
(function (WM) {
  'use strict';
  const U = WM.U;

  // Body plans. Ranges are [min, max]; lengths are multiples of body size.
  const PLANS = {
    crawler:    { segs: [3, 5], segLen: [0.9, 1.25], legs: [2, 4], legLen: [1.2, 2.0], tail: [1, 4], jump: [2.5, 3.6], speed: [44, 66], climb: true, wall: 0.35, legStyle: 'arch' },
    slither:    { segs: [8, 13], segLen: [0.75, 0.95], legs: [0, 0], legLen: [0, 0], tail: [0, 0], jump: [1.2, 1.8], speed: [34, 52], climb: true, wall: 0, legStyle: 'none' },
    hopper:     { segs: [2, 3], segLen: [1.0, 1.3], legs: [2, 2], legLen: [1.5, 2.3], tail: [0, 3], jump: [5.5, 8], speed: [40, 58], climb: false, wall: 0, legStyle: 'bird' },
    strider:    { segs: [2, 3], segLen: [1.0, 1.4], legs: [1, 1], legLen: [2.8, 4.2], tail: [1, 3], jump: [3, 4], speed: [52, 80], climb: false, wall: 0, legStyle: 'bird' },
    brachiator: { segs: [3, 4], segLen: [1.0, 1.2], legs: [2, 2], legLen: [2.0, 3.0], tail: [2, 5], jump: [3.5, 4.6], speed: [44, 64], climb: true, wall: 0.8, legStyle: 'arch' },
    flyer:      { segs: [2, 4], segLen: [0.9, 1.2], legs: [1, 1], legLen: [0.8, 1.3], tail: [1, 4], jump: [2, 2.6], speed: [64, 92], climb: false, wall: 0, legStyle: 'bird', fly: true },
    swimmer:    { segs: [4, 8], segLen: [0.9, 1.2], legs: [0, 0], legLen: [0, 0], tail: [1, 3], jump: [1, 1.5], speed: [50, 80], climb: false, wall: 0, legStyle: 'none', aquatic: true },
  };

  const SUFFIX = {
    crawler: ['Skitter', 'Crawler', 'Scuttler', 'Mite', 'Creeper', 'Grub'],
    slither: ['Coil', 'Lasher', 'Wyrm', 'Ribbon', 'Slink', 'Worm'],
    hopper: ['Hopper', 'Leaper', 'Bounder', 'Springer', 'Tumbler'],
    strider: ['Stilt', 'Wader', 'Strider', 'Longshank', 'Lope'],
    brachiator: ['Swinger', 'Grasper', 'Longarm', 'Clamber', 'Hookhand'],
    flyer: ['Moth', 'Wisp', 'Kite', 'Glider', 'Flitter', 'Skimmer'],
    swimmer: ['Eel', 'Finling', 'Drifter', 'Lamprey', 'Ray', 'Gulper'],
  };
  const PREFIX = {
    depths: ['Glass', 'Tide', 'Brine', 'Deep', 'Pearl', 'Silt'],
    wetlands: ['Bog', 'Moss', 'Reed', 'Mire', 'Puddle', 'Fen'],
    thornwood: ['Thorn', 'Bark', 'Bramble', 'Canopy', 'Briar', 'Sap'],
    fungal: ['Spore', 'Mycel', 'Gill', 'Puff', 'Hollow', 'Cap'],
    foundry: ['Rust', 'Rivet', 'Scrap', 'Soot', 'Bolt', 'Slag'],
    ashen: ['Ash', 'Dune', 'Cinder', 'Bone', 'Dust', 'Ember'],
  };
  const TRAIT_PREFIX = { glow: ['Lantern', 'Glim', 'Lumen'], spikes: ['Spine', 'Quill', 'Barb'], shell: ['Shell', 'Plate', 'Husk'],
    poison: ['Blister', 'Venom', 'Gall'], camo: ['Shade', 'Murk', 'Veil'], apex: ['Dread', 'Grand', 'Gaunt', 'Hook', 'Maw'], scav: ['Carrion', 'Grave', 'Pick'] };

  const SYL = ['ka', 'lo', 'mir', 'th', 'ul', 've', 'zar', 'qu', 'eth', 'ny', 'sor', 'pa', 'gri', 'ox', 'lu', 'dre', 'm', 'is', 'an', 'ur'];
  const latin = (rng) => {
    let g = '';
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) g += rng.pick(SYL);
    g = g.charAt(0).toUpperCase() + g.slice(1) + rng.pick(['us', 'ia', 'ax', 'on', 'is', 'a']);
    let s = '';
    for (let i = 0; i < 2; i++) s += rng.pick(SYL);
    return g + ' ' + s + rng.pick(['i', 'ae', 'um', 'ens', 'ata']);
  };

  const ROLE_INFO = {
    grazer: { tier: 1, label: 'Grazer', size: [1.9, 3.0], pop: 16 },
    small: { tier: 1, label: 'Forager', size: [2.0, 3.2], pop: 10 },
    meso: { tier: 2, label: 'Hunter', size: [3.4, 4.8], pop: 6 },
    apex: { tier: 3, label: 'Apex predator', size: [5.8, 8.0], pop: 4 },
    scav: { tier: 2, label: 'Scavenger', size: [3.0, 4.4], pop: 6 },
  };

  // Plans allowed per biome per role.
  const PLAN_TABLE = {
    depths:    { grazer: ['swimmer'], small: ['swimmer'], meso: ['swimmer'] },
    wetlands:  { grazer: ['hopper', 'crawler', 'strider', 'slither'], small: ['flyer', 'hopper', 'crawler'], meso: ['slither', 'strider', 'swimmer'] },
    thornwood: { grazer: ['brachiator', 'crawler', 'flyer'], small: ['flyer', 'crawler', 'brachiator'], meso: ['brachiator', 'crawler', 'slither'] },
    fungal:    { grazer: ['crawler', 'slither', 'hopper'], small: ['crawler', 'hopper', 'flyer'], meso: ['crawler', 'brachiator', 'slither'] },
    foundry:   { grazer: ['crawler', 'slither', 'swimmer', 'brachiator'], small: ['flyer', 'crawler'], meso: ['crawler', 'slither', 'brachiator'] },
    ashen:     { grazer: ['hopper', 'crawler', 'strider'], small: ['hopper', 'flyer', 'crawler'], meso: ['strider', 'crawler', 'slither'] },
  };

  function makeSpecies(rng, id, role, plan, biomes, used) {
    const P = PLANS[plan], R = ROLE_INFO[role];
    const home = WM.BIOMES[biomes[0]];
    const size = rng.range(R.size[0], R.size[1]);
    const r2 = (a) => rng.range(a[0], a[1]);
    const sp = { id, role, plan, tier: R.tier, roleLabel: R.label, biomes: biomes.slice(), size };
    sp.segs = rng.int(P.segs[0], P.segs[1]) + (role === 'apex' && plan === 'slither' ? 2 : 0);
    sp.segLen = size * r2(P.segLen);
    sp.legPairs = rng.int(P.legs[0], P.legs[1]);
    sp.legLen = size * r2(P.legLen);
    sp.tailSegs = rng.int(P.tail[0], P.tail[1]);
    sp.legStyle = P.legStyle;
    sp.fly = !!P.fly;
    sp.aquatic = !!P.aquatic;
    sp.swim = sp.aquatic ? 2 : (plan === 'strider' || plan === 'slither' || rng.chance(0.3)) ? 1 : 0;
    sp.climb = P.climb || rng.chance(0.12);
    sp.wall = rng.chance(P.wall);
    sp.jump = r2(P.jump) * (role === 'apex' ? 1.1 : 1);
    sp.speed = r2(P.speed) * (role === 'apex' ? 1.15 : role === 'meso' ? 1.08 : 1);
    sp.wingSpan = sp.fly ? size * rng.range(3, 5) : 0;
    sp.finSize = sp.aquatic ? size * rng.range(0.8, 1.6) : 0;

    // diet
    if (role === 'grazer') sp.diet = 'plant';
    else if (role === 'small') sp.diet = rng.chance(0.6) ? 'insect' : 'omni';
    else if (role === 'scav') sp.diet = 'scav';
    else sp.diet = 'meat';

    // defence & behaviour
    if (R.tier === 1) sp.defense = rng.weighted({ flee: 4, spikes: 1.5, shell: 1.5, camo: 1.5, poison: 1, mob: 0.8 });
    else sp.defense = role === 'scav' ? rng.weighted({ flee: 3, spikes: 1 }) : 'fight';
    if (sp.aquatic && (sp.defense === 'mob')) sp.defense = 'flee';
    sp.activity = rng.weighted(role === 'apex' ? { day: 1, night: 1.4, dusk: 1 } : { day: 3, night: 1.4, dusk: 1.2 });
    sp.social = R.tier === 1 ? rng.weighted({ flock: 4, pair: 3, solo: 2 }) : role === 'meso' ? rng.weighted({ pack: 1.4, pair: 1, solo: 2 }) : role === 'scav' ? rng.weighted({ flock: 1, solo: 2 }) : 'solo';
    if (sp.defense === 'mob') sp.social = 'flock';
    sp.glow = rng.chance(sp.activity === 'night' ? 0.45 : 0.08) || ((home.key === 'fungal' || home.key === 'depths') && rng.chance(0.35));

    // anatomy flourishes
    sp.horns = rng.chance(R.tier >= 2 ? 0.5 : 0.25) ? rng.int(1, 2) : 0;
    sp.spikes = sp.defense === 'spikes' || (R.tier >= 2 && rng.chance(0.2));
    sp.shell = sp.defense === 'shell';
    sp.eyes = rng.weighted({ 1: 5, 2: 2, 3: 1 }) | 0;
    sp.eyeSize = rng.chance(0.3) || sp.activity === 'night' ? 2 : 1;
    sp.antennae = (plan === 'crawler' || plan === 'flyer') && rng.chance(0.6);
    sp.mandibles = sp.diet === 'meat' && (plan === 'crawler' || plan === 'brachiator') && rng.chance(0.7);
    sp.frill = rng.chance(0.18);
    sp.whiskers = sp.aquatic && rng.chance(0.5);

    // colours: flat, biome-tinted; poison = warning colours, camo = matches the land
    const hue = home.hue + rng.range(-50, 50);
    let body = U.hsl(hue, rng.range(0.25, 0.55), rng.range(0.32, 0.55));
    let accent = U.hsl(hue + rng.range(120, 220), rng.range(0.45, 0.8), rng.range(0.5, 0.68));
    if (sp.defense === 'poison') { body = U.hsl(rng.pick([0, 45, 280, 90]), 0.75, 0.5); accent = U.hsl(rng.pick([55, 0, 180]), 0.9, 0.55); }
    if (sp.defense === 'camo') { body = U.mix(home.pal.top, home.pal.rock, rng.range(0.2, 0.6)); accent = U.shade(body, 0.2); }
    if (R.tier >= 2 && rng.chance(0.4)) body = U.hsl(rng.pick([0, 350, 20, 200, 260]), rng.range(0.35, 0.6), rng.range(0.35, 0.5));
    sp.colors = { body, accent, belly: U.mix(body, '#f2ead0', rng.range(0.3, 0.6)), eye: rng.pick(['#f4f0d8', '#ffe066', '#ff6a5a', '#9cf0ff', '#ffffff']),
      glow: sp.glow ? U.hsl(rng.pick([170, 90, 300, 45, 200]), 0.9, 0.65) : null };
    sp.pattern = rng.weighted({ plain: 2, spots: 2, stripes: 2, bands: 1.5 });

    // stats
    sp.hp = Math.round(3 + size * 2.4 + (sp.shell ? 4 : 0));
    sp.bite = +(sp.diet === 'plant' ? 0.4 + size * 0.15 : sp.diet === 'insect' ? 0.6 + size * 0.2 : 0.8 + size * 0.55).toFixed(2);
    sp.sight = Math.round(110 + size * 18 + (sp.eyeSize > 1 ? 30 : 0));
    sp.hunger = (0.7 + size * 0.06) / (WM.CYCLE_LEN * 0.7);
    sp.lifespan = WM.CYCLE_LEN * rng.range(5, 8) * (role === 'apex' ? 1.4 : 1);
    sp.mature = WM.CYCLE_LEN * rng.range(0.9, 1.4);
    sp.litter = role === 'grazer' ? [2, 4] : role === 'small' ? [2, 3] : role === 'apex' ? [1, 1] : [1, 2];
    sp.breedCd = WM.CYCLE_LEN * (role === 'apex' ? rng.range(1.2, 1.6) : role === 'meso' ? rng.range(0.8, 1.1) : rng.range(0.5, 0.8));
    sp.basePop = R.pop + rng.int(-2, 2);
    sp.callPitch = U.clamp(1600 / (size + 1), 120, 900) * rng.range(0.8, 1.25);
    sp.callShape = rng.pick(['chirp', 'trill', 'hoot', 'croak', 'whistle']);

    // name
    let name, tries = 0;
    do {
      let pre = rng.pick(PREFIX[home.key]);
      if (role === 'apex' && rng.chance(0.6)) pre = rng.pick(TRAIT_PREFIX.apex);
      else if (role === 'scav' && rng.chance(0.5)) pre = rng.pick(TRAIT_PREFIX.scav);
      else if (sp.glow && rng.chance(0.5)) pre = rng.pick(TRAIT_PREFIX.glow);
      else if (TRAIT_PREFIX[sp.defense] && rng.chance(0.5)) pre = rng.pick(TRAIT_PREFIX[sp.defense]);
      name = pre + ' ' + rng.pick(SUFFIX[plan]);
    } while (used.has(name) && ++tries < 30);
    if (used.has(name)) name += ' ' + ['II', 'III', 'IV'][rng.int(0, 2)];
    used.add(name);
    sp.name = name;
    sp.latin = latin(rng);
    return sp;
  }

  // Can a predator physically catch and want to eat this prey?
  function canEat(pred, prey) {
    if (pred === prey) return false;
    if (!pred.biomes.some((b) => prey.biomes.indexOf(b) >= 0)) return false;
    if (pred.aquatic && prey.swim === 0) return false;
    if (!pred.aquatic && !pred.fly && prey.aquatic) return pred.swim > 0 && prey.size < pred.size * 0.5;
    if (prey.fly && !pred.fly && pred.plan !== 'brachiator' && pred.plan !== 'hopper' && pred.role !== 'apex') return false;
    if (prey.defense === 'poison' && pred.role !== 'apex') return false;
    const ratio = prey.size / pred.size;
    if (pred.diet === 'omni') return ratio < 0.7 && prey.tier === 1;
    if (pred.role === 'apex') return ratio < 0.95;
    return ratio < 0.88 && prey.tier < pred.tier;
  }

  function generateSpecies(seed) {
    const rng = WM.RNG(seed ^ 0x51ed270b);
    const list = [], used = new Set();
    let id = 0;
    for (let b = 0; b < WM.BIOMES.length; b++) {
      const key = WM.BIOMES[b].key, tab = PLAN_TABLE[key];
      const neighbor = b === 0 ? 1 : b === WM.BIOMES.length - 1 ? b - 1 : b + rng.sign();
      const g1 = rng.pick(tab.grazer);
      let g2 = rng.pick(tab.grazer);
      if (g2 === g1 && tab.grazer.length > 1) g2 = rng.pick(tab.grazer.filter((p) => p !== g1));
      list.push(makeSpecies(rng, id++, 'grazer', g1, [b], used));
      list.push(makeSpecies(rng, id++, 'grazer', g2, rng.chance(0.4) && !PLANS[g2].aquatic ? [b, neighbor] : [b], used));
      list.push(makeSpecies(rng, id++, 'small', rng.pick(tab.small), [b], used));
      list.push(makeSpecies(rng, id++, 'meso', rng.pick(tab.meso), [b], used));
    }
    // apex predators straddle two neighbouring biomes; one lives in the water
    list.push(makeSpecies(rng, id++, 'apex', 'swimmer', [0, 1], used));
    list.push(makeSpecies(rng, id++, 'apex', rng.pick(['crawler', 'slither', 'strider']), [1, 2], used));
    list.push(makeSpecies(rng, id++, 'apex', rng.pick(['crawler', 'brachiator', 'slither']), [3, 2], used));
    list.push(makeSpecies(rng, id++, 'apex', rng.pick(['crawler', 'strider', 'slither']), [4, 5], used));
    // scavengers roam widely
    list.push(makeSpecies(rng, id++, 'scav', 'flyer', [1, 2, 0], used));
    list.push(makeSpecies(rng, id++, 'scav', rng.pick(['crawler', 'flyer']), [3, 4, 5], used));

    // food web
    for (const p of list) {
      p.prey = [];
      if (p.diet === 'meat' || p.diet === 'omni') for (const q of list) if (canEat(p, q)) p.prey.push(q.id);
      if (p.diet === 'meat' && p.prey.length === 0) p.diet = 'omni';
    }
    for (const p of list) {
      if (p.diet === 'omni' && p.prey.length === 0) for (const q of list) if (canEat(p, q)) p.prey.push(q.id);
      p.preySet = new Set(p.prey);
      p.eats = { plant: p.diet === 'plant' || p.diet === 'omni', insect: p.diet === 'insect' || p.diet === 'omni' || p.diet === 'scav',
        meat: p.diet === 'meat' || p.diet === 'omni', carrion: p.diet === 'scav' || p.diet === 'meat' || p.diet === 'omni' };
    }
    for (const q of list) q.predators = list.filter((p) => p.preySet.has(q.id)).map((p) => p.id);
    return list;
  }

  WM.PLANS = PLANS;
  WM.generateSpecies = generateSpecies;
  WM.canEat = canEat;
  WM.DIET_LABEL = { plant: 'Herbivore', insect: 'Insectivore', omni: 'Omnivore', meat: 'Carnivore', scav: 'Scavenger' };
})(globalThis.WM = globalThis.WM || {});
