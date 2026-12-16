// scenes/codex.js — the book: kinds of bird met so far, the gene atlas, feats, and how to play.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng } = RB.core;
  const ui = RB.ui, pal = RB.pal, common = RB.common, GN = RB.genome;
  let S, tab, back, samples = null;
  let mvSel = 0, demo = null, cam = null; // the Moves tab: the move picked, its replay and the replay's camera
  const who = {}; // move id -> the kinds whose sample bird has it

  const HELP = [
    ['The day', 'Feed your birds (the feeder holds grain for the night; food shops sell it loose or in sacks of 100; tap the feeder to choose how much to pour in), then drive out. The day (6:00 to 19:00) lasts six minutes and so does the night, on the map, in the yard and at Sunset Roost, and hours cannot be skipped (only in a sandbox game: tap the clock to wait). Sleep at home to start the next day: birds age, eggs are laid and hatch, shops restock. Tap a bird for its card: its Family tab shows its parents and its young. With a training dummy, a bird trains once a day (3% a session, up to 35%; training weights make it 4.5%): strength, reflexes, wind, nerve or toughness (taking blows from the dummy, for more health and a higher Toughness number), and a tonic gives it two more sessions that day, once a day.'],
    ['Catching', 'Birds of prey catch birds now: every game starts with Flecha, a trained falcon, in the truck\'s hawk box and the glove to fly her from. Pick up the glove (or press 1; tap it again for your next bird of prey), take its hood off (the button above the glove, or F) and tap a wild bird: each one in reach shows the chance. Your bird really flies after it, as fast as its numbers let it, and tires as it goes. Its own weight class or lighter, it brings it back; one class heavier, it knocks it down and pins it, and you have a few seconds to drive over and take it before it breaks free; two classes heavier only a well-trained bird manages that. Titanweights only a Haast\'s eagle takes. Each bird of prey makes 10 catches a day (misses do not count), 3 more with each glove upgrade from the Falconer\'s Tent (five levels), and as many as you like with the silver glove, Old Bira\'s prize. Heavy nets catch people, and Heavy-, Titan- and Colossalweight birds: anything lighter slips through the gaps. Heavy- and Titanweights can be had either way; Colossals and people only with a net. Tire big ones out by chasing, lure them with seed, or trap them in holes you dug. Some fly, some run, some charge the truck (they bump it and run off; it does not stop you). Birds you set free live on near where you let them go, under their own names: catch one again and it is the same bird. They keep growing older out there, and die of old age the night after their last day. Their genes join the wild too: now and then a wild one born nearby carries some of them.'],
    ['Fighting', 'Load fighters into the truck and enter a bout at an arena. They fight on their own: body shape, weapons, wind and nerve decide it. Long-legged waders (herons, cranes, flamingos, spoonbills...) answer a foe that falls back with a flying kick that knocks it flat and slams it into the wall, and impact frames flash when it lands (Settings can switch them off). A bird that goes down is given room to get up, unless you shout Sic \'em. A bout lasts about twenty-five seconds, whatever the size of the birds. Eight neighbours watch from outside the pit, four on each side, cheering for the bird on their side. A weight class also caps a bird\'s physical numbers (power, toughness, stamina): 75 for a Gnat, up to 300 for a Titan (50 to 250 kg) and 400 for a Colossal (over 250 kg: giants and lab-made monsters, nothing that grows that big on its own); speed stays within 100. An ordinary wild bird shows about half of its class\'s cap: breeding and training take it the rest of the way. You shout three commands, each with a cooldown, and you can bet: the favourite pays little, the underdog a lot. Lose a bout (your bird, or your bet) and be left with less than $15, and it is off to muck out Dona Cida\'s henhouse; spending it all at the shops sends you nowhere. Your bird fights only birds of its own weight class or the next one up (a Middleweight takes on Middle- and Heavyweights, nothing else). Win enough at an arena and its boss will face you. A title is held by the bird that won it: if that bird retires or leaves you, a new champion claims it a day later, and you can beat them to win it back. Nobody falls out of a ring: each arena has a twist of its own (grain tossed in, a mud bog, gusts of wind, the lights going out, best of three rounds, where a knockout takes the round). Beating Old Bira, the first boss, earns the silver glove (Old Tibúrcio hands it over): no daily limit on catches for any bird of prey, and none bates off it; Dona Zefa, the second, a golden shovel that digs ten holes a day.'],
    ['Arenas', 'The arenas open one after another: the Backyard Pit, the County Ring out on the savanna, the City Arena, the Cellar (at night) and the Grand Ring, each once you have been champion of the one before (a sandbox game opens them all). The birds you fight there belong to the neighbours who live around each arena: every day about half of their birds that are fit to fight are on the cards, in order of weight, so a class may have several, and the higher the arena the heavier the birds. Every arena also keeps birds of its own, from the circuit: one fills any weight class the neighbours leave empty that day, so there is a bout in every class. The rest of the neighbours\' birds fight each other in the exhibitions you can watch and bet on, until all of them have fought. A neighbour\'s Ring birds tab shows their birds. They grow old and retire, and new ones arrive, caught, bought or raised at home; a bird you sell or trade to a neighbour may fight for them. The arenas never buy or sell, but their Trade tab swaps one of their own birds for one of yours of the same weight class that is about as good or better (no money changes hands). Thirty households now live around the five arenas, six to each.'],
    ['Trust', 'Trust is built, not bought. Training together, fighting side by side, drills, hunts, fishing trips and races all raise it; grain does not, and worms only a little, twice a day at most. A night gone hungry loses some. A trusting bird obeys your shouts in the ring, and a trusting bird of prey hunts better and no longer bates off the glove.'],
    ['Falconry', 'Old Tibúrcio\'s Falconer\'s Tent, up in the highlands, sells falcons, owls and eagles and the glove upgrades. A bird of prey has a Hunter tab on its card with four numbers of its own: fly speed, stamina, agility (how sharply it turns) and burst (how fast it reaches full speed). Its size sets their limits: the little ones fly fastest (170 to 220), the big ones have the most stamina (150 to 180) and a little more burst, but turn less sharply. Trained, any of them flies far faster than the birds it hunts. Each bird has its own hood, in the colours you choose: hooded, it sits on the glove, will not fly, and gets its wind back much faster. Retired birds go on hunting but drill no more; eternal vigor lets them drill again and raises their limits by 10%. Only the truck\'s hawk box (three birds) hunts on the map; at home they live in the house, in four cages: the first is Flecha\'s, who is yours for good (she cannot be sold, traded, set free or lost). At the Flying Field next door, three drills a day for each bird, each a minigame: Lure chase (tap as it reaches the lure), Long flights (hold to keep its pace in the green), Hidden lure (tap the lure before it hides) or Quick starts (tap at his HUP!). A drill adds 4% however it goes, 6% played well and 8% played excellently, up to 40%.'],
    ['Fishing', 'Fish from the boat, on a lake or at sea, with the birds of its fishing cabin: tap a bird, then a school. Webbed feet, a long bill or a pouch, a keen eye make a good fisher: pelicans, gulls, penguins, cormorants, herons and the like. At home they have a fishing room in the house. Seu Tainha\'s Fishing Ranch, on the beach south of the city, sells the fishing collar, fish bait (schools come three times as fast for an hour), the chum bucket (bigger schools) and the fish finder (more big fish). Race the ranch\'s regulars once a day (first to five fish) with a bird from the truck\'s cage or the fishing cabin, and sell your catch there for the full price.'],
    ['Fishing from the boat', 'The truck is a boat on the water: on a lake, Enter the lake; at sea (once it is open), Fish here. Put fishing birds in the boat\'s fishing cabin (from their cards, or on the map by dragging them from the truck\'s cage into the cabin\'s panel, under the hawk box: the truck button, or C), tap one, then a school of fish: it dives, fishes and brings its catch back into the hold. Deeper fish are worth more. A bird\'s Fishing tab shows its Precision, Quantity, Capacity and Depth. A great cormorant needs a fishing collar (the ranch sells them) until it trusts you completely. Biu\'s Garage sells a bigger cabin, a bigger hold and a faster boat once the sea is open.'],
    ['Sideshow', 'Three contests, each against three of the neighbours\' birds, and each happens live: the Dash, a race down four lanes; High Hop, two jumps each, the best one counting; and the Pageant, a walk down the red carpet for three judges and their cards. Nothing is decided before the start. Skip, or 2x and 4x speed, if you are in a hurry. First place takes the prize.'],
    ['Breeding', 'Drag a male and a female into a nest and sleep. The egg takes after both: every gene has two copies, one from each parent. Different kinds can cross, less reliably. Chicks grow up in a couple of days.'],
    ['Digging', 'A shovel digs anywhere on the map: coins, relics, worms, fuses, now and then mysterious bones. Red crosses mark sure finds. Fossils lie only on the islands out at sea and at the Bone Quarry, east of the Sideshow, where nobody digs: brush the dust away in the roped-off pit, one spot at a time and gently (brush too hard over a fossil, bones or a shard and it cracks; three cracks and it falls apart). Two finds in five there are fossils, among them the giant elephant bird and three dinosaurs; the rest are mysterious bones, relics, or dust. Islands hold fossils found nowhere else, Pteranodon among them, and Gastornis lies under farmland islands. Mysterious bones are no fossils: the Lab reads their DNA and brings back the bird they were. Holes trap small animals and fill back in overnight.'],
    ['The lab', 'Three fuses bring the lab to life. Every gene is mapped, and the genes that work together glow green when you pick one. The lab can change a creature\'s sex, too. A creature\'s genome has to be read once before you can work on it ($40). Extract one into a beaker, or copy a whole genome, edit any base at the CRISPR bench ($15 a cut) (its cutting mini-game can be switched off in Settings), and inject it into another creature or an egg ($50, a clone $250): a single gene goes back into the copy it came from (A or B), or the other one, or both. In a sandbox game the lab is free. The Guide tab says what every kind of gene does. The Chamber pools the DNA of as many birds as you like (two at least), and people too, into one beaker ($150): inject it ($250) to make an amalgam of them all. In a sandbox game the Studio puts every trait on a slider, a switch or a pick list. Four fossil fragments rebuild a lost species.'],
    ['People', 'Every neighbour buys birds, sells a few of their own and takes yours in trade; collectors also buy relics and trainers challenge you. The Curio Aviary in town sells the strangest birds there are. You can net them too, with a heavy net, even shopkeepers indoors (tap their portrait). The sheriff takes a dim view, but the heat dies down in a night per person netted (three nights at most). A place with nobody minding it can be given to any person you netted, or to a bird, which wakes up sentient and carries on the trade.'],
    ['BFC', 'Brazil\'s Fried Chicken pays by the kilo for any bird you are done with, at the counter or through the BFC truck parked in your yard: drag a bird into it and it drives off with it that night, out of sight until then (tap the truck to take one back out if you change your mind). Coronel Galo runs it, a rooster-man in a white suit, a planter\'s hat and a cane: he can be netted at his own counter, and BFC stays shut until he is back or someone else runs it.'],
    ['Night', 'After dark the day birds roost and the night birds take their place: owls, kiwis, nightjars, potoos, kakapos, thick-knees, frogmouths, oilbirds, boat-billed herons and more.'],
    ['The open sea', 'The truck is a boat on the water, but it keeps to the lakes until you win the Grand Ring and pay off the bank: then drive into the sea and sail off. The sea never ends, and every island has its own land, its own race of birds, and maybe a village or an arena. A big island of each land rings the mainland. Out on open water, flocks of sea birds pass over, feed or rest on the swell. Albatrosses, frigatebirds, puffins, boobies and tropicbirds live only out there. A sandbox game starts with all of it, every island a sail away, endless items and endless fossils.'],
    ['Breeding islands', 'Out at sea, claim an island nobody lives on ($500) or raise a new one in open water ($2500). Leave birds (or people you netted) at its field station and they breed on their own, generation after generation, and grow old there; the station sorts them by any number, age, weight or size. BFC\'s island contract has its van take the birds of an age you set from the islands you choose, every night. Stay a while (up to a month at once) to watch the generations go by. Leave odd mushrooms or isotopes and the island turns radioactive: the young come out mutated and deformed. It fades each night, or pay for a clean-up.'],
    ['The map', 'Out on the road, the − + buttons above the shovel (or the wheel) let you see up to twice as far. On the big map, zoom with the buttons, the wheel or a pinch, and drag to look around. Markers puts pins on the kinds of place you want (arenas, fossils of each kind, sea birds...) and an arrow on the road points to the nearest. Tap a place on the mainland and Drive there takes you straight to it, a few hours on the road. Islands you have landed on can be sailed to straight from the map, and Home brings the chart back to the mainland so you can sail home from however far out. Tap a rider in the truck to give it something from the bag or dress it, wherever you are. Staying out all night costs nothing: the new day starts where you are.'],
    ['Habits and happenings', 'Many birds have a habit of their own once grown (on their card): circles, chasing, staring, singing at odd hours, or a grudge against one bird. Now and then two birds square off, and if neither backs down their kicks meet in mid-air: impact frames, and both fly into the walls at either end of the yard, which shakes (no harm done). A wild bird that wanders in is charged by your most aggressive bird, which always beats it; then keep it or let it go. And your birds find things in the grass: tap the ? for an item, something to wear, money or a mystery egg.'],
    ['Electronic incubator', 'Sold among the upgrades at Feed & Seed. It hatches any egg in about six hours: from your nests, found in the yard, or rebuilt at the lab. Tap it to put eggs in; hours pass as you play, in the yard or out on the map, and overnight. Upgrades: room for 4, room for 6, then instant hatching. The old nest incubator is now the nest heat lamp: nest eggs hatch a day sooner.'],
    ['Hall of Fame', 'The board by the gate keeps the birds you put to use (fought with, entered in the sideshow, or caught with outstanding numbers), sorted into tabs: champions, fighters, records, sideshow stars, talents, retired standouts and curious stories. Birds born on your islands only count once you take them home, and then like any other. Each has a biography, and stays after it is gone.'],
    ['Wardrobe', 'Tap a bird and Wear: a hat, something for the face, the neck, the back, the feet and the tail, plus one piece of fighting kit. Madame Odete sells most of it; some pieces are prizes for feats.'],
    ['Legends', 'Shades, a legendary Brahma in round mirror shades and suede sneakers, is out on the mainland only now and then (look for the gold star): net him and he is yours for good. Until then, he claims the Grand Ring whenever your champion there retires or leaves you. And on a rare night at home, Furacão comes: a speckled game rooster who stands on one leg on the Hall of Fame board in a blazing golden aura, blesses your weakest bird for good (stronger, quicker, tougher, braver, with a thunder strike in the ring) and vanishes in a bolt of lightning.'],
    ['Old age', 'A bird that reaches the end of its lifespan retires instead of dying: no more fights, nests, training or shows. Take it to Sunset Roost, just north-west of home, where Dona Nina looks after retired birds for free in a big fenced yard: they wander about, come running when she scatters grain, and sleep on the straw at night while she is indoors. You can visit them, or take one home again. The Night Market\'s tonic of eternal vigor keeps a bird alive and breeding for ever (in a sandbox game, fighting and showing too).'],
  ];

  function sample(id) {
    samples = samples || {};
    if (!samples[id]) samples[id] = RB.pheno.express(RB.species.make(id, new Rng(RB.core.hashStr(id)), { sex: 'M', sport: 0 }));
    return samples[id];
  }

  // the kinds (their sample birds) that have a move
  function whoHas(id) {
    if (!who[id]) who[id] = RB.species.IDS.filter((k) => !RB.species.SPECIES[k].person && RB.moves.has(sample(k), id));
    return who[id];
  }
  function whoText(id) {
    const ks = whoHas(id), seen = ks.filter((k) => S.codex.species[k]), unseen = ks.length - seen.length;
    if (ks.length > 30) return 'Nearly every bird' + (id === 'peck' ? ' with a bill.' : ' with wings worth the name.');
    const names = seen.map((k) => RB.species.nameOf(RB.species.SPECIES[k], 'M'));
    if (unseen) names.push(unseen + (unseen > 1 ? ' kinds' : ' kind') + ' you have not met yet');
    return (names.length ? names.join(', ') : 'No kind you know') + '. And any cross whose body is built for it.';
  }
  function pickMove(i) { mvSel = i; demo = RB.movedemo.make(RB.moves.IDS[i]); cam = null; }

  // the replay: the bird and the rag-doll gamecock in a little pit, the camera following them
  function drawReplay(ctx, x, y, w, h) {
    const f = demo.fight, L = f.L, F = f.fighters, R0 = F[0].rag, R1 = F[1].rag;
    const top = Math.max(L * 1.3, -Math.min(R0.head.y, R1.head.y, R0.H.y) + L * 0.4), span = Math.abs(R0.midX() - R1.midX()) + L * 1.8;
    const zt = Math.min(w / span, h * 0.8 / top), cx = (R0.midX() + R1.midX()) / 2;
    if (!cam) cam = { x: cx, z: zt };
    cam.z += (zt - cam.z) * 0.08; cam.x += (cx - cam.x) * 0.12;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#cfe6e2'; ctx.fillRect(x, y, w, h);
    ctx.translate(x + w / 2, y + h * 0.84); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, 0);
    const E = f.edge;
    ctx.fillStyle = '#b98a5a'; ctx.fillRect(-E * 3, -L * 1.2, E * 6, L * 1.2); // the pit's boards, its walls darker
    ctx.fillStyle = '#9c7048'; for (let k = -E * 3; k <= E * 3; k += L * 0.8) ctx.fillRect(k, -L * 1.2, L * 0.05, L * 1.2);
    ctx.fillStyle = '#7a5434'; ctx.fillRect(-E - L * 0.12, -L * 1.25, L * 0.12, L * 1.25); ctx.fillRect(E, -L * 1.25, L * 0.12, L * 1.25);
    ctx.fillStyle = '#e2c98f'; ctx.fillRect(-E * 3, 0, E * 6, L * 2); // sand
    for (const ft of F) { const surf = f.world.surfaceAt(ft.rag.midX(), ft.rag.midY() - 1); if (surf !== null) RB.art.drawShadow(ctx, ft.rag.midX(), surf + 1, ft.P.TL * 0.55); }
    RB.art.drawCreature(ctx, F[1].P, R1.getPose(), {});
    RB.art.drawCreature(ctx, F[0].P, R0.getPose(), {});
    ctx.restore();
    ui.text('replay', x + w - 8, y + 16, { size: 10, align: 'right', bold: false, color: pal.grey });
  }

  RB.scenes.codex = {
    enter(args) { S = RB.game.S; tab = 0; back = args.back || 'coop'; pickMove(mvSel); },
    update(dt) { if (tab === 3 && demo) demo.step(Math.min(dt, 0.05)); },
    draw(ctx) {
      const v = ui.view;
      ctx.fillStyle = pal.cream; ctx.fillRect(0, 0, v.w, v.h);
      ui.rect(0, 0, v.w, 50, pal.ink);
      ui.icon('book', 26, 25, 24, pal.mustard); ui.text('Codex', 48, 31, { size: 17, color: pal.white });
      if (ui.btn(v.w - 96, 6, 88, 38, 'Back', { icon: 'left', fill: pal.coral, size: 13, key: 'Escape' })) RB.game.go(back);
      const bw = Math.min(v.w - 16, 700), b = { x: (v.w - bw) / 2, y: 58, w: bw, h: v.h - 66 };
      const names = ['Birds', 'Genes', 'Feats', 'Moves', 'How to play'], tw = Math.min(120, (b.w - 24) / 5);
      names.forEach((n, i) => { if (ui.btn(b.x + i * (tw + 6), b.y, tw, 32, n, { fill: tab === i ? pal.ink : pal.paper, color: tab === i ? pal.white : pal.ink, size: 12, flat: true })) { tab = i; RB.audio.play('click'); } });
      const y0 = b.y + 40, h = b.h - 40;
      if (tab === 0) {
        // living kinds first, the extinct ones (fossils only) at the end
        const ids = RB.species.IDS.filter((id) => !RB.species.SPECIES[id].person).sort((a, b) => (RB.species.SPECIES[a].extinct ? 1 : 0) - (RB.species.SPECIES[b].extinct ? 1 : 0)), cols = Math.max(3, Math.floor(b.w / 112)), cw = b.w / cols, rows = Math.ceil(ids.length / cols);
        ui.list('codexBirds', b.x, y0, b.w, h, rows, cw + 14, (r, x, y) => {
          for (let c = 0; c < cols; c++) {
            const id = ids[r * cols + c]; if (!id) break;
            const sp = RB.species.SPECIES[id], seen = S.codex.species[id], bx = x + c * cw;
            common.portrait({ P: sample(id) }, bx + 3, y + 3, cw - 10, cw - 10, { fill: seen ? pal.paper : pal.soft, draw: seen ? {} : { sil: '#c9bda3' } });
            ui.text(seen ? RB.species.nameOf(sp, 'M') : sp.extinct ? 'extinct ???' : '???', bx + cw / 2 - 2, y + cw + 5, { size: 11, align: 'center', maxW: cw - 8, color: seen ? pal.ink : pal.grey });
          }
        });
      } else if (tab === 1) {
        const groups = {};
        for (const g of GN.GENES) { if (!g.trait) continue; const grp = GN.TRAITS[g.trait].group; (groups[grp] = groups[grp] || []).push(g); }
        const keys = Object.keys(groups), lines = [];
        const title = { body: 'Body', head: 'Neck and head', beak: 'Beak', legs: 'Legs and feet', wings: 'Wings and tail', crest: 'Comb and crest', colour: 'Colour', vigour: 'Vigour', mind: 'Mind', life: 'Life', odd: 'Oddities' };
        for (const k of keys) { const known = groups[k].filter((g) => RB.lab.known(S, g.idx)); lines.push({ head: title[k] + '  ' + known.length + '/' + groups[k].length, frac: known.length / groups[k].length }); lines.push({ text: known.length ? known.map((g) => g.name + ' (' + (g.chr === GN.Z_CHR ? 'Z' : g.chr + 1) + ')').join(', ') : 'Nothing known yet.' }); }
        ui.text('Every one of the ' + GN.N_GENES + ' genes is mapped. See any creature\'s genome at the lab.', b.x + 4, y0 + 12, { size: 12, bold: false, maxW: b.w - 8 });
        const flat = [];
        for (const ln of lines) { if (ln.head) flat.push(ln); else for (const w of ui.wrap(ln.text, b.w - 16, 11, false)) flat.push({ text: w }); }
        ui.list('codexGenes', b.x, y0 + 20, b.w, h - 20, flat.length, 17, (i, x, y, w) => {
          const ln = flat[i];
          if (ln.head) { ui.text(ln.head, x + 4, y + 13, { size: 12 }); ui.bar(x + w - 110, y + 5, 96, 7, ln.frac, pal.plum); }
          else ui.text(ln.text, x + 8, y + 12, { size: 11, bold: false, color: pal.grey });
        });
      } else if (tab === 2) {
        const ids = Object.keys(common.ACH);
        const st = S.stats;
        ui.text('Bouts ' + st.fights + ' · wins ' + st.wins + ' · caught ' + st.caught + ' · hatched ' + st.bred + ' · holes ' + st.dug + ' · earned $' + st.earned, b.x + 4, y0 + 12, { size: 11, bold: false, maxW: b.w - 8 });
        ui.list('codexFeats', b.x, y0 + 20, b.w, h - 20, ids.length, 44, (i, x, y, w) => {
          const a = common.achShown(S, ids[i]), got = S.codex.ach[ids[i]];
          ui.rect(x, y + 2, w - 6, 40, got ? pal.paper : pal.soft, 8);
          ui.icon(got ? 'trophy' : 'lock', x + 22, y + 22, 20, got ? pal.mustard : pal.grey);
          ui.text(a[0], x + 44, y + 19, { size: 13, color: got ? pal.ink : pal.grey }); const prize = RB.items.UNLOCKS[ids[i]];
          ui.text(a[1] + (a[3] && !got && a[3](S) ? ' (' + a[3](S) + ')' : '') + (prize ? ' · Prize: ' + RB.items.ITEMS[prize].name : ''), x + 44, y + 34, { size: 10, bold: false, color: pal.grey, maxW: w - 54 });
        });
      } else if (tab === 3) {
        // every move: pick one, see it on the rag-doll gamecock, read what it does and who has it
        const ids = RB.moves.IDS, side = b.w >= 520, cols = side ? 6 : 3, gw = (b.w - (cols - 1) * 5) / cols, gridH = Math.ceil(ids.length / cols) * 34 + 4;
        ids.forEach((id, i) => { if (ui.btn(b.x + (i % cols) * (gw + 5), y0 + Math.floor(i / cols) * 34, gw, 29, RB.moves.MOVES[id].name, { fill: mvSel === i ? pal.teal : pal.paper, color: mvSel === i ? pal.white : pal.ink, size: 11, flat: true })) { pickMove(i); RB.audio.play('click'); } });
        const id = ids[mvSel], m = RB.moves.MOVES[id], ry = y0 + gridH, room = h - gridH;
        // wide: the replay on the left and the words beside it; narrow: the words under the replay
        const rw = side ? Math.round(b.w * 0.56) : b.w, tx = side ? b.x + rw + 12 : b.x + 4, tw = side ? b.w - rw - 14 : b.w - 8;
        const textH = 30 + ui.wrap(m.text, tw, 12, false).length * 15.6 + 6 + ui.wrap('Who has it: ' + whoText(id), tw, 11, false).length * 14.3;
        const rh = side ? Math.min(room - 4, 300) : Math.max(110, Math.min(260, room - textH - 8));
        drawReplay(ctx, b.x, ry, rw, rh);
        let ty = side ? ry : ry + rh + 8;
        ui.text(m.name, tx, ty + 14, { size: 16 });
        ty += 20;
        ui.text(common.moveMeta(id), tx, ty + 10, { size: 11, bold: false, color: m.once ? pal.coral : pal.grey }); ty += 16;
        ty += ui.para(m.text, tx, ty, tw, { size: 12 }) + 6;
        ui.para('Who has it: ' + whoText(id), tx, ty, tw, { size: 11, color: pal.plum });
      } else {
        const flat = [];
        for (const sec of HELP) { flat.push({ head: sec[0] }); for (const w of ui.wrap(sec[1], b.w - 16, 12, false)) flat.push({ text: w }); flat.push({ text: '' }); }
        ui.list('codexHelp', b.x, y0, b.w, h, flat.length, 17, (i, x, y) => { const ln = flat[i]; if (ln.head) ui.text(ln.head, x + 4, y + 13, { size: 13, color: pal.teal }); else ui.text(ln.text, x + 4, y + 12, { size: 12, bold: false }); });
      }
    },
  };
})();
