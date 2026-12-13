// scenes/brush.js — the Bone Quarry's dig. Nobody digs inside the ropes: Dr. Ossa hands you a brush.
// Under the dust of each spot lies what world.lootAt says it holds (a fossil fragment, mysterious bones,
// a relic, or nothing at all). Brush it clean, stroke by stroke, and lift it out. Gently: brushing hard
// over something fragile (a fossil, bones, a pot shard) cracks it, and three cracks and it falls apart.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, TAU, Rng } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, input = RB.input, common = RB.common;

  const GW = 36, GH = 22, R = 2.3; // the dust: a grid of cells, and the brush's reach in cells
  const CLEAN = 0.85, CRACKS = 3, FAST = 1500; // how clean to lift it; cracks to break it; px/s that is too hard
  const FRAGILE = { fossil: true, bones: true, shard: true };
  const DUST = '#c9a978', DUST2 = '#b8955f';
  let S, A, loot, dust, mask, need, cracks, last, t, done, broke, warnT, crackT, flecks, rnd, box, kind, grains, jit;

  // what lies there, as the scene draws it: 'fossil', 'bones', a relic's item id, or 'none'
  const kindOf = (l) => (!l ? 'none' : l.type === 'fossil' ? 'fossil' : l.id === 'bones' ? 'bones' : l.id);
  // the cells over the find (its shape in the grid's 0..1 square)
  function inFind(u, v) {
    if (kind === 'none') return false;
    if (kind === 'fossil') { // a long bone, knobbed at both ends, lying at a slant
      const a = -0.35, cx = 0.5, cy = 0.52, ca = Math.cos(a), sa = Math.sin(a), x = (u - cx) * ca + (v - cy) * sa * 1.6, y = -(u - cx) * sa + (v - cy) * ca * 1.6;
      return (Math.abs(x) < 0.26 && Math.abs(y) < 0.07) || Math.hypot(x - 0.26, y) < 0.1 || Math.hypot(x + 0.26, y) < 0.1;
    }
    if (kind === 'bones') return [[0.36, 0.45, 0.4], [0.6, 0.58, -0.6], [0.52, 0.34, 0.1]].some((b) => { const ca = Math.cos(b[2]), sa = Math.sin(b[2]), x = (u - b[0]) * ca + (v - b[1]) * sa * 1.6, y = -(u - b[0]) * sa + (v - b[1]) * ca * 1.6; return (Math.abs(x) < 0.12 && Math.abs(y) < 0.04) || Math.hypot(Math.abs(x) - 0.12, y) < 0.055; });
    return Math.hypot(u - 0.5, (v - 0.52) * 1.6) < 0.16; // a relic, lying flat
  }
  function lay() {
    const v = ui.view, top = 60, w = Math.min(v.w - 24, (v.h - top - 96) * GW / GH * 0.9, 720), h = w * GH / GW;
    return { x: (v.w - w) / 2, y: top + Math.max(8, (v.h - top - 96 - h) / 2), w, h };
  }
  const progress = () => { let s = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) s += 1 - dust[i]; return need ? s / need : 0; };
  const cleared = () => { let s = 0; for (let i = 0; i < dust.length; i++) s += 1 - dust[i]; return s / dust.length; };

  function finish(ok) {
    done = true; broke = !ok;
    if (!ok) { RB.audio.play('bad'); return; }
    S.stats.dug++;
    if (!loot) { RB.audio.play('tick'); return; }
    RB.audio.play('found');
    if (loot.type === 'fossil') RB.lab.addFragment(S, loot.set);
    else if (loot.type === 'item') ST.give(S, loot.id, loot.n || 1);
    else if (loot.type === 'money') { S.money += loot.money; S.stats.earned += loot.money; }
    common.checkAch(S); RB.game.save();
  }
  function brushAt(px, py, moved, speed, dt) {
    const gx = (px - box.x) / box.w * GW, gy = (py - box.y) / box.h * GH;
    if (gx < -R || gy < -R || gx > GW + R || gy > GH + R) return;
    const take = Math.min(0.5, moved / 55);
    let overFind = false;
    for (let y = Math.max(0, Math.floor(gy - R)); y <= Math.min(GH - 1, Math.ceil(gy + R)); y++) {
      for (let x = Math.max(0, Math.floor(gx - R)); x <= Math.min(GW - 1, Math.ceil(gx + R)); x++) {
        const d = Math.hypot(x + 0.5 - gx, y + 0.5 - gy);
        if (d > R) continue;
        const i = y * GW + x;
        if (mask[i] && dust[i] < 0.6) overFind = true;
        if (dust[i] > 0) { dust[i] = Math.max(0, dust[i] - take * (1 - d / R * 0.6)); if (rnd.next() < 0.08) flecks.push({ x: box.x + (x + 0.5) * box.w / GW, y: box.y + (y + 0.5) * box.h / GH, vx: rnd.range(-90, 90), vy: rnd.range(-140, -40), life: 0.6 }); }
      }
    }
    // too hard over something fragile: a crack (one at a time)
    if (overFind && FRAGILE[kind] && speed > FAST && crackT <= 0) {
      cracks++; crackT = 0.5; warnT = 1.4; RB.audio.play('thud');
      if (cracks >= CRACKS) finish(false);
    }
  }

  // ---- drawing the find
  function bone(ctx, x, y, len, w, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col;
    ctx.fillRect(-len / 2, -w / 2, len, w);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * len / 2, sy * w * 0.45, w * 0.62, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawFind(ctx) {
    const x = box.x, y = box.y, w = box.w, h = box.h, s = Math.min(w, h * GW / GH);
    if (kind === 'fossil') {
      bone(ctx, x + w * 0.5, y + h * 0.52, s * 0.52, s * 0.085, -0.35, '#d8c9a6');
      ctx.fillStyle = 'rgba(120,96,64,0.45)'; for (let i = 0; i < 14; i++) { const u = (i * 0.37) % 1, k = (i * 0.61) % 1; ctx.beginPath(); ctx.arc(x + w * (0.3 + 0.4 * u), y + h * (0.45 + 0.18 * (u - 0.5) * -1 + 0.06 * (k - 0.5)), 2 + k * 3, 0, TAU); ctx.fill(); }
    } else if (kind === 'bones') {
      for (const b of [[0.36, 0.45, 0.4], [0.6, 0.58, -0.6], [0.52, 0.34, 0.1]]) bone(ctx, x + w * b[0], y + h * b[1], s * 0.2, s * 0.045, b[2], '#efe6d2');
    } else if (kind !== 'none') ui.itemIcon(kind, x + w * 0.5, y + h * 0.52, s * 0.24);
    // cracks
    ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 2.5;
    for (let k = 0; k < cracks; k++) { const cx = x + w * (0.42 + 0.08 * k), cy = y + h * (0.44 + 0.05 * k); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 10, cy + 14); ctx.lineTo(cx + 4, cy + 26); ctx.lineTo(cx + 14, cy + 40); ctx.stroke(); }
  }

  RB.scenes.brush = {
    // args: { cx, cy (the map cell), back }
    enter(args) {
      A = args; S = RB.game.S; t = 0; done = false; broke = false; cracks = 0; warnT = 0; crackT = 0; flecks = [];
      loot = RB.world.lootAt(RB.game.world, args.cx, args.cy, S.day); kind = kindOf(loot);
      S.dug[args.cx + ',' + args.cy] = S.day; // one go at each spot a day (and a broken find stays broken)
      rnd = new Rng((Math.imul(args.cx, 73856093) ^ Math.imul(args.cy, 19349663) ^ S.day) >>> 0);
      dust = new Float32Array(GW * GH).fill(1); mask = new Uint8Array(GW * GH); need = 0;
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (inFind((x + 0.5) / GW, (y + 0.5) / GH)) { mask[y * GW + x] = 1; need++; }
      grains = []; for (let i = 0; i < 70; i++) grains.push([rnd.next(), rnd.next(), rnd.range(1, 3.5), rnd.next() < 0.5]);
      jit = []; for (let i = 0; i < GW * GH; i++) jit.push([rnd.range(-0.35, 0.35), rnd.range(-0.35, 0.35), rnd.range(0.7, 1.0), rnd.next() < 0.8]);
      last = new Map();
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day');
    },
    update(dt) {
      t += dt; warnT = Math.max(0, warnT - dt); crackT = Math.max(0, crackT - dt);
      for (const f of flecks) { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 300 * dt; }
      flecks = flecks.filter((f) => f.life > 0);
      if (done) return;
      box = lay();
      const seen = new Set();
      for (const p of input.ptrs) {
        if (p.ui) continue;
        seen.add(p.id);
        const l = last.get(p.id);
        if (l) { const moved = Math.hypot(p.x - l.x, p.y - l.y), speed = moved / Math.max(dt, 1 / 120); if (moved > 0.5) brushAt(p.x, p.y, moved, speed, dt); if (done) return; }
        last.set(p.id, { x: p.x, y: p.y });
      }
      for (const id of [...last.keys()]) if (!seen.has(id)) last.delete(id);
      if (need ? progress() >= CLEAN : cleared() >= 0.6) finish(true);
    },
    debug() { return { loot: () => loot, kind: () => kind, clean: () => { dust.fill(0); }, crack: () => { cracks = CRACKS - 1; crackT = 0; }, progress, done: () => done, broke: () => broke }; },
    draw(ctx) {
      const v = ui.view; box = lay();
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(0, 0, v.w, v.h);
      ctx.fillStyle = '#a5845a'; ctx.fillRect(box.x - 10, box.y - 10, box.w + 20, box.h + 20);
      ctx.fillStyle = '#b89668'; ctx.fillRect(box.x, box.y, box.w, box.h);
      for (const g of grains) { ctx.fillStyle = g[3] ? '#9c7b50' : '#c7a77a'; ctx.beginPath(); ctx.arc(box.x + g[0] * box.w, box.y + g[1] * box.h, g[2], 0, TAU); ctx.fill(); }
      drawFind(ctx);
      // the dust, cell by cell, soft at the edges
      const cw = box.w / GW, ch = box.h / GH;
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const d = dust[y * GW + x];
        if (d <= 0.02) continue;
        const j = jit[y * GW + x]; // a little out of line, and not all the same size, so it reads as dust rather than tiles
        ctx.globalAlpha = Math.min(1, d * 1.05); ctx.fillStyle = j[3] ? DUST : DUST2;
        ctx.beginPath(); ctx.arc(box.x + (x + 0.5 + j[0]) * cw, box.y + (y + 0.5 + j[1]) * ch, Math.max(cw, ch) * j[2], 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const f of flecks) { ctx.globalAlpha = clamp(f.life * 2, 0, 1); ctx.fillStyle = DUST; ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      // the brush, where you are brushing
      for (const p of input.ptrs) {
        if (p.ui) continue;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-0.6 + Math.sin(t * 20) * 0.15);
        ctx.fillStyle = '#7a5230'; ctx.fillRect(-4, -46, 8, 34); ctx.fillStyle = '#c9c2b0'; ctx.fillRect(-8, -14, 16, 6); ctx.fillStyle = '#e9dfc6'; ctx.fillRect(-9, -8, 18, 12);
        ctx.restore();
      }
      // header: what to do, how far along, how many cracks
      ui.rect(0, 0, v.w, 54, pal.ink, 0);
      ui.text('The Bone Quarry: brush the dust away', 12, 22, { size: 15, color: pal.white, maxW: v.w - 120 });
      ui.text(warnT > 0 ? 'Gently! Brushing that hard cracks it.' : 'Drag to brush, back and forth. Gently over anything fragile.', 12, 42, { size: 11, color: warnT > 0 ? pal.coral : pal.sand, bold: false, maxW: v.w - 120 });
      const by = box.y + box.h + 16;
      ui.text('Cleaned', box.x, by + 10, { size: 12, color: pal.white });
      ui.bar(box.x + 60, by + 2, Math.min(220, box.w - 200), 10, need ? progress() / CLEAN : cleared() / 0.6, pal.teal);
      if (FRAGILE[kind] || kind === 'none') for (let k = 0; k < CRACKS; k++) ui.icon('close', box.x + box.w - 14 - k * 22, by + 7, 14, k < cracks ? pal.coral : 'rgba(255,255,255,0.3)');
      if (!done && ui.btn(v.w - 96, 8, 86, 38, 'Leave', { icon: 'left', fill: pal.coral, size: 13, key: 'Escape' })) { RB.audio.play('click'); RB.game.go(A.back || 'map'); }
      if (done) {
        const w = Math.min(340, v.w - 24), x = (v.w - w) / 2, y = Math.max(64, v.h / 2 - 70);
        ui.rect(x, y, w, 122, pal.paper, 14);
        const name = !loot ? '' : loot.type === 'fossil' ? 'a fossil fragment: ' + RB.items.FOSSILS[loot.set] + ' (' + RB.lab.fragments(S, loot.set) + '/' + RB.lab.FRAGMENTS + ')' : loot.type === 'item' ? RB.items.ITEMS[loot.id].name.toLowerCase() : '$' + loot.money;
        ui.text(broke ? 'It cracks apart...' : loot ? 'You lift it out!' : 'Nothing but dust.', x + w / 2, y + 30, { size: 16, align: 'center', color: broke ? pal.coral : pal.ink });
        ui.text(broke ? 'Too hard. Whatever it was, it is gravel now.' : loot ? name : 'Better luck in another spot.', x + w / 2, y + 54, { size: 12, align: 'center', bold: false, maxW: w - 20 });
        if (ui.btn(x + w / 2 - 70, y + 76, 140, 32, 'OK', { key: 'Enter', size: 13 })) { RB.audio.play('click'); RB.game.go(A.back || 'map'); }
      }
    },
  };
})();
