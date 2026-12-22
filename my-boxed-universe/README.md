# My Boxed Universe

A 3D god simulator that runs in the browser. Your basement has a workbench with room for three cardboard boxes. Open one and a whole world forms inside it, lit by a bulb that hangs from the ceiling and works as its sun.

The game is built in eight stages. **This is stage 1, "The Box".** The full plan (peoples and miracles, a demigod avatar, living creatures and plants, a creature workshop, a mortal RPG, an infinite universe) is in [`docs/design.md`](docs/design.md), in Portuguese.

## What you can do now

- **Three boxes, three worlds.** Each has a name, a seed, a size and its own hour. Rename, export to a file, import, or throw away.
- **Seven sizes**, from 512 m to 32 km wide, with sliders for land, mountains, warmth, rain and strangeness.
- **Fly** from the whole box down to eye height in the grass.
- **Shape the land:** raise, lower, smooth, flatten, dig real holes that open caves, paint water, drain it, paint biomes, plant and clear forests. Undo goes back 24 strokes.
- **Move the bulb** to any hour, stop the day, make it dim or blazing. One hour lasts one real minute, so a day is 24 minutes. A closed box stands still.

The game saves by itself every minute, when you leave the tab and when you close the box. Saves live in the browser (IndexedDB): export a box before clearing browser data.

## Controls

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Move | Drag, or W A S D | One finger (Move tool) |
| Zoom | Wheel, or + and − | Pinch |
| Turn and tilt | Right drag, or Q E and R F | Twist two fingers; tilt buttons |
| Fly closer | Double click (Move tool) | Double tap |
| Use a tool | Pick it (1 to 9, 0) and hold | Pick it and hold |
| Brush size | [ and ], or Ctrl + wheel | Size slider |
| Undo | Z | Undo button |
| Hide the panels | H | Eye button |
| Stop the clock | P | Clock panel |

The fullscreen button is in the main menu, in the box view and in the settings.

## Running on weak devices

Settings has three presets. **Low** aims at phones with 3 to 4 GB of memory: at most 150 draw calls and 200 thousand triangles in a frame, shadows included. The picture is drawn small and enlarged with hard pixels, and the resolution drops by itself when the game slows down. "Show performance numbers" opens a panel with frames per second, script time and memory.

It needs WebGL 2. Opening `index.html` straight from disk works.

## Code

```
src/core      random numbers and noise (integer hashes: a seed gives the same world on every device)
src/world     generation (plates, erosion, rivers, climate, biomes), sampling at any detail, edits
src/terrain   squares of land: a height mesh far away, a volume with caves near the camera
src/worker    generation and meshing off the main thread
src/plants    plant and rock models
src/render    low-resolution target, dithered light, shadows, sky, bulb, clouds
src/basement  room, boxes, the small worlds on the table
src/god       camera, tools, input
src/save      IndexedDB, the .mbu file, settings
src/audio     synthesised sound
src/ui        interface
dist          the built game (committed: the menu opens it without a build step)
```

```
npm install      once
npm run build    src/ -> dist/ (add -- --dev for a readable bundle)
npm test         world, edits, meshes and save file
npm run e2e      the whole game in a real browser (needs Playwright)
```

A save keeps the seed and the edits, not the world. If generation changes in a way that moves land, raise `GEN_VERSION` in `src/world/worldgen.js` and keep the old path working for old boxes.

Libraries and fonts, with their licences in [`licenses/`](licenses/): three.js (MIT), Saira Stencil One and Barlow Semi Condensed (SIL OFL).
