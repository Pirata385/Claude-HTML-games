// Scrawl — the Creature Workshop. The player draws every part of the body on a pixel grid,
// sets each part's pivot (the joint it turns around), drags it onto the part it grows from,
// picks front or back, and watches the procedural animation run on the drawing live.
(function () {
  'use strict';
  const G = window.G;
  const GRID = 48, ZOOM = 10;
  const PALETTE = [
    '#0d0b14', '#2b2236', '#4a3d5c', '#6e6283', '#a59bb5', '#d8d0e2', '#f4efe6', '#ffffff',
    '#3b1a22', '#6b2430', '#a8323e', '#e0524f', '#f2885c', '#f6b26b', '#ffe08a', '#fff4c2',
    '#1e2b1c', '#2f4a2a', '#4c7a3a', '#7fb04f', '#b8d86a', '#12283a', '#1f4f6e', '#2f7fa6',
    '#58b7d0', '#a3e4ef', '#2a1a40', '#4b2d7a', '#7a4fbf', '#b58cf0', '#5a3a22', '#8a5a34',
  ];
  const DEF_PIVOT = { torso: [24, 24], head: [24, 36], arm: [24, 6], leg: [24, 6], tail: [8, 24], tentacle: [24, 6], wing: [40, 40], eye: [24, 24], jaw: [12, 22], ornament: [24, 40] };
  let uidN = 0;
  const newId = () => 'e' + Date.now().toString(36) + (uidN++).toString(36);

  // ---------- design normalisation: every part on a square grid of at least 48 ----------
  function normalize(d) {
    const off = {};
    const parts = d.parts.map((p) => {
      const N = Math.max(GRID, p.w, p.h);
      const ox = Math.floor((N - p.w) / 2), oy = Math.floor((N - p.h) / 2);
      const px = new Uint32Array(N * N);
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) px[(y + oy) * N + x + ox] = p.px[y * p.w + x] >>> 0;
      off[p.id] = [ox, oy];
      return { id: p.id, type: p.type, w: N, h: N, px, pivot: [p.pivot[0] + ox, p.pivot[1] + oy], parent: p.parent || null, attach: (p.attach || [0, 0]).slice(), layer: p.layer === 0 ? 0 : 1, joint: p.joint || 0.5, bend: p.bend || 0 };
    });
    for (const p of parts) if (p.parent && off[p.parent]) { p.attach[0] += off[p.parent][0]; p.attach[1] += off[p.parent][1]; }
    const root = parts.find((p) => p.type === 'torso' && !p.parent) || parts[0];
    for (const p of parts) if (p !== root && (!p.parent || !parts.some((q) => q.id === p.parent))) { p.parent = root.id; }
    if (root) root.parent = null;
    return { name: d.name || 'Creature', parts };
  }
  function snapshot(d, sel) {
    return { sel, name: d.name, parts: d.parts.map((p) => Object.assign({}, p, { px: Uint32Array.from(p.px), pivot: p.pivot.slice(), attach: p.attach.slice() })) };
  }
  function exportDesign(d) {
    return { name: d.name, parts: d.parts.map((p) => ({ id: p.id, type: p.type, w: p.w, h: p.h, px: Array.from(p.px), pivot: p.pivot.slice(), parent: p.parent, attach: p.attach.slice(), layer: p.layer, joint: p.joint, bend: p.bend || undefined })) };
  }
  // Rest positions (root pivot at 0,0) and drawn bounds of every part.
  function layout(d) {
    const byId = {}, out = {};
    for (const p of d.parts) byId[p.id] = p;
    const root = d.parts.find((p) => !p.parent) || d.parts[0];
    const place = (p, depth) => {
      if (out[p.id] || depth > 40) return out[p.id];
      if (p === root || !byId[p.parent]) out[p.id] = { x: 0, y: 0 };
      else {
        const par = byId[p.parent];
        const pr = place(par, depth + 1) || { x: 0, y: 0 };
        out[p.id] = { x: pr.x + p.attach[0] - par.pivot[0], y: pr.y + p.attach[1] - par.pivot[1] };
      }
      return out[p.id];
    };
    for (const p of d.parts) place(p, 0);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of d.parts) {
      const r = out[p.id];
      let a = 1e9, b = 1e9, c = -1e9, e = -1e9;
      for (let i = 0; i < p.px.length; i++) if (p.px[i]) {
        const x = i % p.w, y = (i / p.w) | 0;
        if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > e) e = y;
      }
      r.bx0 = a; r.by0 = b; r.bx1 = c; r.by1 = e; r.empty = a > c;
      if (r.empty) continue;
      x0 = Math.min(x0, r.x + a - p.pivot[0]); y0 = Math.min(y0, r.y + b - p.pivot[1]);
      x1 = Math.max(x1, r.x + c + 1 - p.pivot[0]); y1 = Math.max(y1, r.y + e + 1 - p.pivot[1]);
    }
    if (x0 > x1) { x0 = -16; y0 = -16; x1 = 16; y1 = 16; }
    return { pos: out, root, byId, x0, y0, x1, y1 };
  }
  function descendants(d, id) {
    const set = new Set([id]);
    let grew = true;
    while (grew) { grew = false; for (const p of d.parts) if (p.parent && set.has(p.parent) && !set.has(p.id)) { set.add(p.id); grew = true; } }
    return set;
  }
  function rgb2hsl(px) {
    const r = ((px >>> 16) & 255) / 255, g = ((px >>> 8) & 255) / 255, b = (px & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  // A starting shape for a part type, painted in shades of the current colour.
  function stencil(type, col) {
    const [h, s, l] = rgb2hsl(col);
    const pal = G.ramp(h, Math.max(0.15, s), G.clamp(l, 0.3, 0.7));
    const SG = G.SpriteGen, sd = G.SD, rng = new G.RNG((Math.random() * 1e9) | 0);
    switch (type) {
      case 'torso': return { w: 24, h: 20, px: SG.paint(24, 20, sd.ellipse(12, 10, 9, 7.5), pal, { noise: 0.08, seed: rng.int(1, 1e6) }), pivot: [12, 10] };
      case 'head': {
        const p = SG.paint(18, 16, sd.smooth(2, sd.ellipse(8, 8, 6.5, 6), sd.capsule(9, 9, 15, 10, 3, 2)), pal, { noise: 0.06, seed: rng.int(1, 1e6) });
        SG.paintEye(p, 18, 11, 6, 1, 0xffffe070);
        return { w: 18, h: 16, px: p, pivot: [8, 13] };
      }
      case 'arm': return SG.limbPart(15, 2.4, 1.7, pal, { hand: 2 });
      case 'leg': return SG.limbPart(18, 3, 2, pal, { foot: 3 });
      case 'tail': return SG.chainPart(26, 3, 1, pal, { seed: rng.int(1, 1e6) });
      case 'tentacle': return SG.vertChain(22, 2.6, 0.8, pal, { curl: 2 });
      case 'wing': return SG.wingPart(28, 22, pal, rng, rng.pick(['bat', 'moth', 'feather']));
      case 'eye': return SG.eyePart(2, 0xff40d0ff);
      case 'jaw': return { w: 14, h: 7, px: SG.paint(14, 7, sd.capsule(2, 3, 12, 4, 2.2, 1), pal), pivot: [2, 3] };
      default: return { w: 9, h: 14, px: SG.paint(9, 14, sd.capsule(4.5, 12, 4, 2, 2.6, 0.6), pal, { noise: 0.05 }), pivot: [4.5, 12] };
    }
  }

  const E = (G.Editor = { isOpen: false });

  E.open = function (design, opts) {
    opts = opts || {};
    if (E.isOpen) E.close();
    E.isOpen = true;
    const S = {
      d: normalize(G.Design.valid(design) ? design : G.PRESETS[0].make()),
      sel: null, tool: 'pencil', size: 1, color: G.hexPx('#e0524f'), mirror: false,
      undo: [], redo: [], mode: 'place', anim: 'walk', rig: null, rigDirty: true, drag: null, stroke: null, linePrev: null,
      t: 0, last: performance.now(), raf: 0, aimX: 0, aimY: 0,
    };
    S.sel = S.d.parts.find((p) => !p.parent).id;
    const el = document.createElement('div');
    el.className = 'ws';
    el.innerHTML = `
      <div class="ws-top">
        <h2>Creature Workshop</h2>
        <input class="ws-name" type="text" maxlength="28" spellcheck="false" title="Name">
        <select class="ws-presets"><option value="">Presets…</option>${G.PRESETS.map((p, i) => `<option value="${i}">${p.name}</option>`).join('')}</select>
        <button data-a="random" title="A random creature from the sprite generator">Randomize</button>
        <button data-a="import">Import</button>
        <button data-a="export">Export</button>
        <span class="grow"></span>
        ${opts.onCancel ? '<button data-a="cancel">Cancel</button>' : ''}
        <button class="primary" data-a="done">${opts.doneLabel || 'Done'}</button>
      </div>
      <div class="ws-body">
        <div class="ws-parts">
          <h3>Body parts <span class="muted ws-count"></span></h3>
          <ul class="ws-tree"></ul>
          <h3>Add a part</h3>
          <div class="ws-add">${G.PART_ORDER.map((t) => `<button data-add="${t}">${G.PART_TYPES[t].label}</button>`).join('')}</div>
          <h3>Selected part</h3>
          <div class="ws-partops">
            <button data-a="layer" title="Front parts are drawn over the body, back parts behind it and darker">Front</button>
            <button data-a="mirror" title="Add a copy on the other side of the body">Mirror pair</button>
            <button data-a="stencil" title="Start from a simple shape in the current colour">Stencil</button>
            <button data-a="flip" title="Flip the drawing horizontally">Flip</button>
            <button data-a="clear">Clear</button>
            <button class="danger" data-a="delete">Delete</button>
          </div>
          <div class="row" style="margin-top:8px;font-size:13px"><span class="muted">Grows from</span> <select class="ws-parent"></select></div>
          <div class="ws-desc"></div>
        </div>
        <div class="ws-draw">
          <div class="ws-tools">
            <button data-t="pencil" title="Pencil (B)">Pencil</button>
            <button data-s="1" title="Brush 1 (1)">1</button><button data-s="2" title="Brush 2 (2)">2</button><button data-s="3" title="Brush 3 (3)">3</button>
            <button data-t="eraser" title="Eraser (E)">Eraser</button>
            <button data-t="fill" title="Fill (G)">Fill</button>
            <button data-t="line" title="Line (L)">Line</button>
            <button data-t="picker" title="Colour picker (I)">Picker</button>
            <button data-t="pivot" title="Set the joint this part turns around (P)">Pivot</button>
            <button data-a="mirrorx" title="Mirror strokes left-right (M)">Mirror X</button>
            <span class="sep"></span>
            <button data-a="undo" title="Undo (Ctrl+Z)">Undo</button>
            <button data-a="redo" title="Redo (Ctrl+Y)">Redo</button>
          </div>
          <canvas class="ws-grid" width="${GRID * ZOOM}" height="${GRID * ZOOM}"></canvas>
          <div class="ws-limb"></div>
          <div class="ws-palrow"><div class="ws-palette">${PALETTE.map((c) => `<div class="sw" data-c="${c}" style="background:${c}"></div>`).join('')}</div>
            <label>Custom <input type="color" class="ws-custom" value="#e0524f"></label></div>
        </div>
        <div class="ws-preview">
          <div>
            <div class="ws-pmodes">
              <button data-m="place" title="Drag parts to attach them">Place</button>
              <button data-m="walk">Walk</button><button data-m="idle">Idle</button><button data-m="fly">Fly</button><button data-m="swim">Swim</button><button data-m="cast">Cast</button>
            </div>
            <canvas class="ws-pcanvas" width="160" height="160"></canvas>
            <div class="ws-hint"></div>
          </div>
          <div>
            <h3>What this body can do</h3>
            <div class="ws-stats"></div>
          </div>
        </div>
      </div>`;
    document.getElementById('ui').appendChild(el);
    const $ = (q) => el.querySelector(q);
    const grid = $('.ws-grid'), gctx = grid.getContext('2d');
    const pc = $('.ws-pcanvas'), pctx = pc.getContext('2d');
    const nameIn = $('.ws-name');
    nameIn.value = S.d.name;
    nameIn.addEventListener('input', () => { S.d.name = nameIn.value; });

    const part = () => S.d.parts.find((p) => p.id === S.sel) || S.d.parts[0];
    const isRoot = (p) => !p.parent;
    const label = (p) => {
      const same = S.d.parts.filter((q) => q.type === p.type);
      return G.PART_TYPES[p.type].label + (same.length > 1 ? ' ' + (same.indexOf(p) + 1) : '');
    };
    function pushUndo() {
      S.undo.push(snapshot(S.d, S.sel));
      if (S.undo.length > 60) S.undo.shift();
      S.redo.length = 0;
    }
    function restore(sn) {
      S.d = { name: sn.name, parts: sn.parts };
      S.sel = S.d.parts.some((p) => p.id === sn.sel) ? sn.sel : S.d.parts[0].id;
      changed(true);
    }
    function changed(structure) {
      S.rigDirty = true;
      if (structure) renderTree();
      renderSide();
      drawGrid();
    }

    // ---------- parts list ----------
    function depthOf(p) { let d = 0, q = p; const by = layout(S.d).byId; while (q && q.parent && d < 20) { q = by[q.parent]; d++; } return d; }
    function renderTree() {
      const ul = $('.ws-tree');
      ul.innerHTML = '';
      const L = layout(S.d);
      const order = [];
      const visit = (p) => { order.push(p); for (const c of S.d.parts) if (c.parent === p.id) visit(c); };
      visit(L.root);
      for (const p of S.d.parts) if (!order.includes(p)) order.push(p);
      for (const p of order) {
        const li = document.createElement('li');
        if (p.id === S.sel) li.className = 'sel';
        li.style.paddingLeft = 6 + depthOf(p) * 12 + 'px';
        const cv = G.pxCanvas(p.px, p.w, p.h);
        const thumb = document.createElement('canvas');
        thumb.width = 22; thumb.height = 22;
        const tc = thumb.getContext('2d');
        tc.imageSmoothingEnabled = false;
        const r = L.pos[p.id];
        if (!r.empty) {
          const bw = r.bx1 - r.bx0 + 1, bh = r.by1 - r.by0 + 1, k = Math.min(22 / bw, 22 / bh);
          tc.drawImage(cv, r.bx0, r.by0, bw, bh, (22 - bw * k) / 2, (22 - bh * k) / 2, bw * k, bh * k);
        }
        li.appendChild(thumb);
        const t = document.createElement('span');
        t.textContent = label(p);
        li.appendChild(t);
        if (r.empty) { const e = document.createElement('span'); e.className = 'empty'; e.textContent = 'empty'; li.appendChild(e); }
        const lay = document.createElement('span');
        lay.className = 'lay';
        lay.textContent = isRoot(p) ? 'root' : p.layer === 0 ? 'back' : 'front';
        li.appendChild(lay);
        li.addEventListener('click', () => { S.sel = p.id; changed(true); });
        ul.appendChild(li);
      }
      $('.ws-count').textContent = `${S.d.parts.length}/${G.MAX_PARTS}`;
    }
    function renderSide() {
      const p = part();
      const T = G.PART_TYPES[p.type];
      $('.ws-desc').textContent = T.desc;
      const lb = el.querySelector('[data-a="layer"]');
      lb.textContent = p.layer === 0 ? 'Back' : 'Front';
      lb.disabled = isRoot(p);
      el.querySelector('[data-a="delete"]').disabled = isRoot(p);
      el.querySelector('[data-a="mirror"]').disabled = isRoot(p) || S.d.parts.length >= G.MAX_PARTS;
      for (const b of el.querySelectorAll('[data-add]')) b.disabled = S.d.parts.length >= G.MAX_PARTS;
      // parent choice
      const sel = $('.ws-parent');
      sel.innerHTML = '';
      sel.disabled = isRoot(p);
      if (isRoot(p)) sel.innerHTML = '<option>— (root)</option>';
      else {
        const bad = descendants(S.d, p.id);
        for (const q of S.d.parts) if (!bad.has(q.id)) {
          const o = document.createElement('option');
          o.value = q.id; o.textContent = label(q); o.selected = q.id === p.parent;
          sel.appendChild(o);
        }
      }
      // limb controls
      const lim = $('.ws-limb');
      if (T.limb) {
        lim.innerHTML = `<label>${p.type === 'leg' ? 'Knee' : 'Elbow'} at <input type="range" min="20" max="80" value="${Math.round((p.joint || 0.5) * 100)}" class="ws-joint"></label>
          <button data-a="bend">${p.type === 'leg' ? 'Knee' : 'Elbow'} points ${(p.bend || T.bend) > 0 ? 'forward' : 'backward'}</button>`;
        lim.querySelector('.ws-joint').addEventListener('input', (e) => { p.joint = +e.target.value / 100; S.rigDirty = true; drawGrid(); });
        lim.querySelector('.ws-joint').addEventListener('pointerdown', pushUndo);
      } else lim.innerHTML = '<span>Pick the pivot: the point where this part joins its parent and turns.</span>';
      for (const b of el.querySelectorAll('[data-t]')) b.classList.toggle('on', b.dataset.t === S.tool);
      for (const b of el.querySelectorAll('[data-s]')) b.classList.toggle('on', +b.dataset.s === S.size);
      el.querySelector('[data-a="mirrorx"]').classList.toggle('on', S.mirror);
      for (const b of el.querySelectorAll('[data-m]')) b.classList.toggle('on', b.dataset.m === S.mode);
      for (const s of el.querySelectorAll('.sw')) s.classList.toggle('sel', G.hexPx(s.dataset.c) === S.color);
      $('.ws-hint').textContent = S.mode === 'place'
        ? 'Click a part to select it. Drag the selected part to move it; drop it over another part to attach it there.'
        : S.mode === 'cast' ? 'Move the pointer over the preview: the casting arm and the head follow it.' : 'The animation runs on your drawing exactly as it will in the world.';
      renderStats();
    }
    function renderStats() {
      let st;
      try { st = G.bodyStats(new G.Rig(exportDesign(S.d))); } catch (e) { st = null; }
      const box = $('.ws-stats');
      if (!st) { box.textContent = 'Draw a torso to begin.'; return; }
      const melee = { bite: 'Bite', whip: 'Tail whip', claw: 'Claw', ram: 'Ram' }[st.melee];
      const rows = [
        ['Health', st.maxHp], ['Speed', st.speed], ['Jump', st.jump],
        ['Flight', st.flight === 'fly' ? 'Flies' : st.flight === 'glide' ? 'Glides' : 'None'],
        ['Climb walls', st.cling ? 'Yes' : 'No'], ['Swimming', '×' + st.swim.toFixed(2)],
        ['Light radius', st.light], ['Melee', `${melee} (${st.meleeDmg})`],
        ['Casts from', st.castFrom], ['Mana cost', '×' + st.manaMult.toFixed(2)],
        ['Knockback resist', Math.round(st.knockResist * 100) + '%'], ['Pixels', st.pixels],
      ];
      box.innerHTML = rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
    }

    // ---------- drawing grid ----------
    function drawGrid(preview) {
      const p = part(), N = p.w, Z = grid.width / N;
      gctx.setTransform(1, 0, 0, 1, 0, 0);
      gctx.fillStyle = '#0a0810'; gctx.fillRect(0, 0, grid.width, grid.height);
      gctx.fillStyle = '#121019';
      for (let y = 0; y < N; y++) for (let x = (y & 1); x < N; x += 2) gctx.fillRect(x * Z, y * Z, Z, Z);
      // the parent faintly behind, for reference
      const L = layout(S.d);
      if (p.parent && L.byId[p.parent]) {
        const par = L.byId[p.parent];
        gctx.globalAlpha = 0.16;
        for (let i = 0; i < par.px.length; i++) {
          if (!par.px[i]) continue;
          const x = (i % par.w) - p.attach[0] + p.pivot[0], y = ((i / par.w) | 0) - p.attach[1] + p.pivot[1];
          if (x < 0 || y < 0 || x >= N || y >= N) continue;
          gctx.fillStyle = G.pxHex(par.px[i]);
          gctx.fillRect(Math.floor(x) * Z, Math.floor(y) * Z, Z, Z);
        }
        gctx.globalAlpha = 1;
      }
      const px = preview || p.px;
      for (let i = 0; i < px.length; i++) {
        if (!px[i]) continue;
        gctx.fillStyle = G.pxHex(px[i]);
        gctx.fillRect((i % N) * Z, ((i / N) | 0) * Z, Z, Z);
      }
      gctx.strokeStyle = 'rgba(255,255,255,0.05)'; gctx.lineWidth = 1;
      gctx.beginPath();
      for (let k = 0; k <= N; k++) { gctx.moveTo(k * Z + 0.5, 0); gctx.lineTo(k * Z + 0.5, N * Z); gctx.moveTo(0, k * Z + 0.5); gctx.lineTo(N * Z, k * Z + 0.5); }
      gctx.stroke();
      gctx.strokeStyle = 'rgba(255,255,255,0.12)';
      gctx.beginPath();
      for (let k = 0; k <= N; k += 8) { gctx.moveTo(k * Z + 0.5, 0); gctx.lineTo(k * Z + 0.5, N * Z); gctx.moveTo(0, k * Z + 0.5); gctx.lineTo(N * Z, k * Z + 0.5); }
      gctx.stroke();
      if (S.mirror) { gctx.strokeStyle = 'rgba(232,198,106,0.5)'; gctx.beginPath(); gctx.moveTo(N * Z / 2, 0); gctx.lineTo(N * Z / 2, N * Z); gctx.stroke(); }
      // axis, joint and tip of limbs and chains
      const T = G.PART_TYPES[p.type];
      const sp = G.splitPart(Object.assign({}, p, { px }));
      const [pvx, pvy] = p.pivot;
      if (T.limb || T.chain) {
        gctx.strokeStyle = 'rgba(95,214,196,0.7)'; gctx.lineWidth = 2;
        gctx.beginPath(); gctx.moveTo(pvx * Z, pvy * Z); gctx.lineTo(sp.tip[0] * Z, sp.tip[1] * Z); gctx.stroke();
        gctx.fillStyle = '#5fd6c4';
        for (let k = 1; k < sp.segs.length; k++) {
          const [sx, sy] = sp.segs[k].start;
          gctx.beginPath(); gctx.arc(sx * Z, sy * Z, 5, 0, G.TAU); gctx.fill();
        }
      }
      // attach points of the children
      for (const c of S.d.parts) if (c.parent === p.id) {
        gctx.fillStyle = '#9a7cff';
        gctx.fillRect(c.attach[0] * Z - 3, c.attach[1] * Z - 3, 6, 6);
      }
      // pivot
      gctx.strokeStyle = '#e8c66a'; gctx.lineWidth = 2;
      gctx.beginPath();
      gctx.arc(pvx * Z, pvy * Z, 7, 0, G.TAU);
      gctx.moveTo(pvx * Z - 12, pvy * Z); gctx.lineTo(pvx * Z + 12, pvy * Z);
      gctx.moveTo(pvx * Z, pvy * Z - 12); gctx.lineTo(pvx * Z, pvy * Z + 12);
      gctx.stroke();
    }
    function cellAt(e) {
      const r = grid.getBoundingClientRect(), p = part();
      const fx = ((e.clientX - r.left) / r.width) * p.w, fy = ((e.clientY - r.top) / r.height) * p.h;
      return { x: Math.floor(fx), y: Math.floor(fy), fx, fy };
    }
    function plot(px, N, x, y, col) {
      const r0 = -Math.floor((S.size - 1) / 2), r1 = r0 + S.size - 1;
      const put = (xx, yy) => { if (xx >= 0 && yy >= 0 && xx < N && yy < N) px[yy * N + xx] = col; };
      for (let dy = r0; dy <= r1; dy++) for (let dx = r0; dx <= r1; dx++) {
        put(x + dx, y + dy);
        if (S.mirror) put(N - 1 - (x + dx), y + dy);
      }
    }
    function line(px, N, x0, y0, x1, y1, col) {
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let guard = 0; guard < 400; guard++) {
        plot(px, N, x0, y0, col);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
    function fill(px, N, x, y, col) {
      const target = px[y * N + x];
      if (target === col) return;
      const st = [x, y];
      while (st.length) {
        const yy = st.pop(), xx = st.pop();
        if (xx < 0 || yy < 0 || xx >= N || yy >= N || px[yy * N + xx] !== target) continue;
        px[yy * N + xx] = col;
        st.push(xx + 1, yy, xx - 1, yy, xx, yy + 1, xx, yy - 1);
      }
    }
    grid.addEventListener('pointerdown', (e) => {
      const p = part(), c = cellAt(e), N = p.w;
      if (c.x < 0 || c.y < 0 || c.x >= N || c.y >= N) return;
      grid.setPointerCapture(e.pointerId);
      const tool = e.button === 2 ? 'eraser' : S.tool;
      if (tool === 'picker') {
        const v = p.px[c.y * N + c.x];
        if (v) { S.color = v; $('.ws-custom').value = G.pxHex(v); S.tool = 'pencil'; renderSide(); }
        return;
      }
      pushUndo();
      if (tool === 'pivot') { p.pivot = [c.x + 0.5, c.y + 0.5]; S.stroke = { tool }; changed(false); return; }
      if (tool === 'fill') { fill(p.px, N, c.x, c.y, S.color); changed(true); return; }
      if (tool === 'line') { S.stroke = { tool, x: c.x, y: c.y }; return; }
      const col = tool === 'eraser' ? 0 : S.color;
      plot(p.px, N, c.x, c.y, col);
      S.stroke = { tool, x: c.x, y: c.y, col };
      S.rigDirty = true;
      drawGrid();
    });
    grid.addEventListener('pointermove', (e) => {
      if (!S.stroke) return;
      const p = part(), c = cellAt(e), N = p.w;
      const s = S.stroke;
      if (s.tool === 'pivot') { p.pivot = [G.clamp(c.x, 0, N - 1) + 0.5, G.clamp(c.y, 0, N - 1) + 0.5]; drawGrid(); return; }
      if (s.tool === 'line') {
        const tmp = Uint32Array.from(p.px);
        line(tmp, N, s.x, s.y, c.x, c.y, S.color);
        drawGrid(tmp);
        return;
      }
      line(p.px, N, s.x, s.y, c.x, c.y, s.col);
      s.x = c.x; s.y = c.y;
      S.rigDirty = true;
      drawGrid();
    });
    const endStroke = (e) => {
      if (!S.stroke) return;
      const s = S.stroke;
      S.stroke = null;
      if (s.tool === 'line' && e) { const p = part(), c = cellAt(e); line(p.px, p.w, s.x, s.y, G.clamp(c.x, 0, p.w - 1), G.clamp(c.y, 0, p.h - 1), S.color); }
      changed(true);
    };
    grid.addEventListener('pointerup', endStroke);
    grid.addEventListener('pointercancel', () => endStroke(null));
    grid.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---------- part operations ----------
    function defaultAttach(type, parent) {
      const L = layout(S.d), r = L.pos[parent.id];
      const cx = r.empty ? parent.pivot[0] : (r.bx0 + r.bx1 + 1) / 2, cy = r.empty ? parent.pivot[1] : (r.by0 + r.by1 + 1) / 2;
      const x0 = r.empty ? cx - 6 : r.bx0, x1 = r.empty ? cx + 6 : r.bx1 + 1, y0 = r.empty ? cy - 6 : r.by0, y1 = r.empty ? cy + 6 : r.by1 + 1;
      switch (type) {
        case 'head': return [G.lerp(cx, x1, 0.7), y0 + 1];
        case 'arm': return [G.lerp(cx, x1, 0.35), G.lerp(y0, cy, 0.5)];
        case 'leg': return [cx, y1 - 2];
        case 'tail': return [x0 + 2, cy];
        case 'tentacle': return [cx, y1 - 2];
        case 'wing': return [G.lerp(x0, cx, 0.6), y0 + 2];
        case 'eye': return [G.lerp(cx, x1, 0.45), G.lerp(y0, cy, 0.6)];
        case 'jaw': return [G.lerp(cx, x1, 0.4), G.lerp(cy, y1, 0.55)];
        default: return [cx, y0 + 1];
      }
    }
    function addPart(type) {
      if (S.d.parts.length >= G.MAX_PARTS) return;
      pushUndo();
      const cur = part();
      const head = S.d.parts.find((q) => q.type === 'head');
      let parent = cur;
      if ((type === 'eye' || type === 'jaw') && cur.type !== 'head' && head) parent = head;
      if (G.PART_TYPES[parent.type].limb && type !== 'ornament') parent = layout(S.d).root;
      const p = { id: newId(), type, w: GRID, h: GRID, px: new Uint32Array(GRID * GRID), pivot: DEF_PIVOT[type].slice(), parent: parent.id, attach: defaultAttach(type, parent), layer: 1, joint: 0.5, bend: 0 };
      S.d.parts.push(p);
      S.sel = p.id;
      changed(true);
    }
    function applyStencil(p) {
      const s = stencil(p.type, S.color);
      const N = p.w;
      p.px.fill(0);
      const ox = Math.round(p.pivot[0] - s.pivot[0]), oy = Math.round(p.pivot[1] - s.pivot[1]);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const v = s.px[y * s.w + x];
        const X = x + ox, Y = y + oy;
        if (v && X >= 0 && Y >= 0 && X < N && Y < N) p.px[Y * N + X] = v >>> 0;
      }
    }
    function removePart(p) {
      if (isRoot(p)) return;
      pushUndo();
      const par = S.d.parts.find((q) => q.id === p.parent);
      for (const c of S.d.parts) if (c.parent === p.id) {
        c.parent = par.id;
        c.attach = [p.attach[0] + c.attach[0] - p.pivot[0], p.attach[1] + c.attach[1] - p.pivot[1]];
      }
      S.d.parts.splice(S.d.parts.indexOf(p), 1);
      S.sel = par.id;
      changed(true);
    }
    function mirrorPart(p) {
      if (isRoot(p) || S.d.parts.length >= G.MAX_PARTS) return;
      pushUndo();
      const q = Object.assign({}, p, { id: newId(), px: Uint32Array.from(p.px), pivot: p.pivot.slice(), attach: [p.attach[0] + (p.layer ? -2 : 2), p.attach[1]], layer: p.layer ? 0 : 1 });
      S.d.parts.push(q);
      const kids = S.d.parts.filter((c) => c.parent === p.id && c !== q);
      for (const c of kids) {
        if (S.d.parts.length >= G.MAX_PARTS) break;
        S.d.parts.push(Object.assign({}, c, { id: newId(), parent: q.id, px: Uint32Array.from(c.px), pivot: c.pivot.slice(), attach: c.attach.slice(), layer: q.layer }));
      }
      S.sel = q.id;
      changed(true);
    }
    function loadDesign(d) {
      if (!G.Design.valid(d)) { toast('That is not a valid creature.'); return; }
      pushUndo();
      S.d = normalize(d);
      S.sel = S.d.parts.find((p) => !p.parent).id;
      nameIn.value = S.d.name;
      changed(true);
    }
    function toast(msg) {
      const t = document.createElement('div');
      t.className = 'toasts';
      t.innerHTML = `<div class="toast">${msg}</div>`;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 3200);
    }
    function modal(html, onReady) {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="panel">${html}</div>`;
      el.appendChild(back);
      back.addEventListener('click', (e) => { if (e.target === back) back.remove(); });
      onReady(back, () => back.remove());
    }
    function validate() {
      const empty = S.d.parts.filter((p) => !p.px.some((v) => v));
      const root = S.d.parts.find((p) => !p.parent);
      if (!root || empty.includes(root)) return 'Draw the torso first: everything grows from it.';
      let n = 0; for (const v of root.px) if (v) n++;
      if (n < 12) return 'The torso needs at least 12 pixels.';
      return null;
    }

    el.addEventListener('click', (e) => {
      const b = e.target.closest('button, .sw');
      if (!b) return;
      if (b.classList.contains('sw')) { S.color = G.hexPx(b.dataset.c); $('.ws-custom').value = b.dataset.c; if (S.tool === 'eraser' || S.tool === 'picker' || S.tool === 'pivot') S.tool = 'pencil'; renderSide(); return; }
      if (b.dataset.add) { addPart(b.dataset.add); return; }
      if (b.dataset.t) { S.tool = b.dataset.t; renderSide(); return; }
      if (b.dataset.s) { S.size = +b.dataset.s; if (S.tool !== 'eraser') S.tool = 'pencil'; renderSide(); return; }
      if (b.dataset.m) { S.mode = b.dataset.m; if (S.mode !== 'place') S.anim = S.mode; S.rigDirty = true; renderSide(); return; }
      const p = part();
      switch (b.dataset.a) {
        case 'layer': if (!isRoot(p)) { pushUndo(); p.layer = p.layer ? 0 : 1; changed(true); } break;
        case 'mirror': mirrorPart(p); break;
        case 'stencil': pushUndo(); applyStencil(p); changed(true); break;
        case 'flip': {
          pushUndo();
          const N = p.w, src = Uint32Array.from(p.px);
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) p.px[y * N + x] = src[y * N + (N - 1 - x)];
          p.pivot = [N - p.pivot[0], p.pivot[1]];
          for (const c of S.d.parts) if (c.parent === p.id) c.attach = [N - c.attach[0], c.attach[1]];
          changed(true);
          break;
        }
        case 'clear': pushUndo(); p.px.fill(0); changed(true); break;
        case 'delete': removePart(p); break;
        case 'bend': pushUndo(); p.bend = -((p.bend || G.PART_TYPES[p.type].bend || 1)); changed(false); break;
        case 'mirrorx': S.mirror = !S.mirror; renderSide(); drawGrid(); break;
        case 'undo': if (S.undo.length) { S.redo.push(snapshot(S.d, S.sel)); restore(S.undo.pop()); } break;
        case 'redo': if (S.redo.length) { S.undo.push(snapshot(S.d, S.sel)); restore(S.redo.pop()); } break;
        case 'random': loadDesign(G.randomCreature(new G.RNG((Math.random() * 2 ** 31) | 0))); break;
        case 'export': {
          let code = '';
          try { code = G.Design.encode(exportDesign(S.d)); } catch (err) { code = 'error: ' + err.message; }
          modal(`<h2>Export creature</h2><p class="muted">Copy this code to keep your creature or share it.</p><textarea readonly>${code}</textarea><div class="row"><button class="primary" data-x="copy">Copy</button><button data-x="close">Close</button></div>`, (m, close) => {
            const ta = m.querySelector('textarea');
            ta.select();
            m.querySelector('[data-x="copy"]').onclick = () => { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (err) { document.execCommand('copy'); } toast('Copied.'); };
            m.querySelector('[data-x="close"]').onclick = close;
          });
          break;
        }
        case 'import':
          modal('<h2>Import creature</h2><p class="muted">Paste a creature code (it starts with SCRAWL1:).</p><textarea spellcheck="false"></textarea><div class="row"><button class="primary" data-x="ok">Import</button><button data-x="close">Cancel</button></div>', (m, close) => {
            m.querySelector('[data-x="ok"]').onclick = () => {
              try { loadDesign(G.Design.decode(m.querySelector('textarea').value)); close(); } catch (err) { toast('That code could not be read.'); }
            };
            m.querySelector('[data-x="close"]').onclick = close;
          });
          break;
        case 'cancel': E.close(); opts.onCancel(); break;
        case 'done': {
          const err = validate();
          if (err) { toast(err); break; }
          const d = exportDesign(S.d);
          d.parts = d.parts.filter((q) => q.px.some((v) => v) || !q.parent);
          const keep = new Set(d.parts.map((q) => q.id));
          const root = d.parts.find((q) => !q.parent);
          for (const q of d.parts) if (q.parent && !keep.has(q.parent)) q.parent = root.id;
          d.name = (S.d.name || '').trim() || 'Nameless';
          E.close();
          opts.onDone && opts.onDone(d);
          break;
        }
      }
    });
    $('.ws-presets').addEventListener('change', (e) => {
      const i = e.target.value;
      if (i !== '') loadDesign(G.PRESETS[+i].make());
      e.target.value = '';
    });
    $('.ws-parent').addEventListener('change', (e) => {
      const p = part();
      const L = layout(S.d);
      const np = L.byId[e.target.value];
      if (!np || isRoot(p)) return;
      pushUndo();
      // keep the part where it is on screen while changing what it grows from
      const here = L.pos[p.id], there = L.pos[np.id];
      p.parent = np.id;
      p.attach = [here.x - there.x + np.pivot[0], here.y - there.y + np.pivot[1]];
      changed(true);
    });
    $('.ws-custom').addEventListener('input', (e) => { S.color = G.hexPx(e.target.value); if (S.tool !== 'pencil' && S.tool !== 'fill' && S.tool !== 'line') S.tool = 'pencil'; renderSide(); });
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); el.querySelector(e.shiftKey ? '[data-a="redo"]' : '[data-a="undo"]').click(); return; }
      if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); el.querySelector('[data-a="redo"]').click(); return; }
      const tools = { b: 'pencil', e: 'eraser', g: 'fill', l: 'line', i: 'picker', p: 'pivot' };
      if (tools[k]) { S.tool = tools[k]; renderSide(); }
      else if (k === 'm') { S.mirror = !S.mirror; renderSide(); drawGrid(); }
      else if (k >= '1' && k <= '3') { S.size = +k; renderSide(); }
    };
    addEventListener('keydown', onKey);

    // ---------- preview ----------
    let view = { x: -40, y: -40, s: 80 };
    function fitView() {
      const L = layout(S.d);
      const w = L.x1 - L.x0, h = L.y1 - L.y0;
      const s = Math.ceil(G.clamp(Math.max(w, h) * 1.5 + 24, 72, 220));
      view = { x: Math.floor((L.x0 + L.x1) / 2 - s / 2), y: Math.floor((L.y0 + L.y1) / 2 - s / 2), s };
      if (pc.width !== s) { pc.width = s; pc.height = s; }
      return L;
    }
    const canv = {};
    function partCanvas(p) {
      const key = p.id;
      const c = canv[key];
      let h = 0;
      for (let i = 0; i < p.px.length; i++) if (p.px[i]) h = (Math.imul(h, 31) + p.px[i] + i) | 0;
      if (c && c.h === h && c.layer === p.layer) return c;
      canv[key] = { h, layer: p.layer, c: G.pxCanvas(p.px, p.w, p.h, p.layer === 0 && p.parent ? 0.68 : 0) };
      return canv[key];
    }
    function pickPart(L, x, y, exclude) {
      const order = drawOrderOf(L);
      for (let k = order.length - 1; k >= 0; k--) {
        const p = order[k];
        if (exclude && exclude.has(p.id)) continue;
        const r = L.pos[p.id];
        const lx = Math.floor(x - r.x + p.pivot[0]), ly = Math.floor(y - r.y + p.pivot[1]);
        if (lx >= 0 && ly >= 0 && lx < p.w && ly < p.h && p.px[ly * p.w + lx]) return p;
      }
      return null;
    }
    function drawOrderOf(L) {
      return S.d.parts.filter((p) => p.layer === 0 && p !== L.root).concat(S.d.parts.filter((p) => p.layer !== 0 || p === L.root));
    }
    function drawPlace() {
      const L = fitView();
      pctx.setTransform(1, 0, 0, 1, 0, 0);
      pctx.imageSmoothingEnabled = false;
      pctx.fillStyle = '#0d0b14'; pctx.fillRect(0, 0, pc.width, pc.height);
      for (const p of drawOrderOf(L)) {
        const r = L.pos[p.id];
        if (r.empty) continue;
        pctx.globalAlpha = S.drag && S.drag.id !== p.id ? 0.85 : 1;
        pctx.drawImage(partCanvas(p).c, Math.round(r.x - p.pivot[0] - view.x), Math.round(r.y - p.pivot[1] - view.y));
      }
      pctx.globalAlpha = 1;
      const p = part(), r = L.pos[p.id];
      if (!r.empty) {
        pctx.strokeStyle = 'rgba(232,198,106,0.9)'; pctx.lineWidth = 1;
        pctx.setLineDash([2, 2]);
        pctx.strokeRect(Math.round(r.x - p.pivot[0] + r.bx0 - view.x) - 0.5, Math.round(r.y - p.pivot[1] + r.by0 - view.y) - 0.5, r.bx1 - r.bx0 + 2, r.by1 - r.by0 + 2);
        pctx.setLineDash([]);
      }
      pctx.fillStyle = '#e8c66a';
      pctx.fillRect(Math.round(r.x - view.x) - 1, Math.round(r.y - view.y) - 1, 2, 2);
    }
    function drawAnim(dt) {
      if (S.rigDirty || !S.rig) {
        S.rigDirty = false;
        try {
          S.rig = new G.Rig(exportDesign(S.d));
          S.rigStats = G.bodyStats(S.rig);
          const L = fitView();
          S.floor = Math.ceil(S.rig.box.y1);
          S.px = 0; S.t = 0;
          view.y = Math.floor(Math.min(view.y, S.floor + 10 - view.s));
          if (S.floor + 14 > view.y + view.s) view.y = S.floor + 14 - view.s;
          void L;
        } catch (err) { S.rig = null; }
      }
      const rig = S.rig;
      pctx.setTransform(1, 0, 0, 1, 0, 0);
      pctx.imageSmoothingEnabled = false;
      pctx.fillStyle = S.anim === 'swim' ? '#10243a' : '#0d0b14';
      pctx.fillRect(0, 0, pc.width, pc.height);
      if (!rig) return;
      S.t += dt;
      const mode = S.anim, st = S.rigStats;
      const speed = mode === 'walk' ? st.speed : mode === 'fly' || mode === 'swim' ? st.speed * 0.7 : 0;
      S.px += speed * dt;
      const fy = S.floor;
      const ground = (x, y0, y1) => (fy >= y0 && fy <= y1 ? fy : null);
      const aim = mode === 'cast' ? Math.atan2(S.aimY - (fy - 20), S.aimX - S.px) : 0;
      const y = mode === 'fly' ? -10 + Math.sin(S.t * 3) * 4 : mode === 'swim' ? -6 + Math.sin(S.t * 2) * 2 : 0;
      rig.update(Math.min(dt, 0.05), { x: S.px, y, vx: speed, vy: 0, f: 1, aim, grounded: mode === 'walk' || mode === 'idle' || mode === 'cast', flying: mode === 'fly', gliding: false, swimming: mode === 'swim', casting: mode === 'cast' ? 1 : 0, attack: 0, bite: 0, ground });
      const camX = Math.round(S.px - view.s / 2), camY = view.y;
      if (mode !== 'fly' && mode !== 'swim') {
        pctx.fillStyle = '#3a3150';
        pctx.fillRect(0, fy - camY, pc.width, pc.height);
        pctx.fillStyle = '#4a3d5c';
        for (let x = -((camX % 8) + 8) % 8; x < pc.width; x += 8) pctx.fillRect(x, fy - camY, 4, 1);
      }
      rig.draw(pctx, camX, camY, 0);
    }
    pc.addEventListener('pointerdown', (e) => {
      if (S.mode !== 'place') return;
      const L = layout(S.d);
      const r = pc.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * view.s + view.x, y = ((e.clientY - r.top) / r.height) * view.s + view.y;
      const hitP = pickPart(L, x, y);
      if (hitP && hitP.id !== S.sel) { S.sel = hitP.id; changed(true); }
      const p = part();
      if (isRoot(p)) return;
      const pr = L.pos[p.id];
      pushUndo();
      S.drag = { id: p.id, gx: x - pr.x, gy: y - pr.y };
      pc.setPointerCapture(e.pointerId);
    });
    pc.addEventListener('pointermove', (e) => {
      const r = pc.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * view.s + view.x, y = ((e.clientY - r.top) / r.height) * view.s + view.y;
      if (S.mode === 'cast') { S.aimX = x - view.x - view.s / 2 + S.px; S.aimY = y; return; }
      if (!S.drag) return;
      const L = layout(S.d);
      const p = part();
      const nx = x - S.drag.gx, ny = y - S.drag.gy;
      const bad = descendants(S.d, p.id);
      const under = pickPart(L, nx, ny, bad);
      const par = under || L.byId[p.parent];
      const pp = L.pos[par.id];
      p.parent = par.id;
      p.attach = [Math.round(nx - pp.x + par.pivot[0]), Math.round(ny - pp.y + par.pivot[1])];
      S.rigDirty = true;
    });
    const endDrag = () => { if (S.drag) { S.drag = null; changed(true); } };
    pc.addEventListener('pointerup', endDrag);
    pc.addEventListener('pointercancel', endDrag);

    function loop(now) {
      if (!E.isOpen) return;
      const dt = Math.min(0.05, (now - S.last) / 1000);
      S.last = now;
      if (S.mode === 'place') drawPlace(); else drawAnim(dt);
      S.raf = requestAnimationFrame(loop);
    }
    E._el = el;
    E._S = S;
    E._onKey = onKey;
    renderTree();
    renderSide();
    drawGrid();
    S.raf = requestAnimationFrame(loop);
  };

  E.close = function () {
    if (!E.isOpen) return;
    E.isOpen = false;
    cancelAnimationFrame(E._S.raf);
    removeEventListener('keydown', E._onKey);
    E._el.remove();
    E._el = E._S = null;
  };
  E.normalize = normalize;
  E.exportDesign = exportDesign;
  E.layout = layout;
})();
