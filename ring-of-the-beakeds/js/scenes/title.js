// scenes/title.js — the title screen: six save slots, sound, music, full screen and the saves window
// (.rotb files out and in). Five looks, all about the fights, picked in Settings (the gear here:
// settings.titleLook, The Yard unless changed; ?menu=1..5 in the address shows one without keeping it):
//   1 Fight Night: a fight poster, two roosters squaring up under the bill, the slots as tickets
//   2 The Pit: a sand pit at night under one lamp, a bout going on, the crowd's cameras flashing
//   3 The Belt: a championship belt on red velvet, the slots as gold plaques. Locked until a normal
//     (not sandbox) game beats the Grand Ring's boss; now and then its curtains open on a rematch,
//     one of your champions against a boss it beat (save.js keeps them)
//   4 The Yard: a painted sign over a chalk ring in the farmyard, two roosters sparring in it
//   5 Versus: a fighting-game select screen, challengers slamming in, the tale of the tape
// Every look shows each slot's champion (the bird with the most wins), and a rooster crows when tapped.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, TAU, clamp } = RB.core;
  const ui = RB.ui, pal = RB.pal;
  const LOOKS = [{ id: 'poster', name: 'Fight Night' }, { id: 'pit', name: 'The Pit' }, { id: 'belt', name: 'The Belt' }, { id: 'yard', name: 'The Yard' }, { id: 'versus', name: 'Versus' }];
  const DEFAULT_LOOK = 'yard';
  const LOCKED = { belt: 'The Belt unlocks when a normal game (not sandbox) beats the Grand Ring\'s boss.' };
  const lockOf = (id) => (LOCKED[id] && !RB.save.unlocked(id) ? LOCKED[id] : null);
  const HEAVY = '"Arial Black", "Arial Bold", Impact, "Helvetica Neue", system-ui, sans-serif';
  let t = 0, rng = new Rng(1), entered = 0, demo = null, shake = 0, pair = null, pairT = 0, bits = [], crowd = [], flashes = [], swapT = 0, forced = 0;
  const indexOf = (id) => LOOKS.findIndex((l) => l.id === id);
  // The look on show, 1..5: the one picked (or the address's), The Yard if that one is still locked.
  function look() {
    let i = forced ? forced - 1 : indexOf(RB.game.settings.titleLook);
    if (i < 0 || lockOf(LOOKS[i].id)) i = indexOf(DEFAULT_LOOK);
    return i + 1;
  }
  const slots = () => RB.save.SLOTS;
  const ease = (x) => { x = clamp(x, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }; // overshoots, then settles

  // ---- roosters
  const gamecock = () => RB.pheno.express(RB.species.make(rng.chance(0.75) ? 'gamecock' : 'chicken', rng, { sex: 'M', sport: 0.04 }));
  const birdName = () => rng.pick(RB.state.BIRD_NAMES);
  function challenger() { return { P: gamecock(), name: birdName() }; }
  const crowing = new Map(); // P -> when it began to crow
  function crow(P) { crowing.set(P, t); RB.audio.voice(P.voice, 'crow'); }
  const sizes = new WeakMap(); // P -> its standing size, so the idle sway does not rescale it
  function sizeOf(P) {
    if (!sizes.has(P)) { const b = RB.pose.bounds(P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0, speed: 0 })); sizes.set(P, { h: Math.max(1, -b.y0), cx: (b.x0 + b.x1) / 2, w: b.x1 - b.x0 }); }
    return sizes.get(P);
  }
  // A rooster standing with its feet at (x, gy), hh points tall, facing f (1 right, -1 left). Tap it
  // and it crows. o: { draw (drawCreature options), shadow, sil, say (show the crow), wing (raised, 0..1.6) }
  function stand(ctx, P, x, gy, hh, f, o) {
    o = o || {};
    const z = sizeOf(P), sc = hh / z.h, pose = RB.pose.animPose(P, { x: 0, y: 0, f, time: t, speed: 0 });
    const c = crowing.has(P) ? t - crowing.get(P) : 9;
    if (o.wing) pose.wing = Math.max(pose.wing || 0, o.wing);
    if (c < 1.2) { const k = Math.sin(Math.min(1, c / 1.2) * Math.PI); pose.beakOpen = Math.max(pose.beakOpen || 0, k); pose.wing = Math.max(pose.wing || 0, 0.9 * k); }
    ctx.save(); ctx.translate(x - f * z.cx * sc, gy); ctx.scale(sc, sc);
    if (o.shadow !== false) RB.art.drawShadow(ctx, f * z.cx, 0, z.w * 0.45);
    RB.art.drawCreature(ctx, P, pose, Object.assign({ sil: o.sil }, o.draw || {}));
    const n = pose.neck.length, hx = x + (pose.neck[n - 2] - f * z.cx) * sc, hy = gy + pose.neck[n - 1] * sc;
    ctx.restore();
    const w = z.w * sc;
    if (ui.tapIn(x - w / 2, gy - hh, w, hh)) crow(P);
    if (c < 1.3 && o.say !== false) bubble(hx + f * hh * 0.25, hy - hh * 0.22, 'COCK-A-DOODLE-DOO!', f, Math.min(1, c * 6) * Math.min(1, (1.3 - c) * 6));
    return w;
  }
  function bubble(x, y, str, f, a) {
    const ctx = ui.ctx, w = ui.width(str, 11) + 16;
    const bx = clamp(f > 0 ? x : x - w, 4, ui.view.w - w - 4), by = clamp(y - 26, 4, ui.view.h - 30);
    ctx.save(); ctx.globalAlpha *= a;
    ui.rect(bx, by, w, 22, pal.white, 11);
    ctx.fillStyle = pal.white; ctx.beginPath(); ctx.moveTo(clamp(x, bx + 10, bx + w - 10) - 5, by + 20); ctx.lineTo(clamp(x, bx + 10, bx + w - 10) + 5, by + 20); ctx.lineTo(x, by + 30); ctx.closePath(); ctx.fill();
    ui.text(str, bx + w / 2, by + 11, { size: 11, align: 'center', base: 'middle' });
    ctx.restore();
  }

  // ---- the demo bout: two gamecocks nobody owns, fought by the game itself, over and over
  // A bout between a and b ({ P, name, and hat, clothes, acc to dress them }).
  function makeBout(a, b, time) { return { f: new RB.fight.Fight({ a: { P: a.P, name: a.name }, b: { P: b.P, name: b.name }, mode: 'pit', seed: rng.int(1, 2e9), timeLimit: time || 45 }), a, b, t: 0, seen: 0, flash: [0, 0], parts: [] }; }
  function newDemo() {
    const a = challenger(), b = challenger();
    if (b.name === a.name) b.name = birdName();
    demo = makeBout(a, b);
  }
  // The steps and drawing below work on the demo bout unless given another (d).
  function stepDemo(dt, d) {
    if (!d) { if (!demo) newDemo(); d = demo; }
    const f = d.f;
    d.t += dt;
    for (let s = 0; s < 2; s++) d.flash[s] = Math.max(0, d.flash[s] - dt * 5);
    if (d.t > 1.2) f.update(dt); // a moment to square up first
    for (; d.seen < f.events.length; d.seen++) {
      const e = f.events[d.seen];
      if (e.type !== 'hit') continue;
      const P = f.fighters[1 - e.side].P;
      d.flash[1 - e.side] = 1;
      if (e.crit || e.fly) shake = Math.max(shake, 0.35);
      for (let i = 0; i < (e.crit ? 9 : 4); i++) { const a = rng.range(0, TAU), s = rng.range(40, 200) * f.L / 60; d.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rng.range(0.6, 1.2), rot: rng.range(0, TAU), vr: rng.range(-7, 7), col: rng.chance(0.5) ? P.css.wing : P.css.body }); }
    }
    for (const p of d.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt * f.L / 60; p.vx *= 1 - dt * 2; p.vy *= 1 - dt * 1.2; p.rot += p.vr * dt; p.life -= dt; }
    d.parts = d.parts.filter((p) => p.life > 0);
    if (f.done && d === demo) newDemo();
  }
  // Draw the demo with its floor at (cx, gy), fitted into w × h points. Returns the scale.
  function drawDemo(ctx, cx, gy, w, h, d) {
    if (!d) { if (!demo) newDemo(); d = demo; }
    const f = d.f, L = f.L, a = f.fighters[0].rag.midX(), b = f.fighters[1].rag.midX();
    // the camera follows the two of them, closer in when they are close
    const zt = Math.min(w / Math.max(Math.abs(a - b) + L * 2.6, L * 3.4), h / (L * 2)), mid = (a + b) / 2;
    if (!d.cam) d.cam = { x: mid, z: zt };
    d.cam.z += (zt - d.cam.z) * 0.05; d.cam.x += (mid - d.cam.x) * 0.1;
    const z = d.cam.z, ox = cx - d.cam.x * z;
    ctx.save(); ctx.translate(ox, gy); ctx.scale(z, z);
    for (let s = 0; s < 2; s++) {
      const F = f.fighters[s];
      RB.art.drawShadow(ctx, F.rag.midX(), 1, F.P.TL * 0.55);
      RB.art.drawCreature(ctx, F.P, F.rag.getPose(), Object.assign(RB.common.drawOpts(d['ab'[s]]), { flash: d.flash[s] * 0.8 }));
    }
    for (const p of d.parts) {
      ctx.save(); ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.ellipse(0, 0, f.L * 0.05, f.L * 0.018, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    // tap a fighter and it crows
    for (const F of f.fighters) {
      const r = F.P.TL * z * 0.9;
      if (ui.tapIn(ox + F.rag.midX() * z - r, gy + F.rag.midY() * z - r * 1.4, r * 2, r * 2.2)) crow(F.P);
    }
    return z;
  }
  // Names and health over the demo bout.
  function demoBar(x, y, w, o, d) {
    o = o || {};
    if (!d) { if (!demo) newDemo(); d = demo; }
    const f = d.f, F = f.fighters, half = (w - 34) / 2;
    for (let s = 0; s < 2; s++) {
      const fr = clamp(F[s].hp / F[s].hpMax, 0, 1), bx = s ? x + w - half : x;
      ui.text(d['ab'[s]].name, s ? x + w : x, y, { size: 12, color: o.ink || pal.white, align: s ? 'right' : 'left', maxW: half });
      ui.rect(bx, y + 5, half, 7, o.bg || 'rgba(255,255,255,0.2)', 3.5);
      ui.rect(s ? bx + half * (1 - fr) : bx, y + 5, Math.max(2, half * fr), 7, s ? (o.b || '#4aa3ff') : (o.a || '#ff4a5a'), 3.5);
    }
    ui.text('VS', x + w / 2, y + 10, { size: 12, color: o.vs || pal.mustard, align: 'center' });
    if (f.over && f.result) ui.text(f.result.winner >= 0 ? d['ab'[f.result.winner]].name + ' wins!' : 'A draw!', x + w / 2, y + 30, { size: 14, color: o.vs || pal.mustard, align: 'center' });
  }

  // ---- big lettering for the logos
  function big(str, x, y, size, o) {
    o = o || {};
    const ctx = ui.ctx;
    ctx.save();
    const fnt = (s) => (o.italic ? 'italic ' : '') + '900 ' + s + 'px ' + HEAVY;
    ctx.font = fnt(size);
    if (o.space && 'letterSpacing' in ctx) ctx.letterSpacing = o.space + 'px';
    if (o.maxW) { const w = ctx.measureText(str).width; if (w > o.maxW) { size *= o.maxW / w; ctx.font = fnt(size); } }
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'alphabetic';
    ctx.translate(x, y); if (o.skew) ctx.transform(1, 0, o.skew, 1, 0, 0);
    if (o.shadow) { ctx.fillStyle = o.shadow[2]; ctx.fillText(str, o.shadow[0], o.shadow[1]); if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.strokeW || size * 0.14; ctx.strokeStyle = o.shadow[2]; ctx.strokeText(str, o.shadow[0], o.shadow[1]); } }
    if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = o.blur || 14; }
    if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.strokeW || size * 0.14; ctx.strokeStyle = o.stroke; ctx.strokeText(str, 0, 0); }
    ctx.fillStyle = o.fill || pal.ink; ctx.fillText(str, 0, 0);
    ctx.restore();
    return size;
  }

  // ---- the slots, the same in every look
  const champs = new WeakMap(); // a slot's info -> its champion's phenotype
  function champP(info) {
    if (!info || !info.champ) return null;
    if (!champs.has(info)) { let P = null; try { P = RB.pheno.express(RB.genome.deserialize(info.champ.g)); if (info.champ.mutant) RB.pheno.mutant(P, info.champ.mutant); } catch (e) { P = null; } champs.set(info, P); }
    return champs.get(info);
  }
  function slotLines(i, info) {
    if (!info) return ['New game', 'Slot ' + (i + 1) + ' · empty', ''];
    const ch = info.champ, n = info.birds;
    return ['Day ' + info.day + (info.won ? ' ★' : ''), '$' + Number(info.money).toLocaleString('en-US') + ' · ' + n + (n === 1 ? ' creature' : ' creatures'),
      ch ? '★ ' + ch.name + (ch.wins ? ' · ' + ch.wins + (ch.wins === 1 ? ' win' : ' wins') : '') : ''];
  }
  // One slot card. skin: { frame(x, y, w, h, i, info), well(x, y, s, i, info) (behind the portrait),
  //   colors: [head, sub, champ], trash, vertical (portrait on top, for tall tiles), round (a round portrait) }
  function slot(i, x, y, w, h, skin) {
    const info = RB.save.info(i), press = !!ui.downIn(x, y, w, h), dy = press ? 2 : 0, ctx = ui.ctx, col = skin.colors;
    ui.zone(x, y, w, h);
    skin.frame(x, y + dy, w, h, i, info);
    const L = slotLines(i, info), P = champP(info), pad = skin.pad || 7;
    let ps, px, py, tx, tw, align, ty;
    if (skin.vertical) { ps = Math.max(20, Math.min(w - pad * 2, h - pad - 44)); px = x + (w - ps) / 2; py = y + dy + pad; tx = x + w / 2; tw = w - 10; align = 'center'; ty = py + ps + 15; }
    else { ps = Math.max(20, Math.min(h - pad * 2, w * 0.34)); px = x + pad + (skin.padL || 0); py = y + dy + (h - ps) / 2; tx = px + ps + 8; tw = x + w - tx - (info ? 32 : 6); align = 'left'; }
    if (skin.well) skin.well(px, py, ps, i, info);
    ctx.save(); ui.rr(ctx, px, py, ps, ps, skin.round ? ps / 2 : 7); ctx.clip();
    if (P) RB.art.drawFitted(ctx, P, px + 2, py + 3, ps - 4, ps - 4, Object.assign({ time: t + i * 0.7, f: skin.face || 1 }, RB.common.drawOpts(info.champ)));
    else RB.art.drawEgg(ctx, px + ps / 2, py + ps * 0.54, ps * 0.3, info ? '#efe2c6' : '#f6ecd8', '#c9ad80', i * 7 + 3);
    ctx.restore();
    const pill = (hx, hy, fs) => { // a sandbox game says so beside its day
      const pw = ui.width('SANDBOX', fs * 0.5) + 8;
      if (info && info.sandbox && hx + pw <= x + w - (skin.vertical ? 4 : 32)) { ui.rect(hx, hy - fs * 0.62, pw, fs * 0.72, pal.teal, 4); ui.text('SANDBOX', hx + pw / 2, hy - fs * 0.26, { size: fs * 0.5, color: pal.white, align: 'center', base: 'middle' }); }
    };
    if (skin.vertical) {
      const fs = clamp(w * 0.13, 11, 15);
      if (info && info.sandbox) ui.text('SANDBOX', tx, py + 11, { size: 9, color: pal.white, align: 'center' });
      ui.text(L[0], tx, ty, { size: fs, color: col[0], align, maxW: tw });
      ui.text(L[1], tx, ty + fs * 0.95, { size: fs * 0.72, color: col[1], align, bold: false, maxW: tw });
      if (L[2]) ui.text(L[2], tx, ty + fs * 1.8, { size: fs * 0.72, color: col[2], align, maxW: tw });
    } else {
      const fs = clamp(h * 0.22, 12, 17), lines = L[2] ? 3 : 2, total = fs * (lines === 3 ? 2.55 : 1.75), top = y + dy + (h - total) / 2;
      ui.text(L[0], tx, top + fs * 0.85, { size: fs, color: col[0], align, maxW: tw });
      pill(tx + ui.width(L[0], fs) + 6, top + fs * 0.85, fs);
      ui.text(L[1], tx, top + fs * 1.75, { size: fs * 0.72, color: col[1], align, bold: false, maxW: tw });
      if (L[2]) ui.text(L[2], tx, top + fs * 2.55, { size: fs * 0.72, color: col[2], align, maxW: tw });
    }
    if (info) {
      const bx = skin.vertical ? x + w - 28 : x + w - 29, by = skin.vertical ? y + 4 : y + h / 2 - 13;
      if (ui.btn(bx, by, 24, 26, '', { icon: 'trash', fill: skin.trash || 'rgba(0,0,0,0.3)', flat: true, r: 6 })) {
        RB.audio.play('click');
        ui.confirm('Delete save', 'Delete the game in slot ' + (i + 1) + ' (day ' + info.day + ')? This cannot be undone.', 'Delete', () => RB.save.remove(i));
      }
    }
    if (ui.tapIn(x, y, w, h)) openSlot(i, info);
  }
  // The six slots in cols columns inside a box, each card at most maxH tall (centred in the box).
  function grid(x, y, w, h, cols, gap, skin, maxH) {
    const n = slots(), rows = Math.ceil(n / cols), cw = (w - gap * (cols - 1)) / cols;
    const ch = Math.min(maxH || 999, (h - gap * (rows - 1)) / rows), y0 = y + Math.max(0, (h - ch * rows - gap * (rows - 1)) / 2);
    for (let i = 0; i < n; i++) slot(i, x + (i % cols) * (cw + gap), y0 + Math.floor(i / cols) * (ch + gap), cw, ch, skin);
  }
  function openSlot(i, info) {
    RB.audio.play('click');
    if (!info) { newGameWindow(i); return; }
    if (RB.game.load(i)) RB.game.go('coop');
    else ui.confirm('Save will not load', 'The game in slot ' + (i + 1) + ' is damaged and will not load. Start a new game over it?', 'New game', () => newGameWindow(i));
  }

  // ---- the row along the bottom: sound, music, full screen, settings (the look is picked there), saves; all games
  const footTop = () => ui.view.h - 52;
  function footer(o) {
    o = o || {};
    const v = ui.view, game = RB.game, st = game.settings, by = v.h - 46, fill = o.fill || pal.plum;
    const icons = [[st.sfx > 0 ? 'sound' : 'mute', () => { st.sfx = st.sfx > 0 ? 0 : 0.8; game.applySettings(); }, st.sfx > 0], ['music', () => { st.music = st.music > 0 ? 0 : 0.5; game.applySettings(); }, st.music > 0],
      ...(window.RotbDesktop ? [] : [['full', () => game.fullscreen(), true]]), ['gear', () => RB.common.settings(false), true], ['disk', savesWindow, true]];
    icons.forEach((ic, i) => { if (ui.btn(8 + i * 44, by, 38, 36, '', { icon: ic[0], fill: ic[2] ? fill : pal.grey, color: o.ink })) { RB.audio.play('click'); ic[1](); } });
    // the Windows app has no full-screen or All games button: F11 is full screen, and closing the window quits
    if (!window.RotbDesktop && ui.btn(v.w - 116, by, 108, 36, 'All games', { icon: 'left', fill: o.dark || pal.ink, size: 13 })) location.href = '../index.html';
  }

  // =====================================================================================
  // 1 · FIGHT NIGHT — a fight poster on cream paper
  const TICKET = {
    colors: ['#221a15', '#6a5646', '#c8302c'], trash: '#c8302c', padL: 2,
    frame(x, y, w, h, i, info) {
      const ctx = ui.ctx, r = Math.min(8, h * 0.12);
      const path = (ox, oy) => { ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox + w, y + oy); ctx.arc(x + ox + w, y + oy + h / 2, r, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(x + ox + w, y + oy + h); ctx.lineTo(x + ox, y + oy + h); ctx.arc(x + ox, y + oy + h / 2, r, Math.PI / 2, -Math.PI / 2, true); ctx.closePath(); };
      ctx.fillStyle = 'rgba(34,26,21,0.25)'; path(3, 4); ctx.fill();
      ctx.fillStyle = info ? '#fff7e6' : '#f6e8cb'; path(0, 0); ctx.fill();
      ctx.strokeStyle = '#c8302c'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.strokeRect(x + r + 2, y + 4, w - r * 2 - 4, h - 8);
      const ps = Math.min(h - 14, w * 0.34); ctx.beginPath(); ctx.moveTo(x + 9 + ps + 2, y + 6); ctx.lineTo(x + 9 + ps + 2, y + h - 6); ctx.stroke(); ctx.setLineDash([]);
      ui.text('No. ' + (i + 1), x + w - 12, y + 15, { size: 9, color: '#c8302c', align: 'right' });
    },
    well(x, y, s) { ui.rect(x, y, s, s, '#f0c9a6', 7); },
  };
  function sunburst(ctx, cx, cy, R, n, col, a0) {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a, a + TAU / n / 2); ctx.closePath(); ctx.fill(); }
  }
  function halftone(ctx, x0, y0, dx, dy, nx, ny, col) {
    ctx.fillStyle = col;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const r = 3.4 * (1 - Math.hypot(i / nx, j / ny) / 1.1);
      if (r > 0.3) { ctx.beginPath(); ctx.arc(x0 + i * dx, y0 + j * dy, r, 0, TAU); ctx.fill(); }
    }
  }
  const poster = {
    enter() { pair = [challenger(), challenger()]; },
    update() {},
    draw(ctx, v) {
      ctx.fillStyle = '#f3e1bd'; ctx.fillRect(0, 0, v.w, v.h);
      const wide = v.w > v.h * 1.15, ft = footTop(), pw = wide ? v.w * 0.52 : v.w, ph = wide ? ft : Math.min(v.h * 0.5, ft - 270);
      const cx = pw / 2, cy = ph * 0.66;
      sunburst(ctx, cx, cy, Math.hypot(pw, ph), 28, '#eccc98', t * 0.03);
      halftone(ctx, 6, 6, 9, 9, 12, 9, 'rgba(200,48,44,0.35)'); halftone(ctx, v.w - 6, v.h - 6, -9, -9, 12, 9, 'rgba(34,26,21,0.25)');
      // the bill
      const k = Math.min(pw / 380, ph / 330, 1.6);
      ui.rect(cx - 150 * k, 10 * k, 300 * k, 22 * k, '#221a15', 3);
      big('SATURDAY NIGHT  ·  LIVE FROM THE BACKYARD', cx, 25 * k, 10 * k, { fill: '#f3e1bd', maxW: 290 * k });
      big('RING OF THE', cx, 60 * k, 26 * k, { fill: '#221a15', space: 6 * k, maxW: pw - 20 });
      big('BEAKEDS', cx, 112 * k, 58 * k, { fill: '#c8302c', shadow: [4 * k, 4 * k, '#221a15'], maxW: pw - 20, skew: -0.12 });
      // the main event
      const gy = Math.min(ph - 30 * k, cy + 70 * k), hh = Math.min(120 * k, gy - 130 * k);
      ctx.fillStyle = 'rgba(34,26,21,0.14)'; ctx.beginPath(); ctx.ellipse(cx, gy + 2, pw * 0.36, 9 * k, 0, 0, TAU); ctx.fill();
      stand(ctx, pair[0].P, cx - pw * 0.22, gy, hh, 1);
      stand(ctx, pair[1].P, cx + pw * 0.22, gy, hh, -1);
      const vs = 1 + Math.sin(t * 4) * 0.04;
      big('VS', cx, gy - hh * 0.35, 40 * k * vs, { fill: '#e9b44c', stroke: '#221a15', strokeW: 6 * k, skew: -0.15 });
      ui.text(pair[0].name.toUpperCase(), cx - pw * 0.22, gy + 18 * k, { size: 12 * k, align: 'center', color: '#221a15', maxW: pw * 0.36 });
      ui.text(pair[1].name.toUpperCase(), cx + pw * 0.22, gy + 18 * k, { size: 12 * k, align: 'center', color: '#221a15', maxW: pw * 0.36 });
      if (ph - gy > 40 * k) ui.text('Admission: one egg · No refunds · No pecking the referee', cx, gy + 36 * k, { size: 10 * k, align: 'center', color: '#6a5646', bold: false, maxW: pw - 20 });
      // tonight's card
      const gx = wide ? pw + 6 : 14, gw = wide ? v.w - pw - 20 : v.w - 28, gy0 = wide ? 16 : ph + 4;
      ui.rect(gx, gy0, gw, 26, '#c8302c', 4);
      big('TONIGHT\'S CARD', gx + gw / 2, gy0 + 19, 15, { fill: '#fff7e6', space: 2 });
      grid(gx, gy0 + 34, gw, ft - gy0 - 40, 2, 9, TICKET, 92);
      footer({ fill: '#c8302c', dark: '#221a15' });
    },
  };

  // =====================================================================================
  // 2 · THE PIT — a sand pit at night under one lamp
  const NEON = {
    colors: [pal.white, '#b9c2d8', '#ffd36b'], trash: 'rgba(255,255,255,0.14)',
    frame(x, y, w, h, i, info) {
      const ctx = ui.ctx, red = i < 3, c = red ? '#ff4a5a' : '#4aa3ff';
      ui.rect(x, y, w, h, info ? 'rgba(20,22,40,0.88)' : 'rgba(20,22,40,0.6)', 10);
      ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 10; ctx.strokeStyle = c; ctx.lineWidth = 2; ui.rr(ctx, x + 1, y + 1, w - 2, h - 2, 9); ctx.stroke(); ctx.restore();
    },
    well(x, y, s, i) { ui.rect(x, y, s, s, i < 3 ? 'rgba(255,74,90,0.18)' : 'rgba(74,163,255,0.18)', 7); },
  };
  const pit = {
    enter() {
      crowd = []; flashes = [];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 26 + row * 3; i++) crowd.push({ row, x: (i + rng.range(-0.3, 0.3)) / (25 + row * 3), s: rng.range(0.85, 1.2), ph: rng.range(0, TAU), hat: rng.chance(0.25) });
    },
    update(dt) {
      stepDemo(dt);
      if (rng.chance(dt * 3)) flashes.push({ c: rng.pick(crowd), t: 0 });
      for (const f of flashes) f.t += dt;
      flashes = flashes.filter((f) => f.t < 0.25);
    },
    draw(ctx, v) {
      const g = ctx.createLinearGradient(0, 0, 0, v.h); g.addColorStop(0, '#07080f'); g.addColorStop(1, '#1a1426');
      ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
      const wide = v.w > v.h * 1.15, ft = footTop();
      const k = wide ? Math.min(v.h / 400, v.w / 700) : Math.min(v.w / 400, 1.4);
      const pitW = wide ? v.w * 0.44 : v.w * 0.92, cx = v.w / 2, gridTop = ft - 8 - (3 * 86 + 16), gy = wide ? Math.min(ft - 50 * k, v.h * 0.72) : Math.max(96 * k + pitW * 0.42, gridTop - 44 * k);
      // the crowd, in three rows going back into the dark
      for (let row = 2; row >= 0; row--) {
        const base = gy - 40 * k - row * 16 * k, sc = (1 - row * 0.18) * k, shade = ['#2b2840', '#221f34', '#1a1828'][row];
        ctx.fillStyle = shade;
        for (const p of crowd) {
          if (p.row !== row) continue;
          const x = p.x * (v.w + 40) - 20, y = base - Math.abs(Math.sin(t * 3 + p.ph)) * 3 * sc, s = sc * p.s;
          ctx.beginPath(); ctx.ellipse(x, y + 10 * s, 13 * s, 14 * s, 0, Math.PI, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(x, y - 8 * s, 7 * s, 0, TAU); ctx.fill();
          if (p.hat) { ctx.fillRect(x - 10 * s, y - 13 * s, 20 * s, 3 * s); ctx.fillRect(x - 6 * s, y - 19 * s, 12 * s, 7 * s); }
        }
        ctx.fillRect(0, base + 10 * sc, v.w, 60 * k);
      }
      for (const f of flashes) { // cameras going off in the crowd
        const p = f.c, row = p.row, x = p.x * (v.w + 40) - 20, y = gy - 40 * k - row * 16 * k - 6 * k, a = 1 - f.t / 0.25, r = 22 * k * a;
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(255,255,255,' + a + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // the lamp and its cone of light
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cone = ctx.createLinearGradient(0, 0, 0, gy + 20); cone.addColorStop(0, 'rgba(255,226,150,0.32)'); cone.addColorStop(1, 'rgba(255,226,150,0.05)');
      ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(cx - 18 * k, 0); ctx.lineTo(cx + 18 * k, 0); ctx.lineTo(cx + pitW * 0.55, gy + 20 * k); ctx.lineTo(cx - pitW * 0.55, gy + 20 * k); ctx.closePath(); ctx.fill();
      ctx.restore();
      // the pit: a ring of boards round a floor of sand
      ctx.fillStyle = '#5b3a22'; ctx.beginPath(); ctx.ellipse(cx, gy - 4 * k, pitW * 0.52, 30 * k, 0, Math.PI, TAU); ctx.lineTo(cx + pitW * 0.52, gy + 6 * k); ctx.lineTo(cx - pitW * 0.52, gy + 6 * k); ctx.closePath(); ctx.fill();
      const sand = ctx.createRadialGradient(cx, gy, 4, cx, gy, pitW * 0.5); sand.addColorStop(0, '#e9cf96'); sand.addColorStop(1, '#a5834f');
      ctx.fillStyle = sand; ctx.beginPath(); ctx.ellipse(cx, gy + 4 * k, pitW * 0.5, 24 * k, 0, 0, TAU); ctx.fill();
      ctx.save(); if (shake > 0) ctx.translate(rng.range(-1, 1) * shake * 6, rng.range(-1, 1) * shake * 6);
      drawDemo(ctx, cx, gy + 4 * k, pitW * 0.9, (gy - 70 * k) * 0.8);
      ctx.restore();
      ctx.fillStyle = '#3e2715'; ctx.beginPath(); ctx.ellipse(cx, gy + 4 * k, pitW * 0.52, 26 * k, 0, 0.15, Math.PI - 0.15); ctx.ellipse(cx, gy + 4 * k, pitW * 0.5, 22 * k, 0, Math.PI - 0.15, 0.15, true); ctx.closePath(); ctx.fill();
      // the sign in lights
      const flick = Math.sin(t * 23) + Math.sin(t * 7.3) > 1.75 ? 0.35 : 1, ts = wide ? 40 * k : 34 * k;
      ctx.save(); ctx.globalAlpha = 0.95;
      big('RING OF THE', cx, 30 * k, ts * 0.42, { fill: '#c9f2ff', glow: '#3ad7ff', blur: 12, space: 5, maxW: v.w - 20 });
      ctx.globalAlpha = flick;
      big('BEAKEDS', cx, 30 * k + ts * 1.05, ts, { fill: '#ffd8ec', glow: '#ff3d8b', blur: 18, stroke: '#ff3d8b', strokeW: 2, maxW: v.w - 20 });
      ctx.restore();
      demoBar(cx - pitW * 0.42, 30 * k + ts * 1.5, pitW * 0.84);
      // the slots: the red corner on the left, the blue corner on the right
      if (wide) {
        const sw = (v.w - pitW) / 2 - 18, top = 14, h = ft - top - 8;
        ui.text('RED CORNER', 10 + sw / 2, top + 6, { size: 11, color: '#ff4a5a', align: 'center' }); ui.text('BLUE CORNER', v.w - 10 - sw / 2, top + 6, { size: 11, color: '#4aa3ff', align: 'center' });
        const ch = Math.min(86, (h - 34) / 3);
        for (let i = 0; i < 3; i++) slot(i, 10, top + 16 + i * (ch + 8), sw, ch, NEON);
        for (let i = 3; i < 6; i++) slot(i, v.w - 10 - sw, top + 16 + (i - 3) * (ch + 8), sw, ch, NEON);
      } else {
        const top = Math.max(gy + 40 * k, gridTop);
        grid(12, top, v.w - 24, ft - top - 8, 2, 8, { colors: NEON.colors, trash: NEON.trash, frame: (x, y, w, h, i, info) => NEON.frame(x, y, w, h, i % 2 ? 3 : 0, info), well: (x, y, s, i) => NEON.well(x, y, s, i % 2 ? 3 : 0) }, 86);
      }
      footer({ fill: '#3a2f5c', dark: '#ff3d8b' });
    },
  };

  // =====================================================================================
  // 3 · THE BELT — a championship belt on red velvet
  function goldGrad(ctx, x0, y0, x1, y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#8a5d12'); g.addColorStop(0.3, '#f8dc7a'); g.addColorStop(0.5, '#c4922d'); g.addColorStop(0.72, '#fff1b5'); g.addColorStop(1, '#8a5d12');
    return g;
  }
  const PLAQUE = {
    colors: ['#3b2608', '#5e4315', '#7a1020'], trash: 'rgba(59,38,8,0.55)', round: true, pad: 9,
    frame(x, y, w, h, i, info) {
      const ctx = ui.ctx;
      ui.rect(x + 2, y + 4, w, h, 'rgba(0,0,0,0.35)', 8);
      const wood = ctx.createLinearGradient(0, y, 0, y + h); wood.addColorStop(0, '#6b2f17'); wood.addColorStop(1, '#3e180a');
      ui.rect(x, y, w, h, wood, 8);
      ctx.fillStyle = info ? goldGrad(ctx, x, y, x + w, y + h) : 'rgba(232,201,122,0.55)'; ui.rr(ctx, x + 4, y + 4, w - 8, h - 8, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(59,38,8,0.4)'; ctx.lineWidth = 1; ui.rr(ctx, x + 7, y + 7, w - 14, h - 14, 4); ctx.stroke();
    },
    well(x, y, s) { const ctx = ui.ctx; ctx.fillStyle = '#7a1020'; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3b2608'; ctx.lineWidth = 2; ctx.stroke(); },
  };
  // The curtains: shut, until now and then they part on a rematch from the hall (save.js): one of
  // your champions against a boss it beat, both as they were that night. The belt is hoisted out of
  // the way while they fight, and lowered again when the curtains close. Tap the belt to call one.
  const CURTAIN = { first: [6, 8], every: [25, 40], move: 1.5, after: 3.2 };
  let cur = null; // { st: 'shut' | 'opening' | 'show' | 'closing', k (0 shut .. 1 open), wait, rec, bout, end, last }
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function raise() {
    if (!cur || cur.st !== 'shut') return false;
    const hall = RB.save.rematches();
    cur.wait = rng.range(CURTAIN.every[0], CURTAIN.every[1]);
    if (!hall.length) return false;
    let i = rng.int(0, hall.length - 1);
    if (hall.length > 1 && i === cur.last) i = (i + 1) % hall.length; // not the same one twice running
    let birds;
    try { birds = RB.state.rematchBirds(hall[i]); } catch (e) { return false; }
    Object.assign(cur, { st: 'opening', rec: hall[i], last: i, bout: makeBout(birds.a, birds.b, 60), end: 0 });
    RB.audio.play('whoosh'); RB.audio.play('bell');
    return true;
  }
  function lower() { if (cur && (cur.st === 'show' || cur.st === 'opening')) { cur.st = 'closing'; RB.audio.play('whoosh'); } }
  // One half of the curtain (s -1 left, 1 right), open from 0 to 1: drawn back to the side and tied there.
  function curtain(ctx, v, s, open, yt) {
    const W = v.w / 2 + 1, top = W * (1 - open * 0.82), tie = W * (1 - open * 0.9), bot = W * (1 - open * 0.84);
    const X = (x) => (s < 0 ? x : v.w - x);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(X(0), 0); ctx.lineTo(X(top), 0);
    ctx.quadraticCurveTo(X(top), yt * 0.55, X(tie), yt); ctx.quadraticCurveTo(X(tie + (bot - tie) * 0.4), yt + (v.h - yt) * 0.6, X(bot), v.h);
    ctx.lineTo(X(0), v.h); ctx.closePath();
    if (open > 0) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetX = -s * 6; ctx.fillStyle = '#3d0610'; ctx.fill(); ctx.restore(); }
    ctx.clip();
    // the folds bunch up as it is drawn back
    const n = Math.max(3, Math.ceil(v.w / 2 / 46)), fw = Math.max(top, bot) / n;
    for (let i = 0; i < n + 1; i++) {
      const x = X(i * fw), x2 = X((i + 1) * fw), g = ctx.createLinearGradient(Math.min(x, x2), 0, Math.max(x, x2), 0);
      g.addColorStop(0, '#3d0610'); g.addColorStop(0.5, '#8e1626'); g.addColorStop(1, '#3d0610');
      ctx.fillStyle = g; ctx.fillRect(Math.min(x, x2), 0, Math.abs(x2 - x) + 1, v.h);
    }
    ctx.restore();
    if (open > 0.5) { // the gold rope that ties it back, and its tassel
      const a = smooth((open - 0.5) * 2), tx = X(tie - 2);
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#e3b347'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X(0), yt - 8); ctx.quadraticCurveTo(X(tie * 0.5), yt + 6, tx, yt); ctx.stroke();
      ctx.fillStyle = '#f8dc7a'; ctx.beginPath(); ctx.arc(tx, yt + 2, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c4922d'; ctx.beginPath(); ctx.moveTo(tx - 5, yt + 5); ctx.lineTo(tx + 5, yt + 5); ctx.lineTo(tx + 7, yt + 22); ctx.lineTo(tx - 7, yt + 22); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // The pelmet across the top: velvet swags with a gold trim and tassels.
  function pelmet(ctx, v, h) {
    const n = Math.max(3, Math.round(v.w / 110)), sw = v.w / n, dip = h * 0.45;
    const g = ctx.createLinearGradient(0, 0, 0, h + dip); g.addColorStop(0, '#2c040b'); g.addColorStop(1, '#6e101e');
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(v.w, 0);
    for (let i = n; i > 0; i--) { ctx.lineTo(i * sw, h + 4); ctx.quadraticCurveTo((i - 0.5) * sw, h + dip * 2 + 4, (i - 1) * sw, h + 4); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(v.w, 0);
    for (let i = n; i > 0; i--) { ctx.lineTo(i * sw, h); ctx.quadraticCurveTo((i - 0.5) * sw, h + dip * 2, (i - 1) * sw, h); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e3b347'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < n; i++) { ctx.moveTo(i * sw, h - 3); ctx.quadraticCurveTo((i + 0.5) * sw, h + dip * 2 - 6, (i + 1) * sw, h - 3); }
    ctx.stroke();
    for (let i = 0; i <= n; i++) {
      const x = i * sw;
      ctx.fillStyle = '#f8dc7a'; ctx.beginPath(); ctx.arc(x, h, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c4922d'; ctx.beginPath(); ctx.moveTo(x - 4, h + 3); ctx.lineTo(x + 4, h + 3); ctx.lineTo(x + 6, h + 17); ctx.lineTo(x - 6, h + 17); ctx.closePath(); ctx.fill();
    }
  }
  // Behind the curtains: a dark stage, a spotlight, and the rematch.
  function stage(ctx, v, floor, k) {
    const c = cur, cx = v.w / 2, d = c.bout;
    const bg = ctx.createLinearGradient(0, 0, 0, v.h); bg.addColorStop(0, '#0d0406'); bg.addColorStop(1, '#22090d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, v.w, v.h);
    const boards = ctx.createLinearGradient(0, floor, 0, v.h); boards.addColorStop(0, '#6b3a1c'); boards.addColorStop(1, '#2e160a');
    ctx.fillStyle = boards; ctx.fillRect(0, floor, v.w, v.h - floor);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const yy = floor + (v.h - floor) * (i / 6) ** 1.4; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(v.w, yy); ctx.stroke(); }
    ctx.fillStyle = '#e3b347'; ctx.fillRect(0, floor - 1, v.w, 2);
    // the spotlight, from up in the flies
    const sw = Math.min(v.w * 0.42, 340 * k), sp = ctx.createLinearGradient(0, 0, 0, floor);
    sp.addColorStop(0, 'rgba(255,240,200,0.03)'); sp.addColorStop(1, 'rgba(255,240,200,0.2)');
    ctx.fillStyle = sp; ctx.beginPath(); ctx.moveTo(cx - 30 * k, 0); ctx.lineTo(cx + 30 * k, 0); ctx.lineTo(cx + sw / 2, floor); ctx.lineTo(cx - sw / 2, floor); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.18)'; ctx.beginPath(); ctx.ellipse(cx, floor + 3, sw / 2, 12 * k, 0, 0, TAU); ctx.fill();
    // what is on: the bill, the names, and under them the bout (in a tall stage, all of it down by the floor)
    const fh = Math.max(60, Math.min(floor - 66 * k, v.w * 0.6)), ty = Math.max(46 * k, floor - fh - 70 * k), bw = Math.min(v.w * 0.72, 420 * k);
    big('REMATCH', cx, ty, 22 * k, { fill: '#ffd970', shadow: [0, 2, '#3d0610'], space: 3 });
    ui.text(c.rec.where + ' · ' + (c.rec.boss.legend ? 'the legend' : 'the boss') + ' it beat on day ' + c.rec.day, cx, ty + 15 * k, { size: 10 * k, color: '#e8c98a', align: 'center', bold: false, maxW: v.w - 40 });
    demoBar(cx - bw / 2, ty + 34 * k, bw, { vs: '#ffd970', a: '#e3b347', b: '#c8302c' }, d);
    drawDemo(ctx, cx, floor, Math.min(v.w * 0.7, 560 * k), fh, d);
  }
  const belt = {
    enter() { pair = [{ P: RB.pheno.express(RB.species.make('gamecock', rng, { sex: 'M', sport: 0 })) }]; bits = []; cur = { st: 'shut', k: 0, wait: rng.range(CURTAIN.first[0], CURTAIN.first[1]), rec: null, bout: null, end: 0, last: -1 }; },
    update(dt) {
      if (rng.chance(dt * 6)) bits.push({ x: rng.next(), y: -10, vy: rng.range(30, 60), vx: rng.range(-12, 12), r: rng.range(0, TAU), vr: rng.range(-5, 5), c: rng.pick(['#f8dc7a', '#ffffff', '#e76f51', '#e9b44c']) });
      for (const b of bits) { b.y += b.vy * dt; b.x += b.vx * dt / 600; b.r += b.vr * dt; }
      bits = bits.filter((b) => b.y < ui.view.h + 10);
      const c = cur;
      if (c.st === 'shut') { c.wait -= dt; if (c.wait <= 0) raise(); return; }
      if (c.bout) {
        stepDemo(dt, c.bout);
        const f = c.bout.f;
        if (f.over && !c.cheered) { c.cheered = true; RB.audio.play('cheer'); }
        if (f.done && c.st === 'show') { c.end += dt; if (c.end > CURTAIN.after) lower(); }
      }
      if (c.st === 'opening') { c.k = Math.min(1, c.k + dt / CURTAIN.move); if (c.k >= 1) c.st = 'show'; }
      else if (c.st === 'closing') { c.k = Math.max(0, c.k - dt / CURTAIN.move); if (c.k <= 0) Object.assign(c, { st: 'shut', bout: null, rec: null, cheered: false }); }
    },
    draw(ctx, v) {
      const c = cur, open = smooth(c.k);
      const wide = v.w > v.h * 1.15, ft = footTop();
      const k = wide ? Math.min(v.h / 400, v.w / 640) : Math.min(v.w / 400, 1.3);
      const gridTop = ft - 6 - (3 * 84 + 18), by0 = wide ? 92 * k : Math.max(104 * k, (gridTop - 10 - 203 * k) / 2 + 87 * k), sh = 40 * k;
      const cw = 230 * k, chh = 150 * k, ry0 = by0 - 6 * k + chh * 0.5 + 6 * k, rh = 38 * k;
      const top = wide ? ry0 + rh / 2 + 34 * k : Math.max(ry0 + rh / 2 + 34 * k, gridTop); // the honour roll stays put
      // behind the curtains, once they part
      if (open > 0 && c.bout) stage(ctx, v, top - 10, k);
      // the curtains, the light on them, the confetti
      for (const s of [-1, 1]) curtain(ctx, v, s, open, (top - 10) * 0.7);
      const shine = ctx.createRadialGradient(v.w / 2, -40, 10, v.w / 2, -40, v.h * 1.1); shine.addColorStop(0, 'rgba(255,220,160,0.35)'); shine.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.save(); ctx.globalAlpha = 1 - open * 0.7; ctx.fillStyle = shine; ctx.fillRect(0, 0, v.w, v.h); ctx.restore();
      for (const b of bits) { ctx.save(); ctx.translate(b.x * v.w, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); }
      pelmet(ctx, v, 16 * k);
      // the belt, hoisted up into the flies while the curtains are open
      const lift = smooth(c.k * 1.15) * (ry0 + rh / 2 + 40 * k), by = by0 - lift;
      if (lift < ry0 + rh / 2 + 39 * k) {
        // the strap, with plates along it
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, by - sh / 2 + 5, v.w, sh);
        const strap = ctx.createLinearGradient(0, by - sh / 2, 0, by + sh / 2); strap.addColorStop(0, '#2a2420'); strap.addColorStop(0.5, '#4a3f38'); strap.addColorStop(1, '#1a1512');
        ctx.fillStyle = strap; ctx.fillRect(0, by - sh / 2, v.w, sh);
        ctx.strokeStyle = '#d9a83b'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(0, by - sh / 2 + 4); ctx.lineTo(v.w, by - sh / 2 + 4); ctx.moveTo(0, by + sh / 2 - 4); ctx.lineTo(v.w, by + sh / 2 - 4); ctx.stroke(); ctx.setLineDash([]);
        const plates = Math.max(1, Math.floor((v.w / 2 - 130 * k) / (78 * k)));
        for (let s = -1; s <= 1; s += 2) for (let i = 0; i < plates; i++) {
          const px = v.w / 2 + s * (150 * k + i * 78 * k), pw = 56 * k, ph = sh + 12 * k;
          ctx.fillStyle = goldGrad(ctx, px - pw / 2, by - ph / 2, px + pw / 2, by + ph / 2); ui.rr(ctx, px - pw / 2, by - ph / 2, pw, ph, 10 * k); ctx.fill();
          ctx.fillStyle = '#7a1020'; ui.rr(ctx, px - pw / 2 + 6 * k, by - ph / 2 + 6 * k, pw - 12 * k, ph - 12 * k, 7 * k); ctx.fill();
          ui.icon('star', px, by, 20 * k, '#f8dc7a');
        }
        // the centre plate: a rooster in relief
        const cx = v.w / 2, cy = by - 6 * k;
        const plate = () => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * TAU / 8; ctx.lineTo(cx + Math.cos(a) * cw / 2 / Math.cos(Math.PI / 8), cy + Math.sin(a) * chh / 2 / Math.cos(Math.PI / 8)); } ctx.closePath(); };
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.save(); ctx.translate(0, 6); plate(); ctx.fill(); ctx.restore();
        ctx.fillStyle = goldGrad(ctx, cx - cw / 2, cy - chh / 2, cx + cw / 2, cy + chh / 2); plate(); ctx.fill();
        ctx.fillStyle = '#7a1020'; ctx.beginPath(); ctx.ellipse(cx, cy, cw * 0.36, chh * 0.38, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#f8dc7a'; ctx.lineWidth = 3 * k; ctx.stroke();
        const P = pair[0].P;
        ctx.save(); ctx.globalAlpha = 0.6; stand(ctx, P, cx - 1.5 * k, cy + chh * 0.26 - 1.5 * k, chh * 0.5, 1, { shadow: false, sil: '#fff3c4', say: false, wing: 1.1 }); ctx.restore();
        stand(ctx, P, cx, cy + chh * 0.26, chh * 0.5, 1, { shadow: false, sil: '#e3b347', wing: 1.1 });
        ui.text('WORLD CHAMPION', cx, cy - chh * 0.3, { size: 8 * k, color: '#f8dc7a', align: 'center' });
        // a glint across the gold every few seconds
        const gt = (t % 4) / 1.2;
        if (gt < 1) { ctx.save(); plate(); ctx.clip(); const gx = cx - cw * 0.7 + gt * cw * 1.4; ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.moveTo(gx, cy - chh); ctx.lineTo(gx + 22 * k, cy - chh); ctx.lineTo(gx - 18 * k, cy + chh); ctx.lineTo(gx - 40 * k, cy + chh); ctx.closePath(); ctx.fill(); ctx.restore(); }
        // tap the belt and the curtains open on a rematch (when there is one to show)
        if (c.st === 'shut' && ui.tapIn(cx - cw / 2, cy - chh / 2, cw, chh)) raise();
        // the banner across the bottom of the plate
        const ry = cy + chh * 0.5 + 6 * k, rw = Math.min(v.w - 20, 330 * k);
        ctx.fillStyle = '#5a0a16'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * rw / 2 - s * 4, ry - rh / 2 + 8 * k); ctx.lineTo(cx + s * (rw / 2 + 26 * k), ry - rh / 2 + 8 * k); ctx.lineTo(cx + s * (rw / 2 + 14 * k), ry + 4 * k); ctx.lineTo(cx + s * (rw / 2 + 26 * k), ry + rh / 2 + 8 * k); ctx.lineTo(cx + s * rw / 2 - s * 4, ry + rh / 2 + 8 * k); ctx.closePath(); ctx.fill(); }
        ui.rect(cx - rw / 2, ry - rh / 2, rw, rh, '#a3172b', 3);
        ctx.strokeStyle = '#f8dc7a'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - rw / 2 + 3, ry - rh / 2 + 3, rw - 6, rh - 6);
        big('RING OF THE BEAKEDS', cx, ry + rh * 0.24, 24 * k, { fill: '#ffd970', shadow: [0, 2, '#3d0610'], maxW: rw - 20, space: 1 });
        big('UNDISPUTED CHAMPIONSHIP OF THE BARNYARD', cx, ry + rh / 2 + 22 * k, 11 * k, { fill: '#f8dc7a', maxW: v.w - 24, space: 1.5 });
      }
      // a rematch on: the button to bring the curtains in early
      if (c.st === 'show' && ui.btn(v.w - 46, 16 * k + 22, 36, 32, '', { icon: 'close', fill: '#5a0a16' })) { RB.audio.play('click'); lower(); }
      // the honour roll
      grid(12, top, v.w - 24, ft - top - 6, wide ? 3 : 2, 9, PLAQUE, 84);
      footer({ fill: '#a3172b', dark: '#3b2608' });
    },
  };

  // =====================================================================================
  // 4 · THE YARD — a painted sign over a chalk ring in the farmyard, by day
  const PLANK = {
    colors: ['#fff4de', '#f1dcb6', '#ffe07a'], trash: 'rgba(58,36,16,0.55)',
    frame(x, y, w, h, i, info) {
      const ctx = ui.ctx, r = new Rng(i * 97 + 5);
      ui.rect(x + 2, y + 4, w, h, 'rgba(58,36,16,0.35)', 5);
      ui.rect(x, y, w, h, info ? ['#a8703f', '#9c6638', '#b07a45'][i % 3] : '#c39a6b', 5);
      ctx.strokeStyle = 'rgba(58,36,16,0.25)'; ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const yy = y + h * (0.2 + k * 0.2) + r.range(-3, 3); ctx.beginPath(); ctx.moveTo(x + 4, yy); ctx.bezierCurveTo(x + w * 0.3, yy + r.range(-4, 4), x + w * 0.7, yy + r.range(-4, 4), x + w - 4, yy); ctx.stroke(); }
      ctx.fillStyle = '#4a3a2a'; for (const nx of [x + 6, x + w - 6]) { ctx.beginPath(); ctx.arc(nx, y + 7, 2.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(nx, y + h - 7, 2.2, 0, TAU); ctx.fill(); }
    },
    well(x, y, s) { ui.rect(x, y, s, s, 'rgba(255,244,222,0.25)', 7); },
  };
  const yard = {
    enter() { bits = []; for (let i = 0; i < 4; i++) bits.push({ x: rng.next(), y: rng.range(0.06, 0.24), s: rng.range(0.7, 1.3), v: rng.range(4, 10) }); },
    update(dt) { stepDemo(dt); for (const c of bits) c.x = (c.x + c.v * dt / 900) % 1.2; },
    draw(ctx, v) {
      const wide = v.w > v.h * 1.15, ft = footTop();
      const sky = ctx.createLinearGradient(0, 0, 0, v.h * 0.6); sky.addColorStop(0, '#7ec8e8'); sky.addColorStop(1, '#d8f0e6');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, v.w, v.h);
      ctx.save(); ctx.translate(v.w * 0.9, v.h * 0.12); ctx.rotate(t * 0.1); ctx.fillStyle = 'rgba(255,236,150,0.5)'; for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.fillRect(30, -3, 18, 6); } ctx.restore();
      ctx.fillStyle = '#fff0a8'; ctx.beginPath(); ctx.arc(v.w * 0.9, v.h * 0.12, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const c of bits) { const x = c.x * (v.w + 200) - 100, y = c.y * v.h, s = c.s * 14; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.arc(x + s, y - s * 0.5, s * 1.1, 0, TAU); ctx.arc(x + s * 2.1, y, s * 0.9, 0, TAU); ctx.fill(); }
      const hy = wide ? v.h * 0.42 : v.h * 0.3;
      ctx.fillStyle = '#a9cf7c'; ctx.beginPath(); ctx.moveTo(0, hy); for (let x = 0; x <= v.w; x += 20) ctx.lineTo(x, hy - 18 - Math.sin(x * 0.01 + 2) * 12); ctx.lineTo(v.w, v.h); ctx.lineTo(0, v.h); ctx.closePath(); ctx.fill();
      // the ring's corner of the yard
      const rx = wide ? v.w * 0.74 : v.w / 2, rw = wide ? v.w * 0.46 : v.w * 0.94;
      // the barn behind
      const bw = Math.min(150, rw * 0.42), bh = bw * 0.7, bx = rx + rw * 0.18, bty = hy - bh + 6;
      ctx.fillStyle = '#b5523b'; ctx.fillRect(bx, bty, bw, bh);
      ctx.fillStyle = '#8f3b28'; ctx.beginPath(); ctx.moveTo(bx - 8, bty); ctx.lineTo(bx + bw / 2, bty - bh * 0.45); ctx.lineTo(bx + bw + 8, bty); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff4de'; ctx.lineWidth = 3; const dw = bw * 0.36, dx = bx + bw / 2 - dw / 2, dh = bh * 0.6;
      ctx.strokeRect(dx, bty + bh - dh, dw, dh); ctx.beginPath(); ctx.moveTo(dx, bty + bh - dh); ctx.lineTo(dx + dw, bty + bh); ctx.moveTo(dx + dw, bty + bh - dh); ctx.lineTo(dx, bty + bh); ctx.stroke();
      // the fence
      ctx.fillStyle = '#e9dcc0';
      for (let x = 6; x < v.w; x += 34) ctx.fillRect(x, hy - 30, 6, 36);
      ctx.fillRect(0, hy - 24, v.w, 5); ctx.fillRect(0, hy - 12, v.w, 5);
      // dirt
      const dirt = ctx.createLinearGradient(0, hy, 0, v.h); dirt.addColorStop(0, '#d6b67e'); dirt.addColorStop(1, '#b88f58');
      ctx.fillStyle = dirt; ctx.fillRect(0, hy + 4, v.w, v.h - hy);
      const sr = new Rng(11); ctx.fillStyle = 'rgba(120,84,40,0.25)';
      for (let i = 0; i < 60; i++) { ctx.beginPath(); ctx.ellipse(sr.next() * v.w, hy + 10 + sr.next() * (v.h - hy), 3, 1.4, 0, 0, TAU); ctx.fill(); }
      // hay bales
      for (const hx of wide ? [rx - rw * 0.5, rx + rw * 0.44] : [10, v.w - 64]) {
        const hw = 54, hh2 = 30, hyy = hy + 4;
        ui.rect(hx, hyy - hh2, hw, hh2, '#e5c25a', 5); ctx.strokeStyle = '#b8932f'; ctx.lineWidth = 1.5;
        for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(hx + 4, hyy - hh2 + i * 6); ctx.lineTo(hx + hw - 4, hyy - hh2 + i * 6); ctx.stroke(); }
        ui.rect(hx + 14, hyy - hh2, 4, hh2, '#8f6a1d'); ui.rect(hx + hw - 18, hyy - hh2, 4, hh2, '#8f6a1d');
      }
      // the chalk ring, and two roosters sparring in it
      const ry = wide ? Math.min(ft - 30, hy + (ft - hy) * 0.62) : hy + 110;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.ellipse(rx, ry, rw * 0.44, 22, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); if (shake > 0) ctx.translate(rng.range(-1, 1) * shake * 5, rng.range(-1, 1) * shake * 5);
      drawDemo(ctx, rx, ry, rw * 0.8, ry - hy + 50);
      ctx.restore();
      demoBar(rx - rw * 0.4, ry + 30, rw * 0.8, { ink: '#3a2410', bg: 'rgba(58,36,16,0.2)', vs: '#b5523b' });
      // the sign, swinging a little on its chains
      const sw = Math.min(wide ? v.w * 0.62 : v.w - 30, 470), sh = wide ? 76 : 70, scx = wide ? v.w * 0.4 : v.w / 2, sy = 30;
      ctx.fillStyle = '#6b4423'; ctx.fillRect(scx - sw / 2 - 20, 6, sw + 40, 10);
      ctx.save(); ctx.translate(scx, 12); ctx.rotate(Math.sin(t * 1.3) * 0.025);
      ctx.strokeStyle = '#6d6a66'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 2]);
      ctx.beginPath(); ctx.moveTo(-sw * 0.38, 0); ctx.lineTo(-sw * 0.38, sy - 12); ctx.moveTo(sw * 0.38, 0); ctx.lineTo(sw * 0.38, sy - 12); ctx.stroke(); ctx.setLineDash([]);
      ui.rect(-sw / 2 + 3, sy - 12 + 5, sw, sh, 'rgba(58,36,16,0.35)', 8);
      ui.rect(-sw / 2, sy - 12, sw, sh, '#8a5a2e', 8);
      ui.rect(-sw / 2 + 5, sy - 7, sw - 10, sh - 10, '#a8703f', 5);
      big('RING OF THE BEAKEDS', 0, sy - 12 + sh * 0.56, 34, { fill: '#fff4de', shadow: [3, 3, '#b5523b'], maxW: sw - 30 });
      ui.text('Raise \'em. Train \'em. Send \'em in.', 0, sy - 12 + sh * 0.86, { size: 11, align: 'center', color: '#3a2410', maxW: sw - 30 });
      ctx.restore();
      // the planks
      if (wide) grid(12, sy + sh + 10, v.w * 0.52 - 18, ft - sy - sh - 16, 2, 8, PLANK, 86);
      else { const top = ry + 52; grid(12, top, v.w - 24, ft - top - 8, 2, 8, PLANK, 86); }
      footer({ fill: '#8a5a2e', dark: '#b5523b' });
    },
  };

  // =====================================================================================
  // 5 · VERSUS — a fighting-game select screen
  const TILE = {
    colors: [pal.white, '#c9cfe6', '#ffd36b'], trash: 'rgba(255,255,255,0.18)', vertical: true, pad: 6,
    frame(x, y, w, h, i, info) {
      const ctx = ui.ctx, hot = RB.input.mx >= x && RB.input.mx <= x + w && RB.input.my >= y && RB.input.my <= y + h;
      ui.rect(x, y, w, h, '#12121c', 6);
      const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, i % 2 ? '#2b57c8' : '#c8312b'); g.addColorStop(1, '#12121c');
      ctx.fillStyle = g; ui.rr(ctx, x + 3, y + 3, w - 6, h - 6, 4); ctx.fill();
      ctx.strokeStyle = hot ? '#ffd36b' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = hot ? 3 : 1.5; ui.rr(ctx, x + 1, y + 1, w - 2, h - 2, 6); ctx.stroke();
      if (hot) { ui.rect(x + 4, y - 9, 26, 16, '#ffd36b', 4); ui.text('P1', x + 17, y + 3, { size: 11, align: 'center', color: '#12121c' }); }
      if (!info) ui.text('?', x + w / 2, y + h * 0.42, { size: Math.min(w, h) * 0.3, align: 'center', base: 'middle', color: 'rgba(255,255,255,0.12)' });
    },
  };
  const TAPE = [['POWER', 'power'], ['SPEED', 'speed'], ['TOUGH', 'tough'], ['GUTS', 'guts']];
  const versus = {
    enter() { pair = [challenger(), challenger()]; pairT = 0; swapT = 0; bits = []; },
    update(dt) {
      pairT += dt; swapT += dt;
      if (pairT > 0.42 && pairT - dt <= 0.42) shake = 0.6;
      if (swapT > 7) { pair = [challenger(), challenger()]; pairT = 0; swapT = 0; }
      if (rng.chance(dt * 30)) bits.push({ side: rng.chance(0.5) ? -1 : 1, y: rng.next(), x: 0, v: rng.range(500, 1100), l: rng.range(30, 120) });
      for (const b of bits) b.x += b.v * dt;
      bits = bits.filter((b) => b.x < ui.view.w);
    },
    draw(ctx, v) {
      const wide = v.w > v.h * 1.15, ft = footTop(), mx = v.w / 2;
      ctx.save(); if (shake > 0) ctx.translate(rng.range(-1, 1) * shake * 10, rng.range(-1, 1) * shake * 10);
      ctx.fillStyle = '#a0221d'; ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(mx + 50, -20); ctx.lineTo(mx - 50, v.h + 20); ctx.lineTo(-20, v.h + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1f3f9a'; ctx.beginPath(); ctx.moveTo(mx + 50, -20); ctx.lineTo(v.w + 20, -20); ctx.lineTo(v.w + 20, v.h + 20); ctx.lineTo(mx - 50, v.h + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      for (const b of bits) { const y = b.y * v.h; if (b.side < 0) ctx.fillRect(mx - b.x, y, b.l, 2); else ctx.fillRect(mx + b.x - b.l, y, b.l, 2); }
      // the title
      const k = wide ? Math.min(v.h / 400, v.w / 680) : Math.min(v.w / 400, 1.3);
      big('RING OF THE BEAKEDS', mx, 38 * k, 34 * k, { italic: true, fill: '#ffd36b', stroke: '#12121c', strokeW: 7 * k, skew: -0.18, maxW: v.w - 30 });
      // the challengers slam in from the sides
      const tileTop = wide ? ft - Math.min(132, (ft - 60) * 0.42) : ft - Math.min(2 * 128 + 8, (ft - 60) * 0.52);
      const gy = tileTop - (wide ? 34 : 52) * k, hh = Math.min(gy - 70 * k, wide ? 190 * k : 150 * k), off = (1 - ease(pairT / 0.42)) * v.w * 0.5;
      const lx = (wide ? v.w * 0.2 : v.w * 0.24) - off, rx = (wide ? v.w * 0.8 : v.w * 0.76) + off;
      stand(ctx, pair[0].P, lx, gy, hh, 1);
      stand(ctx, pair[1].P, rx, gy, hh, -1);
      big(pair[0].name.toUpperCase(), lx, gy + 22 * k, 17 * k, { italic: true, fill: pal.white, stroke: '#12121c', strokeW: 4 * k, maxW: v.w * 0.36, skew: -0.15 });
      big(pair[1].name.toUpperCase(), rx, gy + 22 * k, 17 * k, { italic: true, fill: pal.white, stroke: '#12121c', strokeW: 4 * k, maxW: v.w * 0.36, skew: -0.15 });
      // VS, and the tale of the tape under it
      const vsY = 62 * k + Math.min(hh, 150 * k) * 0.36, pulse = 1 + Math.max(0, 0.6 - pairT) * 0.8 + Math.sin(t * 6) * 0.03;
      big('VS', mx, vsY, 58 * k * pulse, { italic: true, fill: pal.white, stroke: '#ff3d3d', strokeW: 8 * k, shadow: [0, 0, '#12121c'], skew: -0.2 });
      if (ui.tapIn(mx - 50 * k, vsY - 50 * k, 100 * k, 60 * k)) { RB.audio.play('kick'); pair = [challenger(), challenger()]; pairT = 0; swapT = 0; }
      const tw = wide ? Math.min(220 * k, v.w * 0.3) : v.w * 0.44, ty = vsY + 18 * k;
      if (gy - ty > TAPE.length * 17 * k) TAPE.forEach((row, j) => {
        const y = ty + j * 17 * k, a = Math.round(pair[0].P.rate[row[1]] || 0), b = Math.round(pair[1].P.rate[row[1]] || 0), top = Math.max(1, a, b), gap = 26 * k, half = tw / 2 - gap - 2;
        ui.rect(mx - tw / 2, y, tw, 12 * k, 'rgba(18,18,28,0.7)', 3);
        const la = Math.max(2, half * a / top), lb = Math.max(2, half * b / top);
        ui.rect(mx - gap - la, y + 2 * k, la, 8 * k, '#ff5a4a', 2);
        ui.rect(mx + gap, y + 2 * k, lb, 8 * k, '#4aa3ff', 2);
        ui.text(row[0], mx, y + 6.5 * k, { size: 8.5 * k, color: pal.white, align: 'center', base: 'middle' });
        ui.text(String(a), mx - tw / 2 - 4, y + 6.5 * k, { size: 9 * k, color: pal.white, align: 'right', base: 'middle' });
        ui.text(String(b), mx + tw / 2 + 4, y + 6.5 * k, { size: 9 * k, color: pal.white, align: 'left', base: 'middle' });
      });
      ctx.restore();
      // choose your fighter
      big('CHOOSE YOUR SAVE', mx, tileTop - 6, 13, { italic: true, fill: '#ffd36b', stroke: '#12121c', strokeW: 4, skew: -0.15 });
      grid(10, tileTop + 4, v.w - 20, ft - tileTop - 10, wide ? 6 : 3, 8, TILE, 128);
      footer({ fill: '#12121c', dark: '#a0221d' });
    },
  };

  const SCREENS = [poster, pit, belt, yard, versus];
  function enterLook() { entered = look(); rng = new Rng((Date.now() ^ (look() * 7919)) >>> 0); demo = null; shake = 0; bits = []; SCREENS[look() - 1].enter(); }
  const screen = () => { if (entered !== look()) enterLook(); return SCREENS[look() - 1]; }; // the look may change under us (the settings, a check)

  RB.scenes.title = {
    enter() {
      RB.audio.setTune('title');
      const q = +new URLSearchParams(location.search).get('menu');
      forced = q >= 1 && q <= LOOKS.length ? q : 0;
      for (let i = 0; i < slots(); i++) RB.save.info(i); // reads each slot once: a game won before the Belt could be unlocked unlocks it
      enterLook();
    },
    // For the settings: every look, with why it is locked if it is; the one on show; pick one.
    looks() { return LOOKS.map((l) => ({ id: l.id, name: l.name, locked: lockOf(l.id) })); },
    lookId() { return LOOKS[look() - 1].id; },
    choose(id) { if (indexOf(id) < 0 || lockOf(id)) return false; forced = 0; RB.game.settings.titleLook = id; RB.game.applySettings(); return true; },
    update(dt) {
      t += dt; shake = Math.max(0, shake - dt * 3);
      screen().update(dt);
    },
    draw(ctx) { screen().draw(ctx, ui.view); },
    debug() { return { look: look(), id: LOOKS[look() - 1].id, name: LOOKS[look() - 1].name, slots: slots(), curtain: cur && { st: cur.st, k: cur.k, bout: cur.rec ? cur.rec.champ.name + ' vs ' + cur.rec.boss.name : null } }; },
  };

  // A new game: the story (start with a coop, two chickens and a debt), or a sandbox with
  // everything unlocked and the open sea from day one.
  function newGameWindow(slot) {
    const start = (sandbox) => { ui.closeAll(); RB.game.newGame(slot, undefined, { sandbox }); RB.game.go('coop', { intro: !sandbox }); };
    ui.open({ draw() {
      const box = ui.window('New game · slot ' + (slot + 1), 360, 300, {});
      if (!box) return;
      ui.para('How do you want to play?', box.x, box.y, box.w, { size: 13 });
      const bh = Math.min(100, (box.h - 42) / 2), y1 = box.y + 30, y2 = y1 + bh + 12;
      if (ui.btn(box.x, y1, box.w, bh, 'Normal', { sub: 'A coop, two chickens and a debt. Raise fighters and unlock everything as you go.', fill: pal.mustard, color: pal.ink, size: 18 })) { RB.audio.play('click'); start(false); }
      if (ui.btn(box.x, y2, box.w, bh, 'Sandbox', { sub: 'Every upgrade and tool, no debt, and the open sea from the start.', fill: pal.teal, size: 18 })) { RB.audio.play('click'); start(true); }
    } });
  }

  // ---- the saves window: each slot out to a .rotb file, or a .rotb file into a slot
  function savesWindow() {
    const st = { busy: false, until: 0 };
    const busy = () => st.busy || performance.now() < st.until;
    ui.open({ draw() {
      const box = ui.window('Saves', 470, 420, {});
      if (!box) return;
      const ph = ui.para('Export saves a slot as a .rotb file: keep it safe, or carry your game to another phone or computer. Import opens a .rotb file (or an old .rob one) into a slot.', box.x, box.y - 4, box.w, { size: 12 });
      const ly = box.y + ph + 2, lh = box.h - ph - 46, narrow = box.w < 380;
      ui.list('rotbSaves', box.x, ly, box.w, lh, slots(), 46, (i, x, y, w) => {
        const info = RB.save.info(i), bw = narrow ? 66 : 84;
        ui.text('Slot ' + (i + 1), x, y + 19, { size: 13 });
        ui.text(info ? 'Day ' + info.day + ' · $' + info.money + ' · ' + info.birds + ' creatures' : 'empty', x, y + 35, { size: 11, bold: false, color: pal.grey, maxW: w - bw * 2 - 20 });
        if (ui.btn(x + w - bw * 2 - 6, y + 5, bw, 36, 'Export', { disabled: !info || busy(), size: 13, fill: pal.teal })) exportSlot(i, st);
        if (ui.btn(x + w - bw, y + 5, bw, 36, 'Import', { disabled: busy(), fill: pal.mustard, color: pal.ink, size: 13 })) importSlot(i, st);
      });
      const by = box.y + box.h - 38;
      ui.text(busy() ? 'Working…' : 'An old text backup?', box.x, by + 22, { size: 12, bold: false, color: pal.grey });
      if (ui.btn(box.x + box.w - 150, by, 150, 36, 'Paste text…', { fill: pal.soft, color: pal.ink, size: 13, disabled: busy() })) pasteText();
    } });
  }
  function exportSlot(i, st) {
    st.busy = true;
    RB.save.exportRotb(i)
      .then((f) => (f ? RB.save.saveFile(f.name, f.text).then((ok) => { if (ok) ui.toast('Exported slot ' + (i + 1) + ': ' + f.name, pal.teal); }) : null))
      .catch((e) => ui.message('Export failed', (e && e.message) || 'The save could not be packed.'))
      .then(() => { st.busy = false; });
  }
  function importSlot(i, st) {
    st.until = performance.now() + 1500; // the file picker may never say it was closed
    RB.save.openFile()
      .then((text) => (text === null ? null : RB.save.readRotb(text).then((read) => askImport(i, read))))
      .catch((e) => ui.message('Import failed', (e && e.message) || 'That file could not be read.'));
  }
  function askImport(i, read) {
    const m = read.meta || {}, used = RB.save.used(i);
    const what = 'day ' + (m.day || '?') + ', $' + (m.money || 0) + ', ' + (m.birds || 0) + ' creatures' + (m.champ ? ', champion ' + m.champ.name : '');
    ui.confirm('Import into slot ' + (i + 1), 'This file holds a game on ' + what + '.' + (used ? ' It will replace the game in slot ' + (i + 1) + '.' : ''), 'Import', () => {
      if (RB.save.storeRotb(i, read)) { RB.audio.play('found'); ui.toast('Imported into slot ' + (i + 1) + '.', pal.teal); }
      else ui.toast('Could not import: the browser will not store any more.', pal.coral);
    }, { fill: pal.teal });
  }
  // A backup from before save files (text copied out of the old Backup window), pasted in.
  function pasteText() {
    const text = window.prompt('Paste a save backup (text) from Ring of The Beakeds:');
    if (!text) return;
    RB.save.readRotb(text).then((read) => ui.open({ draw() {
      const box = ui.window('Into which slot?', 340, 200, {});
      if (!box) return;
      const bw = (box.w - 20) / 3;
      for (let i = 0; i < slots(); i++) {
        const info = RB.save.info(i);
        if (ui.btn(box.x + (i % 3) * (bw + 10), box.y + Math.floor(i / 3) * 56, bw, 46, 'Slot ' + (i + 1), { sub: info ? 'day ' + info.day : 'empty', fill: info ? pal.plum : pal.teal, size: 14 })) { ui.close(); askImport(i, read); }
      }
    } })).catch((e) => ui.message('Import failed', (e && e.message) || 'That text is not a save.'));
  }
})();
