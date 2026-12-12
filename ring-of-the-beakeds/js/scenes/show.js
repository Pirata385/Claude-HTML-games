// scenes/show.js — the sideshow, live (sideshow.js runs the contests). The Dash is a race down four
// lanes; High Hop has each bird jump in turn beside a measuring pole; the Pageant walks each bird down
// a red carpet in front of three judges, who hold up their cards. Under the stage a scoreboard keeps
// count. Each bird is drawn at a size that fits its lane or the stage, so a quail and an ostrich can
// share a race; the numbers on the board are what count.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, TAU } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, SS = () => RB.sideshow;

  const SPEEDS = [1, 2, 4];
  const STRIPES = ['#d7372f', '#f4ead5'];
  const BUNTING = ['#e76f51', '#e9b44c', '#2a9d8f', '#6d4c7d', '#7fb069'];
  let S, A, k, t, evI, say, sayT, speedI, paid, judges;

  // each bird's outline standing still (for fitting it to its lane or the stage)
  function bbox(e) {
    if (!e.bb) { const b = RB.pose.bounds(e.P, RB.pose.animPose(e.P, { x: 0, y: 0, f: 1 })); e.bb = { x0: b.x0, x1: b.x1, y0: b.y0, w: b.x1 - b.x0, h: -b.y0 }; }
    return e.bb;
  }
  // a bird at (x, gy) on the ground, at scale sc. o: animPose options (speed, phase, sit, alt, fly, f, headTurn)
  function bird(ctx, e, x, gy, sc, o) {
    ctx.save(); ctx.translate(x, gy); ctx.scale(sc, sc);
    RB.art.drawShadow(ctx, 0, 1, e.P.TL * 0.5 / (1 + (o.alt || 0) / Math.max(20, e.P.TL)));
    RB.art.drawCreature(ctx, e.P, RB.pose.animPose(e.P, Object.assign({ x: 0, y: 0, f: 1, time: t, phase: e.ph || 0 }, o)), common.drawOpts(e.c));
    ctx.restore();
  }
  function lay() {
    const v = ui.view, top = 58, board = v.w < 520 ? 92 : 70;
    return { v, top, stage: { x: 0, y: top, w: v.w, h: v.h - top - board }, board: { x: 0, y: v.h - board, w: v.w, h: board } };
  }

  // ---- the backdrop: a striped tent wall, bunting, and the ground
  function backdrop(ctx, L, ground, low) {
    const s = L.stage, wallH = Math.min(low ? 42 : 70, s.h * (low ? 0.13 : 0.22)), sw = 34;
    ctx.fillStyle = '#f7e9c8'; ctx.fillRect(s.x, s.y, s.w, s.h);
    for (let x = 0, i = 0; x < s.w; x += sw, i++) { ctx.fillStyle = STRIPES[i % 2]; ctx.fillRect(x, s.y, sw, wallH); }
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(s.x, s.y + wallH, s.w, 4);
    // a string of flags
    ctx.strokeStyle = '#5b4636'; ctx.lineWidth = 1.5; ctx.beginPath();
    const fy = s.y + wallH * 0.35, sag = 10;
    for (let x = 0; x <= s.w; x += 6) { const u = (x % 180) / 180; ctx.lineTo(x, fy + Math.sin(u * Math.PI) * sag); }
    ctx.stroke();
    for (let x = 9, i = 0; x < s.w; x += 18, i++) {
      const u = (x % 180) / 180, y = fy + Math.sin(u * Math.PI) * sag, wob = Math.sin(t * 3 + i) * 1.5;
      ctx.fillStyle = BUNTING[i % BUNTING.length]; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x + wob, y + 13); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = ground || '#d9b77a'; ctx.fillRect(s.x, s.y + wallH + 4, s.w, s.h - wallH - 4);
    return s.y + wallH + 4;
  }

  // ---- the Dash
  function drawDash(ctx, L) {
    const y0 = backdrop(ctx, L, '#cf9a5c', true) + 4, s = L.stage, n = k.ents.length, LH = (s.y + s.h - 4 - y0) / n;
    const NW = clamp(s.w * 0.15, 62, 124), X0 = NW, X1 = s.w - 28; // names on the left, then the track
    for (let i = 0; i < n; i++) {
      const e = k.ents[i], ly = y0 + i * LH, gy = ly + LH - 6, bb = bbox(e);
      ctx.fillStyle = i % 2 ? '#c88f52' : '#d19c60'; ctx.fillRect(X0, ly, X1 - X0, LH);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(X0, ly, X1 - X0, 2);
      const sc = Math.min(LH * 0.78 / bb.h, (X1 - X0) * 0.13 / bb.w), bw = bb.w * sc;
      const p = e.d / SS().DASH, nose = X0 + 6 + bw + p * (X1 - X0 - 6 - bw);
      // legs keep time with how fast it goes across the screen
      const px = k.stage === 'run' && e.fin === null ? e.v * k.rate / SS().DASH * (X1 - X0 - bw) : 0;
      e.ph = ((e.ph || 0) + Math.min(6, px / Math.max(6, 1.4 * e.P.LLv * sc)) * dtNow) % 1;
      bird(ctx, e, nose - bb.x1 * sc, gy, sc, { speed: e.fin === null && k.stage === 'run' ? clamp(e.v / e.vt, 0, 1) : 0 });
      ui.rect(4, ly + 3, NW - 10, LH - 6, e.me ? pal.mustard : '#f4ead5', 6);
      ui.text(e.name, 9, ly + LH / 2 - 1, { size: 12, color: pal.ink, maxW: NW - 20 });
      ui.text(e.me ? 'yours' : e.who, 9, ly + LH / 2 + 12, { size: 10, color: pal.grey, bold: false, maxW: NW - 20 });
      if (e.fin !== null) medal(nose + 14, ly + LH / 2, e.place);
    }
    // start and finish lines
    ctx.fillStyle = '#fff'; ctx.fillRect(X0 + 4, y0, 3, LH * n);
    const sq = 7;
    for (let y = y0, r = 0; y < y0 + LH * n; y += sq, r++) for (let c = 0; c < 2; c++) { ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'; ctx.fillRect(X1 + c * sq, y, sq, Math.min(sq, y0 + LH * n - y)); }
    if (k.stage === 'count' || (k.stage === 'run' && k.st < 0.7)) {
      const word = k.stage === 'run' ? 'GO!' : k.st < 0.7 ? 'Ready...' : k.st < 1.4 ? 'Set...' : 'GO!';
      ui.text(word, s.w / 2, s.y + s.h / 2 + 14, { size: 40, align: 'center', color: word === 'GO!' ? pal.coral : pal.ink });
    }
  }
  function medal(x, y, place) {
    const ctx = ui.ctx, col = ['#e9b44c', '#c0c4c8', '#c98a4b', '#8a7f74'][place - 1] || '#8a7f74';
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    ui.text(String(place), x, y + 5, { size: 13, align: 'center', color: pal.ink });
  }

  // ---- High Hop
  function niceStep(pxPerPt) { for (const st of [5, 10, 20, 25, 50, 100, 200, 500]) if (st * pxPerPt >= 24) return st; return 1000; }
  function drawHop(ctx, L) {
    const top = backdrop(ctx, L, '#a8c66c'), s = L.stage, gy = s.y + s.h - 22;
    ctx.fillStyle = '#93b35a'; ctx.fillRect(0, gy, s.w, s.y + s.h - gy);
    const e = k.ents[k.turns[Math.min(k.ti, k.turns.length - 1)]], bb = bbox(e), poleTop = top + 34, room = gy - poleTop;
    const hwMax = e.H * 1.08 / 10 * e.unit, sc = Math.min(room * 0.36 / bb.h, room / (bb.h + hwMax), s.w * 0.3 / bb.w);
    const cx = s.w * 0.56, bw = bb.w * sc;
    // the pole, marked in points (for this bird's size: points are heights over its own body)
    const poleX = cx - bw * 0.5 - 40, pxPerPt = e.unit / 10 * sc, stp = niceStep(pxPerPt), topPt = Math.floor((gy - poleTop) / pxPerPt);
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(poleX - 3, poleTop - 6, 6, gy - poleTop + 6);
    for (let p = stp; p <= topPt; p += stp) { const y = gy - p * pxPerPt; ctx.fillStyle = '#f4ead5'; ctx.fillRect(poleX - 9, y - 1, 18, 2); ui.text(String(p), poleX - 13, y + 4, { size: 10, align: 'right', color: pal.ink, bold: false }); }
    // this bird's best so far, and the day's best, as flags on the pole
    const flag = (pts, col, label) => { const y = gy - pts * pxPerPt; if (y < poleTop) return; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(poleX + 3, y); ctx.lineTo(poleX + 24, y + 6); ctx.lineTo(poleX + 3, y + 12); ctx.closePath(); ctx.fill(); ui.text(label, poleX + 27, y + 10, { size: 10, color: col }); };
    const lead = k.ents.reduce((a, b) => (b.best > a.best ? b : a));
    if (lead.best && lead !== e) flag(lead.best, pal.plum, 'best: ' + lead.name);
    if (e.best) flag(e.best, pal.coral, e.name);
    // the jumper
    let x = cx, o = { speed: 0 };
    const H = SS().HOP;
    if (k.stage === 'walk') { const u = clamp(k.st / H.walk, 0, 1); x = -bw + (cx + bw) * (1 - (1 - u) * (1 - u)); o = { speed: 0.6 * (1 - u) }; e.ph = ((e.ph || 0) + dtNow * 2.5) % 1; }
    else if (k.stage === 'crouch') o = { sit: 0.5 * k.st / H.crouch };
    else if (k.stage === 'air' && k.cur) { const u = clamp(k.st / k.cur.ta, 0, 1); o = { alt: 4 * k.cur.hw * u * (1 - u), fly: e.P.canFly && u < 0.85 ? 1 : 0, flapHz: 18 }; }
    else if (k.stage === 'land') o = { sit: 0.3 * (1 - k.st / H.land) };
    bird(ctx, e, x - (bb.x0 + bb.w / 2) * sc, gy, sc, o);
    if ((k.stage === 'land' || k.stage === 'show') && e.jumps.length) ui.text(e.jumps[e.jumps.length - 1] + ' pts', cx, gy - (e.jumps[e.jumps.length - 1] / 10 * e.unit + bb.h) * sc - 12, { size: 18, align: 'center', color: pal.brick });
    ui.text((e.me ? 'Your ' + e.name : e.name + ' (' + e.who + ')') + ' · jump ' + Math.min(2, e.jumps.length + (k.stage === 'walk' || k.stage === 'crouch' || k.stage === 'air' ? 1 : 0)) + ' of 2', s.w / 2, top + 22, { size: 13, align: 'center' });
  }

  // ---- the Pageant
  function judgeFolk() {
    const w = RB.game.world, out = [];
    for (const [id] of [['k_hatter'], ['k_feed'], ['k_tools']]) { const n = w && w.npcs.find((q) => q.id === id); if (n) { const c = RB.npc.current(S, n); out.push({ P: RB.pheno.express(c.g), clothes: c.clothes, name: c.name }); } else out.push(null); }
    return out;
  }
  function drawPageant(ctx, L) {
    const top = backdrop(ctx, L, '#3b2f45'), s = L.stage, judgeH = Math.min(84, s.h * 0.3), gy = s.y + s.h - judgeH - 8;
    // spotlights and the red carpet
    const e = k.ents[k.turns[Math.min(k.ti, k.turns.length - 1)]], bb = bbox(e), cx = s.w / 2;
    ctx.fillStyle = 'rgba(255,240,190,0.16)';
    for (const sx of [s.w * 0.2, s.w * 0.8]) { ctx.beginPath(); ctx.moveTo(sx - 8, top); ctx.lineTo(sx + 8, top); ctx.lineTo(cx + 90, gy); ctx.lineTo(cx - 90, gy); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#b5232b'; ctx.fillRect(0, gy - 4, s.w, 10); ctx.fillStyle = '#7d161c'; ctx.fillRect(0, gy + 6, s.w, 4);
    const room = gy - top - 30, sc = Math.min(room * 0.8 / bb.h, s.w * 0.32 / bb.w), bw = bb.w * sc, P = SS().PAGE;
    let x = cx, o = { speed: 0 }, f = 1;
    if (k.stage === 'walk') { const u = clamp(k.st / P.walk, 0, 1); x = -bw + (cx + bw) * (1 - (1 - u) * (1 - u) * 0.6 - 0.4 * (1 - u)); o = { speed: 0.35 }; e.ph = ((e.ph || 0) + dtNow * 1.6) % 1; }
    else if (k.stage === 'pose') { f = k.st < P.pose * 0.5 ? -1 : 1; o = { headTurn: Math.sin(k.st * 6) * 0.3, lean: -0.05 }; }
    else if (k.stage === 'judge') o = { headTurn: Math.sin(k.st * 2) * 0.15 };
    else if (k.stage === 'leave') { const u = clamp(k.st / P.leave, 0, 1); x = cx + (s.w + bw - cx) * u * u; o = { speed: 0.35 }; e.ph = ((e.ph || 0) + dtNow * 1.6) % 1; }
    bird(ctx, e, x - f * (bb.x0 + bb.w / 2) * sc, gy, sc, Object.assign({ f }, o));
    ui.text((e.me ? 'Your ' + e.name : e.name + ' (' + e.who + ')') + ' · ' + e.P.species.name + ', ' + common.fmtKg(e.P.weightKg), s.w / 2, top + 22, { size: 13, align: 'center', color: pal.white, maxW: s.w - 16 });
    ui.text('Today the judges want ' + { big: 'size', tiny: 'something dainty', bright: 'bright colours', odd: 'the bizarre' }[k.day.taste] + '.', s.w / 2, top + 38, { size: 11, align: 'center', color: pal.sand, bold: false });
    // the judges' table, and their cards
    const jw = Math.min(150, (s.w - 24) / 3), jy = gy + 12;
    ctx.fillStyle = '#5b4636'; ctx.fillRect(0, jy + judgeH * 0.55, s.w, judgeH * 0.45 + 4);
    judges = judges || judgeFolk();
    SS().JUDGES.forEach((jd, j) => {
      const jx = s.w / 2 + (j - 1) * (jw + 8) - jw / 2, folk = judges[j];
      if (folk) RB.art.drawFitted(ctx, folk.P, jx, jy, 46, judgeH * 0.62, { clothes: folk.clothes, time: t });
      ui.text(jd[0], jx + 50, jy + judgeH * 0.55 + 16, { size: 10, color: pal.sand, bold: false, maxW: jw - 50 });
      const card = e.cards[j];
      if (card !== undefined && (k.stage === 'judge' || k.stage === 'leave')) {
        const cw = 34, ch = 38, up = Math.min(1, (k.stage === 'judge' ? k.st - j * P.card : 9) * 4);
        ui.rect(jx + 50, jy + 2 - up * 4, cw, ch, pal.white, 4);
        ui.text(String(card), jx + 50 + cw / 2, jy + 29 - up * 4, { size: 22, align: 'center', color: card >= 8 ? pal.brick : pal.ink });
      }
    });
  }

  // ---- the scoreboard under the stage
  function scoreboard(L) {
    const b = L.board, n = k.ents.length, cw = b.w / n, cur = k.id === 'dash' ? -1 : k.turns[Math.min(k.ti, k.turns.length - 1)];
    ui.rect(0, b.y, b.w, b.h, pal.ink, 0);
    k.ents.forEach((e, i) => {
      const x = i * cw, on = e.i === cur && !k.done;
      ui.rect(x + 3, b.y + 4, cw - 6, b.h - 8, e.me ? '#5a4a22' : on ? '#2f4a5a' : '#2c2a33', 8);
      const ps = Math.min(b.h - 16, cw * 0.32);
      common.portrait(e.c, x + 7, b.y + 8, ps, ps, { fill: e.me ? pal.mustard : pal.soft });
      const tx = x + 12 + ps, tw = cw - ps - 18;
      ui.text(e.name, tx, b.y + 22, { size: 12, color: pal.white, maxW: tw });
      ui.text(e.me ? 'yours' : e.who, tx, b.y + 36, { size: 10, color: pal.sand, bold: false, maxW: tw });
      ui.text(SS().scoreText(k, e), tx, b.y + 54, { size: 13, color: e.me ? pal.mustard : pal.white, maxW: tw });
      if (k.done || (k.id === 'dash' && e.fin !== null)) medal(x + cw - 18, b.y + 18, e.place);
    });
  }

  // ---- the end: the order, and the prize
  function results() {
    if (!paid) {
      paid = SS().settle(S, k);
      RB.audio.play(paid.won ? 'win' : 'lose');
      ST.fameCheck(S); common.checkAch(S); RB.game.save();
    }
    const v = ui.view, w = Math.min(360, v.w - 24), h = 96 + k.ranked.length * 30;
    const x = (v.w - w) / 2, y = Math.max(64, (v.h - h) / 2 - 30);
    ui.rect(x, y, w, h, pal.paper, 14);
    ui.text(k.sh.name + ': the results', x + w / 2, y + 26, { size: 16, align: 'center' });
    k.ranked.forEach((e, i) => {
      const ry = y + 44 + i * 30;
      medal(x + 22, ry + 6, e.place);
      ui.text(e.name + (e.me ? ' (yours)' : ' · ' + e.who), x + 42, ry + 11, { size: 13, color: e.me ? pal.brick : pal.ink, maxW: w - 120 });
      ui.text(SS().scoreText(k, e), x + w - 14, ry + 11, { size: 13, align: 'right' });
    });
    ui.text(paid.won ? k.ents[0].name + ' wins $' + paid.prize + '!' : k.ents[0].name + ' did not place first.', x + w / 2, y + h - 40, { size: 13, align: 'center', color: paid.won ? pal.teal : pal.ink });
    if (ui.btn(x + w / 2 - 70, y + h - 32, 140, 28, 'OK', { key: 'Enter', size: 13 })) { RB.audio.play('click'); RB.game.go(A.back || 'site', A.backArgs || { site: 'carnival' }); }
  }

  // the commentator and the sounds, from the contest's events
  const SOUND = { go: 'whistle', first: 'cheer', jump: 'whoosh', land: 'thud', card: 'tick' };
  function events(quiet) {
    while (evI < k.events.length) {
      const ev = k.events[evI++];
      say = ev.text; sayT = 0;
      if (!quiet && SOUND[ev.kind]) RB.audio.play(SOUND[ev.kind]);
    }
  }

  let dtNow = 0;
  RB.scenes.show = {
    // args: { show: 'dash' | 'hop' | 'pageant', c (your bird), day (economy.showOfDay), back, backArgs }
    enter(args) {
      A = args; S = RB.game.S; t = 0; evI = 0; sayT = 0; paid = null; judges = null;
      // a fresh seed for every contest: nothing is settled before the start
      const seed = (RB.core.hashStr(args.show + ':' + S.day) ^ S.seed ^ Math.floor(Math.random() * 4294967296) ^ Date.now()) >>> 0;
      k = SS().make(S, args.show, args.c, args.day, seed || 1);
      say = k.id === 'dash' ? 'Four birds on the line...' : k.id === 'hop' ? 'Two jumps each. The best one counts.' : 'Walk the carpet. Three judges, ten points each.';
      speedI = RB.game.settings && RB.game.settings.fast ? 1 : 0;
      RB.audio.setTune('arena');
    },
    update(dt) {
      dtNow = dt * SPEEDS[speedI];
      t += dt; sayT += dt;
      if (!k.done) { SS().step(k, dtNow); events(false); }
    },
    debug() { return { k, skip: () => { SS().runOut(k); events(true); }, speed: () => SPEEDS[speedI] }; },
    draw(ctx) {
      const L = lay(), v = L.v;
      ctx.fillStyle = pal.ink; ctx.fillRect(0, 0, v.w, v.h);
      if (k.id === 'dash') drawDash(ctx, L); else if (k.id === 'hop') drawHop(ctx, L); else drawPageant(ctx, L);
      scoreboard(L);
      // header: the contest, the prize, the commentator
      ui.rect(0, 0, v.w, L.top, pal.ink, 0);
      ui.text(k.sh.name + ' · prize $' + k.sh.prize, 12, 22, { size: 15, color: pal.white, maxW: v.w - 200 });
      ui.text(say || '', 12, 44, { size: 12, color: sayT < 1.2 ? pal.mustard : pal.sand, bold: false, maxW: v.w - 200 });
      if (!k.done) {
        if (ui.btn(v.w - 176, 10, 74, 38, SPEEDS[speedI] + '× speed', { size: 12, fill: pal.soft, color: pal.ink })) { speedI = (speedI + 1) % SPEEDS.length; RB.audio.play('click'); }
        if (ui.btn(v.w - 94, 10, 84, 38, 'Skip', { size: 13, fill: pal.coral, key: 'Escape' })) { RB.audio.play('click'); SS().runOut(k); events(true); }
      } else results();
    },
  };
})();
