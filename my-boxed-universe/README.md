# My Boxed Universe

A 3D god simulator that runs in the browser. Your basement has a workbench with room for three cardboard boxes. Open one and a whole world forms inside it, lit by a bulb that hangs from the ceiling and works as its sun.

The game is built in eight stages. **Stages 1, "The Box", 2, "Peoples & Miracles", and 3, "Demigod", are done.** The full plan (generated creatures and growing plants, a creature workshop, a mortal RPG, an infinite universe) is in [`docs/design.md`](docs/design.md), in Portuguese.

## What you can do now

**The box**
- Three boxes, three worlds. Each has a name, a seed, a size (512 m to 32 km wide) and its own hour. Rename, export to a file, import, or throw away.
- Fly from the whole box down to eye height in the grass.
- Shape the land: raise, lower, smooth, flatten, dig real holes that open caves, paint water, biomes and forests. Undo goes back 24 steps.

**Peoples**
- A box starts with a past: choose how many peoples it holds and how many years they lived before you came.
- Towns grow, found new towns, trade, fall ill, rebel. Realms go through five eras (Stone, Bronze, Iron, Castles, Sails), quarrel, make friends and besiege each other. Three building styles and six cultures.
- Go down to a town and people have a day of their own: they till, cut wood, build, fish, trade, pray, sit by the fire and sleep. Tap one to see who it is, and follow them.
- The **Chronicle** keeps the realms, the history with dates and places, the beasts and the age of the world.

**Beasts**
- 47 wild kinds, from trilobites and Dunkleosteus to dinosaurs, mammoths and today's animals, each with a body, a gait and habits. Herds graze, flee, hunt and can die out.

**Powers**
- **Life:** call a people, set down herds, bless, inspire a realm into its next era, start and end wars.
- **Sky:** rain, snow, storm, fog, heat, clear weather. Seasons come by themselves, and seven ages of the world change the climate.
- **Wrath:** lightning, fire, meteor, earthquake, volcano, tornado, great wave, plague. Craters, cracks and mountains stay. Undo gives the land back, not the lives.

**A body of your own**
- Come down from the sky into a body anywhere in the world, in third or first person, and rise again when you like. Give it a face, hair, clothes, a cape and a crown; it stays with the box.
- Walk, run, jump, swim and fly. The flight speeds up past the sound barrier and goes straight through mountains, leaving the tunnel behind.
- **Strength** throws people, beasts, trees and houses. **Heat vision** burns, melts and digs. **Mind** lifts a person, a mammoth, a tree, a lump of ground or a whole house, and throws it. **Stagger** takes everybody off their feet, even in the air, and sends armies home. **Sky** and **Earth** bring weather and geology to where you look.
- **Super senses** darken the world and show the living through rock, with the names and distances of herds, armies and hidden places. **Stop time** and walk through it.
- Nothing can hurt you. The faithful kneel, the frightened run, and a realm you wronged sends its guards in vain. Whoever dies by your hand is gone from their town.

**Under the ground**
- Every box hides mines, crypts and lost halls, with a gate on the surface, corridors, rooms, torches and crystals. The Chronicle lists them under **Depths**.

**Time** runs at five speeds, from standing still to a year every 2.5 seconds. At Live, one hour lasts one real minute, so a day is 24 minutes. A day is a season and four days are a year. A closed box stands still.

The game saves by itself every minute, when you leave the tab and when you close the box. Saves live in the browser (IndexedDB): export a box before clearing browser data. Boxes from stage 1 come to life when you open them.

## Controls

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Move | Drag, or W A S D | One finger (Move tool) |
| Zoom | Wheel, or + and − | Pinch |
| Turn and tilt | Right drag, or Q E and R F | Twist two fingers; tilt buttons |
| Fly closer | Double click (Move tool) | Double tap |
| See who it is | Click somebody (Move tool) | Tap somebody |
| Use a tool | Pick it (1 to 9, 0) and hold | Pick it and hold |
| Next group of tools | X | Tap the group |
| Brush size | [ and ], or Ctrl + wheel | Size slider |
| Undo | Z | Undo button |
| Stop or go on | Space | Clock panel |
| Slower, faster | , and . | Arrows on the left |
| Chronicle, realms on the map | C, M | Buttons on the left |
| Hold the bulb | P | Clock panel |
| Hide the panels | H | Eye button |
| Come down in a body, rise again | G | Figure button, Rise |

In a body:

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Look | Mouse (click to capture it) | Drag on the right |
| Walk | W A S D | Left thumb |
| Run, boost in flight | Shift | Double arrow |
| Jump, climb in flight | Space | Up arrow |
| Fly or land | F, or Space twice | Wings |
| Down in flight | C | Down arrow |
| Use the power | Left button; hold to charge | Large button |
| Put down what you hold | Right button | Pick another power |
| Choose a power, its kind | 1 to 6, R | Tap it |
| Super senses, stop time | Q, T | Buttons at the top |
| First or third person, distance | V, wheel | Camera button |

Where a page is not allowed to capture the mouse, the pointer aims and a right drag looks around.

The fullscreen button is in the main menu, in the box view and in the settings.

## Running on weak devices

Settings has three presets. The pixels go from Chunky to Ultra; Ultra draws every point of the screen with smoothed edges and needs a stronger device. **Low** aims at phones with 3 to 4 GB of memory: at most 200 draw calls and 220 thousand triangles in a frame, shadows included, and 44 people and beasts near the camera. The picture is drawn small and enlarged with hard pixels, and the resolution drops by itself when the game slows down. "Show performance numbers" opens a panel with frames per second, script time and memory.

It needs WebGL 2. Opening `index.html` straight from disk works.

## Code

```
src/core       random numbers and noise (integer hashes: a seed gives the same world on every device)
src/world      generation (plates, erosion, rivers, climate, biomes), sampling at any detail, edits and undo, and the
               mines, crypts and halls (deep)
src/terrain    squares of land: a height mesh far away, a volume with caves near the camera
src/worker     generation and meshing off the main thread
src/life       the simulation: towns, realms, wars, herds, history (life), weather and fire (sky), people and beasts
               near the camera (crowd), marks on the ground, and living.js, which ties it to the picture
src/creatures  species facts, genomes, the genome-to-body builder, gaits, and the hand-made people
src/build      models of houses and everything else people build
src/plants     plant and rock models
src/render     low-resolution target, dithered light, shadows, sky, clouds, buildings, bodies, particles
src/basement   room, boxes, the small worlds on the table
src/god        camera, tools and powers, disasters, input
src/hero       the avatar: its body in the world (hero), camera and state (rider), controls (pad), powers, things
               torn loose, looks
src/save       IndexedDB, the .mbu file, settings
src/audio      synthesised sound
src/ui         interface
dist           the built game (committed: the menu opens it without a build step)
```

```
npm install      once
npm run build    src/ -> dist/ (add -- --dev for a readable bundle)
npm test         world, edits, meshes, life, crowds, weather, bodies, the avatar, the depths and the save file
npm run e2e      the whole game in a real browser (needs Playwright); add names to run only some scenarios
```

A save keeps the seed, the edits and the state of life, not the world. If generation changes in a way that moves land, raise `GEN_VERSION` in `src/world/worldgen.js` and keep the old path working for old boxes. `src/life/life.js`, `crowd.js`, `sky.js`, `src/hero/hero.js` and `src/world/deep.js` never touch the page, so they run in plain Node.

A box stores only the gate and the seed of each underground place. If `buildDeep` in `src/world/deep.js` changes the shape of a seed, places in existing boxes change with it.

A new species needs its facts in `src/creatures/species.js` and a body in `src/creatures/genomes.js`; the tests check that both exist and that it stands on its feet.

Libraries and fonts, with their licences in [`licenses/`](licenses/): three.js (MIT), Saira Stencil One and Barlow Semi Condensed (SIL OFL).
