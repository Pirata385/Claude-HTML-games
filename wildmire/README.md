# Wildmire — Mutant Ecosystems

An open-world 2D pixel-art platformer about living, mutant ecosystems. A seeded world of six biomes is populated by 30 procedurally generated species. Each one has a procedural, physics-driven body. They hunt, flee, defend themselves, eat, sleep in dens and breed, whether or not you are there. You pick **any** creature in the food chain and live as it. You are not special: you are one more animal in the web.

Open `index.html` in a browser. It needs no build step and also works from `file://`.

## How to play

1. On the title screen, keep the world seed or roll a new one, then choose **New world**.
2. The species picker lists every species in that world, sorted by role: grazers, foragers, hunters, apex predators and scavengers. Each entry shows its animated body, diet, prey, predators, biome, activity and defence.
3. Survive by eating, avoiding what eats you and sleeping through the dangerous part of the cycle in a den. Breed with an adult of your own kind; your offspring follow you.
4. When you die, you can be reborn as one of your offspring (heir), start again as a newborn of the same species, choose another species, or just watch the world go on without you.

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move / climb / swim / fly | Arrows or WASD | Floating stick (left half) |
| Jump (hold for higher); in the air, fly if winged | Space / Z | Jump button |
| Drop through a platform | Down + Jump | Stick down + Jump |
| Bite / attack | J / X | Bite button |
| Eat (plant, corpse or prey you killed) | K / C | Eat button |
| Species special | L / V | Special button |
| Call (rally your kind, attract a mate) | Q | Call button |
| Sleep (in a den: skip to your waking time and save) | E | Sleep button |
| Run | Shift | Push the stick far |
| Map | M | Map button |
| Journal / bestiary | Tab / B | Journal button |
| Pause | Esc / P | Pause button |

Each species has one special ability, decided by its defence and body plan:

- **Poison spit**
- **Curl into spikes** (hold)
- **Shell** (hold)
- **Camouflage** (hold)
- **Mob rally**
- **Pounce**
- **Glow burst**
- **Dash**

On phones, play in landscape. The game asks you to rotate if you hold the phone upright. The **Fullscreen** button on the title screen, in the pause menu and in Settings switches fullscreen on and off. Where the browser allows it, it also locks the screen to landscape.

The touch layout keeps the four action buttons in a 2×2 block in the bottom-right corner. The small menu buttons (pause, map, journal, call, rest) sit in a row along the top. All buttons resize with the screen height, so they never overlap.

## The world

The world is 1920 × 160 tiles of 8 px. It is divided left to right into six biomes, and each has its own palette, flora, weather, parallax layers and music:

| Biome | Character |
| --- | --- |
| Glasswater Depths | Bioluminescent sea caves; swimmers only, algae and plankton. |
| Mossbank Wetlands | Ponds, reeds, berry bushes and insect swarms; rain. |
| Thornwood Canopy | Tall trees, vines and poles; climbers and brachiators. |
| Fungal Hollows | Glowing caves, spores, deep dens. |
| Drowned Foundry | Flooded ruins, ladders, metal platforms and pipe shortcuts. |
| Ashen Flats | Ash wind, spires and hardy lichen. |

The terrain includes:

- caves (carved with noise);
- ruins with basements;
- water placed by flood fill;
- climbable poles, vines and trunks;
- dens for both land and water creatures.

Food plants regrow after being eaten: algae, plankton, bulbs, berries, reed seeds, insect swarms, pods, fungi, lichen and ash roots.

A full **day → dusk → night → dawn** cycle takes 8 minutes, and storms roll in from time to time. Diurnal, nocturnal and crepuscular species wake and sleep at different times. Lighting dims in caves and at night, and glowing creatures and plants light the dark.

## Systems

- **Species and genomes** (`js/genome.js`):
  - Body plans: crawler, slither, hopper, strider, brachiator, flyer and swimmer.
  - Each species gets mutated traits: size, segments, legs, colours, eyes, horns, spikes, shell and glow.
  - Each has a diet, activity, sociality and defence.
  - The food web has tiers (grazers → mesopredators → apex, plus scavengers), and every consumer is guaranteed prey.
  - Offspring inherit with small drift in size and colour.
- **Procedural animation** (`js/body.js`):
  - A follow-the-leader spine that drapes under gravity and collides with tiles.
  - 2-bone IK legs that plan steps and plant their feet on tiles.
  - Flapping wings, fins and tails, blinking eyes, curling and sleep poses.
- **Physics** (`js/physics.js`): one locomotion routine shared by AI and player. It covers tile collision with step-up, one-way platforms, climbing, wall-clinging, swimming and flight.
- **AI** (`js/ai.js`):
  - Utility-style needs: hunger, energy, fear, libido and company.
  - Behaviours: flee, curl, hide, mob, sleep in dens, forage, stalk-and-chase hunting, scavenging, courtship, following the group, exploring and investigating noises.
  - Creatures remember food they could not reach.
- **Ecosystem** (`js/ecosystem.js`):
  - Births, starvation, predation and old age.
  - Corpses that scavengers eat.
  - Population caps per species, and migration when a species gets rare.
  - The simulation runs across the whole world, with or without the player.
- **Audio** (`js/audio.js`):
  - Generative WebAudio music. Each biome has its own mode, tempo and voices, varied for night and storms.
  - Place themes for caves, ruins, underwater and dens.
  - A danger pulse when you are hunted, and crossfades between themes.
  - Synthesised wind, rain and water ambience.
  - Creature calls shaped by each species' size and body.
- **UI** (`js/ui.js`):
  - Species picker with live portraits.
  - HUD showing belly, energy, health and a cycle clock.
  - Map of the areas you have explored.
  - A journal filled by observing who eats whom.
  - Settings for volumes, pixel scale and hints.
  - Autosave to `localStorage`.

## Files

```
index.html        page, styles, overlays, touch controls
js/rng.js         seeded RNG, noise, colour helpers
js/biomes.js      biome and food-plant definitions
js/cycle.js       day/night cycle and storms
js/world.js       world generation and tile queries
js/genome.js      species generation and food web
js/physics.js     collision and locomotion
js/body.js        procedural bodies and pixel drawing
js/ai.js          creature behaviour
js/ecosystem.js   creatures and the simulation
js/audio.js       generative music, ambience and sound effects
js/render.js      camera, tiles, parallax, water, particles, lighting
js/input.js       keyboard and touch input
js/ui.js          menus, HUD, journal, map
js/main.js        game loop and player actions
tests/run.js      headless tests
```

## Tests

```
node tests/run.js            # default run
CYCLES=2 node tests/run.js   # shorter ecosystem run
```

The tests run headless in Node and check:

- RNG and world determinism;
- food plants and dens in every biome;
- that a walking creature can reach every biome from the wetlands;
- the species and food web (deterministic, unique names, every carnivore has prey, grazers and hunters in every biome);
- a headless ecosystem run: population stays bounded, predation, reproduction and sleep happen, few extinctions, caps respected.
