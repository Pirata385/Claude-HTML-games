// scenes/drill.js — a drill at the Flying Field, played out (field.js has already counted it): Old
// Tibúrcio swings the lure and the bird goes after it. Lure chase: round and round him, faster and
// faster. Long flights: out to the far post and back, again and again. Hidden lure: it pops up
// somewhere new each time and the bird has to find it.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, TAU } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, FD = () => RB.field;

  const LEN = 4.6; // seconds
  let S, A, t, P, man, spots, done, bb;

  // where the bird and the lure are at time u (0..1), in a w x h field with the man at mx, my
  function path(kind, u, w, h, mx, my) {
    if (kind === 'fly') { // round the lure, faster and faster
      const a = (u * u * 3.2 + u * 1.5) * TAU, R = Math.min(w * 0.3, h * 0.36);
      const lure = { x: mx + Math.cos(a + 0.5) * R * 0.92, y: my - h * 0.32 + Math.sin(a + 0.5) * R * 0.45 };
      return { x: mx + Math.cos(a) * R, y: my - h * 0.32 + Math.sin(a) * R * 0.5, lure, vx: -Math.sin(a) };
    }
    if (kind === 'stamina') { // out to the far post and back, three times
      const p = (u * 3) % 1, out = Math.floor(u * 3) % 2 === 0, k = 0.5 - 0.5 * Math.cos(p * Math.PI), x0 = w * 0.18, x1 = w * 0.9;
      const x = out ? x0 + (x1 - x0) * k : x1 - (x1 - x0) * k;
      return { x, y: my - h * 0.36 - Math.sin(p * Math.PI) * h * 0.1, lure: { x: x1, y: my - h * 0.5 }, vx: out ? 1 : -1 };
    }
    if (kind === 'burst') { // off the glove and flat out to the lure, back, and again: short dashes from a standstill
      const p = (u * 4) % 1, k = p < 0.5 ? Math.pow(p * 2, 2.2) : 1 - Math.pow((p - 0.5) * 2, 0.7), x1 = w * 0.62;
      return { x: mx + 30 + (x1 - mx - 30) * k, y: my - h * 0.3 - Math.sin(k * Math.PI) * h * 0.05, lure: { x: x1, y: my - h * 0.3 }, vx: p < 0.5 ? 1 : -1 };
    }
    // the hidden lure: a swoop to each spot in turn
    const n = spots.length, f = u * n, i = Math.min(n - 1, Math.floor(f)), k = f - i, a = i ? spots[i - 1] : { x: mx, y: my - h * 0.3 }, b = spots[i];
    const e = 0.5 - 0.5 * Math.cos(k * Math.PI);
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.sin(k * Math.PI) * h * 0.12, lure: k > 0.25 ? b : null, vx: b.x - a.x };
  }

  RB.scenes.drill = {
    // args: { c, kind ('fly' | 'stamina' | 'agility' | 'burst'), back, backArgs }
    enter(args) {
      A = args; S = RB.game.S; t = 0; done = false;
      P = ST.pheno(args.c);
      const b = RB.pose.bounds(P, RB.pose.animPose(P, { x: 0, y: 0, f: 1 })); bb = { w: b.x1 - b.x0, h: -b.y0 };
      const base = RB.game.world.npcs.find((n) => n.id === 'k_mews');
      man = base && RB.npc.vacancy(S, base) === '' ? RB.npc.current(S, base) : null;
      const v = ui.view;
      spots = [0, 1, 2, 3].map((i) => ({ x: v.w * (0.25 + 0.6 * ((i * 0.37 + 0.2) % 1)), y: 80 + (v.h - 200) * (0.15 + 0.5 * ((i * 0.61 + 0.3) % 1)) }));
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day');
      RB.audio.voice(P.voice, 'crow');
    },
    update(dt) { t += dt; if (t >= LEN && !done) { done = true; RB.audio.play('found'); } },
    debug() { return { finish: () => { t = LEN; } }; },
    draw(ctx) {
      const v = ui.view, ground = v.h - 70, mx = v.w * 0.2;
      // the highlands: sky, far hills, the field
      ctx.fillStyle = '#bfe3ee'; ctx.fillRect(0, 0, v.w, v.h);
      ctx.fillStyle = '#a3a590'; ctx.beginPath(); ctx.moveTo(0, ground - 90);
      for (let x = 0; x <= v.w; x += 40) ctx.lineTo(x, ground - 90 - 40 * Math.abs(Math.sin(x * 0.011 + 1)) - 20 * Math.sin(x * 0.031));
      ctx.lineTo(v.w, ground); ctx.lineTo(0, ground); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b7b9a4'; ctx.fillRect(0, ground - 6, v.w, v.h - ground + 6);
      ctx.fillStyle = '#96693f'; ctx.fillRect(v.w * 0.9 - 4, ground - 130, 8, 130); ctx.fillRect(v.w * 0.18 - 4, ground - 110, 8, 110); // the posts
      // the old man, and the line to the lure
      const u = clamp(t / LEN, 0, 1), pos = path(A.kind, u, v.w, ground, mx, ground);
      if (man) {
        const MP = RB.pheno.express(man.g), sc = Math.min(1.6, (ground * 0.32) / Math.max(1, MP.rest + MP.TD * 2));
        ctx.save(); ctx.translate(mx, ground); ctx.scale(sc, sc);
        RB.art.drawShadow(ctx, 0, 1, 30);
        RB.art.drawCreature(ctx, MP, RB.pose.animPose(MP, { x: 0, y: 0, f: 1, time: t }), { clothes: man.clothes });
        ctx.restore();
      }
      if (pos.lure) {
        ctx.strokeStyle = 'rgba(35,49,74,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx + 20, ground - 120); ctx.lineTo(pos.lure.x, pos.lure.y); ctx.stroke();
        ctx.fillStyle = '#b5523b'; ctx.beginPath(); ctx.ellipse(pos.lure.x, pos.lure.y, 9, 6, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e6c66a'; ctx.beginPath(); ctx.ellipse(pos.lure.x - 7, pos.lure.y - 4, 5, 3, -0.5, 0, TAU); ctx.ellipse(pos.lure.x + 7, pos.lure.y - 4, 5, 3, 0.5, 0, TAU); ctx.fill();
      }
      // the bird, on the wing
      const sc = clamp(Math.min(v.w, v.h) * 0.22 / Math.max(1, Math.max(bb.w, bb.h)), 0.4, 4);
      ctx.save(); ctx.translate(pos.x, pos.y); ctx.scale(sc, sc);
      RB.art.drawCreature(ctx, P, RB.pose.animPose(P, { x: 0, y: 0, f: pos.vx >= 0 ? 1 : -1, time: t, fly: 1, flapHz: A.kind === 'fly' || A.kind === 'burst' ? 18 : 12 }), Object.assign(common.drawOpts(A.c), { hood: null }));
      ctx.restore();
      // header
      const d = FD().DRILLS.find((x) => x[0] === A.kind);
      ui.rect(0, 0, v.w, 54, pal.ink, 0);
      ui.text(d[1] + ' · ' + A.c.name, 12, 22, { size: 15, color: pal.white, maxW: v.w - 120 });
      ui.text(d[2], 12, 42, { size: 11, color: pal.sand, bold: false, maxW: v.w - 120 });
      if (!done && ui.btn(v.w - 94, 8, 84, 38, 'Skip', { size: 13, fill: pal.coral, key: 'Escape' })) { t = LEN; }
      if (done) {
        const f = FD().falOf(A.c), h = FD().huntStats(A.c), w = Math.min(340, v.w - 24), x = (v.w - w) / 2, y = Math.max(64, v.h / 2 - 80);
        ui.rect(x, y, w, 132, pal.paper, 14);
        ui.text('Well flown!', x + w / 2, y + 28, { size: 16, align: 'center' });
        ui.text(A.c.name + '\'s ' + A.kind + ' drills: +' + Math.round(f[A.kind] * 100) + '%', x + w / 2, y + 52, { size: 13, align: 'center', color: pal.teal });
        ui.text('Fly ' + h.fly + ' · stamina ' + h.stamina + ' · agility ' + h.agility + ' · burst ' + h.burst, x + w / 2, y + 72, { size: 12, align: 'center', bold: false, maxW: w - 20 });
        if (ui.btn(x + w / 2 - 70, y + 90, 140, 30, 'OK', { key: 'Enter', size: 13 })) { RB.audio.play('click'); RB.game.go(A.back || 'site', A.backArgs || { site: 'flyfield' }); }
      }
    },
  };
})();
