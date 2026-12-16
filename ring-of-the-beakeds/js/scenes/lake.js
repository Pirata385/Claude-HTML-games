// scenes/lake.js — fishing from the boat (angling.js runs the rules). A slice of the water under the
// boat: the shallows, the middle and the deep water, with schools of fish swimming at their depths.
// Tap a bird of the fishing cabin (along the bottom), then a school: the bird dives down to it, fishes
// and swims back up with its catch, which goes into the boat's hold. The clock runs as on the map.
// Beside the cabin, the Fishing Ranch's bait and chum go over the side (angling.js: BAIT, CHUM), and a
// fish finder aboard brings the big fish (FINDER).
// args: { kind: 'lake' | 'sea' }
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp, TAU, Rng } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, AN = () => RB.angling;

  const COL = {
    minnow: '#c9d6de', tilapia: '#8d9ca2', carp: '#d9a441', peacockbass: '#7aa63f', catfish: '#6b5d4f', arapaima: '#b0503d',
    sardine: '#c7d3dc', mackerel: '#4f7f8f', squid: '#e0a5ae', snapper: '#d0533f', grouper: '#8a7650', tuna: '#3f5f8a', swordfish: '#4a6fa0', oyster: '#d8cfc0',
  };
  const LEN = [0, 7, 10, 14, 22]; // a fish's length on screen, by size
  let S, kind, rng, t, schools, trips, sel, spawnT, bbs;

  const aboard = () => ST.at(S, 'fish');
  // bait and chum scattered today, and until when they work (S.lure: { day, bait, chum }, in hours of the clock)
  const lure = () => (S.lure && S.lure.day === S.day ? S.lure : null);
  const working = (id) => { const l = lure(); return !!(l && S.time < (l[id] || 0)); };
  const opts = () => ({ bait: working('bait'), chum: working('chum'), finder: ST.count(S, 'finder') > 0 });
  const newSchool = () => { const sc = AN().schools(kind, rng, 1, schools, opts())[0]; sc.chummed = working('chum'); schools.push(sc); };
  function scatter(id) {
    const msg = AN().scatter(S, id);
    if (msg) { ui.toast(msg, pal.coral); RB.audio.play('error'); return; }
    const l = lure() || (S.lure = { day: S.day });
    l[id] = Math.max(S.time, l[id] || 0) + (id === 'bait' ? AN().BAIT : AN().CHUM).hours;
    if (id === 'bait') { if (schools.length < AN().water(kind, opts()).count) newSchool(); spawnT = 0; ui.toast('The bait spreads out in the water: here they come.', pal.teal); }
    else { // the schools already here get their share too
      for (const sc of schools) if (!sc.chummed) { sc.n = Math.ceil(sc.n * AN().CHUM.bigger); sc.chummed = true; }
      ui.toast('Chum over the side: every school grows half as big again.', pal.teal);
    }
    RB.audio.play('splash'); RB.game.save();
  }
  const busy = (c) => trips.some((q) => q.c === c);
  const idle = () => aboard().filter((c) => !busy(c) && !AN().canFish(S, c));

  function lay() {
    const v = ui.view, top = 50, strip = v.w < 520 ? 96 : 84;
    const surf = top + 34, bottom = v.h - strip - 6;
    return { v, top, strip, surf, bottom, water: bottom - surf };
  }
  const schoolAt = (L, s) => ({ x: 24 + s.x * (L.v.w - 48), y: L.surf + 14 + s.depth * (L.water - 40) });
  const boatX = (L) => L.v.w / 2;

  // what one of your birds would make of a school: '' or why not
  function reach(c, s) {
    const st = AN().stats(c, S), F = AN().FISH[s.fish];
    if (s.depth * 100 > st.depth + 5) return 'too deep';
    if (st.capacity < AN().SIZE_CAP[F.size]) return 'too big';
    return '';
  }

  // ---- sending a bird, and bringing it back
  function send(s) {
    if (!ST.holdRoom(S)) { ui.toast('The hold is full (' + ST.holdCap(S) + ' fish). Sell the catch at the Fishing Ranch, or get a bigger hold at Biu\'s Garage.', pal.coral); RB.audio.play('error'); return; }
    if (!aboard().length) { ui.toast('The fishing cabin is empty. Put a fishing bird aboard first.', pal.coral); RB.audio.play('error'); return; }
    let c = sel && aboard().includes(sel) ? sel : null;
    if (!c || busy(c)) c = idle().find((b) => !reach(b, s)) || idle()[0] || null;
    if (!c) { ui.toast(aboard().length > 1 ? 'Everyone is out fishing.' : aboard()[0].name + (busy(aboard()[0]) ? ' is out fishing.' : ': ' + AN().canFish(S, aboard()[0])), pal.coral); RB.audio.play('error'); return; }
    const why = AN().canFish(S, c);
    if (why) { ui.toast(why, pal.coral); RB.audio.play('error'); return; }
    const out = AN().trip(S, c, s, rng);
    trips.push({ c, s, out, t: 0, secs: out.secs });
    sel = c;
    RB.audio.play('whoosh');
  }
  function home(q) {
    const c = q.c, out = q.out, s = q.s;
    trips.splice(trips.indexOf(q), 1);
    const r = AN().land(S, c, out);
    s.n -= out.fish.length + out.eaten.length + out.escaped;
    if (s.n <= 0 && schools.includes(s)) schools.splice(schools.indexOf(s), 1);
    if (out.why) { ui.toast(c.name + ' comes back up: ' + out.why + '.', pal.coral); RB.audio.play('tick'); }
    else if (!out.fish.length) ui.toast(c.name + ' comes back empty' + (out.eaten.length ? ', and fed: it swallowed ' + out.eaten.length + ' (a fishing collar stops that)' : '') + '.', pal.grey);
    else {
      const name = RB.items.ITEMS[s.fish].name.toLowerCase();
      let msg = c.name + ' brings back ' + out.fish.length + ' ' + name + (out.fish.length > 1 && !/s$/.test(name) ? 's' : '') + '.';
      if (out.eaten.length) msg += ' It swallowed ' + out.eaten.length + ' on the way (a fishing collar stops that).';
      if (r.over) msg += ' The hold is full: ' + r.over + ' went back in the water.';
      ui.toast(msg, r.over ? pal.coral : pal.teal);
      RB.audio.play('coin');
    }
    RB.game.save();
  }
  function leave() {
    for (const q of trips.slice()) home(q); // leaving early changes nothing: they bring back what they had
    ST.fameCheck(S); common.checkAch(S); RB.game.save();
    RB.game.go('map');
  }

  // ---- drawing
  function water(ctx, L) {
    const v = L.v, night = ST.isNightTime ? ST.isNightTime(S.time) : S.time >= 19;
    const sky = ctx.createLinearGradient(0, L.top, 0, L.surf);
    sky.addColorStop(0, night ? '#1d2747' : '#8fd0e8'); sky.addColorStop(1, night ? '#2f3d63' : '#d8f0f4');
    ctx.fillStyle = sky; ctx.fillRect(0, L.top, v.w, L.surf - L.top);
    const deep = kind === 'sea' ? ['#3f9bb8', '#1f5f86', '#0c2f4e'] : ['#5fae9c', '#2f7b78', '#164a4c'];
    const g = ctx.createLinearGradient(0, L.surf, 0, L.bottom);
    g.addColorStop(0, deep[0]); g.addColorStop(0.5, deep[1]); g.addColorStop(1, deep[2]);
    ctx.fillStyle = g; ctx.fillRect(0, L.surf, v.w, L.bottom - L.surf);
    // the bottom: weed on a lake, rocks at sea
    ctx.fillStyle = kind === 'sea' ? '#0a2236' : '#11372f'; ctx.fillRect(0, L.bottom - 6, v.w, 6);
    ctx.strokeStyle = kind === 'sea' ? 'rgba(160,140,110,0.35)' : 'rgba(90,150,80,0.5)'; ctx.lineWidth = 2;
    for (let x = 14; x < v.w; x += 37) { const h = 14 + (x * 7) % 22, sw = Math.sin(t * 1.3 + x) * 4; ctx.beginPath(); ctx.moveTo(x, L.bottom - 4); ctx.quadraticCurveTo(x + sw, L.bottom - h / 2, x + sw * 1.6, L.bottom - h); ctx.stroke(); }
    // the bands of depth, named down the left
    for (let i = 0; i < 3; i++) {
      const b = AN().BANDS[i], y0 = L.surf + b[1] * L.water;
      if (i) { ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(v.w, y0); ctx.stroke(); ctx.setLineDash([]); }
      ui.text(b[0], 8, y0 + 15, { size: 10, color: 'rgba(255,255,255,0.75)', bold: false });
    }
    // the surface, and light from above
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= v.w; x += 8) ctx.lineTo(x, L.surf + Math.sin(t * 2 + x * 0.05) * 1.5);
    ctx.stroke();
    if (night) { ctx.fillStyle = 'rgba(10,16,40,0.35)'; ctx.fillRect(0, L.surf, v.w, L.bottom - L.surf); }
  }
  function boat(ctx, L) {
    const x = boatX(L), y = L.surf + Math.sin(t * 2.2) * 1.5;
    ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.moveTo(x - 54, y - 12); ctx.lineTo(x + 58, y - 12); ctx.lineTo(x + 40, y + 8); ctx.lineTo(x - 46, y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f8a7a'; ctx.fillRect(x - 50, y - 6, 102, 3);
    ctx.fillStyle = '#e46a4f'; ctx.fillRect(x - 30, y - 30, 40, 18); ctx.fillStyle = '#cde8f0'; ctx.fillRect(x - 24, y - 26, 12, 8); ctx.fillRect(x - 6, y - 26, 12, 8);
  }
  function fishShape(ctx, x, y, len, col, f, wig) {
    ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, len / 2, len / 4.2, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-len / 2 + 1, 0); ctx.lineTo(-len / 2 - len / 3, -len / 4 + wig); ctx.lineTo(-len / 2 - len / 3, len / 4 + wig); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(len / 3.2, -len / 14, Math.max(0.8, len / 14), 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawSchools(ctx, L) {
    const me = sel && aboard().includes(sel) ? sel : idle()[0];
    for (const s of schools) {
      const p = schoolAt(L, s), F = AN().FISH[s.fish], len = LEN[F.size], shown = Math.min(s.n, 9);
      const drift = Math.sin(t * 0.4 + s.x * 9) * 18;
      for (let i = 0; i < shown; i++) {
        const a = i * 2.39996 + s.x * 5, r = shown > 1 ? 6 + (i % 4) * len * 0.45 : 0, f = Math.sin(t * 0.4 + s.x * 9 + 1.57) > 0 ? 1 : -1;
        fishShape(ctx, p.x + drift + Math.cos(a + t * 0.6) * r * 1.4, p.y + Math.sin(a + t * 0.6) * r * 0.5, len, COL[s.fish] || '#ccc', f, Math.sin(t * 8 + i) * 1.5);
      }
      const why = me ? reach(me, s) : '';
      const label = RB.items.ITEMS[s.fish].name + ' ×' + s.n;
      const ly = s.depth > 0.7 ? p.y - len - (why ? 20 : 8) : p.y + len + 16; // deep schools are named above, clear of the cabin
      ui.text(label, p.x + drift, ly, { size: 10, align: 'center', color: why ? '#ffb4a2' : pal.white, bold: false });
      if (why) ui.text(why, p.x + drift, ly + 12, { size: 9, align: 'center', color: '#ffb4a2', bold: false });
      if (ui.tapIn(p.x + drift - 44, p.y - 26, 88, 56 + len)) send(s);
    }
  }
  function bbox(c) {
    if (!bbs.has(c)) { const P = ST.pheno(c), b = RB.pose.bounds(P, RB.pose.animPose(P, { x: 0, y: 0, f: 1 })); bbs.set(c, { w: b.x1 - b.x0, h: -b.y0 }); }
    return bbs.get(c);
  }
  // a bird on its way down to a school, fishing there, and on its way back up
  function drawTrips(ctx, L) {
    for (const q of trips) {
      const a = { x: boatX(L), y: L.surf + 4 }, p = schoolAt(L, q.s), u = q.t / q.secs;
      let x, y, f = p.x >= a.x ? 1 : -1;
      if (q.out.why) { const k = Math.sin(clamp(u, 0, 1) * Math.PI); x = a.x + (p.x - a.x) * k * 0.6; y = a.y + (p.y - a.y) * k * 0.6; }
      else if (u < 0.3) { const k = u / 0.3; x = a.x + (p.x - a.x) * k; y = a.y + (p.y - a.y) * k; }
      else if (u < 0.75) { x = p.x + Math.sin(t * 3) * 14; y = p.y + Math.cos(t * 2.3) * 6; f = Math.cos(t * 3) > 0 ? 1 : -1; }
      else { const k = (u - 0.75) / 0.25; x = p.x + (a.x - p.x) * k; y = p.y + (a.y - p.y) * k; f = -f; }
      const P = ST.pheno(q.c), bb = bbox(q.c), sc = 30 / Math.max(1, Math.max(bb.h, bb.w * 0.8));
      // the bubbles it leaves
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 3; i++) { const by = y - 8 - ((t * 30 + i * 9) % 26); ctx.beginPath(); ctx.arc(x + Math.sin(t * 5 + i) * 3, by, 1.6, 0, TAU); ctx.fill(); }
      ctx.save(); ctx.translate(x, y + bb.h * sc * 0.4); ctx.scale(sc * f, sc);
      RB.art.drawCreature(ctx, P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: t, phase: 0, fly: 1, alt: 0 }), common.drawOpts(q.c));
      ctx.restore();
      if (u > 0.75 && q.out.fish.length) fishShape(ctx, x + 10 * f, y - 4, LEN[AN().FISH[q.s.fish].size], COL[q.s.fish] || '#ccc', f, 0);
    }
  }
  // the bait and the chum, at the right of the cabin: how many in the bag, or how long they still work
  function lures(L, x, y0, w) {
    const h = (L.strip - 18) / 2;
    [['bait', 'Bait'], ['chum', 'Chum']].forEach(([id, name], i) => {
      const on = working(id), n = ST.count(S, id), mins = on ? Math.ceil((lure()[id] - S.time) * 60) : 0;
      const label = on ? name + ' ' + mins + 'm' : name + ' ×' + ST.fmtCount(n);
      if (ui.btn(x, y0 + 6 + i * (h + 6), w, h, label, { icon: id === 'bait' ? 'worm' : 'bucket', size: 11, fill: on ? '#2f8a7a' : n ? '#8a5a3a' : '#4a4652' })) { RB.audio.play('click'); scatter(id); }
    });
  }
  function cabin(L) {
    const v = L.v, y0 = v.h - L.strip, list = aboard(), side = 96;
    ui.rect(0, y0, v.w, L.strip, pal.ink, 0);
    lures(L, v.w - side, y0, side - 6);
    if (!list.length) {
      ui.para('The fishing cabin is empty. Put a fishing bird aboard: from its card in the yard, or from the truck\'s cage on the map.', 12, y0 + 12, v.w - 24 - side, { size: 12, color: pal.sand });
      return;
    }
    const cw = Math.min(170, (v.w - 8 - side) / list.length);
    list.forEach((c, i) => {
      const x = 4 + i * cw, on = c === sel, q = trips.find((r) => r.c === c), why = AN().canFish(S, c);
      ui.rect(x + 2, y0 + 6, cw - 4, L.strip - 12, on ? '#5a4a22' : '#2c2a33', 8);
      const ps = Math.min(L.strip - 24, cw * 0.36);
      common.portrait(c, x + 7, y0 + 12, ps, ps, { fill: on ? pal.mustard : pal.soft });
      const tx = x + 12 + ps, tw = cw - ps - 18;
      ui.text(c.name, tx, y0 + 26, { size: 12, color: pal.white, maxW: tw });
      if (q) { ui.text('Fishing...', tx, y0 + 42, { size: 10, color: pal.sand, bold: false, maxW: tw }); ui.bar(tx, y0 + 50, tw, 6, q.t / q.secs, pal.mustard, '#444'); }
      else ui.text(why || 'Ready', tx, y0 + 42, { size: 10, color: why ? '#ffb4a2' : pal.teal, bold: false, maxW: tw });
      const st = AN().stats(c, S);
      ui.text('Prec ' + st.precision + ' · Qty ' + st.quantity + ' · Depth ' + st.depth, tx, y0 + 68, { size: 9, color: pal.sand, bold: false, maxW: tw });
      if (ui.tapIn(x, y0, cw, L.strip)) { sel = c; RB.audio.play('click'); }
      if (i < 9 && RB.input.hit('Digit' + (i + 1))) sel = c;
    });
  }

  RB.scenes.lake = {
    enter(args) {
      S = RB.game.S; kind = (args && args.kind) || 'lake'; t = 0; trips = []; sel = null; spawnT = 0; bbs = new Map();
      rng = new Rng(((Date.now() ^ (Math.random() * 4294967296)) >>> 0) || 1);
      schools = AN().schools(kind, rng, AN().water(kind, {}).count, null, { finder: opts().finder });
      sel = idle()[0] || null;
      RB.audio.setTune(S.time >= 19 ? 'night' : 'day');
    },
    update(dt) {
      t += dt;
      // the clock runs as on the map; at dawn the map takes over (the night passes, the new day starts)
      S.time += dt * ST.timeRate(S);
      if (S.time >= 30) { leave(); return; }
      for (const q of trips.slice()) { q.t += dt; if (q.t >= q.secs) home(q); }
      spawnT += dt;
      const w = AN().water(kind, opts()); // bait brings them faster, and more at a time
      if (spawnT >= w.respawn) { spawnT = 0; if (schools.length < w.count) newSchool(); }
    },
    debug() { return { schools, trips, send, home, leave, scatter }; },
    draw(ctx) {
      const L = lay(), v = L.v;
      ctx.fillStyle = pal.ink; ctx.fillRect(0, 0, v.w, v.h);
      water(ctx, L);
      boat(ctx, L);
      drawSchools(ctx, L);
      drawTrips(ctx, L);
      cabin(L);
      ui.rect(0, 0, v.w, L.top, pal.ink, 0);
      ui.text(kind === 'sea' ? 'Fishing at sea' : 'Fishing on the lake', 12, 21, { size: 15, color: pal.white, maxW: v.w - 200 });
      const hh = Math.floor(S.time) % 24, mm = Math.floor((S.time % 1) * 60);
      ui.text('Day ' + S.day + ' · ' + hh + ':' + String(mm).padStart(2, '0') + ' · Hold ' + ST.fishCount(S) + '/' + ST.holdCap(S) + (opts().finder ? ' · fish finder on' : '') + ' · tap a bird, then a school', 12, 40, { size: 11, color: ST.holdRoom(S) ? pal.sand : '#ffb4a2', bold: false, maxW: v.w - 110 });
      if (ui.btn(v.w - 92, 8, 82, 34, 'Leave', { icon: 'left', fill: pal.coral, size: 13, key: 'Escape' })) { RB.audio.play('click'); leave(); }
    },
  };
})();
