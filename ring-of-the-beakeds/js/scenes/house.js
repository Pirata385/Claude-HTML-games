// scenes/house.js — inside the house, two rooms. The birds of prey's: their cages (four, the first
// kept for the bird that is yours for good, Flecha), and the truck's hawk box (three), which the birds
// that hunt out on the map ride in, apart from the birds in the truck's cage. The fishing birds': a
// tiled pool with four places, and the boat's fishing cabin, whose birds go out fishing on the boat.
// Tap a bird for its card, and move it between the house, the truck and the yard; or bring one in.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { TAU } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state, common = RB.common, FD = () => RB.field;
  let S, t, room = 0; // 0: the birds of prey's room, 1: the fishing birds'

  function moveTo(c, to) {
    const msg = ST.move(S, c, to);
    if (msg) { ui.toast(msg, pal.coral); RB.audio.play('error'); return false; }
    RB.audio.play('click'); RB.game.save();
    return true;
  }
  const actions = (c) => [
    c.at !== 'hawk' && { label: 'Hawk box', icon: 'glove', fill: '#8a5a34', fn: () => moveTo(c, 'hawk') },
    c.at !== 'house' && { label: 'House cage', icon: 'home', fill: '#8a5a34', fn: () => moveTo(c, 'house') },
    c.at !== 'home' && { label: 'To yard', icon: 'home', fill: pal.teal, fn: () => moveTo(c, 'home') },
    c.at !== 'cage' && { label: 'Truck cage', icon: 'truck', fill: pal.teal, fn: () => moveTo(c, 'cage') },
  ].filter(Boolean);
  const fishActions = (c) => [
    c.at !== 'fish' && { label: 'Fishing cabin', icon: 'fish', fill: '#2f6f8f', fn: () => moveTo(c, 'fish') },
    c.at !== 'pool' && { label: 'Fishing room', icon: 'home', fill: '#2f6f8f', fn: () => moveTo(c, 'pool') },
    c.at !== 'home' && { label: 'To yard', icon: 'home', fill: pal.teal, fn: () => moveTo(c, 'home') },
    c.at !== 'cage' && { label: 'Truck cage', icon: 'truck', fill: pal.teal, fn: () => moveTo(c, 'cage') },
  ].filter(Boolean);
  const isFisher = (c) => !c.person && RB.angling.isFisher(ST.pheno(c));
  // the birds of prey (or the fishing birds) out in the yard or in the truck's cage, that could come in;
  // a fishing bird can come from the boat's cabin to the room, or the other way
  const outside = (to) => (to === 'hawk' || to === 'house'
    ? S.birds.filter((c) => (c.at === 'home' || c.at === 'cage') && FD().isRaptor(c))
    : S.birds.filter((c) => (c.at === 'home' || c.at === 'cage' || c.at === (to === 'pool' ? 'fish' : 'pool')) && isFisher(c)));
  const INTO = { hawk: 'Into the hawk box', house: 'Into a house cage', pool: 'Into the fishing room', fish: 'Into the fishing cabin' };
  function bringIn(to) {
    const list = outside(to);
    if (!list.length) { ui.toast(to === 'hawk' || to === 'house' ? 'No bird of prey in the yard or the truck\'s cage.' : 'No fishing bird in the yard, the truck\'s cage or the ' + (to === 'pool' ? 'fishing cabin.' : 'fishing room.'), pal.coral); return; }
    common.pick(INTO[to], list, (c) => moveTo(c, to), () => ({ text: '', ok: true, label: 'Bring in' }));
  }

  // one place for a bird of prey: an arched wire cage in the house, or a slot of the hawk box
  function slot(ctx, x, y, w, h, c, label, box) {
    if (box) { ui.rect(x, y, w, h, '#7d5a37', 8); ui.rect(x + 4, y + 4, w - 8, h - 8, '#5b4128', 6); }
    else {
      ctx.fillStyle = 'rgba(35,49,74,0.08)'; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w * 0.4); ctx.arc(x + w / 2, y + w * 0.4, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    }
    // the perch
    ctx.fillStyle = '#96693f'; ctx.fillRect(x + w * 0.15, y + h * 0.78, w * 0.7, 5);
    if (c) {
      const P = ST.pheno(c);
      RB.art.drawFitted(ctx, P, x + 6, y + 10, w - 12, h * 0.74, Object.assign({ time: t, f: 1 }, common.drawOpts(c)));
      const wind = FD().staminaNow(S, c);
      ui.bar(x + 8, y + h - 14, w - 16, 5, wind, wind < FD().STAM_MIN ? pal.coral : pal.teal);
    }
    if (!box) { // the bars, over the bird
      ctx.strokeStyle = 'rgba(35,49,74,0.55)'; ctx.lineWidth = 1.5;
      for (let i = 1; i < 6; i++) { const bx = x + i * w / 6; ctx.beginPath(); ctx.moveTo(bx, y + h); ctx.lineTo(bx, y + w * 0.4 - Math.sqrt(Math.max(0, (w / 2) ** 2 - (bx - x - w / 2) ** 2))); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x + w / 2, y + w * 0.4, w / 2, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#5b4128'; ctx.fillRect(x - 4, y + h, w + 8, 8);
    }
    ui.text(c ? c.name : label, x + w / 2, y + h + (box ? 16 : 24), { size: 12, align: 'center', color: c ? pal.ink : pal.grey, maxW: w + 6 });
    if (c && ui.tapIn(x, y, w, h)) { RB.audio.play('click'); common.card(c, actions); }
    else if (!c && ui.tapIn(x, y, w, h)) bringIn(box ? 'hawk' : 'house');
  }

  // one place for a fishing bird: a tiled ledge over the pool in the house, or a seat of the boat's cabin
  function poolSlot(ctx, x, y, w, h, c, label, cabin) {
    if (cabin) { ui.rect(x, y, w, h, '#2f6f8f', 8); ui.rect(x + 4, y + 4, w - 8, h - 8, '#24566f', 6); ctx.fillStyle = '#c9a36b'; ctx.fillRect(x + w * 0.12, y + h * 0.8, w * 0.76, 5); }
    else {
      ui.rect(x, y, w, h, '#dfeef1', 8); // the tiles
      ctx.strokeStyle = 'rgba(47,111,143,0.18)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * w / 4, y + 4); ctx.lineTo(x + i * w / 4, y + h * 0.7); ctx.stroke(); }
      for (let j = 1; j < 4; j++) { ctx.beginPath(); ctx.moveTo(x + 4, y + j * h * 0.7 / 4); ctx.lineTo(x + w - 4, y + j * h * 0.7 / 4); ctx.stroke(); }
      ui.rect(x + 4, y + h * 0.7, w - 8, h * 0.26, '#4f9fc0', 6); // the water, and a ripple on it
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const px = x + 10 + i * (w - 20) / 12, py = y + h * 0.79 + Math.sin(t * 2 + i * 0.9 + x * 0.05) * 1.6; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
    }
    if (c) RB.art.drawFitted(ctx, ST.pheno(c), x + 6, y + 8, w - 12, h * (cabin ? 0.72 : 0.64), Object.assign({ time: t, f: 1 }, common.drawOpts(c)));
    ui.text(c ? c.name : label, x + w / 2, y + h + 16, { size: 12, align: 'center', color: c ? pal.ink : pal.grey, maxW: w + 6 });
    if (c && ui.tapIn(x, y, w, h)) { RB.audio.play('click'); common.card(c, fishActions); }
    else if (!c && ui.tapIn(x, y, w, h)) bringIn(cabin ? 'fish' : 'pool');
  }
  // the fishing birds' room: the pool's places, then the boat's fishing cabin (1 to 6 seats, by its upgrade)
  function fishRoom(ctx, v) {
    const n = ST.FISH_ROOM, gap = 14, cw = Math.max(56, Math.min(140, (v.w - 24 - (n - 1) * gap) / n, (v.h - 240) / 2.05)), ch = cw * 1.1, x0 = (v.w - (n * cw + (n - 1) * gap)) / 2;
    let y = 106;
    ui.text('The fishing room', x0, y + 10, { size: 13 }); y += 22;
    const pool = ST.at(S, 'pool');
    for (let k = 0; k < n; k++) poolSlot(ctx, x0 + k * (cw + gap), y, cw, ch, pool[k] || null, 'Empty: tap', false);
    y += ch + 30;
    const m = ST.cabinCap(S), bw = Math.min(cw, (v.w - 24 - (m - 1) * gap) / m), bh = bw * 0.95, bx0 = (v.w - (m * bw + (m - 1) * gap)) / 2;
    ui.text('The boat\'s fishing cabin', bx0, y + 10, { size: 13 }); y += 22;
    const cabin = ST.at(S, 'fish');
    for (let k = 0; k < m; k++) poolSlot(ctx, bx0 + k * (bw + gap), y, bw, bh, cabin[k] || null, 'Empty: tap', true);
  }

  RB.scenes.house = {
    enter() { S = RB.game.S; t = 0; RB.audio.setTune(S.time >= 19 ? 'night' : 'day'); },
    update(dt) {
      t += dt;
      S.time = Math.min(29.95, S.time + dt * ST.timeRate(S)); // time passes indoors too (the next day starts back outside)
    },
    debug() { return { moveTo, bringIn, setRoom: (k) => { room = k; } }; },
    draw(ctx) {
      const v = ui.view, night = S.time >= 19;
      // the room: a wall of planks, a window, the floor
      ctx.fillStyle = '#e8d4b0'; ctx.fillRect(0, 0, v.w, v.h);
      ctx.fillStyle = 'rgba(150,105,63,0.18)'; for (let x = 0; x < v.w; x += 34) ctx.fillRect(x, 0, 2, v.h);
      ctx.fillStyle = '#b98a5a'; ctx.fillRect(0, v.h - 40, v.w, 40);
      const wx = v.w - 130, wy = 70;
      ctx.fillStyle = night ? '#23314a' : '#bfe6ef'; ctx.fillRect(wx, wy, 96, 70);
      if (night) { ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(wx + 70, wy + 22, 9, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = '#7d5a37'; ctx.lineWidth = 5; ctx.strokeRect(wx, wy, 96, 70); ctx.beginPath(); ctx.moveTo(wx + 48, wy); ctx.lineTo(wx + 48, wy + 70); ctx.stroke();
      // the header
      ui.rect(0, 0, v.w, 54, pal.ink, 0);
      ui.text(room ? 'The house: your fishing birds' : 'The house: your birds of prey', 12, 22, { size: 15, color: pal.white, maxW: v.w - 120 });
      ui.text(room ? 'Tap a bird to move it. Only the fishing cabin\'s birds go out on the boat.' : 'Tap a bird to move it. Only the hawk box\'s birds hunt out on the map.', 12, 42, { size: 11, color: pal.sand, bold: false, maxW: v.w - 120 });
      if (ui.btn(v.w - 96, 8, 86, 38, 'Leave', { icon: 'left', fill: pal.coral, size: 13, key: 'Escape' })) { RB.audio.play('click'); RB.game.go('coop'); }
      // the two rooms
      ['Birds of prey', 'Fishing room'].forEach((name, k) => {
        if (ui.btn(12 + k * 138, 62, 130, 30, name, { icon: k ? 'fish' : 'glove', size: 12, flat: true, fill: room === k ? pal.ink : pal.soft, color: room === k ? pal.white : pal.ink }) && room !== k) { room = k; RB.audio.play('click'); }
      });
      if (room === 1) { fishRoom(ctx, v); return; }
      // the four cages, then the hawk box
      // sized to fit the screen both ways: the cages' row, then the hawk box's, with their labels
      const n = ST.HOUSE_CAGES, gap = 14, cw = Math.max(56, Math.min(140, (v.w - 24 - (n - 1) * gap) / n, (v.h - 246) / 2.15)), ch = cw * 1.2, x0 = (v.w - (n * cw + (n - 1) * gap)) / 2;
      let y = 106;
      ui.text('Cages in the house', x0, y + 10, { size: 13 }); y += 22;
      const house = ST.at(S, 'house'), kept = (k) => house.find((c) => (c.house || 0) === k);
      const first = S.birds.find((c) => c.keep);
      for (let k = 0; k < n; k++) slot(ctx, x0 + k * (cw + gap), y, cw, ch, kept(k) || null, k === 0 ? (first ? first.name + '\'s' : 'Kept') : 'Empty: tap', false);
      y += ch + 36;
      const m = ST.HAWK_BOX, bw = Math.min(cw, (v.w - 24 - (m - 1) * gap) / m), bh = bw * 0.95, bx0 = (v.w - (m * bw + (m - 1) * gap)) / 2;
      ui.text('The truck\'s hawk box', bx0, y + 10, { size: 13 }); y += 22;
      const box = ST.at(S, 'hawk');
      for (let k = 0; k < m; k++) slot(ctx, bx0 + k * (bw + gap), y, bw, bh, box[k] || null, 'Empty: tap', true);
    },
  };
})();
