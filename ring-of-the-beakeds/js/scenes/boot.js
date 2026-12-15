// scenes/boot.js — the loading screen, the first thing when the game opens. It fetches every music
// track (RB.audio.preloadMusic), so nothing has to be downloaded in the middle of a game, and keeps
// you busy while it does:
//  - a nest of eggs, one per track, each hatching as its track comes in (the chicks join the yard);
//  - the sun rising as the tracks come in, and a rooster who crows when it is up;
//  - the rooster eats any corn you throw (tap the yard), crows if you tap him, and keeps count;
//  - a card of tips about the game, some useful and some less so (tap it for the next one).
// When everything is in, a button takes you to the title. A slow connection can skip ahead: the
// tracks still to come are fetched later, when they are wanted.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, TAU, clamp, lerp } = RB.core;
  const ui = RB.ui, pal = RB.pal;
  const HEAVY = '"Arial Black", "Arial Bold", Impact, "Helvetica Neue", system-ui, sans-serif';

  const TIPS = [
    'Trust is built, not bought: train together, fight together, hunt together. Worms only go so far.',
    'A hooded falcon will not fly, but gets its wind back fast. Take the hood off with the button above the glove.',
    'Little falcons fly fastest; big eagles last longest. Only a Haast\'s eagle takes a Titanweight.',
    'Only the three birds in the truck\'s hawk box hunt. The rest wait in the house, in four cages.',
    'Three drills a day at the Flying Field, and each is a game: play it well and the bird learns twice as much.',
    'Owls hunt best in the dark. Falcons would rather you went out by day.',
    'A falcon brings back birds its own weight or lighter. One class heavier, it pins them down: drive over quickly.',
    'No shovels at the Bone Quarry. Brush gently, or what lies under the dust cracks.',
    'Mysterious bones are not fossils. The Lab can tell you who they were, and bring them back.',
    'Nobody fights with a pelican. The Fishing Ranch pays for every fish it brings up.',
    'The fishing race goes to the first bird with five fish. Penguins do not mind the cold water.',
    'A bird that loses comes home wounded, and only the vet can heal that. Wounds do not heal on their own.',
    'Every bout wears a bird out for the day. A tonic perks it right back up.',
    'Toughness can be trained at the dummy. Thicker skin, longer fights.',
    'Steel spurs make kicks hit a fifth harder. Your rooster will act as if he earned them.',
    'The lucky scarf starts every bout in high spirits. It is just a scarf. Do not tell him.',
    '"Sic \'em!" sends your bird in, "Back off!" pulls it out of trouble. Shouting louder does not help. We checked.',
    'A frightened bird may run for it. A whistle from its corner can bring its nerve back.',
    'Grain toss: the first bird to the grain gets its wind back. Lunch is a strategy.',
    'Lights out: big eyes and a steady head still find their mark in the dark.',
    'Wind tunnel: light birds get blown about. Heavy birds get smug.',
    'Mud pit: slow going in the middle, and very easy to land on your bottom.',
    'Birds over 250 kg fight as Colossals. Please do not ask how they got to 250 kg.',
    'Lose a bout with less than $15 in your pocket and it is off to muck out the stalls.',
    'Win enough bouts at an arena and its boss will agree to see you.',
    'Six save slots, and each one can be exported as a .rotb file: carry your champion to another phone.',
    'Chili fires a bird up for its next bout. It also does things to its breath.',
    'Every win makes your bird like you a bit more, and a bird that likes you listens.',
    'Kicks reach farther than pecks. Long legs, long reach.',
    'Feed your birds every day. A hungry rooster dreams of corn, not glory.',
    'Changed your mind about a bird in the BFC truck? Tap the truck and take it back out.',
    'Guts keep a bird in the fight, fury makes it start one, and wits pick the moment.',
    'Gamecocks are born for the pit. Ordinary chickens are born for... ambition.',
    'A rooster\'s crow can be louder than a jackhammer. He knows. He does not care.',
    'Chickens are among the closest living relatives of T. rex. Treat them with respect.',
    'Chickens can tell more than a hundred faces apart. Yours is on the list.',
    'No roosters were harmed in the making of this loading screen. Several were mildly offended.',
    'You cannot pet a bird through the screen. We have had complaints.',
    'Throw some corn at the rooster down there. He has been waiting all day.',
    'Staring at an egg does not make it hatch faster. (We are loading them as fast as we can.)',
    'The music is loading, the rooster is warming up, and you are reading tips. Everyone has a job.',
    'Back in 1945 a rooster called Mike lived 18 months without his head. Your birds would rather keep theirs.',
    'Rule one of the pit: never let them see you cluck.',
  ];
  const MOODS = ['Warming up the band', 'Tuning the cowbell', 'Polishing the spurs', 'Raking the sand', 'Counting the eggs (again)', 'Bribing the referee', 'Teaching the drummer to cluck', 'Fluffing the feathers'];
  const EGG_COLS = [['#f4e9d6', '#c9ad80'], ['#e9c79a', '#a87a45'], ['#f6efe4', '#b9b0a0'], ['#d9e4cf', '#8ea47a'], ['#f0d8c2', '#b98a62']];

  let t, rng, eggs, prog, done, tuned, cock, chicks, grains, eaten, tips, tipI, tipT, mood, crowedUp, err, lay = null;
  let sizeH = 1;

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // The tips come in a new random order every time the game opens, the ones not read yet first; once
  // every tip has been read, it starts over.
  const tipKey = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  const SV = () => (RB.save && RB.save.seenTips ? RB.save : null);
  function orderTips(list) {
    const seen = new Set(SV() ? SV().seenTips() : []);
    let fresh = list.filter((s) => !seen.has(tipKey(s)));
    if (!fresh.length) { fresh = list.slice(); if (SV()) SV().setSeenTips([]); }
    return shuffle(fresh).concat(shuffle(list.filter((s) => !fresh.includes(s))));
  }
  function showTip(i) {
    tipI = i % tips.length; tipT = 0;
    if (!SV()) return;
    const k = tipKey(tips[tipI]), a = SV().seenTips();
    if (!a.includes(k)) { a.push(k); SV().setSeenTips(a); }
  }
  const pretty = (n) => (n || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

  function onProgress(st) {
    prog = st;
    const hatched = st.done - st.failed;
    let h = 0, d = 0;
    for (const e of eggs) {
      if (h < hatched && e.state === 'egg') { e.state = 'crack'; e.t = 0; }
      if (e.state !== 'egg' && e.state !== 'dud') h++;
    }
    for (let i = eggs.length - 1; i >= 0 && d < st.failed; i--) if (eggs[i].state === 'egg') { eggs[i].state = 'dud'; d++; } else if (eggs[i].state === 'dud') d++;
  }
  function crow(say) { cock.crow = t; cock.say = say || 'COCK-A-DOODLE-DOO!'; RB.audio.voice(cock.P.voice, 'crow'); }

  RB.scenes.boot = {
    enter() {
      t = 0; rng = new Rng((Date.now() ^ 0x5eed) >>> 0);
      const names = RB.audio.musicTracks ? RB.audio.musicTracks() : [];
      eggs = names.map((name, i) => ({ name, state: 'egg', t: 0, wob: rng.range(0, TAU), col: EGG_COLS[i % EGG_COLS.length] }));
      prog = { frac: 0, done: 0, total: names.length, bytes: 0, failed: 0, name: '' };
      done = !names.length || !RB.audio.preloadMusic; tuned = false; crowedUp = false; err = false;
      const P = RB.pheno.express(RB.species.make('gamecock', rng, { sex: 'M', sport: 0.05 }));
      const b = RB.pose.bounds(P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0, speed: 0 }));
      sizeH = Math.max(1, -b.y0);
      cock = { P, name: rng.pick(RB.state.BIRD_NAMES), x: 0.62, f: -1, ph: 0, sp: 0, peck: -9, crow: -9, goal: null, rest: 1.5 };
      chicks = []; grains = []; eaten = { cock: 0, chicks: 0 }; lay = null;
      tips = orderTips(TIPS); showTip(0); mood = rng.int(0, MOODS.length - 1);
      if (!done) RB.audio.preloadMusic(onProgress).then((st) => { onProgress(st); done = true; }, () => { done = true; err = true; });
    },
    update(dt) {
      t += dt; tipT += dt;
      if (tipT > 7) showTip(tipI + 1);
      if (!tuned && (done || RB.audio.musicPreloaded('title'))) { tuned = true; RB.audio.setTune('title'); }
      if (done && !crowedUp && t > 0.6) { crowedUp = true; crow('COCK-A-DOODLE-DOO! The music is ready!'); }
      for (const e of eggs) {
        e.t += dt;
        if (e.state === 'crack' && e.t > 0.45) { e.state = 'open'; e.t = 0; e.chick = true; RB.audio.play('hatch'); chicks.push({ egg: e, x: null, y: 0, vx: 0, f: rng.chance(0.5) ? 1 : -1, hop: 0, rest: rng.range(0.2, 1), goal: null, peck: -9, peep: -9 }); }
      }
      // grains fall, then lie on the ground until someone eats them
      for (const g of grains) { if (!g.down) { g.vy += 900 * dt; g.x += g.vx * dt; g.y += g.vy * dt; if (g.y >= g.land) { g.y = g.land; g.down = true; } } }
      if (lay) { think(dt); chicksThink(dt); }
      grains = grains.filter((g) => !g.gone);
    },
    draw(ctx) {
      const v = ui.view, wide = v.w > v.h * 1.15, k = wide ? clamp(v.h / 400, 0.8, 1.5) : clamp(v.w / 400, 0.8, 1.4);
      const frac = done ? 1 : prog.frac;
      const gy = wide ? v.h * 0.58 : v.h * 0.46, yardY = wide ? gy + 36 * k : gy + Math.min(150, (v.h - gy) * 0.3) * k;
      // the sky goes from night to morning as the music comes in
      const mix = (a, b, f) => { const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16)), pb = b.match(/\w\w/g).map((h) => parseInt(h, 16)); return 'rgb(' + pa.map((c, i) => Math.round(lerp(c, pb[i], f))).join(',') + ')'; };
      const top = frac < 0.5 ? mix('1b2340', 'e9876a', frac * 2) : mix('e9876a', '8fd0e0', frac * 2 - 1);
      const low = frac < 0.5 ? mix('3a3560', 'f7c98b', frac * 2) : mix('f7c98b', 'e6f3df', frac * 2 - 1);
      const sky = ctx.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, top); sky.addColorStop(1, low);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, v.w, gy + 2);
      if (frac < 0.6) { ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * (1 - frac / 0.6)) + ')'; const sr = new Rng(5); for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc(sr.next() * v.w, sr.next() * gy * 0.7, sr.range(0.6, 1.6), 0, TAU); ctx.fill(); } }
      const sunX = wide ? v.w * 0.5 : v.w * 0.72, sunY = lerp(gy + 40, gy * 0.32, Math.sqrt(frac));
      const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 110 * k); glow.addColorStop(0, 'rgba(255,230,150,0.55)'); glow.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = glow; ctx.fillRect(sunX - 110 * k, sunY - 110 * k, 220 * k, 220 * k);
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(sunX, sunY, 26 * k, 0, TAU); ctx.fill();
      // hills, the fence, the yard
      ctx.fillStyle = frac < 0.5 ? mix('2c3a45', '7fa86a', frac * 2) : mix('7fa86a', 'a9cf7c', frac * 2 - 1);
      ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= v.w; x += 20) ctx.lineTo(x, gy - 22 - Math.sin(x * 0.012 + 1) * 14 - Math.sin(x * 0.031) * 5); ctx.lineTo(v.w, gy + 2); ctx.lineTo(0, gy + 2); ctx.closePath(); ctx.fill();
      const dirt = ctx.createLinearGradient(0, gy, 0, v.h); dirt.addColorStop(0, frac < 0.5 ? mix('5a4a3a', 'c9a56b', frac * 2) : '#d6b67e'); dirt.addColorStop(1, '#a07a48');
      ctx.fillStyle = dirt; ctx.fillRect(0, gy, v.w, v.h - gy);
      ctx.fillStyle = 'rgba(233,220,192,0.9)';
      for (let x = 8; x < v.w; x += 36) ctx.fillRect(x, gy - 26 * k, 5 * k, 30 * k);
      ctx.fillRect(0, gy - 20 * k, v.w, 4 * k); ctx.fillRect(0, gy - 9 * k, v.w, 4 * k);

      // the nest
      const nx = wide ? v.w * 0.17 : v.w * 0.2, ny = yardY + 4 * k, er = 8.5 * k, per = Math.ceil(eggs.length / 2), nw = per * er * 1.75 + 24 * k;
      ctx.fillStyle = '#b88a3c'; ctx.beginPath(); ctx.ellipse(nx, ny + 6 * k, nw / 2 + 6 * k, 15 * k, 0, 0, TAU); ctx.fill();
      eggs.forEach((e, i) => {
        const row = i < per ? 0 : 1, col = row ? i - per : i, ex = nx - (per - 1) * er * 0.875 + col * er * 1.75 + (row ? er * 0.875 : 0), ey = ny - (row ? -2 * k : 10 * k);
        e.ex = ex; e.ey = ey;
        if (e.state === 'egg' || e.state === 'crack' || e.state === 'dud') {
          const wob = e.state === 'crack' ? Math.sin(e.t * 50) * 0.25 : Math.sin(t * 2 + e.wob) * 0.04;
          ctx.save(); ctx.translate(ex, ey); ctx.rotate(wob);
          RB.art.drawEgg(ctx, 0, 0, er, e.state === 'dud' ? '#b9b3a8' : e.col[0], e.col[1], i * 13 + 1);
          if (e.state === 'crack') { ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-er * 0.7, 0); for (let j = 1; j <= 6; j++) ctx.lineTo(-er * 0.7 + j * er * 0.23, j % 2 ? -er * 0.2 : er * 0.15); ctx.stroke(); }
          ctx.restore();
        } else { // two halves of shell left in the nest
          ctx.fillStyle = e.col[0];
          ctx.beginPath(); ctx.ellipse(ex - er * 0.45, ey + er * 0.4, er * 0.55, er * 0.5, -0.5, 0, Math.PI); ctx.fill();
          ctx.beginPath(); ctx.ellipse(ex + er * 0.45, ey + er * 0.45, er * 0.55, er * 0.5, 0.4, 0, Math.PI); ctx.fill();
        }
      });
      ctx.fillStyle = '#9c7230'; ctx.beginPath(); ctx.ellipse(nx, ny + 10 * k, nw / 2 + 6 * k, 9 * k, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 1.4;
      for (let j = 0; j < 9; j++) { const a = j / 8; ctx.beginPath(); ctx.moveTo(nx - nw / 2 + a * nw - 8 * k, ny + 8 * k + (j % 3) * 2); ctx.lineTo(nx - nw / 2 + a * nw + 10 * k, ny + 12 * k - (j % 2) * 4); ctx.stroke(); }

      // grains on the ground
      ctx.fillStyle = '#f2c14e';
      for (const g of grains) { ctx.beginPath(); ctx.ellipse(g.x, g.y, 2.6 * k, 1.8 * k, g.r, 0, TAU); ctx.fill(); }

      // the rooster
      const x0 = wide ? v.w * 0.32 : v.w * 0.12, x1 = wide ? v.w * 0.92 : v.w * 0.92, rh = (wide ? 84 : 92) * k, sc = rh / sizeH, P = cock.P;
      const cx = lerp(x0, x1, cock.x), peckK = clamp(Math.sin(clamp((t - cock.peck) / 0.32, 0, 1) * Math.PI), 0, 1);
      const crowK = t - cock.crow < 1.3 ? Math.sin(clamp((t - cock.crow) / 1.3, 0, 1) * Math.PI) : 0;
      const pose = RB.pose.animPose(P, { x: 0, y: 0, f: cock.f, phase: cock.ph, speed: cock.sp, time: t, nod: peckK * 1.3, lean: peckK * 0.35 - crowK * 0.3, headTurn: peckK * 0.9 - crowK * 0.5 });
      if (crowK > 0) { pose.beakOpen = crowK; pose.wing = Math.max(pose.wing, crowK); }
      ctx.save(); ctx.translate(cx, yardY); ctx.scale(sc, sc);
      RB.art.drawShadow(ctx, 0, 0, P.TL * 0.6);
      RB.art.drawCreature(ctx, P, pose, {});
      ctx.restore();
      const hn = pose.neck.length, beakX = cx + (pose.neck[hn - 2] + cock.f * (P.HR + P.BL * 0.6)) * sc;
      lay = { k, cx, beakX, sc, x0, x1, yardY, nx };

      // the chicks
      for (const c of chicks) {
        if (c.x === null) { c.x = c.egg.ex; c.y = c.egg.ey; c.goal = { x: nx + rng.range(-40, 90) * k, y: yardY + rng.range(-6, 12) * k }; }
        const pk = clamp(Math.sin(clamp((t - c.peck) / 0.25, 0, 1) * Math.PI), 0, 1);
        drawChick(ctx, c.x, c.y, 1.15 * k, c.f, Math.abs(Math.sin(c.hop * 9)) * 4 * k * (c.moving ? 1 : 0), pk);
        if (t - c.peep < 0.5) ui.text('peep!', c.x, c.y - 22 * k, { size: 10, align: 'center', color: pal.ink });
        if (ui.tapIn(c.x - 10 * k, c.y - 20 * k, 20 * k, 22 * k)) { c.peep = t; RB.audio.voice({ pitch: 1900, rasp: 0.1, len: 0.25, kind: 'chicken' }, 'cluck'); }
      }
      // tap the rooster and he crows
      if (ui.tapIn(cx - rh * 0.5, yardY - rh, rh, rh)) crow();

      // the title
      const ts = wide ? 30 * k : 28 * k;
      big('RING OF THE BEAKEDS', v.w / 2, 18 * k + ts, ts, { fill: pal.white, shadow: [3, 3, 'rgba(35,49,74,0.75)'], maxW: v.w - 30 });
      ui.text(done ? 'The music is in. The rooster is up. Off you go!' : 'Loading the soundtrack, so the music never has to wait mid-fight', v.w / 2, 18 * k + ts + 22 * k, { size: 12 * k, color: frac < 0.5 ? '#f6ead2' : pal.ink, align: 'center', bold: false, maxW: v.w - 24 });

      // the tip card
      const cw = wide ? Math.min(330, v.w * 0.42) : v.w - 28, chh = 104, tx = wide ? v.w - cw - 14 : 14, ty = 18 * k + ts + 38 * k;
      ui.panel(tx, ty, cw, chh, { fill: '#fffaf0' });
      ui.rect(tx, ty, 6, chh, pal.coral, 3);
      ui.text((tipI % 4 === 3 ? 'FIGHT FACT' : 'TIP') + ' #' + (tipI + 1), tx + 16, ty + 20, { size: 11, color: pal.coral });
      ui.para(tips[tipI], tx + 16, ty + 24, cw - 28, { size: 12.5 });
      for (let i = 0; i < 5; i++) ui.rect(tx + cw - 14 - i * 9, ty + 12, 5, 5, i === 4 - (Math.floor(tipT / 7 * 5) % 5) ? pal.coral : pal.soft, 2.5);
      ui.text('tap for another', tx + cw - 12, ty + chh - 9, { size: 9.5, color: pal.grey, align: 'right', bold: false });
      if (ui.tapIn(tx, ty, cw, chh)) { showTip(tipI + 1); RB.audio.play('tick'); }

      // the crow, over everything
      if (crowK > 0) {
        const str = cock.say, w = ui.width(str, 12) + 18;
        const bx = clamp(beakX - w / 2, 6, v.w - w - 6), by = yardY - rh - 40 * k;
        ctx.save(); ctx.globalAlpha = Math.min(1, crowK * 3);
        ui.rect(bx, by, w, 24, pal.white, 12); ctx.fillStyle = pal.white; ctx.beginPath(); ctx.moveTo(clamp(beakX, bx + 12, bx + w - 12) - 6, by + 22); ctx.lineTo(clamp(beakX, bx + 12, bx + w - 12) + 6, by + 22); ctx.lineTo(beakX, by + 34); ctx.closePath(); ctx.fill();
        ui.text(str, bx + w / 2, by + 12, { size: 12, align: 'center', base: 'middle' });
        ctx.restore();
      }
      // corn eaten
      const bw = Math.min(440, v.w - 40), bx = (v.w - bw) / 2, by = v.h - 44 * k, hintY = by - 40 * k;
      const tot = eaten.cock + eaten.chicks;
      if (tot) ui.text(cock.name + ' ate ' + eaten.cock + (eaten.chicks ? ', the chicks ' + eaten.chicks : '') + (tot >= 50 ? '. He may need a nap.' : tot >= 20 ? '. Fighting weight is in danger.' : ''), v.w / 2, hintY, { size: 11.5, color: pal.ink, align: 'center', maxW: v.w - 24 });
      else ui.text(done ? 'Tap the yard to throw corn. Tap the rooster to make him crow.' : 'While you wait: tap the yard to throw corn, tap the rooster to make him crow.', v.w / 2, hintY, { size: 11.5, color: '#3a2410', align: 'center', bold: false, maxW: v.w - 24 });

      // progress, then the way in
      if (!done) {
        if (Math.floor(t / 2.6) % MOODS.length !== mood) mood = Math.floor(t / 2.6) % MOODS.length;
        ui.rect(bx - 6, by - 26, bw + 12, 52, 'rgba(35,49,74,0.75)', 12);
        ui.text(MOODS[mood] + '…', bx + 4, by - 8, { size: 12, color: pal.white, maxW: bw * 0.55 });
        const mb = prog.bytes > 0 ? ' · ' + (prog.bytes / 1048576).toFixed(1) + ' MB' : '';
        ui.text(prog.done + ' of ' + prog.total + ' tracks' + mb, bx + bw - 4, by - 8, { size: 11, color: '#f6ead2', align: 'right', bold: false });
        ui.bar(bx + 4, by + 2, bw - 8, 12, frac, pal.mustard, 'rgba(255,255,255,0.2)');
        if (t > 2.5 && ui.btn(v.w - 86, wide ? 10 : ty + chh + 10, 76, 30, 'Skip', { icon: 'right', fill: 'rgba(35,49,74,0.6)', size: 12, flat: true })) { RB.audio.play('click'); RB.game.go('title'); }
      } else {
        const pulse = 1 + Math.sin(t * 5) * 0.04, w = 240 * pulse, h = 46 * pulse;
        if (ui.btn(v.w / 2 - w / 2, by - h / 2, w, h, 'Enter the ring', { icon: 'right', fill: pal.coral, size: 18, key: 'Enter' }) || RB.input.hit('Space')) { RB.audio.play('bell'); RB.game.go('title'); }
        if (prog.failed || err) ui.text((prog.failed || 'Some') + ' track' + (prog.failed === 1 ? '' : 's') + ' will load when needed.', v.w / 2, by + h / 2 + 11, { size: 10, color: '#3a2410', align: 'center', bold: false });
      }

      // anything else tapped: a handful of corn
      if (ui.active()) for (const q of RB.input.taps) {
        if (q.used) continue;
        q.used = true;
        RB.audio.play('tick');
        for (let i = 0; i < 6; i++) grains.push({ x: q.x, y: Math.min(q.y, yardY), vx: rng.range(-70, 70) * k, vy: rng.range(-220, -80), land: clamp(q.y, yardY - 6 * k, yardY + 16 * k) + rng.range(-4, 4) * k, down: false, r: rng.range(0, TAU) });
        if (grains.length > 80) grains.splice(0, grains.length - 80);
        break;
      }
    },
    debug() { return { done, frac: prog.frac, tracks: prog.done + '/' + prog.total, failed: prog.failed, mb: +(prog.bytes / 1048576).toFixed(1), eaten: eaten.cock + eaten.chicks, chicks: chicks.length, tip: tips[tipI], tips: tips.length }; },
  };

  // The rooster's mind: eat the nearest grain, or wander, or stand about.
  function think(dt) {
    const { cx, beakX, sc, x0, x1, yardY } = lay;
    const c = cock, P = c.P, busy = t - c.peck < 0.32 || t - c.crow < 1.3;
    // the nearest grain on the ground
    let best = null, bd = Infinity;
    for (const g of grains) if (g.down && !g.gone) { const d = Math.abs(g.x - beakX) + Math.abs(g.y - yardY) * 0.5; if (d < bd) { bd = d; best = g; } }
    if (best) c.goal = best;
    else if (c.goal && c.goal.gone) c.goal = null;
    let want = 0;
    if (busy) want = 0;
    else if (c.goal && c.goal.x !== undefined && c.goal.down) {
      const dx = c.goal.x - beakX;
      if (Math.abs(dx) < 7 * lay.k) { c.peck = t; c.goal.gone = true; eaten.cock++; RB.audio.play('peck'); c.goal = null; }
      else { c.f = dx > 0 ? 1 : -1; want = 1; }
    } else {
      c.rest -= dt;
      if (c.rest <= 0) { c.rest = rng.range(1.5, 4); if (rng.chance(0.55)) c.walkTo = rng.next(); else c.peck = t; }
      if (c.walkTo !== undefined && c.walkTo !== null) {
        const tx = lerp(x0, x1, c.walkTo), dx = tx - cx;
        if (Math.abs(dx) < 6) c.walkTo = null; else { c.f = dx > 0 ? 1 : -1; want = 0.45; }
      }
    }
    c.sp += (want - c.sp) * Math.min(1, dt * 6);
    if (c.sp > 0.02) {
      c.ph = (c.ph + dt * c.sp * 1.6 / Math.max(0.12, P.swingMin * 2.6)) % 1;
      const span = Math.max(1, x1 - x0);
      c.x = clamp(c.x + c.f * c.sp * P.speedMax * 0.55 * dt * sc / span, 0, 1);
    }
  }
  // The chicks: off to the nearest grain if there is one close by, else pottering about.
  function chicksThink(dt) {
    const { k, yardY } = lay;
    for (const c of chicks) {
      if (c.x === null) continue;
      c.moving = false;
      let goal = c.goal;
      let near = null, bd = 140 * k;
      for (const g of grains) if (g.down && !g.gone) { const d = Math.hypot(g.x - c.x, g.y - c.y); if (d < bd) { bd = d; near = g; } }
      if (near) goal = near;
      if (goal) {
        const dx = goal.x - c.x, dy = goal.y - c.y, d = Math.hypot(dx, dy);
        if (d < 4 * k) {
          if (goal === near) { near.gone = true; eaten.chicks++; c.peck = t; }
          c.goal = null; c.rest = rng.range(0.5, 2.5);
        } else { const sp = 46 * k; c.moving = true; c.x += dx / d * sp * dt; c.y += dy / d * sp * dt; c.f = dx > 0 ? 1 : -1; c.hop += dt; }
      } else {
        c.rest -= dt;
        if (c.rest <= 0) { c.rest = rng.range(1, 3); if (rng.chance(0.6)) c.goal = { x: clamp(c.x + rng.range(-60, 60) * k, 10, ui.view.w - 10), y: clamp(c.y + rng.range(-8, 8) * k, yardY - 8 * k, yardY + 22 * k) }; else c.peck = t; }
      }
    }
  }

  // A chick: a yellow ball with a head, a beak and two legs.
  function drawChick(ctx, x, y, s, f, hop, peck) {
    y -= hop;
    ctx.strokeStyle = '#e07b39'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 4 * s); ctx.lineTo(x - 2 * s, y + hop); ctx.moveTo(x + 2 * s, y - 4 * s); ctx.lineTo(x + 2 * s, y + hop); ctx.stroke();
    ctx.fillStyle = '#f6d34a'; ctx.beginPath(); ctx.ellipse(x, y - 8 * s, 7 * s, 6 * s, 0, 0, TAU); ctx.fill();
    const hx = x + f * (5 + peck * 2) * s, hy = y - 14 * s + peck * 7 * s;
    ctx.beginPath(); ctx.arc(hx, hy, 4.6 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8b72f'; ctx.beginPath(); ctx.ellipse(x - f * 1.5 * s, y - 8 * s, 3.6 * s, 2.6 * s, f * 0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e07b39'; ctx.beginPath(); ctx.moveTo(hx + f * 3.8 * s, hy - 1.2 * s); ctx.lineTo(hx + f * 7 * s, hy + 0.4 * s + peck * 1.5 * s); ctx.lineTo(hx + f * 3.8 * s, hy + 1.6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(hx + f * 1.6 * s, hy - 1 * s, 1 * s, 0, TAU); ctx.fill();
  }
  function big(str, x, y, size, o) {
    const ctx = ui.ctx;
    ctx.save();
    ctx.font = '900 ' + size + 'px ' + HEAVY;
    if (o.maxW) { const w = ctx.measureText(str).width; if (w > o.maxW) { size *= o.maxW / w; ctx.font = '900 ' + size + 'px ' + HEAVY; } }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (o.shadow) { ctx.fillStyle = o.shadow[2]; ctx.fillText(str, x + o.shadow[0], y + o.shadow[1]); }
    ctx.fillStyle = o.fill; ctx.fillText(str, x, y);
    ctx.restore();
  }
})();
