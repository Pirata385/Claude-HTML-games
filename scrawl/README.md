# Scrawl — The Seven Keys of Heaven

A side-view action and exploration game in fine pixel art. You draw your own creature, part by part, and procedural animation brings the body you drew to life. Powers are generated from mathematics and physics. The world is infinite and breaks pixel by pixel. Seven guardians each hold one of the seven keys of Heaven's Gate; beyond the gate waits a biblically accurate angel.

Plain JavaScript and a 2D canvas, no libraries and no build step. Open `index.html` directly from disk or from the collection's menu.

## How to play

1. **New Game** → pick one of three save slots → the **Creature Workshop** opens.
2. Draw your creature (or pick a preset, or press **Randomize**) and press **Begin**.
3. You wake at the **Altar of Beginnings**. Explore, fight, dig and gather relics, gear and powers.
4. **The Calling**, the compass at the top right, points to the nearest living guardian. Slay each one and take its key.
5. With all seven keys, return to the Altar of Beginnings: a beam of light lifts you into **Heaven**.

When you die you wake at the last altar you rested at. The soul shards you carried stay where you fell; go back for them.

## Controls

| Action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move | A / D | Left stick |
| Jump (hold to fly or glide) | W or Space | A |
| Dive / drop | S | Left stick down |
| Aim | Mouse | Right stick |
| Cast the active power | Left button | RT |
| Melee with your best part (bite, claw, tail) | Right button or F | X |
| Change power | 1–4, Q, mouse wheel | LB / RB |
| Interact (altars, chests, tomes, keys) | E | Y |
| Grimoire (all your powers) | Tab | B |
| Inventory (gear and relics) | I | LT |
| Map | M | Back |
| Codex | C | — |
| Pause | Esc | Start |

In menus the gamepad's D-pad moves between buttons and A presses. On touch screens two floating sticks appear: the left thumb moves (push up to jump) and the right thumb aims and casts. Buttons cover melee, interact, the next power and the menus.

## The Creature Workshop

- Draw every part on a 48×48 grid with pencil, eraser, fill, picker, line and mirror tools, undo and redo, a 32-colour palette and a free colour picker.
- Part types and how each one moves:
  - **Torso** bobs with the steps and leans into speed.
  - **Head** turns toward your aim.
  - **Arm** and **Leg** are two-bone inverse kinematics. Feet plant on uneven ground, and the gait follows the number of legs.
  - **Tail** and **Tentacle** are Verlet chains with a sine sway.
  - **Wing** beats in flight and folds on the ground.
  - **Eye** follows your aim and blinks.
  - **Jaw** opens to bite.
  - **Ornament** is rigid with a little spring.
- Set each part's pivot, drag it onto the body where it should grow, and put it in front or behind. **Mirror pair** makes the limb on the other side.
- Designs export and import as text codes. Altars let you redraw your creature mid-journey.

### Your body is your build

| The body | What it does |
| --- | --- |
| Size (pixel count) | Health and mass; big bodies are slower and jump less |
| Legs | Speed and jump height; four or more cling to walls |
| Arms | Powers leave from the hand; each arm holds a weapon or a shield |
| Wings | Flight that costs stamina; small wings only glide |
| Tail | Steadier against knockback; tail-whip melee |
| Tentacles | Faster swimming; cling to ceilings |
| Heads and eyes | How far you see in the dark |
| Jaw | A bite that tears flesh |

Every blow tears pixels from the part it hits. A part that loses most of its pixels falls off, and you lose what it gave you. Lost parts regrow when you rest at an altar. Foes follow the same rules.

## Powers

Every power combines an **emission**, a **trajectory**, a **payload** and **modifiers**. Its rarity (Common, Rare, Epic, Legendary or Holy) sets its budget.

- **Trajectories:** straight, sine, Archimedean and logarithmic spirals, polar roses, Bernoulli's lemniscate, Lissajous figures, cycloids, ballistic parabolas, boomerangs, double helices, Brownian motion, pursuit curves, Lévy flights, the Lorenz attractor, golden-angle phyllotaxis and branching lightning.
- **Emissions:** single, fan, ring, beam, burst, rain, wave, fractal split, orbitals, mines and summoned constructs.
- **Payloads:** explosions, fire, ice, chain lightning, acid, water, lava, sand, oil, slime, transmutation, resonance (breaks matter by hardness), gravity wells, repulsion, black holes, time dilation, magnetism, teleportation and holy light.

Each power shows its formula, such as `r(θ) = cos(5θ)`. Tomes, chests and guardians grant new ones. At altars, soul shards **reforge** a power (one part rerolled) or **empower** it (a level up).

## The world

- The world is generated from a seed in 64×64 chunks, without end to either side or below.
- Six surface biomes: Ashen Plains, Dead Forest, Bone Desert, Mire, Tundra and Volcanic Ridge.
- Layers going down: Caves, Catacombs, Fungal Grottos, Crystal Depths and Magma, then the Abyss, which grows harder the deeper you go.
- About 40 materials with their own physics:
  - Powders pile, liquids flow and gases rise.
  - Fire spreads, water and lava make obsidian, heat melts ice and glasses sand, and acid eats almost everything.
- The land has relief:
  - mountain ranges with ridged summits;
  - broad valleys and hollows where rain gathers into lakes, frozen over in the tundra;
  - cave mouths that open in the hillsides and lead down to a chamber.

  The meadow around the Altar of Beginnings stays gentle and dry.
- Trees and the giant ribs of the desert are scenery: you walk and shoot through them, but fire and blasts still destroy them.
- Ruins, crypts, nests, chests and altars appear along the way. Ruins have a doorway in each side wall, tall enough for a tall body.
- A day and night cycle brings more undead after dark.

## Foes

- **Beasts:** ash wolves, tusk boars, carrion beetles, cave spiders, gloom bats, mire serpents and burrow worms.
- **Entities:** wisps, eye clusters, writhing masses and shades that pass through stone.
- **Undead:** shamblers, bone archers, ghouls, grave knights and necromancers who raise the dead from the bone in the earth.
- Champions are larger foes with an affix (burning, frostbound, vampiric, swift, armored or volatile).
- The pace of a journey:
  - The first minute is calm.
  - Nothing spawns beside an altar.
  - Foes come a few at a time, more by night, deeper down and farther from the origin.
  - Burrowing worms only appear past the first stretch of land.
- Common foes hit at half weight near the start, so a fight can be learned before it is lost.

## The seven guardians

1. **The Mother Worm**, Key of Sand.
2. **The Ossuary King**, Key of Bone.
3. **The Eye Hive**, Key of Sight.
4. **The Magma Behemoth**, Key of Embers.
5. **The Drowned Bride**, Key of Tides.
6. **The Geometer**, Key of Proof.
7. **The Ash Dragon**, Key of Ash.

## Heaven

The angel says **"BE NOT AFRAID"** and reveals itself in three forms, after the descriptions in Scripture:

1. **Ophanim** (Ezekiel 1:15–21; 10:12): wheels within wheels, rims full of eyes, turning on crossed axes. Each eye falls on its own.
2. **Cherub** (Ezekiel 1:5–14; 10:14):
   - four faces: a man, a lion, an ox and an eagle, each with its own attack;
   - four wings, with hands beneath them;
   - straight legs ending in calves' feet that gleam like burnished bronze;
   - coals of fire moving between them;
   - it runs and returns like a flash of lightning.
3. **Seraph** (Isaiah 6:2–7):
   - six wings: two cover its face, two its feet, and with two it flies;
   - it burns and cries "Holy, holy, holy";
   - it takes coals from the altar with tongs;
   - at the last, it uncovers its face.

## Settings

The Settings screen opens from the title or the pause menu. It covers:

- pixel size;
- how far beyond the screen the world simulates;
- sound and music volume;
- screen shake;
- the touch controls.

When frames run slow, the simulation shrinks its margin by itself and grows it back afterwards.

The **Fullscreen** button is on the title screen and in the pause menu. On touch screens it is also the ⛶ button in the top bar. Some browsers, such as Safari on iPhone, do not allow fullscreen for pages; the button then says so.

Every sound is synthesized with WebAudio. The game uses no audio files.

## Saving

There are three save slots in `localStorage`. Saving happens at altars, on milestones, every few minutes and when the tab is hidden. A save keeps:

- the seed, your drawn body, your powers, gear and relics;
- what you opened and defeated;
- the Codex and the explored map;
- every chunk of earth you changed, compressed with run-length encoding.

If storage fills up, the farthest changed chunks are given back to the seed. Saves export and import as text codes from the slot picker.

## Files

| File | What it holds |
| --- | --- |
| `js/core.js` | Namespace, seeded random numbers, hashing, noise, helpers |
| `js/materials.js` | The material table |
| `js/world.js` | Chunks, terrain generation, biomes, layers, run-length encoding |
| `js/structures.js` | Ruins, crypts, towers, altars, chests, nests and lairs |
| `js/sim.js` | The falling-sand simulation, heat and reactions |
| `js/particles.js` | Flying pixels, debris, blood, sparks |
| `js/destruction.js` | Carving, explosions, transmutation |
| `js/render.js` | Camera, the world image, the light map, bloom |
| `js/rig.js` | Parts to skeleton, limb slicing, inverse kinematics, Verlet chains, gaits, design codes |
| `js/creature.js` | Physics against the terrain, stats from the body, pixel damage, severed parts |
| `js/spritegen.js` | The procedural part painter and the templates of every body |
| `js/editor.js` | The Creature Workshop |
| `js/powers.js` | Power generation, names, formulas, icons, projectiles, fields and beams |
| `js/enemies.js` | Foe families, designs, AI and the spawn director |
| `js/pickups.js` | Shards, tomes, items and keys on the ground |
| `js/items.js` | Equipment, relics and loot tables |
| `js/places.js` | Altars, chests, tomes, nests, resting, travel, reforge and empower |
| `js/bosses.js` | The seven guardians, their lairs and The Calling |
| `js/heaven.js` | The beam of light, Heaven's court, its gate and the ending |
| `js/angel.js` | The angel's three forms |
| `js/save.js` | Save slots, export and import |
| `js/input.js` | Keyboard, mouse, gamepad and touch merged into one input state |
| `js/settings.js` | Settings and adaptive simulation quality |
| `js/codex.js` | The Codex |
| `js/atlas.js` | The explored map and its markers |
| `js/audio.js` | Synthesized sound effects and ambience |
| `js/game.js` | A running game: update and draw order, day and night |
| `js/ui.js` | Title, pause, settings, ending, the HUD and minimap |
| `js/screens.js` | Inventory, Grimoire, Map, Codex, the altar menu, save slots |
| `js/touch.js` | On-screen touch controls |
| `js/main.js` | Boot, states and the fixed-step game loop |
| `docs/design.md` | The original design |

## Tests

```
node scrawl/tests/run.js      # logic tests in Node (node:test, loading the scripts into a vm)
node scrawl/tests/smoke.js    # a real-browser run with Playwright (Chromium)
node scrawl/tests/playtest.js [seconds] [1|-1]   # plays with keys and mouse only, then reports
```

The playtest has no cheats. It starts a journey through the menus and walks one way, jumping when blocked. It shoots at foes that come near, blasts its way out when stuck, and climbs back out of caves. It only reads the game state, to aim and to take notes. At the end it reports:

- how far it got, and how much the land rose and fell;
- when foes came and how many were near;
- the fight: hits, damage dealt and taken, kills and deaths;
- where it got stuck.

The logic tests cover:

- seeded generation and save round trips;
- the pace and the land: a calm start, altar sanctuaries, few foes at a time, passable trees, mountains that can be walked, level lakes, cave mouths that lead down and can be climbed out of;
- mass conservation in the simulation, and reactions;
- limb slicing, inverse kinematics, and body stats;
- 1000 generated powers;
- foes and pixel damage;
- every guardian, Heaven and the angel's three forms;
- the Codex, the map, settings, touch input and sound.

The smoke test plays through these steps:

1. draws a preset creature in the Workshop and begins a journey;
2. walks, casts every payload and digs;
3. opens every screen and visits a cave;
4. wakes a guardian, ascends and meets the angel.

It fails on any console error or a frame rate under 50 fps.
