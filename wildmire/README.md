# Wildmire — Mutant Ecosystems

An open-world 2D pixel-art platformer about living, mutant ecosystems. A seeded world of six biomes is populated by about 260 animals of 36 procedurally generated species from up to 29 animal families in seven orders. Each one has a procedural, physics-driven body. They hunt, flee, defend themselves, eat, sleep in dens and breed, whether or not you are there. You pick **any** creature in the food chain and live as it. You are not special: you are one more animal in the web.

Open `index.html` in a browser. It needs no build step and also works from `file://`.

## How to play

1. On the title screen, keep the world seed or roll a new one, then choose **New world**.
2. The species picker lists every species in that world, sorted by role: grazers, foragers, hunters, apex predators and scavengers. Each entry shows its animated body, size class, family and order, diet, prey, predators, biome, activity and defence.
3. Survive by eating, avoiding what eats you and sleeping through the dangerous part of the cycle, ideally in a den. Breed with an adult of your own kind; your offspring follow you.
4. When you die, you can be reborn as one of your offspring (heir), start again as a newborn of the same species, choose another species, or just watch the world go on without you.

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move / climb / swim / fly | Arrows or WASD | Floating stick (left half) |
| Jump (hold for higher); in the air, fly if winged | Space / Z | Jump button |
| Drop through a platform | Down + Jump | Stick down + Jump |
| Crawl through a pipe | Down at a pipe mouth | Hold the stick down at a pipe mouth |
| Bite / attack | J / X | Bite button |
| Eat (plant, corpse or prey you killed) | K / C | Eat button |
| Species special | L / V | Special button |
| Call (rally your kind, attract a mate) | Q | Call button |
| Sleep (60× time until you wake; safe in a den) | E | Rest button |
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
- dens for both land and water creatures. No den is ever sealed inside a cave pocket, and each animal only starts or sleeps in dens it can climb or jump out of.

Food plants regrow after being eaten: algae, plankton, bulbs, berries, reed seeds, insect swarms, pods, fungi, lichen and ash roots.

A full cycle always lasts 24 minutes: **12 minutes of daylight** (dawn → day → dusk) and **12 minutes of night**. Storms roll in from time to time. Diurnal, nocturnal and crepuscular species wake and sleep at different times. Hunger, growth and breeding run on their own 12-minute "metabolic day", so the ecosystem stays lively during the long days.

When you sleep, time runs **60× faster** until your waking time (a 12-minute night passes in about 12 seconds). Sleeping in a den is safe and saves the game. You can also sleep in the open, but anything that attacks you wakes you up. If you are exhausted outside your resting time, you take a short nap instead.

Rain, ash and other weather use pooled particles with a cached rain floor and batched drawing. The number of drops adapts to the frame rate, with a lower cap on phones, so storms no longer slow the game down. Lighting dims in caves and at night, and glowing creatures and plants light the dark.

## Systems

- **Species and genomes** (`js/genome.js`):
  - A taxonomy of 29 families in seven orders: Chitinida (beetles, spiders, centipedes, mantises, moths, dragonflies, crabs), Vertebroida (ungulates, longnecks, hounds, cats, tyrants, runners, lizards, crocodilians, frogs, rodents, apes, bats, birds, serpents), Annelida (worms), Mollusca (snails), Ichthyida (fish, eels, rays, sharks), Cnidaria (jellies) and Cephalopoda (squids).
  - Each family has its own skeleton (body profile, neck, tail style, leg style, wings) and anatomy: pincers, scythe arms, jaws with teeth and fangs, beaks, ears, antlers, crests, sails, dorsal fins, spiral shells, stalk eyes, tentacles and ray wings.
  - Sizes range from tiny foragers to giant grazers and apex predators (Tiny → Giant). Each world has four apex predators from different families, sized to take large prey.
  - Body plans (locomotion): crawler, slither, hopper, strider, brachiator, flyer and swimmer.
  - Each species gets mutated traits: size, segments, legs, colours, eyes, horns, spikes, shell and glow.
  - Each has a diet, activity, sociality and defence.
  - The food web has tiers (grazers → mesopredators → apex, plus scavengers). Every consumer is guaranteed prey, and every grazer that is not poisonous has a predator.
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
  - The world is kept roomy: about 260 creatures at the start, each spawning at the least crowded of several dens. Giant species roam in small, loose herds, and no births happen in already crowded spots.
  - Ruins are cramped and full of ladders and cables, so big creatures (Huge and Giant) and creatures that cannot climb never spawn or sleep there.
  - The simulation runs across the whole world, with or without the player.
- **Audio** (`js/audio.js`, `js/audio-manifest.js`, `audio/`): the same approach as Ring of Beakers and Água-Tinta.
  - Music and ambience are pre-recorded MP3 loops instead of live synthesis, so nothing stutters while the game runs.
  - There are 18 themes: title, one day and one night theme per biome, plus cave, ruin, underwater, den and storm. Four ambience loops cover wind, rain, water and cave drips.
  - Tracks loop seamlessly between measured loop points and crossfade when the scene changes. Only the playing tracks stay decoded.
  - Music plays through Web Audio, with `<audio>` elements as a fallback when the page is opened from `file://`.
  - Sound effects and creature calls are short synthesised one-shots with a voice limit. Calls are shaped by each species' size and family.
  - A danger heartbeat plays when you are hunted.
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
js/audio.js       music/ambience player, sound effects, creature calls
js/audio-manifest.js  generated list of audio files and loop points
audio/            recorded music and ambience loops (MP3)
tools/audio-render/   offline renderer that records the music and ambience
js/render.js      camera, tiles, parallax, water, particles, lighting
js/input.js       keyboard and touch input
js/ui.js          menus, HUD, journal, map
js/main.js        game loop and player actions
tests/run.js      headless tests
```

## Re-recording the audio

The music is composed in code (`tools/audio-render/synth-music.js`) and recorded offline in headless Chromium. Recording needs Node, Playwright and ffmpeg:

```
node wildmire/tools/audio-render/render.js           # every track
node wildmire/tools/audio-render/render.js wetlands  # only matching tracks
```

It writes the MP3s to `audio/` and regenerates `js/audio-manifest.js` with the loop points.

## Tests

```
node tests/run.js            # default run
CYCLES=2 node tests/run.js   # shorter ecosystem run (a cycle here is one 12-minute metabolic day)
```

The tests run headless in Node and check:

- RNG and world determinism;
- food plants and dens in every biome;
- that a walking creature can reach every biome from the wetlands;
- that no den is sealed off, every land species has dens it can leave, and big or non-climbing species get no dens in ruins;
- the species and food web (deterministic, unique names, every carnivore has prey, grazers and hunters in every biome, many families and orders, a wide size range, apex predators from different families);
- the 12 + 12 minute day/night cycle;
- a headless ecosystem run: population stays bounded, predation, reproduction and sleep happen, few extinctions, caps respected.

## Android APK

`wildmire/android/` wraps the game in a fullscreen landscape WebView. Build with `ANDROID_HOME=/path/to/sdk wildmire/android/build.sh` (needs JDK 17+, platform 34, build-tools 35.0.0). The APK is signed with a debug key.
