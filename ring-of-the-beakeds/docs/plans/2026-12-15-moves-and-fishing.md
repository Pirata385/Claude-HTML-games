# Moves & fishing rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Body-based fight moves (card tab, codex replays, trusted orders, Stoop on the hunt) and a fishing rework (lake/sea fishing scene, boat upgrades, fishing cabin, fishing stats, the Great Cormorant).

**Architecture:** A DOM-free `js/moves.js` holds the move table and who has what; `js/fight.js` runs them (a special-move layer beside the existing actions, statuses on fighters). A DOM-free `js/angling.js` holds the fishing numbers and catches; `js/scenes/lake.js` draws the lake. Plain scripts, `RB` namespace, Node tests (`node --test`).

**Tech Stack:** Vanilla JS, canvas 2D, node:test.

**Spec:** `ring-of-the-beakeds/docs/specs/2026-12-15-moves-and-fishing-design.md`

## Global Constraints
- Work only inside `ring-of-the-beakeds/` (plus the game's line in the root README if its summary changes).
- In-game text in English, in the game's plain voice.
- Older saves load: every new field has a default; nothing they had is lost.
- Existing moves keep their rules and cooldowns; existing bouts stay deterministic for a seed.
- Fights stay ~25 s on average (the new moves must not swing the pace).
- All 179 existing tests keep passing.

## Review Focus
- A bird that has no special move (a quail, a person, a mutant) fights exactly as before.
- Moves on a downed foe: none (the sporting rule holds), except under Sic 'em as before.
- Statuses (bleed, hold, stuck, fear) end at the bout's end and never leave a rag stuck in the air.
- A save with the old speedboat kit keeps the sea; a new game reaches lakes but not the sea.
- The fishing cabin's birds are never also in the cage/hawk box/yard lists (no duplicates, no loss).

---

### Task 1: moves.js — the table and who has what
**Files:** Create `js/moves.js`; modify `index.html`, `tests/load.js`; test `tests/moves.test.js`.
**Produces:** `RB.moves = { MOVES, IDS, movesOf(P) -> string[], has(P, id) -> bool, build(P) -> { raptor, leggy, ... } }`.
MOVES[id] = { name, pt (Portuguese name, for the README only), text, cd (s), once (bool), use: ['fight'|'hunt'|'fish'] }.
Ids: peck, buffet, flykick, stoop, sand, backkick, bite, plunge, skydrop, fan, lance, scythe.
- [ ] Test: reference kinds (sample of 3 each) have the move: falcon/kestrel/merlin→stoop; gamecock/chicken/brahma/pheasant→sand; ostrich/emu/terror/cassowary→backkick; goose/swan/trex→bite; booby/gull/puffin/albatross/cormorant→plunge, pelican→no plunge; haast→skydrop; peafowl M→fan, peafowl F→no fan; heron/swordbill→lance; ibis/eagle→scythe; heron/flamingo→flykick; every bird with a bill→peck; quail→no buffet? (wings ≥ rule); person→no peck.
- [ ] Implement rules from the spec, calibrated by the test.
- [ ] Commit.

### Task 2: fight.js — move engine, statuses, ground moves
**Files:** modify `js/fight.js`, `js/creature.js`; test `tests/moves.test.js`.
**Produces:** fighter fields `mv: { cd: {id: s}, used: {id: true} }`, statuses `bleed {t, rate, from}`, `blind t`, `deaf t` (ignores owner), `fear t`, `stuck t`, `hold {by, t}`; `Fight#special(me, foe, id) -> bool`; events `{type:'move', side, id}` and `{type:'moveHit'|'moveMiss', side, id, ...}`.
- [ ] Tests: wing buffet that lands gives back 18% of lost wind and pushes the foe back; sand scratch makes the foe's `command` return obey:false for 4 s and its blows lose accuracy for 8 s; fan sets foe fear 5 s (foe does not attack, backs off); scythe/teeth bite set bleed (3%/s × 7 s for teeth); serrated bite holds 2–4 s; back kick knocks back further than a kick. Use `new Fight({...demo})` and `fight.special` to force a move, then step.
- [ ] Implement.
- [ ] Commit.

### Task 3: aerial moves — stoop, plunge, lance, sky drop
**Files:** modify `js/fight.js`; test `tests/moves.test.js`.
- [ ] Tests: stoop once per bout; a hit sets `impact` on its hit event; a dodged stoop hurts the user; plunge holds up to 5 s; lance miss sticks 4 s and costs 25%; sky drop: flightless foe hurt by weight, flying foe unhurt; all bouts still end; rags land (state stand/down) after each.
- [ ] Implement as fight-driven flight (velocities set each step while in the air).
- [ ] Commit.

### Task 4: AI use, trusted orders, ring UI
**Files:** modify `js/fight.js`, `js/scenes/ring.js`; test `tests/moves.test.js`, existing `tests/bout.test.js`.
**Produces:** `Fight#order(side, id) -> bool` (needs `bond >= ORDER_TRUST` = 0.7), `RB.fight.ORDER_TRUST`.
- [ ] Tests: the AI uses its moves over a set of bouts; order refused under 70% trust; flykick order refused unless the foe hesitates; average bout length within ±15% of before (bout.test pace check).
- [ ] Ring: a row of move buttons above the shouts when trust ≥ 70% (cooldown bars, once-used greyed); texts and effects for each move; impact frames for a stoop hit.
- [ ] Commit.

### Task 5: card Moves tab and codex Moves tab with replays
**Files:** modify `js/common.js`, `js/scenes/codex.js`; create `js/movedemo.js` (DOM-free demo runner: dummy + scripted move); test `tests/moves.test.js`.
**Produces:** `RB.movedemo.make(id) -> { fight, step(dt), loop }`, `RB.movedemo.dummyP()`.
- [ ] Test: every move's demo runs 6 s headless and the move's event fires.
- [ ] Card tab "Moves"; codex tab "Moves" (list + description + who has it + looping replay; burlap rag-doll gamecock).
- [ ] Commit.

### Task 6: Stoop on the hunt
**Files:** modify `js/field.js`, `js/scenes/map.js`; test `tests/field.test.js`.
- [ ] Tests: with stoop on, prey of own class or lighter: chance 1; one heavier: +0.16; two heavier: unchanged; wind drains faster.
- [ ] Toggle button by the hood (key `G`), only for birds with stoop.
- [ ] Commit, push (end of stage 1).

### Task 7: the Great Cormorant
**Files:** modify `js/species.js`, `js/world.js` (habitats), `js/audio.js`, `js/sea.js` (LATE list if needed); test `tests/rules.test.js`-style new test in `tests/angling.test.js`.
- [ ] Test: `greatcormorant` exists, classifies as itself, is drawn (art), lives on lakes/coast.
- [ ] Commit.

### Task 8: angling.js — fishing numbers and catches
**Files:** create `js/angling.js`; modify `js/items.js` (lake and sea fish, fishing collar), `index.html`, `tests/load.js`; test `tests/angling.test.js`.
**Produces:** `RB.angling = { stats(c, S) -> {precision, quantity, capacity, depth}, isFisher(P), LAKE_FISH, SEA_FISH, trip(S, c, school, rng) -> { secs, fish: [id...], eaten: [id...] }, canFish(S, c) -> '' | why }`.
- [ ] Tests: ranges (1–100, 1–12); quantity/capacity inverse; pelican/penguin high quantity; Great Cormorant: low trust below a cormorant/booby average, full trust above all; no collar + not full trust → big fish eaten; full trust → only small eaten; retired bird can't fish unless eternal; bite → no escapes.
- [ ] Commit.

### Task 9: boat, garage upgrades, fishing cabin
**Files:** modify `js/items.js` (remove kit from sale, add boatcabin/boathold/boatspeed), `js/state.js` (hasBoat, sea rule, 'fish' place, migration), `js/scenes/map.js`, `js/scenes/sites.js`, places that list 'hawk'; test `tests/angling.test.js`.
- [ ] Tests: new game: lakes yes, sea no; sea opens with openSea; old save with kit keeps sea; upgrades only once sea is open; cabin caps 1/2/3/6; hold caps 50/100/250/500; speed ×1/2/2.25/2.5; moving birds in and out of the cabin.
- [ ] Commit.

### Task 10: the lake scene
**Files:** create `js/scenes/lake.js`; modify `index.html`, `js/scenes/map.js` (Enter the lake / Fish here).
- [ ] Schools by depth, send a cabin bird, live trip, catch to hold, hold full message, Leave; clock runs.
- [ ] Verify in the browser (Playwright screenshot).
- [ ] Commit.

### Task 11: Fishing tab, docs, final checks
**Files:** modify `js/common.js`, `js/scenes/codex.js` (HELP), `README.md` (game), root `README.md` line.
- [ ] Fishing tab (4 numbers, collar on/off for cormorants, trips today).
- [ ] Full test run; browser smoke run of ring, codex, lake.
- [ ] Commit, push.
