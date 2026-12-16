// items.js — the catalogue of things you can own: tools, feed, gear, hats, lab supplies and loot.
// No DOM. kind: tool (counted), equip (owned once), feed, gear, hat, lab, loot.
(function () {
  'use strict';
  const RB = globalThis.RB;

  const ITEMS = {
    // (plain nets are gone: birds of prey catch birds now. The heavy net is for what they cannot take.)
    bignet: { name: 'Heavy net', kind: 'tool', price: 90, desc: 'For people and for Titan- and Colossalweight birds, which no bird of prey can take. Anything lighter slips through the gaps. A catch uses it up.' },
    shovel: { name: 'Shovel', kind: 'tool', price: 50, uses: 10, desc: 'Good for 10 holes.' },
    seed: { name: 'Seed bag', kind: 'tool', price: 12, desc: 'Scatter to lure birds in close.' },
    collar: { name: 'Fishing collar', kind: 'tool', price: 60, desc: 'A loose ring for a great cormorant\'s neck, so it brings the big fish back instead of swallowing them. Sold at the Fishing Ranch; put it on from the bird\'s Fishing tab.' },
    // the Fishing Ranch's other wares, for fishing from the boat (angling.js: water, scatter, schools)
    bait: { name: 'Fish bait', kind: 'tool', price: 8, desc: 'A handful scattered from the boat: for an hour new schools swim in three times as fast, two more at a time, and one comes at once.' },
    chum: { name: 'Chum bucket', kind: 'tool', price: 30, desc: 'Ground fish tipped over the side: every school in the water grows half as big again, and for an hour so does every one that swims in.' },
    finder: { name: 'Fish finder', kind: 'tool', price: 220, desc: 'An echo sounder for the boat. It never wears out: the big fish (arapaima, catfish, grouper, tuna, swordfish...) turn up twice as often.' },
    detector: { name: 'Metal detector', kind: 'equip', price: 450, desc: 'A silent meter that fills up near buried metal.' },
    launcher: { name: 'Net launcher', kind: 'equip', price: 700, desc: 'Nets fly much further.' },
    lantern: { name: 'Lantern', kind: 'equip', price: 150, desc: 'See further at night.' },
    silverglove: { name: 'Silver glove', kind: 'equip', price: 0, prize: true, desc: 'Old Bira\'s prize, from Old Tibúrcio\'s hands. Every bird of prey flown from it can make as many catches a day as it likes, and none bates off it.' },
    glove: { name: 'Falconer\'s glove', kind: 'equip', price: 350, desc: 'A thick leather gauntlet. With it you can fly a bird of prey from the truck at a wild bird, and it brings it back to you.' },
    goldshovel: { name: 'Golden shovel', kind: 'equip', price: 0, prize: true, desc: 'Dona Zefa\'s prize. Digs ten holes a day, every day, and never wears out.' },

    grain: { name: 'Grain', kind: 'feed', price: 4, desc: 'Plain feed. Fill the feeder or hand it out.' },
    // bought as a sack, it goes into your store as 100 grains
    grainsack: { name: 'Sack of grain', kind: 'feed', price: 350, gives: 'grain', uses: 100, desc: '100 grains in one go: a bit cheaper than loose grain.' },
    worm: { name: 'Worms', kind: 'feed', price: 6, desc: 'A treat. Feeds a bird, and it trusts you a little more (twice a day at most; trust is built by working together).' },
    chili: { name: 'Chili', kind: 'feed', price: 25, desc: 'Next bout: much more aggressive.' },
    tonic: { name: 'Tonic', kind: 'feed', price: 60, desc: 'Restores vigour: a worn-out bird can fight again today, and can train two more times today (once a day). Does not heal wounds.' },
    gromash: { name: 'Gro-Mash', kind: 'feed', price: 45, desc: 'A growing bird ages one day at once.' },
    loveseed: { name: 'Love seeds', kind: 'feed', price: 70, desc: 'Next nesting is much more likely to give an egg.' },
    mushroom: { name: 'Odd mushroom', kind: 'feed', price: 40, desc: 'Scrambles a few genes. Who knows.' },
    isotope: { name: 'Glowing isotope', kind: 'feed', price: 300, desc: 'Scrambles a lot of genes.' },
    elixir: { name: 'Youth elixir', kind: 'feed', price: 1800, desc: 'Takes three days off a bird\'s age.' },
    vigor: { name: 'Tonic of eternal vigor', kind: 'feed', price: 9000, desc: 'Never dies, breeds for ever; no fights once retired. Sandbox: no limits.' },

    spurs: { name: 'Steel spurs', kind: 'gear', price: 350, desc: 'Kicks hit a fifth harder.' },
    helmet: { name: 'Tin helmet', kind: 'gear', price: 300, desc: 'Blows to the head hurt a quarter less.' },
    scarf: { name: 'Lucky scarf', kind: 'gear', price: 200, desc: 'Starts every bout in high spirits.' },
    anklets: { name: 'Training weights', kind: 'gear', price: 250, desc: 'Worn at the dummy, each training session works half again as well (4.5% instead of 3%).' },
    beakcap: { name: 'Steel beak tip', kind: 'gear', price: 320, desc: 'Pecks hit a little harder (+15%).' },
    mail: { name: 'Chain-mail vest', kind: 'gear', price: 380, desc: 'Blows to the body hurt a little less (-15%).' },
    wingwax: { name: 'Wing wax', kind: 'gear', price: 220, desc: 'Wing buffets hit a fifth harder.' },
    horseshoe: { name: 'Lucky horseshoe', kind: 'gear', price: 260, desc: 'Blows that land on the head hit a little harder (+15%).' },
    springs: { name: 'Spring boots', kind: 'gear', price: 280, desc: 'Harder to knock off its feet (-20% stagger).' },
    flask: { name: 'Pocket tonic', kind: 'gear', price: 240, desc: 'Gets its wind back a fifth faster in a bout.' },

    tophat: { name: 'Top hat', kind: 'hat', price: 120, desc: 'Distinguished.' },
    cowboy: { name: 'Cowboy hat', kind: 'hat', price: 90, desc: 'Yee-haw.' },
    party: { name: 'Party hat', kind: 'hat', price: 40, desc: 'Every day is somebody\'s birthday.' },
    bandana: { name: 'Bandana', kind: 'hat', price: 60, desc: 'Means business.' },
    crown: { name: 'Crown', kind: 'hat', price: 900, desc: 'For champions and pretenders.' },
    bucket: { name: 'BFC bucket', kind: 'hat', price: 0, desc: 'A loyalty reward. Worn upside down, with pride.' },
    sombrero: { name: 'Sombrero', kind: 'hat', price: 110, desc: 'Shade for the whole flock.' },
    viking: { name: 'Viking helmet', kind: 'hat', price: 160, desc: 'Horns sold separately. Just kidding, they are included.' },
    propeller: { name: 'Propeller cap', kind: 'hat', price: 75, desc: 'Does not help it fly. It has tried.' },
    flowers: { name: 'Flower crown', kind: 'hat', price: 85, desc: 'Fresh every morning, somehow.' },
    wizard: { name: 'Wizard hat', kind: 'hat', price: 140, desc: 'Stars and a moon. Spells not included.' },
    pirate: { name: 'Pirate hat', kind: 'hat', price: 130, desc: 'Arr.' },
    cone: { name: 'Traffic cone', kind: 'hat', price: 30, desc: 'Found it. Wears it.' },
    fez: { name: 'Fez', kind: 'hat', price: 70, desc: 'With a tassel that never stops swinging.' },
    chef: { name: 'Chef hat', kind: 'hat', price: 0, ach: 'recipe', desc: 'For sending eleven birds to BFC. Questionable taste.' },
    halo: { name: 'Halo', kind: 'hat', price: 0, ach: 'roost', desc: 'For retiring a bird to Sunset Roost.' },
    laurel: { name: 'Laurel wreath', kind: 'hat', price: 0, ach: 'win10', desc: 'For ten wins in the ring.' },
    pith: { name: 'Pith helmet', kind: 'hat', price: 0, ach: 'bones', desc: 'For bringing a bird back from a mysterious bone.' },
    bonnet: { name: 'Baby bonnet', kind: 'hat', price: 0, ach: 'hatch', desc: 'For your first chick.' },

    shades: { name: 'Sunglasses', kind: 'face', price: 60, desc: 'Too cool for the coop.' },
    monocle: { name: 'Monocle', kind: 'face', price: 90, desc: 'Indeed.' },
    specs: { name: 'Round glasses', kind: 'face', price: 55, desc: 'Reads the bet slips very carefully.' },
    roundshades: { name: 'Round mirror shades', kind: 'face', price: 0, desc: 'Shades\'s own: wire frames, mirrored lenses, a reflection of the whole sky.' },
    hearts: { name: 'Heart glasses', kind: 'face', price: 65, desc: 'Sees the world through them.' },
    patch: { name: 'Eye patch', kind: 'face', price: 35, desc: 'Lost the eye in a bet. Or did it?' },
    tache: { name: 'Fake moustache', kind: 'face', price: 40, desc: 'Nobody will recognise it.' },
    nose: { name: 'Clown nose', kind: 'face', price: 25, desc: 'Honk.' },
    goggles: { name: 'Lab goggles', kind: 'face', price: 0, ach: 'inject', desc: 'For injecting your first gene.' },
    mask: { name: 'Burglar mask', kind: 'face', price: 0, ach: 'sweep', desc: 'For netting everyone on the mainland.' },

    bowtie: { name: 'Bow tie', kind: 'neck', price: 45, desc: 'Ready for the gala.' },
    necktie: { name: 'Necktie', kind: 'neck', price: 50, desc: 'Means business. Has a meeting at three.' },
    pearls: { name: 'Pearl necklace', kind: 'neck', price: 220, desc: 'Real pearls. Probably.' },
    cowbell: { name: 'Cowbell', kind: 'neck', price: 35, desc: 'More cowbell.' },
    ruff: { name: 'Ruff collar', kind: 'neck', price: 95, desc: 'Fit for a painting.' },
    goldchain: { name: 'Gold chain', kind: 'neck', price: 0, ach: 'rich', desc: 'For holding $5000 at once.' },
    medal: { name: 'Champion\'s medal', kind: 'neck', price: 0, ach: 'champ', desc: 'For beating Madame Plume at the Grand Ring.' },
    bones: { name: 'Bone necklace', kind: 'neck', price: 0, ach: 'fossil', desc: 'For rebuilding an extinct bird.' },
    binoculars: { name: 'Binoculars', kind: 'neck', price: 0, ach: 'twitcher', desc: 'For meeting fifteen kinds of bird.' },

    cape: { name: 'Hero cape', kind: 'back', price: 150, desc: 'Flaps dramatically, even indoors.' },
    backpack: { name: 'Tiny backpack', kind: 'back', price: 80, desc: 'Snacks for the road.' },
    saddle: { name: 'Tiny saddle', kind: 'back', price: 120, desc: 'For a very small rider.' },
    jetpack: { name: 'Toy jetpack', kind: 'back', price: 260, desc: 'Makes a whooshing noise. That is all it does.' },
    shell: { name: 'Turtle shell', kind: 'back', price: 140, desc: 'A home on its back.' },
    angel: { name: 'Angel wings', kind: 'back', price: 0, ach: 'free', desc: 'For paying off the whole debt.' },

    sneakers: { name: 'Sneakers', kind: 'feet', price: 90, desc: 'Laced up and ready to run.' },
    rainboots: { name: 'Rain boots', kind: 'feet', price: 70, desc: 'For the wetlands.' },
    socks: { name: 'Striped socks', kind: 'feet', price: 30, desc: 'Odd ones, of course.' },
    skates: { name: 'Roller skates', kind: 'feet', price: 180, desc: 'Wheee.' },
    slippers: { name: 'Bunny slippers', kind: 'feet', price: 60, desc: 'Cosy. Very, very cosy.' },
    suedes: { name: 'Suede sneakers', kind: 'feet', price: 0, desc: 'Shades\'s own: beige suede, white soles, laces never tied.' },

    ribbon: { name: 'Tail ribbon', kind: 'tail', price: 25, desc: 'A big bow on the tail.' },
    flag: { name: 'Tiny flag', kind: 'tail', price: 40, desc: 'So everyone knows where it is.' },
    sparkler: { name: 'Sparkler', kind: 'tail', price: 55, desc: 'Fizzes all day.' },
    pompom: { name: 'Pom-pom', kind: 'tail', price: 35, desc: 'A fluffy ball on the behind. Bounces.' },
    streamers: { name: 'Party streamers', kind: 'tail', price: 45, desc: 'Every step is a parade.' },

    // full body: one piece over the whole body, wings, legs and tail (birdart.js draws it); the head stays out
    roastsuit: { name: 'Roast chicken suit', kind: 'body', price: 0, ach: 'vault', desc: 'For finding Project Eternal Crispy. Golden skin, drumstick legs, bare wings. Only the head sticks out.' },

    beaker: { name: 'Empty beaker', kind: 'lab', price: 40, desc: 'Holds one extracted gene.' },
    enzyme: { name: 'Cas enzyme', kind: 'lab', price: 90, desc: 'One CRISPR edit.' },
    fuse: { name: 'Fuse', kind: 'lab', price: 250, desc: 'The lab generator needs three.' },
    bones: { name: 'Mysterious bones', kind: 'lab', price: 40, desc: 'Not old enough to be fossils. Whose were they? The lab can read the DNA left in them, and bring the bird back.' },

    // the catch from the Fishing Ranch's pier (field.js FISH), sold at its market
    sardine: { name: 'Sardine', kind: 'fish', price: 6, desc: 'Small and silver. The ranch buys every one.' },
    mackerel: { name: 'Mackerel', kind: 'fish', price: 14, desc: 'Striped and quick.' },
    squid: { name: 'Squid', kind: 'fish', price: 24, desc: 'Inky. A good diver brings them up.' },
    snapper: { name: 'Red snapper', kind: 'fish', price: 34, desc: 'A big red fish. Only a big bird lands one.' },
    tuna: { name: 'Tuna', kind: 'fish', price: 95, desc: 'A great heavy fish. Only the biggest and best fishers manage one.' },
    oyster: { name: 'Pearl oyster', kind: 'fish', price: 160, desc: 'Brought up from the bottom by a diver. There is a pearl inside.' },
    // the open sea's deeper catches, and the lakes' (angling.js), fished from the boat
    grouper: { name: 'Grouper', kind: 'fish', price: 70, desc: 'A heavy fish from the rocks far down. Only a deep diver finds one.' },
    swordfish: { name: 'Swordfish', kind: 'fish', price: 260, desc: 'Out in deep blue water, and big. Worth a great deal to whoever lands one.' },
    minnow: { name: 'Minnow', kind: 'fish', price: 3, desc: 'A tiny lake fish from the shallows. Bait, mostly.' },
    tilapia: { name: 'Tilapia', kind: 'fish', price: 9, desc: 'A plain lake fish. Good eating.' },
    carp: { name: 'Carp', kind: 'fish', price: 16, desc: 'Fat and golden, from the middle of the lake.' },
    peacockbass: { name: 'Peacock bass', kind: 'fish', price: 42, desc: 'A fierce striped lake fish with an eyespot on its tail. It fights.' },
    catfish: { name: 'Catfish', kind: 'fish', price: 34, desc: 'Whiskered and heavy, from the muddy bottom of the lake.' },
    arapaima: { name: 'Arapaima', kind: 'fish', price: 220, desc: 'A giant of the deep lake, scaled in red. Only the very best fisher brings one up.' },
    cap: { name: 'Bottle cap', kind: 'loot', price: 2, desc: 'Someone collects these.' },
    boot: { name: 'Old boot', kind: 'loot', price: 1, desc: 'Just the one.' },
    shard: { name: 'Pottery shard', kind: 'loot', price: 30, desc: 'Old. Somebody will pay for it.' },
    oldspur: { name: 'Antique spur', kind: 'loot', price: 150, desc: 'From a champion long gone.' },
    idol: { name: 'Gold idol', kind: 'loot', price: 400, desc: 'A small golden rooster.' },
  };
  for (const id of Object.keys(ITEMS)) ITEMS[id].id = id;

  // What each shop sells. Coop and vehicle upgrades are handled by their own shops.
  const STOCK = {
    tools: ['bignet', 'shovel', 'seed', 'lantern', 'detector', 'launcher', 'fuse'],
    mews: ['worm'], // (every bird of prey has its own hood now: its Hunter tab)
    ranch: ['collar', 'bait', 'chum', 'finder'], // the Fishing Ranch (sites.js: its Shop tab)
    feed: ['grain', 'grainsack', 'worm', 'chili', 'tonic', 'gromash', 'loveseed'],
    hatter: ['party', 'bandana', 'cowboy', 'tophat', 'crown', 'sombrero', 'viking', 'propeller', 'flowers', 'wizard', 'pirate', 'fez', 'cone',
      'shades', 'monocle', 'specs', 'hearts', 'patch', 'tache', 'nose', 'bowtie', 'necktie', 'pearls', 'cowbell', 'ruff',
      'cape', 'backpack', 'saddle', 'shell', 'sneakers', 'rainboots', 'socks', 'slippers', 'ribbon', 'flag', 'sparkler', 'pompom', 'streamers',
      'scarf', 'anklets', 'helmet', 'spurs', 'beakcap', 'mail', 'wingwax'],
    market: ['mushroom', 'isotope', 'elixir', 'vigor', 'fuse', 'bignet', 'horseshoe', 'springs', 'flask', 'jetpack', 'skates'],
  };
  // Upgrades: [id, name, levels as prices, description]
  const UPGRADES = {
    engine: { name: 'Tuned engine', prices: [400, 1300], at: 'garage', desc: 'Drive faster.' },
    tires: { name: 'Mud tyres', prices: [600], at: 'garage', desc: 'No slowing in swamp or sand.' },
    coop: { name: 'Coop extension', prices: [250, 800, 2200], at: 'feed', desc: 'Room for more birds.' },
    nest: { name: 'Nest box', prices: [300, 900], at: 'feed', desc: 'One more breeding pair.' },
    incubator: { name: 'Nest heat lamp', prices: [500], at: 'feed', desc: 'Eggs in the nests are ready a day sooner (never under a day).' },
    // the electronic incubator: bought, then three upgrades (state.js: INC_CAP, INC_SPEED)
    eincub: { name: 'Electronic incubator', prices: [650, 900, 1400, 3200], at: 'feed', desc: 'Holds 10 eggs and hatches them 8 times as fast as a nest.',
      descs: ['Hatches any egg 1.5 times as fast as a nest: from your nests, ones your birds find, the lab\'s. Holds 2.', 'Upgrade: holds 4 eggs, 2 times as fast.', 'Upgrade: holds 6 eggs, 4 times as fast.', 'Upgrade: a bigger tray for 10 eggs, 8 times as fast.'] },
    // the falconer's glove: level 1 from the start, four upgrades at the Falconer's Tent (field.js)
    glove: { name: 'Glove upgrade', count: true, prices: [350, 900, 2000, 4500], at: 'mews', desc: 'The best glove there is: every bird of prey makes 22 catches a day (10 from a plain one).',
      descs: ['Level 2: a thicker cuff. Every bird of prey makes 13 catches a day.', 'Level 3: 16 catches a day.', 'Level 4: 19 catches a day.', 'Level 5, the best: 22 catches a day.'] },
    dummy: { name: 'Training dummy', prices: [280], at: 'feed', desc: 'Train a bird once a day.' },
    // The boat comes with the truck (on the mainland's lakes); these are only for sale once the open
    // sea is unlocked (the Grand Ring won and the debt paid). state.js: CABIN, HOLD, BOAT_SPEED.
    boatcabin: { name: 'Fishing cabin', prices: [1500, 3500, 8000], at: 'garage', open: true, desc: 'Room for more fishing birds aboard: 2, then 3, then 6.' },
    boathold: { name: 'Fish hold', prices: [800, 2500, 6000], at: 'garage', open: true, desc: 'A bigger hold for the catch: 100 fish, then 250, then 500.' },
    boatspeed: { name: 'Boat engine', prices: [1200, 2800, 5000], at: 'garage', open: true, desc: 'A faster boat on the water: twice as fast, then a quarter more, then another quarter.' },
  };
  // the truck carries as many creatures as you can catch
  const CAGE = [Infinity, Infinity, Infinity, Infinity], COOP = [6, 10, 16, 24];

  // Fossil sets for the lab's fossil bench: four fragments rebuild one.
  const FOSSILS = { dodo: 'Dodo', terror: 'Terror bird', moa: 'Moa', archaeo: 'Archaeopteryx', raptor: 'Raptor', elephant: 'Elephant bird', trex: 'Tyrannosaurus', haast: 'Haast\'s eagle', auk: 'Great auk', pelagornis: 'Pelagornis', gastornis: 'Gastornis', gallimimus: 'Gallimimus', pteranodon: 'Pteranodon', spino: 'Spinosaurus' };

  // What can be worn, and where. One of each per bird; 'gear' is the fighting kit (one piece).
  const SLOTS = ['hat', 'face', 'neck', 'back', 'feet', 'tail', 'body', 'gear'];
  const SLOT_NAMES = { hat: 'Head', face: 'Face', neck: 'Neck', back: 'Back', feet: 'Feet', tail: 'Tail', body: 'Full body', gear: 'Fighting kit' };
  // Pieces only won through a feat: achievement id -> item
  const UNLOCKS = {};
  for (const id of Object.keys(ITEMS)) if (ITEMS[id].ach) UNLOCKS[ITEMS[id].ach] = id;
  RB.items = { SLOTS, SLOT_NAMES, UNLOCKS, ITEMS, STOCK, UPGRADES, CAGE, COOP, FOSSILS, sellPrice: (id) => Math.max(1, Math.floor(ITEMS[id].price * 0.5)) };
})();
