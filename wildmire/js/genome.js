// Wildmire — species generation: a taxonomy of orders and families, mutated traits, names and the food web.
// Every family has its own skeleton (body profile, segments, legs, tail, wings) and its own anatomy (claws,
// jaws, beaks, ears, tentacles, fins, shells…), so a beetle, a longneck and a shark read as different animals.
// Within a family, species mutate: size, colours, patterns, extra eyes, glow, spikes, horns.
(function (WM) {
  'use strict';
  const U = WM.U;

  // Locomotion plans (the physics and AI only care about these).
  const PLANS = {
    crawler: { climb: true, wall: 0.35, legStyle: 'arch' },
    slither: { climb: true, wall: 0, legStyle: 'none' },
    hopper: { climb: false, wall: 0, legStyle: 'bird' },
    strider: { climb: false, wall: 0, legStyle: 'bird' },
    brachiator: { climb: true, wall: 0.8, legStyle: 'arch' },
    flyer: { climb: false, wall: 0, legStyle: 'bird', fly: true },
    swimmer: { climb: false, wall: 0, legStyle: 'none', aquatic: true },
  };

  // Families. b: [segs], [segLen×size], [leg pairs], [legLen×size], [tail segs], [jump tiles], [speed px/s].
  // size: base body size (role scales it). Feature keys are read by body.js.
  const F = {};
  function fam(key, order, label, plan, roles, size, b, o) {
    F[key] = Object.assign({ key, order, label, plan, roles, size, segs: b[0], segLen: b[1], legs: b[2], legLen: b[3], tail: b[4], jump: b[5], speed: b[6] }, o);
  }
  // ---- Chitinids (arthropods)
  fam('beetle', 'Chitinida', 'Carapids', 'crawler', ['grazer', 'small', 'meso', 'scav'], [1.6, 3.4],
    [[2, 3], [1.0, 1.2], [3, 3], [0.9, 1.3], [0, 0], [2.2, 3], [36, 54]],
    { profile: 'beetle', shellChance: 0.6, antennae: 0.8, hornBig: 0.35, mandibles: 0.5, call: ['click', 'buzz'], suffix: ['Beetle', 'Shellback', 'Weevil', 'Chafer'], suffixBy: { scav: ['Sexton', 'Dungroller', 'Carrion Beetle'] } });
  fam('spider', 'Chitinida', 'Arachnids', 'crawler', ['small', 'meso', 'apex'], [1.4, 3.0],
    [[3, 3], [0.8, 1.0], [4, 4], [2.2, 3.2], [0, 0], [3, 4.2], [46, 66]],
    { profile: 'bulb', legStyle: 'spider', eyes: [3, 3], mandibles: 1, wall: 0.9, climb: true, call: ['click', 'hiss'], suffix: ['Weaver', 'Spinner', 'Lurker'], suffixBy: { apex: ['Tarant', 'Dreadweaver', 'Widow'] } });
  fam('centipede', 'Chitinida', 'Myriapods', 'crawler', ['grazer', 'meso', 'apex'], [1.4, 2.6],
    [[7, 11], [0.75, 0.9], [5, 7], [0.8, 1.2], [1, 1], [1.8, 2.4], [44, 64]],
    { profile: 'even', antennae: 1, mandibles: 0.8, wall: 0.6, call: ['click', 'hiss'], suffix: ['Hundredleg', 'Railback', 'Centipede'], suffixBy: { grazer: ['Millipede', 'Pillbug', 'Thousandfoot'] } });
  fam('mantis', 'Chitinida', 'Raptorials', 'crawler', ['meso', 'apex'], [2.0, 3.4],
    [[3, 4], [0.9, 1.1], [2, 2], [1.8, 2.4], [1, 2], [3, 4], [46, 62]],
    { profile: 'neck', claws: 'scythe', antennae: 1, eyes: [2, 2], eyeBig: true, call: ['click', 'buzz'], suffix: ['Mantis', 'Scythe', 'Reaper', 'Prayer'] });
  fam('moth', 'Chitinida', 'Lepidopterids', 'flyer', ['grazer', 'small', 'scav'], [1.2, 2.2],
    [[2, 3], [0.9, 1.1], [1, 1], [0.7, 1.0], [0, 1], [2, 2.6], [56, 78]],
    { profile: 'even', wing: 'insect', antennae: 1, wingSpan: [3.5, 5], call: ['buzz'], suffix: ['Moth', 'Wisp', 'Flutter', 'Dustwing'] });
  fam('dragonfly', 'Chitinida', 'Odonatids', 'flyer', ['small', 'meso'], [1.3, 2.4],
    [[2, 2], [0.9, 1.0], [1, 1], [0.6, 0.9], [4, 6], [2, 2.6], [76, 100]],
    { profile: 'even', tailStyle: 'thin', wing: 'insect', wingSpan: [3, 4], eyeBig: true, call: ['buzz'], suffix: ['Darter', 'Needle', 'Hawker', 'Skimmer'] });
  fam('crab', 'Chitinida', 'Crustaceans', 'crawler', ['grazer', 'small', 'scav', 'meso'], [1.6, 3.0],
    [[2, 2], [0.9, 1.0], [4, 4], [1.2, 1.6], [0, 0], [1.8, 2.4], [34, 50]],
    { profile: 'beetle', claws: 'pincer', shellChance: 0.8, stalkEyes: true, swim: 1, call: ['click'], suffix: ['Crab', 'Pincer', 'Scuttler', 'Claw'] });
  // ---- Vertebroids (backboned land animals)
  fam('ungulate', 'Vertebroida', 'Ungulids', 'crawler', ['grazer'], [3.0, 5.2],
    [[3, 4], [0.95, 1.15], [2, 2], [1.7, 2.4], [1, 2], [3, 4], [52, 74]],
    { profile: 'neck', legStyle: 'bird', legThin: true, antlers: 0.5, hornChance: 0.4, ears: 1, climb: false, wall: 0, call: ['boom', 'warble'], suffix: ['Hornbuck', 'Muskback', 'Plodder', 'Grazer', 'Elk'] });
  fam('longneck', 'Vertebroida', 'Sauropods', 'crawler', ['grazer'], [5.0, 7.0],
    [[7, 9], [0.8, 0.95], [2, 2], [1.3, 1.6], [3, 5], [2.4, 3], [40, 54]],
    { profile: 'longneck', legStyle: 'column', legThick: true, tailStyle: 'thick', climb: false, wall: 0, call: ['boom'], suffix: ['Longneck', 'Titan', 'Colossus', 'Towerback'] });
  fam('hound', 'Vertebroida', 'Canids', 'crawler', ['meso', 'scav'], [2.6, 3.6],
    [[3, 3], [1.0, 1.15], [2, 2], [1.4, 1.9], [2, 3], [3.4, 4.4], [60, 84]],
    { profile: 'even', legStyle: 'bird', jaw: 'snout', teeth: true, ears: 1, tailStyle: 'bushy', climb: false, wall: 0, social: 'pack', call: ['warble', 'hoot'], suffix: ['Hound', 'Prowler', 'Yapper', 'Howler'] });
  fam('cat', 'Vertebroida', 'Felids', 'crawler', ['meso', 'apex'], [3.0, 4.2],
    [[3, 3], [1.05, 1.2], [2, 2], [1.4, 1.8], [3, 5], [4, 5], [56, 80]],
    { profile: 'even', legStyle: 'bird', jaw: 'short', teeth: true, fangs: 0.5, ears: 1, tailStyle: 'thin', climb: true, wall: 0.3, call: ['roar', 'screech'], suffix: ['Stalker', 'Pouncer', 'Prowlcat'], suffixBy: { apex: ['Sabrecat', 'Lion', 'Shadowcat'] } });
  fam('rex', 'Vertebroida', 'Theropods', 'strider', ['meso', 'apex'], [3.4, 4.4],
    [[3, 3], [1.05, 1.2], [1, 1], [2.0, 2.6], [3, 5], [3, 3.8], [54, 76]],
    { profile: 'bighead', jaw: 'big', teeth: true, arms: true, legThick: true, tailStyle: 'thick', crest: 0.4, call: ['roar'], suffix: ['Tyrant', 'Ripper', 'Maw', 'Gorger'] });
  fam('runner', 'Vertebroida', 'Cursorials', 'strider', ['small', 'meso', 'grazer'], [2.2, 3.4],
    [[2, 3], [1.0, 1.2], [1, 1], [2.6, 3.6], [1, 3], [3, 4], [64, 90]],
    { profile: 'neck', beak: true, crest: 0.6, tailStyle: 'fan', call: ['whistle', 'chirp'], suffix: ['Runner', 'Sprinter', 'Strutter', 'Stilt'] });
  fam('lizard', 'Vertebroida', 'Squamates', 'crawler', ['grazer', 'small', 'meso'], [1.4, 3.0],
    [[3, 4], [0.95, 1.1], [2, 2], [1.0, 1.3], [3, 5], [2.4, 3.2], [44, 66]],
    { profile: 'even', jaw: 'short', frill: 0.3, sail: 0.25, wall: 0.7, call: ['hiss', 'chirp'], suffix: ['Skink', 'Monitor', 'Basker', 'Gecko'] });
  fam('croc', 'Vertebroida', 'Crocodilians', 'crawler', ['meso', 'apex'], [3.0, 4.2],
    [[4, 5], [1.0, 1.1], [2, 2], [0.8, 1.0], [4, 6], [1.8, 2.4], [40, 58]],
    { profile: 'even', jaw: 'long', teeth: true, tailStyle: 'thick', spikesChance: 0.6, swim: 1, climb: false, wall: 0, call: ['roar', 'croak'], suffix: ['Snapjaw', 'Mudmaw', 'Bogjaw'], suffixBy: { apex: ['Gator', 'Riverking', 'Snapjaw'] } });
  fam('frog', 'Vertebroida', 'Anurans', 'hopper', ['grazer', 'small'], [1.2, 2.6],
    [[2, 2], [1.0, 1.2], [2, 2], [1.6, 2.2], [0, 0], [5.5, 8], [40, 58]],
    { profile: 'frog', eyeBig: true, swim: 1, call: ['croak'], suffix: ['Toad', 'Croaker', 'Leaper', 'Puddlejump'] });
  fam('rodent', 'Vertebroida', 'Rodents', 'hopper', ['grazer', 'small'], [1.0, 1.8],
    [[2, 2], [1.0, 1.2], [2, 2], [1.2, 1.6], [3, 5], [4, 6], [48, 66]],
    { profile: 'even', ears: 1, tailStyle: 'thin', call: ['chirp'], suffix: ['Nibbler', 'Squeak', 'Burrower', 'Whisk'] });
  fam('ape', 'Vertebroida', 'Brachiates', 'brachiator', ['grazer', 'small', 'meso'], [2.2, 3.4],
    [[3, 4], [1.0, 1.2], [2, 2], [2.0, 3.0], [2, 5], [3.5, 4.6], [44, 64]],
    { profile: 'even', ears: 0.5, call: ['hoot', 'screech'], suffix: ['Swinger', 'Longarm', 'Grasper', 'Clamber'] });
  fam('bat', 'Vertebroida', 'Chiropterids', 'flyer', ['small', 'scav'], [1.2, 2.0],
    [[2, 2], [0.9, 1.1], [1, 1], [0.7, 1.0], [0, 1], [2, 2.6], [62, 86]],
    { profile: 'even', wing: 'membrane', ears: 1, wingSpan: [3.5, 5], night: true, call: ['chirp'], suffix: ['Bat', 'Nightwing', 'Flittermouse', 'Dusker'] });
  fam('bird', 'Vertebroida', 'Avians', 'flyer', ['small', 'meso', 'scav', 'apex'], [1.8, 3.0],
    [[2, 3], [1.0, 1.2], [1, 1], [0.9, 1.3], [1, 2], [2.2, 2.8], [66, 94]],
    { profile: 'neck', beak: true, wing: 'feather', crest: 0.4, tailStyle: 'fan', wingSpan: [4, 5.5], call: ['screech', 'whistle'], suffix: ['Kite', 'Hawk', 'Gull', 'Swift'], suffixBy: { scav: ['Buzzard', 'Vulture', 'Croaker'], apex: ['Roc', 'Thunderbird', 'Eagle'] } });
  fam('serpent', 'Vertebroida', 'Serpents', 'slither', ['small', 'meso', 'apex'], [1.8, 3.2],
    [[9, 13], [0.75, 0.9], [0, 0], [0, 0], [0, 0], [1.2, 1.8], [36, 54]],
    { profile: 'worm2', fangs: 0.6, frill: 0.35, swim: 1, call: ['hiss'], suffix: ['Viper', 'Coil', 'Lasher', 'Adder'], suffixBy: { apex: ['Constrictor', 'Wyrm', 'Leviathan'] } });
  // ---- Mollusca & Annelida (soft bodies)
  fam('worm', 'Annelida', 'Burrowworms', 'slither', ['grazer'], [1.2, 2.4],
    [[7, 10], [0.7, 0.85], [0, 0], [0, 0], [0, 0], [1, 1.4], [26, 40]],
    { profile: 'worm', eyes: [0, 1], call: ['click'], suffix: ['Worm', 'Grub', 'Loamcrawl', 'Wriggler'] });
  fam('snail', 'Mollusca', 'Gastropods', 'slither', ['grazer'], [1.4, 2.6],
    [[4, 5], [0.8, 0.9], [0, 0], [0, 0], [0, 0], [1, 1.2], [18, 30]],
    { profile: 'worm', spiral: true, stalkEyes: true, defense: 'shell', call: ['click'], suffix: ['Snail', 'Whelk', 'Slug', 'Coilshell'] });
  // ---- Aquatics
  fam('fish', 'Ichthyida', 'Finfish', 'swimmer', ['grazer', 'small', 'meso'], [1.4, 3.0],
    [[4, 6], [0.9, 1.15], [0, 0], [0, 0], [1, 2], [1, 1.5], [50, 78]],
    { profile: 'fish', dorsal: 0.5, call: ['click', 'warble'], suffix: ['Finling', 'Gulper', 'Minnow', 'Snapper'] });
  fam('eel', 'Ichthyida', 'Anguillids', 'swimmer', ['meso', 'apex'], [1.8, 3.0],
    [[8, 12], [0.8, 0.95], [0, 0], [0, 0], [1, 2], [1, 1.5], [52, 76]],
    { profile: 'worm2', jaw: 'short', teeth: true, call: ['hiss'], suffix: ['Eel', 'Lamprey', 'Ribbonjaw'], suffixBy: { apex: ['Gulpeel', 'Seawyrm', 'Leviathan'] } });
  fam('ray', 'Ichthyida', 'Batoids', 'swimmer', ['grazer', 'meso'], [2.4, 4.0],
    [[3, 3], [0.9, 1.0], [0, 0], [0, 0], [4, 6], [1, 1.4], [44, 64]],
    { profile: 'flat', wingFins: true, tailStyle: 'thin', call: ['warble'], suffix: ['Ray', 'Skate', 'Glider', 'Mantle'] });
  fam('jelly', 'Cnidaria', 'Medusoids', 'swimmer', ['grazer', 'small'], [1.6, 3.0],
    [[1, 2], [0.8, 0.9], [0, 0], [0, 0], [0, 0], [0.8, 1.2], [26, 40]],
    { profile: 'bell', tentacles: [5, 8], eyes: [0, 0], defense: 'poison', glowChance: 0.7, call: ['warble'], suffix: ['Jelly', 'Bell', 'Drifter', 'Medusa'] });
  fam('shark', 'Ichthyida', 'Selachians', 'swimmer', ['meso', 'apex'], [3.4, 4.4],
    [[5, 6], [1.0, 1.15], [0, 0], [0, 0], [2, 3], [1.2, 1.6], [60, 86]],
    { profile: 'fish', jaw: 'big', teeth: true, dorsal: 1, call: ['roar'], suffix: ['Shark', 'Ripfin', 'Hammer'], suffixBy: { apex: ['Greymaw', 'Megamaw', 'Shark'] } });
  fam('squid', 'Cephalopoda', 'Cephalopods', 'swimmer', ['small', 'meso', 'apex'], [2.4, 3.6],
    [[3, 4], [0.9, 1.0], [0, 0], [0, 0], [0, 0], [1, 1.4], [48, 72]],
    { profile: 'squid', tentacles: [6, 9], eyeBig: true, call: ['click', 'hiss'], suffix: ['Squid', 'Inkling', 'Octarm'], suffixBy: { apex: ['Kraken', 'Leviathan', 'Octarm'] } });
  WM.FAMILIES = F;

  const PREFIX = {
    depths: ['Glass', 'Tide', 'Brine', 'Deep', 'Pearl', 'Silt'],
    wetlands: ['Bog', 'Moss', 'Reed', 'Mire', 'Puddle', 'Fen'],
    thornwood: ['Thorn', 'Bark', 'Bramble', 'Canopy', 'Briar', 'Sap'],
    fungal: ['Spore', 'Mycel', 'Gill', 'Puff', 'Hollow', 'Cap'],
    foundry: ['Rust', 'Rivet', 'Scrap', 'Soot', 'Bolt', 'Slag'],
    ashen: ['Ash', 'Dune', 'Cinder', 'Bone', 'Dust', 'Ember'],
  };
  const TRAIT_PREFIX = { glow: ['Lantern', 'Glim', 'Lumen'], spikes: ['Spine', 'Quill', 'Barb'], shell: ['Shell', 'Plate', 'Husk'],
    poison: ['Blister', 'Venom', 'Gall'], camo: ['Shade', 'Murk', 'Veil'], apex: ['Dread', 'Grand', 'Gaunt', 'Hook', 'Maw', 'Elder'], scav: ['Carrion', 'Grave', 'Pick'],
    giant: ['Great', 'Mammoth', 'Titan', 'Old'], tiny: ['Pip', 'Wee', 'Mote', 'Dot'] };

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

  // Roles: trophic tier, how a family's base size is scaled, the size limits and base population.
  const ROLE_INFO = {
    grazer: { tier: 1, label: 'Grazer', mul: 1.0, lim: [1.0, 8.5], pop: 15 },
    small: { tier: 1, label: 'Forager', mul: 0.8, lim: [0.9, 3.0], pop: 10 },
    meso: { tier: 2, label: 'Hunter', mul: 1.2, lim: [2.4, 6.0], pop: 6 },
    apex: { tier: 3, label: 'Apex predator', mul: 2.0, lim: [5.5, 11], pop: 3 },
    scav: { tier: 2, label: 'Scavenger', mul: 1.15, lim: [2.0, 6.0], pop: 6 },
  };
  WM.sizeLabel = (s) => (s < 1.6 ? 'Tiny' : s < 2.5 ? 'Small' : s < 3.6 ? 'Medium' : s < 5 ? 'Large' : s < 7.5 ? 'Huge' : 'Giant');

  // Families allowed per biome per role. The third grazer of each biome is "big" (megafauna or a big swimmer).
  const FAMILY_TABLE = {
    depths: { grazer: ['fish', 'jelly', 'ray'], big: ['ray', 'fish'], small: ['fish', 'jelly', 'squid'], meso: ['eel', 'fish', 'squid', 'ray', 'shark'] },
    wetlands: { grazer: ['frog', 'snail', 'worm', 'rodent', 'beetle', 'lizard'], big: ['ungulate', 'longneck'], small: ['frog', 'moth', 'dragonfly', 'lizard', 'rodent'], meso: ['serpent', 'croc', 'hound', 'runner'] },
    thornwood: { grazer: ['ape', 'beetle', 'moth', 'snail', 'lizard'], big: ['longneck', 'ape', 'ungulate'], small: ['ape', 'moth', 'lizard', 'spider', 'bat'], meso: ['cat', 'spider', 'serpent', 'ape', 'mantis'] },
    fungal: { grazer: ['worm', 'snail', 'beetle', 'centipede', 'rodent'], big: ['beetle', 'centipede'], small: ['spider', 'moth', 'bat', 'frog'], meso: ['centipede', 'spider', 'mantis'] },
    foundry: { grazer: ['crab', 'worm', 'beetle', 'rodent', 'snail'], big: ['crab', 'beetle', 'ungulate'], small: ['bat', 'crab', 'rodent', 'dragonfly'], meso: ['hound', 'mantis', 'serpent', 'croc'] },
    ashen: { grazer: ['lizard', 'rodent', 'beetle', 'runner'], big: ['ungulate', 'longneck'], small: ['lizard', 'rodent', 'dragonfly', 'spider'], meso: ['runner', 'hound', 'cat', 'mantis'] },
  };
  const APEX_WATER = ['shark', 'squid', 'eel'];
  const APEX_LAND = ['rex', 'croc', 'cat', 'spider', 'centipede', 'serpent', 'mantis', 'bird'];
  const SCAV = ['bird', 'beetle', 'hound', 'crab', 'bat', 'moth'];

  const r2 = (rng, a) => rng.range(a[0], a[1]);
  const chance = (rng, p) => p !== undefined && rng.chance(p === true ? 1 : p);

  function makeSpecies(rng, id, role, famKey, biomes, used, big) {
    const Fm = F[famKey], P = PLANS[Fm.plan], R = ROLE_INFO[role];
    const home = WM.BIOMES[biomes[0]];
    // apex predators get their own band (big families grow biggest); everyone else scales the family size
    const size = role === 'apex' ? U.clamp(rng.range(6.2, 8.6) + (Fm.size[1] >= 3.4 ? rng.range(0.5, 2) : 0), R.lim[0], R.lim[1])
      : U.clamp(r2(rng, Fm.size) * R.mul * (big ? rng.range(1.15, 1.4) : 1) * rng.range(0.9, 1.12), R.lim[0], R.lim[1]);
    const sp = { id, role, plan: Fm.plan, family: famKey, familyName: Fm.label, order: Fm.order, tier: R.tier, roleLabel: R.label, biomes: biomes.slice(), size };
    sp.profile = Fm.profile || 'even';
    sp.segs = rng.int(Fm.segs[0], Fm.segs[1]) + (role === 'apex' && (Fm.plan === 'slither' || famKey === 'centipede') ? 2 : 0);
    sp.segLen = size * r2(rng, Fm.segLen);
    sp.legPairs = rng.int(Fm.legs[0], Fm.legs[1]);
    sp.legLen = size * r2(rng, Fm.legLen);
    sp.tailSegs = rng.int(Fm.tail[0], Fm.tail[1]);
    sp.tailStyle = Fm.tailStyle || 'taper';
    sp.legStyle = Fm.legStyle || P.legStyle;
    sp.legThick = Fm.legThick ? 1.6 : Fm.legThin ? 0.7 : 1;
    sp.fly = !!P.fly;
    sp.aquatic = !!P.aquatic;
    sp.swim = sp.aquatic ? 2 : (Fm.swim || Fm.plan === 'slither' || rng.chance(0.25)) ? 1 : 0;
    sp.climb = Fm.climb !== undefined ? Fm.climb : P.climb || rng.chance(0.12);
    sp.wall = rng.chance(Fm.wall !== undefined ? Fm.wall : P.wall);
    // big bodies jump a little less; apex hunters are quicker
    sp.jump = r2(rng, Fm.jump) * (role === 'apex' ? 1.05 : 1) * (size > 6 ? 0.85 : 1);
    sp.speed = r2(rng, Fm.speed) * (role === 'apex' ? 1.12 : role === 'meso' ? 1.06 : 1) * (size < 1.6 ? 0.9 : 1);
    sp.wing = sp.fly ? (Fm.wing || 'membrane') : null;
    sp.wingSpan = sp.fly ? size * r2(rng, Fm.wingSpan || [3, 5]) : 0;
    sp.finSize = sp.aquatic ? size * rng.range(0.8, 1.6) : 0;

    // diet
    if (role === 'grazer') sp.diet = 'plant';
    else if (role === 'small') sp.diet = rng.chance(0.6) ? 'insect' : 'omni';
    else if (role === 'scav') sp.diet = 'scav';
    else sp.diet = 'meat';

    // defence & behaviour
    if (Fm.defense && R.tier === 1) sp.defense = Fm.defense;
    else if (R.tier === 1) sp.defense = rng.weighted({ flee: 4, spikes: 1.4, shell: Fm.shellChance ? 3 : 1, camo: 1.5, poison: 1, mob: 0.8 });
    else sp.defense = role === 'scav' ? rng.weighted({ flee: 3, spikes: 1 }) : 'fight';
    if (sp.aquatic && sp.defense === 'mob') sp.defense = 'flee';
    if (size > 5 && R.tier === 1 && sp.defense === 'camo') sp.defense = 'mob'; // giants do not hide
    sp.activity = Fm.night && rng.chance(0.8) ? 'night' : rng.weighted(role === 'apex' ? { day: 1, night: 1.4, dusk: 1 } : { day: 3, night: 1.4, dusk: 1.2 });
    sp.social = Fm.social && R.tier >= 2 ? Fm.social : R.tier === 1 ? rng.weighted(size > 4.5 ? { flock: 4, pair: 1 } : { flock: 4, pair: 3, solo: 2 })
      : role === 'meso' ? rng.weighted({ pack: 1.4, pair: 1, solo: 2 }) : role === 'scav' ? rng.weighted({ flock: 1, solo: 2 }) : 'solo';
    if (sp.defense === 'mob') sp.social = 'flock';
    sp.glow = rng.chance(Fm.glowChance || (sp.activity === 'night' ? 0.4 : 0.06)) || ((home.key === 'fungal' || home.key === 'depths') && rng.chance(0.3));

    // anatomy: the family's own parts, then mutations
    sp.claws = Fm.claws || null;
    sp.jaw = Fm.jaw || null;
    sp.teeth = !!Fm.teeth || (sp.jaw && R.tier >= 2);
    sp.fangs = chance(rng, Fm.fangs) || (role === 'apex' && famKey === 'cat');
    sp.beak = !!Fm.beak;
    sp.ears = chance(rng, Fm.ears);
    sp.arms = !!Fm.arms;
    sp.tentacles = Fm.tentacles ? rng.int(Fm.tentacles[0], Fm.tentacles[1]) : 0;
    sp.dorsal = chance(rng, Fm.dorsal);
    sp.sail = chance(rng, Fm.sail);
    sp.crest = chance(rng, Fm.crest);
    sp.spiral = !!Fm.spiral;
    sp.antlers = chance(rng, Fm.antlers);
    sp.wingFins = !!Fm.wingFins;
    sp.stalkEyes = !!Fm.stalkEyes;
    sp.horns = sp.antlers ? 0 : chance(rng, Fm.hornBig) ? 3 : rng.chance(Fm.hornChance !== undefined ? Fm.hornChance : R.tier >= 2 ? 0.35 : 0.15) ? rng.int(1, 2) : 0;
    sp.spikes = sp.defense === 'spikes' || chance(rng, Fm.spikesChance) || (R.tier >= 2 && rng.chance(0.15));
    sp.shell = sp.defense === 'shell' || (chance(rng, Fm.shellChance) && R.tier === 1 && rng.chance(0.4));
    if (sp.shell && sp.defense === 'flee') sp.defense = 'shell';
    sp.eyes = Fm.eyes ? rng.int(Fm.eyes[0], Fm.eyes[1]) : rng.weighted({ 1: 6, 2: 2, 3: 1 }) | 0;
    if (Fm.eyes === undefined && rng.chance(0.06)) sp.eyes = 4; // a mutant with a row of eyes
    sp.eyeSize = Fm.eyeBig || rng.chance(0.25) || sp.activity === 'night' ? 2 : 1;
    sp.antennae = chance(rng, Fm.antennae);
    sp.mandibles = chance(rng, Fm.mandibles) && sp.diet !== 'plant';
    sp.frill = chance(rng, Fm.frill) || rng.chance(0.06);
    sp.whiskers = (sp.aquatic && !sp.tentacles && rng.chance(0.4)) || (famKey === 'rodent' || famKey === 'cat') && rng.chance(0.6);

    // colours: flat, biome-tinted; poison = warning colours, camo = matches the land
    const hue = home.hue + rng.range(-60, 60);
    let body = U.hsl(hue, rng.range(0.22, 0.55), rng.range(0.3, 0.56));
    let accent = U.hsl(hue + rng.range(120, 220), rng.range(0.45, 0.8), rng.range(0.5, 0.68));
    if (sp.defense === 'poison') { body = U.hsl(rng.pick([0, 45, 280, 90, 190]), 0.75, 0.5); accent = U.hsl(rng.pick([55, 0, 180]), 0.9, 0.55); }
    if (sp.defense === 'camo') { body = U.mix(home.pal.top, home.pal.rock, rng.range(0.2, 0.6)); accent = U.shade(body, 0.2); }
    if (R.tier >= 2 && rng.chance(0.4)) body = U.hsl(rng.pick([0, 350, 20, 200, 260, 30]), rng.range(0.3, 0.6), rng.range(0.3, 0.48));
    if (famKey === 'jelly') body = U.hsl(rng.pick([190, 300, 160, 40]), 0.5, 0.62);
    sp.colors = { body, accent, belly: U.mix(body, '#f2ead0', rng.range(0.3, 0.6)), eye: rng.pick(['#f4f0d8', '#ffe066', '#ff6a5a', '#9cf0ff', '#ffffff']),
      glow: sp.glow ? U.hsl(rng.pick([170, 90, 300, 45, 200]), 0.9, 0.65) : null, beak: rng.pick(['#e8c060', '#d8a050', '#c8c0b0', '#303030']) };
    sp.pattern = rng.weighted({ plain: 2, spots: 2, stripes: 2, bands: 1.5 });

    // stats (big bodies are tough and hit hard, tiny ones are frail)
    sp.hp = Math.round(3 + size * 2.4 + (sp.shell ? 4 : 0) + (size > 6 ? size * 1.2 : 0));
    sp.bite = +(sp.diet === 'plant' ? 0.4 + size * 0.15 : sp.diet === 'insect' ? 0.6 + size * 0.2 : 0.8 + size * 0.55).toFixed(2);
    sp.sight = Math.round(110 + size * 14 + (sp.eyeSize > 1 ? 30 : 0));
    sp.hunger = (0.7 + size * 0.06) / (WM.BIO_DAY * 0.7);
    sp.lifespan = WM.BIO_DAY * rng.range(5, 8) * (role === 'apex' || size > 5 ? 1.4 : size < 1.6 ? 0.8 : 1);
    sp.mature = WM.BIO_DAY * rng.range(0.9, 1.4) * (size > 5 ? 1.3 : 1);
    sp.litter = role === 'grazer' ? (size > 4.5 ? [1, 1] : size < 1.8 ? [3, 5] : [2, 4]) : role === 'small' ? [2, 3] : role === 'apex' ? [1, 1] : [1, 2];
    sp.breedCd = WM.BIO_DAY * (role === 'apex' ? rng.range(1.2, 1.6) : role === 'meso' ? rng.range(0.8, 1.1) : size > 4.5 ? rng.range(0.9, 1.2) : rng.range(0.5, 0.8));
    // populations: many small things, few giants
    sp.basePop = Math.max(2, Math.round((R.pop + rng.int(-2, 2)) * (R.tier === 1 ? U.clamp(Math.pow(2.6 / size, 0.8), 0.3, 1.5) : 1)));
    sp.callPitch = U.clamp(1600 / (size + 1), 90, 900) * rng.range(0.8, 1.25);
    sp.callShape = rng.pick(Fm.call || ['chirp', 'trill', 'hoot', 'croak', 'whistle']);

    // name
    let name, tries = 0;
    do {
      let pre = rng.pick(PREFIX[home.key]);
      if (role === 'apex' && rng.chance(0.6)) pre = rng.pick(TRAIT_PREFIX.apex);
      else if (role === 'scav' && rng.chance(0.5)) pre = rng.pick(TRAIT_PREFIX.scav);
      else if (size > 5.5 && rng.chance(0.5)) pre = rng.pick(TRAIT_PREFIX.giant);
      else if (size < 1.4 && rng.chance(0.5)) pre = rng.pick(TRAIT_PREFIX.tiny);
      else if (sp.glow && rng.chance(0.4)) pre = rng.pick(TRAIT_PREFIX.glow);
      else if (TRAIT_PREFIX[sp.defense] && rng.chance(0.4)) pre = rng.pick(TRAIT_PREFIX[sp.defense]);
      name = pre + ' ' + rng.pick((Fm.suffixBy && Fm.suffixBy[role]) || Fm.suffix);
    } while (used.has(name) && ++tries < 40);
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
    if (!pred.aquatic && !pred.fly && prey.aquatic) return pred.swim > 0 && prey.size < pred.size * 0.6;
    if (prey.fly && !pred.fly && pred.plan !== 'brachiator' && pred.plan !== 'hopper' && pred.role !== 'apex' && pred.family !== 'spider') return false;
    if (prey.defense === 'poison' && pred.role !== 'apex') return false;
    const ratio = prey.size / pred.size;
    if (pred.diet === 'omni') return ratio < 0.7 && prey.tier === 1;
    // apex predators take anything up to a bit bigger than themselves (the megafauna); packs gang up on big prey
    if (pred.role === 'apex') return ratio < 1.3 && prey.role !== 'apex';
    return ratio < (pred.social === 'pack' ? 1.25 : 0.9) && prey.tier < pred.tier;
  }

  function generateSpecies(seed) {
    const rng = WM.RNG(seed ^ 0x51ed270b);
    const list = [], used = new Set();
    let id = 0;
    for (let b = 0; b < WM.BIOMES.length; b++) {
      const key = WM.BIOMES[b].key, tab = FAMILY_TABLE[key];
      const neighbor = b === 0 ? 1 : b === WM.BIOMES.length - 1 ? b - 1 : b + rng.sign();
      // two grazers of different families, one big grazer, a forager and a hunter (all different families)
      const taken = new Set();
      const pickFam = (arr) => { const free = arr.filter((f) => !taken.has(f)); const f = rng.pick(free.length ? free : arr); taken.add(f); return f; };
      const g1 = pickFam(tab.grazer), g2 = pickFam(tab.grazer), gb = pickFam(tab.big);
      list.push(makeSpecies(rng, id++, 'grazer', g1, [b], used));
      list.push(makeSpecies(rng, id++, 'grazer', g2, rng.chance(0.4) && F[g2].plan !== 'swimmer' ? [b, neighbor] : [b], used));
      list.push(makeSpecies(rng, id++, 'grazer', gb, F[gb].plan !== 'swimmer' && rng.chance(0.5) ? [b, neighbor] : [b], used, true));
      list.push(makeSpecies(rng, id++, 'small', pickFam(tab.small), [b], used));
      list.push(makeSpecies(rng, id++, 'meso', pickFam(tab.meso), [b], used));
    }
    // apex predators straddle two neighbouring biomes; one lives in the water; no two of the same family
    const apexTaken = new Set();
    const apexFam = (arr) => { const f = rng.pick(arr.filter((x) => !apexTaken.has(x))); apexTaken.add(f); return f; };
    list.push(makeSpecies(rng, id++, 'apex', apexFam(APEX_WATER), [0, 1], used));
    list.push(makeSpecies(rng, id++, 'apex', apexFam(APEX_LAND), [1, 2], used));
    list.push(makeSpecies(rng, id++, 'apex', apexFam(APEX_LAND.filter((f) => f !== 'croc')), [3, 2], used));
    list.push(makeSpecies(rng, id++, 'apex', apexFam(APEX_LAND), [4, 5], used));
    // scavengers roam widely
    const s1 = rng.pick(['bird', 'bat', 'moth']);
    list.push(makeSpecies(rng, id++, 'scav', s1, [1, 2, 0], used));
    list.push(makeSpecies(rng, id++, 'scav', rng.pick(SCAV.filter((f) => f !== s1)), [3, 4, 5], used));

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
    // nothing may be untouchable: a giant grazer with no hunter becomes prey of the biggest predator of its range
    for (const q of list) {
      if (q.tier !== 1 || q.defense === 'poison' || list.some((p) => p.preySet.has(q.id))) continue;
      const hunters = list.filter((p) => (p.role === 'apex' || p.role === 'meso') && p.diet !== 'plant' && p.biomes.some((b) => q.biomes.indexOf(b) >= 0) && !(p.aquatic && q.swim === 0) && !(q.aquatic && !p.aquatic && !p.swim));
      if (!hunters.length) continue;
      const h = hunters.sort((a, b) => b.size - a.size)[0];
      h.prey.push(q.id); h.preySet.add(q.id); h.diet = h.diet === 'omni' ? 'omni' : 'meat';
      h.eats.meat = true;
    }
    for (const q of list) q.predators = list.filter((p) => p.preySet.has(q.id)).map((p) => p.id);
    return list;
  }

  WM.PLANS = PLANS;
  WM.generateSpecies = generateSpecies;
  WM.canEat = canEat;
  WM.DIET_LABEL = { plant: 'Herbivore', insect: 'Insectivore', omni: 'Omnivore', meat: 'Carnivore', scav: 'Scavenger' };
})(globalThis.WM = globalThis.WM || {});
