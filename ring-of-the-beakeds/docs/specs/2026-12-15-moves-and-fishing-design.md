# Moves & abilities, and the fishing rework — design (approved 2026-12-15)

## Why
Give fights identity by body type (each build has its own moves, which the player can see, study and,
with a trusting bird, call), and give the birds that do not fight a real way to earn money: fishing.

## Decisions taken with the player
- Two stages, one update: first the moves, then the fishing rework. Each is tested and pushed.
- Existing moves (peck, kick, shove, punch, buffet, duck, the waders' flying kick) keep their rules
  and cooldowns; they only get a card entry and a codex replay. The wing buffet gains the effect the
  request lists (the foe steps back, the user gets back 18% of the wind it has lost).
- Who has a move is decided by the body (traits), like the flying kick and falconry already are, so
  crosses inherit moves. Kinds named in the request are the reference for each rule.
- The existing **Cormorant stays as it is**. A **new kind, the Great Cormorant** (corvo-marinho), is
  added from the player's reference photos: glossy black, bronze-brown scaled wings, white cheek and
  throat, yellow-orange bare skin at the base of a long grey hooked bill, green eyes, black webbed feet,
  a stiff tail. It is the trust-and-collar fishing bird.
- The game stays in English.

## Stage 1 — moves
- New DOM-free module `js/moves.js`: the move table (id, name, text, cooldown, once per bout, where else
  it is used) and `movesOf(P)`.
- Everyone with a bill: Peck. Wings big enough: Wing buffet. Long-legged waders: Flying kick.
- New moves (rule → reference kinds):
  - **Stoop** (Rasante): flying bird of prey, Light class or lighter (falcons). Once per bout: climbs,
    dives; a hit does heavy damage with impact frames; dodged, the user takes the damage. On the hunt,
    a toggle by the hood: costs wind while flying; catches of its own class or lighter are certain, one
    class heavier +16% to pin, two heavier no effect.
  - **Sand scratch** (Ciscar areia): combed/wattled ground fowl (chickens, gamecocks, Brahma,
    pheasants). No damage; the foe ignores its owner for 4 s and its blows lose 30% accuracy for 8 s.
  - **Back kick** (Chute traseiro): big flightless runners (ostrich, emu, terror bird, cassowary...).
    Turns and kicks backwards: damage and a big knockback.
  - **Bite** (Mordida): teeth (bleeds 3% of max health a second for 7 s) or a serrated bill (geese,
    swans: holds on and beats its wings, damage over 2–4 s). Fishing: a caught fish never escapes.
  - **Plunge** (Mergulho): flying sea birds with webbed feet, not flat-billed, no pouch (not pelicans).
    Like a stoop but surer and much weaker; on a hit it grabs and pummels for up to 5 s. Fishing: dives
    for fish (reaches the middle depths, quicker).
  - **Sky drop** (Drop-caching): flying bird of prey of Heavy class or more (Haast's eagle). Once per
    bout: grabs, climbs, drops. A foe that cannot fly takes damage by its weight; one that can, none.
  - **Fan display** (Leque): males with a long fanned train (peacocks). The foe is afraid and hesitant
    for 5 s; the user gets its wind back 1.15× faster meanwhile.
  - **Lance** (Bico perfurante): flying birds with a long thin straight bill (herons, hummingbirds).
    Flies beak-first at the foe: good damage; a miss costs 25% of it back and sticks the beak in the
    wall for 4 s.
  - **Scythe bill** (Bico de foice): curved bills (sickle bills, hooked bills). A sweeping slash that
    makes the foe bleed.
- Every move has a cooldown; Stoop and Sky drop are once per bout. The birds use their moves on their
  own when they see fit. With **trust ≥ 70%** a row of move buttons appears in the ring under the three
  shouts: the bird may still ignore it now and then, and cooldowns hold. Flying kick only when the foe
  hesitates.
- Bird card: a **Moves** tab. Codex: a **Moves** tab with each move's text, who has it, and a looping
  replay, run on the fight physics, of a reference bird using it on a burlap rag-doll gamecock.

## Stage 2 — fishing
- The boat from the start, on lakes only (the mainland's ponds). The speedboat kit is gone: the sea opens
  with the same requirements as before (Grand Ring won, bank paid). Older saves keep what they have.
- Once the sea is open, Biu's Garage sells three boat upgrades, three levels each: fishing cabin
  (2 / 3 / 6 birds; 1 to start), fish hold (100 / 250 / 500 fish; 50 to start), boat speed (+100%,
  +25%, +25%).
- The boat has a fishing cabin, apart from the truck cage and the hawk box, for fishing birds.
- Close to a lake: **Enter the lake** opens a lake scene seen from the boat: shallows, middle, deep
  water, and schools of fish. Tap a school to send a bird from the cabin; it fishes and comes back with
  its catch, into the hold. At sea (sea open), **Fish here** opens the same scene with sea fish.
- A fishing bird's card gets a **Fishing** tab: Precision 1–100 (how fast it catches), Quantity 1–12
  and Capacity 1–100 (inversely related: many small fish or fewer big ones), Depth 1–100 (how deep it
  goes; deeper fish are worth more).
- Great Cormorant: quantity 1–6, small to big fish. Poor at low trust (below other sea birds); needs a
  **fishing collar** (bought at the ranch) or it swallows the big fish; at full trust it needs no collar,
  eats only the small fish and brings the big ones, and fishes far above the rest.
- Retired birds stop fishing unless they have had the tonic of eternal vigor.
- The ranch keeps its race and market; fish sell there at full price.
