// common.js — pieces the scenes share: the top HUD, the sky, creature portraits, the creature
// card, pick-a-creature lists, goals and achievements.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, smooth, lerp } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state;
  const common = {};
  RB.scenes = RB.scenes || {};

  common.fmtTime = (h) => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return hh + ':' + (mm < 10 ? '0' : '') + mm; };
  common.fmtKg = (kg) => (kg < 1 ? Math.round(kg * 1000) + ' g' : kg < 10 ? kg.toFixed(1) + ' kg' : Math.round(kg) + ' kg');
  // dark from nightfall, and light again towards dawn for anyone still out after midnight
  common.night = (time) => smooth((time - 18.3) / 2.4) * (1 - smooth((time - 28.2) / 1.8));
  const rgbOf = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.slice(4, -1).split(',').map(Number));
  // Blend two colours given as #rrggbb or rgb(r,g,b).
  function mix(a, b, t) {
    const pa = rgbOf(a), pb = rgbOf(b);
    return 'rgb(' + pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',') + ')';
  }
  common.mix = mix;
  // Sky colours for the time of day.
  common.sky = function (time) {
    const n = common.night(time), dusk = clamp(1 - Math.abs(time - 18.6) / 1.6, 0, 1);
    return { top: mix(mix('#9fd9ea', '#f2a57b', dusk), '#1f2b4d', n), low: mix(mix('#d8f0ee', '#f7d49b', dusk), '#3a4a78', n), night: n };
  };
  // (a bird of prey wears its own hood when it is on: field.js)
  common.drawOpts = (c) => {
    const FD = RB.field, o = { hat: c.hat || (c.clothes && c.clothes.hat) || null, clothes: c.clothes || null, acc: c.acc || null };
    if (FD && c.g && c.train && !c.person && FD.hooded(c)) { const h = FD.hoodOf(c); o.hood = { leather: FD.HOOD_LEATHER[h.leather % FD.HOOD_LEATHER.length], plume: FD.HOOD_PLUME[h.plume % FD.HOOD_PLUME.length] }; }
    return o;
  };

  // A creature in a rounded tile.
  common.portrait = function (c, x, y, w, h, o) {
    o = o || {};
    const P = c.g && c.train ? ST.pheno(c) : c.P || c;
    ui.rect(x, y, w, h, o.fill || pal.soft, 10);
    const ctx = ui.ctx;
    ctx.save(); ui.rr(ctx, x, y, w, h, 10); ctx.clip();
    RB.art.drawFitted(ctx, P, x + 4, y + 4, w - 8, h - 8, Object.assign({ time: ui.time, f: o.f || 1 }, c.g && c.train ? common.drawOpts(c) : {}, o.draw || {}));
    ctx.restore();
    return P;
  };

  // ---- top HUD: money, day and time, heat. Returns the x where it ends.
  common.hud = function (S) {
    const v = ui.view;
    let x = 8;
    const chip = (w, draw) => { ui.rect(x, 9, w, 30, pal.shadow, 15); ui.rect(x, 6, w, 30, pal.paper, 15); ui.zone(x, 6, w, 30); draw(x); x += w + 6; };
    const mw = ui.width('$' + S.money, 15) + 38;
    chip(mw, (cx) => { ui.icon('coin', cx + 16, 21, 17); ui.text('$' + S.money, cx + 29, 26, { size: 15 }); });
    const ts = 'Day ' + S.day + ' · ' + common.fmtTime(S.time), tw = ui.width(ts, 13) + 36;
    const tx = x;
    chip(tw, (cx) => { ui.icon(S.time >= 19 ? 'moon' : 'sun', cx + 15, 21, 15, S.time >= 19 ? pal.plum : pal.mustard); ui.text(ts, cx + 27, 25.5, { size: 13 }); });
    if (ui.tapIn(tx, 6, tw, 30)) { RB.audio.play('click'); common.passTime(S); }
    if (S.heat > 0 && v.w > 420) chip(74, (cx) => { ui.icon('star', cx + 14, 21, 14, pal.coral); ui.bar(cx + 26, 17, 40, 8, S.heat / 100, pal.coral); });
    return x;
  };

  // ---- passing time: the clock chip in the HUD opens this. Only a sandbox game can skip hours; in a
  // normal game the clock just says how time goes.
  common.passTime = function (S) {
    if (!RB.state.canSkipTime(S)) {
      ui.message('Time', 'It is ' + common.fmtTime(S.time) + '. Time passes on its own: the day (6:00 to 19:00) lasts six minutes, and so does the night, out on the map, in your yard and at Sunset Roost. The Cellar and the Night Market open at 19:00.', null, { ok: 'OK' });
      return;
    }
    ui.open({ draw() {
      const box = ui.window('Pass time', 320, 236, {});
      if (!box) return;
      ui.para('It is ' + common.fmtTime(S.time) + '. The Cellar and the Night Market open at 19:00. The day lasts six minutes and so does the night; in a sandbox game you can wait instead.', box.x, box.y, box.w, { size: 12 });
      const wait = (to) => { S.time = Math.min(29.5, to); RB.audio.play('tick'); ui.close(); ui.toast('It is ' + common.fmtTime(S.time) + '.', pal.plum); };
      const y = box.y + box.h - 94;
      if (ui.btn(box.x, y, box.w, 42, 'Wait one hour', { icon: 'clock', disabled: S.time >= 28.9 })) wait(S.time + 1);
      if (ui.btn(box.x, y + 50, box.w, 42, S.time < 19 ? 'Wait until nightfall (19:00)' : 'It is already night', { icon: 'moon', fill: pal.plum, disabled: S.time >= 19 })) wait(19);
    } });
  };

  // ---- flat broke: off to muck out a henhouse for $50
  // Off to muck out Dona Cida's henhouse: only when a bout went against you (your bird lost, or your
  // bet did) and left you with less than $15 (S.mustMuck, set when the bout is settled: economy.afterLoss).
  common.checkBroke = function (S, back) {
    if (!S.mustMuck || RB.game.pending || ui.modals.length || RB.game.slot === undefined) return false;
    const why = S.money > 0 ? 'That bout cost you dear: $' + S.money + ' left, less than $' + RB.economy.MUCK_BELOW + '.' : 'That bout took your last coin.';
    ui.message('Flat broke', why + ' Dona Cida at Feed & Seed pays $50 to muck out her henhouse, and she is not fussy about who does it.', () => RB.game.go('chores', { back }), { ok: 'Grab a shovel', head: pal.brick });
    return true;
  };

  // ---- goals: one line telling a new player what to try next
  const GOALS = [
    ['Drive out (Map), pick up the glove, take off the hood (the button above it) and fly your falcon at a wild bird.', (S) => S.stats.caught >= 1],
    ['Win a bout at the Backyard Pit.', (S) => S.stats.wins >= 1],
    ['Put a male and a female in the nest and sleep.', (S) => S.stats.bred >= 1 || S.eggs.length > 0],
    ['Dig a hole with the shovel out on the map.', (S) => S.stats.dug >= 1],
    ['Beat Old Bira, boss of the Backyard Pit.', (S) => RB.economy.leagueOf(S, 'backyard').boss],
    ['Find three fuses and power up the Lab.', (S) => S.lab.power],
    ['Extract a gene and inject it into another creature.', (S) => !!S.codex.ach.inject],
    ['Beat the boss of every arena, then Madame Plume at the Grand Ring.', (S) => RB.economy.leagueOf(S, 'grand').boss],
    ['Pay off Big Wattle at the bank.', (S) => S.debt <= 0],
  ];
  common.goal = function (S) {
    while (S.goal < GOALS.length && GOALS[S.goal][1](S)) S.goal++;
    return S.goal < GOALS.length ? GOALS[S.goal][0] : null;
  };
  common.drawGoal = function (S, y) {
    if (RB.game && RB.game.settings && RB.game.settings.goals === false) return; // switched off in Settings
    const g = common.goal(S);
    if (!g) return;
    const v = ui.view, w = Math.min(v.w - 16, ui.width(g, 12) + 44), x = (v.w - w) / 2;
    ui.rect(x, y, w, 24, 'rgba(35,49,74,0.82)', 12);
    ui.icon('target', x + 14, y + 12, 12, pal.mustard);
    ui.text(g, x + 26, y + 12.5, { size: 12, color: pal.white, base: 'middle', maxW: w - 34 });
  };

  // ---- achievements
  const ACH = {
    catch1: ['Butterfingers no more', 'Catch your first creature.', (S) => S.stats.caught >= 1],
    catch10: ['A bird in the hand', 'Catch ten creatures.', (S) => S.stats.caught >= 10],
    win1: ['Beginner\'s pluck', 'Win a bout.', (S) => S.stats.wins >= 1],
    win10: ['Feathers will fly', 'Win ten bouts.', (S) => S.stats.wins >= 10],
    hatch: ['Nest egg', 'Hatch a chick.', (S) => S.stats.bred >= 1],
    vault: ['Project Eternal Crispy', 'Find what the Coronel keeps behind the sealed door.', (S) => !!(S.vault && (S.vault.roast || S.vault.nuggets))],
    hybrid: ['What is that?', 'Hatch a creature that looks like no single kind.', (S) => S.birds.some((c) => c.origin === 'born' && !ST.pheno(c).species.pure)],
    dig10: ['Dirt under the nails', 'Dig ten holes.', (S) => S.stats.dug >= 10],
    power: ['Let there be light', 'Power up the lab.', (S) => S.lab.power],
    inject: ['Mad science', 'Inject a gene.', null],
    crispr: ['Molecular scissors', 'Land a CRISPR edit.', null],
    fossil: ['Old bones, new tricks', 'Rebuild an extinct bird.', null],
    bones: ['Bare bones', 'Bring a bird back to life from a mysterious bone: the lab reads its DNA.', null],
    recipe: ['Secret Recipe', 'Send eleven birds to BFC.', (S) => S.bfc.sold >= 11],
    chores: ['Honest work', 'Muck out a henhouse for $50.', null],
    hybrid2: ['Love is blind', 'Hatch a chick from two very different parents.', (S) => S.birds.some((c) => c.origin === 'born' && RB.state.isCross(c))],
    kidnap: ['Finders keepers', 'Net a person.', (S) => S.stats.kidnapped >= 1],
    sweep: ['Ghost town', 'Net every single person on the mainland, shopkeepers and all.', (S) => !!(RB.game && RB.game.world) && ST.nettedAll(S, RB.game.world),
      (S) => (RB.game && RB.game.world ? ST.nettedCount(S, RB.game.world) + ' of ' + ST.mainlanders(RB.game.world).length + ' so far' : '')],
    birdtown: ['Bird town', 'Put a bird in charge of every house and business on the mainland, in place of the people.', (S) => !!(RB.game && RB.game.world) && ST.birdTown(S, RB.game.world) === ST.mainlanders(RB.game.world).length,
      (S) => (RB.game && RB.game.world ? ST.birdTown(S, RB.game.world) + ' of ' + ST.mainlanders(RB.game.world).length + ' places run by birds' : '')],
    rich: ['Feathered nest', 'Hold $5000 at once.', (S) => S.money >= 5000],
    clone: ['Send in the clones', 'Turn a creature into a clone with a whole-genome copy.', null],
    amalgam: ['Spare parts', 'Pool the DNA of several creatures in the lab\'s chamber and inject it: an amalgam.', null],
    roost: ['Golden years', 'Retire a bird to Sunset Roost.', (S) => (S.roost || []).length >= 1],
    storm: ['Eye of the storm', 'Be visited by Furacão, the rooster of the night, who blesses your weakest bird.', (S) => !!(S.furacao && S.furacao.n)],
    legend: ['Too cool for the coop', 'Net Shades, the legendary Brahma in mirror shades and suede sneakers. He is out on the mainland only now and then.', (S) => !!(S.legend && S.legend.caught)],
    twitcher: ['Twitcher', 'Meet fifteen kinds of bird.', (S) => Object.keys(S.codex.species).length >= 15],
    heads: ['Two heads are better', 'Own a two-headed creature.', (S) => S.birds.some((c) => ST.pheno(c).twoHeads)],
    champ: ['Champion of the Grand Ring', 'Beat Madame Plume.', (S) => RB.economy.leagueOf(S, 'grand').boss],
    free: ['Free as a bird', 'Pay off the whole debt.', (S) => S.debt <= 0],
  };
  common.ACH = ACH;
  // Feats the codex keeps to itself (name and all) until they are won: they would give a secret away.
  common.ACH_SECRET = { vault: true };
  common.achShown = (S, id) => (common.ACH_SECRET[id] && !S.codex.ach[id] ? ['???', 'A secret achievement.'] : ACH[id]);
  common.award = function (S, id) {
    if (S.codex.ach[id]) return;
    S.codex.ach[id] = true;
    ui.toast('Achievement: ' + ACH[id][0], pal.plum);
    for (const it of ST.grantUnlocks(S)) ui.toast('Unlocked: ' + RB.items.ITEMS[it].name + ' (in your bag)', pal.teal);
    RB.audio.play('found');
  };
  common.checkAch = function (S) { for (const id of Object.keys(ACH)) if (ACH[id][2] && !S.codex.ach[id] && ACH[id][2](S)) common.award(S, id); };
  common.discover = function (S, c) {
    const P = ST.pheno(c);
    if (P.species.pure && !P.person && !S.codex.species[P.species.id]) { S.codex.species[P.species.id] = true; ui.toast('New in the codex: ' + RB.species.nameOf(RB.species.SPECIES[P.species.id], P.sex), pal.teal); }
  };

  // ---- the creature card. actions(c) returns [{ label, icon, fill, fn, disabled }]
  const BARS = [['power', 'Power', pal.coral], ['speed', 'Speed', pal.teal], ['tough', 'Toughness', pal.brick], ['stamina', 'Stamina', pal.leaf], ['guts', 'Guts', pal.mustard], ['wits', 'Wits', pal.plum], ['fury', 'Fury', '#d7372f']];
  common.statusOf = function (c) {
    const out = [];
    if (ST.isRetired(c)) out.push(['Retired', pal.plum]);
    if (c.eternal) out.push([c.eternal === 2 ? 'Eternal vigor' : 'Eternal: breeds for ever', '#d9a21b']);
    if (c.rest > 0) out.push(['Dazed', pal.coral]);
    if (c.tired) out.push(['Worn out', pal.grey]);
    if (c.hp < 0.99) out.push(['Wounded ' + Math.round(c.hp * 100) + '%', pal.brick]);
    if (!c.fed) out.push([c.hungry > 0 ? 'Starving' : 'Hungry', c.hungry > 0 ? pal.coral : pal.mustard]);
    if (c.buff === 'chili') out.push(['Fired up', '#d7372f']);
    if (c.love) out.push(['In love', pal.coral]);
    return out;
  };
  // o.has(c): whether the creature is still there to show (default: it is one of your birds)
  // Tabs across the top of a window: returns the index picked (st.tab) and the height they take.
  common.tabs = function (st, names, x, y, w) {
    const tw = Math.min(120, (w - (names.length - 1) * 6) / names.length);
    names.forEach((n, i) => { if (ui.btn(x + i * (tw + 6), y, tw, 32, n, { fill: st.tab === i ? pal.ink : pal.soft, color: st.tab === i ? pal.white : pal.ink, size: 13, flat: true })) { st.tab = i; RB.audio.play('click'); } });
    return 40;
  };
  // A bird's card: the bird (Card), who its parents are and the young it has had (Family), and in a
  // sandbox game its numbers, set by hand (Edit).
  common.card = function (c, actions, o) {
    const S = RB.game.S, st = { tab: 0 };
    ui.open({ draw() {
      if (!(o && o.has ? o.has(c) : S.birds.includes(c))) { ui.close(); return; }
      const P = ST.pheno(c), v = ui.view, wide = v.w >= 560;
      const acts = (actions ? actions(c) : []).concat(ST.isColonel(c) ? [colonelPockets(S)] : []);
      const per = wide ? 4 : 2, rows = Math.ceil(acts.length / per), want = (wide ? 340 : 470) + rows * 46;
      const box0 = ui.window(c.name, wide ? 540 : 340, want, {});
      if (!box0) return;
      // a screen too short for the whole card (a phone on its side, with a second row of buttons): the
      // buttons sit closer, and the picture and the stat bars shrink to leave them room (Card tab, below)
      const tight = box0.h + 60 < want, step = tight ? 40 : 46, bh = tight ? 34 : 38;
      if (ui.tapIn(box0.x, box0.y - 46, box0.w - 44, 38)) ui.prompt('Rename ' + c.name, c.name, { max: 16, ok: 'Rename' }, (n) => { c.name = n; RB.game.save(); });
      const hawk = !c.person && RB.field && RB.field.isRaptor(c); // a bird of prey has a Hunter tab of its own
      const fisher = !c.person && RB.angling && RB.angling.isFisher(ST.pheno(c)); // and a fishing bird a Fishing tab
      const names = c.person ? ['Card'] : ['Card', 'Family', 'Moves'].concat(hawk ? ['Hunter'] : [], fisher ? ['Fishing'] : [], S.sandbox ? ['Edit'] : []);
      const th = names.length > 1 ? common.tabs(st, names, box0.x, box0.y, box0.w) : 0;
      const box = { x: box0.x, y: box0.y + th, w: box0.w, h: box0.h - th };
      const aw = (box.w - (per - 1) * 8) / per, ay0 = box.y + box.h - rows * step + 4;
      const actionRow = () => acts.forEach((a, i) => {
        if (ui.btn(box.x + (i % per) * (aw + 8), ay0 + Math.floor(i / per) * step, aw, bh, a.label, { icon: a.icon, fill: a.fill, disabled: a.disabled, size: 13 })) { RB.audio.play('click'); a.fn(c); }
      });
      const cur = names[Math.min(st.tab, names.length - 1)];
      if (cur === 'Family') { common.familyTab(c, box, wide, actions, ay0 - 6); actionRow(); return; }
      // the other tabs get the room above the buttons; one that cannot fit its numbers there (a great
      // cormorant's Fishing tab on a short screen) keeps the room, and its buttons stay on the Card tab
      if (cur === 'Hunter') { if (common.hunterTab(c, box, wide, ay0 - 6) <= ay0 - 4) actionRow(); return; }
      if (cur === 'Moves') { common.movesTab(c, box, wide, ay0 - 6); actionRow(); return; }
      if (cur === 'Fishing') { if (common.fishingTab(c, box, wide, ay0 - 6) <= ay0 - 4) actionRow(); return; }
      if (cur === 'Edit') { common.editTab(c, box, wide); return; } // (the actions stay on the other tabs: the numbers need the room)
      // the picture takes what the stat bars and the buttons leave (at most its usual size)
      const cols = wide ? 2 : 1, barRows = Math.ceil(BARS.length / cols), gap = wide ? 10 : 12;
      const pw = clamp(ay0 - 8 - barRows * 19 - gap - box.y, 72, wide ? 150 : 118);
      common.portrait(c, box.x, box.y, pw, pw);
      if (ST.isColonel(c)) { // his planter's hat: a glint now and then, and a tap turns it over
        if (Math.sin(ui.time * 1.6) > 0.93) { const gx = box.x + pw * 0.6, gy = box.y + pw * 0.14, k = (Math.sin(ui.time * 1.6) - 0.93) / 0.07 * 5; ui.ctx.fillStyle = '#fffbe6'; ui.ctx.beginPath(); ui.ctx.moveTo(gx, gy - k); ui.ctx.lineTo(gx + k * 0.3, gy); ui.ctx.lineTo(gx, gy + k); ui.ctx.lineTo(gx - k * 0.3, gy); ui.ctx.closePath(); ui.ctx.fill(); ui.ctx.beginPath(); ui.ctx.moveTo(gx - k, gy); ui.ctx.lineTo(gx, gy + k * 0.3); ui.ctx.lineTo(gx + k, gy); ui.ctx.lineTo(gx, gy - k * 0.3); ui.ctx.closePath(); ui.ctx.fill(); }
        if (ui.tapIn(box.x + pw * 0.12, box.y, pw * 0.76, pw * 0.36)) { RB.audio.play('click'); common.hatInside(c); }
      }
      let tx = box.x + pw + 12, ty = box.y + 14;
      const tw = box.w - pw - 12;
      ui.icon(P.sex === 'M' ? 'male' : 'female', tx + 8, ty - 4, 15, P.sex === 'M' ? '#3d6fa5' : pal.coral);
      ui.text(ST.kind(c), tx + 22, ty, { size: 15, maxW: tw - 24 });
      ty += 19;
      const stage = c.person ? 'not amused' : c.eternal === 2 ? 'in its prime for ever, day ' + c.age : ST.isRetired(c) ? 'retired at ' + c.age + ' days' + (c.at === 'roost' ? ', at Sunset Roost since day ' + c.since : '') : P.stage + ', day ' + c.age + ' of about ' + P.lifespan;
      ui.text(stage, tx, ty, { size: 12, bold: false, maxW: tw }); ty += 16;
      ui.text(common.fmtKg(P.weightKg) + ' · ' + RB.pheno.WEIGHT_CLASSES[P.weightClass][0] + 'weight · cap ' + RB.pheno.PHYS_CAP[P.weightClass], tx, ty, { size: 12, bold: false, maxW: tw }); ty += 16;
      ui.text('Record ' + c.wins + '–' + c.losses + (c.person ? '' : ' · worth about $' + RB.economy.value(c)), tx, ty, { size: 12, bold: false, maxW: tw }); ty += 14;
      ui.text('Trust', tx, ty + 9, { size: 11, bold: false }); ui.bar(tx + 34, ty + 2, tw - 40, 7, c.bond, pal.coral); ty += 18;
      let cx = tx;
      const habit = ST.quirkOf(S, c);
      // a good fisher's fishing number (field.js; a bird of prey's hunting numbers have a tab of their own)
      const FD = RB.field, fr = FD && !c.person ? FD.fishRating(P) : 0;
      const field = (fr >= 50 ? [['Fisher ' + fr, '#3d6fa5']] : []).concat(hawk ? [['Bird of prey: see Hunter', '#8a5a34']] : []);
      for (const s of common.statusOf(c).concat(P.odd.map((o) => [o, pal.plum])).concat(c.gear ? [[RB.items.ITEMS[c.gear].name, pal.grey]] : []).concat(habit ? [['Habit: ' + ST.QUIRKS[habit], pal.teal]] : []).concat(field)) {
        const w = ui.width(s[0], 10) + 12;
        if (cx + w > tx + tw) { cx = tx; ty += 18; }
        ui.rect(cx, ty, w, 15, s[1], 7); ui.text(s[0], cx + 6, ty + 11, { size: 10, color: pal.white }); cx += w + 4;
      }
      // stat bars, below the picture and the last row of tags
      // (closer together if the tags beside the picture run long and the buttons are near)
      const by = Math.max(box.y + pw + gap, ty + 23), bw = (box.w - (cols - 1) * 16) / cols;
      const rowH = clamp((ay0 - 6 - by - 12) / Math.max(1, barRows - 1), 14, 19);
      BARS.forEach((b, i) => {
        const col = i % cols, row = Math.floor(i / cols), x = box.x + col * (bw + 16), y = by + row * rowH;
        ui.text(b[1], x, y + 10, { size: 11, bold: false });
        ui.bar(x + 68, y + 2, bw - 100, 9, P.rate[b[0]] / ((P.rateCap && P.rateCap[b[0]]) || 100), b[2]); // full at the weight class's limit
        ui.text(String(P.rate[b[0]]), x + bw, y + 10, { size: 11, align: 'right' });
      });
      if (c.edit && S.sandbox) ui.text('Numbers set by hand (Edit tab)', box.x, by + barRows * rowH + 8, { size: 10, bold: false, color: pal.plum });
      actionRow();
    } });
  };

  // ---- Family: the mother and the father (drawn if you still have them, or if the Hall of Fame
  // remembers them), and the young the bird has had that are still with you or on your islands.
  const famePs = new Map();
  const famePheno = (e) => { const k = e.id + ':' + e.age; let P = famePs.get(k); if (!P) { P = RB.pheno.express(RB.genome.deserialize(e.g), { age: e.age }); if (e.mutant) RB.pheno.mutant(P, e.mutant); famePs.set(k, P); } return P; };
  common.familyTab = function (c, box, wide, actions, bottom) {
    const S = RB.game.S, fam = ST.family(S, c), top = fam.mother || fam.father ? 0 : 40;
    // the parents' pictures take what the young's line leaves above the buttons (at most their usual size)
    const pw = clamp(((bottom === undefined ? box.y + box.h : bottom) - box.y - top - 40) / (wide ? 1 : 2) - 34, 56, wide ? 96 : 76);
    const unknown = c.origin === 'start' ? (c.name === RB.field.STARTER && RB.field.isRaptor(c) ? 'The falcon Aunt Dalva left you: nobody knows its parents.' : 'One of the two chickens Aunt Dalva left you: nobody knows its parents.')
      : c.origin === 'wild' ? 'Caught in the wild: its parents are out there somewhere.'
        : c.origin === 'vault' ? 'Found in a secret lab behind the sealed door of the BFC basement. What it was before it was cooked, nobody can say.'
        : c.origin === 'born' ? ((c.log || []).some((n) => /fossil/.test(n.t)) ? 'Hatched from an egg rebuilt from fossil fragments: its parents lived long ago.' : 'Its parents were not written down.')
          : 'Bought or traded: its parents were never known.';
    if (c.amalgam) { // made in the lab's chamber: no parents, but the birds whose DNA went into it
      const h = ui.para('An amalgam, made in the lab\'s chamber from the DNA of ' + c.amalgam.length + ' ' + RB.lab.poolWord(c.amalgam) + ': ' + c.amalgam.map((d) => d.name + ' (' + d.kind + ')').join(', ') + '.', box.x, box.y + 4, box.w, { size: 13, bold: false });
      const young = fam.young;
      ui.text('Young' + (young.length ? ' (' + young.length + ')' : ''), box.x, box.y + h + 30, { size: 12, color: pal.grey });
      ui.para(young.length ? young.slice(0, 24).map((b) => b.name).join(', ') + (young.length > 24 ? '...' : '') : 'None yet (or none still with you).', box.x, box.y + h + 38, box.w, { size: 12, bold: false });
      return;
    }
    if (!fam.mother && !fam.father) ui.para(unknown, box.x, box.y + 4, box.w, { size: 13, bold: false });
    const one = (label, f, x, y, w) => {
      ui.text(label, x, y + 12, { size: 12, color: pal.grey });
      if (!f) { ui.para('Unknown.', x, y + 22, w, { size: 12, bold: false }); return; }
      const has = f.c || f.e, px = x, py = y + 20;
      if (f.c) common.portrait(f.c, px, py, pw, pw); else if (f.e) common.portrait({ P: famePheno(f.e) }, px, py, pw, pw); else { ui.rect(px, py, pw, pw, pal.soft, 10); ui.text('?', px + pw / 2, py + pw / 2 + 12, { size: 34, align: 'center', color: pal.grey }); }
      const tx = px + pw + 10, tw = w - pw - 10;
      const where = f.c ? ST.whereOf(S, f.c) : f.e ? (f.e.gone ? f.e.status || 'Gone' : 'In the Hall of Fame') : f.who ? 'No longer with you.' : '';
      ui.text(f.who ? f.who.name : 'Not recorded', tx, py + 14, { size: 14, maxW: tw });
      ui.para((f.c ? ST.kind(f.c) : f.kind || '?') + (where ? '. ' + where : '') + (!f.who ? ' (hatched before families were written down)' : ''), tx, py + 22, tw, { size: 11, bold: false });
      if (f.c && ui.btn(tx, py + pw - 30, Math.min(110, tw), 30, 'Open card', { size: 12, fill: pal.teal })) common.card(f.c, S.birds.includes(f.c) ? actions : null, { has: () => true });
      return has;
    };
    const y0 = box.y + top;
    if (wide) { one('Mother', fam.mother, box.x, y0, box.w / 2 - 8); one('Father', fam.father, box.x + box.w / 2 + 8, y0, box.w / 2 - 8); }
    else { one('Mother', fam.mother, box.x, y0, box.w); one('Father', fam.father, box.x, y0 + pw + 34, box.w); }
    const yy = y0 + (wide ? pw + 34 : 2 * (pw + 34)) + 6;
    const young = fam.young;
    ui.text('Young' + (young.length ? ' (' + young.length + ')' : ''), box.x, yy + 12, { size: 12, color: pal.grey });
    ui.para(young.length ? young.slice(0, 24).map((b) => b.name).join(', ') + (young.length > 24 ? '...' : '') : 'None yet (or none still with you).', box.x, yy + 20, box.w, { size: 12, bold: false });
  };

  // ---- Edit (sandbox): every number set by hand, up to the weight class's cap (100 for the others).
  // Drag along a bar or use - and +. The change is real: it moves the body behind the number.
  // ---- a bird of prey's Hunter tab: its hunter numbers (each to its own limit, as the fighting ones
  // are), its wind, its catches today, what it can take, and its hood (on or off, leather and plume)
  const WHERE = { hawk: 'in the truck\'s hawk box', house: 'in a cage in the house', cage: 'in the truck\'s cage', home: 'in the yard', fish: 'in the boat\'s fishing cabin', pool: 'in the fishing room in the house' };
  // How often a move can be made, and where else it is used (moves.js), in a few words.
  common.moveMeta = function (id) {
    const m = RB.moves.MOVES[id], bits = [m.once ? 'once a bout' : m.cd ? 'every ' + m.cd + ' s' : 'at will'];
    if (m.use.includes('hunt')) bits.push('on the hunt too');
    if (m.use.includes('fish')) bits.push('fishing too');
    return bits.join(' · ');
  };
  // The moves a bird has (moves.js: they go with its body), and whether it trusts you enough to take
  // calls for them in the ring (specials.js: ORDER_TRUST).
  // (bottom: how far down the tab may draw, above the card's buttons)
  common.movesTab = function (c, box, wide, bottom) {
    const P = ST.pheno(c), ids = RB.moves.movesOf(P), need = RB.specials.ORDER_TRUST, trusts = c.bond >= need;
    let ty = box.y + 4;
    ui.text(ids.length ? 'Its moves' : 'No moves of its own', box.x, ty + 12, { size: 15 });
    ty += 20;
    ty += ui.para(trusts ? 'It trusts you enough to take calls for them in the ring: the buttons over the shouts, or keys Q W E R T Y.' : 'At ' + Math.round(need * 100) + '% trust it takes calls for them in the ring (now ' + Math.round(c.bond * 100) + '%). Until then it picks its own moments.', box.x, ty, box.w, { size: 11, color: trusts ? pal.teal : pal.grey }) + 8;
    const lh = bottom - ty, rowH = wide ? 60 : 78;
    ui.list('cardMoves', box.x, ty, box.w, lh, ids.length, rowH, (i, x, y, w, h) => {
      const id = ids[i], m = RB.moves.MOVES[id];
      ui.rect(x, y + 2, w - 8, h - 6, i % 2 ? pal.paper : pal.soft, 8);
      ui.text(m.name, x + 8, y + 18, { size: 13 });
      ui.text(common.moveMeta(id), x + w - 16, y + 18, { size: 10, bold: false, align: 'right', color: m.once ? pal.coral : pal.grey });
      ui.para(m.text, x + 8, y + 20, w - 24, { size: 10.5 });
    });
  };
  // ---- a fishing bird's Fishing tab (angling.js): its four numbers, its trips from the boat today,
  // and for a great cormorant its trust and its fishing collar
  const FISH_NUMS = [['precision', 'Precision', 100, '#3d6fa5', 'how fast and surely it takes a fish'], ['quantity', 'Quantity', 12, '#2f8a7a', 'how many it brings back in one trip'],
    ['capacity', 'Capacity', 100, '#c98a4b', 'how big a fish it can take'], ['depth', 'Depth', 100, '#23314a', 'how deep it dives: the deep fish are worth more']];
  const FISH_SIZE = ['', 'small', 'medium', 'big', 'huge'];
  common.fishingTab = function (c, box, wide, bottom) {
    const S = RB.game.S, A = RB.angling, P = ST.pheno(c), st = A.stats(c, S), great = A.isGreat(P), cols = wide ? 2 : 1, numRows = Math.ceil(FISH_NUMS.length / cols);
    const pw = clamp(bottom - numRows * 34 + 6 - 10 - box.y, 72, wide ? 150 : 118); // the picture takes what the numbers leave
    common.portrait(c, box.x, box.y, pw, pw);
    const tx = box.x + pw + 12, tw = box.w - pw - 12;
    let ty = box.y + 14;
    ui.text('Fisher', tx, ty, { size: 15, maxW: tw }); ty += 18;
    ui.text('Trips from the boat today: ' + A.tripsToday(S, c) + ' · ' + (c.at === 'fish' ? 'in the fishing cabin' : c.at === 'pool' ? 'in the fishing room, at home' : 'not aboard'), tx, ty, { size: 12, bold: false, maxW: tw }); ty += 16;
    let size = 0; for (let k = 1; k < A.SIZE_CAP.length; k++) if (st.capacity >= A.SIZE_CAP[k]) size = k;
    const band = RB.angling.BANDS[A.bandOf(Math.min(1, (st.depth + 5) / 100))][0].toLowerCase();
    ty += ui.para('Takes fish up to ' + FISH_SIZE[size] + ' ones, down to the ' + (band === 'deep water' ? 'deep water' : band) + '.', tx, ty, tw, { size: 11 });
    const why = A.canFish(S, c);
    if (why) { ui.text(why, tx, ty + 9, { size: 10, bold: false, maxW: tw, color: pal.coral }); ty += 16; }
    else if (ST.isRetired(c) && c.eternal) { ui.text('Retired, but eternal vigor keeps it fishing.', tx, ty + 9, { size: 10, bold: false, maxW: tw, color: pal.teal }); ty += 16; }
    if (great) { // trust makes a great cormorant; the collar keeps the big fish out of its belly
      const full = c.bond >= A.FULL_TRUST;
      ty += ui.para(full ? 'It trusts you completely: it needs no collar, eats only a small fish of its own, and fishes far above the rest.' : 'Trust ' + Math.round(c.bond * 100) + '%: the more it trusts you, the better it fishes. At ' + Math.round(A.FULL_TRUST * 100) + '% it needs no collar. ' + (c.collar ? 'With the collar on it only swallows small fish.' : 'Without a collar it swallows every big fish it takes.'), tx, ty + 2, tw, { size: 10.5, color: full ? pal.teal : pal.ink }) + 4;
      const have = ST.count(S, 'collar'), bw = Math.min(160, tw), side = tw - bw - 8 >= 90; // the note beside the button, or under it
      if (ui.btn(tx, ty, bw, 28, c.collar ? 'Collar on' : 'Collar off', { size: 11, icon: 'target', fill: c.collar ? '#a0703f' : pal.grey, disabled: !c.collar && !have })) {
        const m = A.setCollar(S, c, !c.collar); if (m) ui.toast(m, pal.coral); RB.audio.play('click'); RB.game.save();
      }
      ui.text(have ? have + ' in the bag' : c.collar ? '' : 'The Fishing Ranch sells them', side ? tx + bw + 8 : tx, side ? ty + 18 : ty + 42, { size: 10, bold: false, color: pal.grey, maxW: side ? tw - bw - 8 : tw });
      ty += side ? 34 : 48;
    }
    // the four numbers
    const by = Math.max(box.y + pw + 10, ty + 6), cw = (box.w - (cols - 1) * 16) / cols;
    FISH_NUMS.forEach(([k, label, top, col, hint], i) => {
      const x = box.x + (i % cols) * (cw + 16), y = by + Math.floor(i / cols) * 34, max = k === 'quantity' && great ? 6 : top;
      ui.text(label, x, y + 10, { size: 11 });
      ui.bar(x + 70, y + 2, cw - 120, 9, st[k] / max, col);
      ui.text(st[k] + '/' + max, x + cw, y + 10, { size: 11, align: 'right' });
      ui.text(hint, x, y + 24, { size: 9.5, bold: false, color: pal.grey, maxW: cw });
    });
    return by + numRows * 34 - 6; // where it ends
  };
  common.hunterTab = function (c, box, wide, bottom) {
    const S = RB.game.S, FD = RB.field, P = ST.pheno(c), h = FD.huntStats(c), hood = FD.hoodOf(c), numRows = Math.ceil(FD.HSTATS.length / (wide ? 2 : 1));
    const pw = clamp(bottom - numRows * 22 + 6 - 10 - box.y, 72, wide ? 150 : 118);
    common.portrait(c, box.x, box.y, pw, pw);
    const tx = box.x + pw + 12, tw = box.w - pw - 12;
    let ty = box.y + 14;
    ui.text('Hunter' + (c.keep ? ' · yours for good' : ''), tx, ty, { size: 15, maxW: tw }); ty += 18;
    const left = FD.huntsLeft(S, c), max = FD.huntsMax(S, c), wc = RB.pheno.WEIGHT_CLASSES;
    ui.text('Catches today: ' + (max === Infinity ? FD.huntsToday(S, c) + ' (no limit: the silver glove)' : FD.huntsToday(S, c) + ' of ' + max + (left ? '' : ', done for today')), tx, ty, { size: 12, bold: false, maxW: tw }); ty += 16;
    const rc = P.weightClass, name = (k) => (wc[k] ? wc[k][0] + 'weight' : '');
    const up2 = rc + 2 < FD.TITAN || (rc + 2 === FD.TITAN && FD.isHaast(P));
    ty += ui.para('Brings back up to ' + name(rc) + (rc + 1 < FD.COLOSSAL && (rc + 1 < FD.TITAN || FD.isHaast(P)) ? '; pins ' + name(rc + 1) + (up2 ? (FD.wellTrained(c) ? ' and ' + name(rc + 2) : ' (' + name(rc + 2) + ' once well trained)') : '') : ''), tx, ty - 11, tw, { size: 11, color: pal.plum }) + 3;
    ui.text('Now ' + (WHERE[c.at] || 'away') + (FD.nightHunter(P) ? ' · hunts best by night' : ' · hunts best by day'), tx, ty, { size: 11, bold: false, maxW: tw }); ty += 14;
    const wind = FD.staminaNow(S, c);
    ui.text('Wind', tx, ty + 9, { size: 11, bold: false }); ui.bar(tx + 34, ty + 2, tw - 40, 7, wind, wind < FD.STAM_MIN ? pal.coral : pal.teal); ty += 18;
    const notes = [];
    if (ST.isRetired(c)) notes.push(c.eternal ? 'Retired, but eternal vigor keeps it drilling' : 'Retired: hunts on, no more drills');
    if (c.eternal) notes.push('Eternal vigor: limits +10%');
    if (FD.canStoop(c)) notes.push(FD.stooping(c) ? 'Stoops on its prey (G): sure up to its own weight, for wind' : 'Can stoop on its prey (G by the hood)');
    if (notes.length) { ui.text(notes.join(' · '), tx, ty + 8, { size: 10, bold: false, maxW: tw, color: pal.teal }); ty += 16; }
    // the hood: on or off (on, it rests and gets its wind back fast, but will not fly), and its colours
    const hb = (tw - 8) / 3;
    if (ui.btn(tx, ty, hb, 28, hood.on ? 'Hood on' : 'Hood off', { size: 11, fill: hood.on ? '#8a5a34' : pal.grey })) { FD.setHood(S, c, !hood.on); RB.audio.play('click'); }
    if (ui.btn(tx + hb + 4, ty, hb, 28, 'Leather', { size: 11, fill: FD.HOOD_LEATHER[hood.leather % FD.HOOD_LEATHER.length], color: hood.leather === 6 || hood.leather === 5 ? pal.ink : pal.white })) { c.hood = Object.assign(FD.hoodOf(c), { leather: (hood.leather + 1) % FD.HOOD_LEATHER.length }); RB.audio.play('click'); }
    if (ui.btn(tx + 2 * (hb + 4), ty, hb, 28, 'Plume', { size: 11, fill: FD.HOOD_PLUME[hood.plume % FD.HOOD_PLUME.length], color: hood.plume === 3 ? pal.ink : pal.white })) { c.hood = Object.assign(FD.hoodOf(c), { plume: (hood.plume + 1) % FD.HOOD_PLUME.length }); RB.audio.play('click'); }
    ty += 34;
    // the four numbers, each to its own limit
    const by = Math.max(box.y + pw + 10, ty + 6), cols = wide ? 2 : 1, cw = (box.w - (cols - 1) * 16) / cols, f = FD.falOf(c);
    const COLS = { fly: '#3d6fa5', stamina: pal.leaf, agility: pal.plum, burst: pal.coral };
    FD.HSTATS.forEach(([k, label], i) => {
      const col = i % cols, row = Math.floor(i / cols), x = box.x + col * (cw + 16), y = by + row * 22;
      ui.text(label, x, y + 10, { size: 11, bold: false });
      ui.bar(x + 70, y + 2, cw - 172, 9, h[k] / h.cap[k], COLS[k]);
      ui.text(h[k] + '/' + h.cap[k], x + cw - 42, y + 10, { size: 11, align: 'right' });
      ui.text('+' + Math.round(f[k] * 100) + '%', x + cw, y + 10, { size: 10, align: 'right', bold: false, color: pal.grey });
    });
    return by + numRows * 22 - 6;
  };
  common.editTab = function (c, box, wide) {
    const P = ST.pheno(c), lw = 78, vw = 40, bw = box.w - lw - vw - 76;
    ui.para('Sandbox: set any number as you like. It changes the bird for real, in bouts too. Reset gives it back the numbers its genes and training give.', box.x, box.y, box.w, { size: 11, bold: false });
    const set = (k, v) => { c.edit = Object.assign({}, c.edit || {}, { [k]: Math.round(clamp(v, 0, P.rateCap[k])) }); c._P = null; };
    BARS.forEach((b, i) => {
      const k = b[0], y = box.y + (wide ? 38 : 52) + i * 30, cap = P.rateCap[k], bx = box.x + lw;
      ui.text(b[1], box.x, y + 16, { size: 12, bold: false, color: c.edit && c.edit[k] !== undefined ? pal.plum : pal.ink });
      ui.bar(bx, y + 8, bw, 12, P.rate[k] / cap, b[2]);
      const p = ui.downIn(bx - 4, y, bw + 8, 28);
      if (p) set(k, (p.x - bx) / bw * cap);
      ui.text(String(P.rate[k]), bx + bw + vw, y + 16, { size: 12, align: 'right' });
      if (ui.btn(bx + bw + vw + 6, y + 2, 32, 26, '-', { size: 14, fill: pal.soft, color: pal.ink })) set(k, P.rate[k] - 5);
      if (ui.btn(bx + bw + vw + 42, y + 2, 32, 26, '+', { size: 14, fill: pal.soft, color: pal.ink })) set(k, P.rate[k] + 5);
    });
    const yb = box.y + (wide ? 38 : 52) + BARS.length * 30 + 6;
    if (ui.btn(box.x, yb, 150, 34, 'Reset to its genes', { size: 12, fill: pal.grey, disabled: !c.edit })) { delete c.edit; c._P = null; }
    if (ui.btn(box.x + 158, yb, 120, 34, 'All to the cap', { size: 12, fill: pal.plum })) { const e = {}; for (const b of BARS) e[b[0]] = P.rateCap[b[0]]; c.edit = e; c._P = null; }
  };

  // ---- the wardrobe: one thing per place (head, face, neck, back, feet, tail, full body) and one piece of
  // fighting kit. What comes off goes back in the bag. Works wherever the bird is: the yard or the truck.
  common.wardrobe = function (c) {
    const S = RB.game.S, IT = RB.items, SL = IT.SLOTS;
    ui.open({ draw() {
      if (!S.birds.includes(c)) { ui.close(); return; }
      const v = ui.view, items = ST.owned(S).filter((id) => SL.includes(IT.ITEMS[id].kind)).sort((a, b) => SL.indexOf(IT.ITEMS[a].kind) - SL.indexOf(IT.ITEMS[b].kind) || IT.ITEMS[a].name.localeCompare(IT.ITEMS[b].name));
      const box = ui.window('What ' + c.name + ' wears', 440, Math.min(v.h - 16, 560), {});
      if (!box) return;
      common.portrait(c, box.x, box.y, 96, 96, { fill: pal.soft });
      const worn = SL.filter((sl) => ST.wornIn(c, sl)), tx = box.x + 106, tw = box.w - 106;
      if (!worn.length) ui.text('Wearing nothing yet.', tx, box.y + 16, { size: 13, bold: false, color: pal.grey });
      const per = Math.max(2, Math.floor((tw + 6) / 150));
      worn.forEach((sl, i) => {
        const id = ST.wornIn(c, sl), x = tx + (i % per) * ((tw + 6) / per), y = box.y + Math.floor(i / per) * 24, w = (tw + 6) / per - 6;
        ui.rect(x, y, w, 21, pal.soft, 8); ui.itemIcon(id, x + 11, y + 10.5, 15);
        ui.text(IT.ITEMS[id].name, x + 22, y + 15, { size: 10, maxW: w - 44 });
        if (ui.btn(x + w - 20, y + 2, 18, 17, '', { icon: 'close', fill: pal.grey, flat: true, r: 6 })) { ST.unwear(S, c, sl); RB.audio.play('click'); RB.game.save(); }
      });
      if (worn.length && ui.btn(tx, box.y + 74, 110, 26, 'Take all off', { fill: pal.grey, size: 11, flat: true })) { for (const sl of SL) ST.unwear(S, c, sl); RB.audio.play('click'); RB.game.save(); }
      if (!items.length) { ui.para('Nothing to wear in the bag. Madame Odete sells hats, glasses, ties, capes and shoes in town; some pieces are won through feats.', box.x, box.y + 112, box.w, { size: 12, color: pal.grey }); return; }
      ui.list('wear', box.x, box.y + 106, box.w, box.h - 106, items.length, 50, (i, x, y, w) => {
        const it = IT.ITEMS[items[i]], on = ST.wornIn(c, it.kind);
        ui.rect(x, y + 2, w - 6, 44, pal.soft, 10); ui.itemIcon(it.id, x + 24, y + 24, 26);
        ui.text(it.name + '  ·  ' + IT.SLOT_NAMES[it.kind] + (ST.endless(S, it.id) ? '' : ' (' + ST.count(S, it.id) + ')'), x + 46, y + 20, { size: 13, maxW: w - 130 });
        ui.text(it.desc, x + 46, y + 36, { size: 10, bold: false, maxW: w - 130, color: it.kind === 'gear' ? pal.teal : pal.grey });
        if (ui.btn(x + w - 78, y + 7, 66, 34, on ? 'Swap' : 'Wear', { size: 12, fill: it.kind === 'gear' ? pal.teal : pal.plum })) {
          const why = ST.wear(S, c, it.id);
          if (why) ui.toast(why, pal.coral); else { RB.audio.play('click'); RB.game.save(); }
        }
      });
    } });
  };
  // ---- hand a creature something from the bag: grain, a treat, a tonic, a mushroom... Wherever it is,
  // the yard or the truck out on the road. onFed(c, item) runs after it eats.
  common.feedPick = function (c, onFed) {
    const S = RB.game.S, IT = RB.items;
    ui.open({ draw() {
      if (!S.birds.includes(c)) { ui.close(); return; }
      const v = ui.view, items = ST.owned(S).filter((id) => IT.ITEMS[id].kind === 'feed');
      const box = ui.window('Give ' + c.name + ' something', 440, Math.min(v.h - 16, 150 + Math.max(1, items.length) * 50), {});
      if (!box) return;
      common.portrait(c, box.x, box.y, 64, 64, { fill: pal.soft });
      ui.text(c.fed ? 'Fed today.' : 'Hungry: anything from here is a full meal.', box.x + 76, box.y + 22, { size: 13, color: c.fed ? pal.teal : pal.coral, maxW: box.w - 80 });
      ui.text('Trust', box.x + 76, box.y + 46, { size: 11, bold: false }); ui.bar(box.x + 110, box.y + 39, Math.min(160, box.w - 120), 7, c.bond, pal.coral);
      if (!items.length) { ui.para('Nothing to give in the bag. Feed & Seed sells grain, worms, chili and tonics.', box.x, box.y + 80, box.w, { size: 12, color: pal.grey }); return; }
      ui.list('give' + c.id, box.x, box.y + 74, box.w, box.h - 74, items.length, 50, (i, x, y, w) => {
        const it = IT.ITEMS[items[i]];
        ui.rect(x, y + 2, w - 6, 44, pal.soft, 10); ui.itemIcon(it.id, x + 24, y + 24, 26);
        ui.text(it.name + ' (' + ST.fmtCount(ST.count(S, it.id)) + ')', x + 46, y + 20, { size: 13, maxW: w - 130 });
        ui.text(it.desc, x + 46, y + 36, { size: 10, bold: false, maxW: w - 130, color: pal.grey });
        if (ui.btn(x + w - 78, y + 7, 66, 34, 'Give', { size: 12, fill: pal.teal })) {
          const full = it.id === 'grain' && c.fed, msg = ST.feed(S, c, it.id);
          if (!msg) { ui.toast('None left.', pal.coral); RB.audio.play('error'); return; }
          ui.toast(msg, full ? pal.coral : pal.teal); RB.audio.play(full ? 'error' : 'good');
          if (!full) { RB.game.save(); if (onFed) onFed(c, it.id); }
        }
      });
    } });
  };
  // ---- pick one creature from a list. note(c) -> { text, ok } shown on each row; empty: what to say if there is nobody.
  common.pick = function (title, list, onPick, note, empty) {
    ui.open({ draw() {
      const box = ui.window(title, 380, Math.min(ui.view.h - 16, 96 + Math.max(1, list.length) * 62), {});
      if (!box) return;
      if (!list.length) { ui.para(empty || 'Nothing in the cage. Load creatures into the truck at home, or catch some.', box.x, box.y + 6, box.w, { size: 13 }); return; }
      ui.list('pick' + title, box.x, box.y, box.w, box.h, list.length, 62, (i, x, y, w) => {
        const c = list[i], P = ST.pheno(c), n = note ? note(c) : { text: '', ok: true };
        ui.rect(x, y + 2, w - 6, 56, pal.soft, 10);
        common.portrait(c, x + 4, y + 6, 48, 48, { fill: pal.paper });
        ui.text(c.name, x + 60, y + 22, { size: 14, maxW: w - 150 });
        ui.text(ST.kind(c) + ' · ' + common.fmtKg(P.weightKg), x + 60, y + 37, { size: 11, bold: false, maxW: w - 150 });
        if (n.text) ui.text(n.text, x + 60, y + 51, { size: 11, color: n.ok ? pal.teal : pal.coral, maxW: w - 150 });
        if (ui.btn(x + w - 84, y + 12, 72, 36, n.label || 'Pick', { disabled: !n.ok, size: 13, fill: n.fill })) { RB.audio.play('click'); ui.close(); onPick(c); }
      });
    } });
  };

  // ---- whoever minds a place, tapped in the header: net them right there, indoors
  // base: the person from world.npcs. onCaught(c) runs once they are in the truck.
  common.keeperTap = function (S, base, x, y, w, h, onCaught) {
    if (!base) return;
    const ctx = ui.ctx;
    // a little net badge on the portrait says it can be tapped
    ctx.fillStyle = pal.plum; ctx.beginPath(); ctx.arc(x + w - 4, y + h - 4, 10, 0, Math.PI * 2); ctx.fill();
    ui.icon('net', x + w - 4, y + h - 4, 12, pal.white);
    if (ui.tapIn(x, y, w + 6, h + 6)) { RB.audio.play('click'); common.netKeeper(S, base, onCaught); }
  };
  common.netKeeper = function (S, base, onCaught) {
    const cur = RB.npc.current(S, base), bird = !!cur.bird;
    const what = bird
      ? cur.name + ' minds the place for you. Net it and it goes back in your truck as it was, and the place needs someone new.'
      : 'Throw a heavy net over ' + cur.name + ' right here. The place stays shut while ' + (cur.sex === 'F' ? 'she is' : 'he is') + ' away, unless you put someone else in charge. The sheriff will hear about it.';
    ui.open({ draw() {
      const box = ui.window(cur.name, 360, 250, {});
      if (!box) return;
      common.portrait({ P: RB.pheno.express(cur.g) }, box.x, box.y + 2, 76, 76, { draw: { clothes: cur.clothes } });
      ui.para(what, box.x + 86, box.y + 2, box.w - 86, { size: 12 });
      const n = ST.count(S, 'bignet'); // (a bird you put in charge comes back without one)
      if (ui.btn(box.x, box.y + box.h - 46, box.w, 42, bird ? 'Take it back' : 'Throw a heavy net (' + ST.fmtCount(n) + ' left)', { icon: 'net', fill: pal.plum, disabled: !bird && !n })) {
        if (!bird) ST.useNet(S, 'bignet');
        const c = ST.netKeeper(S, base);
        if (c.person && !bird) ST.caughtPerson(S, base.role === 'sheriff' ? 70 : 40);
        ui.close();
        RB.audio.play('catch');
        if (c.person) RB.audio.play('error');
        ui.toast(bird ? c.name + ' is back in the truck, a bird again.' : 'You netted ' + c.name + '! "' + RB.npc.SCREAMS[(S.day + c.id) % RB.npc.SCREAMS.length] + '"', pal.plum);
        common.checkAch(S);
        RB.game.save();
        onCaught(c);
      }
    } });
  };

  // ---- a place with nobody minding it: put a creature from the truck in charge
  // base: the person from world.npcs; empty: 'away' or 'sold'. onDone runs once someone runs it.
  // ---- the Coronel's secrets (state.js: pickPockets, vaultCode). His pockets hold the BFC keys; the
  // inside of his hat, the code of the sealed door in the BFC basement.
  function colonelPockets(S) {
    const V = ST.vault(S);
    return { label: V.keys ? 'Pockets (empty)' : 'Pockets', icon: 'bag', fill: pal.brick, disabled: V.keys, fn: (c) => {
      const why = ST.pickPockets(S, c);
      if (why) { ui.toast(why, pal.coral); return; }
      RB.audio.play('found'); RB.game.save();
      ui.message('His pockets', 'A handkerchief, three toothpicks, a coupon for a free bucket, a chicken bone (do not ask), and a heavy ring of keys stamped BFC. One of them says BASEMENT.\n\nYou keep the keys. BFC is yours to walk into.', null, { ok: 'Take the keys' });
    } };
  }
  common.hatInside = function (c) {
    const S = RB.game.S, code = ST.vaultCode(S);
    ui.open({ draw() {
      const box = ui.window('Inside the Coronel\'s hat', 360, 360, {});
      if (!box) return;
      const ctx = ui.ctx, cx = box.x + box.w / 2, cy = box.y + box.h * 0.48, R = Math.min(box.w * 0.46, box.h * 0.4);
      // the hat upside down: the white brim, the dark inside of the crown, the leather sweatband
      ctx.fillStyle = '#d9d3c2'; ctx.beginPath(); ctx.ellipse(cx, cy + 4, R, R * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.6, R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2e26'; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.53, R * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      // a folded slip tucked under the sweatband, the numbers in the Coronel's own hand
      ctx.save(); ctx.translate(cx, cy + R * 0.02); ctx.rotate(-0.08);
      ctx.fillStyle = '#fff8dc'; ctx.fillRect(-R * 0.4, -R * 0.15, R * 0.8, R * 0.3);
      ctx.strokeStyle = '#c9bf9a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-R * 0.4, 0); ctx.lineTo(R * 0.4, 0); ctx.stroke();
      ctx.fillStyle = '#1f2a4a'; ctx.font = 'italic bold ' + Math.round(R * 0.2) + 'px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(code.split('').join(' '), 0, R * 0.01);
      ctx.restore();
      ui.para('Tucked under the sweatband: four numbers in the Coronel\'s own hand. He never could remember them.', box.x, box.y + box.h - 72, box.w, { size: 12, align: 'center' });
      if (ui.btn(cx - 70, box.y + box.h - 40, 140, 38, 'Put it back', { fill: pal.teal })) ui.close();
    } });
  };
  common.vacant = function (S, site, base, empty, onDone) {
    const was = RB.npc.current(S, base);
    const text = (empty === 'sold' ? 'The place stands empty. Someone new will move in before long.' : 'Nobody is minding the place: ' + was.name + ' is... away.') +
      ' Or put someone in charge yourself: a person you netted, or any bird in the truck. A bird put in charge wakes up sentient and carries on the trade.';
    ui.open({ draw() {
      const keys = site.id === 'bfc' && ST.vault(S).keys; // the Coronel's keys let you in while he is away
      const box = ui.window(site.kind === 'house' ? 'An empty house' : site.name, 360, keys ? 280 : 230, {});
      if (!box) return;
      ui.para(text, box.x, box.y + 2, box.w, { size: 12 });
      if (keys && ui.btn(box.x, box.y + box.h - 96, box.w, 42, 'Use the Coronel\'s keys', { icon: 'lock', fill: pal.brick })) {
        ui.close(); RB.audio.play('click'); RB.game.save(); RB.game.go('vault', { site: site.id });
        return;
      }
      const list = ST.at(S, 'cage');
      if (ui.btn(box.x, box.y + box.h - 46, box.w, 42, list.length ? 'Put someone in charge' : 'The truck is empty', { icon: 'right', fill: pal.teal, disabled: !list.length })) {
        ui.close();
        common.pick('Who takes over?', list, (c) => {
          const why = ST.installKeeper(S, base, c);
          if (why) { ui.toast(why, pal.coral); RB.audio.play('error'); return; }
          RB.audio.play('good');
          ui.toast(c.person === base.id ? c.name + ' is back where ' + (c.g.sex === 'F' ? 'she' : 'he') + ' belongs.' : c.person ? c.name + ' takes over. Nobody asks questions.' : c.name + ' blinks, clears its throat and starts talking. It runs the place now.', pal.teal);
          common.checkAch(S);
          RB.game.save();
          onDone();
        }, (c) => ({ text: c.person ? (c.person === base.id ? 'their own place' : 'a person') : 'will wake up sentient', ok: true, label: 'Hire', fill: pal.teal }));
      }
    } });
  };

  RB.common = common;
})();

// Settings window: volumes, full screen, and (in a game) save and quit.
(function () {
  'use strict';
  const RB = globalThis.RB, ui = RB.ui, pal = RB.pal;
  RB.common.settings = function (inGame) {
    const game = RB.game;
    let shown = null; // the title look the picker is on (a locked one is shown, not kept)
    ui.open({ draw() {
      const box = ui.window('Settings', 340, (inGame ? 612 : 552) - (window.RotbDesktop ? 48 : 0), {});
      if (!box) return;
      // ten taps in a row on the title unlock the dev menu (sandbox games only: dev.js)
      if (inGame && RB.dev && RB.game.S && ui.tapIn(box.x, box.y - 46, box.w - 44, 38)) {
        const r = RB.dev.tap(RB.game.S, performance.now());
        if (r === 'unlocked') { ui.toast('Dev menu unlocked: the DEV button is under the gear.', '#2b2f3a'); RB.audio.play('good'); RB.game.save(); }
        else if (r === 'already') ui.toast('The dev menu is already on: the DEV button under the gear.', '#2b2f3a');
        else if (r === 'sandbox') ui.toast('The dev menu is for sandbox games.', pal.coral);
        else if (/^left:/.test(r)) ui.toast(r.slice(5) + ' more...', '#2b2f3a');
      }
      const st = game.settings;
      let y = box.y + 4;
      // seven rows (eight from the title screen) and the full-screen button; on a short screen the rows draw closer together
      const step = Math.max(31, Math.min(46, (box.h - (inGame ? 46 : 0) - 44) / 8)), bh = Math.min(36, step - 3), mid = bh / 2;
      const vol = (label, key, icon) => {
        ui.icon(icon, box.x + 12, y + mid, 18, pal.ink); ui.text(label, box.x + 30, y + mid + 5, { size: 14 });
        if (ui.btn(box.x + box.w - 150, y, 40, bh, '', { icon: 'minus', fill: pal.grey })) { st[key] = Math.max(0, +(st[key] - 0.1).toFixed(1)); game.applySettings(); RB.audio.play('click'); }
        ui.bar(box.x + box.w - 104, y + mid - 5, 58, 10, st[key], pal.teal);
        if (ui.btn(box.x + box.w - 40, y, 40, bh, '', { icon: 'plus', fill: pal.grey })) { st[key] = Math.min(1, +(st[key] + 0.1).toFixed(1)); game.applySettings(); RB.audio.play('click'); }
        y += step;
      };
      vol('Sound', 'sfx', 'sound'); vol('Music', 'music', 'music');
      // the open-air music: one track after another, or now and then with quiet in between
      ui.icon('music', box.x + 12, y + mid, 18, pal.ink); ui.text('Music plays', box.x + 30, y + mid + 5, { size: 14, maxW: box.w - 160 });
      const some = st.musicMode === 'sometimes';
      if (ui.btn(box.x + box.w - 120, y, 120, bh, some ? 'Now and then' : 'Always', { fill: some ? pal.plum : pal.teal, size: 13 })) { st.musicMode = some ? 'always' : 'sometimes'; game.applySettings(); RB.audio.play('click'); if (some) RB.audio.musicSkipQuiet(); }
      y += step;
      // on/off switches (on unless switched off)
      const toggle = (label, key, icon) => {
        ui.icon(icon, box.x + 12, y + mid, 18, pal.ink); ui.text(label, box.x + 30, y + mid + 5, { size: 14, maxW: box.w - 130 });
        if (ui.btn(box.x + box.w - 90, y, 90, bh, st[key] === false ? 'Off' : 'On', { fill: st[key] === false ? pal.grey : pal.teal, size: 13 })) { st[key] = st[key] === false; game.applySettings(); RB.audio.play('click'); }
        y += step;
      };
      toggle('Gene-edit mini-game', 'crispr', 'dna'); // off: gene edits apply at once
      toggle('Goal hints', 'goals', 'target');         // off: no goal line at the top of the screen
      toggle('Impact frames', 'impactFrames', 'bolt'); // off: a landed flying kick does not freeze and flash
      toggle('Outline', 'outline', 'eye');             // on: a thin dark line round birds and people (off unless switched on)
      // from the title screen: which look it wears (it changes behind this window as you pick)
      const T = RB.scenes.title;
      if (!inGame && T && T.looks) {
        const looks = T.looks(), n = looks.length;
        if (shown === null) shown = Math.max(0, looks.findIndex((l) => l.id === T.lookId()));
        const L = looks[shown], bx = box.x + box.w - 172;
        ui.icon('flag', box.x + 12, y + mid, 18, pal.ink); ui.text('Title screen', box.x + 30, y + mid + 5, { size: 14, maxW: bx - box.x - 34 });
        const go = (d) => {
          shown = (shown + d + n) % n; RB.audio.play('click');
          const to = looks[shown];
          if (to.locked) ui.toast(to.locked, pal.coral); else T.choose(to.id);
        };
        if (ui.btn(bx, y, 36, bh, '', { icon: 'left', fill: pal.grey, key: 'BracketLeft' })) go(-1);
        ui.rect(bx + 40, y, 92, bh, L.locked ? pal.grey : pal.teal, 8);
        if (L.locked) ui.icon('lock', bx + 54, y + mid, 14, pal.white);
        ui.text(L.name, bx + 86 + (L.locked ? 7 : 0), y + mid, { size: 13, color: pal.white, align: 'center', base: 'middle', maxW: L.locked ? 66 : 84 });
        if (L.locked && ui.tapIn(bx + 40, y, 92, bh)) ui.toast(L.locked, pal.coral);
        if (ui.btn(bx + 136, y, 36, bh, '', { icon: 'right', fill: pal.grey, key: 'BracketRight' })) go(1);
        y += step;
      }
      if (!window.RotbDesktop) { // the Windows app has none: F11 is full screen
        if (ui.btn(box.x, y, box.w, Math.min(38, bh + 2), 'Full screen', { icon: 'full', fill: pal.plum })) game.fullscreen();
        y += Math.min(48, bh + 12);
      }
      if (y + 44 < box.y + box.h - (inGame ? 46 : 0)) ui.para('Mouse or touch for everything. On the map: WASD or arrows drive, hold the mouse to aim a net, E enters, Q digs, 1-3 pick a tool.', box.x, y, box.w, { size: 11, color: pal.grey }); // when there is room
      if (inGame && ui.btn(box.x, box.y + box.h - 40, box.w, 40, 'Save and quit to title', { fill: pal.coral, icon: 'home' })) { game.save(); ui.close(); game.go('title'); }
    } });
  };
})();
