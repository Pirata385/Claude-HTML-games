// Scrawl — menus and the heads-up display. Menus are DOM panels over the canvas; the HUD is
// drawn on the screen canvas at device resolution after the world.
(function () {
  'use strict';
  const G = window.G;
  const root = () => document.getElementById('ui');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const UI = (G.UI = { esc, open: null });

  UI.toast = function (msg, cls) {
    let box = document.querySelector('.toasts.main');
    if (!box) { box = document.createElement('div'); box.className = 'toasts main'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + (cls || '');
    t.textContent = msg;
    box.appendChild(t);
    while (box.children.length > 5) box.firstChild.remove();
    setTimeout(() => t.remove(), 3300);
  };
  UI.banner = function (big, small) {
    UI.hush();
    const b = document.createElement('div');
    b.className = 'banner';
    b.innerHTML = `<div class="big">${esc(big)}</div>${small ? `<div class="small">${esc(small)}</div>` : ''}`;
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 4300);
  };
  UI.clear = function () { root().innerHTML = ''; UI.open = null; };
  // banners float above everything: clear them when a menu opens
  UI.hush = function () { document.querySelectorAll('.banner').forEach((b) => b.remove()); };

  // ---------- fullscreen ----------
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  UI.fsLabel = () => (fsEl() ? 'Exit fullscreen' : 'Fullscreen');
  UI.toggleFullscreen = function () {
    const d = document, el = d.documentElement;
    const refuse = () => UI.toast('This browser does not allow fullscreen here', 'gold');
    try {
      if (fsEl()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) { refuse(); return; }
      const r = req.call(el, { navigationUI: 'hide' });
      if (r && r.catch) r.catch(refuse);
    } catch (e) { refuse(); }
  };
  // every Fullscreen button keeps its label in step, whichever way full screen was left
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(ev, () => document.querySelectorAll('button[data-a="fullscreen"]').forEach((b) => { b.textContent = UI.fsLabel(); }));
  }

  // ---------- title ----------
  UI.title = function (o) {
    UI.clear();
    const el = document.createElement('div');
    el.className = 'title';
    el.innerHTML = `
      <h1>SCRAWL</h1>
      <div class="sub">The Seven Keys of Heaven</div>
      <div class="menu">
        ${o.canContinue ? '<button class="primary" data-a="continue">Continue</button>' : ''}
        <button class="${o.canContinue ? '' : 'primary'}" data-a="new">New Game</button>
        <button data-a="workshop">Creature Workshop</button>
        ${o.onSettings ? '<button data-a="settings">Settings</button>' : ''}
        <button data-a="fullscreen">${UI.fsLabel()}</button>
      </div>
      <div class="foot">Draw a creature. Bend the world with mathematics. Gather the seven keys.</div>`;
    root().appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const fn = { continue: o.onContinue, new: o.onNew, workshop: o.onWorkshop, settings: o.onSettings, fullscreen: UI.toggleFullscreen }[b.dataset.a];
      if (fn) fn();
    });
    UI.open = 'title';
    return el;
  };

  // ---------- generic modal ----------
  UI.modal = function (html, cls) {
    UI.hush();
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="panel ${cls || ''}">${html}</div>`;
    root().appendChild(back);
    return { el: back, close: () => back.remove() };
  };

  UI.pause = function (o) {
    const m = UI.modal(`<h2>Paused</h2>
      <div class="menu" style="display:flex;flex-direction:column;gap:8px;min-width:260px;margin-top:8px">
        <button class="primary" data-a="resume">Resume</button>
        ${o.onSettings ? '<button data-a="settings">Settings</button>' : ''}
        <button data-a="fullscreen">${UI.fsLabel()}</button>
        <button data-a="controls">Controls</button>
        <button data-a="quit">Save and quit to title</button>
      </div>`);
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) { if (e.target === m.el) { m.close(); o.onResume(); } return; }
      if (b.dataset.a === 'resume') { m.close(); o.onResume(); }
      if (b.dataset.a === 'settings') { m.close(); o.onSettings(); }
      if (b.dataset.a === 'quit') { m.close(); o.onQuit(); }
      if (b.dataset.a === 'controls') UI.controls();
      if (b.dataset.a === 'fullscreen') UI.toggleFullscreen();
    });
    return m;
  };
  // The ending: the gate opens onto light; the words and the credits roll.
  UI.ending = function (o) {
    UI.hush();
    const el = document.createElement('div');
    el.className = 'ending';
    const names = (G.GUARDIANS || []).map((g) => `<div>${esc(g.name)} — <i>${esc(g.key)}</i></div>`).join('');
    el.innerHTML = `<div class="roll">
        <p>The gate opens onto light without end.</p>
        <p>You were drawn from nothing, in ink, by a hand you never saw.<br>Seven keys. Three faces of fire. And still you stood.</p>
        <p>The light does not burn you. It knows you.</p>
        <p class="verse">“Holy, holy, holy, is the LORD of hosts: the whole earth is full of his glory.”<br>— Isaiah 6:3</p>
        <p>A gift is pressed into your hands: <b>${esc(o.gift ? o.gift.name : 'a holy power')}</b>.</p>
        <h1>Scrawl</h1><p><i>The Seven Keys of Heaven</i></p>
        <h3>${esc(o.name || 'Your creature')}</h3><p>drawn by you</p>
        <h3>The Guardians</h3>${names}
        <h3>The Angel of the Gate</h3><p>Ophanim, after Ezekiel 1:15–21 and 10:12<br>Cherub, after Ezekiel 1:5–14 and 10:14<br>Seraph, after Isaiah 6:2–7</p>
        <h3>Made of</h3><p>falling sand, inverse kinematics, polar roses, Lissajous figures,<br>Lorenz attractors, golden angles and a great deal of fire</p>
        <h3>Built with</h3><p>plain JavaScript and a canvas — Claude Code</p>
        <h3>Thank you for playing</h3><p>The world below is still unfinished. It always will be.</p>
      </div>
      <div class="choices"><button class="primary" data-a="down">Return to the world below</button><button data-a="stay">Stay in Heaven</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      el.remove();
      if (b.dataset.a === 'down') o.onDown(); else o.onStay();
    });
    return el;
  };
  // ---------- settings ----------
  UI.settings = function (o) {
    const S = G.Settings, v = S.v;
    const sel = (k, opts) => `<select data-k="${k}">${opts.map(([val, n]) => `<option value="${val}" ${String(v[k]) === String(val) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const range = (k) => `<input type="range" min="0" max="100" step="5" data-k="${k}" value="${Math.round(v[k] * 100)}"><span class="muted" data-show="${k}">${Math.round(v[k] * 100)}%</span>`;
    const m = UI.modal(`<h2>Settings</h2>
      <div class="settings">
        <label>Pixel size</label><div>${sel('scale', [[0, 'Automatic'], [1, '1× (most detail)'], [2, '2×'], [3, '3×'], [4, '4× (largest)']])}</div>
        <label>Simulation</label><div>${sel('quality', [['high', 'High — the world moves well beyond the screen'], ['medium', 'Medium'], ['low', 'Low — only what you see']])}</div>
        <label>Sound</label><div>${range('volume')}</div>
        <label>Music</label><div>${range('music')}</div>
        <label>Screen shake</label><div>${range('shake')}</div>
        <label>Touch controls</label><div>${sel('touch', [['auto', 'Automatic'], ['on', 'Always show'], ['off', 'Hide']])}</div>
      </div>
      <div class="muted" style="font-size:12px;margin-top:8px">The simulation also eases off on its own when frames run slow.</div>
      <div class="row"><button class="primary" data-a="close">Done</button></div>`);
    m.el.addEventListener('input', (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      const val = e.target.type === 'range' ? e.target.value / 100 : e.target.value;
      S.set(k, val);
      const show = m.el.querySelector(`[data-show="${k}"]`);
      if (show) show.textContent = Math.round(S.v[k] * 100) + '%';
      if (o && o.onChange) o.onChange(k);
    });
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if ((b && b.dataset.a === 'close') || e.target === m.el) { m.close(); if (o && o.onClose) o.onClose(); }
    });
    return m;
  };
  UI.controls = function () {
    const rows = [
      ['Move', 'A / D'], ['Jump (hold to fly or glide)', 'W or Space'], ['Climb / dive', 'W / S'], ['Aim', 'Mouse'],
      ['Cast power', 'Left mouse button'], ['Melee with your best part', 'Right mouse button or F'], ['Change power', '1–4, Q, mouse wheel'],
      ['Interact', 'E'], ['Grimoire', 'Tab'], ['Inventory', 'I'], ['Map', 'M'], ['Codex', 'C'], ['Pause', 'Esc'],
      ['Gamepad', 'Left stick move · Right stick aim · A jump · RT cast · X melee · Y interact · LB/RB change power · B Grimoire · LT Inventory · Back map · Start pause · D-pad and A in menus'],
      ['Touch', 'Left thumb moves (push up to jump) · right thumb aims and casts · buttons for the rest'],
    ];
    const m = UI.modal(`<h2>Controls</h2><div class="statlist" style="grid-template-columns:1fr auto;font-size:14px;gap:6px 18px">${rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div><div class="row"><button data-a="close">Close</button></div>`);
    m.el.querySelector('[data-a="close"]').onclick = m.close;
  };

  // ---------- HUD ----------
  function bar(ctx, x, y, w, h, v, max, col, back, label) {
    ctx.fillStyle = 'rgba(8,6,14,0.75)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, v / max)) * w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, Math.max(0, Math.min(1, v / max)) * w, Math.max(1, h * 0.3));
    if (label) {
      ctx.fillStyle = '#f3ecdc';
      ctx.font = `${Math.round(h * 0.82)}px Trebuchet MS, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 6, y + h / 2 + 0.5);
    }
  }
  // Health over wounded foes; champions and guardians always show their name.
  UI.foeBars = function (ctx, game, R, s) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (const c of game.creatures) {
      if (c.dead || c === game.player || c.boss !== undefined) continue;
      const named = !!c.champion;
      if (!named && (c.hp >= c.maxHp || c.hurtT > 5)) continue;
      const b = c.rig.bounds;
      if (!b) continue;
      const sp = game.toScreen(c.cx, b.y0 + 4);
      if (sp.x < -40 || sp.x > R.cssW + 40 || sp.y < -20 || sp.y > R.cssH + 20) continue;
      const w = Math.round(Math.max(26, c.bw * R.scale * 0.9)), h = 4;
      ctx.fillStyle = 'rgba(8,6,14,0.75)'; ctx.fillRect(sp.x - w / 2 - 1, sp.y - 8, w + 2, h + 2);
      ctx.fillStyle = named ? c.affix.col : '#c23a3a'; ctx.fillRect(sp.x - w / 2, sp.y - 7, w * Math.max(0, c.hp / c.maxHp), h);
      if (named) {
        ctx.font = `${Math.round(12 * s)}px Georgia, serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,14,0.85)';
        ctx.strokeText(c.displayName, sp.x, sp.y - 10);
        ctx.fillStyle = c.affix.col;
        ctx.fillText(c.displayName, sp.x, sp.y - 10);
      }
    }
    ctx.textAlign = 'left';
  };
  // The four active powers, the selected one's name and formula.
  UI.powerBar = function (ctx, game, p, W, H, s) {
    if (!p.powers || !G.Powers) return;
    const n = p.powers.length, size = Math.round(46 * s), gap = Math.round(8 * s);
    const total = n * size + (n - 1) * gap;
    const x0 = Math.round(W / 2 - total / 2), y0 = Math.round(H - size - 18 * s);
    ctx.textBaseline = 'top';
    for (let i = 0; i < n; i++) {
      const pw = p.powers[i], x = x0 + i * (size + gap);
      ctx.fillStyle = 'rgba(8,6,14,0.78)';
      ctx.fillRect(x - 3, y0 - 3, size + 6, size + 6);
      if (pw) {
        const ic = G.Powers.icon(pw, 40);
        ctx.imageSmoothingEnabled = true;
        if (ic) ctx.drawImage(ic, x, y0, size, size);
        const cd = ((p.cd && p.cd[pw.id]) || 0) - game.time;
        if (cd > 0) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y0 + size * (1 - Math.min(1, cd / pw.stats.cooldown)), size, size * Math.min(1, cd / pw.stats.cooldown)); }
        const cost = pw.stats.mana * (p.stats.manaMult || 1) * (p.manaCostMult || 1);
        if (pw.emission !== 'beam' && p.mana < cost) { ctx.fillStyle = 'rgba(30,40,120,0.45)'; ctx.fillRect(x, y0, size, size); }
        ctx.font = `${Math.round(10 * s)}px Trebuchet MS, sans-serif`;
        ctx.fillStyle = '#9fb6ff';
        ctx.fillText(String(Math.round(cost)), x + 3, y0 + size - 12 * s);
      }
      ctx.strokeStyle = i === p.slot ? '#e8c66a' : 'rgba(255,255,255,0.15)';
      ctx.lineWidth = i === p.slot ? 2 : 1;
      ctx.strokeRect(x - 2.5, y0 - 2.5, size + 5, size + 5);
      ctx.font = `${Math.round(11 * s)}px Trebuchet MS, sans-serif`;
      ctx.fillStyle = i === p.slot ? '#ffe9a8' : '#8d849c';
      ctx.fillText(String(i + 1), x + 3, y0 + 2);
    }
    const pw = p.powers[p.slot];
    if (pw) {
      const R = G.RARITY.find((r) => r.id === pw.rarity);
      ctx.textAlign = 'center';
      ctx.font = `${Math.round(15 * s)}px Georgia, serif`;
      ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,14,0.8)'; ctx.lineJoin = 'round';
      ctx.strokeText(pw.name, W / 2, y0 - 44 * s);
      ctx.fillStyle = R.col;
      ctx.fillText(pw.name, W / 2, y0 - 44 * s);
      ctx.font = `${Math.round(12 * s)}px ui-monospace, Consolas, monospace`;
      ctx.strokeText(pw.formula.replace('\n', '   ·   '), W / 2, y0 - 24 * s);
      ctx.fillStyle = '#5fd6c4';
      ctx.fillText(pw.formula.replace('\n', '   ·   '), W / 2, y0 - 24 * s);
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
    }
  };
  // The Calling: a needle that points to the nearest guardian still alive.
  function compass(ctx, game, cx, cy, s) {
    const c = G.Bosses.calling(game);
    if (!c) return;
    const r = 18;
    ctx.fillStyle = 'rgba(8,6,14,0.6)';
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, G.TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, G.TAU); ctx.stroke();
    const t = performance.now() / 1000, a = c.ang + Math.sin(t * 2.3) * 0.06;
    const ux = Math.cos(a), uy = Math.sin(a);
    ctx.fillStyle = '#e8c66a';
    ctx.beginPath();
    ctx.moveTo(cx + ux * r, cy + uy * r);
    ctx.lineTo(cx - uy * 5 - ux * 6, cy + ux * 5 - uy * 6);
    ctx.lineTo(cx + uy * 5 - ux * 6, cy - ux * 5 - uy * 6);
    ctx.fill();
    ctx.fillStyle = '#5a3a2a'; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, G.TAU); ctx.fill();
    ctx.font = `${Math.round(12 * s)}px Georgia, serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
    ctx.fillStyle = '#f1e6c8';
    ctx.fillText(c.name, cx - r - 10, cy - 7 * s);
    const far = c.dist > 1000 ? (c.dist / 1000).toFixed(1) + 'k' : String(Math.round(c.dist));
    const depth = c.dy > 160 ? ' · far below' : c.dy < -160 ? ' · far above' : '';
    ctx.fillStyle = '#b9a98a';
    ctx.fillText(`${far} paces${depth}`, cx - r - 10, cy + 8 * s);
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
  }
  // The seven keys of Heaven's Gate, right to left.
  // A small window of the map around you: one dot per 4×4 world pixels.
  const MINI = { c: null, t: 0, w: 0, h: 0 };
  function minimap(ctx, game, right, top, s) {
    const A = G.Atlas, w = Math.round(112 * s), h = Math.round(64 * s), p = game.player;
    const now = performance.now();
    if (!MINI.c || MINI.w !== w || MINI.h !== h) { MINI.c = G.makeCanvas(w, h); MINI.w = w; MINI.h = h; MINI.img = MINI.c.getContext('2d').createImageData(w, h); MINI.t = 0; }
    if (now - MINI.t > 300) {
      MINI.t = now;
      const u = new Uint32Array(MINI.img.data.buffer), T = A.T;
      const wx0 = Math.round(p.cx) - w * 2, wy0 = Math.round(p.cy) - h * 2;
      let lastK = -1, th = null;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const wx = wx0 + x * 4, wy = wy0 + y * 4;
        const k = G.World.key(wx >> 6, wy >> 6);
        if (k !== lastK) { lastK = k; th = game.explored && game.explored.has(k) ? A.thumb(game, k) : null; }
        let c = 0x00000000;
        if (th) { c = th[(((wy & 63) >> 2) * T) + ((wx & 63) >> 2)]; if (!c) c = 0xff52352b; }
        u[y * w + x] = c;
      }
      MINI.c.getContext('2d').putImageData(MINI.img, 0, 0);
    }
    const x0 = right - w, y0 = top;
    ctx.fillStyle = 'rgba(8,6,14,0.55)';
    ctx.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
    ctx.globalAlpha = 0.9;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(MINI.c, x0, y0);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,220,150,0.3)'; ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 2.5, y0 - 2.5, w + 5, h + 5);
    for (const m of A.markers(game)) {
      if (m.kind === 'player') continue;
      const mx = x0 + w / 2 + (m.x - p.cx) / 4, my = y0 + h / 2 + (m.y - p.cy) / 4;
      if (mx < x0 || my < y0 || mx > x0 + w || my > y0 + h) continue;
      ctx.fillStyle = { altar: '#e8c66a', lair: '#e0503c', cache: '#6fc3ff', key: '#fff2b0', beam: '#fffbe8' }[m.kind] || '#fff';
      ctx.fillRect(Math.round(mx) - 2, Math.round(my) - 2, 4, 4);
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect(Math.round(x0 + w / 2) - 1.5, Math.round(y0 + h / 2) - 1.5, 3, 3);
  }
  function keyRow(ctx, p, right, y, s) {
    const n = (G.GUARDIANS || []).length || 7, k = Math.round(2 * s) || 2, gap = 10 * k;
    const have = new Set(p.keys || []);
    for (let i = 0; i < n; i++) {
      const x = right - (n - i) * gap;
      const got = have.has(i);
      ctx.fillStyle = got ? '#ffd95a' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, y, 4 * k, 4 * k);
      ctx.fillRect(x + 1.5 * k, y + 4 * k, k, 5 * k);
      ctx.fillRect(x + 2.5 * k, y + 6 * k, k, k);
      ctx.fillRect(x + 2.5 * k, y + 8 * k, k, k);
      ctx.fillStyle = got ? '#3a2a08' : 'rgba(8,6,14,0.6)';
      ctx.fillRect(x + 1.5 * k, y + 1.5 * k, k, k);
    }
  }
  UI.hud = function (ctx, game, R) {
    const p = game.player;
    if (!p) return;
    const d = R.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const W = R.cssW, H = R.cssH;
    const s = Math.min(1.25, Math.max(0.8, W / 1100));
    const x = 16, y = 14;
    ctx.font = `${Math.round(15 * s)}px Georgia, serif`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f1e6c8';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText(p.design.name || 'Creature', x, y);
    ctx.shadowBlur = 0;
    const bw = Math.round(220 * s), bh = Math.round(14 * s);
    bar(ctx, x, y + 22 * s, bw, bh, p.hp, p.maxHp, '#c23a3a', '#3a1218', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    bar(ctx, x, y + 22 * s + bh + 6, bw * 0.8, bh * 0.8, p.mana, p.maxMana, '#4f7fe0', '#141c3a', `${Math.floor(p.mana)}`);
    if (p.stats.flight !== 'none' || p.stats.cling) bar(ctx, x, y + 22 * s + bh * 1.8 + 12, bw * 0.6, bh * 0.55, p.stamina, p.maxStamina, '#e8c66a', '#2e2614');
    // soul shards
    ctx.font = `${Math.round(13 * s)}px Trebuchet MS, sans-serif`;
    ctx.textBaseline = 'middle';
    const hasSt = p.stats.flight !== 'none' || p.stats.cling;
    const shY = y + 22 * s + bh * (hasSt ? 2.35 : 1.8) + (hasSt ? 24 : 18) * s;
    ctx.fillStyle = '#7fe8ff';
    ctx.beginPath(); ctx.moveTo(x + 5, shY - 6); ctx.lineTo(x + 10, shY); ctx.lineTo(x + 5, shY + 6); ctx.lineTo(x, shY); ctx.fill();
    ctx.fillStyle = '#dff8ff';
    ctx.fillText(String(p.shards || 0), x + 16, shY + 1);
    // status effects
    const fx = [];
    if (p.burning > 0) fx.push(['Burning', '#ff8a3a']);
    if (p.poisoned > 0) fx.push(['Poisoned', '#8fd14f']);
    if (p.frozen > 0) fx.push(['Frozen', '#a3e4ef']);
    if (p.slowed > 0) fx.push(['Slowed', '#b0a080']);
    const lost = p.rig.parts.filter((q) => q.lost).length;
    if (lost) fx.push([`${lost} part${lost > 1 ? 's' : ''} lost`, '#e07070']);
    ctx.font = `${Math.round(12 * s)}px Trebuchet MS, sans-serif`;
    let fxX = x;
    const fyY = shY + 12 * s;
    for (const [t, c] of fx) {
      const w = ctx.measureText(t).width + 12;
      ctx.fillStyle = 'rgba(8,6,14,0.7)'; ctx.fillRect(fxX, fyY, w, 18 * s);
      ctx.fillStyle = c; ctx.textBaseline = 'middle'; ctx.fillText(t, fxX + 6, fyY + 9 * s);
      fxX += w + 6;
    }
    // clock
    const env = game.lastEnv;
    if (env) {
      const cx = W - 34, cy = 34, r = 18;
      ctx.fillStyle = 'rgba(8,6,14,0.6)';
      ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, G.TAU); ctx.fill();
      const a = G.TAU * game.clock + Math.PI / 2;
      ctx.fillStyle = env.night > 0.5 ? '#c9d4ff' : '#ffd36a';
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, 6, 0, G.TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, G.TAU); ctx.stroke();
    }
    UI.foeBars(ctx, game, R, s);
    const fight = G.Bosses && G.Bosses.hud(ctx, game, W, H, s);
    if (G.Bosses && !fight && !game.inHeaven) compass(ctx, game, W - 92, 34, s);
    if (G.Angel) G.Angel.hud(ctx, game, W, H, s);
    keyRow(ctx, p, W - 16, 66, s);
    if (G.Atlas && W > 600) minimap(ctx, game, W - 16, 92, s);
    UI.powerBar(ctx, game, p, W, H, s);
    // what E would do here
    if (game.prompt && !p.dead) {
      const sp = game.toScreen(p.cx, p.y + p.bt - 10);
      const t = (G.Input.aimMode === 'pad' ? '[Y] ' : '[E] ') + game.prompt.text;
      ctx.font = `${Math.round(14 * s)}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      const w = ctx.measureText(t).width + 16;
      ctx.fillStyle = 'rgba(8,6,14,0.78)'; ctx.fillRect(sp.x - w / 2, sp.y - 22 * s, w, 20 * s);
      ctx.fillStyle = '#ffe9a8'; ctx.fillText(t, sp.x, sp.y - 5 * s);
      ctx.textAlign = 'left';
    }
    if (game.hourglass) { ctx.fillStyle = 'rgba(120,160,255,0.08)'; ctx.fillRect(0, 0, W, H); }
    if (p.dead) {
      ctx.fillStyle = `rgba(20,0,6,${Math.min(0.55, game.deadT * 0.4)})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
})();
