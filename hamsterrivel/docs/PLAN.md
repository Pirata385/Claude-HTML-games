# Hamsterrível Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A side-view canvas-2D party game where hamsters run deadly courses with detailed cartoon gore and jiggle physics. It has three modes (random course, Party Run, almond race), a playable cage lobby, bots, customization, and online/LAN rooms over PeerJS.

**Architecture:** A host-authoritative simulation runs at a fixed 60 Hz and is driven by per-player input frames. In offline play the device is the host and bots are host-side players. Online, clients send input frames to the host. The host sends kinematic snapshots over an unreliable channel and state-changing events (hits, part states, phases, scores) over a reliable one. Gore particles and gibs are cosmetic and spawned on every client from seeded events. Rendering draws into a low-res buffer that is scaled up by an integer factor.

**Tech Stack:** Plain JS classic scripts (namespace `HR`), Canvas 2D, WebAudio, PeerJS 1.5.5 (vendored), qrcode-generator 2.0.4 (vendored). Unit tests use `node --test` and load the scripts through `vm`. Browser checks use Playwright.

**Spec:** `hamsterrivel/docs/DESIGN.md`

## Global Constraints

- All files live in `hamsterrivel/`. The only edits outside it are a `GAMES` entry plus a `drawArt` scene `hamster` in the root `index.html`, and a row in the root `README.md`.
- Classic `<script src>` files only (no ES modules), so the game runs from `file://`. No CDN.
- Logic files wrap themselves in `(function (root) { … })(typeof window !== 'undefined' ? window : globalThis)` and touch no DOM at load.
- The UI text is Portuguese (pt-BR). Code, comments and README are in English.
- `TILE = 16` art px. Sim at 60 Hz. Gravity 900 px/s². Run speed 110 px/s. Jump velocity 330 px/s. The view is ~330 art px tall, scaled up by an integer factor with smoothing off.
- At most 8 hamsters per room, humans and bots together. One human per device.
- Party Run scoring defaults: finish +3, first +1, kill by own obstacle +1 for each *other* player, fall credited within 3 s of the last obstacle hit, self-kills never score.
- Cage (lobby) is safe: no sever, burst, bisect or death; damage is clamped to scratches and wounds.

## Review Focus

1. A client's tab goes to the background (rAF paused) → the host must keep running, and the client must resync on return instead of replaying a backlog. Cap the steps per frame (max 5) and drop the accumulator.
2. Someone joins mid-match, or with a stale level → they must receive the full level, players and part states in `welcome` and spectate until the next round.
3. A hamster dies while carried, or while carrying, or while in a tube or wheel → every link (`carrying`/`carriedBy`/`grabbing`/`station`) must be cleared on death, respawn and round reset.
4. A Party Run map becomes impossible (nobody can finish) → the demolition bomb and bot platform placement must keep it fixable. The run timer (60 s) always ends the run.
5. A phone in portrait, or a tiny window → the buffer scale stays ≥ 1, touch controls never cover the HUD, and the rotate hint shows without blocking play.

## Core interfaces (decided here; every task uses these names)

```text
HR.C            constants {TILE, DT, G, RUN, JUMP, ...}
HR.rng(seed) -> () => float in [0,1)      (mulberry32)
HR.clamp, HR.lerp, HR.hash(str) -> uint32

Input frame (per player per tick):
  { mx, my, jump, bite, grab, up, down,      held states (-1..1 / bool)
    nJump, nBite, nGrab, nUp,                press counters (edges survive packet loss)
    cx, cy, nClick, nRot, seq }              placement cursor in world px

HR.Damage
  PARTS: {head, cheeks, chest, belly, butt, tail, ears, legFN, legFF, legBN, legBF}
  newBody() -> parts map {hp, max, gone, broken, burst, charred, marks[]}
  apply(body, hit, opts) -> outcome[]        hit {part,type,amount,dir,x,y,cauterize}
                                             opts {safe:boolean, rng}
  types: 'slash','crush','pierce','burn','shock','blast','bite','fall'
  outcome kinds: scratch, wound, hole, bruise, singe, char, break, sever,
                 burst, bisect, eyepop, teeth, pin, stun, death
  isDead(body) -> boolean
  locomotion(body, extra) -> {mode, speed, jump, incap}
     modes: run, limp, drag, crawl, hop, worm

HR.Phys
  collide(level, solids, body, dt)           AABB vs tiles, one-way tiles, solid rects, line platforms
  stepController(ham, input, level, solids, dt)
  spring(s, ax, ay, k, c, dt)                jiggle spring {x,y,vx,vy}

HR.Ham
  create(id, player, x, y) -> hamster state
  step(world, ham, input, dt)
  hitPart(world, ham, hazard) -> outcome[]
  interactions: bite / push / grab / carry / throw (inside step)

HR.OB
  defs[type] = {name, cat:'hazard'|'piece'|'special', w, h, rot,
                init(o), update(o,world,dt), hazards(o,world)->[{shape,x,y,r|w,h,type,dmg,cd}],
                solids(o)->[{x,y,w,h,oneway,vx,vy,surf}], forces(o)->[...],
                dangerAt(o,x,y,t)->bool, draw(ctx,o,world)}
  create(type,x,y,rot,owner) -> instance {id,type,x,y,rot,owner,t,s:{}}

HR.Level
  make(w,h,theme) / tileAt / setTile          tiles: 0 empty, 1 solid, 2 one-way
  genCourse(seed, difficulty) -> level        spawn, goal, obstacles, killY
  partyMap(index), almondMap(seed), cageMap(), trainMap()

HR.Nav (bots.js)
  build(level, solids) -> graph {nodes[], edges[]}
  path(graph, from{x,y}, toPredicate) -> edge[]
HR.Bot.think(world, ham, player) -> input frame

HR.World (modes.js)
  new World(level, opts) {hams, obs, items, proj, players, mode, t, events[]}
  world.step(inputsByPlayer)                 emits events into world.events
HR.Modes: cage, train, course, party, almond  {start, update, onDeath, onFinish, hud}
HR.Score.party(stats, rules) / HR.Score.course(order)  (pure)

HR.Net
  encodeSnap(world) / applySnap(world, snap)
  LocalTransport, PeerTransport: host(code, h) / join(code, h) ; conn.send(msg, reliable)
  messages: hello, welcome, input, snap, ev, level, players, look, cfg, bye
```

## Tasks

Each task ends in one commit, pushed to `claude/great-sagan-zglf55`.

### Task 1: Core, input, physics, render shell, one jiggly hamster
**Files:** `index.html`, `style.css`, `js/core.js`, `js/input.js`, `js/physics.js`, `js/render.js`, `js/sprites.js` (hamster drawer), `js/levels.js` (make/tileAt + trainMap), `js/main.js`; tests in `tests/load.js` and `tests/physics.test.js`.
- [ ] Test: in `physics.test.js`, a body dropped onto a solid floor lands with `onGround === true` and `y` at the tile top. A one-way tile lets the body pass from below. A jump at JUMP=330 rises ≥ 56 px.
- [ ] Implement, run `node --test hamsterrivel/tests` → PASS, and take a Playwright screenshot of the hamster walking on the train map.
- [ ] Commit.

### Task 2: Body, damage, gore, Treino livre
**Files:** `js/damage.js`, `js/hamster.js`, `js/gore.js`, sprite wounds, train UI.
- [ ] Tests in `damage.test.js`:
  - A severe slash on `legFN` → outcome `sever`, and the part is gone.
  - A severe slash on `belly` → `bisect`: belly, butt, back legs and tail are gone, and `isDead === false`; locomotion becomes `crawl` at speed 0.45.
  - Head hp ≤ 0 → `isDead`. Chest burst → `isDead`.
  - With `opts.safe`, a severe slash yields no `sever` and the hp stays ≥ 1.
  - All four legs gone → `worm`, `incap === true`.
  - One leg gone → `limp` at 0.75.
- [ ] Implement, PASS, and take screenshots of each damage type in Treino.
- [ ] Commit.

### Task 3: Obstacle catalog and random course
**Files:** `js/obstacles.js`, `js/levels.js` (genCourse), the course part of `js/modes.js`.
- [ ] Tests in `levels.test.js`:
  - `genCourse(42,1)` deep-equals a second `genCourse(42,1)`.
  - Every gap ≤ 4 tiles and every step ≤ 3 tiles.
  - The goal x is greater than the spawn x.
- [ ] Commit.

### Task 4: Interactions and ghosts
- [ ] Tests:
  - A push sets the target's `vx` sign to the pusher's facing.
  - Carrying is only allowed when the target has `incap`.
  - Death clears `carrying`, `carriedBy`, `grabbing` and `station`.
- [ ] Commit.

### Task 5: Bots
- [ ] Tests in `bots.test.js`:
  - The nav graph on a flat map with a 3-tile gap has a jump edge across it.
  - With hazards disabled, a bot following the path reaches the goal of `genCourse(seed)` for seeds 1–10 within 90 s of sim.
- [ ] Commit.

### Task 6: Cage lobby and customization
**Files:** `js/lobby.js`, `js/customize.js`, `js/ui.js`.
- [ ] Tests:
  - The wheel spins faster with input and flings the hamster after 1.5 s above the threshold.
  - The tube moves the hamster along its path and exits at the end.
  - The bottle heals marks.
  - The seed bowl raises `fat`.
  - The start tube sets `ready`.
- [ ] Commit.

### Task 7: Party Run
- [ ] Tests in `score.test.js`:
  - A self-kill gives 0.
  - A kill by another player's obstacle gives that player +1.
  - A fall within 3 s of an obstacle hit is credited to its owner; after 3 s, nobody gets credit.
  - The points limit ends the match; the runs limit ends the match.
- [ ] Commit.

### Task 8: Almond race
- [ ] Tests:
  - The cheeks cap at 4.
  - A bite drops at least 1 almond as an item.
  - Depositing at the cage adds to the score and empties the cheeks.
  - A burst cheek prevents pickup.
- [ ] Commit.

### Task 9: Networking
**Files:** `js/net.js`.
- [ ] Tests in `net.test.js`:
  - A snapshot encode → decode round-trip keeps positions within 0.5 px.
  - A fake transport host and client: the client gets `welcome` with its player id, and its inputs move its hamster on the host.
  - A late join during a match makes the joiner a spectator until the next round.
- [ ] Playwright: real PeerJS against a local `peer` server, with two pages joining one room.
- [ ] Commit.

### Task 10: Polish, audio, settings, menu registration, README
- [ ] Do the root `index.html` GAMES entry and `drawArt` scene, the root README row, `hamsterrivel/README.md`, audio, and settings.
- [ ] Run the full test suite and the Playwright passes.
- [ ] Commit and push.
