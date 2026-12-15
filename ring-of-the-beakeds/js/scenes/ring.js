// scenes/ring.js — a bout on screen: the arena, the two ragdolls, health and wind, the three
// trainer commands, the bell and the purse. The fight itself is fight.js; this draws it, feeds it
// your commands and settles the money afterwards.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp, lerp, TAU, hashStr } = RB.core;
  const ui = RB.ui, pal = RB.pal, input = RB.input, ST = RB.state, common = RB.common, EC = RB.economy;
  const HOW = { ko: 'by knockout', fled: 'the other one ran', ringout: 'by ring-out', decision: 'on points', towel: 'the towel came in', rounds: 'on rounds' };
  const CMD = [['sic', 'Sic \'em!', 'bolt', pal.coral, 'Digit1'], ['back', 'Back off!', 'shield', pal.teal, 'Digit2'], ['whistle', 'Whistle', 'whistle', pal.mustard, 'Digit3']];
  // A bird that trusts you enough (specials.js: ORDER_TRUST) takes calls for its moves: keys Q W E R T Y U I
  const MOVE_KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'];
  const MV = () => RB.moves.MOVES;
  // what the ring says when a move goes off, lands or misses
  const SHOUT = { stoop: 'STOOP!', plunge: 'PLUNGE!', lance: 'LANCE!', skydrop: 'SKY DROP!', fan: 'FAN DISPLAY!', sand: 'sand scratch!', backkick: 'BACK KICK!', bite: 'bite!', scythe: 'scythe bill!' };
  const LANDED = { sand: 'sand in the eyes!', fan: 'afraid!', skydrop: 'dropped!', plunge: 'grabbed!', bite: 'got a hold!', scythe: 'bleeding!' };
  const myMoves = () => (mine && fight ? RB.moves.movesOf(fight.fighters[0].P) : []);

  const CROWD = ['#e76f51', '#2a9d8f', '#e9b44c', '#6d4c7d', '#7fb069', '#3d6fa5', '#d98cab', '#f2efe6'];
  let A, fight, phase, pt, cam, parts, flash, seen, mine, speed, shake, bubbles, rng, settled, lines, cheer, impact, crowd, thunderFlash = 0, gk = 0.76; // gk: where the ground sits on screen (higher while the move buttons show)
  // Impact frames: when a flying kick lands, the bout freezes for a moment and two stark frames flash
  // up (black with white cut-outs, then white with black), speed lines bursting from the blow.
  // Settings can switch them off.
  const IMPACT_FRAMES = 0.2, IMPACT_LEN = 0.45;
  const impactOn = () => !RB.game.settings || RB.game.settings.impactFrames !== false;

  function boom(x, y, n, col, kind) {
    for (let i = 0; i < n; i++) { const a = rng.range(0, TAU), s = rng.range(40, 260); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, life: rng.range(0.5, 1.1), col, kind: kind || 'feather', rot: rng.range(0, TAU), vr: rng.range(-8, 8), size: rng.range(0.7, 1.3) }); }
  }
  function text(x, y, str, col, size) { parts.push({ x, y, vx: rng.range(-20, 20), vy: -70, life: 1.1, kind: 'text', str, col, size: size || 1 }); }

  // Apply the result to the save. Returns lines for the result panel.
  function settle() {
    const S = RB.game.S, r = fight.result, out = [], card = A.card || {};
    S.time = Math.min(29.9, S.time + 1);
    if (mine) {
      const c = A.a.c, won = r.winner === 0;
      // every bout tires a bird out for the day (a tonic perks it up); only a loss leaves wounds,
      // and wounds stay until the vet sees to them
      S.stats.fights++; c.bouts++; c.tired = true;
      if (r.winner !== 0) {
        const before = c.hp;
        c.hp = clamp(Math.min(r.hp[0], before - 0.08), 0.15, 1);
        out.push([c.name + ' is wounded (' + Math.round(c.hp * 100) + '%). Only the vet can heal that.', 0]);
      }
      out.push([c.name + ' is worn out for today. A tonic would perk it up.', 0]);
      if (c.buff === 'chili') c.buff = null;
      ST.trust(c, won ? 0.05 : 0.01); // (fighting side by side builds trust, win or lose)
      if (won) {
        c.wins++; S.stats.wins++;
        if (c.wins === 1) ST.note(S, c, 'won its first bout' + (A.arena ? ' at ' + A.arena.name : ''));
        if (card.purse) { S.money += card.purse; S.stats.earned += card.purse; out.push(['Purse', card.purse]); }
        if (A.arena) {
          const lg = RB.economy.leagueOf(S, A.arena.id);
          if (card.boss) {
            const was = RB.economy.bossOf(S, A.arena);
            lg.boss = true; lg.ever = true; lg.champ = c.id; lg.champName = c.name; delete lg.vacant; // the title is held by this bird
            out.push([A.arena.name + (was.gen ? ' is yours again!' : ' is yours!'), 0]);
            ST.note(S, c, 'beat ' + (was.legend ? was.bird + ', the legend,' : was.trainer + '\'s ' + was.bird) + ' to take ' + A.arena.name); ST.title(c, 'Champion of ' + A.arena.name);
            if (was.legend) ST.title(c, 'Beat the legend');
            A.prizes = ST.bossPrizes(S); // the first two bosses hand over a tool that never wears out
            for (const id of A.prizes) out.push(['Prize: the ' + RB.items.ITEMS[id].name.toLowerCase() + '!', 0]);
            ST.noteRematch(S, A.arena, c, A.b); // the title screen's Belt stages it again now and then
            if (A.arena.boss.final) {
              S.won = true;
              if (!S.sandbox && RB.save.unlock('belt')) A.unlockedBelt = true; // told after the belt is handed over
            }
          } else { lg.wins++; out.push(['Wins here: ' + lg.wins + (lg.wins >= A.arena.need ? ' (the boss will see you)' : ' of ' + A.arena.need), 0]); }
        }
      } else {
        c.losses++;
        EC.afterLoss(S); // lost, and left with less than $15: off to muck out
      }
      if (card.duel) RB.npc.info(S, card.duel).fought = S.day;
      ST.dirty(c);
      ST.fameCheck(S);
    }
    if (A.bet && A.bet.amount > 0) {
      const pay = EC.settleBet(S, A.bet, r.winner); // a lost bet that leaves too little for any entry: off to muck out
      out.push(pay ? ['Bet won', pay] : ['Bet lost', -A.bet.amount]);
    }
    // the neighbours' birds in it (stable.js) count the result and rest
    RB.stable.afterBout(S, [mine ? null : A.a && A.a.nb, A.b && A.b.nb], r.winner, A.arena && A.arena.name);
    if (card.exh) EC.exhibitionDone(S, card.exh.arena, card.exh.slot);
    else if (card.key) S.bets[card.key] = S.day;
    common.checkAch(S);
    RB.game.save();
    return out;
  }

  // The impact frames themselves, in the arena's frame: two stark frames, then a shockwave.
  function drawImpact(ctx, F, L, X0, XW) {
    const t = impact.t;
    if (t < IMPACT_FRAMES) {
      const dark = t < IMPACT_FRAMES / 2, bg = dark ? '#0b0b12' : '#fdfbf3', fg = dark ? '#fdfbf3' : '#0b0b12';
      ctx.fillStyle = bg; ctx.fillRect(X0, -L * 14, XW, L * 22);
      ctx.strokeStyle = fg; ctx.lineCap = 'round';
      for (let i = 0; i < 32; i++) { // speed lines bursting out of the blow
        const a = impact.seed + i * TAU / 32 + (i % 2) * 0.06, r0 = L * (0.28 + 0.12 * (i % 3)), r1 = L * (2.5 + (i % 4) * 0.9);
        ctx.lineWidth = L * (0.01 + 0.018 * ((i * 7) % 3));
        ctx.beginPath(); ctx.moveTo(impact.x + Math.cos(a) * r0, impact.y + Math.sin(a) * r0); ctx.lineTo(impact.x + Math.cos(a) * r1, impact.y + Math.sin(a) * r1); ctx.stroke();
      }
      for (let s = 0; s < 2; s++) RB.art.drawCreature(ctx, F[s].P, F[s].rag.getPose(), { sil: fg }); // the two fighters as cut-outs
      ctx.fillStyle = fg; ctx.beginPath(); // a starburst where it landed
      for (let k = 0; k < 16; k++) { const r = L * (k % 2 ? 0.12 : 0.32), b = impact.seed + k * Math.PI / 8; ctx.lineTo(impact.x + Math.cos(b) * r, impact.y + Math.sin(b) * r); }
      ctx.closePath(); ctx.fill();
    } else { // then the shockwave rolls out
      const u = (t - IMPACT_FRAMES) / (IMPACT_LEN - IMPACT_FRAMES);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - u)).toFixed(2) + ')'; ctx.lineWidth = L * 0.05 * (1 - u) + 0.5;
      ctx.beginPath(); ctx.arc(impact.x, impact.y, L * (0.3 + 1.6 * u), 0, TAU); ctx.stroke();
    }
  }

  RB.scenes.ring = {
    // args: { a: { c } | { P, name }, b: { P, name, trainer, gear }, card, arena, bet: { side, amount, mult }, back, backArgs }
    enter(args) {
      A = args;
      const S = RB.game.S;
      mine = !!(A.a && A.a.c);
      const card = A.card || {};
      // a fresh seed for every bout, even the same card watched twice: nothing is settled before the bell
      rng = new Rng((hashStr(String(card.key || 'x')) ^ S.seed ^ Math.floor(Math.random() * 4294967296) ^ Date.now()) >>> 0);
      const a = mine ? { P: ST.pheno(A.a.c), name: A.a.c.name, auto: false, bond: A.a.c.bond, gear: A.a.c.gear ? { [A.a.c.gear]: true } : {}, hpFrac: A.a.c.hp, fired: A.a.c.buff === 'chili' } : { P: A.a.P, name: A.a.name, gear: A.a.gear || {} };
      const b = { P: A.b.P, name: A.b.name, gear: A.b.gear || {} };
      fight = new RB.fight.Fight({ a, b, mode: card.mode || 'pit', seed: rng.int(1, 2e9), timeLimit: 60 });
      phase = 'intro'; pt = 0; parts = []; flash = [0, 0]; seen = 0; shake = 0; bubbles = []; settled = false; lines = []; cheer = 0; impact = null; thunderFlash = 0; gk = 0.76;
      crowd = RB.crowd.make(rng.int(1, 2e9), fight.W, fight.L, S, RB.game.world); // eight neighbours come to watch, four outside each wall
      speed = RB.game.settings.fast ? 2 : 1;
      cam = { x: 0, z: 0.5 };
      RB.audio.setTune(A.card && A.card.boss ? 'boss' : 'fight');
    },
    update(dt) {
      pt += dt; shake = Math.max(0, shake - dt * 5); cheer = Math.max(0, cheer - dt); thunderFlash = Math.max(0, thunderFlash - dt * 1.6);
      if (impact && !impact.pinned) { impact.t += dt; if (impact.t > IMPACT_LEN) impact = null; }
      for (let s = 0; s < 2; s++) flash[s] = Math.max(0, flash[s] - dt * 5);
      if (phase === 'intro') { if (pt > 1.7) { phase = 'fight'; pt = 0; RB.audio.play('bell'); } }
      else if (phase === 'fight') {
        for (let i = 0; i < speed; i++) fight.update(dt);
        if (mine && !fight.over) {
          for (const c of CMD) if (input.hit(c[4])) fight.command(0, c[0]);
          if (fight.fighters[0].bond >= RB.specials.ORDER_TRUST) myMoves().forEach((id, i) => { if (MOVE_KEYS[i] && input.hit(MOVE_KEYS[i])) fight.order(0, id); });
        }
        if (fight.done) { phase = 'end'; pt = 0; lines = settle(); settled = true; RB.audio.play(!mine || fight.result.winner === 0 ? 'win' : 'lose'); }
      }
      // new events from the simulation
      for (; seen < fight.events.length; seen++) {
        const e = fight.events[seen], F = fight.fighters;
        RB.crowd.react(crowd, e, fight);
        if (e.type === 'hit') {
          const def = F[1 - e.side];
          flash[1 - e.side] = 1; shake = Math.min(1, shake + e.dmg / def.hpMax * 4);
          boom(e.x, e.y, 3 + Math.round(e.dmg / def.hpMax * 30), def.P.css.body);
          if (e.crit) boom(e.x, e.y, 5, pal.mustard, 'star');
          text(e.x, e.y - 10, String(Math.max(1, Math.round(e.dmg))), e.crit ? pal.coral : pal.ink, e.crit ? 1.5 : 1);
          RB.audio.play(e.crit ? 'crit' : e.weapon === 'beak' ? 'peck' : e.weapon === 'body' || e.weapon === 'wing' ? 'thud' : 'kick');
          cheer = 0.5;
          if (e.lucky && !e.thunder) { text(e.x, e.y - 30, 'Lucky shot!', '#d9a21b', 1.2); cheer = Math.max(cheer, 0.9); }
          if (e.thunder) { // Furacão's blessing: the storm behind the blow
            shake = Math.max(shake, 1.6); cheer = Math.max(cheer, 1.2); boom(e.x, e.y, 10, '#bfe3ff', 'star');
            text(e.x, e.y - 34, 'THUNDER!', '#3d6fa5', 1.5); RB.audio.play('thunder'); thunderFlash = 0.35;
          }
          if (e.bleed) boom(e.x, e.y, 2, '#b3202a', 'drop');
          if (e.move === 'bite' && !e.tick) text(e.x, e.y - 22, 'chomp!', pal.coral, 1.1);
          if (e.fly || e.impact) { // a flying kick or a stoop lands
            cheer = 1.4; shake = 1; boom(e.x, e.y, 14, pal.white, 'star'); RB.audio.play('crit');
            if (impactOn()) { impact = { t: 0, x: e.x, y: e.y, seed: rng.next() * TAU }; fight.hitStop = Math.max(fight.hitStop, 0.34); }
          }
        } else if (e.type === 'down') { const r = F[e.side].rag; boom(r.midX(), 0, 8, '#d9c39a', 'dust'); RB.audio.play('thud'); }
        else if (e.type === 'wall') { // slammed into the wall by a flying kick: the whole place shakes
          shake = 3; cheer = 1.6; boom(e.x - e.dir * fight.L * 0.05, e.y, 12, '#d9c39a', 'dust'); boom(e.x, e.y, 6, pal.white, 'star');
          text(e.x - e.dir * fight.L * 0.4, e.y - fight.L * 0.35, 'SLAM!', pal.coral, 1.6); RB.audio.play('thud'); RB.audio.play('crit');
        }
        else if (e.type === 'move') { const r = F[e.side].rag; text(r.head.x, r.head.y - 26, SHOUT[e.id] || MV()[e.id].name, e.id === 'stoop' || e.id === 'skydrop' ? pal.coral : pal.ink, e.id === 'stoop' || e.id === 'skydrop' ? 1.5 : 1.2); RB.audio.play('whoosh'); if (e.id !== 'sand') RB.audio.voice(F[e.side].P.voice, 'squawk'); }
        else if (e.type === 'moveHit') { if (LANDED[e.id]) text(e.x, e.y - 18, LANDED[e.id], e.id === 'fan' ? pal.plum : pal.coral, 1.1); if (e.id === 'skydrop') RB.audio.play('whoosh'); if (e.id === 'fan') { cheer = 1; RB.audio.voice(F[e.side].P.voice, 'crow'); } }
        else if (e.type === 'moveMiss') {
          const r = F[e.side].rag;
          if (e.crash) { shake = 1.2; boom(e.x, -2, 10, '#d9c39a', 'dust'); text(e.x, -fight.L * 0.6, 'CRASH!', pal.coral, 1.4); RB.audio.play('thud'); }
          else if (e.stuck) { boom(e.x, e.y, 6, '#b98a5a', 'dust'); text(e.x - Math.sign(e.x) * fight.L * 0.3, e.y - fight.L * 0.3, 'STUCK!', pal.coral, 1.4); RB.audio.play('thud'); cheer = 1.2; }
          else text(r.head.x, r.head.y - 22, 'missed!', pal.grey);
        }
        else if (e.type === 'sand') { for (let i = 0; i < 14; i++) parts.push({ x: e.x, y: e.y - 2, vx: -e.dir * rng.range(-60, 30) + e.dir * rng.range(80, 320), vy: -rng.range(80, 260), life: rng.range(0.5, 0.9), col: rng.chance(0.5) ? '#d9c39a' : '#b99a64', kind: 'dust', rot: 0, vr: 0, size: rng.range(0.3, 0.6) }); RB.audio.play('dig'); }
        else if (e.type === 'shake') { const r = F[e.side].rag; text(r.head.x, r.head.y - 22, 'shook it off!', pal.teal); }
        else if (e.type === 'bleedout') { const r = F[e.side].rag; text(r.head.x, r.head.y - 22, 'bled out!', '#b3202a', 1.3); }
        else if (e.type === 'order') { bubbles.push({ side: e.side, str: e.obey ? MV()[e.id].name + '!' : e.deaf ? '...sand in its eyes' : '...ignored', t: 1.4, ok: e.obey }); }
        else if (e.type === 'flykick') { const r = F[e.side].rag; text(r.head.x, r.head.y - 26, 'FLYING KICK!', pal.coral, 1.5); RB.audio.play('whoosh'); RB.audio.voice(F[e.side].P.voice, 'squawk'); }
        else if (e.type === 'dodge') { const r = F[e.side].rag; text(r.head.x, r.head.y - 20, 'dodge!', pal.teal); RB.audio.play('whoosh'); }
        else if (e.type === 'flee') { const r = F[e.side].rag; text(r.head.x, r.head.y - 24, 'chickens out!', pal.coral, 1.2); RB.audio.voice(F[e.side].P.voice, 'squawk'); }
        else if (e.type === 'cmd') { bubbles.push({ side: e.side, str: e.obey ? CMD.find((c) => c[0] === e.cmd)[1] : '...ignored', t: 1.4, ok: e.obey }); if (e.cmd === 'whistle') RB.audio.play('whistle'); }
        else if (e.type === 'swing') { if (rng.chance(0.3)) RB.audio.voice(F[e.side].P.voice, 'cluck'); }
        // the arenas' twists
        else if (e.type === 'grain') { text(0, -fight.L * 1.3, 'grain!', pal.mustard, 1.2); RB.audio.play('cheer'); cheer = 0.8; }
        else if (e.type === 'eat') { const r = F[e.side].rag; text(r.head.x, r.head.y - 20, 'munch! wind back', pal.teal); RB.audio.play('good'); }
        else if (e.type === 'gust') { text(-e.dir * fight.W * 0.6, -fight.L * 1.2, e.dir > 0 ? 'gust >>>' : '<<< gust', pal.ink, 1.2); RB.audio.play('whoosh'); }
        else if (e.type === 'dark') { text(0, -fight.L * 1.4, 'lights out!', pal.white, 1.3); RB.audio.play('zap'); }
        else if (e.type === 'round') { // the next round, and how the last one went
          const by = e.how === 'ko' ? ' by KO' : e.how === 'fled' ? ' (ran off)' : ' on points', rw = fight.roundsWon;
          text(cam.x, -fight.L * 1.4, 'Round ' + e.n + ' · ' + rw[0] + '–' + rw[1], pal.mustard, 1.4);
          text(cam.x, -fight.L * 1.4 + 24 / cam.z, e.winner >= 0 ? F[e.winner].name + ' took the last' + by : 'the last was a draw', pal.ink, 1);
          const [t1, t2] = parts.slice(-2); t2.vx = t1.vx = 0; t1.life = t2.life = 2.2; // the banner holds still long enough to read
          RB.audio.play('bell'); cheer = 1.2;
        }
        else if (e.type === 'end') { RB.audio.play('bell'); RB.audio.play('cheer'); cheer = 2.5; const w = F[e.winner]; RB.audio.voice(w.P.voice, 'crow'); }
      }
      // what the moves leave on a bird: it bleeds, it has sand in its eyes, it is afraid
      if (phase === 'fight') for (const f of fight.fighters) {
        const r = f.rag;
        if (f.bleed.length && rng.chance(dt * 6)) parts.push({ x: r.midX() + rng.range(-1, 1) * f.P.TL * 0.3, y: r.midY(), vx: rng.range(-20, 20), vy: 20, life: 0.8, col: '#b3202a', kind: 'drop', rot: 0, vr: 0, size: 0.5 });
        if (f.blind > 0 && rng.chance(dt * 4)) parts.push({ x: r.head.x + rng.range(-1, 1) * f.P.HR, y: r.head.y - f.P.HR, vx: rng.range(-15, 15), vy: -30, life: 0.5, col: '#c9a86a', kind: 'dust', rot: 0, vr: 0, size: 0.35 });
        if (f.fear > 0 && rng.chance(dt * 1.2)) text(r.head.x, r.head.y - f.P.HR * 2.5, '!', pal.plum, 1.2);
      }
      for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind !== 'text') { p.vy += 500 * dt; p.vx *= 0.98; p.rot += p.vr * dt; if (p.y > -2 && p.vy > 0) { p.y = -2; p.vy = 0; p.vx *= 0.8; } } }
      parts = parts.filter((p) => p.life > 0);
      for (const b of bubbles) b.t -= dt;
      bubbles = bubbles.filter((b) => b.t > 0);
      // camera
      const moveRow = phase === 'fight' && mine && !fight.over && fight.fighters[0].bond >= RB.specials.ORDER_TRUST && myMoves().length > 0;
      gk += ((moveRow ? 0.69 : 0.76) - gk) * Math.min(1, dt * 4);
      const v = ui.view, R0 = fight.fighters[0].rag, R1 = fight.fighters[1].rag, gy = v.h * gk;
      const cx = (R0.midX() + R1.midX()) / 2, span = Math.abs(R0.midX() - R1.midX()) + fight.L * 2.6;
      const top = -Math.min(R0.head.y, R1.head.y, -fight.L * 1.1) + fight.L * 0.6;
      const zt = clamp(Math.min(v.w / span, (gy - 74) / top), 0.08, 4);
      // the bout opens on the whole pit and the neighbours on either side of it, then closes in
      const wide = phase === 'intro' && pt < 0.8, zw = clamp(Math.min(v.w / (crowd.reach * 2 + fight.L * 0.4), (gy - 74) / (fight.L * 2.2)), 0.05, 4);
      cam.z += ((wide ? zw : zt) - cam.z) * Math.min(1, dt * (wide ? 6 : 3)); cam.x += ((wide ? 0 : cx) - cam.x) * Math.min(1, dt * 4);
      if (phase === 'intro' && pt < 0.05) { cam.z = zw; cam.x = 0; }
      RB.crowd.update(crowd, dt, cheer);
    },

    draw(ctx) {
      const v = ui.view, S = RB.game.S, F = fight.fighters, L = fight.L, gy = v.h * gk, z = cam.z, mode = fight.mode;
      const dark = A.arena && A.arena.id === 'cellar';
      ctx.fillStyle = dark ? '#3a3350' : A.arena && A.arena.id === 'grand' ? '#f3d9a4' : '#cfe8e2'; ctx.fillRect(0, 0, v.w, v.h);
      const shx = (rng.next() - 0.5) * shake * 6, shy = (rng.next() - 0.5) * shake * 6;
      ctx.save();
      ctx.translate(v.w / 2 - cam.x * z + shx, gy + shy); ctx.scale(z, z);
      const W = fight.W, X0 = -W * 4, XW = W * 8;
      const vx0 = cam.x - v.w / 2 / z - L, vx1 = cam.x + v.w / 2 / z + L; // what is on screen
      // the crowd
      const cr = L * 0.16, rows = 3;
      for (let row = rows - 1; row >= 0; row--) {
        const y0 = -L * (1.15 + row * 0.3);
        ctx.fillStyle = dark ? '#2c2740' : row % 2 ? '#bcd9d2' : '#aecfc8';
        ctx.fillRect(X0, y0 + cr, XW, L * 0.4);
        for (let i = 0, x = -W * 2.2 + (row % 2) * cr * 1.3; x < W * 2.2; x += cr * 2.6, i++) {
          const hop = cheer > 0 ? Math.abs(Math.sin(pt * 9 + i * 1.7 + row)) * cr * 0.7 : Math.sin(pt * 2 + i) * cr * 0.08;
          ctx.fillStyle = CROWD[(i * 7 + row * 3) % CROWD.length];
          ctx.beginPath(); ctx.arc(x, y0 - hop, cr, 0, TAU); ctx.fill();
          ctx.fillRect(x - cr * 0.9, y0 + cr * 0.6 - hop, cr * 1.8, cr * 1.2);
        }
      }
      // the arena
      const board = dark ? '#5a4a3a' : '#b98a5a', boardD = dark ? '#4a3c30' : '#96693f', sand = dark ? '#8a7a66' : '#e3c98a', sandD = dark ? '#77695a' : '#d4b976';
      ctx.fillStyle = board; ctx.fillRect(X0, -L * 0.72, XW, L * 0.72);
      ctx.fillStyle = boardD; for (let x = -W * 2.4; x < W * 2.4; x += L * 0.5) ctx.fillRect(x, -L * 0.72, L * 0.05, L * 0.72);
      // a walled pit: nobody falls out of a ring any more
      ctx.fillStyle = sand; ctx.fillRect(X0, 0, XW, L * 6);
      ctx.fillStyle = sandD; ctx.fillRect(X0, L * 0.12, XW, L * 6);
      ctx.fillStyle = boardD; ctx.fillRect(-W - L * 0.16, -L * 1.5, L * 0.16, L * 1.5); ctx.fillRect(W, -L * 1.5, L * 0.16, L * 1.5);
      RB.crowd.draw(ctx, crowd, vx0, vx1); // the neighbours, just outside the walls
      // the arena's twist
      if (mode === 'mud') { // a bog in the middle
        const mw = fight.mudW;
        ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.ellipse(0, L * 0.03, mw, L * 0.09, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8f6b47'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(i * mw * 0.27, L * 0.02 + Math.sin(pt * 2 + i) * L * 0.004, mw * 0.08, L * 0.022, 0, 0, TAU); ctx.fill(); }
      } else if (mode === 'wind') { // a fan on each wall, and streaks while a gust blows
        for (const sx of [-1, 1]) {
          const fx = sx * (W + L * 0.08), fy = -L * 0.8, spin = pt * (3 + 25 * fight.gust) * sx;
          ctx.fillStyle = '#5a6472'; ctx.beginPath(); ctx.arc(fx, fy, L * 0.34, 0, TAU); ctx.fill();
          ctx.fillStyle = '#c9d3df'; for (let k = 0; k < 3; k++) { const a = spin + k * TAU / 3; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * L * 0.15, fy + Math.sin(a) * L * 0.15, L * 0.15, L * 0.05, a, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#23314a'; ctx.beginPath(); ctx.arc(fx, fy, L * 0.05, 0, TAU); ctx.fill();
        }
        if (fight.gust > 0.05) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * fight.gust).toFixed(2) + ')'; ctx.lineWidth = L * 0.018; ctx.lineCap = 'round';
          for (let i = 0; i < 16; i++) { const yy = -L * (0.1 + ((i * 0.37) % 1.4)), xx = ((((i * 0.618 + pt * 1.4 * fight.gustDir) % 1) + 1) % 1) * 2 * W - W; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + fight.gustDir * L * 0.45, yy); ctx.stroke(); }
        }
      } else if (mode === 'rounds') { // the gong in the corner
        ctx.fillStyle = '#96693f'; ctx.fillRect(W * 0.86, -L * 1.25, L * 0.05, L * 1.25); ctx.fillRect(W * 0.74, -L * 1.25, L * 0.29, L * 0.04);
        ctx.fillStyle = pal.mustard; ctx.beginPath(); ctx.arc(W * 0.86 + L * 0.025, -L * 0.98, L * 0.16, 0, TAU); ctx.fill();
      }
      if (fight.grain) for (const g of fight.grain) { // grain thrown in by the crowd
        ctx.fillStyle = '#e9b44c';
        for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.ellipse(g.x + (k - 6.5) * L * 0.03, g.y - L * 0.02 - (k % 3) * L * 0.018, L * 0.03, L * 0.018, k, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#c9952e'; ctx.beginPath(); ctx.ellipse(g.x, g.y - L * 0.012, L * 0.16, L * 0.025, 0, 0, TAU); ctx.fill();
      }
      // fighters, then the bits that fly off them
      for (let s = 0; s < 2; s++) {
        const f = F[s], rag = f.rag, c = s === 0 && mine ? A.a.c : null;
        const surf = fight.world.surfaceAt(rag.midX(), rag.midY() - 1);
        if (surf !== null) RB.art.drawShadow(ctx, rag.midX(), surf + 1, f.P.TL * 0.55);
        const o = c ? common.drawOpts(c) : { hat: A['ab'[s]] && A['ab'[s]].hat, clothes: A['ab'[s]] && A['ab'[s]].clothes, acc: A['ab'[s]] && A['ab'[s]].acc };
        o.flash = flash[s] * 0.8;
        RB.art.drawCreature(ctx, f.P, rag.getPose(), o);
        if (rag.state === 'ko' || (rag.state === 'down' && f.hp < f.hpMax * 0.3)) {
          for (let i = 0; i < 3; i++) { const a = pt * 5 + i * TAU / 3; ctx.save(); ctx.translate(rag.head.x + Math.cos(a) * f.P.HR * 2.2, rag.head.y - f.P.HR * 1.8 + Math.sin(a) * f.P.HR * 0.6); ctx.scale(f.P.HR / 6, f.P.HR / 6); ctx.fillStyle = pal.mustard; ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.2 : 5, b = k * Math.PI / 5; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); }
        }
      }
      // lights out: the dark, with a little light where each bird can still see (one pool when they are close)
      if (mode === 'dark' && fight.dark > 0.02) {
        ctx.fillStyle = 'rgba(8,6,20,' + (0.85 * fight.dark).toFixed(2) + ')';
        ctx.beginPath(); ctx.rect(X0, -L * 14, XW, L * 20);
        const pools = F.map((f) => ({ x: f.rag.head.x, y: f.rag.head.y, r: L * (0.12 + 0.4 * fight.sight(f)) }));
        const [p, q] = pools, d = Math.hypot(p.x - q.x, p.y - q.y);
        const holes = d < p.r + q.r ? [{ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, r: Math.max(p.r, q.r) + d / 2 }] : pools;
        for (const h of holes) { ctx.moveTo(h.x + h.r, h.y); ctx.arc(h.x, h.y, h.r, 0, TAU); }
        ctx.fill('evenodd');
      }
      const fs = L * 0.07;
      for (const p of parts) {
        ctx.globalAlpha = clamp(p.life * 2, 0, 1);
        if (p.kind === 'text') { RB.props.label(ctx, p.str, p.x, p.y, 15 * p.size / z, p.col); continue; }
        ctx.fillStyle = p.col;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.kind === 'feather') { ctx.beginPath(); ctx.ellipse(0, 0, fs * 1.5 * p.size, fs * 0.5 * p.size, 0, 0, TAU); ctx.fill(); }
        else if (p.kind === 'drop') { ctx.beginPath(); ctx.arc(0, 0, fs * 0.7 * p.size * 2, 0, TAU); ctx.fill(); }
        else if (p.kind === 'star') { ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = (k % 2 ? 0.45 : 1) * fs * 1.6, b = k * Math.PI / 5; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); } ctx.closePath(); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(0, 0, fs * 1.4 * p.size * p.life, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (impact) drawImpact(ctx, F, L, X0, XW); // over everything in the arena, the flying bits too
      ctx.restore();
      if (thunderFlash > 0) { ctx.fillStyle = 'rgba(225,238,255,' + Math.min(0.8, thunderFlash * 2).toFixed(2) + ')'; ctx.fillRect(0, 0, v.w, v.h); } // the flash of a thunder strike

      // ---- health, wind and nerve for each corner
      const bw = Math.min(250, (v.w - 90) / 2);
      for (let s = 0; s < 2; s++) {
        const f = F[s], x = s ? v.w - 8 - bw : 8, al = s ? 'right' : 'left', tx = s ? x + bw - 8 : x + 8;
        ui.panel(x, 6, bw, 62, { r: 10 });
        ui.text(f.name, tx, 22, { size: 14, align: al, maxW: bw - 16 });
        ui.bar(x + 8, 28, bw - 16, 11, f.hp / f.hpMax, pal.coral);
        ui.bar(x + 8, 43, bw - 16, 7, f.stam / f.stamMax, pal.teal);
        ui.bar(x + 8, 54, bw - 16, 5, f.morale / 100, pal.mustard);
        for (const b of bubbles) if (b.side === s) { const w = ui.width(b.str, 13) + 20, bx = s ? v.w - 8 - w : 8; ui.rect(bx, 74, w, 26, b.ok ? pal.ink : pal.grey, 13); ui.text(b.str, bx + w / 2, 87.5, { size: 13, color: pal.white, align: 'center', base: 'middle' }); }
      }
      const left = Math.ceil(fight.timeLeft());
      ui.rect(v.w / 2 - 26, 8, 52, 30, pal.ink, 10); ui.text(String(left), v.w / 2, 23.5, { size: 17, color: pal.white, align: 'center', base: 'middle' });
      const modeName = mode === 'rounds' ? 'Round ' + Math.min(3, fight.round) + ' of 3' : (RB.fight.TWISTS[mode] || RB.fight.TWISTS.pit)[0];
      ui.text(modeName, v.w / 2, 52, { size: 11, align: 'center', color: dark ? pal.white : pal.ink });
      if (phase !== 'end' && ui.btn(v.w / 2 - 26, 58, 52, 26, 'x' + speed, { fill: pal.grey, size: 12, flat: true })) { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; RB.game.settings.fast = speed > 1; RB.save.setSettings(RB.game.settings); }

      if (phase === 'intro') {
        const k = clamp(pt * 3, 0, 1), y = v.h * 0.42;
        ui.rect(0, y - 44, v.w, 88, 'rgba(35,49,74,' + 0.85 * k + ')');
        ui.text(F[0].name, v.w / 2 - 34 - (1 - k) * 200, y + 8, { size: 24, color: pal.white, align: 'right', maxW: v.w / 2 - 50 });
        ui.text('vs', v.w / 2, y + 6, { size: 18, color: pal.mustard, align: 'center' });
        ui.text(F[1].name, v.w / 2 + 34 + (1 - k) * 200, y + 8, { size: 24, color: pal.white, maxW: v.w / 2 - 50 });
        if (A.b.trainer) ui.text('trained by ' + A.b.trainer, v.w / 2 + 34, y + 28, { size: 11, color: pal.sand, bold: false });
        // how each bird has come in today (fight.js: LUCK), when it shows
        const day = (f) => (f.form > 1.28 ? 'looks sharp today' : f.form < 0.78 ? 'looks off today' : '');
        if (day(F[0])) ui.text(day(F[0]), v.w / 2 - 34 - (1 - k) * 200, y - 20, { size: 11, color: F[0].form > 1 ? pal.mustard : pal.sand, align: 'right', bold: false });
        if (day(F[1])) ui.text(day(F[1]), v.w / 2 + 34 + (1 - k) * 200, y - 20, { size: 11, color: F[1].form > 1 ? pal.mustard : pal.sand, bold: false });
      } else if (phase === 'fight' && mine && !fight.over) {
        // the three commands, with their cooldowns
        const me = F[0], n = CMD.length, cw = Math.min(118, (v.w - 78) / n), x0 = (v.w - (cw * n + (n - 1) * 6) - 52) / 2, y = v.h - 58;
        CMD.forEach((c, i) => {
          const cd = me.cmdCd[c[0]], x = x0 + i * (cw + 6);
          if (ui.btn(x, y, cw, 50, c[1], { icon: c[2], fill: c[3], color: c[0] === 'whistle' ? pal.ink : pal.white, disabled: cd > 0, size: 13 })) fight.command(0, c[0]);
          if (cd > 0) ui.bar(x + 6, y + 42, cw - 12, 4, 1 - cd / RB.fight.CMD_CD[c[0]], pal.ink);
        });
        if (ui.btn(x0 + n * (cw + 6), y, 46, 50, '', { icon: 'flag', fill: pal.paper, iconCol: pal.ink })) ui.confirm('Throw in the towel?', 'You lose the bout, but ' + me.name + ' walks away without a daze.', 'Give up', () => fight.command(0, 'towel'));
        // its moves: called from the corner once it trusts you enough (with a cooldown bar each)
        const ids = myMoves(), trusts = me.bond >= RB.specials.ORDER_TRUST;
        if (ids.length && trusts) {
          const per = Math.min(ids.length, v.w < 520 ? 4 : 8), rowsN = Math.ceil(ids.length / per), mw = Math.min(110, (v.w - 16 - (per - 1) * 5) / per), my0 = y - 8 - rowsN * 36;
          ids.forEach((id, i) => {
            const m = MV()[id], col = i % per, row = Math.floor(i / per), mx = (v.w - (per * mw + (per - 1) * 5)) / 2 + col * (mw + 5), myy = my0 + row * 36;
            const can = fight.canOrder(0, id), used = m.once && me.mv.used[id];
            if (ui.btn(mx, myy, mw, 31, m.name + (used ? ' ✓' : MOVE_KEYS[i] ? ' · ' + MOVE_KEYS[i].slice(3) : ''), { fill: me.order && me.order.id === id ? pal.mustard : pal.paper, color: pal.ink, disabled: !can, size: 11, flat: true })) fight.order(0, id);
            const cd = me.mv.cd[id] || 0;
            if (cd > 0 && m.cd) ui.bar(mx + 5, myy + 25, mw - 10, 3, 1 - cd / m.cd, pal.ink);
          });
        } else if (ids.length > 2 && pt < 6) ui.text('At 70% trust it takes calls for its moves.', v.w / 2, v.h - 84, { size: 10, align: 'center', bold: false, color: dark ? pal.white : pal.grey });
        if (pt < 6 && !(ids.length && trusts)) ui.text('Your bird fights on its own. Shout when it helps.', v.w / 2, v.h - 68, { size: 11, align: 'center', color: dark ? pal.white : pal.ink });
      } else if (phase === 'fight' && !mine) {
        if (ui.btn(v.w - 96, v.h - 50, 88, 40, 'Skip', { fill: pal.grey })) { fight.run(); fight.done = true; }
      } else if (phase === 'end') {
        const r = fight.result, w = F[r.winner], won = mine && r.winner === 0;
        const box = ui.window(w.name + ' wins', 340, 150 + lines.length * 24, { close: false, head: !mine ? pal.ink : won ? pal.teal : pal.brick });
        ui.text(HOW[r.how] + ', in ' + Math.round(r.t) + ' s', box.x, box.y + 12, { size: 13, bold: false });
        lines.forEach((ln, i) => {
          const y = box.y + 38 + i * 24;
          ui.text(ln[0], box.x, y, { size: 13 });
          if (ln[1]) ui.text((ln[1] > 0 ? '+$' : '-$') + Math.abs(ln[1]), box.x + box.w, y, { size: 14, align: 'right', color: ln[1] > 0 ? pal.teal : pal.coral });
        });
        if (ui.btn(box.x + box.w / 2 - 80, box.y + box.h - 42, 160, 42, 'Continue', { key: 'Enter' })) {
          const card = A.card || {};
          const prize = (A.prizes || [])[0], PRIZE_TEXT = {
            silverglove: 'Old Tibúrcio is waiting by the gate, a glove of fine silver mail over his crooked arm. "Bira and I flew birds together, long before either of us was bent. He said the one who beat him should have it." Every bird of prey flown from it can make as many catches a day as it likes, and none of them ever bates off it.',
            goldshovel: 'Dona Zefa hands over a golden shovel. "My grandfather dug half this county with it." It digs ten holes a day, every day, and never wears out. Your other shovels take over when it is done for the day.',
          };
          if (prize) ui.message(RB.items.ITEMS[prize].name, PRIZE_TEXT[prize], () => RB.game.go(A.back || 'coop', A.backArgs), { head: pal.mustard });
          else if (mine && card.boss && r.winner === 0 && A.arena.boss.final) ui.message('Champion!', ((A.b && A.b.trainer) || 'Madame Plume') + ' hands over the belt without a word. ' + F[0].name + ' crows until the lights go out.\n\nThe Grand Ring is yours. If Big Wattle still has his hand out, the bank is open. Either way the map, the lab and every strange egg are still there.', () => {
            if (!A.unlockedBelt) { RB.game.go(A.back || 'coop', A.backArgs); return; }
            ui.message('New title screen: The Belt', 'The belt now hangs on the title screen, on red velvet. Now and then its curtains open on a rematch: your champions against the bosses they beat.\n\nPick it in Settings (the gear on the title screen).', () => RB.game.go(A.back || 'coop', A.backArgs), { head: pal.mustard });
          }, { head: pal.mustard });
          else RB.game.go(A.back || 'coop', A.backArgs);
        }
      }
      void S; void lerp;
    },
    // (for checks) the bout, its phase, and the impact frames held at a moment (t in seconds; null lets go)
    debug() { return { fight, phase, crowd, impact: () => impact, pin: (t) => { if (impact && t !== null) { impact.t = t; impact.pinned = true; } else if (impact) impact.pinned = false; if (fight) fight.hitStop = t === null ? 0 : 99; } }; },
  };
})();
