// Scrawl — the Angel of the Gate, in three forms after Scripture:
//   Ophanim (Ezekiel 1:15–21; 10:12): a wheel in the middle of a wheel, their rims
//     high and dreadful and full of eyes; they went straight upon their four sides
//     and turned not as they went. Each eye is its own body, destroyed pixel by pixel.
//   Cherub (Ezekiel 1:5–14; 10:14): four faces (man, lion, ox, eagle), four wings,
//     the hands of a man under the wings, straight feet like a calf's that sparkled
//     like burnished brass; coals of fire went up and down among them and out of the
//     fire went lightning; it ran and returned as a flash of lightning.
//   Seraph (Isaiah 6:2–7): six wings, with twain he covered his face, with twain his
//     feet, with twain he did fly; he cried "Holy, holy, holy", the posts moved and
//     the house filled with smoke; a live coal taken with tongs from the altar.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M;
  const SG = () => G.SpriteGen, sd = G.SD;
  const HV = () => G.Heaven;
  const B = () => G.Bosses;

  const FORMS = (G.ANGEL = [
    { id: 'ophanim', name: 'Ophanim — Wheels within Wheels', title: 'BE NOT AFRAID', verse: 'Ezekiel 1:15–21; 10:12', hp: 1280, eyes: [10, 6] },
    { id: 'cherub', name: 'Cherub — the Living Creature', title: 'It ran and returned as the appearance of a flash of lightning', verse: 'Ezekiel 1:5–14; 10:14', hp: 2000 },
    { id: 'seraph', name: 'Seraph — the Burning One', title: 'Holy, holy, holy, is the LORD of hosts', verse: 'Isaiah 6:2–7', hp: 2600 },
  ]);
  const EYE_DEF = { id: 'ophanimEye', name: 'Eye of the Wheel', family: 'angel' };
  const ICHOR = G.rgb(255, 236, 170);
  const ramp = (h, s, l) => SG().ramp(h, s, l);
  const over = (a, b) => { for (let i = 0; i < a.length; i++) if (b[i]) a[i] = b[i]; return a; };
  const dot = (px, w, x, y, c) => G.dot(px, w, x, y, c);

  // ---------- bodies ----------
  function eyeDesign() {
    const b = SG().builder('Eye of the Wheel');
    b.add('torso', SG().eyePart(5, 0xffffc040, 0xff7a5a12));
    return b.done();
  }
  // Painters take a scale s: shapes are signed-distance fields sampled at s pixels per unit,
  // so a larger angel is painted in finer detail rather than with bigger pixels.
  function P(w, h, f, pal, o, s) {
    const W = Math.round(w * s), H = Math.round(h * s);
    return { W, H, px: G.paint(W, H, (x, y) => f(x / s, y / s) * s, pal, o) };
  }
  function dotS(px, W, x, y, c, s) { const n = Math.max(1, Math.round(s * 0.8)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) dot(px, W, Math.round(x * s) + i, Math.round(y * s) + j, c); }
  const piv = (x, y, s) => [x * s, y * s];
  function headMan(s) {
    const { W, H, px } = P(16, 16, sd.union(sd.circle(8, 8, 5.6), sd.ellipse(9, 11.5, 4, 3)), ramp(28, 0.42, 0.66), { noise: 0.05 }, s);
    const hair = G.hexPx('#5a3a20'), beard = G.hexPx('#7a5230');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / s, v = y / s, i = y * W + x;
      if (!px[i]) continue;
      if (v < 5 - (u > 10 ? 2 : 0)) px[i] = hair;
      else if (v > 11 && u < 10) px[i] = beard;
    }
    dotS(px, W, 11, 7, 0xff1a1014, s); dotS(px, W, 12, 7, 0xff3a6ad0, s); dotS(px, W, 13, 11, 0xff8a3a30, s);
    return { w: W, h: H, px, pivot: piv(7, 12, s) };
  }
  function headLion(s) {
    const a = P(20, 18, sd.circle(9, 9, 8.4), ramp(34, 0.78, 0.46), { noise: 0.35, seed: 3, noiseScale: 0.5 / s }, s);
    over(a.px, P(20, 18, sd.ellipse(13.5, 10, 4.8, 4), ramp(42, 0.62, 0.68), { noise: 0.05 }, s).px);
    dotS(a.px, a.W, 13, 8, 0xff1a1014, s); dotS(a.px, a.W, 14, 8, 0xffffc030, s); dotS(a.px, a.W, 17, 10, 0xff2a1a14, s); dotS(a.px, a.W, 16, 12, 0xff6a2a20, s);
    return { w: a.W, h: a.H, px: a.px, pivot: piv(8, 14, s) };
  }
  function headOx(s) {
    const a = P(18, 16, sd.ellipse(9, 9.5, 6, 5.3), ramp(22, 0.45, 0.36), { noise: 0.1 }, s);
    over(a.px, P(18, 16, sd.ellipse(13.5, 11.5, 3.6, 3), ramp(20, 0.3, 0.55), {}, s).px);
    over(a.px, P(18, 16, sd.union(sd.capsule(6, 5, 1.5, 0.8, 1.5, 0.6), sd.capsule(11, 4.5, 15, 0.8, 1.5, 0.6)), ramp(45, 0.25, 0.86), {}, s).px);
    dotS(a.px, a.W, 12, 8, 0xff100a0c, s); dotS(a.px, a.W, 15, 12, 0xff2a1a14, s);
    return { w: a.W, h: a.H, px: a.px, pivot: piv(7, 13, s) };
  }
  function headEagle(s) {
    const a = P(16, 15, sd.ellipse(7, 8, 5.4, 5), ramp(220, 0.08, 0.9), { noise: 0.06 }, s);
    over(a.px, P(16, 15, sd.union(sd.capsule(10.5, 7.5, 14.5, 9.5, 2, 0.6), sd.capsule(11, 9.5, 13.5, 10.5, 1, 0.5)), ramp(44, 0.9, 0.6), {}, s).px);
    dotS(a.px, a.W, 9, 6, 0xff100a0c, s); dotS(a.px, a.W, 8, 6, 0xffffc030, s);
    return { w: a.W, h: a.H, px: a.px, pivot: piv(6, 12, s) };
  }
  // A long feathered blade; pivot at one end.
  function blade(w, h, pal, ang, pivot, seed, s) {
    const f = sd.rot(sd.union(sd.ellipse(w * 0.5, h * 0.5, w * 0.48, h * 0.3), sd.ellipse(w * 0.62, h * 0.56, w * 0.34, h * 0.38)), w / 2, h / 2, ang);
    const a = P(w, h, f, pal, { noise: 0.08, seed, pattern: (x, y) => ((x + 2 * y) % Math.round(6 * s) === 0 ? -0.3 : 0) }, s);
    return { w: a.W, h: a.H, px: a.px, pivot: piv(pivot[0], pivot[1], s) };
  }
  const at = (x, y, s) => [Math.round(x * s), Math.round(y * s)];
  function cherubDesign(s) {
    s = s || 1.7;
    const b = SG().builder('Cherub');
    const t = P(26, 40, sd.union(sd.capsule(13, 7, 13, 35, 8.5, 11)), ramp(44, 0.3, 0.82), { noise: 0.05, pattern: (x, y) => (Math.abs(y / s - 21.5) < 1 ? 0.4 : 0) }, s);
    const torso = b.add('torso', { w: t.W, h: t.H, px: t.px, pivot: piv(13, 20, s) });
    const feather = ramp(44, 0.35, 0.86);
    // Their wings were stretched upward, two joined one to another; two covered their bodies.
    b.add('wing', SG().wingPart(Math.round(46 * s), Math.round(30 * s), feather, new G.RNG(7), 'feather'), torso, at(9, 8, s), 0, { wing: true });
    b.add('wing', SG().wingPart(Math.round(46 * s), Math.round(30 * s), feather, new G.RNG(8), 'feather'), torso, at(15, 8, s), 1, { wing: true });
    // The hands of a man under their wings on their four sides.
    const skin = ramp(28, 0.42, 0.64);
    for (const [ax, ly] of [[7, 0], [19, 0], [9, 1], [17, 1]]) b.add('arm', SG().limbPart(17 * s, 2.4 * s, 2 * s, skin, { hand: 2.2 * s }), torso, at(ax, 14, s), ly);
    b.add('ornament', blade(14, 30, feather, 0, [7, 2], 4, s), torso, at(9, 9, s), 0, { wing: true, cover: 'body' });
    b.add('ornament', blade(14, 30, feather, 0, [7, 2], 5, s), torso, at(16, 9, s), 1, { wing: true, cover: 'body' });
    // Four faces: a man before, a lion on the right side, an ox on the left, an eagle.
    b.add('head', headOx(s), torso, at(4, 6, s), 0, { face: 'ox' });
    b.add('head', headEagle(s), torso, at(11, -7, s), 0, { face: 'eagle' });
    b.add('head', headLion(s), torso, at(24, 10, s), 1, { face: 'lion' });
    b.add('head', headMan(s), torso, at(17, 2, s), 1, { face: 'man' });
    // Their feet were straight feet, the sole like a calf's foot, sparkling like burnished brass.
    const bronze = ramp(36, 0.75, 0.55);
    for (const [ax, ly] of [[10, 0], [16, 1]]) {
      const l = P(8, 27, sd.union(sd.capsule(4, 2, 4, 21, 2.7, 2.3), sd.ellipse(4, 23.5, 3.4, 2.4)), bronze, { noise: 0.05 }, s);
      for (let y = Math.round(21 * s); y < l.H; y++) { dot(l.px, l.W, Math.round(4 * s), y, 0xff3a2408); if ((y + ax) % 3 === 0) dot(l.px, l.W, Math.round(2 * s), y, 0xfffff0b0); }
      b.add('leg', { w: l.W, h: l.H, px: l.px, pivot: piv(4, 2, s) }, torso, at(ax, 36, s), ly, { calf: true, bend: 1 });
    }
    return b.done();
  }
  function seraphDesign(s) {
    s = s || 1.6;
    const b = SG().builder('Seraph');
    const fire = ramp(30, 0.95, 0.6);
    const t = P(22, 38, sd.union(sd.capsule(11, 6, 11, 31, 7, 9.5), sd.ellipse(11, 34, 6, 4)), fire, { noise: 0.45, seed: 9, noiseScale: 0.6 / s }, s);
    const torso = b.add('torso', { w: t.W, h: t.H, px: t.px, pivot: piv(11, 19, s) });
    const plume = ramp(42, 0.88, 0.74);
    // With twain he did fly.
    b.add('wing', SG().wingPart(Math.round(54 * s), Math.round(34 * s), plume, new G.RNG(11), 'feather'), torso, at(8, 7, s), 0, { wing: true });
    b.add('wing', SG().wingPart(Math.round(54 * s), Math.round(34 * s), plume, new G.RNG(12), 'feather'), torso, at(14, 7, s), 1, { wing: true });
    // A face too bright to see.
    const fc = P(14, 14, sd.circle(7, 7, 6), [0xffffe9a0, 0xfffff2c0, 0xfffff8dc, 0xfffffcee, 0xffffffff], { dither: 0.2 }, s);
    const head = b.add('head', { w: fc.W, h: fc.H, px: fc.px, pivot: piv(7, 11, s) }, torso, at(12, 2, s), 1);
    // With twain he covered his face...
    b.add('ornament', blade(24, 12, plume, -0.15, [2, 6], 13, s), head, at(1, 5, s), 1, { wing: true, cover: 'face', openAng: -1.5 });
    b.add('ornament', blade(24, 12, plume, 0.15, [2, 6], 14, s), head, at(1, 9, s), 1, { wing: true, cover: 'face', openAng: 1.4 });
    // ...and with twain he covered his feet.
    b.add('ornament', blade(14, 26, plume, 0.1, [7, 2], 15, s), torso, at(8, 32, s), 0, { wing: true, cover: 'feet' });
    b.add('ornament', blade(14, 26, plume, -0.1, [7, 2], 16, s), torso, at(14, 32, s), 1, { wing: true, cover: 'feet' });
    // a hand for the tongs
    b.add('arm', SG().limbPart(16 * s, 2.2 * s, 1.8 * s, fire, { hand: 2 * s }), torso, at(15, 13, s), 1);
    return b.done();
  }

  // ---------- making the forms ----------
  function body(game, design, def, x, y, hp, o) {
    const c = new G.Creature(game, design, { team: 'enemy', kind: 'guardian', x, y, float: true, noclip: !!(o && o.noclip) });
    c.boss = 7; c.bossDef = def; c.family = 'angel'; c.weak = null;
    c.blood = ICHOR; c.bloodMat = M.STEAM;
    c.mods.hpMult = hp / c.baseStats.maxHp;
    c.mods.speed = (o && o.speed) || 1;
    c.mods.dmgMult = 3.2;
    c.bonus.mana = 4000;
    c.refreshStats(true);
    c.displayName = def.name;
    c.ai = { lair: arena(), state: 'open', t: 1.2, cd: 1.5 + Math.random() * 2, touch: 0, phase: 0, tier: 10, minions: [] };
    game.creatures.push(c);
    game.emit('spawn', { who: c });
    return c;
  }
  function arena() { return { x: 40, floorY: HV().FLOOR, r: 600 }; }
  function powersFor(seed) {
    const r = new G.RNG(seed);
    return {
      gaze: G.Powers.generate(r, 'epic', { traj: 'lightning', emission: 'single', payload: 'holy' }),
      fan: G.Powers.generate(r, 'epic', { traj: 'straight', emission: 'fan', payload: 'holy' }),
      coal: G.Powers.generate(r, 'epic', { traj: 'parabola', emission: 'fan', payload: 'fire' }),
      bolt: G.Powers.generate(r, 'rare', { traj: 'lightning', emission: 'single', payload: 'lightning' }),
    };
  }

  function start(game, form) {
    const def = FORMS[form], L = arena(), p = game.player;
    const P = powersFor(((game.seed || 1) ^ (0xa9e1 + form)) >>> 0);
    const F = { i: 7, angel: true, form, def, lair: L, bodies: [], phase: 0, maxHp: 0, frac: 1, t: 0, P, rings: [], words: [] };
    const side = p.cx < L.x ? 1 : -1;
    if (form === 0) {
      F.wheel = { x: L.x + side * 160, y: L.floorY - 130, tx: null, ty: null, horiz: true, t: 0, spin: 0 };
      const per = def.hp / (def.eyes[0] + def.eyes[1]);
      def.eyes.forEach((n, ring) => {
        for (let k = 0; k < n; k++) {
          const c = body(game, eyeDesign(), Object.assign({}, EYE_DEF), F.wheel.x, F.wheel.y, per, { noclip: true });
          c.ring = ring; c.theta = (k / n) * G.TAU + ring * 0.4;
          c.ai.cd = 1.5 + Math.random() * 4;
          c.ai.touch = 0.5;
          F.bodies.push(c);
        }
      });
    } else {
      const design = form === 1 ? cherubDesign() : seraphDesign();
      const c = body(game, design, def, L.x + side * 180, L.floorY - 150, def.hp, { speed: form === 1 ? 1.1 : 1.25 });
      c.ai.face = 0;
      c.ai.cd = form === 2 ? 3.5 : 2;
      F.bodies.push(c);
      if (form === 1) F.coals = Array.from({ length: 5 }, (_, k) => ({ k, flare: 0, cd: 1.5 + k * 0.6, x: c.cx, y: c.cy }));
    }
    for (const c of F.bodies) F.maxHp += c.maxHp;
    game.bossFight = F;
    game.calm = true;
    if (game.R) { game.R.flash = 0.9; game.R.flashCol = '#fff6d8'; }
    game.emit('bossStart', { i: 7, name: def.name, title: form === 0 ? 'BE NOT AFRAID' : def.title, form, verse: def.verse });
  }
  // The current form is overcome: the next one comes, or the gate opens.
  function next(game, F) {
    for (let k = 0; k < 60; k++) game.particles.spawn(F.lastX || F.lair.x, (F.lastY || F.lair.floorY - 120) + (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 260, (Math.random() - 0.5) * 260, ICHOR, 0, 1.4, 0, G.PF.GLOW);
    game.shake(16);
    game.bossFight = null;
    if (F.form < 2) {
      game.angelForm = F.form + 1;
      start(game, F.form + 1);
      return;
    }
    game.angelForm = 3;
    game.angelSlain = true;
    if (game.R) { game.R.flash = 1.6; game.R.flashCol = '#ffffff'; }
    HV().openGate(game);
    game.emit('angelSlain', {});
  }

  // ---------- the fight, each tick after the bodies move ----------
  function ringPoint(Wh, ring, th) {
    // two rims on crossed axes, both turning: a wheel in the middle of a wheel
    const R = ring ? 58 : 86;
    let x = Math.cos(th) * R, y = Math.sin(th) * R, z = 0;
    const a = ring ? Wh.t * 0.8 + 1.2 : Wh.t * 0.55;
    const tilt = ring ? 1.25 : 0.32;
    if (ring) { const y2 = y * Math.cos(tilt) - z * Math.sin(tilt); z = y * Math.sin(tilt) + z * Math.cos(tilt); y = y2; }
    const x2 = x * Math.cos(a) + z * Math.sin(a), z2 = -x * Math.sin(a) + z * Math.cos(a);
    x = x2; z = z2;
    if (!ring) { const y2 = y * Math.cos(tilt) - z * Math.sin(tilt); z = y * Math.sin(tilt) + z * Math.cos(tilt); y = y2; }
    const k = 1 + z / 420;
    return { x: Wh.x + x * k, y: Wh.y + y * k, z };
  }
  function update(game, dt) {
    const p = game.player;
    const F = game.bossFight;
    if (F && F.angel) return fight(game, F, dt);
    if (!F && p && !p.dead && game.inHeaven && !game.angelSlain && p.cx > HV().START_X) start(game, game.angelForm || 0);
  }
  function fight(game, F, dt) {
    const p = game.player;
    for (const r of F.rings) {
      r.r += dt * 260;
      const d = Math.hypot(p.cx - r.x, p.cy - r.y);
      if (!r.hit && !p.dead && Math.abs(d - r.r) < 12) { r.hit = true; p.hurt(14 * 3.2, { x: p.cx, y: p.cy, kx: Math.sign(p.cx - r.x) * 300, ky: -200, type: 'holy', source: F.bodies[0] }); }
    }
    F.rings = F.rings.filter((r) => r.r < 300);
    for (const w of F.words) w.t -= dt;
    F.words = F.words.filter((w) => w.t > 0);
    if (F.form === 0) {
      const Wh = F.wheel, alive = F.bodies.filter((c) => !c.dead).length / F.bodies.length;
      Wh.t += dt * (1 + 1.4 * (1 - alive));
      // they went upon their four sides, and turned not when they went
      const L = F.lair, sp = 70 + 60 * (1 - alive) + 30 * F.phase;
      if (Wh.tx === null || (Math.abs(Wh.tx - Wh.x) < 2 && Math.abs(Wh.ty - Wh.y) < 2)) {
        Wh.horiz = !Wh.horiz;
        if (Wh.horiz) { Wh.tx = G.clamp(p.cx + (Math.random() - 0.5) * 260, L.x - L.r + 120, L.x + L.r - 140); Wh.ty = Wh.y; }
        else { Wh.tx = Wh.x; Wh.ty = L.floorY - 105 - Math.random() * 80; }
      }
      Wh.x += G.clamp(Wh.tx - Wh.x, -sp * dt, sp * dt);
      Wh.y += G.clamp(Wh.ty - Wh.y, -sp * dt, sp * dt);
    }
    if (F.form === 1 && F.coals) {
      const c = F.bodies[0];
      for (const q of F.coals) {
        // the fire went up and down among the living creatures, and out of it went lightning
        const t = F.t * 1.3 + q.k * 1.26;
        q.x = c.cx + Math.cos(t) * (40 + 8 * Math.sin(t * 0.7)); q.y = c.cy - 6 + Math.sin(F.t * 2.2 + q.k * 2.1) * 38;
        q.cd -= dt * (1 + 0.4 * F.phase);
        if (q.cd < 0.45 && q.flare <= 0) q.flare = 0.45;
        if (q.flare > 0) { q.flare -= dt; if (q.flare <= 0 && !c.dead && !p.dead) { q.cd = 3 + Math.random() * 2.5; G.Powers.bolt(game, c, F.P.bolt, q.x, q.y, Math.atan2(p.cy - q.y, p.cx - q.x), 1); } }
      }
    }
    if (F.form === 2) {
      const c = F.bodies[0];
      if (c && !c.dead) {
        const open = F.phase >= 2;
        for (const q of c.rig.parts) if (q.def.cover === 'face') q.open = G.approach(q.open || 0, open ? 1 : 0, dt * 1.6);
        if (open && !F.unveiled) {
          F.unveiled = true;
          if (game.R) { game.R.flash = 1.2; game.R.flashCol = '#ffffff'; }
          game.emit('bossMove', { who: c, text: 'The Seraph uncovers its face' });
        }
        for (let k = 0; k < 3; k++) game.particles.spawn(c.cx + (Math.random() - 0.5) * c.bw, c.cy + (Math.random() - 0.3) * 40, (Math.random() - 0.5) * 30, -40 - Math.random() * 60, Math.random() < 0.5 ? G.rgb(255, 150, 50) : G.rgb(255, 220, 120), 0, 0.6, -0.4, G.PF.GLOW);
      }
    }
  }

  // ---------- minds ----------
  const U = () => B().util;
  const AI = {
    ophanimEye(game, c, dt, A, tg) {
      const F = game.bossFight;
      if (!F || !F.wheel) return;
      const q = ringPoint(F.wheel, c.ring, c.theta + F.wheel.t * (c.ring ? -0.9 : 0.6));
      c.x += q.x - c.cx; c.y += q.y - c.cy; c.vx = c.vy = 0;
      const front = q.z > -8;
      c.alpha = front ? 1 : 0.38;
      c.depth = q.z;
      if (!front) c.invuln = Math.max(c.invuln, 0.05); // the far side of the rim is out of reach
      A.touch = Math.max(A.touch, 0.2);
      if (A.charge > 0) {
        A.charge -= dt;
        if (A.charge <= 0) { A.cd = 3.6 + Math.random() * 3.5 - F.phase * 0.7; G.Powers.bolt(game, c, F.P.gaze, c.cx, c.cy, Math.atan2(tg.cy - c.cy, tg.cx - c.cx), 0.55); }
      } else if (A.cd <= 0 && front) {
        const charging = F.bodies.filter((b) => !b.dead && b.ai.charge > 0).length;
        if (charging < 2 + F.phase) A.charge = 0.7; else A.cd = 0.5;
      }
    },
    cherub(game, c, dt, A, tg) {
      const F = game.bossFight, L = A.lair, ph = A.phase, u = U();
      const FACES = ['man', 'lion', 'ox', 'eagle'];
      if (A.state === 'open' || A.state === 'hover') {
        A.state = 'hover';
        const side = tg.cx < L.x ? 1 : -1;
        u.steer(c, tg.cx + side * 120, L.floorY - 120 + Math.sin(F.t * 1.7) * 30, 0.9);
        if (A.cd <= 0) {
          A.n = (A.n || 0) + 1;
          if (A.n % 3 === 0) { A.state = 'dart'; A.t = 0.5; A.home = { x: c.cx, y: c.cy }; A.dest = { x: G.clamp(tg.cx + Math.sign(tg.cx - c.cx) * 110, L.x - L.r + 40, L.x + L.r - 60), y: tg.cy - 10 }; }
          else { A.face = (A.face + 1) % 4; A.state = FACES[A.face]; A.t = 0.8; A.fired = false; announce(game, c, A.state); }
        }
        return;
      }
      const done = (cd) => { A.state = 'hover'; A.cd = cd - 0.35 * ph; };
      if (A.state === 'man') {
        if (!A.fired && A.t < 0.4) { A.fired = true; u.castAt(game, c, F.P.fan, tg.cx, tg.cy); }
        if (A.t <= 0) done(1.6);
      } else if (A.state === 'lion') {
        if (A.t > 0.2) u.warn(game, c.cx, c.cy, G.rgb(255, 200, 90));
        if (!A.fired && A.t <= 0.2) {
          A.fired = true; game.shake(10);
          F.rings.push({ x: c.cx, y: c.cy, r: 10, hit: Math.hypot(tg.cx - c.cx, tg.cy - c.cy) > 190 });
        }
        if (A.t <= 0) done(1.8);
      } else if (A.state === 'ox') {
        if (!A.fired) { u.steer(c, tg.cx, L.floorY - 150, 1); if (A.t <= 0.2) { A.fired = true; A.slam = true; c.vy = 520; } }
        else if (A.slam) {
          c.input.my = 1;
          if (c.feet >= HV().floorAt(c.cx) - 4 || A.t < -1.2) {
            A.slam = false; game.shake(12);
            for (let k = 0; k < 30; k++) game.particles.spawn(c.cx + (Math.random() - 0.5) * 40, c.feet, (Math.random() - 0.5) * 220, -Math.random() * 160, G.rgb(240, 236, 255), 0, 0.8, 0.6, 0);
            if (tg.grounded && Math.abs(tg.cx - c.cx) < 220) tg.hurt(16 * c.mods.dmgMult, { x: tg.cx, y: tg.feet, kx: Math.sign(tg.cx - c.cx) * 200, ky: -320, type: 'physical', source: c });
            A.t = 0.5;
          }
        } else if (A.t <= 0) done(1.6);
      } else if (A.state === 'eagle') {
        if (!A.fired) { u.steer(c, tg.cx - c.f * 60, L.floorY - 300, 1); if (A.t <= 0) { A.fired = true; A.t = 0.9; const a = Math.atan2(tg.cy - c.cy, tg.cx - c.cx); c.vx = Math.cos(a) * 520; c.vy = Math.sin(a) * 520; } }
        else { c.input.mx = Math.sign(c.vx); c.input.my = Math.sign(c.vy); if (A.t <= 0) done(1.5); }
      } else if (A.state === 'dart') {
        // it ran and returned as the appearance of a flash of lightning
        if (A.t <= 0.35 && !A.gone) {
          A.gone = true;
          strike(game, c, A.home, A.dest, tg);
          c.x += A.dest.x - c.cx; c.y += A.dest.y - c.cy; c.vx = c.vy = 0;
        }
        if (A.t <= 0 && A.gone) {
          A.gone = false;
          strike(game, c, A.dest, A.home, tg);
          c.x += A.home.x - c.cx; c.y += A.home.y - c.cy; c.vx = c.vy = 0;
          done(1.4);
        } else if (A.t > 0.35) u.warn(game, c.cx, c.cy, G.rgb(255, 250, 210));
      }
    },
    seraph(game, c, dt, A, tg) {
      const F = game.bossFight, L = A.lair, ph = A.phase, u = U();
      if (A.state === 'open' || A.state === 'hover') {
        A.state = 'hover';
        u.steer(c, tg.cx + (tg.cx < L.x ? 1 : -1) * 130, L.floorY - 150 + Math.sin(F.t * 1.3) * 40, 0.9);
        if (A.cd <= 0) {
          A.n = (A.n || 0) + 1;
          const plan = ph >= 2 ? ['cry', 'gaze', 'coal', 'gaze', 'swoop'] : ['cry', 'coal', 'swoop', 'coal'];
          A.state = plan[(A.n - 1) % plan.length]; A.t = 3; A.k = 0; A.fired = false;
        }
        return;
      }
      const done = (cd) => { A.state = 'hover'; A.cd = cd - 0.4 * ph; A.tongs = false; };
      if (A.state === 'cry') {
        // Holy, holy, holy: and the posts of the door moved at the voice, and the house was filled with smoke
        u.steer(c, c.cx, L.floorY - 170, 0.5);
        const at = [2.6, 1.9, 1.2];
        if (A.k < 3 && A.t <= at[A.k]) {
          F.words.push({ text: 'HOLY', t: 2.2, k: A.k });
          F.rings.push({ x: c.cx, y: c.cy, r: 10, hit: false });
          game.shake(9);
          game.emit('holy', { k: A.k });
          A.k++;
          if (A.k === 3) smoke(game, L);
        }
        if (A.t <= 0.4) done(2);
      } else if (A.state === 'coal') {
        // a live coal, taken with the tongs from off the altar
        const ax = HV().BRAZEN_X, ay = HV().floorAt(ax) - 34;
        if (!A.tongs) { u.steer(c, ax, ay, 1.1); if (Math.hypot(c.cx - ax, c.cy - ay) < 26) { A.tongs = true; A.t = 1.2; } if (A.t <= 0) A.tongs = true; }
        else {
          u.steer(c, tg.cx - Math.sign(tg.cx - c.cx) * 140, L.floorY - 200, 0.8);
          if (A.t <= 0.6 && !A.fired) { A.fired = true; u.castAt(game, c, F.P.coal, tg.cx, tg.cy - 20); }
          if (A.t <= 0) done(1.6);
        }
      } else if (A.state === 'swoop') {
        if (!A.fired) { u.steer(c, tg.cx - Math.sign(tg.cx - c.cx || 1) * 160, tg.cy - 60, 1); if (A.t <= 2) { A.fired = true; const a = Math.atan2(tg.cy - c.cy, tg.cx - c.cx); c.vx = Math.cos(a) * 480; c.vy = Math.sin(a) * 480; } }
        else { c.input.mx = Math.sign(c.vx); c.input.my = Math.sign(c.vy); if (Math.random() < 0.6) game.particles.spawn(c.cx, c.cy, 0, 0, G.rgb(255, 140, 40), M.FIRE, 0.5, 0.3, G.PF.COLLIDE); if (A.t <= 1.2) done(1.4); }
      } else if (A.state === 'gaze') {
        u.steer(c, c.cx, L.floorY - 160, 0.4);
        if (A.t > 2.2) u.warn(game, c.cx, c.cy - 20, G.rgb(255, 255, 230));
        else if (!A.fired) { A.fired = true; const h = c.rig.parts.find((q) => q.type === 'head'); const o = h ? h.segs[0] : { wx: c.cx, wy: c.cy }; for (const da of [-0.12, 0, 0.12]) G.Powers.bolt(game, c, F.P.gaze, o.wx, o.wy, Math.atan2(tg.cy - o.wy, tg.cx - o.wx) + da, 0.8); }
        if (A.t <= 1.4) done(1.4);
      }
    },
  };
  // A flash of lightning between two points that hurts whoever stands in its way.
  function strike(game, c, a, b, tg) {
    game.bolts.push({ pts: G.Powers.jagged(a.x, a.y, b.x, b.y, 0.35, null), life: 0.3, col: '#fff6d0' });
    const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
    const t = G.clamp(((tg.cx - a.x) * vx + (tg.cy - a.y) * vy) / L2, 0, 1);
    if (!tg.dead && Math.hypot(tg.cx - (a.x + vx * t), tg.cy - (a.y + vy * t)) < 22) tg.hurt(12 * c.mods.dmgMult, { x: tg.cx, y: tg.cy, kx: Math.sign(vx) * 260, ky: -180, type: 'lightning', source: c });
    game.shake(6);
  }
  function smoke(game, L) {
    const w = game.world;
    for (let k = 0; k < 220; k++) {
      const x = Math.round(L.x + (Math.random() - 0.5) * L.r * 1.8), y = Math.round(L.floorY - 40 - Math.random() * 300);
      if (w.get(x, y) === M.AIR) w.set(x, y, M.SMOKE);
    }
  }
  const SAID = { man: 'The face of a man turns toward you', lion: 'The face of a lion roars', ox: 'The face of an ox lowers its brow', eagle: 'The face of an eagle rises' };
  function announce(game, c, face) {
    const F = game.bossFight;
    F.said = F.said || {};
    if (F.said[face]) return;
    F.said[face] = true;
    game.emit('bossMove', { who: c, text: SAID[face] });
  }

  // ---------- drawing ----------
  function draw(ctx, game, camX, camY, light, time) {
    const F = game.bossFight;
    if (!F || !F.angel) return;
    if (F.form === 0) {
      const Wh = F.wheel;
      // rims the colour of beryl, high and dreadful
      for (let ring = 0; ring < 2; ring++) {
        for (let k = 0; k < 300; k++) {
          const q = ringPoint(Wh, ring, (k / 300) * G.TAU);
          const front = q.z > 0;
          ctx.fillStyle = front ? (k % 13 === 0 ? '#fffbe0' : ring ? '#b9cf6a' : '#a8c25a') : ring ? '#6d7a3e' : '#5f6d36';
          const s = front ? 3 : 1;
          ctx.fillRect(Math.round(q.x - camX), Math.round(q.y - camY), s, s);
        }
      }
      const hx = Math.round(Wh.x - camX), hy = Math.round(Wh.y - camY);
      ctx.fillStyle = '#ffe9a0'; ctx.fillRect(hx - 2, hy - 2, 5, 5);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 1, hy - 1, 3, 3);
      if (light) { light.addPoint(hx, hy, G.rgb(255, 240, 190), 2.5); light.addRadial(hx, hy, 110, G.rgb(240, 250, 200), 0.45); }
      const tg = game.player;
      for (const c of F.bodies) {
        if (c.dead || !(c.ai.charge > 0)) continue;
        ctx.fillStyle = '#fff6c0';
        const n = 40, f = 1 - c.ai.charge / 0.7;
        for (let i = 0; i < n * f; i += 2) ctx.fillRect(Math.round(c.cx + (tg.cx - c.cx) * (i / n) - camX), Math.round(c.cy + (tg.cy - c.cy) * (i / n) - camY), 1, 1);
        if (light) light.addPoint(c.cx - camX, c.cy - camY, G.rgb(255, 230, 150), 1.5);
      }
    } else if (F.form === 1 && F.coals) {
      for (const q of F.coals) {
        const x = Math.round(q.x - camX), y = Math.round(q.y - camY);
        const hot = q.flare > 0;
        ctx.fillStyle = hot ? '#ffffff' : '#ff8a2a'; ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = hot ? '#fff2a0' : '#ffd060'; ctx.fillRect(x, y, 1, 1);
        if (light) light.addPoint(x, y, G.rgb(255, 150, 60), hot ? 2.4 : 1.1);
      }
      const c = F.bodies[0];
      if (c && !c.dead && light) {
        // the feet sparkle like burnished brass
        light.addRadial(c.cx - camX, c.feet - camY, 34, G.rgb(255, 200, 120), 0.4);
      }
    } else if (F.form === 2) {
      const c = F.bodies[0];
      if (c && !c.dead) {
        if (light) { light.addRadial(c.cx - camX, c.cy - camY, 150, G.rgb(255, 170, 90), 0.55); light.addPoint(c.cx - camX, c.cy - camY, G.rgb(255, 180, 90), 3); }
        if (c.ai.tongs) {
          const arm = c.rig.parts.find((q) => q.type === 'arm' && q.hand);
          if (arm && arm.hand) {
            const x = Math.round(arm.hand.x - camX), y = Math.round(arm.hand.y - camY);
            ctx.fillStyle = '#8a7a6a'; ctx.fillRect(x, y, 1, 4); ctx.fillRect(x + 2, y, 1, 4);
            ctx.fillStyle = Math.sin(time * 20) > 0 ? '#ffffff' : '#ff9a30'; ctx.fillRect(x, y + 4, 3, 2);
            if (light) light.addPoint(x + 1, y + 5, G.rgb(255, 160, 60), 2);
          }
        }
        if (F.phase >= 2 && light) light.addRadial(c.cx - camX, c.cy - 30 - camY, 120, G.rgb(255, 255, 235), 0.6);
      }
    }
    for (const r of F.rings) {
      ctx.fillStyle = '#fff4c8';
      const n = Math.max(24, Math.round(r.r * 0.8));
      for (let k = 0; k < n; k++) { const a = (k / n) * G.TAU; ctx.fillRect(Math.round(r.x + Math.cos(a) * r.r - camX), Math.round(r.y + Math.sin(a) * r.r - camY), 1, 1); }
    }
  }
  // Screen-space words: the cry of the seraph.
  function hud(ctx, game, W, H, s) {
    const F = game.bossFight;
    if (!F || !F.angel || !F.words.length) return;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const w of F.words) {
      const a = Math.min(1, w.t / 0.6);
      ctx.globalAlpha = a;
      ctx.font = `${Math.round((44 + w.k * 10) * s)}px Georgia, serif`;
      ctx.shadowColor = '#ff9a30'; ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff6d8';
      ctx.fillText(w.text, W / 2, H * 0.44 + w.k * 54 * s);
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.textAlign = 'left';
  }

  // The Codex portrait of the Ophanim: the two crossed rims and their eyes, n×n pixels.
  function portrait(n, t) {
    const px = new Uint32Array(n * n), k = (n * 0.46) / 86, Wh = { x: 0, y: 0, t: t === undefined ? 1.4 : t };
    const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < n && y < n) px[y * n + x] = c; };
    const col = (h) => G.hex32(h) >>> 0;
    const back = [col('#5f6d36'), col('#6d7a3e')], front = [col('#a8c25a'), col('#b9cf6a')];
    const at = (ring, th) => { const q = ringPoint(Wh, ring, th); return { x: n / 2 + q.x * k, y: n / 2 + q.y * k, z: q.z }; };
    for (const pass of [0, 1]) for (const ring of [0, 1]) for (let th = 0; th < G.TAU; th += 0.01) {
      const q = at(ring, th);
      if ((q.z > 0) === !!pass) { put(q.x, q.y, (pass ? front : back)[ring]); if (pass) put(q.x + 0.5, q.y + 0.5, (pass ? front : back)[ring]); }
    }
    const W = 0xffffffff, iris = col('#c08a20'), dark = col('#1a1208');
    FORMS[0].eyes.forEach((m, ring) => {
      for (let i = 0; i < m; i++) {
        const q = at(ring, (i / m) * G.TAU);
        if (q.z < -20) continue;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(q.x + dx, q.y + dy, W);
        put(q.x, q.y, q.z > 0 ? iris : dark);
      }
    });
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(n / 2 + dx, n / 2 + dy, col('#ffe9a0'));
    return px;
  }

  G.Angel = { FORMS, portrait, start, next, update, draw, hud, cherubDesign, seraphDesign, ringPoint };
  // register the angel's minds with the guardians' framework
  G.Angel.register = function () { if (G.Bosses && G.Bosses.AI) Object.assign(G.Bosses.AI, AI); };
  G.Angel.register();
})();
