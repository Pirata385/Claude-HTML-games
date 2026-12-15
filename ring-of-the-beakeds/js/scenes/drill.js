// scenes/drill.js — a drill at the Flying Field, as a minigame (field.js has already counted the drill
// itself: a poor showing still gets that; a good one adds a bonus, field.drillBonus). Old Tibúrcio
// swings the lure and the bird goes after it:
//   Lure chase (fly speed): round and round him, faster every pass; tap as it reaches the lure.
//   Long flights (stamina): out to the far post and back; hold to flap harder, let go to ease off,
//     and keep its pace in the green.
//   Hidden lure (agility): it pops up somewhere new each time; tap it before it hides again.
//   Quick starts (burst): off the glove at his word; tap the moment he shouts, not before.
// Space works for the taps and the holding too, except the hidden lure, which needs pointing at.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, TAU } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, input = RB.input, FD = () => RB.field;

  const INTRO = 1.2; // seconds of 'get ready' before the game starts
  const PASSES = 6, ZONE = 0.75, ZONE_HW = 0.075; // lure chase: passes; where the lure hangs (three quarters round: the top); its half-width
  const passTime = (i) => 1.7 - 0.16 * i; // each pass a little faster
  const FLIGHT = 9; // long flights: seconds out and back, three legs
  const POPS = 6, popTime = (i) => 1.4 - 0.12 * i, POP_GAP = 0.6, POP_R = 40; // hidden lure
  const STARTS = 5, GO_MAX = 1; // quick starts
  let S, A, t, P, man, bb, G, phase, res, skipped, msgs, bird;

  const geo = () => { const v = ui.view, ground = v.h - 70; return { v, ground, mx: v.w * 0.2 }; };
  const say = (text, x, y, col) => msgs.push({ text, x, y, col: col || pal.ink, life: 0.9 });
  const pressed = () => (input.hit('Space') ? { key: true } : input.worldTap()); // a tap anywhere (not on a button) or Space
  const holding = () => input.key('Space') || input.ptrs.some((p) => !p.ui);
  const avg = (q) => (q.length ? q.reduce((a, b) => a + b, 0) / q.length : 0);
  // the lure chase's circle round the old man
  function ring(g) { const R = Math.min(g.v.w * 0.3, g.ground * 0.36); return { cx: Math.max(R + 14, g.mx + R * 0.15), cy: g.ground - g.ground * 0.36, R }; } // (kept on screen when it is narrow)
  const onRing = (rg, p) => { const a = p * TAU; return { x: rg.cx + Math.cos(a) * rg.R, y: rg.cy + Math.sin(a) * rg.R * 0.5, f: -Math.sin(a) >= 0 ? 1 : -1 }; };
  const glove = (g) => ({ x: g.mx + 52, y: g.ground - g.ground * 0.2 }); // his raised fist, beside him

  function start(kind) {
    if (kind === 'fly') return { pass: 0, p: 0, tapped: false, q: [] };
    if (kind === 'stamina') return { e: 0.5, T: 0, inT: 0, q: [] };
    if (kind === 'agility') return { i: 0, state: 'wait', tw: 0.3, up: 0, spot: null, hit: 0, to: null, q: [] };
    return { i: 0, state: 'ready', tw: 0.9 + Math.random() * 1.4, g: 0, d: 0, dq: 0, q: [] }; // burst
  }
  function finish(score) {
    if (phase === 'done') return;
    phase = 'done';
    res = FD().drillBonus(S, A.c, A.kind, score);
    res.score = score;
    RB.game.save();
    RB.audio.play(res.grade === 2 ? 'good' : 'found');
  }
  // the long flight: the share of time in the green, read so that a steady hand scores well and
  // holding on (or never holding) scores poorly
  const flightScore = (gm) => clamp((gm.inT / Math.max(0.001, gm.T) - 0.15) / 0.75, 0, 1);
  const band = (T) => ({ c: 0.5 + 0.2 * Math.sin(T * 0.8 + 1) + 0.08 * Math.sin(T * 2.3), hw: 0.12 });

  function play(dt) {
    const g = geo(), k = A.kind;
    if (k === 'fly') {
      const rg = ring(g);
      G.p += dt / passTime(G.pass);
      const tp = pressed();
      if (tp && !G.tapped && G.p < 1) {
        const off = Math.abs(G.p - ZONE), at = onRing(rg, G.p);
        G.tapped = true;
        if (off <= ZONE_HW) { const q = 1 - 0.5 * off / ZONE_HW; G.q.push(q); say(q > 0.85 ? 'Snatched!' : 'Got it', at.x, at.y - 30, pal.teal); RB.audio.play('catch'); }
        else { G.q.push(0); say(G.p < ZONE ? 'Too early' : 'Too late', at.x, at.y - 30, pal.coral); RB.audio.play('error'); }
      }
      if (G.p >= 1) {
        if (!G.tapped) { G.q.push(0); const at = onRing(rg, ZONE); say('Missed', at.x, at.y - 30, pal.coral); }
        G.pass++; G.p -= 1; G.tapped = false;
        if (G.pass >= PASSES) finish(avg(G.q));
      }
    } else if (k === 'stamina') {
      G.e = clamp(G.e + (holding() ? 0.75 : -0.6) * dt, 0, 1);
      G.T += dt;
      const b = band(G.T);
      if (Math.abs(G.e - b.c) <= b.hw) G.inT += dt;
      if (G.T >= FLIGHT) finish(flightScore(G));
    } else if (k === 'agility') {
      G.hit = Math.max(0, G.hit - dt);
      if (G.state === 'wait') {
        G.tw -= dt;
        if (G.tw <= 0) { G.state = 'up'; G.up = 0; G.spot = { x: g.v.w * (0.32 + 0.58 * Math.random()), y: 80 + Math.max(10, g.ground - 130) * Math.random() }; RB.audio.play('tick'); }
      } else if (G.state === 'up') {
        G.up += dt;
        const win = popTime(G.i), tp = input.worldTap();
        let q = null;
        if (tp) {
          if (Math.hypot(tp.x - G.spot.x, tp.y - G.spot.y) <= POP_R) { q = 1 - 0.5 * G.up / win; say(q > 0.85 ? 'Sharp!' : 'Got it', G.spot.x, G.spot.y - 34, pal.teal); RB.audio.play('catch'); G.hit = 0.45; G.to = G.spot; }
          else { q = 0; say('Not there', tp.x, tp.y - 20, pal.coral); RB.audio.play('error'); }
        } else if (G.up >= win) { q = 0; say('Gone!', G.spot.x, G.spot.y - 34, pal.coral); }
        if (q !== null) {
          G.q.push(q); G.i++; G.state = 'wait'; G.tw = POP_GAP; G.spot = null;
          if (G.i >= POPS) { G.state = 'end'; G.tw = 0.5; }
        }
      } else if ((G.tw -= dt) <= 0) finish(avg(G.q)); // 'end': a moment for the last swoop
    } else { // burst
      const tp = pressed(), gl = glove(g);
      if (G.state === 'ready') {
        G.tw -= dt;
        if (tp) { G.q.push(0); say('Too soon!', gl.x + 60, gl.y - 50, pal.coral); RB.audio.play('error'); G.state = 'dash'; G.d = 0; G.dq = 0.15; }
        else if (G.tw <= 0) { G.state = 'go'; G.g = 0; RB.audio.play('bell'); }
      } else if (G.state === 'go') {
        G.g += dt;
        if (tp) { const q = clamp(1 - (G.g - 0.25) / 0.5, 0, 1); G.q.push(q); say(G.g.toFixed(2) + ' s', gl.x + 60, gl.y - 50, q >= 0.5 ? pal.teal : pal.ink); RB.audio.play('whoosh'); G.state = 'dash'; G.d = 0; G.dq = q; }
        else if (G.g >= GO_MAX) { G.q.push(0); say('Too slow', gl.x + 60, gl.y - 50, pal.coral); G.state = 'dash'; G.d = 0; G.dq = 0.15; }
      } else if (G.state === 'dash') {
        G.d += dt;
        if (G.d >= 1.1) {
          G.i++;
          if (G.i >= STARTS) { G.state = 'end'; finish(avg(G.q)); } else { G.state = 'ready'; G.tw = 0.9 + Math.random() * 1.4; }
        }
      }
    }
  }

  // where the bird is and which way it faces
  function birdAt(g, dt) {
    const k = A.kind;
    if (k === 'fly') return onRing(ring(g), phase === 'play' ? G.p : 0);
    if (k === 'stamina') {
      const u = clamp(G.T / FLIGHT, 0, 1), p = (u * 3) % 1, out = Math.floor(u * 3) % 2 === 0, e = 0.5 - 0.5 * Math.cos(p * Math.PI), x0 = g.v.w * 0.18, x1 = g.v.w * 0.88;
      return { x: out ? x0 + (x1 - x0) * e : x1 - (x1 - x0) * e, y: g.ground - g.ground * 0.36 - Math.sin(p * Math.PI) * g.ground * 0.1, f: out ? 1 : -1 };
    }
    if (k === 'agility') { // hovers near the old man, and swoops to the lure on a hit
      const home = { x: g.mx + 70, y: g.ground * 0.5 }, to = G.hit > 0 && G.to ? G.to : home;
      const b = bird || home, kk = Math.min(1, dt * 9);
      return { x: b.x + (to.x - b.x) * kk, y: b.y + (to.y - b.y) * kk, f: to.x >= b.x ? 1 : -1 };
    }
    // burst: on the glove, then a dash out and back
    const gl = glove(g);
    if (G.state !== 'dash') return { x: gl.x, y: gl.y, f: 1 };
    const x1 = gl.x + (g.v.w * 0.66 - gl.x) * (0.35 + 0.65 * G.dq), d = G.d;
    const e = clamp(d < 0.45 ? Math.pow(d / 0.45, 1.6 - G.dq) : 1 - Math.pow((d - 0.45) / 0.65, 0.8), 0, 1);
    return { x: gl.x + (x1 - gl.x) * e, y: gl.y - Math.sin(e * Math.PI) * g.ground * 0.04, f: d < 0.45 ? 1 : -1 };
  }

  function lure(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#b5523b'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e6c66a'; ctx.beginPath(); ctx.ellipse(-7, -4, 5, 3, -0.5, 0, TAU); ctx.ellipse(7, -4, 5, 3, 0.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const line = (ctx, g, x, y) => { ctx.strokeStyle = 'rgba(35,49,74,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.mx + 20, g.ground - 120); ctx.lineTo(x, y); ctx.stroke(); };
  // one dot per pass, pop or start: teal sharp, mustard so-so, coral missed
  function dots(n, q, x, y) {
    for (let i = 0; i < n; i++) {
      const v = q[i], col = v === undefined ? 'rgba(255,255,255,0.6)' : v >= 0.85 ? pal.teal : v > 0 ? pal.mustard : pal.coral;
      ui.ctx.fillStyle = col; ui.ctx.beginPath(); ui.ctx.arc(x + i * 18, y, 6, 0, TAU); ui.ctx.fill();
    }
  }
  const HOW = {
    fly: 'Tap (or Space) as the bird reaches the lure, in the green.',
    stamina: 'Hold to flap harder, let go to ease off: keep its pace in the green.',
    agility: 'Tap the lure before it hides again.',
    burst: 'Tap (or Space) the moment he shouts HUP! Not before.',
  };

  RB.scenes.drill = {
    // args: { c, kind ('fly' | 'stamina' | 'agility' | 'burst'), back, backArgs }
    enter(args) {
      A = args; S = RB.game.S; t = 0; phase = 'intro'; res = null; skipped = false; msgs = []; bird = null;
      P = ST.pheno(args.c);
      const b = RB.pose.bounds(P, RB.pose.animPose(P, { x: 0, y: 0, f: 1 })); bb = { w: b.x1 - b.x0, h: -b.y0 };
      const base = RB.game.world.npcs.find((n) => n.id === 'k_mews');
      man = base && RB.npc.vacancy(S, base) === '' ? RB.npc.current(S, base) : null;
      G = start(args.kind);
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day');
      RB.audio.voice(P.voice, 'crow');
    },
    update(dt) {
      t += dt;
      for (const m of msgs) { m.life -= dt; m.y -= 28 * dt; }
      msgs = msgs.filter((m) => m.life > 0);
      if (phase === 'intro') { if (t >= INTRO) { phase = 'play'; for (const tp of input.taps) tp.used = true; } return; }
      if (phase === 'play') play(dt);
    },
    // for tests: the game's state, finishing with a given score, and skipping
    debug() { return { G: () => G, phase: () => phase, res: () => res, finish: (s) => finish(s === undefined ? 0 : s), skip: () => { skipped = true; finish(0); } }; },
    draw(ctx, dt) {
      const g = geo(), v = g.v, ground = g.ground, mx = g.mx, k = A.kind;
      // the highlands: sky, far hills, the field
      ctx.fillStyle = '#bfe3ee'; ctx.fillRect(0, 0, v.w, v.h);
      ctx.fillStyle = '#a3a590'; ctx.beginPath(); ctx.moveTo(0, ground - 90);
      for (let x = 0; x <= v.w; x += 40) ctx.lineTo(x, ground - 90 - 40 * Math.abs(Math.sin(x * 0.011 + 1)) - 20 * Math.sin(x * 0.031));
      ctx.lineTo(v.w, ground); ctx.lineTo(0, ground); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b7b9a4'; ctx.fillRect(0, ground - 6, v.w, v.h - ground + 6);
      ctx.fillStyle = '#96693f'; ctx.fillRect(v.w * 0.88 - 4, ground - 130, 8, 130); ctx.fillRect(v.w * 0.18 - 4, ground - 110, 8, 110); // the posts
      if (man) {
        const MP = RB.pheno.express(man.g), sc = Math.min(1.6, (ground * 0.32) / Math.max(1, MP.rest + MP.TD * 2));
        ctx.save(); ctx.translate(mx, ground); ctx.scale(sc, sc);
        RB.art.drawShadow(ctx, 0, 1, 30);
        RB.art.drawCreature(ctx, MP, RB.pose.animPose(MP, { x: 0, y: 0, f: 1, time: t }), { clothes: man.clothes });
        ctx.restore();
      }
      // each game's own marks: the lure, the green
      if (k === 'fly') {
        const rg = ring(g), z = onRing(rg, ZONE);
        ctx.strokeStyle = 'rgba(35,49,74,0.18)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.ellipse(rg.cx, rg.cy, rg.R, rg.R * 0.5, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(42,157,143,0.75)'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(rg.cx, rg.cy, rg.R, rg.R * 0.5, 0, (ZONE - ZONE_HW) * TAU, (ZONE + ZONE_HW) * TAU); ctx.stroke(); ctx.lineCap = 'butt';
        if (!(phase === 'play' && G.tapped && G.q[G.q.length - 1] > 0)) { line(ctx, g, z.x, z.y); lure(ctx, z.x, z.y, 1.2); } // snatched: gone till the next pass
      } else if (k === 'stamina') {
        lure(ctx, v.w * 0.88, ground - 140, 1);
      } else if (k === 'agility') {
        if (G.spot) {
          const left = clamp(1 - G.up / popTime(G.i), 0, 1);
          line(ctx, g, G.spot.x, G.spot.y); lure(ctx, G.spot.x, G.spot.y, Math.min(1, G.up / 0.12) * 1.5);
          ctx.strokeStyle = left > 0.35 ? pal.teal : pal.coral; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(G.spot.x, G.spot.y, 28, -Math.PI / 2, -Math.PI / 2 + left * TAU); ctx.stroke();
        }
      } else {
        lure(ctx, v.w * 0.66, glove(g).y, 1);
      }
      // the bird, on the wing (or waiting on the glove for the word)
      bird = birdAt(g, dt || 1 / 60);
      const flap = k === 'stamina' ? 8 + 14 * G.e : k === 'burst' && G.state !== 'dash' ? 0 : 16;
      const sc = clamp(Math.min(v.w, v.h) * 0.2 / Math.max(1, Math.max(bb.w, bb.h)), 0.4, 4);
      ctx.save(); ctx.translate(bird.x, bird.y); ctx.scale(sc, sc);
      RB.art.drawCreature(ctx, P, RB.pose.animPose(P, flap ? { x: 0, y: 0, f: bird.f, time: t, fly: 1, flapHz: flap } : { x: 0, y: 0, f: bird.f, time: t }), Object.assign(common.drawOpts(A.c), { hood: null }));
      ctx.restore();
      for (const m of msgs) ui.text(m.text, m.x, m.y, { size: 15, align: 'center', color: m.col });
      // the long flight's pace gauge, along the bottom
      if (k === 'stamina') {
        const bx = 16, bw = v.w - 32, by = v.h - 52, b = band(G.T), ok = Math.abs(G.e - b.c) <= b.hw;
        ui.rect(bx, by, bw, 16, 'rgba(35,49,74,0.35)', 8);
        ui.rect(bx + bw * (b.c - b.hw), by, bw * b.hw * 2, 16, 'rgba(42,157,143,0.85)', 6);
        ui.rect(bx + bw * G.e - 3, by - 4, 6, 24, ok ? pal.ink : pal.coral, 3);
        ui.text('ease off', bx, by - 6, { size: 10, bold: false }); ui.text('flat out', bx + bw, by - 6, { size: 10, bold: false, align: 'right' });
        if (phase !== 'intro') ui.text('In the green ' + Math.round(100 * G.inT / Math.max(0.001, G.T)) + '%', v.w / 2, by - 6, { size: 11, align: 'center' });
      }
      if (k === 'burst' && phase === 'play') {
        const gl = glove(g);
        if (G.state === 'ready') ui.text('Ready...', gl.x + 60, gl.y - 74, { size: 18 });
        else if (G.state === 'go') ui.text('HUP!', gl.x + 60, gl.y - 74, { size: 30, color: pal.coral });
      }
      // header
      const d = FD().DRILLS.find((x) => x[0] === k);
      ui.rect(0, 0, v.w, 54, pal.ink, 0);
      ui.text(d[1] + ' · ' + A.c.name, 12, 22, { size: 15, color: pal.white, maxW: v.w - 120 });
      ui.text(HOW[k], 12, 42, { size: 11, color: pal.sand, bold: false, maxW: v.w - 120 });
      if (phase !== 'done' && ui.btn(v.w - 94, 8, 84, 38, 'Skip', { size: 13, fill: pal.coral, key: 'Escape' })) { skipped = true; finish(0); }
      // how far through: the dots, or the seconds left of the flight
      if (phase !== 'done') {
        if (k === 'stamina') ui.text(Math.max(0, Math.ceil(FLIGHT - G.T)) + ' s', v.w - 16, v.h - 12, { size: 12, align: 'right' });
        else { const n = k === 'fly' ? PASSES : k === 'agility' ? POPS : STARTS; dots(n, G.q, v.w - 16 - (n - 1) * 18, v.h - 16); }
      }
      if (phase === 'intro') {
        const w = Math.min(380, v.w - 24);
        ui.rect((v.w - w) / 2, v.h / 2 - 50, w, 64, 'rgba(255,251,240,0.94)', 12);
        ui.text('Get ready', v.w / 2, v.h / 2 - 24, { size: 16, align: 'center' });
        ui.text(HOW[k], v.w / 2, v.h / 2, { size: 12, align: 'center', bold: false, maxW: w - 20 });
      }
      if (phase === 'done') {
        const FDm = FD(), f = FDm.falOf(A.c), h = FDm.huntStats(A.c), w = Math.min(360, v.w - 24), x = (v.w - w) / 2, y = Math.max(60, v.h / 2 - 84);
        ui.rect(x, y, w, 168, pal.paper, 14);
        ui.text(skipped ? 'Skipped' : ['Fair drill', 'Good drill!', 'Excellent drill!'][res.grade], x + w / 2, y + 28, { size: 17, align: 'center', color: res.grade ? pal.teal : pal.ink });
        const how = skipped ? 'The drill counts as it is: no bonus.' : 'Score ' + Math.round(res.score * 100) + '% · ' + (res.bonus > 0 ? 'bonus +' + Math.round(res.bonus * 100) + '%' : res.grade ? 'no room left for a bonus' : 'no bonus (it takes 50%)');
        ui.text(how, x + w / 2, y + 52, { size: 12, align: 'center', bold: false, maxW: w - 20 });
        ui.text(A.c.name + '\'s ' + d[1].toLowerCase() + ': +' + Math.round(f[k] * 100) + '% of ' + Math.round(FDm.FAL_MAX * 100) + '%', x + w / 2, y + 76, { size: 13, align: 'center', color: pal.teal, maxW: w - 20 });
        ui.text('Fly ' + h.fly + ' · stamina ' + h.stamina + ' · agility ' + h.agility + ' · burst ' + h.burst, x + w / 2, y + 98, { size: 12, align: 'center', bold: false, maxW: w - 20 });
        ui.text('Drills today: ' + FDm.drillsToday(S, A.c) + ' of ' + FDm.DRILLS_A_DAY, x + w / 2, y + 116, { size: 11, align: 'center', bold: false, color: pal.grey });
        if (ui.btn(x + w / 2 - 70, y + 126, 140, 32, 'OK', { key: 'Enter', size: 13 })) { RB.audio.play('click'); RB.game.go(A.back || 'site', A.backArgs || { site: 'flyfield' }); }
      }
    },
  };
})();
