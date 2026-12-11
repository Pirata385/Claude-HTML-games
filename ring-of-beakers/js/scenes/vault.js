// scenes/vault.js — the BFC basement, let into with the Coronel's keys (state.js: vault). Cold, a
// swinging bulb, crates of frozen birds, and at the far end a sealed steel door with a keypad that
// wants four numbers (they are written inside the Coronel's hat: tap it on his card). Behind the door,
// a secret lab of green tanks where two cooked chickens got up and walked: the mutant roast chicken
// and the mutant nugget bucket. Tap one to take it to the truck; each comes once.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { Rng, clamp, TAU } = RB.core;
  const ui = RB.ui, pal = RB.pal, ST = RB.state;

  let S, room, t, entry, wrongT, openT, bubbles, drips, Ps, spots;

  const V = () => ST.vault(S);
  // where things are on the screen (worked out every frame: the view can change size)
  function lay() {
    const v = ui.view, top = 56, gy = v.h - Math.max(70, v.h * 0.16);
    const dw = clamp(v.w * 0.22, 120, 210), dh = Math.min(gy - top - 40, dw * 1.45);
    return { v, top, gy, door: { x: v.w - dw - Math.max(24, v.w * 0.08), y: gy - dh, w: dw, h: dh }, pad: { x: v.w - Math.max(24, v.w * 0.08) - dw - 54, y: gy - dh * 0.62, w: 40, h: 58 } };
  }
  function mutantP(kind) {
    if (!Ps[kind]) { const P = RB.pheno.express(ST.mutantGenome(S, kind)); Ps[kind] = RB.pheno.mutant(P, kind); }
    return Ps[kind];
  }
  function goLab() { room = 'lab'; RB.audio.setTune('lab'); RB.audio.play('whoosh'); }
  function goBasement() { room = 'basement'; RB.audio.setTune('nightshop'); }
  function leave() { RB.game.save(); RB.game.go('map'); }

  // ---- the keypad on the sealed door
  function keypad() {
    entry = ''; wrongT = 0;
    ui.open({ draw(_, dt) {
      wrongT = Math.max(0, wrongT - (dt || 0.016));
      const box = ui.window('Keypad', 300, 470, {});
      if (!box) return;
      const ctx = ui.ctx;
      ui.para('Four numbers. Whoever set it would have kept them somewhere close to his head.', box.x, box.y, box.w, { size: 12, bold: false });
      // the little screen
      const sy = box.y + 54;
      ui.rect(box.x + 20, sy, box.w - 40, 50, wrongT > 0 ? '#4a1414' : '#10241a', 8);
      const shown = wrongT > 0 ? 'WRONG' : entry.padEnd(4, '_').split('').join(' ');
      ctx.fillStyle = wrongT > 0 ? '#ff6a5a' : '#7cf29a'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(shown, box.x + box.w / 2 + (wrongT > 0 ? Math.sin(wrongT * 60) * 4 : 0), sy + 26);
      // the keys
      const ky = sy + 62, keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'], kw = (box.w - 40 - 16) / 3, kh = clamp((box.y + box.h - ky - 24) / 4, 32, 52);
      keys.forEach((k, i) => {
        const x = box.x + 20 + (i % 3) * (kw + 8), y = ky + Math.floor(i / 3) * (kh + 8);
        const fill = k === 'C' ? pal.coral : k === 'OK' ? pal.teal : '#5b6672';
        if (ui.btn(x, y, kw, kh, k, { fill, size: 20, key: k.length === 1 && k !== 'C' ? 'Digit' + k : k === 'OK' ? 'Enter' : 'Backspace' }) && wrongT <= 0) {
          if (k === 'C') { entry = ''; RB.audio.play('tick'); }
          else if (k === 'OK') submit();
          else if (entry.length < 4) { entry += k; RB.audio.play('tick'); if (entry.length === 4) submit(); }
        }
      });
    } });
    function submit() {
      if (entry.length < 4) { RB.audio.play('bad'); return; }
      const r = ST.tryVaultCode(S, entry);
      if (r === '') { ui.close(); RB.audio.play('good'); openT = 0.001; RB.game.save(); ui.toast('Click. Hiss. The steel door swings open.', '#5d8f2f'); }
      else { RB.audio.play('error'); wrongT = 0.9; entry = ''; }
    }
  }

  function take(kind) {
    const P = mutantP(kind), name = RB.pheno.MUTANTS[kind].name;
    const blurb = kind === 'roast'
      ? 'A roast chicken, golden and still warm, with no head and no feet, standing on its drumstick bones and flapping its bare wings. It turns towards you. It cannot see you. It knows you are there.'
      : 'A striped bucket of nuggets on stubby nugget legs. Two of the nuggets on top have eyes, and they blink at you. Something green dribbles down its side.';
    ui.confirm(name, blurb + ' (' + RB.pheno.WEIGHT_CLASSES[P.weightClass][0] + 'weight. It will never breed, and its DNA is cooked through.)', 'Take it', () => {
      const c = ST.takeMutant(S, kind);
      if (typeof c === 'string') { ui.toast(c, pal.coral); RB.audio.play('error'); return; }
      RB.audio.play('catch');
      RB.common.checkAch(S); RB.game.save();
      ui.toast(c.name + ', ' + name.toLowerCase() + ', is in your truck.', '#5d8f2f');
    }, { fill: '#5d8f2f', no: 'Leave it' });
  }

  // ---- drawing
  function header(ctx, L) {
    const v = L.v;
    ui.rect(0, 0, v.w, 56, '#1b1f26');
    ui.icon(room === 'lab' ? 'atom' : 'lock', 28, 28, 28, room === 'lab' ? '#8be04e' : pal.sand);
    ui.text(room === 'lab' ? 'Behind the sealed door' : 'BFC basement', 56, 24, { size: 16, color: pal.white });
    ui.text(room === 'lab' ? 'Nobody was ever meant to see this' : 'Cold down here. The freezers hum.', 56, 42, { size: 11, color: pal.sand, bold: false, maxW: v.w - 260 });
    if (room === 'lab' && ui.btn(v.w - 196, 8, 92, 40, 'Back', { icon: 'left', fill: '#5b6672', size: 13 })) goBasement();
    if (ui.btn(v.w - 96, 8, 88, 40, 'Leave', { icon: 'truck', fill: pal.coral, size: 13, key: 'Escape' })) leave();
  }
  function drawBasement(ctx, L) {
    const { v, top, gy, door, pad } = L;
    // the wall, its blocks, and the floor
    ctx.fillStyle = '#4a4e57'; ctx.fillRect(0, top, v.w, gy - top);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
    for (let y = top + 30, row = 0; y < gy; y += 30, row++) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(v.w, y); ctx.stroke(); for (let x = (row % 2) * 40; x < v.w; x += 80) { ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x, y); ctx.stroke(); } }
    ctx.fillStyle = '#2c2f35'; ctx.fillRect(0, gy, v.w, v.h - gy);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < v.w; x += 60) ctx.fillRect(x, gy, 2, v.h - gy);
    // the stairs down from the kitchen, on the left
    const sw = Math.min(150, v.w * 0.2);
    for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#5a4a3a' : '#6b5947'; ctx.fillRect(0, top + 10 + i * (gy - top - 10) / 7, sw * (i + 1) / 7, (gy - top - 10) / 7 + 1); }
    ctx.fillStyle = '#8a7a64'; ctx.fillRect(sw - 6, top, 6, gy - top);
    // crates of frozen birds, and a stack of empty buckets
    const cx0 = sw + 30, cw = clamp(v.w * 0.11, 60, 96);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2 - (i === 2 ? 1 : 0); j++) {
      const x = cx0 + i * (cw + 6), y = gy - (j + 1) * cw * 0.7;
      ctx.fillStyle = '#c8d6e0'; ctx.fillRect(x, y, cw, cw * 0.7 - 3); ctx.fillStyle = '#a9bac6'; ctx.fillRect(x, y, cw, 8);
      ctx.fillStyle = '#c8202e'; ctx.font = 'bold ' + Math.round(cw * 0.2) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('BFC', x + cw / 2, y + cw * 0.35);
      ctx.fillStyle = '#7a8b97'; ctx.font = Math.round(cw * 0.11) + 'px sans-serif'; ctx.fillText('FROZEN', x + cw / 2, y + cw * 0.52);
    }
    const bx = cx0 + 3 * (cw + 6) + 10;
    if (bx + 40 < door.x - 80) for (let i = 0; i < 4; i++) { const y = gy - 26 - i * 9; ctx.fillStyle = i % 2 ? '#f7f2e6' : '#c8202e'; ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + 40, y); ctx.lineTo(bx + 34, y + 26); ctx.lineTo(bx + 6, y + 26); ctx.closePath(); ctx.fill(); }
    // the sealed door: hazard stripes round a riveted steel slab, a wheel, and the keypad beside it
    const op = V().open ? clamp(openT === 0 ? 1 : openT, 0, 1) : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(door.x - 14, door.y - 14, door.w + 28, door.h + 14); ctx.clip();
    for (let i = -10; i < 30; i++) { ctx.fillStyle = i % 2 ? '#1f1f1f' : '#e9b44c'; ctx.beginPath(); ctx.moveTo(door.x - 14 + i * 18, door.y - 14); ctx.lineTo(door.x - 14 + i * 18 + 18, door.y - 14); ctx.lineTo(door.x - 14 + i * 18 + 18 - 60, door.y + door.h); ctx.lineTo(door.x - 14 + i * 18 - 60, door.y + door.h); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    if (op > 0) { // the doorway, glowing green from the lab inside
      const gl = ctx.createLinearGradient(door.x, door.y, door.x, door.y + door.h); gl.addColorStop(0, '#0f2a1a'); gl.addColorStop(1, '#3d8f3a');
      ctx.fillStyle = gl; ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.fillStyle = 'rgba(139,224,78,' + (0.25 + 0.1 * Math.sin(t * 3)).toFixed(2) + ')'; ctx.beginPath(); ctx.moveTo(door.x, door.y + door.h); ctx.lineTo(door.x + door.w, door.y + door.h); ctx.lineTo(door.x + door.w + 60, v.h); ctx.lineTo(door.x - 60, v.h); ctx.closePath(); ctx.fill();
    }
    const dwid = door.w * (1 - 0.82 * op); // the slab swings open towards you (it narrows)
    ctx.fillStyle = '#8d969f'; ctx.fillRect(door.x, door.y, dwid, door.h);
    ctx.fillStyle = '#a7b0b8'; ctx.fillRect(door.x + 6, door.y + 6, Math.max(0, dwid - 12), door.h * 0.45 - 6); ctx.fillRect(door.x + 6, door.y + door.h * 0.5, Math.max(0, dwid - 12), door.h * 0.5 - 6);
    ctx.fillStyle = '#5b636b';
    for (let i = 0; i < 6; i++) { const ry = door.y + 12 + i * (door.h - 24) / 5; ctx.beginPath(); ctx.arc(door.x + 12, ry, 3, 0, TAU); ctx.fill(); if (dwid > 30) { ctx.beginPath(); ctx.arc(door.x + dwid - 12, ry, 3, 0, TAU); ctx.fill(); } }
    if (op < 0.4) { // the wheel
      const wx = door.x + dwid / 2, wy = door.y + door.h * 0.47, wr = Math.min(dwid, door.h) * 0.2;
      ctx.strokeStyle = '#3d444b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(wx, wy, wr, 0, TAU); ctx.stroke();
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(op * 12); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 4 * 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(wr, 0); ctx.stroke(); } ctx.restore();
      ctx.fillStyle = '#c8202e'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('NO ENTRY', wx, door.y + door.h * 0.2);
    }
    // the keypad
    ctx.fillStyle = '#2b3036'; ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
    ctx.fillStyle = V().open ? '#7cf29a' : Math.sin(t * 4) > 0 ? '#ff5a4e' : '#7a2620'; ctx.fillRect(pad.x + 6, pad.y + 6, pad.w - 12, 8);
    ctx.fillStyle = '#6b747d'; for (let i = 0; i < 9; i++) ctx.fillRect(pad.x + 7 + (i % 3) * 9, pad.y + 20 + Math.floor(i / 3) * 11, 7, 8);
    // the bulb on its wire, swinging a little, and its light
    const sx = v.w * 0.45 + Math.sin(t * 0.9) * 18, sy = top + Math.min(110, (gy - top) * 0.32);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(v.w * 0.45, top); ctx.lineTo(sx, sy); ctx.stroke();
    const gr = ctx.createRadialGradient(sx, sy, 4, sx, sy + 80, Math.max(v.w, v.h) * 0.6);
    gr.addColorStop(0, 'rgba(255,236,170,0.35)'); gr.addColorStop(0.4, 'rgba(255,236,170,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = gr; ctx.fillRect(0, top, v.w, v.h - top);
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, TAU); ctx.fill();
    // what to do
    const msg = V().open ? 'The steel door stands open. Green light spills out. Tap the doorway to go in.' : 'A sealed steel door. The keypad by it wants four numbers.';
    ui.rect(12, v.h - 44, Math.min(v.w - 24, 560), 34, 'rgba(0,0,0,0.5)', 10);
    ui.text(msg, 24, v.h - 22, { size: 12, color: pal.white, bold: false, maxW: Math.min(v.w - 48, 536) });
    if (ui.tapIn(pad.x - 10, pad.y - 10, pad.w + 20, pad.h + 20) || (!V().open && ui.tapIn(door.x, door.y, door.w, door.h))) {
      RB.audio.play('click');
      if (V().open) goLab(); else keypad();
    } else if (V().open && ui.tapIn(door.x - 10, door.y, door.w + 20, door.h + 20)) goLab();
  }
  function drawLab(ctx, L) {
    const { v, top, gy } = L;
    ctx.fillStyle = '#16211f'; ctx.fillRect(0, top, v.w, gy - top);
    ctx.fillStyle = '#0f1615'; ctx.fillRect(0, gy, v.w, v.h - gy);
    // pipes on the ceiling
    ctx.fillStyle = '#3c4a48'; ctx.fillRect(0, top + 10, v.w, 10); ctx.fillRect(0, top + 26, v.w, 6);
    for (let x = 40; x < v.w; x += 140) { ctx.fillStyle = '#56645f'; ctx.fillRect(x, top + 6, 12, 30); }
    // the tanks: tall glass, green and bubbling (one cracked, empty)
    const n = v.w < 520 ? 3 : 5, tw = Math.min(90, v.w / (n * 1.8)), th = Math.min(gy - top - 60, tw * 2.6);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * v.w / n - tw / 2, y = gy - th - 18, broken = i === n - 2;
      ctx.fillStyle = '#2b3534'; ctx.fillRect(x - 6, gy - 22, tw + 12, 22); ctx.fillRect(x - 6, y - 14, tw + 12, 14);
      ctx.fillStyle = broken ? 'rgba(160,200,190,0.12)' : 'rgba(110,220,90,0.45)'; ctx.fillRect(x, y, tw, th - 4);
      if (!broken) {
        ctx.fillStyle = 'rgba(190,255,150,0.7)';
        for (const b of bubbles) if (b.i === i) { ctx.beginPath(); ctx.arc(x + b.x * tw, y + th - 6 - ((t * b.v + b.p) % 1) * (th - 10), b.r, 0, TAU); ctx.fill(); }
      } else {
        ctx.strokeStyle = 'rgba(220,240,235,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + tw * 0.3, y + th * 0.2); ctx.lineTo(x + tw * 0.5, y + th * 0.35); ctx.lineTo(x + tw * 0.4, y + th * 0.5); ctx.lineTo(x + tw * 0.7, y + th * 0.62); ctx.stroke();
        ctx.fillStyle = 'rgba(110,220,90,0.35)'; ctx.beginPath(); ctx.ellipse(x + tw / 2, gy + 6, tw * 0.9, 6, 0, 0, TAU); ctx.fill(); // what leaked out
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 5, y + 6, 4, th - 20);
    }
    // a scrawled sign
    ui.rect(v.w / 2 - 110, top + 44, 220, 30, '#e8e0c8', 4);
    ui.text('PROJECT ETERNAL CRISPY', v.w / 2, top + 64, { size: 13, align: 'center', color: '#7a1c1c' });
    // the two of them, each on a steel table under a lamp
    spots = [];
    const kinds = ST.VAULT_KINDS, bw = Math.min(260, v.w * 0.36), bh = Math.min(gy - top - 120, bw * 1.0);
    kinds.forEach((kind, i) => {
      const cx = v.w * (i ? 0.7 : 0.3), x = cx - bw / 2, y = gy - bh - 30;
      ctx.fillStyle = 'rgba(200,255,170,0.12)'; ctx.beginPath(); ctx.moveTo(cx - 20, top + 36); ctx.lineTo(cx + 20, top + 36); ctx.lineTo(cx + bw * 0.6, gy); ctx.lineTo(cx - bw * 0.6, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8d969f'; ctx.fillRect(x + bw * 0.08, gy - 30, bw * 0.84, 10); ctx.fillStyle = '#5b636b'; ctx.fillRect(x + bw * 0.14, gy - 20, 8, 20); ctx.fillRect(x + bw * 0.86 - 8, gy - 20, 8, 20);
      if (V()[kind]) { ui.text('(gone: it is in your truck)', cx, gy - 44, { size: 12, align: 'center', color: '#8fb88a', bold: false }); return; }
      RB.art.drawFitted(ctx, mutantP(kind), x, y, bw, bh, { time: t + i * 1.3, f: i ? -1 : 1, dy: bh * 0.04 });
      ui.text(RB.pheno.MUTANTS[kind].name, cx, y - 6, { size: 13, align: 'center', color: '#c9f5a8' });
      spots.push({ kind, x, y, w: bw, h: bh });
      if (ui.tapIn(x, y, bw, bh + 20)) { RB.audio.play('click'); take(kind); }
    });
    // drips from the pipes
    for (const d of drips) { const k = (t * d.v + d.p) % 1; ctx.fillStyle = 'rgba(139,224,78,' + (0.8 * (1 - k)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(d.x * v.w, top + 34 + k * (gy - top - 34), 2.5, 0, TAU); ctx.fill(); }
    const left = ST.VAULT_KINDS.filter((k) => !V()[k]).length;
    ui.rect(12, v.h - 44, Math.min(v.w - 24, 560), 34, 'rgba(0,0,0,0.5)', 10);
    ui.text(left ? 'Tap one to take it to your truck. There are no others like them.' : 'The tables are empty. Something drips. Best not stay.', 24, v.h - 22, { size: 12, color: pal.white, bold: false, maxW: Math.min(v.w - 48, 536) });
  }

  RB.scenes.vault = {
    enter() {
      S = RB.game.S; t = 0; entry = ''; wrongT = 0; openT = 0; Ps = {}; spots = [];
      const r = new Rng(77);
      bubbles = []; for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) bubbles.push({ i, x: r.range(0.15, 0.85), r: r.range(1.5, 4), v: r.range(0.15, 0.4), p: r.next() });
      drips = []; for (let k = 0; k < 4; k++) drips.push({ x: r.range(0.1, 0.9), v: r.range(0.3, 0.6), p: r.next() });
      goBasement();
      RB.audio.play('click');
    },
    update(dt) {
      t += dt;
      if (openT > 0 && openT < 1) openT = Math.min(1, openT + dt * 0.8);
    },
    debug() { return { room, open: V().open, keys: V().keys, code: ST.vaultCode(S), spots: (spots || []).map((s) => ({ kind: s.kind, x: s.x + s.w / 2, y: s.y + s.h / 2 })), goLab, goBasement, keypad, take }; },
    draw(ctx) {
      const L = lay();
      ctx.fillStyle = '#111'; ctx.fillRect(0, 0, L.v.w, L.v.h);
      if (room === 'lab') drawLab(ctx, L); else drawBasement(ctx, L);
      header(ctx, L);
    },
  };
})();
