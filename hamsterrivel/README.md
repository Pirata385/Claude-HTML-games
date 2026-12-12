# Hamsterrível

A side-view party game about hamsters running absurd, dangerous courses, with silly, detailed cartoon gore and jiggle physics on the fattest parts. Canvas 2D in fine pixel art; the interface is in Brazilian Portuguese.

Open `index.html` in a browser (it also works from `file://`). Play against bots on your own, or create an online room and send the link or QR code. Phones and computers play together.

## Modes

- **Percurso aleatório** (random obstacle course): a seeded generator builds a fresh course every round (3, 5 or 10 rounds). Arrival order scores 5/3/2/1 and dying scores 0. Difficulty is Fácil, Médio or Insano.
- **Party Run** (2+ hamsters, humans or bots): each run, everyone picks an item from a box, places it on the map at the same time, then runs.
  - A completed run is worth +3, plus +1 for arriving first.
  - Each death of *another* player caused by your obstacle is worth +1. That includes falls within 3 s of being hit by it.
  - Dying to your own obstacle never scores.
  - The host sets a points limit or a runs limit.
  - The demolition bomb, which clears placed pieces nearby, turns up in about a quarter of the boxes, and more often as the map fills with pieces.
- **Corrida das Amêndoas** (almond race): steal almonds, carry them home in your cheeks (up to 4) and drop them in the cage. Hits and bites knock almonds loose for anyone to grab. Traps are random, or placed by the players, with optional waves every 60 s. The most almonds when time runs out wins.
- **Treino livre** (sandbox): spawn any obstacle in front of you and test the gore.

**Regeneração** (in the mode board, on by default; the host can turn it off): 1.5 s after the last hit, the body starts mending. Hp comes back at about 12% per second, wounds close, and eyes, teeth and bones mend. Lost parts grow back one at a time: the belly first (a hamster cut in half grows its back half behind it), then the bum, the legs, the tail, the cheeks and the ears. In about 10 s even the worst survivable state is as good as new. Death is still death.

**PvP** (in the mode board, on by default; the host can turn it off): with it off, nobody can bite, shove or pull another hamster, and bots only ever help. You can still carry a fallen hamster, but a long press sets it down instead of throwing it.

Every run starts with a 2 s truce: nobody can bite, shove or grab while everyone leaves the start line.

Everyone meets in **the Gaiola** (cage), a playable lobby with:
- a wheel with a speed record;
- tubes between the floors;
- a water bottle and a seed bowl (seeds make the belly fatter for a while);
- almonds to spit at others;
- a house to sleep in;
- a sand bath, a seesaw, a rope bridge, a ladder and a gnawing block;
- a mirror (customization), the mode board, the bots den and the invite board.

Stand in the **LARGADA** booth to be ready. The match starts when every human is ready, or when the host forces it.

## Body and gore

Each hamster has these parts: head (eyes, teeth), cheeks, chest, belly, butt, tail and 4 legs. Each part has hit points and wound marks.

**Damage types:** cut, crush, pierce, burn, shock, explosion and bite. Landing from any height is harmless; falling off the map is not. Depending on the type and the amount, the hit part is:
1. scratched or bruised,
2. cut open or broken,
3. severed, burst or charred to crumbs.

**What you can survive:** almost everything.
- Lost legs make you limp, drag yourself, hop like a kangaroo or wriggle like a worm.
- Cut in half, you crawl on your front paws with your guts dragging behind.
- An eye can hang or pop. Broken teeth weaken your bite. A burst cheek can't carry almonds.

**What kills:** a ruined head, a ruined chest, or falling off the world. The dead float around as little ghosts until the next round.

**What's cosmetic and seeded per hit:**
- Wounds open onto fat, meat and bone, and blood runs down the fur from them. Stumps show a cross-section (fat, muscle, bone and marrow), and a hamster cut in half shows its spine, ribs and guts.
- Blood drops splat and streak on floors, run down walls, and soak into the fur of hamsters nearby.
- A pool spreads under every corpse. Crawling halves and sliding pieces smear trails, and maimed hamsters keep dripping from their stumps.
- Flying pieces keep their clothes. There are meat and fat chunks, bone splinters and organs: eyes with their nerve, a heart that keeps beating, lungs, liver, kidneys, guts, brain, teeth, ribs and vertebrae.
- Bloody saws fling blood as they spin, and presses and rolling pins squash hamsters into pancakes.
- Onomatopoeia and screen shake.

A stuck, wriggling hamster nobody carries is rescued after a while in modes that respawn anyway.

**The cage is safe:** you can scratch and cut there, but nothing gets severed and nobody dies.

## Controls

| Action | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | A/D or ←/→ | left stick (left side of the screen) | left stick or d-pad |
| Jump | Space, W or ↑ | PULAR | A |
| Use (wheel, tube, water, food…) | W or ↑ next to it | push the stick up | Y or stick up |
| Drop through a platform | S or ↓ | stick down | stick down |
| Climb a wall (in the air, hold toward it; down slides) | A/D toward the wall, W or ↑ | stick toward the wall | stick toward the wall |
| Leap off a wall | Space | PULAR | A |
| Bite | J or Z | MORDER | X |
| Push (tap); pull (hold, release throws) | K or X | AGARRAR | B |
| Carry a fallen hamster on your back (tap); put it down (tap again) or throw it (hold, PvP on) | K or X | AGARRAR | B |
| Pause | Esc or P | ⏸ | Start |
| Place an item (Party Run) | mouse and click (or Enter); R, Q, right-click or the wheel rotates | drag a finger, COLOCAR / GIRAR | stick, A / B or X |

**Climbing:** jump at a wall and hold toward it to cling. Holding into the wall (or up) climbs, letting go of the stick hangs on, and down slides. Jump leaps off, and reaching the top pulls you over the edge. Climbing has its own stamina, the bar over the hamster: a full bar climbs for about 1.8 s (≈ 8 tiles) or hangs on for about 4.5 s, and it refills only on the ground. When it runs out the hamster lets go and falls. Bots don't climb.

Settings cover fullscreen (also on the title screen), volume, music, sharpness (view height), gore intensity, blood style and screen shake. Safari on iPhone cannot make a page fullscreen: add the game to the home screen instead. Settings, nickname and look are saved in `localStorage`.

## Online rooms

- **Creating a room:** the host opens a [PeerJS](https://peerjs.com/) peer with the id `hamsterrivel-<CODE>`, where CODE is 6 characters.
- **Inviting:** the invite is `index.html#sala=CODE`. It has a copy button, Web Share on phones and a QR code.
- **How a match runs:**
  - The host's browser runs the authoritative world.
  - Guests send their inputs at 60 Hz.
  - The host sends events (hits with the wounded body, deaths, scores, placements) on a reliable channel.
  - The host sends snapshots at 20 Hz on an unordered channel.
  - Each guest shows the other hamsters 100 ms behind. Its own hamster is predicted, then re-simulated from the host's state on every snapshot.
- **Joining:** up to 8 hamsters, humans and bots. Someone who joins mid-match watches, and plays from the next round (course), the next item pick (Party Run) or straight away (almond race, sandbox).
- **Network:** on the same Wi-Fi the two devices connect directly; the internet is only used to introduce them. Some strict networks block direct connections, and then joining fails with a message.
- **No host migration:** if the host leaves, the room ends.

### Testing without the public server

URL parameters:

- `?peerhost=HOST&peerport=PORT&peerpath=/&peersecure=0` switches to another PeerJS server. For example, run `npx peer --port 9000 --host 127.0.0.1` and open `index.html?peerhost=127.0.0.1&peerport=9000&peersecure=0`.
- `?transport=local` replaces WebRTC with a `BroadcastChannel`. The room then only works between tabs of the same browser.
- `?pred=0` turns off the guest's prediction.

The invite link keeps these parameters.

## Files

```
index.html        page shell and script order
style.css         HTML interface over the canvas
js/core.js        HR namespace, math, seeded RNG, constants
js/physics.js     tile and platform collision, platform controller, jiggle springs, verlet
js/damage.js      body parts, damage table, death and locomotion rules (pure logic)
js/hamster.js     movement, jiggle, bite / push / pull / carry / throw
js/world.js       the authoritative world: obstacles, hazards → damage, items, events
js/obstacles.js   obstacle catalog (hazards, solids, forces, danger prediction for bots)
js/levels.js      level format, course generator, Party Run and almond maps
js/lobby.js       the cage and its stations
js/modes.js       cage, sandbox, course, Party Run and almond race; scoring
js/bots.js        nav graph, pathfinding, hazard timing, behaviours per mode, trap placement
js/net.js         transports, host and guest sessions, interpolation and prediction
js/sprites.js     procedural pixel art: hamsters, outfits, tiles, obstacles
js/gore.js        blood, decals, gibs, organs, onomatopoeia
js/render.js      low-res buffer with integer scaling, camera, layers, bitmap font
js/input.js       keyboard, mouse, gamepad and touch → one input frame per tick
js/customize.js   profile, look and settings persistence
js/ui.js          menus, invite and QR, HUD, results, settings
js/audio.js       synthesized sound effects and music
js/main.js        boot, fixed 60 Hz simulation, roles (offline / host / guest), match flow
vendor/           peerjs.min.js and qrcode.js, with their licences
docs/             design document and implementation plan
tests/            node --test
```

## Tests

The logic files load into a Node `vm` without a browser:

```
node --test tests/*.test.js
```

Use the glob: `node --test tests/` would also pick up the `load.js` helper.

What the tests cover:
- damage outcomes per type and amount;
- death rules, surviving a bisection, and locomotion after losses;
- the safe cage;
- Party Run and almond scoring;
- deterministic, always-reachable courses;
- bots finishing hazard-free courses;
- online sessions over an in-memory transport: joining, prediction, wounds, late joins, leaving, kicks, a full room, wrong codes and Party Run cursors.
