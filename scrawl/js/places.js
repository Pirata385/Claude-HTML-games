// Scrawl — the things the world leaves for the player: altars (rest, save, regrow, reforge,
// empower, redesign, travel), chests, tomes of power, and nests that wake when you come near.
(function () {
  'use strict';
  const G = window.G;
  const REACH = 22;
  const BROOD = {
    beast: ['wolf', 'spider', 'beetle', 'boar'],
    undead: ['zombie', 'skeleton', 'ghoul'],
    entity: ['wisp', 'eyes', 'shade'],
  };
  const key = (o) => o.type + ':' + o.x + ':' + o.y;
  const RMUL = { common: 1, rare: 1.6, epic: 2.5, legendary: 4, holy: 6 };

  function init(game) {
    game.used = game.used || new Set();
    game.altars = game.altars || new Map();
    game.nests = new Map();
    game.prompt = null;
  }
  function rngFor(game, o) { return new G.RNG((G.strHash(key(o)) ^ (game.seed || 0)) >>> 0); }
  function tierAt(game, x, y) { return G.Enemies ? Math.round(G.Enemies.tierAt(game, x, y)) : 1; }

  // ---------- each frame ----------
  function update(game, dt) { findPrompt(game, true); }
  // What the player could use right now; also wakes nests and finds altars on the way.
  function findPrompt(game, live) {
    const p = game.player;
    game.prompt = null;
    if (!p || p.dead) return null;
    let best = null, bd = REACH;
    for (const o of game.objects.values()) {
      const dx = o.x - p.cx, dy = o.y - p.feet;
      if (Math.abs(dx) > 220 || Math.abs(dy) > 220) continue;
      const d = Math.hypot(dx, dy);
      if (o.type === 'altar' && d < 60 && !game.altars.has(key(o))) { game.altars.set(key(o), { x: o.x, y: o.y, name: o.name }); game.emit('discover', { obj: o }); }
      if (o.type === 'nest' && live) nest(game, o, d);
      if ((o.type === 'chest' || o.type === 'tome') && game.used.has(key(o))) continue;
      if ((o.type === 'altar' || o.type === 'chest' || o.type === 'tome') && d < bd) { bd = d; best = o; }
    }
    // a thing lying at your feet comes first: the altar will still be there
    if (game.pickups) {
      // anything lying within reach of the body, from the head down to the feet
      let k = null, kd = Infinity;
      for (const q of game.pickups.list) {
        if (q.kind !== 'item' && q.kind !== 'tome' && q.kind !== 'key') continue;
        const dx = Math.abs(q.x - p.cx);
        if (dx > (p.br - p.bl) / 2 + 14 || q.y < p.cy - 24 || q.y > p.feet + 10) continue;
        if (dx < kd) { kd = dx; k = q; }
      }
      if (k) best = null;
      if (k) game.prompt = { pickup: k, text: 'Take ' + (k.item ? k.item.name : k.kind === 'key' ? 'the ' + ((G.GUARDIANS && G.GUARDIANS[k.boss] && G.GUARDIANS[k.boss].key) || 'key') : 'the tome') };
    }
    if (best) game.prompt = { obj: best, text: best.type === 'altar' ? 'Rest at the ' + (best.name || 'altar') : best.type === 'chest' ? 'Open the chest' : 'Read the tome' };
    return game.prompt;
  }
  function use(game) {
    const pr = findPrompt(game, false);
    if (!pr) return false;
    if (pr.obj) return interact(game, pr.obj);
    if (pr.pickup) return take(game, pr.pickup);
    return false;
  }
  function take(game, k) {
    const p = game.player;
    if (k.item && !G.Items.grant(p, k.item)) { game.emit('bagfull', {}); return false; }
    if (k.kind === 'tome' && k.power) learn(game, k.power);
    if (k.kind === 'key') { if (!p.keys.includes(k.boss)) p.keys.push(k.boss); game.defeated.add(k.boss); game.emit('key', { i: k.boss, count: p.keys.length }); }
    game.pickups.remove(k);
    game.emit('take', { item: k.item, kind: k.kind, pickup: k });
    return true;
  }

  // ---------- objects ----------
  function interact(game, o) {
    if (o.type === 'altar') { rest(game, o); game.emit('altar', { obj: o }); return true; }
    if (game.used.has(key(o))) return false;
    if (o.type === 'chest') return openChest(game, o);
    if (o.type === 'tome') {
      game.used.add(key(o));
      const r = rngFor(game, o);
      const pw = G.Powers.generate(r, G.Powers.rollRarity(r, 0.15 * tierAt(game, o.x, o.y)));
      learn(game, pw);
      for (let i = 0; i < 24; i++) game.particles.spawn(o.x + (Math.random() - 0.5) * 8, o.y - 6, (Math.random() - 0.5) * 50, -Math.random() * 70, G.hex32(pw.col), 0, 0.9, -0.2, G.PF.GLOW);
      return true;
    }
    return false;
  }
  function learn(game, pw) {
    const p = game.player;
    const i = p.powers.indexOf(null);
    if (i >= 0) p.powers[i] = pw; else p.grimoire.push(pw);
    game.emit('learn', { p: pw, slot: i });
  }
  function drop(game, x, y, it) {
    const k = game.pickups.add('item', x, y, { item: it, col: (G.RARITY.find((r) => r.id === it.rarity) || G.RARITY[0]).col });
    k.vy = -110 - Math.random() * 40;
    return k;
  }
  function owned(p) { return (p.artifacts || []).map((a) => a.id); }
  function openChest(game, o) {
    const p = game.player, r = rngFor(game, o);
    game.used.add(key(o));
    const tier = Math.max(o.tier || 1, tierAt(game, o.x, o.y));
    const n = 1 + (r.chance(0.25 * (o.tier || 1)) ? 1 : 0);
    for (let i = 0; i < n; i++) drop(game, o.x, o.y - 6, G.Items.loot(r, tier, { luck: 0.12 * (o.tier || 1), owned: owned(p) }));
    game.pickups.shards(o.x, o.y - 6, 4 + tier * 3 + r.int(0, 6));
    for (let i = 0; i < 30; i++) game.particles.spawn(o.x + (Math.random() - 0.5) * 10, o.y - 4, (Math.random() - 0.5) * 70, -Math.random() * 90, G.rgb(255, 214, 120), 0, 0.8, 0.4, G.PF.GLOW);
    game.emit('chest', { obj: o });
    return true;
  }
  // Rest: heal, regrow, wake here next time. The game's listeners save.
  function rest(game, o) {
    const p = game.player;
    p.heal(true);
    p.regrow();
    p.godelUsed = false;
    game.spawnPoint = { x: o.x + 14, y: Math.round(o.y) + 1 };
    game.lastAltar = key(o);
    game.altars.set(key(o), { x: o.x, y: o.y, name: o.name });
    for (let i = 0; i < 26; i++) game.particles.spawn(p.cx + (Math.random() - 0.5) * p.bw, p.feet, (Math.random() - 0.5) * 20, -30 - Math.random() * 60, G.rgb(255, 236, 180), 0, 1.1, -0.3, G.PF.GLOW);
    game.emit('rest', { obj: o });
  }
  function travel(game, k) {
    const a = game.altars.get(k);
    if (!a) return false;
    const p = game.player;
    game.placeOnGround(p, a.x + 10, Math.round(a.y) + 1);
    game.cam.x = p.cx; game.cam.y = p.cy;
    game.spawnPoint = { x: a.x + 14, y: Math.round(a.y) + 1 };
    game.lastAltar = k;
    game.emit('travel', { to: a });
    return true;
  }

  // ---------- shards for power ----------
  const empowerCost = (pw) => Math.round(25 * RMUL[pw.rarity] * Math.pow(1.55, pw.level - 1));
  const reforgeCost = (pw) => Math.round(18 * RMUL[pw.rarity] * (1 + 0.3 * (pw.level - 1)));
  function pay(game, n) {
    const p = game.player;
    if ((p.shards || 0) < n) { game.emit('poor', { need: n }); return false; }
    p.shards -= n;
    return true;
  }
  function empower(game, pw) {
    if (!pay(game, empowerCost(pw))) return false;
    G.Powers.empower(pw);
    game.emit('empower', { p: pw });
    return true;
  }
  function reforge(game, pw, part) {
    if (!pay(game, reforgeCost(pw))) return null;
    const neu = G.Powers.reforge(new G.RNG((Math.random() * 2 ** 31) >>> 0), pw, part);
    const p = game.player;
    let i = p.powers.indexOf(pw);
    if (i >= 0) p.powers[i] = neu;
    else if ((i = p.grimoire.indexOf(pw)) >= 0) p.grimoire[i] = neu;
    game.emit('reforge', { from: pw, p: neu });
    return neu;
  }

  // ---------- nests ----------
  function nest(game, o, d) {
    const k = key(o);
    if (game.used.has(k)) return;
    let st = game.nests.get(k);
    if (!st) {
      if (d > 150) return;
      const r = rngFor(game, o);
      const tier = tierAt(game, o.x, o.y);
      const n = 2 + Math.min(3, Math.floor((tier - 1) / 2)) + r.int(0, 1); // two or three near the start
      const pool = BROOD[o.family] || BROOD.beast;
      st = { brood: [], tier };
      for (let i = 0; i < n; i++) {
        const id = r.pick(pool);
        const def = G.ENEMIES[id];
        const x = o.x + (i - (n - 1) / 2) * 14;
        let y = o.y - 4;
        if (!def.float && !def.burrow) { const g = G.Enemies.findGround(game, x, o.y - 10, 16); if (g !== null) y = g - 2; }
        else y = o.y - 20;
        const c = G.Enemies.spawn(game, id, x, y, { tier, champion: i === 0 && r.chance(0.3) });
        c.nestKey = k; c.target = game.player; c.brain.aggro = 6;
        st.brood.push(c);
      }
      game.nests.set(k, st);
      game.emit('nest', { obj: o });
      return;
    }
    if (st.brood.every((c) => c.dead)) {
      game.used.add(k);
      game.nests.delete(k);
      const r = rngFor(game, o);
      const it = r.chance(0.3) ? null : G.Items.loot(r, st.tier, { luck: 0.2, owned: owned(game.player) });
      if (it) drop(game, o.x, o.y - 6, it);
      else { const pw = G.Powers.generate(r, G.Powers.rollRarity(r, 0.3)); const t = game.pickups.add('tome', o.x, o.y - 6, { power: pw, col: pw.col }); t.vy = -100; }
      game.emit('nestCleared', { obj: o });
    } else if (st.brood.every((c) => c.dead || !game.creatures.includes(c))) game.nests.delete(k); // wandered off: it wakes again later
  }

  // ---------- drawing ----------
  function draw(ctx, game, camX, camY, light, time) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    for (const o of game.objects.values()) {
      const x = Math.round(o.x - camX), y = Math.round(o.y - camY);
      if (x < -30 || y < -40 || x > W + 30 || y > H + 30) continue;
      const used = game.used.has(key(o));
      if (o.type === 'altar') {
        const lit = game.lastAltar === key(o);
        const fl = 0.75 + Math.sin(time * 9 + o.x) * 0.15 + Math.sin(time * 23) * 0.08;
        // pedestal, basin and flame
        ctx.fillStyle = '#17131d'; ctx.fillRect(x - 4, y - 10, 9, 11); ctx.fillRect(x - 7, y - 13, 15, 4);
        ctx.fillStyle = '#6d6878'; ctx.fillRect(x - 3, y - 9, 7, 9); ctx.fillRect(x - 6, y - 12, 13, 2);
        ctx.fillStyle = '#8f8a9c'; ctx.fillRect(x - 3, y - 9, 2, 9); ctx.fillRect(x - 6, y - 12, 13, 1);
        ctx.fillStyle = '#48434f'; ctx.fillRect(x - 5, y - 1, 11, 2);
        ctx.fillStyle = lit ? '#e8c66a' : '#5a86a8'; ctx.fillRect(x, y - 7, 1, 1); ctx.fillRect(x - 1, y - 5, 3, 1); ctx.fillRect(x, y - 3, 1, 1);
        const h = Math.round(3 + fl * 3);
        ctx.fillStyle = lit ? '#ffb347' : '#6fb4ff'; ctx.fillRect(x - 2, y - 13 - h + 2, 5, h - 1);
        ctx.fillStyle = lit ? '#ffe9a8' : '#cfe9ff'; ctx.fillRect(x - 1, y - 13 - h + 1, 3, h - 2); ctx.fillRect(x, y - 14 - h, 1, 2);
        if (light) light.addPoint(x, y - 15, lit ? G.rgb(255, 210, 140) : G.rgb(140, 200, 255), 1.6 * fl);
      } else if (o.type === 'chest') {
        ctx.fillStyle = '#1a1410'; ctx.fillRect(x - 6, y - 8, 13, 9);
        ctx.fillStyle = used ? '#5a4330' : '#7a5636'; ctx.fillRect(x - 5, y - 7, 11, 7);
        ctx.fillStyle = (o.tier || 1) >= 3 ? '#e0c060' : (o.tier || 1) >= 2 ? '#b8bcc4' : '#9a7a4a';
        ctx.fillRect(x - 5, y - 5, 11, 1);
        if (used) { ctx.fillStyle = '#1a1410'; ctx.fillRect(x - 5, y - 11, 11, 3); ctx.fillStyle = '#5a4330'; ctx.fillRect(x - 4, y - 10, 9, 1); }
        else { ctx.fillStyle = '#ffd95a'; ctx.fillRect(x, y - 4, 1, 2); if (light) light.addPoint(x, y - 4, G.rgb(255, 210, 120), 0.4); }
      } else if (o.type === 'tome' && !used) {
        const b = Math.round(Math.sin(time * 2 + o.x) * 2);
        ctx.fillStyle = '#1a1020'; ctx.fillRect(x - 4, y - 13 + b, 9, 7);
        ctx.fillStyle = '#7d4ab0'; ctx.fillRect(x - 3, y - 12 + b, 3, 5); ctx.fillRect(x + 1, y - 12 + b, 3, 5);
        ctx.fillStyle = '#efe6ff'; ctx.fillRect(x, y - 12 + b, 1, 5);
        if (light) light.addPoint(x, y - 10 + b, G.rgb(190, 130, 255), 0.9);
      } else if (o.type === 'nest' && !used) {
        const pulse = 0.5 + Math.sin(time * 3 + o.x) * 0.5;
        const col = o.family === 'undead' ? [190, 220, 150] : o.family === 'entity' ? [180, 120, 255] : [200, 70, 60];
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.35 + pulse * 0.4})`;
        ctx.fillRect(x - 3, y - 4, 7, 4); ctx.fillRect(x - 1, y - 6, 3, 2);
        if (light) light.addPoint(x, y - 3, G.rgb(col[0], col[1], col[2]), 0.3 + pulse * 0.4);
      }
    }
  }

  G.Places = { key, init, update, use, take, interact, rest, travel, empower, reforge, empowerCost, reforgeCost, learn, draw, drop, BROOD };
})();
