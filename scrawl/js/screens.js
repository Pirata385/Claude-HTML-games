// Scrawl — the full screens: Inventory (the drawn body wearing its gear, the bag, the relics),
// Grimoire (four active powers and the rest; reforge and empower at altars), the altar menu,
// and the save slot picker on the title.
(function () {
  'use strict';
  const G = window.G;
  const UI = G.UI, esc = UI.esc;
  const root = () => document.getElementById('ui');
  const RCOL = {};
  for (const r of G.RARITY) RCOL[r.id] = r;
  const pct = (v) => Math.round(v * 100) + '%';

  const S = (G.Screens = { el: null, tab: null });

  function shell(title, tabs, active, onTab, onClose) {
    S.close();
    UI.hush();
    const el = document.createElement('div');
    el.className = 'screen';
    el.innerHTML = `<div class="screen-head"><h2>${esc(title)}</h2>
      <div class="tabs">${tabs.map((t) => `<button data-tab="${t.id}" class="${t.id === active ? 'primary' : ''}">${esc(t.label)}</button>`).join('')}</div>
      <button data-a="close">Close ✕</button></div><div class="screen-body"></div>`;
    root().appendChild(el);
    el.querySelector('.screen-head').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'close') onClose();
      else if (b.dataset.tab) onTab(b.dataset.tab);
    });
    S.el = el;
    return el.querySelector('.screen-body');
  }
  S.close = function () { if (S.el) { S.el.remove(); S.el = null; } S.tab = null; if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; };
  const TABS = [{ id: 'inventory', label: 'Inventory (I)' }, { id: 'grimoire', label: 'Grimoire (Tab)' }];

  // Opens a tab; o = { game, onClose, altar }
  S.open = function (tab, o) {
    S.ctx = o;
    const body = shell(tab === 'grimoire' ? 'Grimoire' : 'Inventory', TABS, tab, (t) => S.open(t, o), () => { S.close(); o.onClose && o.onClose(); });
    S.tab = tab;
    if (tab === 'grimoire') grimoire(body, o); else inventory(body, o);
  };
  S.refresh = function () { if (S.tab && S.ctx) S.open(S.tab, S.ctx); };

  // ---------- inventory ----------
  function doll(p) {
    const b = p.rig.bounds || { x0: p.x - 20, x1: p.x + 20, y0: p.y - 20, y1: p.y + 20 };
    const n = Math.max(40, Math.ceil(Math.max(b.x1 - b.x0, b.y1 - b.y0) + 16));
    const cv = G.makeCanvas(n, n), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const camX = Math.round((b.x0 + b.x1) / 2 - n / 2), camY = Math.round((b.y0 + b.y1) / 2 - n / 2);
    p.rig.draw(ctx, camX, camY, 0);
    G.Items.drawWorn(ctx, p, camX, camY);
    return cv;
  }
  function itemLine(it) {
    return `<div class="name r-${it.rarity}">${esc(it.name)}</div><div class="stats">${G.Items.describe(it).map(esc).join('<br>')}</div>`;
  }
  function inventory(body, o) {
    const game = o.game, p = game.player;
    const nHands = G.Items.handSlots(p);
    const slotHtml = (label, it, data) => `<div class="eslot ${it ? 'b-' + it.rarity : ''}" ${data} title="${it ? 'Click to take off' : ''}">
      ${it ? '<span class="ic"></span>' : ''}<div><span class="lbl">${label}</span>${it ? `<span class="r-${it.rarity}">${esc(it.name)}</span>` : '<span class="muted">—</span>'}</div></div>`;
    let slots = slotHtml('Head', p.equip.head, 'data-slot="head"') + slotHtml('Torso', p.equip.torso, 'data-slot="torso"') + slotHtml('Amulet', p.equip.amulet, 'data-slot="amulet"');
    for (let i = 0; i < nHands; i++) slots += slotHtml('Hand ' + (i + 1), p.equip.hand[i], `data-slot="hand" data-i="${i}"`);
    const b = p.bonus, st = p.stats;
    const rows = [
      ['Health', `${Math.ceil(p.hp)} / ${p.maxHp}`], ['Mana', `${Math.floor(p.mana)} / ${p.maxMana}`], ['Armor', pct(Math.min(0.75, b.armor + p.mods.armor))],
      ['Speed', pct(p.mods.speed)], ['Melee', `${Math.round(st.meleeDmg * (1 + b.melee))} (${st.melee})`], ['Power damage', '+' + pct(b.dmg + b.powerDmg)],
      ['Critical', pct(b.crit)], ['Evasion', pct(b.dodge)], ['Flight', st.flight], ['Soul shards', String(p.shards || 0)],
    ];
    for (const t in b.res) if (b.res[t]) rows.push([t[0].toUpperCase() + t.slice(1) + ' resistance', pct(b.res[t])]);
    const on = p.artifacts.filter((a) => a.on).length;
    body.innerHTML = `<div class="inv">
      <div class="doll"><div class="dollc" style="width:100%"></div><div class="equip-slots">${slots}</div>
        ${nHands ? '' : '<div class="muted" style="font-size:12px">No arms: nothing can be held. Draw arms at an altar.</div>'}
        <div class="statlist">${rows.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('')}</div></div>
      <div><h3 style="margin:0 0 8px">Bag <span class="muted">${p.bag.length} / ${G.Items.BAG_CAP}</span></h3>
        <div class="grid-cards bag">${p.bag.map((it, i) => `<div class="card b-${it.rarity}" data-i="${i}"><div class="head"><span class="ic"></span><div>${itemLine(it)}</div></div>
          <div class="btns"><button data-a="wear" class="primary">Wear</button><button data-a="drop">Drop</button></div></div>`).join('') || '<div class="muted">Empty. Chests, nests and the fallen leave gear behind.</div>'}</div>
        <h3 style="margin:16px 0 8px">Artifacts <span class="muted">${on} / ${G.Items.MAX_RELICS} carried</span></h3>
        <div class="grid-cards arts">${p.artifacts.map((a, i) => { const A = G.Items.ART[a.id]; return `<div class="card ${a.on ? 'sel' : ''} b-${A.rarity}" data-i="${i}"><div class="head"><span class="ic"></span><div><div class="name r-${A.rarity}">${esc(A.name)}</div><div class="stats">${esc(A.text)}</div></div></div>
          <div class="btns"><button data-a="toggle">${a.on ? 'Stow' : 'Carry'}</button></div></div>`; }).join('') || '<div class="muted">None yet. Relics of the old geometers lie in chests and lairs.</div>'}</div>
      </div></div>`;
    body.querySelector('.dollc').appendChild(doll(p));
    body.querySelectorAll('.eslot').forEach((el) => {
      const it = el.dataset.slot === 'hand' ? p.equip.hand[+el.dataset.i] : p.equip[el.dataset.slot];
      if (it) el.querySelector('.ic').appendChild(G.Items.icon(it, 28));
      el.addEventListener('click', () => { if (it) { G.Items.unwear(p, el.dataset.slot, +el.dataset.i); S.refresh(); } });
    });
    body.querySelectorAll('.bag .card').forEach((el) => {
      const it = p.bag[+el.dataset.i];
      el.querySelector('.ic').appendChild(G.Items.icon(it, 40));
      el.addEventListener('click', (e) => {
        const a = e.target.closest('button');
        if (!a) return;
        if (a.dataset.a === 'wear') { if (!G.Items.wear(p, it)) UI.toast('Nothing to hold it with', 'gold'); }
        if (a.dataset.a === 'drop') { p.bag.splice(p.bag.indexOf(it), 1); G.Places.drop(game, p.cx, p.cy - 4, it); }
        S.refresh();
      });
    });
    body.querySelectorAll('.arts .card').forEach((el) => {
      const a = p.artifacts[+el.dataset.i];
      el.querySelector('.ic').appendChild(G.Items.icon(G.Items.artifact(a.id), 40));
      el.addEventListener('click', (e) => {
        if (!e.target.closest('button')) return;
        if (!G.Items.setArtifact(p, a.id, !a.on)) UI.toast('Six relics at most: stow one first', 'gold');
        S.refresh();
      });
    });
  }

  // ---------- grimoire ----------
  function powerCard(pw, extra) {
    return `<div class="head"><span class="ic"></span><div><div class="name r-${pw.rarity}">${esc(pw.name)}</div>
      <div class="muted" style="font-size:11px">${esc(RCOL[pw.rarity].name)} · level ${pw.level}</div></div></div>
      <div class="formula">${esc(pw.formula)}</div><div class="stats">${G.Powers.describe(pw).slice(1).map(esc).join('<br>')}</div>${extra || ''}`;
  }
  function grimoire(body, o) {
    const game = o.game, p = game.player;
    const all = p.powers.map((pw, i) => ({ pw, slot: i })).filter((e) => e.pw).concat(p.grimoire.map((pw) => ({ pw, slot: -1 })));
    const sel = S.held && all.find((e) => e.pw === S.held) ? S.held : null;
    const bar = [0, 1, 2, 3].map((i) => { const pw = p.powers[i]; return `<div class="slotbox ${p.slot === i ? 'sel' : ''}" data-slot="${i}"><b>${i + 1}</b><span class="ic"></span>${pw ? `<span class="r-${pw.rarity}">${esc(pw.name)}</span>` : '<span class="muted">empty</span>'}</div>`; }).join('');
    const altar = o.altar;
    body.innerHTML = `<div class="muted" style="font-size:12px;margin-bottom:8px">${sel ? 'Now click one of the four slots to place <b>' + esc(sel.name) + '</b>.' : 'Pick a power, then a slot. Switch the active one in play with 1–4, Q or the wheel.'}
      ${altar ? ' · At the altar: <b>Empower</b> raises a level, <b>Reforge</b> rolls one part again. You have <b>◆ ' + (p.shards || 0) + '</b>.' : ''}</div>
      <div class="slotbar">${bar}</div><div class="grid-cards">${all.map((e, i) => {
        const pw = e.pw;
        const btns = `<div class="btns"><button data-a="hold" data-i="${i}" class="${sel === pw ? 'primary' : ''}">${e.slot >= 0 ? 'In slot ' + (e.slot + 1) + ' · move' : 'Equip'}</button>
          ${altar ? `<button data-a="empower" data-i="${i}">Empower ◆${G.Places.empowerCost(pw)}</button>
          <button data-a="reforge" data-part="traj" data-i="${i}">Reforge path ◆${G.Places.reforgeCost(pw)}</button>
          <button data-a="reforge" data-part="emission" data-i="${i}">Reforge emission</button>
          <button data-a="reforge" data-part="payload" data-i="${i}">Reforge payload</button>` : ''}
          ${e.slot < 0 ? `<button data-a="forget" data-i="${i}">Forget</button>` : ''}</div>`;
        return `<div class="card b-${pw.rarity} ${sel === pw ? 'sel' : ''}">${powerCard(pw, btns)}</div>`;
      }).join('')}</div>`;
    body.querySelectorAll('.slotbox').forEach((el) => {
      const pw = p.powers[+el.dataset.slot];
      if (pw) el.querySelector('.ic').appendChild(G.Powers.icon(pw, 28));
      el.addEventListener('click', () => {
        const i = +el.dataset.slot;
        if (S.held) { place(p, S.held, i); S.held = null; } else if (p.powers[i]) game.selectSlot(i);
        S.refresh();
      });
    });
    body.querySelectorAll('.grid-cards .card').forEach((el, k) => el.querySelector('.ic').appendChild(G.Powers.icon(all[k].pw, 40)));
    body.querySelector('.grid-cards').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const ent = all[+b.dataset.i];
      if (b.dataset.a === 'hold') S.held = S.held === ent.pw ? null : ent.pw;
      if (b.dataset.a === 'empower') { if (G.Places.empower(game, ent.pw)) UI.toast(ent.pw.name + ' — level ' + ent.pw.level, 'gold'); else UI.toast('Not enough soul shards', 'gold'); }
      if (b.dataset.a === 'reforge') { const n = G.Places.reforge(game, ent.pw, b.dataset.part); if (n) UI.toast('Reforged: ' + n.name, 'gold'); else UI.toast('Not enough soul shards', 'gold'); }
      if (b.dataset.a === 'forget') { p.grimoire.splice(p.grimoire.indexOf(ent.pw), 1); }
      S.refresh();
    });
  }
  // Puts a power into an active slot, sending what was there to the grimoire (or swapping slots).
  function place(p, pw, i) {
    const from = p.powers.indexOf(pw);
    const old = p.powers[i];
    if (from >= 0) { p.powers[from] = old; p.powers[i] = pw; }
    else {
      p.grimoire.splice(p.grimoire.indexOf(pw), 1);
      if (old) p.grimoire.unshift(old);
      p.powers[i] = pw;
    }
    if (!p.powers[p.slot]) p.slot = i;
  }
  S.place = place;

  // ---------- the altar ----------
  S.altar = function (game, obj, o) {
    S.close();
    const p = game.player;
    const here = G.Places.key(obj);
    const others = [...game.altars.entries()].filter(([k]) => k !== here);
    const m = UI.modal(`<h2>${esc(obj.name || 'Altar')}</h2>
      <div class="muted" style="max-width:460px;line-height:1.5">You rest. The ink of your body runs back into its lines: wounds close and lost parts grow again.
      ${o.saved ? '<br><span style="color:var(--gold)">Your journey is saved.</span>' : ''}</div>
      <div class="menu" style="display:flex;flex-direction:column;gap:8px;min-width:300px;margin-top:12px">
        <button class="primary" data-a="grimoire">Grimoire — empower and reforge (◆ ${p.shards || 0})</button>
        <button data-a="inventory">Inventory</button>
        <button data-a="workshop">Redraw your creature</button>
        ${others.length ? '<button data-a="travel">Travel to another altar</button>' : '<button disabled title="Find more altars first">Travel (no other altars found)</button>'}
        <button data-a="leave">Leave</button></div>
      <div class="travel" style="display:none;margin-top:10px"></div>`);
    S.modal = m;
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'leave') { m.close(); o.onClose(); }
      if (a === 'grimoire' || a === 'inventory') { m.close(); S.open(a, { game, altar: true, onClose: o.onClose }); }
      if (a === 'workshop') { m.close(); o.onWorkshop(); }
      if (a === 'travel') {
        const box = m.el.querySelector('.travel');
        box.style.display = 'block';
        box.innerHTML = others.map(([k, v]) => `<button data-go="${esc(k)}" style="display:block;width:100%;margin-top:4px">${esc(v.name || 'Altar')} — ${Math.round((v.x - obj.x) / 64)} chunks ${v.x < obj.x ? 'west' : 'east'}${v.y > obj.y + 200 ? ', below' : ''}</button>`).join('');
      }
      if (b.dataset.go) { G.Places.travel(game, b.dataset.go); m.close(); o.onClose(); o.onTravel && o.onTravel(); }
    });
  };

  // ---------- save slots ----------
  S.slots = function (o) {
    const list = G.Save.list();
    const fmtT = (s) => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
    const m = UI.modal(`<h2>Choose a journey</h2><div class="slots" style="display:grid;gap:8px;min-width:min(520px,86vw)">
      ${list.map((s, i) => `<div class="card" data-slot="${i}"><div class="name">${s ? esc(s.name) : '<span class="muted">Empty page</span>'}</div>
        <div class="stats">${s ? `Keys ${s.keys} / 7 · ◆ ${s.shards} · ${fmtT(s.played)}${s.ascended ? ' · ascended' : ''} · ${new Date(s.t).toLocaleString()}` : 'A blank page, waiting for a creature.'}</div>
        <div class="btns">${s ? '<button class="primary" data-a="play">Continue</button><button data-a="new">Start over</button><button data-a="export">Export</button><button data-a="delete">Delete</button>' : '<button class="primary" data-a="new">Begin here</button>'}<button data-a="import">Import</button></div></div>`).join('')}
      </div><div class="io" style="display:none;margin-top:10px"><textarea></textarea><div class="row"><button data-a="doimport" class="primary">Load this code</button></div></div>
      <div class="row"><button data-a="back">Back</button></div>`);
    let target = -1;
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const card = b.closest('[data-slot]');
      const i = card ? +card.dataset.slot : -1;
      const io = m.el.querySelector('.io'), ta = io.querySelector('textarea');
      switch (b.dataset.a) {
        case 'back': m.close(); break;
        case 'play': m.close(); o.onLoad(i); break;
        case 'new':
          if (list[i] && !confirm('Start over in this slot? The old journey will be lost.')) return;
          m.close(); o.onNew(i); break;
        case 'delete': if (confirm('Delete this journey?')) { G.Save.remove(i); m.close(); S.slots(o); } break;
        case 'export': io.style.display = 'block'; ta.value = G.Save.exportCode(i) || ''; ta.select(); target = -1; break;
        case 'import': io.style.display = 'block'; ta.value = ''; ta.placeholder = 'Paste a SCRAWLSAVE1: code'; target = i; break;
        case 'doimport':
          if (target < 0) return;
          if (G.Save.importCode(target, ta.value)) { m.close(); S.slots(o); UI.toast('Journey imported', 'gold'); } else UI.toast('That code is not a Scrawl save', 'gold');
          break;
      }
    });
    return m;
  };
})();
