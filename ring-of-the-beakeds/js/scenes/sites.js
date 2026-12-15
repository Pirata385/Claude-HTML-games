// scenes/sites.js — what happens indoors: shops, the garage, the vet, the bank, the BFC counter,
// neighbours' houses (buyers, breeders, collectors, rival trainers), the arenas' cards with
// betting, and the sideshow. One scene, drawn according to the kind of site.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, EC = RB.economy, IT = RB.items;

  let S, world, site, keeper, base, tab, say, t;

  const caged = () => ST.at(S, 'cage');
  function pay(n) { if (S.money < n) { ui.toast('You cannot afford that.', pal.coral); RB.audio.play('error'); return false; } S.money -= n; RB.audio.play('buy'); return true; }
  function earn(n) { S.money += n; S.stats.earned += n; RB.audio.play('coin'); }

  // A list row: icon or portrait on the left, two lines of text, a price and one button.
  function row(x, y, w, o) {
    ui.rect(x, y + 2, w - 6, 54, pal.paper, 10);
    if (o.c) common.portrait(o.c, x + 4, y + 5, 48, 48, { fill: pal.soft });
    else if (o.P) common.portrait({ P: o.P }, x + 4, y + 5, 48, 48, { fill: pal.soft });
    else if (o.item) ui.itemIcon(o.item, x + 28, y + 29, 28);
    else if (o.icon) ui.icon(o.icon, x + 28, y + 29, 26, o.iconCol || pal.ink);
    const bw = o.btn ? 78 : 0, tx = x + 60, tw = w - 72 - bw - (o.price !== undefined ? 62 : 0);
    ui.text(o.title, tx, y + 23, { size: 14, maxW: tw });
    if (o.sub) ui.text(o.sub, tx, y + 40, { size: 11, bold: false, maxW: tw, color: o.subCol });
    if (o.price !== undefined) ui.text('$' + o.price, x + w - bw - 18, y + 33, { size: 14, align: 'right', color: o.priceCol || pal.ink });
    return o.btn ? ui.btn(x + w - bw - 10, y + 10, bw, 38, o.btn, { size: 13, fill: o.fill, disabled: o.off, color: o.color }) : false;
  }
  function tabs(names, x, y, w) {
    const tw = Math.min(120, (w - (names.length - 1) * 6) / names.length);
    names.forEach((n, i) => { if (ui.btn(x + i * (tw + 6), y, tw, 32, n, { fill: tab === i ? pal.ink : pal.soft, color: tab === i ? pal.white : pal.ink, size: 13, flat: true })) { tab = i; RB.audio.play('click'); } });
    return 40;
  }

  // ---- shops
  function shop(b) {
    const up = Object.keys(IT.UPGRADES).filter((id) => IT.UPGRADES[id].at === site.id);
    const names = ['Buy', 'Sell'].concat(up.length ? ['Upgrades'] : []);
    const y = b.y + tabs(names, b.x, b.y, b.w), h = b.h - 40;
    if (tab === 0) {
      const stock = IT.STOCK[site.id] || site.stock || [];
      ui.list('buy' + site.id, b.x, y, b.w, h, stock.length, 60, (i, x, yy, w) => {
        const it = IT.ITEMS[stock[i]], endless = ST.endless(S, it.gives || it.id), owned = (it.kind === 'equip' && S.equip[it.id]) || endless;
        const have = it.kind === 'equip' ? '' : endless ? ' · endless in a sandbox game' : ' · you have ' + ST.count(S, it.gives || it.id) + (it.gives ? ' ' + IT.ITEMS[it.gives].name.toLowerCase() : '');
        if (row(x, yy, w, { item: it.id, title: it.name, sub: it.desc + have, price: it.price, btn: endless ? '∞' : owned ? 'Owned' : 'Buy', off: owned })) {
          if (pay(it.price)) { if (it.kind === 'equip') S.equip[it.id] = true; else ST.give(S, it.gives || it.id, it.uses || 1); } // a sack fills the grain store
        }
      });
    } else if (tab === 1) {
      const inv = Object.keys(S.inv).filter((id) => IT.ITEMS[id] && !ST.endless(S, id) && S.inv[id] > 0); // endless sandbox stock is not for sale
      const k = site.id === 'market' ? 1.5 : 1;
      if (!inv.length) ui.text('Nothing to sell.', b.x + 6, y + 24, { size: 13, bold: false });
      ui.list('sell' + site.id, b.x, y, b.w, h, inv.length, 60, (i, x, yy, w) => {
        const it = IT.ITEMS[inv[i]], unit = it.id === 'shovel' ? 0 : Math.max(1, Math.round(IT.sellPrice(it.id) * (it.kind === 'loot' ? k : 1)));
        if (row(x, yy, w, { item: it.id, title: it.name + ' x' + S.inv[it.id], sub: it.id === 'shovel' ? 'Digs left. Not for sale.' : it.desc, price: unit || undefined, btn: unit ? 'Sell' : null, fill: pal.mustard, color: pal.ink })) { ST.take(S, it.id); earn(unit); }
      });
    } else upgrades(b.x, y, b.w, h, up);
  }
  function upgrades(x0, y0, w0, h0, ids) {
    ui.list('up' + site.id, x0, y0, w0, h0, ids.length, 60, (i, x, y, w) => {
      const u = IT.UPGRADES[ids[i]], lvl = S.up[ids[i]] || 0, max = lvl >= u.prices.length;
      if (!ST.upgradeOpen(S, ids[i]) && !max) { // the boat's upgrades wait for the end of the story
        row(x, y, w, { icon: 'fish', iconCol: pal.grey, title: u.name, sub: 'Win the Grand Ring and pay off the bank, and Biu will fit it.', subCol: pal.grey, btn: 'Locked', off: true });
        return;
      }
      if (row(x, y, w, { icon: ids[i] === 'cage' || ids[i] === 'engine' || ids[i] === 'tires' ? 'truck' : ids[i].startsWith('boat') ? 'fish' : ids[i] === 'nest' || ids[i] === 'incubator' || ids[i] === 'eincub' ? 'egg' : ids[i] === 'dummy' ? 'weight' : ids[i] === 'glove' ? 'glove' : 'home', iconCol: pal.teal,
        title: u.name + (u.count ? ' (' + lvl + '/' + u.prices.length + ')' : u.descs ? (lvl ? ' (upgrades ' + (lvl - 1) + '/' + (u.prices.length - 1) + ')' : '') : u.prices.length > 1 ? ' (' + lvl + '/' + u.prices.length + ')' : ''), // bought first, then upgraded
        sub: u.descs && !max ? u.descs[lvl] : u.desc, price: max ? undefined : u.prices[lvl], btn: max ? 'Done' : 'Buy', off: max })) {
        if (pay(u.prices[lvl])) { S.up[ids[i]] = lvl + 1; for (const e of S.eggs) RB.state.eggSync(S, e); } // a faster incubator keeps the work its eggs have done
      }
    });
  }

  function vet(b) {
    const list = caged().filter((c) => c.hp < 0.99 || c.rest > 0 || c.cond < 1);
    if (!list.length) { ui.para(caged().length ? 'Everyone in your truck is in fine shape. (A worn-out bird needs a tonic, not me.)' : 'Bring a wounded creature in the truck and I will stitch it up. Wounds do not heal on their own.', b.x + 4, b.y + 6, b.w - 8, { size: 13 }); return; }
    ui.list('vet', b.x, b.y, b.w, b.h, list.length, 60, (i, x, y, w) => {
      const c = list[i], cost = 15 + Math.round((1 - c.hp) * 90) + (c.rest > 0 ? 25 : 0) + Math.round((1 - c.cond) * 40);
      if (row(x, y, w, { c, title: c.name, sub: common.statusOf(c).map((s) => s[0]).join(', ') || 'Run down', price: cost, btn: 'Heal' })) { if (pay(cost)) { c.hp = 1; c.rest = 0; c.cond = 1; c.hungry = 0; ST.dirty(c); say = c.name + '\'s wounds are healed.'; } }
    });
  }

  function bank(b) {
    ui.text('You owe', b.x + 6, b.y + 24, { size: 14, bold: false });
    ui.text('$' + S.debt, b.x + 6, b.y + 62, { size: 34, color: S.debt > 0 ? pal.brick : pal.teal });
    ui.bar(b.x + 6, b.y + 76, Math.min(360, b.w - 12), 12, 1 - S.debt / 15000, pal.teal);
    if (S.debt <= 0) { ui.para('Paid in full. Big Wattle shakes your hand as if it hurt him.', b.x + 6, b.y + 100, b.w - 12, { size: 13 }); return; }
    const amounts = [100, 1000, S.debt], bw = Math.min(130, (b.w - 24) / 3);
    amounts.forEach((a, i) => {
      const n = Math.min(a, S.debt);
      if (ui.btn(b.x + 6 + i * (bw + 6), b.y + 104, bw, 44, i === 2 ? 'Pay it all' : 'Pay $' + n, { disabled: S.money < n, size: 13 })) {
        S.money -= n; S.debt -= n; RB.audio.play('coin');
        if (S.debt <= 0) { common.checkAch(S); ui.message('Free as a bird', 'The last dollar lands on Big Wattle\'s desk. He counts it twice, sighs, and tears up the note.\n\nAunt Dalva\'s coop is yours, free and clear.', null, { head: pal.teal }); }
      }
    });
  }

  // ---- BFC: Brazil's Fried Chicken
  function bfc(b) {
    const sp = EC.bfcSpecial(S), ctx = ui.ctx;
    ui.rect(b.x, b.y, b.w, 56, '#d7372f', 10);
    RB.props.coronel(ctx, b.x + 34, b.y + 56, 0.72);
    ui.text('Today\'s special: ' + sp.label, b.x + 70, b.y + 24, { size: 15, color: pal.white, maxW: b.w - 80 });
    ui.text('Double pay for those. Everything else by the kilo.', b.x + 70, b.y + 42, { size: 11, color: pal.white, bold: false, maxW: b.w - 80 });
    // the counter, or the contract for your islands
    const keys = ST.vault(S).keys;
    const y1 = b.y + 64 + tabs(['Counter', 'Island contract'].concat(keys ? ['Basement'] : []), b.x, b.y + 64, b.w);
    if (tab === 1) { bfcContract(b, y1); return; }
    if (tab === 2 && keys) { // the Coronel's keys: one says BASEMENT
      ui.para('A door at the back, behind the fryers, says STAFF ONLY. One of the Coronel\'s keys fits it. Stairs go down into the cold.', b.x + 4, y1 + 8, b.w - 8, { size: 13 });
      if (ui.btn(b.x + 4, y1 + 76, Math.min(260, b.w - 8), 44, 'Go down to the basement', { icon: 'down', fill: pal.brick })) { RB.game.save(); RB.game.go('vault', { site: 'bfc' }); }
      return;
    }
    // loyalty card
    ui.text('Loyalty card', b.x + 4, y1 + 15, { size: 12 });
    for (let i = 0; i < 10; i++) { const cx = b.x + 96 + i * 21; ui.rect(cx - 8, y1 + 2, 16, 16, i < S.bfc.stamps ? '#d7372f' : pal.soft, 8); if (i < S.bfc.stamps) ui.icon('check', cx, y1 + 10, 9, pal.white); }
    const list = caged().filter((c) => !ST.bound(c)); // (a bird that is yours for good never goes)
    if (!list.length) { ui.para('Nothing in the cage. Bring the birds you are done with, or put them in the BFC truck in your yard.', b.x + 4, y1 + 30, b.w - 8, { size: 13 }); return; }
    ui.list('bfc', b.x, y1 + 26, b.w, b.h - (y1 - b.y) - 26, list.length, 60, (i, x, y, w) => {
      const c = list[i], P = ST.pheno(c), price = EC.bfcPrice(S, c), special = !c.person && EC.bfcIsSpecial(S, c);
      if (row(x, y, w, { c, title: c.name, sub: ST.kind(c) + ' · ' + common.fmtKg(P.weightKg) + (special ? ' · special!' : ''), subCol: special ? '#d7372f' : undefined, price, btn: 'Sell', fill: '#d7372f' })) {
        ui.confirm('Sell ' + c.name + '?', c.name + ' goes through the kitchen door and does not come back. $' + price + '.', 'Sell', () => {
          if (c.person) ST.soldPerson(S, c); else ST.fameLeave(S, c, 'Went through the BFC kitchen door');
          ST.removeBird(S, c); earn(price); S.bfc.sold++; S.bfc.stamps++; S.stats.sold++;
          for (const o of caged()) o.bond = Math.max(0, o.bond - 0.1);
          say = c.person ? 'The Coronel asks no questions. Secret recipe.' : caged().length ? 'A pleasure. The others saw nothing. Probably.' : 'A pleasure doing business.';
          if (S.bfc.stamps >= 10) { S.bfc.stamps -= 10; ST.give(S, 'bucket'); ui.toast('Card full! You get a BFC bucket to wear.', '#d7372f'); }
          common.checkAch(S);
        }, { fill: '#d7372f' });
      }
    });
  }

  // The island contract: the BFC van calls at your islands every night and takes the birds that are
  // old enough, from the islands you tick, at the pick-up box's price.
  function bfcContract(b, y0) {
    const k = ST.contract(S), isles = S.isles || [], [lo, hi] = ST.CONTRACT_AGE, wide = b.w > 520;
    ui.para('The van calls at your islands every night and takes the birds at least the age you set (never people), from the islands on the list, at the price the BFC truck in your yard pays.', b.x + 4, y0, b.w - 8, { size: 12, bold: false });
    let y = y0 + (wide ? 36 : 54);
    const w1 = wide ? 190 : b.w - 8, w2 = wide ? Math.min(300, b.w - 210) : b.w - 8;
    if (ui.btn(b.x + 4, y, w1, 36, k.on ? 'Contract: signed' : 'Contract: not signed', { fill: k.on ? '#d7372f' : pal.grey, size: 13 })) { k.on = !k.on; RB.audio.play('click'); RB.game.save(); }
    if (!wide) y += 42;
    if (ui.btn(wide ? b.x + 4 + w1 + 8 : b.x + 4, y, w2, 36, (k.keepPair ? 'Keeps' : 'Does not keep') + ' a breeding pair', { fill: k.keepPair ? pal.teal : pal.soft, color: k.keepPair ? pal.white : pal.ink, size: 12 })) { k.keepPair = !k.keepPair; RB.audio.play('click'); }
    y += 44;
    ui.text('Takes birds from day ' + k.minAge + ' of age', b.x + 4, y + 20, { size: 13 });
    const bx = b.x + Math.min(260, b.w - 96);
    if (ui.btn(bx, y, 40, 32, '-', { fill: pal.soft, color: pal.ink, size: 15, disabled: k.minAge <= lo })) k.minAge = Math.max(lo, k.minAge - (k.minAge > 20 ? 5 : 1));
    if (ui.btn(bx + 46, y, 40, 32, '+', { fill: pal.soft, color: pal.ink, size: 15, disabled: k.minAge >= hi })) k.minAge = Math.min(hi, k.minAge + (k.minAge >= 20 ? 5 : 1));
    y += 40;
    if (!isles.length) { ui.para('You have no islands yet. Claim or raise one out at sea.', b.x + 4, y, b.w - 8, { size: 13 }); return; }
    ui.text('Islands on the contract', b.x + 4, y + 12, { size: 12, color: pal.grey });
    ui.list('bfcIsles', b.x, y + 20, b.w, b.y + b.h - y - 20, isles.length, 46, (i, x, yy, w) => {
      const I = isles[i], on = !!k.isles[I.id], ripe = I.birds.filter((c) => !c.person && c.age >= k.minAge).length;
      ui.text(I.name, x + 8, yy + 18, { size: 13, maxW: w - 140 });
      ui.text(I.birds.length + ' living there · ' + ripe + ' old enough', x + 8, yy + 34, { size: 11, bold: false, color: pal.grey, maxW: w - 140 });
      if (ui.btn(x + w - 120, yy + 4, 116, 36, on ? 'On the list' : 'Add', { fill: on ? '#d7372f' : pal.soft, color: on ? pal.white : pal.ink, size: 12 })) { if (on) delete k.isles[I.id]; else k.isles[I.id] = 1; RB.audio.play('click'); RB.game.save(); }
    });
  }

  // ---- neighbours: every one of them buys, sells and trades; some also do a thing of their own
  // (collectors buy relics, trainers fight you, the exotic dealer sells the strangest birds there are)
  function houseTabs(role, id) {
    const t = role === 'exotic' ? ['Buy', 'Sell', 'Trade'] : ['Sell', 'Buy', 'Trade'];
    if (role === 'collector') t.push('Relics');
    if (role === 'trainer') t.push('Duel');
    if (RB.stable.regionOf(id)) t.push('Ring birds');
    return t;
  }
  function house(b) {
    const role = keeper.role, st = RB.npc.info(S, keeper.id), names = houseTabs(role, keeper.id);
    st.credit = st.credit || 0; st.sold = st.sold || {};
    const y0 = b.y + tabs(names, b.x, b.y, b.w), h = b.h - (y0 - b.y), now = names[Math.min(tab, names.length - 1)];
    if (now === 'Sell') sellTo(b.x, y0, b.w, h, st);
    else if (now === 'Buy') buyFrom(b.x, y0, b.w, h, st);
    else if (now === 'Trade') tradeWith(b.x, y0, b.w, h, st);
    else if (now === 'Relics') relics(b.x, y0, b.w);
    else if (now === 'Ring birds') ringBirds(b.x, y0, b.w, h);
    else duel(b.x, y0, b.w);
  }
  // the birds they keep for their arena (stable.js): what each is, its record, and whether it can fight today
  function ringBirds(x0, y0, w0, h0) {
    const SB = RB.stable, rec = SB.stableOf(S, keeper.id), arena = EC.ARENA[SB.regionOf(keeper.id)];
    ui.text('They fight at ' + (/^The /.test(arena.name) ? arena.name : 'the ' + arena.name) + (EC.arenaOpen(S, arena) ? '.' : ' (not open to you yet).'), x0 + 4, y0 + 12, { size: 12, bold: false, color: pal.plum, maxW: w0 - 8 });
    const list = rec.birds.slice().sort((a, b) => ST.pheno(a).weightClass - ST.pheno(b).weightClass || b.wins - a.wins);
    if (!list.length) { ui.para('No birds just now.', x0 + 4, y0 + 26, w0, { size: 13 }); return; }
    ui.list('ring' + keeper.id, x0, y0 + 20, w0, h0 - 20, list.length, 60, (i, x, y, w) => {
      const c = list[i], P = ST.pheno(c), how = SB.status(S, c), mine = c.from === 'yours';
      row(x, y, w, { c, title: c.name + ', ' + ST.kind(c).toLowerCase() + (mine ? ' · once yours' : ''),
        sub: RB.pheno.WEIGHT_CLASSES[P.weightClass][0] + 'weight · ' + c.wins + '–' + c.losses + ' · ' + SB.FROM[c.from] + ' · ' + how, subCol: how === 'fit to fight' ? pal.teal : mine ? pal.plum : pal.grey });
    });
  }
  // they buy your birds, paying more for what they wish for
  function sellTo(x0, y0, w0, h0, st) {
    const wish = RB.npc.wishOf(S, keeper), list = caged().filter((c) => !c.person && !ST.bound(c));
    ui.text('Wants ' + wish.text + '.', x0 + 4, y0 + 12, { size: 12, bold: false, color: pal.plum, maxW: w0 - 8 });
    if (!list.length) { ui.para('Bring birds in your truck and I will make you an offer.', x0 + 4, y0 + 26, w0, { size: 13 }); return; }
    ui.list('offer' + keeper.id, x0, y0 + 20, w0, h0 - 20, list.length, 60, (i, x, yy, w) => {
      const c = list[i], m = wish.score(ST.pheno(c), c), price = RB.npc.offer(S, keeper, c);
      if (row(x, yy, w, { c, title: c.name, sub: RB.npc.fitText(m), subCol: m > 0.45 ? pal.teal : pal.grey, price, priceCol: m > 0.45 ? pal.teal : pal.ink, btn: 'Sell', fill: pal.mustard, color: pal.ink })) {
        ui.confirm('Sell ' + c.name + '?', keeper.name + ' pays $' + price + '. (Worth about $' + EC.value(c) + ' on a plain day.)', 'Sell', () => {
          ST.fameLeave(S, c, 'Sold to ' + keeper.name); RB.stable.join(S, keeper.id, c, 'sold'); ST.removeBird(S, c); earn(price); S.stats.sold++; st.n++; st.rel = Math.min(100, st.rel + (m > 0.45 ? 10 : 3));
          say = m > 0.45 ? 'Oh, look at it! Thank you!' : 'It will do.';
          common.checkAch(S);
        }, { fill: pal.teal });
      }
    });
  }
  // their own birds, paid in cash or with trade-in credit
  function buyFrom(x0, y0, w0, h0, st) {
    const stock = RB.npc.stockOf(S, world, keeper);
    ui.text(st.credit ? 'Your trade-in credit here: $' + st.credit : keeper.role === 'exotic' ? 'New arrivals every three days.' : 'A few birds of my own. New ones every three days.', x0 + 4, y0 + 12, { size: 12, bold: false, color: pal.plum, maxW: w0 - 8 });
    if (!stock.length) { ui.para('Sold out. Come back in a few days.', x0 + 4, y0 + 26, w0, { size: 13 }); return; }
    ui.list('stock' + keeper.id, x0, y0 + 20, w0, h0 - 20, stock.length, 60, (i, x, y, w) => {
      const s = stock[i], cash = Math.max(0, s.price - st.credit);
      const kind = s.momKey && s.dadKey && s.momKey !== s.dadKey ? RB.species.blendNames(s.dad, s.mom) : s.P.species.name;
      if (row(x, y, w, { P: s.P, title: s.name + ', ' + kind.toLowerCase(), sub: common.fmtKg(s.P.weightKg) + ' · power ' + s.P.rate.power + ' · speed ' + s.P.rate.speed + (s.P.odd.length ? ' · ' + s.P.odd.join(', ') : ''), subCol: s.P.odd.length ? pal.plum : undefined, price: cash, btn: cash < s.price ? 'Swap' : 'Buy' })) {
        if (pay(cash)) {
          st.credit -= s.price - cash; st.sold[s.key] = true;
          const c = ST.addBird(S, s.g, { at: 'cage', name: s.name, age: 3, bond: 0.2, origin: 'bought', mom: s.mom, dad: s.dad, momKey: s.momKey, dadKey: s.dadKey });
          common.discover(S, c); st.rel = Math.min(100, st.rel + 5);
          say = keeper.role === 'exotic' ? 'No refunds. Do not feed it after midnight.' : 'Look after it.';
          common.checkAch(S);
        }
      }
    });
  }
  // hand over a bird for credit towards one of theirs
  function tradeWith(x0, y0, w0, h0, st) {
    const list = caged().filter((c) => !c.person && !ST.bound(c));
    ui.text('Trade-in credit: $' + st.credit + ' (spend it in Buy)', x0 + 4, y0 + 12, { size: 12, color: pal.plum, maxW: w0 - 8 });
    if (!list.length) { ui.para('Bring a bird in your truck to swap.', x0 + 4, y0 + 26, w0, { size: 13 }); return; }
    ui.list('trade' + keeper.id, x0, y0 + 20, w0, h0 - 20, list.length, 60, (i, x, y, w) => {
      const c = list[i], credit = Math.round(EC.value(c) * 0.9), old = ST.isRetired(c);
      if (row(x, y, w, { c, title: c.name, sub: old ? 'Retired: too old to breed.' : ST.kind(c), subCol: old ? pal.coral : undefined, price: old ? undefined : credit, btn: 'Trade', fill: pal.mustard, color: pal.ink, off: old })) {
        st.credit += credit; ST.fameLeave(S, c, 'Traded to ' + keeper.name); RB.stable.join(S, keeper.id, c, 'traded'); ST.removeBird(S, c); RB.audio.play('coin'); say = 'A fair swap. That is credit with me.';
      }
    });
  }
  function relics(x0, y0, w0) {
    const loot = Object.keys(S.inv).filter((id) => IT.ITEMS[id] && IT.ITEMS[id].kind === 'loot');
    if (!loot.length) { ui.para('No relics on you. Dig some up and bring them here.', x0 + 4, y0 + 6, w0, { size: 13 }); return; }
    const each = (id) => Math.round(IT.ITEMS[id].price * 0.9 * keeper.wealth);
    if (ui.btn(x0, y0, Math.min(260, w0), 36, 'Sell all relics ($' + loot.reduce((s, id) => s + each(id) * S.inv[id], 0) + ')', { fill: pal.mustard, color: pal.ink, size: 13 })) {
      let sum = 0; for (const id of loot) { sum += each(id) * S.inv[id]; delete S.inv[id]; }
      earn(sum); say = 'Marvellous. Dirt and all.';
    }
    loot.forEach((id, i) => ui.text(IT.ITEMS[id].name + ' x' + S.inv[id] + ' · $' + each(id) + ' each', x0 + 4, y0 + 60 + i * 18, { size: 12, bold: false }));
  }
  function duel(x0, y0, w0) {
    const ch = RB.npc.challengeOf(S, keeper);
    if (!ch) { ui.para(RB.npc.info(S, keeper.id).fought === S.day ? 'We have fought today. Come back tomorrow, if you dare.' : 'My birds are all resting or still growing. Come back another day.', x0 + 4, y0 + 6, w0, { size: 13 }); return; }
    common.portrait(ch.opp.nb || { P: ch.opp.P }, x0 + 4, y0 + 4, 110, 110);
    ui.text(ch.opp.name, x0 + 124, y0 + 26, { size: 17 });
    ui.text(ch.opp.P.species.name + ' · ' + common.fmtKg(ch.opp.P.weightKg), x0 + 124, y0 + 46, { size: 12, bold: false });
    ui.text(EC.whoFits(ch.opp.P.weightClass) + ' may take it on · stake $' + ch.fee + ' each', x0 + 124, y0 + 64, { size: 12, bold: false, maxW: w0 - 130 });
    if (ui.btn(x0 + 124, y0 + 76, 150, 40, 'Accept', { fill: pal.coral, disabled: S.money < ch.fee })) enterBout(ch, null, ch.opp);
  }

  // ---- your island's field station: the colony, bringing birds, and the radiation
  // How the colony can be sorted: [key, label, value (P, c), what the row shows]
  const statOf = (k, name) => [k, name, (P) => P.rate[k], (P) => name + ' ' + P.rate[k] + (P.rateCap[k] !== 100 ? '/' + P.rateCap[k] : '')];
  const ISLE_SORTS = [
    ['gen', 'Generation', (P, c) => (c.gen || 0) * 1000 - c.age, null],
    statOf('power', 'Power'), statOf('tough', 'Toughness'), statOf('guts', 'Guts'), statOf('fury', 'Fury'), statOf('speed', 'Speed'), statOf('stamina', 'Stamina'), statOf('wits', 'Wits'),
    ['stats', 'All the numbers', (P) => Object.values(P.rate).reduce((a, x) => a + x, 0), (P) => 'all ' + Object.values(P.rate).reduce((a, x) => a + x, 0)],
    ['age', 'Age', (P, c) => c.age, null],
    ['kg', 'Weight', (P) => P.weightKg, (P) => common.fmtKg(P.weightKg)],
    ['size', 'Size', (P) => P.TL + P.NL + P.LLv, (P) => 'size ' + Math.round(P.TL + P.NL + P.LLv)],
  ];
  function isleSortPick(so) {
    ui.open({ draw() {
      const box = ui.window('Sort the colony by', 360, 70 + Math.ceil(ISLE_SORTS.length / 2) * 44, {});
      if (!box) return;
      const bw = (box.w - 8) / 2;
      ISLE_SORTS.forEach((k, i) => { if (ui.btn(box.x + (i % 2) * (bw + 8), box.y + Math.floor(i / 2) * 44, bw, 38, k[1], { size: 13, fill: so.key === k[0] ? pal.ink : pal.soft, color: so.key === k[0] ? pal.white : pal.ink })) { so.key = k[0]; RB.audio.play('click'); ui.close(); } });
    } });
  }
  function isle(b) {
    const I = ST.isleOf(S, site.isle);
    if (!I) { ui.para('This station is not yours.', b.x + 4, b.y + 6, b.w, { size: 13 }); return; }
    const y0 = b.y + tabs(['Colony', 'Bring', 'Environment', 'Stay'], b.x, b.y, b.w), h = b.h - (y0 - b.y);
    if (tab === 0) {
      ui.text(I.birds.length + ' of ' + ST.isleCap(I) + ' living here · ' + (I.gen ? 'generation ' + I.gen : 'the founders') + (I.born ? ' · ' + I.born + ' hatched so far' : '') + (I.rad > 0.05 ? ' · radioactive' : ''), b.x + 4, y0 + 12, { size: 12, color: pal.plum, maxW: b.w - 8 });
      if (!I.birds.length) { ui.para('Nobody lives here yet. Bring birds (or people you netted) in the truck and leave them here (Bring): pairs raise young every so often, and generation follows generation. Stay a while to watch it happen.', b.x + 4, y0 + 26, b.w - 8, { size: 13 }); return; }
      // sort by any number, highest or lowest first (kept for the next visit)
      const so = S.isleSort || (S.isleSort = { key: 'gen', up: false }), K = ISLE_SORTS.find((k) => k[0] === so.key) || ISLE_SORTS[0];
      if (ui.btn(b.x + 4, y0 + 22, Math.min(220, b.w / 2 - 8), 32, 'Sort: ' + K[1], { size: 12, fill: pal.soft, color: pal.ink })) isleSortPick(so);
      if (ui.btn(b.x + 4 + Math.min(220, b.w / 2 - 8) + 8, y0 + 22, Math.min(150, b.w / 2 - 8), 32, so.up ? 'Lowest first' : 'Highest first', { size: 12, fill: pal.soft, color: pal.ink })) { so.up = !so.up; RB.audio.play('click'); }
      const val = (c) => K[2](ST.pheno(c), c), list = I.birds.slice().sort((a, c) => (so.up ? val(a) - val(c) : val(c) - val(a)) || (c.gen || 0) - (a.gen || 0) || a.age - c.age);
      ui.list('isle' + I.id, b.x, y0 + 62, b.w, h - 62, list.length, 60, (i, x, y, w) => {
        const c = list[i], P = ST.pheno(c), shown = K[3] ? ' · ' + K[3](P, c) : '';
        if (row(x, y, w, { c, title: c.name + ' · gen ' + (c.gen || 0), sub: ST.kind(c) + ' · ' + P.stage + ', day ' + c.age + shown + (P.odd.length ? ' · ' + P.odd.join(', ') : ''), subCol: P.odd.length ? pal.plum : undefined, btn: 'Take', fill: pal.mustard, color: pal.ink })) {
          ST.fromIsle(S, I, c); say = c.name + ' hops into the truck.'; RB.audio.play('click'); RB.game.save();
        }
      });
    } else if (tab === 1) {
      const list = caged();
      if (!list.length) { ui.para('Nobody in the truck. Bring birds from home, or net some out here. People you net can live here too.', b.x + 4, y0 + 6, b.w - 8, { size: 13 }); return; }
      const room = ST.isleCap(I) - I.birds.length;
      ui.text(room > 0 ? 'Room for ' + room + ' more. Leave a male and a female of whatever you like.' : 'The island is full: no room for more until some pass away.', b.x + 4, y0 + 12, { size: 12, color: room > 0 ? pal.teal : pal.coral, maxW: b.w - 8 });
      ui.list('bring' + I.id, b.x, y0 + 20, b.w, h - 20, list.length, 60, (i, x, y, w) => {
        const c = list[i];
        if (row(x, y, w, { c, title: c.name, sub: ST.kind(c) + ' · ' + (c.g.sex === 'M' ? 'male' : 'female'), btn: 'Leave', off: room <= 0 })) {
          if (!ST.toIsle(S, I, c)) { say = c.person ? c.name + ' looks around, sighs, and starts building a hut.' : c.name + ' wanders off into its new home.'; RB.audio.play('good'); RB.game.save(); }
        }
      });
    } else if (tab === 3) {
      stayTab(I, b, y0);
    } else {
      const lvl = I.rad, word = lvl < 0.05 ? 'clean' : lvl < 0.3 ? 'faintly radioactive' : lvl < 0.6 ? 'radioactive' : 'glowing hot';
      ui.text('The island is ' + word + '.', b.x + 4, y0 + 16, { size: 14 });
      ui.bar(b.x + 4, y0 + 26, Math.min(360, b.w - 8), 12, lvl, '#58c468');
      ui.para('Young born while the island is hot come out mutated: odd genes, extreme bodies, now and then teeth, two heads, a glow or extra legs. The hotter, the stranger. It fades a little every night.', b.x + 4, y0 + 52, b.w - 8, { size: 12 });
      const bw = Math.min(300, b.w - 8);
      const leave = (item) => { const why = ST.dose(S, I, item); if (why) { ui.toast(why, pal.coral); RB.audio.play('error'); } else { RB.audio.play('zap'); say = item === 'isotope' ? 'The isotope hums in the grass. Best not stand too close.' : 'The mushroom sinks into the soil.'; RB.game.save(); } };
      if (ui.btn(b.x + 4, y0 + 124, bw, 40, 'Leave an odd mushroom (' + ST.fmtCount(ST.count(S, 'mushroom')) + ')', { icon: 'mushroom', fill: pal.plum, size: 13, disabled: !ST.count(S, 'mushroom') })) leave('mushroom');
      if (ui.btn(b.x + 4, y0 + 172, bw, 40, 'Leave an isotope (' + ST.fmtCount(ST.count(S, 'isotope')) + ')', { icon: 'atom', fill: '#3f8f4a', size: 13, disabled: !ST.count(S, 'isotope') })) leave('isotope');
      if (ui.btn(b.x + 4, y0 + 220, bw, 40, 'Clean it up · $' + ST.CLEAN_COST, { fill: pal.teal, size: 13, disabled: lvl <= 0 })) { const why = ST.cleanIsle(S, I); if (why) ui.toast(why, pal.coral); else { say = 'Scrubbed clean. The next young will be ordinary again.'; RB.game.save(); } }
      ui.text('The Night Market sells odd mushrooms and isotopes.', b.x + 4, y0 + 280, { size: 11, bold: false, color: pal.grey, maxW: b.w - 8 });
    }
  }

  // Stay at the station for several nights in a row and let the generations roll by.
  function stayTab(I, b, y0) {
    const mouths = S.birds.length, grain = ST.count(S, 'grain') + S.feeder, nights = mouths ? Math.floor(grain / mouths) : Infinity;
    ui.para('Camp at the field station and let the days go by. Every night here counts as a night at home: the colony breeds and grows old, your birds at home age and their eggs hatch. Your birds at home and in the truck are fed from the grain in your bag.', b.x + 4, y0 + 6, b.w - 8, { size: 12 });
    const enough = ST.endless(S, 'grain') ? 'Endless grain: nobody goes hungry.' : nights === Infinity ? 'Nobody at home to feed.' : 'Grain (bag and feeder): ' + grain + ' for ' + mouths + ' mouth' + (mouths === 1 ? '' : 's') + ': enough for ' + nights + ' night' + (nights === 1 ? '' : 's') + '.';
    ui.text(enough, b.x + 4, y0 + 96, { size: 12, color: nights < 7 ? pal.coral : pal.teal, maxW: b.w - 8 });
    const opts = [[1, 'One night'], [3, 'Three nights'], [7, 'A week'], [15, 'Two weeks'], [ST.STAY_MAX, 'A month']];
    const cols = b.w > 420 ? 2 : 1, bw = (Math.min(b.w, 520) - 8 - (cols - 1) * 8) / cols;
    opts.forEach(([n, label], i) => {
      const x = b.x + 4 + (i % cols) * (bw + 8), y = y0 + 112 + Math.floor(i / cols) * 48;
      if (ui.btn(x, y, bw, 40, label, { icon: 'moon', fill: n > nights ? pal.brick : pal.plum, size: 13 })) {
        const gen0 = I.gen, res = ST.stay(S, n);
        RB.audio.play('tick'); common.checkAch(S); RB.game.save();
        say = n === 1 ? 'A quiet night under the stars.' : n + ' days later. Generation ' + I.gen + (I.gen > gen0 ? ', up from ' + gen0 : '') + '.';
        ui.message(n === 1 ? 'Morning on ' + I.name : n + ' days on ' + I.name, res.lines.join('\n'), null, { ok: 'Back to work' });
      }
    });
  }

  // ---- the Bone Quarry: what you have dug up so far, and how to make a bird of it
  function quarry(b) {
    const sets = Object.keys(IT.FOSSILS);
    ui.para('Fossils lie only here and on the islands out at sea. In the roped-off pit south of my tent nobody digs: brush the dust away, one spot at a time (each spot once a day), and gently. Two finds in five are fossil fragments, nearly a third of them elephant bird, now and then a dinosaur; the rest are mysterious bones (the Lab can read them), old relics, or nothing. Four fragments of one kind rebuild it at the Lab.', b.x + 4, b.y + 4, b.w - 8, { size: 13 });
    ui.list('quarry', b.x, b.y + 76, b.w, b.h - 76, sets.length, 60, (i, x, y, w) => {
      const id = sets[i], n = RB.lab.fragments(S, id), seen = S.codex.species[id];
      const where = id === 'pteranodon' ? ' · a flying reptile: only on islands out at sea' : RB.sea.SEA_FOSSILS.includes(id) ? ' · only on islands out at sea' : id === 'trex' ? ' · a dinosaur: here, or on volcanic islands' : id === 'gallimimus' ? ' · a dinosaur: only here' : id === 'spino' ? ' · a dinosaur: here, or on desert islands' : id === 'gastornis' ? ' · only on farmland islands out at sea' : ' · here, or on islands out at sea';
      row(x, y, w, { P: RB.pheno.express(RB.species.make(id, new Rng(RB.core.hashStr(id)), { sex: 'M', sport: 0 })), title: IT.FOSSILS[id] + (id === 'elephant' ? ' · the giant' : ''), sub: n + ' of ' + RB.lab.FRAGMENTS + ' fragments' + where + (n >= RB.lab.FRAGMENTS ? ' · ready to rebuild at the Lab' : '') + (seen ? ' · rebuilt before' : ''), subCol: n >= RB.lab.FRAGMENTS ? pal.teal : undefined });
    });
  }

  // ---- arenas
  function enterBout(card, arena, opp) {
    common.pick('Who fights?', caged(), (c) => betWindow(card, arena, opp, c), (c) => { const why = EC.canEnter(S, c, card, opp); return { text: why || EC.className(ST.pheno(c).weightClass) + ' · ' + c.wins + '–' + c.losses, ok: !why, label: 'Send in' }; });
  }
  // Before the bell: the two fighters' numbers side by side, and a bet. The house pays by its guess at
  // each side's chance (economy.js: betReturn): little on the favourite, a lot on the underdog.
  const STATS = [['power', 'Power'], ['speed', 'Speed'], ['tough', 'Toughness'], ['stamina', 'Stamina'], ['guts', 'Guts'], ['wits', 'Wits'], ['fury', 'Fury']];
  function betWindow(card, arena, opp, c, exhibit) {
    let stake = 0, side = 0;
    const cap = arena ? arena.betCap : Math.max(100, card.fee * 5);
    const A = c ? { P: ST.pheno(c), name: c.name, hp: c.hp } : { P: exhibit.a.P, name: exhibit.a.name, hp: 1 };
    const B = { P: opp.P, name: opp.name, hp: 1 };
    const pA = EC.winChance(A.P, B.P, A.hp, B.hp), pays = [EC.betReturn(pA), EC.betReturn(1 - pA)];
    ui.open({ draw() {
      const box = ui.window(exhibit ? 'Place a bet' : 'Before the bell', 400, exhibit ? 450 : 410, {});
      if (!box) return;
      const H = box.h, ph = H > 330 ? 62 : 44, sideH = exhibit ? 40 : 0;
      const rows = STATS.length + 1, rowH = clamp((H - ph - 30 - sideH - 58 - 50 - 6) / rows, 10, 16);
      const pw = (box.w - 50) / 2, mid = box.x + box.w / 2;
      if (c) common.portrait(c, box.x, box.y, pw, ph); else common.portrait({ P: A.P }, box.x, box.y, pw, ph);
      common.portrait({ P: B.P }, box.x + pw + 50, box.y, pw, ph, { f: -1 });
      ui.text('vs', mid, box.y + ph / 2 + 6, { size: 16, align: 'center', color: pal.coral });
      let y = box.y + ph + 14;
      ui.text(A.name, box.x + pw / 2, y, { size: 13, align: 'center', maxW: pw });
      ui.text(B.name, box.x + pw + 50 + pw / 2, y, { size: 13, align: 'center', maxW: pw });
      y += 13;
      const sub = (F) => F.P.species.name + ' · ' + common.fmtKg(F.P.weightKg);
      ui.text(sub(A) + ' · pays ' + pays[0] + '×', box.x + pw / 2, y, { size: 10, align: 'center', bold: false, maxW: pw });
      ui.text(sub(B) + (exhibit ? ' · pays ' + pays[1] + '×' : ''), box.x + pw + 50 + pw / 2, y, { size: 10, align: 'center', bold: false, maxW: pw });
      y += 5;
      // the numbers: each bar grows out from the middle, longer is better
      const bw = box.w / 2 - 72, fs = Math.min(10, rowH - 2); // room for the numbers at both ends
      const row = (label, va, vb, col, cap) => { cap = cap || 100; // bars full at the weight class's limit
        const ry = y + 1, bh = Math.max(4, rowH - 5);
        ui.rect(mid - 40 - bw, ry, bw, bh, pal.soft, bh / 2); ui.rect(mid + 40, ry, bw, bh, pal.soft, bh / 2);
        const fa = Math.min(1, va / cap), fb = Math.min(1, vb / cap);
        if (va > 0) ui.rect(mid - 40 - bw * fa, ry, bw * fa, bh, col, bh / 2);
        if (vb > 0) ui.rect(mid + 40, ry, bw * fb, bh, col, bh / 2);
        ui.text(label, mid, ry + bh / 2 + 0.5, { size: fs, align: 'center', base: 'middle', bold: false });
        ui.text(String(va), mid - 44 - bw, ry + bh / 2 + 0.5, { size: fs, align: 'right', base: 'middle' });
        ui.text(String(vb), mid + 44 + bw, ry + bh / 2 + 0.5, { size: fs, align: 'left', base: 'middle' });
        y += rowH;
      };
      const cols = [pal.coral, pal.teal, pal.brick, pal.leaf, pal.mustard, pal.plum, '#d7372f'];
      STATS.forEach((st, i) => row(st[1], A.P.rate[st[0]], B.P.rate[st[0]], cols[i], Math.max((A.P.rateCap || {})[st[0]] || 100, (B.P.rateCap || {})[st[0]] || 100)));
      row('Health', Math.round(A.hp * 100), Math.round(B.hp * 100), pal.coral);
      y += 4;
      if (exhibit) {
        const half = (box.w - 8) / 2;
        if (ui.btn(box.x, y, half, 32, 'Back ' + A.name, { fill: side === 0 ? pal.ink : pal.soft, color: side === 0 ? pal.white : pal.ink, size: 12, flat: true })) side = 0;
        if (ui.btn(box.x + half + 8, y, half, 32, 'Back ' + B.name, { fill: side === 1 ? pal.ink : pal.soft, color: side === 1 ? pal.white : pal.ink, size: 12, flat: true })) side = 1;
        y += sideH;
      }
      const max = Math.max(0, Math.min(cap, S.money - (exhibit ? 0 : card.fee)));
      ui.text(stake ? 'Bet $' + stake + ' on ' + (side ? B.name : A.name) + ': win $' + Math.round(stake * pays[side]) + ' back (' + pays[side] + '×)' : 'No bet (up to $' + max + ' here)', box.x, y + 13, { size: 13, maxW: box.w });
      [0, 0.25, 0.5, 1].forEach((f, i) => { const sw = (box.w - 18) / 4, v = Math.floor(max * f / 5) * 5; if (ui.btn(box.x + i * (sw + 6), y + 20, sw, 32, i === 0 ? 'None' : '$' + v, { fill: pal.mustard, color: pal.ink, size: 12, disabled: i > 0 && v <= 0 })) stake = v; });
      const fee = exhibit ? 0 : card.fee;
      if (ui.btn(box.x, box.y + box.h - 44, box.w, 44, exhibit ? (stake ? 'Bet and watch' : 'Just watch') : 'Fight!' + (fee ? ' (entry $' + fee + ')' : ''), { fill: pal.coral, disabled: S.money < fee + stake, key: 'Enter' })) {
        S.money -= fee + stake;
        ui.closeAll();
        RB.game.go('ring', { a: c ? { c } : exhibit.a, b: opp, card, arena, bet: { side, amount: stake, mult: pays[side] - 1 }, back: 'site', backArgs: { site: site.id } });
      }
    } });
  }
  // A mainland arena has two tabs: its bouts, and its own birds to trade for.
  function arenaSite(b) {
    if (!RB.stable.hasRegion(site.id)) { arenaLobby(b); return; }
    const y0 = b.y + tabs(['Bouts', 'Trade'], b.x, b.y, b.w), inner = { x: b.x, y: y0, w: b.w, h: b.h - (y0 - b.y) };
    if (tab === 1) arenaTrade(inner); else arenaLobby(inner);
  }
  // The arena's own birds (stable.js), there to give every weight class a bout. The arena never buys
  // or sells: it swaps one of them for a bird of yours of the same weight that is about as good or better.
  function arenaTrade(b) {
    const SB = RB.stable, rec = SB.arenaStable(S, site.id);
    ui.para('The house birds. No money changes hands here: any of them for one of yours of the same weight class that is about as good, or better.', b.x + 4, b.y + 4, b.w - 8, { size: 12, color: pal.plum });
    const list = rec.birds.slice().sort((a, c) => ST.pheno(a).weightClass - ST.pheno(c).weightClass || a.id - c.id);
    if (!list.length) { ui.para('No birds of its own just now.', b.x + 4, b.y + 44, b.w - 8, { size: 13 }); return; }
    ui.list('own' + site.id, b.x, b.y + 38, b.w, b.h - 38, list.length, 60, (i, x, y, w) => {
      const c = list[i], P = ST.pheno(c), how = SB.status(S, c), n = caged().filter((m) => !SB.tradeWhy(S, m, c)).length;
      const sub = EC.className(P.weightClass) + ' · ' + c.wins + '–' + c.losses + ' · power ' + P.rate.power + ' · speed ' + P.rate.speed + ' · ' + how + (c.from === 'yours' ? ' · once yours' : '');
      if (row(x, y, w, { c, title: c.name + ', ' + ST.kind(c).toLowerCase(), sub, subCol: c.from === 'yours' ? pal.plum : how === 'fit to fight' ? pal.teal : pal.grey, btn: 'Trade', fill: pal.mustard, color: pal.ink, off: !n })) tradeFor(c);
    });
  }
  function tradeFor(theirs) {
    const SB = RB.stable, Pt = ST.pheno(theirs), st = EC.fightScore(Pt);
    common.pick('Trade for ' + theirs.name, caged(), (m) => {
      ui.confirm('Trade ' + m.name + ' for ' + theirs.name + '?', m.name + ' joins the arena\'s own birds and fights here; ' + theirs.name + ' (' + ST.kind(theirs).toLowerCase() + ', ' + theirs.wins + '–' + theirs.losses + ') rides home in your truck.', 'Trade', () => {
        const why = SB.tradeArena(S, site.id, m, theirs);
        if (why) { ui.toast(why, pal.coral); RB.audio.play('error'); return; }
        common.discover(S, theirs); RB.audio.play('coin'); say = 'Fair is fair. Look after ' + theirs.name + '.'; RB.game.save(); common.checkAch(S);
      }, { fill: pal.teal });
    }, (m) => { const why = SB.tradeWhy(S, m, theirs); return { text: why || Math.round(EC.fightScore(ST.pheno(m)) / st * 100) + '% as good · ' + EC.className(ST.pheno(m).weightClass), ok: !why, label: 'Offer' }; });
  }
  function arenaLobby(b) {
    const arena = EC.ARENA[site.id], lg = EC.leagueOf(S, arena.id), cards = EC.cards(S, arena), exs = [EC.exhibition(S, arena, 0), EC.exhibition(S, arena, 1)].filter(Boolean);
    const champ = RB.economy.bossOf(S, arena), held = lg.boss && lg.champ !== undefined ? ST.byId(S, lg.champ) : null;
    ui.text(lg.boss ? 'You are champion here' + (held ? ', with ' + held.name : lg.champName ? ', with ' + lg.champName : '') + '.' : lg.wins >= arena.need ? (champ.legend ? champ.bird + ', the legend in mirror shades, holds the title. Take it back!' : champ.gen ? 'The title went to ' + champ.trainer + ' and ' + champ.bird + '. Take it back!' : 'Face ' + champ.trainer + ' for the title.') : 'Wins ' + lg.wins + ' of ' + arena.need + ' to face ' + champ.trainer, b.x + 4, b.y + 14, { size: 13, maxW: b.w - 8 });
    ui.bar(b.x + 4, b.y + 22, Math.min(300, b.w - 8), 8, lg.boss ? 1 : lg.wins / arena.need, pal.mustard);
    // what this arena does instead of ring-outs
    const tw = RB.fight.TWISTS[arena.modes[0]] || RB.fight.TWISTS.pit;
    ui.text(tw[0] + ': ' + tw[1], b.x + 4, b.y + 44, { size: 11, bold: false, color: pal.plum, maxW: b.w - 8 });
    // the exhibitions come first (the neighbours' birds against each other), then the bouts you can enter
    const rows = cards.length + exs.length, modes = {};
    if (!rows) { ui.para('No bouts today: the local birds are all resting. Come back tomorrow.', b.x + 4, b.y + 64, b.w - 8, { size: 13 }); return; }
    for (const k of Object.keys(RB.fight.TWISTS)) modes[k] = RB.fight.TWISTS[k][0];
    modes.push = modes.mud; modes.aerial = modes.wind;
    ui.list('cards' + site.id, b.x, b.y + 54, b.w, b.h - 54, rows, 76, (i, x, y, w) => {
      ui.rect(x, y + 2, w - 6, 70, i < exs.length ? '#f1e6f4' : pal.paper, 10);
      if (i < exs.length) {
        const ex = exs[i];
        common.portrait(ex.a.nb || { P: ex.a.P }, x + 4, y + 7, 54, 60, { fill: pal.soft }); common.portrait(ex.b.nb || { P: ex.b.P }, x + 62, y + 7, 54, 60, { fill: pal.soft, f: -1 });
        ui.text('Exhibition: ' + ex.a.name + ' v ' + ex.b.name, x + 124, y + 24, { size: 13, maxW: w - 220 });
        ui.text(ex.a.P.species.name + ' v ' + ex.b.P.species.name + (ex.a.nb ? ' · ' + ex.a.trainer + ' v ' + ex.b.trainer : ''), x + 124, y + 41, { size: 11, bold: false, maxW: w - 220 });
        ui.text(modes[ex.mode] + ' · watch and bet' + (ex.a.nb ? '' : ', any time'), x + 124, y + 57, { size: 11, bold: false, color: pal.plum, maxW: w - 220 });
        if (ui.btn(x + w - 92, y + 18, 78, 38, 'Watch', { size: 13, fill: pal.plum })) betWindow({ key: ex.key, mode: ex.mode, fee: 0, exh: { arena: arena.id, slot: ex.slot } }, arena, ex.b, null, ex);
        return;
      }
      const card = cards[i - exs.length], opp = EC.opponentFor(S, arena, card), done = (S.bets[card.key] === S.day || (opp.nb && opp.nb.fought === S.day)) && !card.boss;
      // which of your caged birds may take it on: its own weight, or one class lighter
      const owc = opp.P.weightClass, fit = caged().filter((c) => ST.isAdult(c) && !ST.isRetired(c) && EC.weightFits(ST.pheno(c).weightClass, owc) && (!c.person || card.tier >= 3)).length;
      const cls = EC.className(owc);
      common.portrait(opp.nb || { P: opp.P }, x + 4, y + 7, 60, 60, { fill: card.boss ? pal.mustard : pal.soft, f: -1, draw: opp.acc && !opp.nb ? { acc: opp.acc } : {} });
      ui.text((card.boss ? 'BOSS · ' : '') + cls + ': ' + opp.name + ' (' + opp.trainer + ')', x + 72, y + 22, { size: 13, maxW: w - 170 });
      ui.text(opp.P.species.name + ' · ' + common.fmtKg(opp.P.weightKg) + (opp.nb ? ' · ' + opp.nb.wins + '–' + opp.nb.losses + (opp.nb.from === 'yours' ? ' · once yours' : '') : '') + ' · ' + modes[card.mode], x + 72, y + 38, { size: 11, bold: false, maxW: w - 170, color: opp.nb && opp.nb.from === 'yours' ? pal.plum : undefined });
      ui.text(fit ? fit + ' of yours in the truck can enter' : 'for ' + EC.whoFits(owc) + ': none in the truck', x + 72, y + 52, { size: 11, bold: !!fit, color: fit ? pal.teal : pal.grey, maxW: w - 170 });
      ui.text('entry $' + card.fee + ' · purse $' + card.purse, x + 72, y + 66, { size: 11, color: pal.ink, maxW: w - 170 });
      if (ui.btn(x + w - 92, y + 18, 78, 38, done ? 'Done' : 'Enter', { size: 13, fill: card.boss ? pal.coral : pal.teal, disabled: done || S.money < card.fee })) enterBout(card, arena, opp);
    });
  }

  // ---- the sideshow: three small contests against three of the neighbours' birds
  function carnival(b) {
    const day = EC.showOfDay(S);
    ui.list('shows', b.x, b.y, b.w, b.h, EC.SHOWS.length, 60, (i, x, y, w) => {
      const sh = EC.SHOWS[i], done = S.bets['show:' + sh.id] === S.day;
      const sub = sh.id === 'pageant' ? 'Today the judges want ' + { big: 'size', tiny: 'something dainty', bright: 'bright colours', odd: 'the bizarre' }[day.taste] + '.' : sh.desc;
      if (row(x, y, w, { icon: sh.id === 'dash' ? 'bolt' : sh.id === 'hop' ? 'up' : 'star', iconCol: pal.coral, title: sh.name + ' · prize $' + sh.prize, sub, price: sh.fee, btn: done ? 'Done' : 'Enter', off: done || S.money < sh.fee })) {
        common.pick('Who goes in?', caged().filter((c) => !c.person), (c) => runShow(sh, c, day), (c) => { const why = ST.isRetired(c) ? 'Retired: too old for the show.' : ST.isAdult(c) ? '' : 'Too young.'; return { text: why, ok: !why, label: 'Send in' }; });
      }
    });
  }
  // the contest itself happens live, in its own scene (scenes/show.js): pay at the gate and go in
  function runShow(sh, c, day) {
    S.money -= sh.fee; S.bets['show:' + sh.id] = S.day;
    RB.game.save();
    RB.game.go('show', { show: sh.id, c, day, back: 'site', backArgs: { site: site.id } });
  }

  // ---- falconry: the Falconer's Tent sells birds of prey and their gear; the Flying Field drills them
  const FD = RB.field;
  const huntLine = (c) => { const h = FD.huntStats(c); return 'fly ' + h.fly + ' · stamina ' + h.stamina + ' · agility ' + h.agility + ' · burst ' + h.burst; };
  function mews(b) {
    const y0 = b.y + tabs(['Birds of prey', 'Gear', 'Glove'], b.x, b.y, b.w), h = b.h - (y0 - b.y);
    if (tab === 1) { shopList(b.x, y0, b.w, h, IT.STOCK.mews); return; }
    if (tab === 2) {
      ui.text('Your glove: level ' + FD.gloveLevel(S) + ' of ' + FD.GLOVE_MAX + (S.equip[FD.SILVER] ? ', and the silver glove (no daily limit on catches)' : '') + '.', b.x + 4, y0 + 12, { size: 12, bold: false, color: pal.plum, maxW: b.w - 8 });
      upgrades(b.x, y0 + 20, b.w, h - 20, ['glove']);
      return;
    }
    const stock = FD.mewsStock(S);
    ui.text('Falcons, owls and eagles. New birds every three days.', b.x + 4, y0 + 12, { size: 12, bold: false, color: pal.plum, maxW: b.w - 8 });
    if (!stock.length) { ui.para('All flown. Come back in a few days.', b.x + 4, y0 + 26, b.w, { size: 13 }); return; }
    ui.list('mews', b.x, y0 + 20, b.w, h - 20, stock.length, 60, (i, x, y, w) => {
      const e = stock[i], c = { g: e.g, age: 4, train: {}, cond: 1, wins: 0, hp: 1, _P: null, name: e.name };
      if (row(x, y, w, { P: e.P, title: e.name + ', ' + e.P.species.name.toLowerCase(), sub: common.fmtKg(e.P.weightKg) + ' · ' + huntLine(c) + (FD.nightHunter(e.P) ? ' · hunts by night' : ''), price: e.price, btn: 'Buy' })) {
        if (pay(e.price)) {
          S.mews.sold[e.key] = true;
          const nc = ST.addBird(S, e.g, { at: 'cage', name: e.name, age: 4, bond: 0.12, origin: 'bought' });
          common.discover(S, nc); common.checkAch(S);
          say = 'It does not know you. Not yet. Work with it, and it will.';
        }
      }
    });
  }
  // a plain shop list of items (the tent's gear)
  function shopList(x0, y0, w0, h0, stock) {
    ui.list('gear' + site.id, x0, y0, w0, h0, stock.length, 60, (i, x, yy, w) => {
      const it = IT.ITEMS[stock[i]], endless = ST.endless(S, it.id), owned = (it.kind === 'equip' && S.equip[it.id]) || endless;
      const have = it.kind === 'equip' ? '' : endless ? ' · endless in a sandbox game' : ' · you have ' + ST.count(S, it.id);
      if (row(x, yy, w, { item: it.id, title: it.name, sub: it.desc + have, price: it.price, btn: endless ? '∞' : owned ? 'Owned' : 'Buy', off: owned })) {
        if (pay(it.price)) { if (it.kind === 'equip') S.equip[it.id] = true; else ST.give(S, it.id, 1); }
      }
    });
  }
  function flyfield(b) {
    const list = S.birds.filter((c) => (c.at === 'hawk' || c.at === 'cage') && FD.isRaptor(c)); // the hawk box's, and any in the cage
    const ph = ui.para((['One drill', 'Two drills', 'Three drills', 'Four drills'][FD.DRILLS_A_DAY - 1] || FD.DRILLS_A_DAY + ' drills') + ' a day for each bird of prey, $' + (S.sandbox ? 0 : FD.DRILL_FEE) + ' each: Lure chase (fly speed), Long flights (stamina), Hidden lure (agility), Quick starts (burst). Each is a game: it adds ' + Math.round(FD.FAL_STEP * 100) + '%, and up to ' + Math.round((FD.FAL_STEP + FD.DRILL_BONUS[2]) * 100) + '% played well, to a top of ' + Math.round(FD.FAL_MAX * 100) + '%.', b.x + 4, b.y, b.w - 8, { size: 12, color: pal.plum });
    if (!list.length) { ui.para('Bring a bird of prey in your truck: a falcon, an owl, an eagle... The Falconer\'s Tent, just down the hill, sells them.', b.x + 4, b.y + ph + 8, b.w - 8, { size: 13 }); return; }
    const per = b.w < 520 ? 2 : 4, rowH = per === 2 ? 130 : 92; // two rows of two drills on a narrow screen
    ui.list('drill', b.x, b.y + ph + 6, b.w, b.h - ph - 6, list.length, rowH, (i, x, y, w) => {
      const c = list[i], f = FD.falOf(c), block = !ST.isAdult(c) ? 'too young for drills' : FD.drillRetired(c) ? 'retired: hunts on, no more drills' : '', n = FD.drillsToday(S, c), done = n >= FD.DRILLS_A_DAY;
      ui.rect(x, y + 2, w - 6, rowH - 6, pal.paper, 10);
      common.portrait(c, x + 4, y + 6, 48, 48, { fill: pal.soft });
      ui.text(c.name + (FD.hooded(c) ? ' · hooded' : ''), x + 60, y + 22, { size: 14, maxW: w - 70 });
      ui.text(huntLine(c) + ' · trust ' + Math.round(c.bond * 100) + '%' + (block ? ' · ' + block : ' · drills today ' + n + '/' + FD.DRILLS_A_DAY), x + 60, y + 40, { size: 11, bold: false, maxW: w - 70, color: block ? pal.coral : done ? pal.grey : pal.ink });
      const bw = Math.min(130, (w - 72) / per - 6);
      FD.DRILLS.forEach((d, k) => {
        const full = f[d[0]] >= FD.FAL_MAX - 1e-9, why = block || (done ? 'done' : full ? 'max' : '');
        if (ui.btn(x + 60 + (k % per) * (bw + 6), y + 50 + Math.floor(k / per) * 38, bw, 32, d[1] + ' +' + Math.round(f[d[0]] * 100) + '%', { size: per === 2 ? 11 : 10, fill: why ? pal.grey : pal.teal, disabled: !!why })) {
          const err = FD.drill(S, c, d[0]);
          if (err) { ui.toast(err, pal.coral); RB.audio.play('error'); }
          else { RB.game.save(); RB.game.go('drill', { c, kind: d[0], back: 'site', backArgs: { site: site.id } }); }
        }
      });
    });
  }
  // ---- the Fishing Ranch: send a bird fishing off the pier, race the regulars, sell the catch
  function ranch(b) {
    const y0 = b.y + tabs(['Fish', 'Race', 'Market'], b.x, b.y, b.w), h = b.h - (y0 - b.y);
    if (tab === 0) {
      const list = caged().filter((c) => !c.person);
      ui.text('Twice a day for each bird, an hour on the pier each time. Sea birds do best.', b.x + 4, y0 + 12, { size: 12, bold: false, color: pal.plum, maxW: b.w - 8 });
      if (!list.length) { ui.para('Bring a bird in your truck. A pelican, a gull, a penguin: anything that likes the water.', b.x + 4, y0 + 26, b.w, { size: 13 }); return; }
      const sorted = list.slice().sort((a, c) => FD.fishRating(ST.pheno(c)) - FD.fishRating(ST.pheno(a)));
      ui.list('fish', b.x, y0 + 20, b.w, h - 20, sorted.length, 60, (i, x, y, w) => {
        const c = sorted[i], r = FD.fishRating(ST.pheno(c)), why = FD.canFish(S, c), left = FD.FISH_TRIPS - FD.tripsToday(S, c);
        if (row(x, y, w, { c, title: c.name + ' · fishing ' + r, sub: why || (left + ' trip' + (left === 1 ? '' : 's') + ' left today' + (FD.divesUnder(ST.pheno(c)) ? ' · dives right under' : '')), subCol: why ? pal.coral : r >= 60 ? pal.teal : undefined, btn: 'Fish', off: !!why })) {
          RB.game.go('fishing', { mode: 'trip', c, back: 'site', backArgs: { site: site.id } });
        }
      });
    } else if (tab === 1) {
      const riv = FD.raceRivals(S), done = FD.racedToday(S);
      ui.para('The first to land ' + FD.RACE_FISH + ' fish wins (or the most, if nobody does in ' + FD.RACE_TIME + ' seconds). Entry $' + FD.RACE_FEE + ', first place $' + FD.RACE_PRIZE[0] + ', second $' + FD.RACE_PRIZE[1] + '. One race a day.', b.x + 4, y0 + 2, b.w - 8, { size: 12, color: pal.plum });
      riv.forEach((e, i) => {
        const P = ST.pheno(e.c), y = y0 + 40 + i * 58;
        row(b.x, y, b.w, { P, title: e.c.name + ', ' + P.species.name.toLowerCase(), sub: e.owner + '\'s · fishing ' + FD.fishRating(P) });
      });
      const by = y0 + 40 + riv.length * 58 + 6;
      if (ui.btn(b.x, by, Math.min(260, b.w), 42, done ? 'Raced today' : 'Enter a bird · $' + FD.RACE_FEE, { fill: pal.coral, disabled: done || S.money < FD.RACE_FEE, size: 14 })) {
        common.pick('Who races?', FD.raceEntrants(S), (c) => { // from the truck's cage or the boat's fishing cabin
          S.money -= FD.RACE_FEE; S.ranch = S.ranch || {}; S.ranch.raced = S.day; RB.game.save();
          RB.game.go('fishing', { mode: 'race', c, seed: (S._rng.int(1, 2e9)) >>> 0, back: 'site', backArgs: { site: site.id } });
        }, (c) => { const why = c.mutant ? 'Not near water.' : ST.isAdult(c) ? '' : 'Too young.'; return { text: why || 'fishing ' + FD.fishRating(ST.pheno(c)), ok: !why, label: 'Race' }; },
        'Nobody along to race. Bring a bird in the truck\'s cage or the boat\'s fishing cabin (a gull, a pelican, a cormorant...).');
      }
    } else {
      // the fishing collar, for a great cormorant that would swallow the big fish (angling.js)
      const cl = IT.ITEMS.collar, have = ST.count(S, 'collar');
      if (row(b.x, y0, b.w, { item: 'collar', title: cl.name + (have ? ' (you have ' + have + ')' : ''), sub: 'For a great cormorant: put it on from the bird\'s Fishing tab.', price: cl.price, btn: 'Buy' }) && pay(cl.price)) { ST.give(S, 'collar', 1); say = 'Loose enough to breathe, tight enough to keep the big ones out of its belly.'; }
      const yF = y0 + 64, hF = h - 64;
      const fish = Object.keys(S.inv).filter((id) => IT.ITEMS[id] && IT.ITEMS[id].kind === 'fish' && S.inv[id] > 0);
      const price = (id) => Math.round(IT.ITEMS[id].price * (keeper ? keeper.wealth * 0.4 + 0.6 : 1));
      if (!fish.length) { ui.para('Nothing to sell. Bring me fish and I pay well for them: better than any shop in town.', b.x + 4, yF + 6, b.w, { size: 13 }); return; }
      const all = fish.reduce((sum, id) => sum + price(id) * S.inv[id], 0);
      if (ui.btn(b.x, yF, Math.min(260, b.w), 38, 'Sell all fish · $' + all, { fill: pal.mustard, color: pal.ink, size: 13 })) {
        for (const id of fish) delete S.inv[id];
        earn(all); say = 'Fresh as the morning. Pleasure doing business.';
      }
      ui.list('fishsell', b.x, yF + 46, b.w, hF - 46, fish.length, 60, (i, x, y, w) => {
        const id = fish[i];
        if (row(x, y, w, { item: id, title: IT.ITEMS[id].name + ' x' + S.inv[id], sub: IT.ITEMS[id].desc, price: price(id), btn: 'Sell', fill: pal.mustard, color: pal.ink })) { ST.take(S, id); earn(price(id)); }
      });
    }
  }

  // Old Tibúrcio says something different every day (and some days it is hard to say what he means)
  const TIBURCIO = ['The hood is a kindness. A bird that cannot see cannot be afraid.', 'They trust the hand that works with them, not the hand that feeds them. Remember that.',
    'I have flown birds longer than this hill has had a name.', 'Something up there watched you coming. It told me.', 'Owls by night, falcons by day. And some that care for neither.',
    'My back? Forty years bent over a glove. Do not ask about the other forty.', 'Every bird you fly flies a little of you, too.', 'Feed a hawk and it likes you. Hunt with it, and it is yours.'];
  const LINES = {
    flyfield: 'Old Tibúrcio shuffles over from his tent, lure in hand. "Well? Which one flies today?"',
    ranch: 'Fish don\'t bite at the hook here: the birds go in after them. Pelicans, gulls, penguins, whoever likes a swim.',
    feed: 'Grain, tonics and timber. What will it be?', tools: 'Nets catch birds. Shovels find what the birds cannot.', hatter: 'A bird without a hat is just poultry.', market: 'You did not buy it here.',
    garage: 'She will do sixty with a tail wind.', vet: 'Dazed? Pecked? I have seen worse.', bank: 'Every day you do not pay, I think of you.', bfc: 'It\'s finger-peckin\' good! What have you brought the Coronel?',
    quarry: 'No shovels inside the ropes! Take a brush and go gently. Most of what lies under the dust is bone, and some of it is very, very big. Some of it has teeth.',
    carnival: 'Step right up! Fastest, highest, fairest!', backyard: 'Sand, a fence and a crowd. Same as it ever was.', county: 'We keep it clean here. Mostly.', city: 'Weigh in, pay up, and may the better bird win.',
    cellar: 'No names, no questions. People welcome, in their weight.', grand: 'Only champions stand on this sand.',
  };

  RB.scenes.site = {
    enter(args) {
      S = RB.game.S; world = RB.game.world; site = world.site[args.site]; tab = 0; t = 0;
      base = world.npcs.find((n) => n.site === site.id) || null;
      keeper = base ? RB.npc.current(S, base) : null;
      say = site.kind === 'house' || site.kind === 'exotic' ? RB.npc.greeting(S, keeper) : RB.npc.chirp(keeper) + (site.id === 'mews' && !(keeper && keeper.sub) ? TIBURCIO[S.day % TIBURCIO.length] : LINES[site.id] || site.line || 'Hello.');
      if (site.id === 'bfc') say = RB.npc.coronelHint(S, base) || say; // every other day, the Coronel lets slip where he keeps things
      if (keeper) RB.npc.info(S, keeper.id).met = true;
      // the arenas' lobby and the night shops have music of their own; elsewhere the day or night music plays on
      RB.audio.setTune(site.id === 'cellar' || site.id === 'market' ? 'nightshop' : site.kind === 'arena' ? 'arena' : S.time >= 19 ? 'night' : 'day');
    },
    update(dt) { if (common.checkBroke(S, 'map')) return; t += dt; },
    debug() { return { setTab: (i) => { tab = i; }, sortPick: () => isleSortPick(S.isleSort || (S.isleSort = { key: 'gen', up: false })) }; },
    draw(ctx) {
      const v = ui.view;
      ctx.fillStyle = site.id === 'cellar' ? '#4a4460' : site.id === 'bfc' ? '#f7e3de' : site.kind === 'exotic' ? '#efe2f2' : pal.cream; ctx.fillRect(0, 0, v.w, v.h);
      // header: who you are talking to, and what they say
      ui.rect(0, 0, v.w, 70, pal.ink);
      if (keeper) { // whoever minds the place (BFC's is the Coronel himself): tap the portrait to net them
        common.portrait({ P: RB.pheno.express(keeper.g) }, 8, 8, 54, 54, { fill: pal.paper, draw: { clothes: keeper.clothes } });
        if (RB.npc.vacancy(S, base) === '') common.keeperTap(S, base, 8, 8, 54, 54, () => { RB.game.go('map'); });
      }
      const name = keeper ? keeper.name : site.name;
      ui.text(site.kind === 'house' ? name : site.name, 70, 24, { size: 16, color: pal.white, maxW: v.w - 252 });
      const lines = ui.wrap((site.kind === 'house' || site.kind === 'isle' ? '' : name + ': ') + say, v.w - 252, 11, false);
      lines.slice(0, 3).forEach((ln, i) => ui.text(ln, 70, 40 + i * 13, { size: 11, color: pal.sand, bold: false }));
      ui.money(S.money, v.w - 104, 28, { size: 14, color: pal.white, align: 'right' });
      if (ui.btn(v.w - 96, 14, 88, 42, 'Leave', { icon: 'left', fill: pal.coral, size: 13, key: 'Escape' })) { RB.audio.play('click'); RB.game.save(); RB.game.go('map'); }
      ui.text('In the truck: ' + caged().length, v.w - 104, 50, { size: 11, color: pal.sand, align: 'right', bold: false });
      const bw = Math.min(v.w - 16, 640), b = { x: (v.w - bw) / 2, y: 78, w: bw, h: v.h - 86 };
      const k = site.kind;
      if (k === 'shop') shop(b);
      else if (k === 'garage') upgrades(b.x, b.y, b.w, b.h, Object.keys(IT.UPGRADES).filter((id) => IT.UPGRADES[id].at === 'garage'));
      else if (k === 'vet') vet(b);
      else if (k === 'bank') bank(b);
      else if (k === 'bfc') bfc(b);
      else if (k === 'house' || k === 'exotic') house(b);
      else if (k === 'quarry') quarry(b);
      else if (k === 'isle') isle(b);
      else if (k === 'arena') arenaSite(b);
      else if (k === 'carnival') carnival(b);
      else if (k === 'mews') mews(b);
      else if (k === 'flyfield') flyfield(b);
      else if (k === 'ranch') ranch(b);
    },
  };
})();
