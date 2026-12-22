# My Boxed Universe

A 3D god simulator that runs in the browser. Your basement has a workbench with room for three cardboard boxes. Open one and a whole world forms inside it, lit by a bulb that hangs from the ceiling and works as its sun.

The game is built in eight stages. **Stages 1, "The Box", 2, "Peoples & Miracles", 3, "Demigod", 4, "Living Nature", and 5, "Workshop", are done.** The full plan (a mortal RPG, an infinite universe) is in [`docs/design.md`](docs/design.md), in Portuguese.

## What you can do now

**The box**
- Three boxes, three worlds. Each has a name, a seed, a size (512 m to 32 km wide) and its own hour. Rename, export to a file, import, or throw away.
- Fly from the whole box down to eye height in the grass.
- Shape the land: raise, lower, smooth, flatten, dig real holes that open caves, paint water, biomes and forests. Undo goes back 24 steps.

**The workshop**
- A bench in the basement where you make creatures of your own. Start from any species, from a body nobody has heard of, or from chance.
- Pull the points on the body, or use the sliders: trunk, neck, head, snout, eyes, teeth, legs (none to four pairs), feet, claws, arms, tail, and 36 extras such as horns, antlers, trunks, sails, plates, shells, wool, fins and three kinds of wings. Paint it and choose a pattern.
- It moves while you work on it: walk, run, eat, call, attack, rest. Nothing is recorded; the gait follows the legs it has.
- Decide where it lives (land, water, air), what it eats, its temper, its group and its habits. Speed, danger and armour come from the body, and the page tells you at once what it would hunt and what would hunt it.
- Give it a voice from seven numbers. Every other creature has a voice of its own too.
- Creatures stay on your shelf by themselves. Set them free in any box, take a native home as a copy, or share them as a file.

**Peoples**
- A box starts with a past: choose how many peoples it holds and how many years they lived before you came.
- Towns grow, found new towns, trade, fall ill, rebel. Realms go through five eras (Stone, Bronze, Iron, Castles, Sails), quarrel, make friends and besiege each other. Three building styles and six cultures.
- Go down to a town and people have a day of their own: they till, cut wood, build, fish, trade, pray, sit by the fire and sleep. Tap one to see who it is, and follow them.
- The **Chronicle** keeps the realms, the history with dates and places, the beasts and the age of the world.

**Nature**
- Trees grow branch by branch. Every branch competes for light: the favoured ones fork, the shaded ones dry out, hang bare for a while and fall. A tree on its own spreads; in a wood it climbs. It is a sapling, young, grown, old and at last dead wood, and then another one takes its place. Speed time up to Years and watch.
- Leaves turn in autumn, fall in winter and come back. Every world has its own flora with its own names: trees, bushes, ferns, flowers, creepers, climbers on cliffs and on abandoned houses.
- What breaks a tree leaves its mark: tall beasts tear off branches, woodcutters fell trunks, and so do storms, lightning and your own hands. The box remembers it.
- **Native creatures.** Every world breeds its own, in 17 orders (hoofkin, highnecks, thornbacks, titans, burrowers, fangrunners, stalkers, striders, hoppers, mirelurks, serpents, skitterers, featherwings, skinwings, gleamwings, finfolk, leviathans). Each order has its own rules for body, size, diet, defence, colours and gait, and the climate changes the result. Strange worlds have beasts with six legs.
- **A whole food web.** Grass and leaves are eaten and grow back; herds follow the green, go hungry, are hunted, and the dead feed the scavengers. Kinds die out, and now and then a herd that lives apart becomes a new species.
- Tap a tree or a beast to read about it. The Chronicle has a page for every species with a moving portrait, what it eats and who eats it.

**Beasts**
- Besides the natives, 47 wild kinds from Earth's past, from trilobites and Dunkleosteus to dinosaurs, mammoths and today's animals, each with a body, a gait and habits. Herds graze, flee, hunt and can die out.

**Powers**
- **Life:** call a people, set down herds, bless, inspire a realm into its next era, start and end wars.
- **Sky:** rain, snow, storm, fog, heat, clear weather. Seasons come by themselves, and seven ages of the world change the climate.
- **Wrath:** lightning, fire, meteor, earthquake, volcano, tornado, great wave, plague. Craters, cracks and mountains stay. Undo gives the land back, not the lives.

**A body of your own**
- Come down from the sky into a body anywhere in the world, in third or first person, and rise again when you like. Give it a face, hair, clothes, a cape and a crown; it stays with the box.
- Walk, run, jump, swim and fly. The flight speeds up past the sound barrier and goes straight through mountains, leaving the tunnel behind.
- **Strength** throws people, beasts, trees and houses. **Heat vision** cuts whatever its line crosses, people, beasts, trees and houses, and ploughs the ground. **Super speed** runs faster than sound over water and through rock, and whoever is in the way bursts. **Mind** lifts a person, a mammoth, a tree, a lump of ground or a whole house, and throws it. **Stagger** takes everybody off their feet, even in the air, and sends armies home. **Sky** and **Earth** bring weather and geology to where you look.
- **Super senses** darken the world and show the living through rock, with the names and distances of herds, armies and hidden places. **Stop time** and walk through it.
- Blood and gore can be switched off in the settings.
- Nothing can hurt you. The faithful kneel, the frightened run, and a realm you wronged sends its guards in vain. Whoever dies by your hand is gone from their town.

**Under the ground**
- Every box hides mines, crypts and lost halls, with a gate on the surface, corridors, rooms, torches and crystals. The Chronicle lists them under **Depths**.

**Time** runs at five speeds, from standing still to a year every 2.5 seconds. At Live, one hour lasts one real minute, so a day is 24 minutes. A day is a season and four days are a year. A closed box stands still.

The game saves by itself every minute, when you leave the tab and when you close the box. Saves live in the browser (IndexedDB): export a box before clearing browser data. Boxes from earlier stages come to life, and get their natives, when you open them.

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
| Choose a power, its kind | 1 to 7, R | Tap it |
| Super senses, stop time | Q, T | Buttons at the top |
| First or third person, distance | V, wheel | Camera button |
| Top speed of flight and of super speed | Dial beside the hourglass; [ and ] or Shift + wheel | Dial beside the hourglass |

In the workshop:

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Shape the body | Pull a point, or the sliders | The same |
| Turn it | Drag beside it, or arrow keys | Drag beside it |
| Look closer | Wheel, or + and − | Pinch |
| Undo | Z | Undo button |
| Pages of the editor | 1 to 7 | Tap the page |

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
               near the camera (crowd), who eats whom and what grows back (web), what happens to trees (woods), marks
               on the ground, and living.js, which ties it to the picture
src/creatures  species facts, genomes, the orders that breed natives, the genome-to-body builder, gaits, and the
               hand-made people
src/build      models of houses and everything else people build
src/plants     growth (grow), the species of each world (flora), their meshes, ages, and the trees with a story (grove)
src/render     low-resolution target, dithered light, shadows, sky, clouds, buildings, bodies, particles
src/basement   room, boxes, the small worlds on the table
src/god        camera, tools and powers, disasters, input
src/hero       the avatar: its body in the world (hero), camera and state (rider), controls (pad), powers, things
               torn loose, looks
src/save       IndexedDB, the .mbu file, settings
src/workshop   creatures of your own: the plan and how it becomes a body (plan), what can be attached (extras), voices,
               the collection (shelf), and the bench they are shaped on
src/audio      synthesised sound
src/ui         interface
dist           the built game (committed: the menu opens it without a build step)
```

```
npm install      once
npm run build    src/ -> dist/ (add -- --dev for a readable bundle)
npm test         world, edits, meshes, plants, life, food web, crowds, weather, bodies, natives, the workshop, the avatar, the
                 depths and the save file
npm run e2e      the whole game in a real browser (needs Playwright); add names to run only some scenarios
```

A save keeps the seed, the edits and the state of life, not the world. If generation changes in a way that moves land, raise `GEN_VERSION` in `src/world/worldgen.js` and keep the old path working for old boxes. `src/life/life.js`, `crowd.js`, `sky.js`, `src/hero/hero.js` and `src/world/deep.js` never touch the page, so they run in plain Node.

A box stores only the gate and the seed of each underground place. If `buildDeep` in `src/world/deep.js` changes the shape of a seed, places in existing boxes change with it.

A new species needs its facts in `src/creatures/species.js` and a body in `src/creatures/genomes.js`; the tests check that both exist and that it stands on its feet. A new order goes into `src/creatures/orders.js`. Natives are saved whole (facts and genome), so changing an order changes only new boxes. What a creature may eat is never written down: `eats` in `src/life/web.js` works it out from the bodies.

A creature of the workshop is a plan: the genome of the species it started from and what was changed. `src/workshop/plan.js` turns it into the same facts and genome a native has, so nothing else in the game treats it differently. A box keeps its own copy.

A hurt tree is saved as a list of cut branches, counted in the order they grew. If `src/plants/grow.js` or `flora.js` changes how trees grow, old cuts land on other branches; nothing breaks.

Libraries and fonts, with their licences in [`licenses/`](licenses/): three.js (MIT), Saira Stencil One and Barlow Semi Condensed (SIL OFL).
