// scenes/fishing.js — the Fishing Ranch's pier, live (field.js runs the rules): one bird out on a
// fishing trip, diving off the pier again and again, or the day's fishing race, four birds side by side
// until one of them lands five fish. A dive is a hop off the pier and a splash; the bird comes back up
// with a fish in its bill (or nothing, or an old boot) and flaps back to its place.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, TAU, Rng } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, FD = () => RB.field;

  const SPEEDS = [1, 2, 4];
  const DOWN = 0.3, BACK = 0.55; // seconds of the hop down into the water, and of the flap back up
  let S, A, k, t, speedI, paid, say, sayT, evI, dtNow;

  // A trip, as a contest of one: its dives (worked out and landed when the scene opens) play one after another.
  function tripContest(c, trip) {
    const P = ST.pheno(c), e = { i: 0, c, me: true, name: c.name, who: 'you', P, n: 0, kg: 0, got: [] };
    const events = [];
    trip.dives.forEach((d, j) => {
      const at = 0.8 + j * 1.6;
      events.push({ t: at, i: 0, kind: 'dive' });
      events.push({ t: at + 0.9, i: 0, kind: d.ok ? (d.fish === 'boot' ? 'boot' : 'fish') : 'miss', fish: d.fish });
    });
    const end = 0.8 + trip.dives.length * 1.6 + 0.6;
    return { trip: true, ents: [e], t: 0, done: false, events, ranked: [e], end, all: events };
  }
  // the trip's clock: its events come out as their time comes
  function stepTrip(dt) {
    k.t += dt;
    if (k.t >= k.end) k.done = true;
  }
  const pending = () => (k.trip ? k.all.filter((ev) => ev.t <= k.t) : k.events);

  // ---- drawing
  function bbox(e) {
    if (!e.bb) { const b = RB.pose.bounds(e.P, RB.pose.animPose(e.P, { x: 0, y: 0, f: 1 })); e.bb = { w: b.x1 - b.x0, h: -b.y0 }; }
    return e.bb;
  }
  function lay() {
    const v = ui.view, top = 58, board = v.w < 520 ? 92 : 70;
    return { v, top, stage: { x: 0, y: top, w: v.w, h: v.h - top - board }, board: { x: 0, y: v.h - board, w: v.w, h: board } };
  }
  function scene(ctx, L) {
    const s = L.stage, horizon = s.y + s.h * 0.34, deck = s.y + s.h * 0.62;
    const sky = ctx.createLinearGradient(0, s.y, 0, horizon); sky.addColorStop(0, '#8fd0e8'); sky.addColorStop(1, '#d8f0f4');
    ctx.fillStyle = sky; ctx.fillRect(0, s.y, s.w, horizon - s.y);
    ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(s.w * 0.82, s.y + s.h * 0.12, Math.min(34, s.h * 0.08), 0, TAU); ctx.fill();
    ctx.fillStyle = '#3f9bb8'; ctx.fillRect(0, horizon, s.w, s.y + s.h - horizon);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const y = horizon + 14 + i * (s.y + s.h - horizon) / 9, off = (t * 18 + i * 53) % 80; ctx.beginPath(); for (let x = -off; x < s.w; x += 80) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 20, y - 4, x + 40, y); } ctx.stroke(); }
    // the pier: a deck all the way across, on posts
    ctx.fillStyle = '#6b4a2e'; for (let x = 20; x < s.w; x += 90) ctx.fillRect(x, deck, 9, s.y + s.h - deck);
    ctx.fillStyle = '#a5784c'; ctx.fillRect(0, deck - 10, s.w, 16);
    ctx.fillStyle = '#7d5a37'; for (let x = 0; x < s.w; x += 26) ctx.fillRect(x, deck - 10, 2, 16);
    return { horizon, deck, water: deck + Math.min(70, (s.y + s.h - deck) * 0.55) };
  }
  // where each bird is now: standing on the deck, hopping down, under, popping up with a catch, flapping back
  function drawBirds(ctx, L, G) {
    const n = k.ents.length, slotW = L.stage.w / n, slotH = Math.min((G.deck - L.stage.y) * 0.62, 120);
    k.ents.forEach((e, i) => {
      const bb = bbox(e), sc = Math.min(slotH / Math.max(1, bb.h), slotW * 0.75 / Math.max(1, bb.w));
      const x0 = slotW * (i + 0.5), wx = x0 + slotW * 0.12, v = e.vis || { s: 'deck' }, dt = k.t - (v.at || 0);
      let x = x0, y = G.deck - 10, alt = 0, fly = 0, hide = false;
      if (v.s === 'down') { const u = clamp(dt / DOWN, 0, 1); x = x0 + (wx - x0) * u; y = G.deck - 10 + (G.water - G.deck + 10) * u - Math.sin(u * Math.PI) * 40; fly = 1; if (u >= 1) hide = true; }
      else if (v.s === 'under') hide = true;
      else if (v.s === 'up') { // bobbing at the surface a moment, then flapping back up to the deck
        const u = clamp((dt - 0.35) / BACK, 0, 1); x = wx + (x0 - wx) * u; y = G.water + (G.deck - 10 - G.water) * u - Math.sin(u * Math.PI) * 30; fly = u > 0 && u < 1 ? 1 : 0;
        if (u >= 1) e.vis = { s: 'deck' };
      }
      if (hide) { // rings where it went in
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        for (let r = 0; r < 2; r++) { const rr = ((k.t * 40 + r * 18) % 36) + 6; ctx.beginPath(); ctx.ellipse(wx, G.water, rr * 1.6, rr * 0.4, 0, 0, TAU); ctx.stroke(); }
        return;
      }
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      if (v.s === 'deck') RB.art.drawShadow(ctx, 0, 1, e.P.TL * 0.5);
      const pose = RB.pose.animPose(e.P, { x: 0, y: 0, f: 1, time: t, phase: e.ph || 0, fly, alt: 0 });
      RB.art.drawCreature(ctx, e.P, pose, e.me ? common.drawOpts(e.c) : {});
      ctx.restore();
      // what it came up with
      if (v.s === 'up' && v.fish && dt < 1.4) {
        const by = Math.max(L.stage.y + 34, y - bb.h * sc - 16);
        ui.itemIcon(v.fish, x + 8, by, 26);
        ui.text(RB.items.ITEMS[v.fish].name, x + 8, by - 18, { size: 11, align: 'center', color: v.fish === 'boot' ? pal.brick : pal.ink });
      }
      if (v.s === 'up' && dt < 0.35) { // the splash as it comes up
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI, r = 10 + dt * 60; ctx.beginPath(); ctx.arc(wx + Math.cos(a) * r * 1.4, G.water - Math.sin(a) * r * 0.8, 3, 0, TAU); ctx.fill(); }
      }
    });
  }
  function medal(x, y, place) {
    const ctx = ui.ctx, col = ['#e9b44c', '#c0c4c8', '#c98a4b', '#8a7f74'][place - 1] || '#8a7f74';
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
    ui.text(String(place), x, y + 5, { size: 13, align: 'center', color: pal.ink });
  }
  const score = (e) => (k.trip ? e.got.length + ' fish' : e.n + '/' + FD().RACE_FISH + ' fish');
  function scoreboard(L) {
    const b = L.board, n = k.ents.length, cw = b.w / n;
    ui.rect(0, b.y, b.w, b.h, pal.ink, 0);
    k.ents.forEach((e, i) => {
      const x = i * cw;
      ui.rect(x + 3, b.y + 4, cw - 6, b.h - 8, e.me ? '#5a4a22' : '#2c2a33', 8);
      const ps = Math.min(b.h - 16, cw * 0.32);
      common.portrait(e.c, x + 7, b.y + 8, ps, ps, { fill: e.me ? pal.mustard : pal.soft });
      const tx = x + 12 + ps, tw = cw - ps - 18;
      ui.text(e.name, tx, b.y + 22, { size: 12, color: pal.white, maxW: tw });
      ui.text(e.me ? 'yours' : e.who, tx, b.y + 36, { size: 10, color: pal.sand, bold: false, maxW: tw });
      ui.text(score(e), tx, b.y + 54, { size: 13, color: e.me ? pal.mustard : pal.white, maxW: tw });
      if (!k.trip && (k.done || e.fin !== null) && e.place) medal(x + cw - 18, b.y + 18, e.place);
    });
  }
  // ---- what happens: the events, as the birds dive and come up
  const SAY = { fish: (e, ev) => e.name + ' comes up with a ' + RB.items.ITEMS[ev.fish].name.toLowerCase() + '!', miss: (e) => e.name + ' comes up empty.', boot: (e) => e.name + ' brings up... an old boot.', done: (e) => e.name + ' has ' + FD().RACE_FISH + '!' };
  function events(quiet) {
    const list = pending();
    while (evI < list.length) {
      const ev = list[evI++], e = k.ents[ev.i];
      if (ev.kind === 'dive') { e.vis = { s: 'down', at: k.t }; if (!quiet && Math.random() < 0.6) RB.audio.play('whoosh'); continue; }
      if (ev.kind === 'done') { say = SAY.done(e); sayT = 0; if (!quiet) RB.audio.play(e.me ? 'cheer' : 'tick'); continue; }
      e.vis = { s: 'up', at: k.t, fish: ev.fish };
      if (k.trip && ev.kind !== 'miss') e.got.push(ev.fish);
      if (!quiet) RB.audio.play(ev.kind === 'fish' ? 'splash' : 'thud');
      if (e.me || !k.trip) { say = SAY[ev.kind](e, ev); sayT = 0; }
    }
  }
  function skip() {
    if (k.trip) { k.t = k.end; k.done = true; } else FD().runRace(k);
    events(true);
    for (const e of k.ents) e.vis = { s: 'deck' };
  }
  // ---- the end
  function results() {
    if (!paid) {
      paid = k.trip ? { got: k.ents[0].got } : FD().settleRace(S, k);
      RB.audio.play(k.trip ? (paid.got.length ? 'coin' : 'tick') : paid.place === 1 ? 'win' : 'lose');
      ST.fameCheck(S); common.checkAch(S); RB.game.save();
    }
    const v = ui.view, w = Math.min(380, v.w - 24);
    if (k.trip) {
      const got = paid.got, count = {}; for (const id of got) count[id] = (count[id] || 0) + 1;
      const ids = Object.keys(count), h = 112 + Math.max(1, ids.length) * 26, x = (v.w - w) / 2, y = Math.max(64, (v.h - h) / 2 - 30);
      ui.rect(x, y, w, h, pal.paper, 14);
      ui.text(k.ents[0].name + '\'s catch', x + w / 2, y + 26, { size: 16, align: 'center' });
      if (!ids.length) ui.text('Nothing this time.', x + w / 2, y + 58, { size: 13, align: 'center', color: pal.grey });
      ids.forEach((id, i) => { ui.itemIcon(id, x + 30, y + 50 + i * 26, 20); ui.text(RB.items.ITEMS[id].name + ' x' + count[id], x + 48, y + 55 + i * 26, { size: 13 }); });
      const worth = FD().fishValue(got.filter((id) => id !== 'boot'));
      ui.text(got.length ? 'Worth about $' + worth + ' at the ranch\'s market.' : 'Better luck next time.', x + w / 2, y + h - 44, { size: 12, align: 'center', color: pal.teal, bold: false });
      if (ui.btn(x + w / 2 - 70, y + h - 34, 140, 28, 'OK', { key: 'Enter', size: 13 })) { RB.audio.play('click'); RB.game.go(A.back || 'site', A.backArgs || { site: 'ranch' }); }
      return;
    }
    const h = 96 + k.ranked.length * 30, x = (v.w - w) / 2, y = Math.max(64, (v.h - h) / 2 - 30);
    ui.rect(x, y, w, h, pal.paper, 14);
    ui.text('The fishing race: the results', x + w / 2, y + 26, { size: 16, align: 'center' });
    k.ranked.forEach((e, i) => {
      const ry = y + 44 + i * 30;
      medal(x + 22, ry + 6, e.place);
      ui.text(e.name + (e.me ? ' (yours)' : ' · ' + e.who), x + 42, ry + 11, { size: 13, color: e.me ? pal.brick : pal.ink, maxW: w - 120 });
      ui.text(e.n + ' fish', x + w - 14, ry + 11, { size: 13, align: 'right' });
    });
    ui.text(paid.prize ? k.ents[0].name + ' takes $' + paid.prize + '!' : k.ents[0].name + ' finishes ' + ['first', 'second', 'third', 'fourth'][paid.place - 1] + '.', x + w / 2, y + h - 40, { size: 13, align: 'center', color: paid.prize ? pal.teal : pal.ink });
    if (ui.btn(x + w / 2 - 70, y + h - 32, 140, 28, 'OK', { key: 'Enter', size: 13 })) { RB.audio.play('click'); RB.game.go(A.back || 'site', A.backArgs || { site: 'ranch' }); }
  }

  RB.scenes.fishing = {
    // args: { mode: 'trip' | 'race', c (your bird), seed (a race's), back, backArgs }
    enter(args) {
      A = args; S = RB.game.S; t = 0; evI = 0; sayT = 0; paid = null; speedI = RB.game.settings && RB.game.settings.fast ? 1 : 0;
      if (args.mode === 'race') {
        k = FD().makeRace(S, args.c, args.seed || ((Date.now() ^ (Math.random() * 4294967296)) >>> 0) || 1);
        say = 'Four birds on the pier. First to ' + FD().RACE_FISH + ' fish!';
      } else {
        // the trip is worked out and landed now (leaving early changes nothing); the scene plays it back
        const trip = FD().fishTrip(S, args.c, new Rng(((Date.now() ^ (Math.random() * 4294967296)) >>> 0) || 1));
        FD().landTrip(S, trip);
        k = tripContest(args.c, trip);
        say = args.c.name + ' eyes the water...';
        RB.game.save();
      }
      for (const e of k.ents) { e.ph = Math.random(); e.vis = { s: 'deck' }; }
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day');
    },
    update(dt) {
      dtNow = dt * SPEEDS[speedI];
      t += dt; sayT += dt;
      if (!k.done) { if (k.trip) stepTrip(dtNow); else FD().stepRace(k, dtNow); events(false); }
    },
    debug() { return { k, skip }; },
    draw(ctx) {
      const L = lay(), v = L.v;
      ctx.fillStyle = pal.ink; ctx.fillRect(0, 0, v.w, v.h);
      const G = scene(ctx, L);
      drawBirds(ctx, L, G);
      scoreboard(L);
      ui.rect(0, 0, v.w, L.top, pal.ink, 0);
      ui.text(k.trip ? 'Fishing off the pier' : 'The fishing race · first prize $' + FD().RACE_PRIZE[0], 12, 22, { size: 15, color: pal.white, maxW: v.w - 200 });
      ui.text(say || '', 12, 44, { size: 12, color: sayT < 1.2 ? pal.mustard : pal.sand, bold: false, maxW: v.w - 200 });
      if (!k.done) {
        if (ui.btn(v.w - 176, 10, 74, 38, SPEEDS[speedI] + '× speed', { size: 12, fill: pal.soft, color: pal.ink })) { speedI = (speedI + 1) % SPEEDS.length; RB.audio.play('click'); }
        if (ui.btn(v.w - 94, 10, 84, 38, 'Skip', { size: 13, fill: pal.coral, key: 'Escape' })) { RB.audio.play('click'); skip(); }
      } else results();
    },
  };
})();
