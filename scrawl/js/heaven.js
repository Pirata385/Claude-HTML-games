// Scrawl — Heaven: a closed court of cloud, gold and light far above the origin.
// Seven keys open a beam at the Altar of Beginnings; the beam lifts you here.
// The angel waits in the court; when it is overcome the gate opens, and walking
// through it brings the ending.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M;

  const HV = (G.Heaven = {
    X0: -640, X1: 640, FLOOR: -6000, CEIL: -6800,
    ALTAR_X: -560, ARRIVAL_X: -526, START_X: -380, GATE_X: 560, BRAZEN_X: 0,
    PILLARS: [-430, -290, -130, 130, 290, 430],
    CLOUDS: [[-210, -205, 34], [0, -250, 40], [210, -205, 34]],
  });

  // The floor of cloud rolls gently, flat by the altar and before the gate.
  HV.floorAt = function (x) {
    x = Math.round(x);
    if (Math.abs(x - HV.ALTAR_X) < 40 || Math.abs(x - HV.GATE_X) < 60 || Math.abs(x - HV.BRAZEN_X) < 24) return HV.FLOOR;
    return HV.FLOOR + Math.round(3 * Math.sin(x / 41) + 2 * Math.sin(x / 17 + 1));
  };
  HV.contains = (x, y) => x >= HV.X0 - 40 && x <= HV.X1 + 40 && y >= HV.CEIL - 40 && y <= HV.FLOOR + 80;
  HV.touches = (c) => {
    const bx = c.cx * 64, by = c.cy * 64;
    return bx + 63 >= HV.X0 - 40 && bx <= HV.X1 + 40 && by + 63 >= HV.CEIL - 40 && by <= HV.FLOOR + 80;
  };

  // What one cell of the court is made of: [material, background].
  function cell(gen, x, y) {
    if (x < HV.X0 + 20 || x > HV.X1 - 20) return y <= HV.FLOOR + 60 && y >= HV.CEIL - 20 ? [M.AETHER, M.AETHER] : [M.AIR, 0];
    if (y < HV.CEIL) return y >= HV.CEIL - 20 ? [M.AETHER, M.AETHER] : [M.AIR, 0];
    const f = HV.floorAt(x);
    if (y >= f) return y < f + 10 ? [M.CLOUD, M.CLOUD] : y <= HV.FLOOR + 60 ? [M.AETHER, M.AETHER] : [M.AIR, 0];
    // the gate: two posts, a lintel and bars that fall away once the angel is overcome
    const gx = x - HV.GATE_X;
    if (Math.abs(gx) <= 24 && y >= f - 158) {
      if (y < f - 150) return [M.GOLD, M.GOLD];
      if (Math.abs(gx) >= 16 && Math.abs(gx) <= 22) return [M.GOLD, M.GOLD];
      if (Math.abs(gx) < 16) return !gen.heavenOpen && gx % 4 === 0 ? [M.GOLD, M.HOLY] : [M.AIR, M.HOLY];
    }
    if (gx > 24) return [M.AIR, M.HOLY]; // the light beyond
    // golden pillars: solid capitals to stand on; the shafts are painted behind you (see draw)
    for (const px of HV.PILLARS) {
      const dx = Math.abs(x - px);
      if (dx > 12) continue;
      if (y >= f - 4 && dx <= 7) return [M.GOLD, M.GOLD];
      if (y >= f - 132 && y < f - 124) return [M.GOLD, M.GOLD];
    }
    for (const [cx, dy, rx] of HV.CLOUDS) {
      const ex = (x - cx) / rx, ey = (y - (HV.FLOOR + dy)) / 5;
      if (ex * ex + ey * ey < 1) return [M.CLOUD, 0];
    }
    return [M.AIR, 0];
  }
  HV.stamp = function (gen, c, objs) {
    const bx = c.cx * 64, by = c.cy * 64;
    for (let ly = 0; ly < 64; ly++) for (let lx = 0; lx < 64; lx++) {
      const x = bx + lx, y = by + ly;
      if (!HV.contains(x, y)) continue;
      const [m, bg] = cell(gen, x, y);
      const i = (ly << 6) | lx;
      c.mat[i] = m; c.bg[i] = bg; c.aux[i] = G.LIFE[m];
    }
    const mine = (o) => o.x >> 6 === c.cx && o.y >> 6 === c.cy;
    for (const o of [
      { type: 'altar', x: HV.ALTAR_X, y: HV.floorAt(HV.ALTAR_X) - 1, name: 'Altar of Heaven' },
      { type: 'gate', x: HV.GATE_X, y: HV.floorAt(HV.GATE_X) - 1 },
      { type: 'brazen', x: HV.BRAZEN_X, y: HV.floorAt(HV.BRAZEN_X) - 1 },
    ]) if (mine(o)) objs.push(o);
  };
  HV.altar = () => ({ type: 'altar', x: HV.ALTAR_X, y: HV.floorAt(HV.ALTAR_X) - 1, name: 'Altar of Heaven' });
  HV.inside = (c) => !!c && c.cy < HV.FLOOR + 400 && c.cy > HV.CEIL - 400 && c.cx > HV.X0 - 200 && c.cx < HV.X1 + 200;
  HV.env = () => ({ skyTop: G.hex32('#f3dfa6'), skyBot: G.hex32('#e6ecff'), night: 0, daylight: 1, ambient: [1, 0.98, 0.93], heaven: true, sun: 1 });

  // ---------- the beam at the Altar of Beginnings ----------
  function origin(game) {
    if (game._origin && game.objects.has('altar:' + game._origin.x + ':' + game._origin.y)) return game._origin;
    for (const o of game.objects.values()) if (o.type === 'altar' && o.name === 'Altar of Beginnings') return (game._origin = o);
    return null;
  }
  HV.beam = function (game) {
    const p = game.player;
    if (!p || !((p.keys && p.keys.length >= 7) || game.ascended)) return null;
    return origin(game);
  };
  HV.ascend = function (game) {
    const p = game.player;
    const a = HV.altar();
    game.placeOnGround(p, HV.ARRIVAL_X, HV.floorAt(HV.ARRIVAL_X));
    game.cam.x = p.cx; game.cam.y = p.cy;
    const first = !game.ascended;
    game.ascended = true;
    const k = G.Places.key(a);
    game.altars.set(k, { x: a.x, y: a.y, name: a.name });
    game.lastAltar = k;
    game.spawnPoint = { x: a.x + 14, y: a.y + 1 };
    if (game.R) { game.R.flash = 1.4; game.R.flashCol = '#fffbe6'; }
    game.emit('ascend', { first });
  };

  // ---------- the gate and the ending ----------
  HV.openGate = function (game) {
    game.gen.heavenOpen = true;
    const f = HV.floorAt(HV.GATE_X);
    for (let y = f - 150; y < f; y++) for (let x = HV.GATE_X - 15; x <= HV.GATE_X + 15; x++) if (game.world.get(x, y) === M.GOLD) game.world.set(x, y, M.AIR);
    for (let k = 0; k < 120; k++) game.particles.spawn(HV.GATE_X + (Math.random() - 0.5) * 30, f - Math.random() * 150, (Math.random() - 0.5) * 90, -Math.random() * 60, G.rgb(255, 236, 170), 0, 1.6, -0.1, G.PF.GLOW);
  };
  function ending(game) {
    game.endingSeen = true;
    const r = new G.RNG(((game.seed || 1) ^ 0x5eed7) >>> 0);
    const pw = G.Powers.generate(r, 'holy', {});
    G.Places.learn(game, pw);
    game.emit('ending', { gift: pw });
  }

  HV.update = function (game, dt) {
    const p = game.player;
    if (!p) return;
    const was = game.inHeaven;
    game.inHeaven = HV.inside(p);
    if (game.inHeaven) game.calm = true;
    else if (was && !game.bossFight) game.calm = false;
    if (game.inHeaven) game.gen.heavenOpen = !!game.angelSlain;
    if (p.dead) return;
    const b = HV.beam(game);
    if (b && !game.inHeaven && Math.abs(p.cx - b.x) < 10 && p.cy < b.y + 8 && p.cy > b.y - 260) {
      p.vy = Math.min(p.vy, -150);
      p.vx *= 0.85;
      if (Math.random() < 0.6) game.particles.spawn(p.cx + (Math.random() - 0.5) * 12, p.feet, (Math.random() - 0.5) * 10, -60 - Math.random() * 60, G.rgb(255, 244, 200), 0, 0.9, -0.2, G.PF.GLOW);
      if (p.cy < b.y - 170) HV.ascend(game);
    }
    if (game.inHeaven && game.angelSlain && !game.endingSeen && p.cx > HV.GATE_X + 10) ending(game);
  };

  // ---------- drawing ----------
  HV.draw = function (ctx, game, camX, camY, light, time) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const b = HV.beam(game);
    if (b && b.x > camX - 20 && b.x < camX + W + 20 && b.y > camY - 20) {
      const x = Math.round(b.x - camX), y1 = Math.round(b.y - camY) - 8;
      for (let y = Math.max(0, y1 - 1200); y < Math.min(H, y1); y++) {
        const w = 4 + Math.sin(y * 0.11 + time * 6) * 1.2 + Math.sin(y * 0.03 - time * 2) * 1;
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#fff6d0'; ctx.fillRect(x - w - 3, y, (w + 3) * 2 + 1, 1);
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#fffdf2'; ctx.fillRect(x - Math.round(w / 2), y, Math.round(w) + 1, 1);
      }
      ctx.globalAlpha = 1;
      if (light) for (let y = y1; y > Math.max(-40, y1 - 400); y -= 40) light.addRadial(x, y, 60, G.rgb(255, 240, 200), 0.6);
      if (Math.random() < 0.5) game.particles.spawn(b.x + (Math.random() - 0.5) * 8, b.y - 4, 0, -80 - Math.random() * 80, G.rgb(255, 246, 210), 0, 1.6, -0.3, G.PF.GLOW);
    }
    if (!game.inHeaven) return;
    for (const px of HV.PILLARS) {
      const x = Math.round(px - camX), f = HV.floorAt(px), top = Math.round(f - 124 - camY), bot = Math.round(f - 4 - camY);
      if (x < -20 || x > W + 20 || bot < 0 || top > H) continue;
      // a fluted shaft of gold
      ctx.fillStyle = '#b8862a'; ctx.fillRect(x - 5, top, 11, bot - top);
      ctx.fillStyle = '#e8b84a'; ctx.fillRect(x - 4, top, 9, bot - top);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 3, top, 2, bot - top); ctx.fillRect(x + 1, top, 1, bot - top);
      ctx.fillStyle = '#c8962e'; ctx.fillRect(x + 3, top, 1, bot - top);
      if (light) light.addPoint(x, top - 4, G.rgb(255, 220, 140), 0.6);
    }
    for (const o of game.objects.values()) {
      const x = Math.round(o.x - camX), y = Math.round(o.y - camY);
      if (x < -60 || x > W + 60 || y < -200 || y > H + 60) continue;
      if (o.type === 'brazen') {
        // the altar of Isaiah 6:6, its coals for the seraph's tongs
        ctx.fillStyle = '#4a3410'; ctx.fillRect(x - 11, y - 12, 23, 13);
        ctx.fillStyle = '#c8962a'; ctx.fillRect(x - 10, y - 11, 21, 11);
        ctx.fillStyle = '#f0c860'; ctx.fillRect(x - 10, y - 11, 21, 2); ctx.fillRect(x - 10, y - 4, 21, 1);
        ctx.fillStyle = '#4a3410'; ctx.fillRect(x - 13, y - 14, 27, 3);
        for (let k = 0; k < 7; k++) {
          const fl = Math.sin(time * 9 + k * 1.7) > 0;
          ctx.fillStyle = fl ? '#ffb347' : '#ff6a20'; ctx.fillRect(x - 9 + k * 3, y - 16 - (k % 2), 2, 2);
        }
        if (light) { light.addPoint(x, y - 16, G.rgb(255, 160, 80), 2.2); light.addRadial(x, y - 16, 50, G.rgb(255, 170, 90), 0.5); }
      } else if (o.type === 'gate') {
        if (light) light.addRadial(x, y - 70, 110, G.rgb(255, 245, 215), game.angelSlain ? 1 : 0.45);
      }
    }
    // motes of light drift through the court
    if (Math.random() < 0.3) game.particles.spawn(camX + Math.random() * W, camY + H, (Math.random() - 0.5) * 10, -20 - Math.random() * 30, G.rgb(255, 250, 225), 0, 4, -0.05, G.PF.GLOW);
  };
})();
