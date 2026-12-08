// Wildmire — DOM screens: title, species picker with live portraits, HUD, journal, map, settings.
(function (WM) {
  'use strict';
  const U = WM.U, T = WM.T;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const SCREENS = ['title', 'pick', 'pause', 'mapScreen', 'journal', 'settings', 'how', 'dead'];
  const UI = {
    portraits: [],
    stack: [],
    show(id) { for (const s of SCREENS) $(s).hidden = s !== id; },
    hideAll() { for (const s of SCREENS) $(s).hidden = true; },
    visible() { return SCREENS.find((s) => !$(s).hidden) || null; },
  };

  // ---------------- portraits ----------------
  function fakeWorld(aquatic, gy) {
    return {
      getPx: (x, y) => (y >= gy ? T.ROCK : aquatic ? T.WATER : T.AIR),
      groundBelow: (px, py, max) => (gy >= py && gy - py <= max ? gy : null),
      solidPx: (x, y) => y >= gy, waterPx: () => aquatic,
    };
  }
  UI.portrait = function (cv, sp, still) {
    const len = (sp.segs + sp.tailSegs) * sp.segLen + sp.legLen * 2 + sp.wingSpan * 0.6 + 12;
    const W = Math.max(48, Math.round(len * 1.6)), H = Math.round(W / 2);
    cv.width = W; cv.height = H;
    const gy = H - 6;
    const fw = fakeWorld(sp.aquatic, sp.aquatic ? H + 50 : gy);
    const c = new WM.Creature(sp, W / 2, gy - 10, {});
    c.gene = { sz: 1, hue: 0, light: 0 }; c.age = sp.mature * 2; c.updateScale(true);
    c.y = gy - c.h / 2;
    if (sp.fly) { c.flying = true; c.y = H * 0.45; }
    if (sp.aquatic) { c.inWater = true; c.submerged = true; c.y = H * 0.5; }
    c.onGround = !sp.fly && !sp.aquatic;
    const body = new WM.Body(c, fw);
    const p = { cv, ctx: cv.getContext('2d'), c, body, fw, W, H, gy, t: Math.random() * 10, still };
    for (let i = 0; i < 30; i++) UI.stepPortrait(p, 1 / 30);
    UI.portraits.push(p);
    UI.drawPortrait(p);
    return p;
  };
  UI.stepPortrait = function (p, dt) {
    const c = p.c, sp = c.sp;
    p.t += dt;
    const sp0 = sp.speed * 0.3;
    if (!p.still) {
      c.vx = c.facing * sp0;
      c.x += c.vx * dt;
      const m = p.W * 0.28;
      if (c.x > p.W - m) c.facing = -1; else if (c.x < m) c.facing = 1;
      if (sp.fly) { c.y = p.H * 0.42 + Math.sin(p.t * 2) * 3; c.vy = Math.cos(p.t * 2) * 6; c.flapping = true; }
      if (sp.aquatic) { c.y = p.H * 0.5 + Math.sin(p.t * 1.5) * 2; }
    } else { c.vx = 0; }
    p.body.update(c, p.fw, dt, p.t);
  };
  UI.drawPortrait = function (p) {
    const g = p.ctx, sp = p.c.sp, B = WM.BIOMES[sp.biomes[0]];
    g.fillStyle = sp.aquatic ? U.mix(B.pal.water, '#08121a', 0.5) : U.mix(B.sky.dayTop, '#0e1112', 0.72);
    g.fillRect(0, 0, p.W, p.H);
    if (!sp.aquatic) {
      g.fillStyle = U.mix(B.pal.rock, '#0e1112', 0.3); g.fillRect(0, p.gy, p.W, p.H - p.gy);
      g.fillStyle = U.mix(B.pal.top, '#0e1112', 0.2); g.fillRect(0, p.gy, p.W, 1);
    } else {
      g.fillStyle = U.rgba('#ffffff', 0.08);
      for (let i = 0; i < 6; i++) g.fillRect(Math.round((p.t * 6 + i * 23) % p.W), Math.round(p.H - ((p.t * 8 + i * 17) % p.H)), 1, 1);
    }
    p.body.draw(g, p.c, 0, 0, 1);
  };
  UI.tickPortraits = function (dt) {
    for (const p of UI.portraits) {
      if (!p.cv.isConnected) continue;
      UI.stepPortrait(p, dt);
      UI.drawPortrait(p);
    }
    UI.portraits = UI.portraits.filter((p) => p.cv.isConnected);
  };

  // ---------------- species info ----------------
  const ACT = { day: 'Diurnal (active by day)', night: 'Nocturnal (active at night)', dusk: 'Crepuscular (dawn & dusk)' };
  const SOC = { solo: 'Solitary', pair: 'Lives in pairs', flock: 'Herds / flocks', pack: 'Hunts in packs' };
  const DEF = { flee: 'Flees', spikes: 'Curls up, spiny', shell: 'Hides in its shell', camo: 'Camouflage (freezes)', poison: 'Poisonous (warning colours)', mob: 'Mobs attackers in a group', fight: 'Fights back' };
  UI.abilities = function (sp) {
    const a = [];
    if (sp.fly) a.push('flies');
    if (sp.aquatic) a.push('lives in water'); else if (sp.swim) a.push('swims');
    if (sp.climb) a.push('climbs poles & vines');
    if (sp.wall) a.push('climbs walls');
    if (sp.jump >= 5) a.push('huge leaps');
    if (sp.glow) a.push('bioluminescent');
    return a;
  };
  UI.special = function (sp) {
    if (sp.defense === 'spikes') return 'Curl into a spiny ball (hurts biters)';
    if (sp.defense === 'shell') return 'Withdraw into your shell';
    if (sp.defense === 'camo') return 'Freeze and vanish into the background';
    if (sp.defense === 'poison') return 'Spit a poison glob';
    if (sp.defense === 'mob') return 'Rally your herd against a threat';
    if (sp.defense === 'fight') return 'Pounce (a lunging double bite)';
    if (sp.glow) return 'Glow burst (startles everything nearby)';
    return 'Sprint burst';
  };
  UI.foodText = function (sp, species) {
    const parts = [];
    const plants = new Set(), insects = new Set();
    for (const b of sp.biomes) for (const k in WM.BIOMES[b].plants) {
      const d = WM.PLANTS[k];
      if (sp.aquatic !== !!d.water) continue;
      if (d.diet === 'plant' && sp.eats.plant) plants.add(d.name);
      if (d.diet === 'insect' && sp.eats.insect) insects.add(d.name);
    }
    if (plants.size) parts.push([...plants].join(', '));
    if (insects.size) parts.push([...insects].join(', '));
    if (sp.prey.length) parts.push(sp.prey.map((id) => species[id].name).join(', '));
    if (sp.eats.carrion) parts.push('carrion');
    return parts.join(' · ') || 'whatever it finds';
  };
  UI.detailHTML = function (sp, species, observed) {
    const biomes = sp.biomes.map((b) => WM.BIOMES[b].name).join(', ');
    const preds = sp.predators.map((id) => species[id].name);
    return '<h2 style="margin-top:8px">' + esc(sp.name.toUpperCase()) + '</h2>' +
      '<div class="muted"><i>' + esc(sp.latin) + '</i></div>' +
      '<div style="margin:6px 0">' +
      '<span class="chip">' + esc(sp.roleLabel) + '</span><span class="chip">' + WM.DIET_LABEL[sp.diet] + '</span>' +
      UI.abilities(sp).map((a) => '<span class="chip good">' + a + '</span>').join('') + '</div>' +
      '<dl><dt>Family</dt><dd>' + esc(sp.familyName) + ' <span class="muted">(order ' + esc(sp.order) + ')</span></dd>' +
      '<dt>Habitat</dt><dd>' + esc(biomes) + '</dd>' +
      '<dt>Rhythm</dt><dd>' + ACT[sp.activity] + '</dd>' +
      '<dt>Social</dt><dd>' + SOC[sp.social] + '</dd>' +
      '<dt>Defence</dt><dd>' + DEF[sp.defense] + '</dd>' +
      '<dt>Size</dt><dd>' + WM.sizeLabel(sp.size) + ' · ' + sp.hp + ' hp · bite ' + sp.bite + '</dd>' +
      '<dt>Eats</dt><dd>' + esc(UI.foodText(sp, species)) + '</dd>' +
      '<dt>Hunted by</dt><dd>' + (preds.length ? esc(preds.join(', ')) : '<span class="muted">nothing (top of its chain)</span>') + '</dd>' +
      '<dt>Special</dt><dd>' + esc(UI.special(sp)) + '</dd></dl>' +
      (observed || '');
  };

  // ---------------- picker ----------------
  const TABS = [['all', 'All'], ['grazer', 'Grazers'], ['small', 'Foragers'], ['meso', 'Hunters'], ['apex', 'Apex'], ['scav', 'Scavengers']];
  UI.buildPicker = function (species, onPick, title) {
    $('pickTitle').textContent = title || 'CHOOSE YOUR CREATURE';
    const tabs = $('pickTabs'); tabs.innerHTML = '';
    let filter = 'all', sel = null;
    const grid = $('grid'), detail = $('detail');
    const renderDetail = () => {
      if (!sel) { detail.innerHTML = '<p class="muted">Pick a creature to see its place in the food web.</p>'; return; }
      detail.innerHTML = '<canvas></canvas>' + UI.detailHTML(sel, species) + '<div class="row" style="margin-top:10px"><button class="primary" id="bLive">Live as this creature</button></div>';
      UI.portrait(detail.querySelector('canvas'), sel);
      $('bLive').onclick = () => onPick(sel);
    };
    const renderGrid = () => {
      grid.innerHTML = '';
      for (const sp of species) {
        if (filter !== 'all' && sp.role !== filter) continue;
        const b = document.createElement('button');
        b.className = 'card' + (sel === sp ? ' sel' : '');
        b.innerHTML = '<canvas></canvas><div class="nm">' + esc(sp.name) + '</div><div class="rl">' + esc(sp.roleLabel) + ' · ' + esc(WM.sizeLabel(sp.size)) + ' ' + esc(sp.familyName.toLowerCase()) + ' · ' + esc(WM.BIOMES[sp.biomes[0]].name) + '</div>';
        b.onclick = () => { sel = sp; renderGrid(); renderDetail(); WM.game && WM.game.sound.sfxPlay('ui', 0.6); };
        b.ondblclick = () => onPick(sp);
        grid.appendChild(b);
        UI.portrait(b.querySelector('canvas'), sp);
      }
    };
    for (const [k, label] of TABS) {
      const b = document.createElement('button');
      b.textContent = label; b.className = k === filter ? 'on' : '';
      b.onclick = () => { filter = k; [...tabs.children].forEach((x) => x.classList.remove('on')); b.classList.add('on'); renderGrid(); };
      tabs.appendChild(b);
    }
    $('bRandom').onclick = () => onPick(species[Math.floor(Math.random() * species.length)]);
    renderGrid(); renderDetail();
  };

  // ---------------- HUD ----------------
  UI.hudFrame = 0;
  UI.updateHUD = function (game) {
    const p = game.player, sim = game.sim;
    if (!p) return;
    if (UI.hudFrame++ % 4) return;
    $('hName').textContent = p.sp.name + (p.isAdult() ? '' : ' (young)');
    $('hRole').textContent = p.sp.roleLabel + ' · ' + WM.DIET_LABEL[p.sp.diet] + ' · ' + (p.sex ? '♀' : '♂');
    const pips = $('pips');
    const N = 6, f = p.full * N;
    if (pips.children.length !== N) { pips.innerHTML = ''; for (let i = 0; i < N; i++) pips.appendChild(document.createElement('b')); }
    for (let i = 0; i < N; i++) pips.children[i].className = f >= i + 1 ? 'f' : f >= i + 0.5 ? 'h' : '';
    $('hEnergy').style.width = Math.round(p.energy * 100) + '%';
    $('hHp').style.width = Math.round(U.clamp(p.hp / p.maxHp, 0, 1) * 100) + '%';
    const showBreath = !p.sp.aquatic && p.breath < 0.99;
    $('hBreathBar').hidden = !showBreath;
    if (showBreath) $('hBreath').style.width = Math.round(p.breath * 100) + '%';
    if (p.sp.aquatic && !p.inWater) { $('hBreathBar').hidden = false; $('hBreath').style.width = Math.round(U.clamp(1 - p.dry / 5, 0, 1) * 100) + '%'; }
    const cyc = sim.cycle;
    $('hClock').textContent = 'Day ' + (cyc.day() + 1) + ' · ' + cyc.name() + (cyc.rain() > 0.45 ? ' · storm' : cyc.rain() > 0.15 ? ' · rain' : '');
    $('hPlace').textContent = game.placeName || '';
    UI.drawClock(cyc);
  };
  UI.drawClock = function (cyc) {
    const cv = $('clockcv'), g = cv.getContext('2d');
    g.clearRect(0, 0, 22, 22);
    g.fillStyle = '#0008'; WM.px.disc(g, 11, 11, 10);
    const L = cyc.light();
    g.fillStyle = U.mix('#1a2440', '#8fc3d6', (L - 0.12) / 0.88); WM.px.disc(g, 11, 11, 8);
    const a = cyc.phase() * Math.PI * 2 - Math.PI / 2;
    const isNight = cyc.name() === 'night';
    g.fillStyle = isNight ? '#e8ecf4' : '#ffe08a';
    WM.px.disc(g, 11 + Math.cos(a) * 5, 11 + Math.sin(a) * 5, 2);
    if (cyc.rain() > 0.15) { g.fillStyle = '#cfe0f0'; for (let i = 0; i < 4; i++) g.fillRect(5 + i * 4, 16 + (i % 2), 1, 2); }
  };
  let toastT = null;
  UI.toast = function (title, sub) {
    const el = $('toast');
    el.innerHTML = esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    el.style.opacity = 1;
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.style.opacity = 0; }, 2600);
  };
  UI.log = function (text) {
    const el = $('log');
    const d = document.createElement('div');
    d.textContent = text;
    el.appendChild(d);
    while (el.children.length > 5) el.removeChild(el.firstChild);
    setTimeout(() => { d.style.opacity = 0; }, 6000);
    setTimeout(() => { d.remove(); }, 7200);
  };
  UI.prompt = function (text) {
    const el = $('prompt');
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    if (el.textContent !== text) el.textContent = text;
  };
  UI.alert = function (text) { const el = $('alert'); if (el.textContent !== text) el.textContent = text || ''; };

  // ---------------- journal ----------------
  UI.buildJournal = function (game) {
    const J = game.journal, species = game.species, stats = game.stats;
    const disc = species.filter((s) => J.disc.has(s.id));
    $('jSummary').textContent = 'Species observed: ' + disc.length + ' / ' + species.length +
      ' · Days survived: ' + stats.days + ' · Meals: ' + stats.meals + ' · Kills: ' + stats.kills + ' · Offspring: ' + stats.offspring +
      ' · Lives lived: ' + stats.lives + ' · Biomes visited: ' + J.biomes.size + '/6';
    const list = $('jList'), det = $('jDetail');
    list.innerHTML = '';
    const show = (sp) => {
      const ate = [...(J.ate[sp.id] || [])].map((id) => species[id].name);
      const by = species.filter((s) => (J.ate[s.id] || new Set()).has(sp.id)).map((s) => s.name);
      const pl = [...(J.plants[sp.id] || [])].map((k) => WM.PLANTS[k].name);
      const obs = '<h3>Your observations</h3><p class="muted">' +
        (ate.length ? 'Seen eating: ' + esc(ate.join(', ')) + '.<br>' : '') +
        (pl.length ? 'Seen feeding on: ' + esc(pl.join(', ')) + '.<br>' : '') +
        (by.length ? 'Seen eaten by: ' + esc(by.join(', ')) + '.<br>' : '') +
        (!ate.length && !pl.length && !by.length ? 'Nothing recorded yet — watch it longer.' : '') + '</p>';
      det.innerHTML = '<canvas></canvas>' + UI.detailHTML(sp, species, obs);
      UI.portrait(det.querySelector('canvas'), sp);
    };
    if (!disc.length) { list.innerHTML = '<p class="muted">Nothing observed yet. Creatures you watch for a moment appear here.</p>'; det.innerHTML = ''; return; }
    for (const sp of disc) {
      const b = document.createElement('button');
      b.className = 'card';
      b.innerHTML = '<canvas></canvas><div><div class="nm">' + esc(sp.name) + '</div><div class="rl">' + esc(sp.roleLabel) + ' · ' + WM.DIET_LABEL[sp.diet] + '</div></div>';
      b.onclick = () => show(sp);
      list.appendChild(b);
      UI.portrait(b.querySelector('canvas'), sp, true);
    }
    show(game.player ? game.player.sp : disc[0]);
  };

  // ---------------- settings ----------------
  UI.bindSettings = function (game) {
    const s = game.settings;
    document.querySelectorAll('[data-vol]').forEach((el) => {
      const k = el.getAttribute('data-vol');
      el.value = s.vol[k];
      el.oninput = () => { s.vol[k] = +el.value; game.sound.vol[k] = +el.value; game.sound.applyVolume(); game.saveSettings(); };
    });
    $('sInt').checked = s.integer; $('sInt').onchange = () => { s.integer = $('sInt').checked; game.saveSettings(); game.resize(); };
    $('sHints').checked = s.hints; $('sHints').onchange = () => { s.hints = $('sHints').checked; game.saveSettings(); };
    $('sLog').checked = s.log; $('sLog').onchange = () => { s.log = $('sLog').checked; game.saveSettings(); };
    $('sTouch').value = s.touch; $('sTouch').onchange = () => { s.touch = $('sTouch').value; game.saveSettings(); game.updateTouch(); };
    UI.bindFullscreen();
  };

  // Fullscreen: one toggle shared by every [data-full] button (title, pause, settings).
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  UI.fullscreenSupported = () => {
    const d = document.documentElement;
    return !!(d.requestFullscreen || d.webkitRequestFullscreen);
  };
  UI.toggleFullscreen = function () {
    const d = document.documentElement;
    if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!req) return;
    const r = req.call(d);
    const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) {} };
    if (r && r.then) r.then(lock).catch(() => {}); else lock();
  };
  UI.bindFullscreen = function () {
    const btns = document.querySelectorAll('[data-full]');
    const sync = () => btns.forEach((b) => { b.textContent = fsEl() ? 'Exit fullscreen' : 'Fullscreen'; });
    btns.forEach((b) => { b.hidden = !UI.fullscreenSupported(); b.onclick = () => UI.toggleFullscreen(); });
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    sync();
  };

  WM.UI = UI;
  WM.$ = $;
})(globalThis.WM = globalThis.WM || {});
