// Hamsterrível — cosmetic gore: blood droplets with physics, stains on a decal layer, gibs with
// the hamster's own fur and clothes, pulsing spurts, intestines, organs, smoke, ash and comic pops.
// Spawned locally on every client from seeded 'hit'/'death'/'boom' events.
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;

  const Gore = HR.Gore = {
    parts: [], gibs: [], spurts: [], pops: [], guts: new Map(), xray: new Map(), flashes: [], pools: new Map(),
    shake: 0, intensity: 1, maxParts: 2400, style: 'sangue', decal: null, decalCtx: null, level: null,
  };
  const BLOODS = {
    sangue: ['#c8102e', '#a00c25', '#e0263f', '#7e0a1c'],
    verde: ['#4caf2a', '#2f8a17', '#7bd34a', '#226b10'],
    confete: ['#ff4d6d', '#ffd23f', '#3fc1ff', '#7bff6b', '#c77dff', '#ff9f1c'],
  };
  const bloodCol = (r) => { const p = BLOODS[Gore.style] || BLOODS.sangue; return p[Math.floor(r() * p.length)]; };
  const darkCache = {};
  const darker = (c) => darkCache[c] || (darkCache[c] = '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.55).toString(16).padStart(2, '0')).join(''));

  Gore.reset = function (level) {
    Gore.parts = []; Gore.gibs = []; Gore.spurts = []; Gore.pops = []; Gore.guts = new Map(); Gore.xray = new Map(); Gore.pools = new Map();
    Gore.level = level;
    if (level && typeof document !== 'undefined') {
      Gore.decal = HR.Spr.newCanvas(level.w * T, level.h * T);
      Gore.decalCtx = Gore.decal.getContext('2d');
    }
  };
  Gore.keepDecals = function (level) {
    // new run on the same map: keep the stains, drop the flying bits
    Gore.parts = []; Gore.gibs = Gore.gibs.filter((g) => g.rest); Gore.spurts = []; Gore.guts = new Map(); Gore.pools = new Map();
    Gore.level = level;
  };

  function n(base) { return Math.max(1, Math.round(base * Gore.intensity)); }

  function drop(r, x, y, vx, vy, opts) {
    if (Gore.parts.length > Gore.maxParts) Gore.parts.splice(0, 40);
    Gore.parts.push(Object.assign({ x, y, vx, vy, life: 2.5 + r() * 2, c: bloodCol(r), k: 'blood', sz: r() < 0.25 ? 2 : 1, src: Gore.src }, opts || {}));
  }
  function spray(r, x, y, dx, dy, count, speed, spread) {
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(dy, dx) + (r() - 0.5) * (spread || 1.6);
      const s = speed * (0.35 + r() * 0.9);
      drop(r, x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, Math.cos(a) * s, Math.sin(a) * s - 40);
    }
  }
  function puff(r, x, y, count, kind, col) {
    for (let i = 0; i < count; i++) Gore.parts.push({ x: x + (r() - 0.5) * 6, y: y + (r() - 0.5) * 6, vx: (r() - 0.5) * 30, vy: -10 - r() * 30, life: 0.6 + r() * 0.8, c: col || (kind === 'ash' ? '#3a3330' : 'rgba(80,80,80,0.6)'), k: kind, sz: 1 });
  }
  Gore.puff = (x, y, count, kind, col) => puff(Math.random, x, y, count, kind, col);
  Gore.pop = function (text, x, y, c) {
    // stack fresh pops above each other instead of drawing them on top of one another
    let k = 0;
    for (const p of Gore.pops) if (p.t < 0.5 && Math.abs(p.x - x) < 40 && Math.abs(p.y - y + k * 12) < 12) k++;
    if (Gore.pops.length > 14) Gore.pops.shift();
    Gore.pops.push({ text, x, y: y - k * 12, t: 0, c: c || 0 });
  };

  function gibFromSnapshot(snap, x, y, vx, vy, va, bleed) {
    if (!snap) return null;
    const g = { cv: snap.cv, w: snap.w, h: snap.h, x, y, vx, vy, ang: 0, va, life: 25, bleed: bleed || 0, rest: false, onGround: false };
    Gore.gibs.push(g);
    if (Gore.gibs.length > 160) Gore.gibs.shift();
    return g;
  }
  // Shatter a snapshot into small chunks that fly apart.
  function shatter(r, snap, x, y, power) {
    if (!snap) return;
    const pieces = [];
    const sz = 4;
    for (let yy = 0; yy < snap.h; yy += sz) for (let xx = 0; xx < snap.w; xx += sz) pieces.push([xx, yy]);
    const maxP = Math.min(pieces.length, n(18));
    for (let i = 0; i < maxP; i++) {
      const [xx, yy] = pieces[Math.floor(r() * pieces.length)];
      const cv = HR.Spr.newCanvas(sz, sz);
      cv.getContext('2d').drawImage(snap.cv, xx, yy, sz, sz, 0, 0, sz, sz);
      const a = r() * Math.PI * 2, s = power * (0.4 + r());
      gibFromSnapshot({ cv, w: sz, h: sz }, x + xx - snap.w / 2, y + yy - snap.h / 2, Math.cos(a) * s, Math.sin(a) * s - 120, (r() - 0.5) * 30, 0.6);
    }
  }
  // Organs and meat, drawn on a small grid that grows with the hamster model. Each kind is a list of
  // [x, y, w, h, colour] rects; the heart gets a second, squeezed frame and beats for a while.
  const ORGANS = {
    eye: [[2, 2, 4, 4, '#f6f2ea'], [3, 2, 2, 1, '#ffffff'], [3, 3, 2, 2, '#2a1a12'], [3, 3, 1, 1, '#ffffff'], [1, 3, 1, 2, '#e88496'], [6, 4, 1, 1, '#c8102e'], [0, 5, 2, 1, '#d97a8c'], [0, 6, 1, 1, '#b8485e']],
    heart: [[2, 2, 2, 2, '#9e0f26'], [5, 2, 2, 2, '#9e0f26'], [1, 3, 7, 3, '#b3122c'], [2, 6, 5, 1, '#9e0f26'], [3, 7, 3, 1, '#7e0a1c'], [4, 8, 1, 1, '#7e0a1c'], [2, 3, 2, 1, '#e8566c'], [4, 0, 2, 2, '#f0d6c0'], [6, 1, 1, 2, '#6aa0d8']],
    heart2: [[2, 3, 2, 2, '#9e0f26'], [5, 3, 2, 2, '#9e0f26'], [2, 4, 5, 3, '#c41633'], [3, 7, 3, 1, '#7e0a1c'], [3, 4, 1, 1, '#f07a8c'], [4, 1, 2, 2, '#f0d6c0']],
    lung: [[1, 1, 3, 7, '#ef9aa8'], [5, 1, 3, 7, '#ef9aa8'], [4, 0, 1, 3, '#f4e2d4'], [2, 3, 1, 1, '#c9677a'], [6, 5, 1, 1, '#c9677a'], [1, 7, 1, 1, '#c9677a'], [7, 2, 1, 1, '#f8c2cc']],
    liver: [[0, 3, 8, 3, '#6e1820'], [1, 2, 5, 1, '#6e1820'], [2, 6, 4, 1, '#55121a'], [1, 3, 3, 1, '#9a2a34']],
    kidney: [[2, 2, 4, 5, '#7a1622'], [1, 3, 1, 3, '#7a1622'], [5, 4, 1, 1, '#f0d6c0'], [2, 2, 2, 1, '#a8323e']],
    gut: [[0, 3, 3, 2, '#ec8fa1'], [2, 2, 3, 2, '#e07890'], [4, 3, 3, 2, '#ec8fa1'], [6, 4, 2, 3, '#e07890'], [1, 3, 1, 1, '#b8485e'], [5, 4, 1, 1, '#b8485e'], [7, 6, 1, 1, '#c8102e']],
    brain: [[1, 2, 7, 4, '#f2a1b0'], [2, 1, 5, 1, '#f2a1b0'], [2, 6, 5, 1, '#e48c9c'], [2, 3, 2, 1, '#c76a7c'], [5, 2, 1, 2, '#c76a7c'], [4, 4, 2, 1, '#c76a7c'], [1, 5, 1, 1, '#c8102e']],
    tooth: [[3, 1, 2, 4, '#f6f2e6'], [3, 5, 1, 2, '#e2d6bc'], [4, 5, 1, 1, '#c8102e']],
    bone: [[1, 4, 7, 1, '#f4f0e2'], [0, 3, 2, 3, '#f4f0e2'], [7, 3, 2, 3, '#f4f0e2'], [2, 5, 5, 1, '#d8d0bc'], [8, 4, 1, 1, '#c8102e']],
    rib: [[1, 6, 1, 1, '#f4f0e2'], [2, 5, 1, 1, '#f4f0e2'], [3, 4, 2, 1, '#f4f0e2'], [5, 4, 1, 1, '#f4f0e2'], [6, 5, 1, 1, '#f4f0e2'], [7, 6, 1, 1, '#c8102e']],
    spine: [[2, 2, 5, 4, '#f0ead8'], [4, 3, 1, 2, '#8c1a26'], [1, 3, 1, 2, '#f0ead8'], [7, 3, 1, 2, '#f0ead8'], [3, 6, 3, 1, '#c8102e']],
    meat: null, fat: null,
  };
  function organCanvas(kind, r) {
    const K = HR.Ham.K, S = Math.round(9 * K);
    const cv = HR.Spr.newCanvas(S, S);
    const c = cv.getContext('2d');
    const rect = (x, y, w, h, col) => { c.fillStyle = col; const X = Math.round(x * K), Y = Math.round(y * K); c.fillRect(X, Y, Math.max(1, Math.round((x + w) * K) - X), Math.max(1, Math.round((y + h) * K) - Y)); };
    let list = ORGANS[kind];
    if (kind === 'meat' || kind === 'fat') {
      // an irregular chunk: a dark edge, the body, a glossy spot
      list = [];
      const base = kind === 'fat' ? ['#d8b878', '#f2d9a2', '#fff1cc'] : ['#7e0a1c', '#c42a44', '#ee7c90'];
      const w = 2 + Math.floor(r() * 4), h = 2 + Math.floor(r() * 3), x0 = Math.floor((9 - w) / 2), y0 = Math.floor((9 - h) / 2);
      list.push([x0, y0, w, h, base[0]], [x0 + 0.5, y0, w - 1, h - 1, base[1]], [x0 + 1, y0, 1, 1, base[2]]);
      if (kind === 'meat' && r() < 0.5) list.push([x0 + w - 1, y0 + 1, 1, 1, '#f4f0e2']);   // a bit of bone in it
    }
    if (!list) list = ORGANS.gut;
    for (const q of list) rect(q[0], q[1], q[2], q[3], q[4]);
    return { cv, w: S, h: S };
  }
  function organ(r, kind, x, y, vx, vy) {
    const snap = organCanvas(kind, r);
    const g = gibFromSnapshot(snap, x, y, vx, vy, (r() - 0.5) * 20, kind === 'bone' || kind === 'tooth' || kind === 'rib' || kind === 'spine' || kind === 'fat' ? 0.2 : 1.6);
    if (g && kind === 'heart') { g.beat = 2.5 + r() * 3; g.cv2 = organCanvas('heart2', r).cv; }
    if (g && kind === 'eye') g.nerve = true;
    return g;
  }
  // a fistful of raw chunks (meat, fat, bone splinters) flying out of a wound
  function chunks(r, x, y, dx, count, power) {
    for (let i = 0; i < count; i++) {
      const k = r() < 0.18 ? 'fat' : r() < 0.25 ? (r() < 0.5 ? 'rib' : 'bone') : 'meat';
      organ(r, k, x + (r() - 0.5) * 6, y + (r() - 0.5) * 6, (dx || (r() - 0.5) * 2) * power * (0.4 + r()) + (r() - 0.5) * 80, -power * (0.5 + r() * 0.9));
    }
  }
  // blood flung straight onto the nearest surfaces around a blast or a crush (traced, instant)
  function blast(r, x, y, radius, count) {
    const dc = Gore.decalCtx, L = Gore.level;
    if (!dc || !L) return;
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, dist = radius * (0.3 + r() * 0.7);
      const ux = Math.cos(a), uy = Math.sin(a) * 0.8 + 0.25;
      for (let d = 2; d < dist; d += 1) {
        const px = x + ux * d, py = y + uy * d;
        if (HR.Phys.tileAt(L, Math.floor(px / T), Math.floor(py / T)) >= 1) {
          dc.fillStyle = bloodCol(r); dc.fillRect(Math.round(px), Math.round(py), r() < 0.3 ? 2 : 1, 1);
          if (r() < 0.25) { dc.fillStyle = darker(bloodCol(r)); dc.fillRect(Math.round(px), Math.round(py), 1, 1); }
          break;
        }
      }
    }
  }

  const POPS = {
    sever: ['ZAS!', 'TCHAC!', 'FLIP!'], bisect: ['SPLORT!', 'RASGOU!', 'AO MEIO!'], burst: ['SPLAT!', 'POW!', 'BLORP!'],
    flat: ['PANQUECA!', 'SPLORCH!', 'PLAFT!', 'ACHATOU!'],
    break: ['CRACK!', 'CREC!'], eyepop: ['PLOC!'], teeth: ['TEC!'], char: ['TSSS!'], stun: ['ZZZT!'], death: ['ADEUS!', 'R.I.P.', 'F', 'NÃÃÃO!', 'IIIH!'],
  };

  function stumpWorld(h, part) {
    const A = {
      legFN: [7.6, -3.6], legFF: [4.4, -3.6], legBN: [-6.6, -3.6], legBF: [-9.8, -3.6], tail: [-14.8, -9.2], ears: [8.6, -15.6],
      cheeks: [12.2, -8.2], head: [9, -10], belly: [1.6, -7], butt: [-5.6, -7.4],
    }[part] || [0, -8];
    const k = HR.Ham.K, ox = h.body.halved ? HR.Ham.HALF_BASE : 0;
    return { x: h.x + h.face * (A[0] + ox) * k, y: h.y + A[1] * k };
  }
  Gore.stumpWorld = stumpWorld;

  Gore.onEvent = function (e, world) {
    if (e.e === 'hit') return onHit(e, world);
    if (e.e === 'death') {
      const r = HR.rng(e.id * 31 + Math.floor(e.x));
      const h = world.hamById(e.id);
      Gore.shake = Math.min(6, Gore.shake + 3);
      if (h) h.flat = e.cause === 'crush' && (e.obs === 'press' || e.obs === 'pinroller');   // squashed flat (see Render)
      Gore.src = e.id;
      if (e.cause === 'void') { Gore.pop('AAAAAH!', e.x, e.y - 30, 2); Gore.src = 0; return; }
      Gore.pop(r.pick(h && h.flat ? POPS.flat : POPS.death), e.x, e.y - 28, 2);
      if (h) {
        spray(r, h.x, h.y - 8, 0, -1, n(26), 160, 2.8);
        for (let i = 0; i < n(10); i++) drop(r, h.x, h.y - 6, (r() - 0.5) * 70, (r() - 0.5) * 70, { k: 'mist', life: 0.35, sz: 1 });
        if (h.flat) {
          // the press squeezes everything out sideways
          for (let i = 0; i < n(50); i++) { const sgn = r() < 0.5 ? -1 : 1; drop(r, h.x + sgn * 6, h.y - 2, sgn * (120 + r() * 260), -40 - r() * 120); }
          blast(r, h.x, h.y - 3, 34, n(70));
          chunks(r, h.x, h.y - 4, 0, n(6), 170);
          organ(r, 'eye', h.x + h.face * 8, h.y - 4, h.face * 160, -120);
        }
      }
      Gore.src = 0;
      return;
    }
    if (e.e === 'boom') {
      const r = HR.rng(Math.floor(e.x * 7 + e.y));
      Gore.shake = Math.min(8, Gore.shake + 5);
      Gore.flashes.push({ x: e.x, y: e.y, r: e.r, t: 0 });
      puff(r, e.x, e.y, n(20), 'smoke', 'rgba(60,55,50,0.7)');
      for (let i = 0; i < n(16); i++) Gore.parts.push({ x: e.x, y: e.y, vx: (r() - 0.5) * 300, vy: (r() - 0.8) * 260, life: 0.5, c: r() < 0.5 ? '#ffd23f' : '#ff7a1a', k: 'spark', sz: 1 });
      Gore.pop('BUM!', e.x, e.y - 18, 1);
      if (Gore.decalCtx) { Gore.decalCtx.fillStyle = 'rgba(30,25,22,0.45)'; for (let i = 0; i < 30; i++) Gore.decalCtx.fillRect(Math.round(e.x + (r() - 0.5) * e.r * 1.5), Math.round(e.y + (r() - 0.5) * e.r * 0.8), 1, 1); }
      return;
    }
    if (e.e === 'pop') { Gore.pop(e.text, e.x, e.y, e.c); return; }
    if (e.e === 'regrow') {
      // a part grows back: a puff of sparkles where the stump was (and a cheer for the big ones)
      const h = world.hamById(e.id);
      if (!h) return;
      const sp = stumpWorld(h, e.part);
      for (let i = 0; i < 10; i++) Gore.parts.push({ x: sp.x + (Math.random() - 0.5) * 6, y: sp.y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 50, life: 0.5 + Math.random() * 0.4, c: Math.random() < 0.5 ? '#bfffc0' : '#ffffff', k: 'spark', sz: 1 });
      if (e.part === 'belly' || e.part === 'butt') Gore.pop('PLOP!', sp.x, sp.y - 14, 1);
      return;
    }
  };

  function onHit(e, world) {
    const h = world.hamById(e.id);
    if (!h) return;
    Gore.src = h.id;   // drops spawned below belong to this hamster (they soak the others, not itself)
    try { hitFx(e, world, h); } finally { Gore.src = 0; }
  }
  function hitFx(e, world, h) {
    const r = HR.rng(e.seed || 1);
    // network clients receive the authoritative body with the event
    if (!world.isHost && e.body) { h.body = HR.Damage.unpack(e.body); HR.Ham.updateShape(h); }
    if ((e.src === 'press' || e.src === 'mousetrap' || e.src === 'pinroller') && e.outs.some((o) => o.k !== 'bruise')) blast(r, h.x, h.y - 2, 22, n(26));
    for (const o of e.outs) {
      const x = o.x, y = o.y, dx = o.dx || 0, dy = o.dy || -0.5;
      const cauter = o.cauterize;
      switch (o.k) {
        case 'scratch': if (!cauter) spray(r, x, y, dx, dy, n(4), 70, 2); break;
        case 'wound':
          if (cauter) puff(r, x, y, n(5), 'smoke');
          else { spray(r, x, y, dx, dy, n(o.big ? 40 : 20), o.big ? 190 : 130, 2.2); if (o.big) { chunks(r, x, y, dx, n(3), 140); Gore.spurts.push({ id: h.id, part: o.part, t: 0, dur: 1.4, pow: 0.6, wound: true }); } }
          break;
        case 'hole': spray(r, x, y, dx, dy, n(12), 110, 1.2); if (o.big) Gore.spurts.push({ id: h.id, part: o.part, t: 0, dur: 1.2, pow: 0.5, wound: true }); break;
        case 'bruise': break;
        case 'singe': puff(r, x, y, n(4), 'smoke'); break;
        case 'char': puff(r, x, y, n(9), 'smoke'); for (let i = 0; i < 3; i++) Gore.parts.push({ x, y, vx: (r() - 0.5) * 40, vy: -30 - r() * 40, life: 0.7, c: '#ff8a2a', k: 'spark', sz: 1 }); break;
        case 'break': spray(r, x, y, dx, dy, n(10), 100, 1.8); organ(r, 'bone', x, y, dx * 60, -100); if (r() < 0.6) organ(r, 'rib', x, y, -dx * 50, -90); Gore.pop(r.pick(POPS.break), x, y - 10, 0); break;
        case 'teeth': organ(r, 'tooth', x, y, dx * 80 + (r() - 0.5) * 40, -120); organ(r, 'tooth', x, y, dx * 60, -90); spray(r, x, y, dx, dy, n(5), 80, 1.5); Gore.pop('TEC!', x, y - 8, 0); break;
        case 'eyepop':
          spray(r, x, y, dx, dy, n(8), 90, 1.4);
          if (o.gone) organ(r, 'eye', x, y, dx * 90, -140);
          Gore.pop('PLOC!', x, y - 10, 0);
          break;
        case 'stun': Gore.xray.set(h.id, 0.28); Gore.pop('ZZZT!', x, y - 12, 1); break;
        case 'sever': case 'burst': case 'bisect': {
          const removed = o.removed || [];
          const snap = HR.Spr.partsSnapshot(h.look, h.name, removed, { cheeks: removed.some((q) => q.part === 'cheeks') ? h.cheeks : 0, hatOff: true });
          const sp = stumpWorld(h, removed.length ? removed[0].part : o.part);
          const isHead = removed.some((q) => q.part === 'head');
          if (isHead) hatFly(r, h, sp);
          if (o.k === 'burst' || (o.k === 'bisect' && o.burst)) {
            shatter(r, snap, x, y, 160);
            if (!cauter) {
              spray(r, x, y, 0, -1, n(110), 240, 6.3);
              for (let i = 0; i < n(28); i++) drop(r, x, y, (r() - 0.5) * 70, (r() - 0.5) * 70, { k: 'mist', life: 0.45, sz: 1 });
              blast(r, x, y, 40, n(90));
              chunks(r, x, y, dx, n(9), 200);
            }
            const hit = (p) => removed.some((q) => q.part === p) || o.part === p;
            if (isHead) { organ(r, 'eye', x, y, -60 + r() * 120, -180); if (r() < 0.7) organ(r, 'eye', x, y, -60 + r() * 120, -200); organ(r, 'brain', x, y, (r() - 0.5) * 160, -200); organ(r, 'brain', x, y, (r() - 0.5) * 160, -170); organ(r, 'tooth', x, y, (r() - 0.5) * 140, -150); organ(r, 'tooth', x, y, (r() - 0.5) * 140, -130); }
            if (hit('chest')) { organ(r, 'heart', x, y, (r() - 0.5) * 140, -190); organ(r, 'lung', x, y, -90 - r() * 60, -150); organ(r, 'lung', x, y, 90 + r() * 60, -150); organ(r, 'spine', x, y, (r() - 0.5) * 80, -120); organ(r, 'rib', x, y, (r() - 0.5) * 160, -170); organ(r, 'rib', x, y, (r() - 0.5) * 160, -160); }
            if (hit('belly') || o.k === 'bisect') { organ(r, 'gut', x, y, (r() - 0.5) * 120, -150); organ(r, 'gut', x, y, (r() - 0.5) * 120, -120); organ(r, 'liver', x, y, (r() - 0.5) * 140, -140); organ(r, 'kidney', x, y, (r() - 0.5) * 140, -130); }
            Gore.pop(r.pick(POPS.burst), x, y - 12, 1);
            Gore.shake = Math.min(7, Gore.shake + 3);
          } else {
            const crumble = o.crumble;
            const mass = removed.length > 2 ? 1 : 0;
            const vx = (dx || -h.face) * (mass ? 110 : 170) + (r() - 0.5) * 60;
            const g = snap ? gibFromSnapshot(snap, x, y, vx, -150 - r() * 120 * (mass ? 0.6 : 1), (r() - 0.5) * (mass ? 6 : 24), crumble || cauter ? 0 : (mass ? 6 : 4)) : null;
            if (g && o.k === 'bisect') { g.gut = makeRope(g.x, g.y, 7); g.big = true; }
            if (crumble) puff(r, x, y, n(14), 'ash');
            else if (cauter) puff(r, x, y, n(10), 'smoke');
            else {
              spray(r, sp.x, sp.y, dx || 0, -1, n(o.k === 'bisect' ? 90 : 45), o.k === 'bisect' ? 220 : 180, 2.6);
              chunks(r, sp.x, sp.y, dx, n(o.k === 'bisect' ? 6 : 2), 150);
              if (o.k === 'bisect') { organ(r, 'gut', sp.x, sp.y, -h.face * 90, -110); organ(r, 'kidney', sp.x, sp.y, -h.face * 120, -150); }
              if (isHead) { organ(r, 'spine', sp.x, sp.y, (r() - 0.5) * 60, -140); blast(r, sp.x, sp.y, 26, n(30)); }
              Gore.spurts.push({ id: h.id, part: removed.length ? removed[0].part : o.part, t: 0, dur: o.k === 'bisect' ? 5 : isHead ? 5.5 : 3.2, pow: o.k === 'bisect' || isHead ? 2 : 1.25 });
            }
            Gore.pop(r.pick(o.k === 'bisect' ? POPS.bisect : POPS.sever), x, y - 12, o.k === 'bisect' ? 1 : 0);
            Gore.shake = Math.min(6, Gore.shake + (o.k === 'bisect' ? 3 : 1.5));
          }
          break;
        }
      }
    }
  }

  function hatFly(r, h, sp) {
    if (!h.look || !h.look.hat || h.look.hat === 'none') return;
    const snap = HR.Spr.hatSnapshot(h.look);
    if (snap) gibFromSnapshot(snap, sp.x, sp.y - 8, (r() - 0.5) * 120, -260, (r() - 0.5) * 16, 0);
  }

  function makeRope(x, y, nPts) {
    const pts = [];
    for (let i = 0; i < nPts; i++) pts.push({ x, y: y + i * 2, px: x, py: y + i * 2 });
    return pts;
  }

  // ---- update -----------------------------------------------------------------------------------
  Gore.update = function (dt, world) {
    const level = world.level;
    const dc = Gore.decalCtx;
    const solidAt = (x, y) => HR.Phys.pointSolid(level, world.env, x, y);
    const tileSolid = (x, y) => HR.Phys.tileAt(level, Math.floor(x / T), Math.floor(y / T)) >= 1;
    const living = world.hams.filter((h) => !h.dead && !h.inside);
    const drips = [];
    for (const p of Gore.parts) {
      p.life -= dt;
      if (p.k === 'smoke' || p.k === 'ash') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; if (p.k === 'ash') p.vy += 60 * dt; continue; }
      if (p.k === 'mist') { p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      if (p.k === 'drip') {
        // blood running down a wall: a slow bead that leaves its trail, until it reaches the floor
        const y0 = Math.round(p.y);
        p.y += p.vy * dt; p.vy = Math.max(4, p.vy - 6 * dt);
        if (dc) { dc.fillStyle = p.c; for (let y = y0; y <= Math.round(p.y); y++) dc.fillRect(p.x, y, 1, 1); }
        if (!tileSolid(p.x, p.y + 1) || tileSolid(p.x - p.side, p.y + 1)) p.life = 0;   // the wall ends, or the floor in front of it
        continue;
      }
      p.vy += 820 * dt;
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (p.k === 'blood') {
        // splashing onto a hamster soaks its fur (and is soaked up)
        for (const h of living) {
          if (h.id !== p.src && Math.abs(nx - h.x) < h.w * 0.5 && ny > h.y - h.h - 4 && ny < h.y) {   // only other hamsters' blood
            h.bloody = Math.min(1, (h.bloody || 0) + 0.006);
            if (Math.random() < 0.5) p.life = 0;
            break;
          }
        }
        if (p.life <= 0) continue;
      }
      if (p.k === 'blood' && solidAt(nx, ny)) {
        if (dc && tileSolid(nx, ny)) {
          dc.fillStyle = p.c;
          const wall = tileSolid(nx, p.y) && !tileSolid(p.x, p.y);
          if (wall) {
            // a wall: stain its face and send a bead running down it
            const side = p.vx > 0 ? 1 : -1, fx = side > 0 ? Math.floor(nx / T) * T : Math.floor(nx / T) * T + T - 1;   // the wall's face column
            dc.fillRect(fx, Math.round(p.y), 1, 1 + (p.sz > 1 ? 1 : 0));
            if (Math.random() < 0.3 * Gore.intensity && drips.length < 40) drips.push({ x: fx, y: p.y, vx: 0, vy: 10 + Math.random() * 22, life: 0.6 + Math.random() * 2.2, c: p.c, k: 'drip', side, sz: 1 });
          } else {
            // the floor (or a ceiling): a splat on the surface line, streaked when the drop was fast
            const top = tileSolid(nx, ny) && !tileSolid(nx, ny - T) ? Math.floor(ny / T) * T : Math.round(ny);
            const X = Math.round(nx), sp = Math.abs(p.vx);
            dc.fillRect(X, top, p.sz, 1);
            if (sp > 160) { const len = Math.min(6, Math.round(sp / 90)); dc.fillRect(p.vx > 0 ? X : X - len + 1, top, len, 1); }
            if (p.sz > 1) { dc.fillRect(X - 1, top, 1, 1); dc.fillRect(X + 2, top, 1, 1); dc.fillRect(X, top + 1, 2, 1); }
            if (Math.random() < 0.12) { dc.fillStyle = darker(p.c); dc.fillRect(X, top, 1, 1); }
          }
        }
        p.life = 0;
        continue;
      }
      p.x = nx; p.y = ny;
      if (p.y > level.killY + 50) p.life = 0;
    }
    for (const d of drips) Gore.parts.push(d);
    Gore.parts = Gore.parts.filter((p) => p.life > 0);

    for (const g of Gore.gibs) {
      g.life -= dt;
      if (g.rest) continue;
      g.vy = Math.min(600, g.vy + 820 * dt);
      const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
      if (solidAt(nx, g.y)) { g.vx *= -0.35; g.va *= 0.5; } else g.x = nx;
      if (solidAt(g.x, ny + g.h * 0.3)) {
        if (Math.abs(g.vy) > 120) { g.vy *= -0.3; g.vx *= 0.7; if (g.bleed > 0 && dc) { dc.fillStyle = bloodCol(Math.random); for (let i = 0; i < 4; i++) dc.fillRect(Math.round(g.x + (Math.random() - 0.5) * 6), Math.round(ny + g.h * 0.3), 1, 1); } }
        else { g.vy = 0; g.vx *= 0.8; g.va *= 0.7; if (Math.abs(g.vx) < 4 && Math.abs(g.va) < 0.3) { g.rest = true; g.ang = Math.round(g.ang / (Math.PI / 2)) * (Math.PI / 2); } }
      } else g.y = ny;
      g.ang += g.va * dt;
      // bleeding bits smear the floor as they slide
      if (dc && (g.bleed > 0 || g.big) && Math.abs(g.vx) > 6 && solidAt(g.x, g.y + g.h * 0.3 + 2)) {
        const fy = Math.floor((g.y + g.h * 0.3 + 2) / T) * T;
        if (tileSolid(g.x, fy)) { dc.fillStyle = bloodCol(Math.random); dc.fillRect(Math.round(g.x), fy, 1, 1); }
      }
      if (g.beat > 0) g.beat -= dt;
      if (g.bleed > 0) {
        g.bleed -= dt;
        if (Math.random() < 0.55 * Gore.intensity) drop(Math.random, g.x, g.y, (Math.random() - 0.5) * 30, -20 + Math.random() * 20);
      }
      if (g.gut) HR.Phys.rope(g.gut, g.x + 3, g.y, 2, level, dt);
      if (g.y > level.killY + 60) g.life = 0;
    }
    Gore.gibs = Gore.gibs.filter((g) => g.life > 0);

    // spurts: pulsing jets from stumps (heartbeat rhythm)
    for (const s of Gore.spurts) {
      s.t += dt;
      const h = world.hamById(s.id);
      if (!h || (h.body.parts[s.part] && !h.body.parts[s.part].gone && !s.wound)) { s.t = s.dur; continue; }   // it grew back
      const sp = stumpWorld(h, s.part);
      const beat = Math.max(0, Math.sin(s.t * 9)) * (1 - s.t / s.dur);
      const cnt = Math.round(beat * 5 * s.pow * Gore.intensity);
      const dir = s.part === 'head' ? { x: h.face * 0.3, y: -1 } : s.part === 'belly' ? { x: -h.face, y: -0.6 } : s.part.startsWith('leg') ? { x: 0, y: 1 } : { x: -h.face * 0.5, y: -0.8 };
      Gore.src = h.id;
      for (let i = 0; i < cnt; i++) drop(Math.random, sp.x, sp.y, dir.x * 120 * s.pow + (Math.random() - 0.5) * 40 + h.vx * 0.5, dir.y * 150 * s.pow + (Math.random() - 0.5) * 40);
    }
    Gore.spurts = Gore.spurts.filter((s) => s.t < s.dur);
    Gore.src = 0;

    // intestines dragging behind halved hamsters + a blood trail while they crawl
    for (const h of world.hams) {
      Gore.src = h.id;
      if (h.body.halved && !h.body.parts.chest.gone) {
        let rope = Gore.guts.get(h.id);
        const sp = stumpWorld(h, 'belly');
        if (!rope) { rope = makeRope(sp.x, sp.y + 3, Math.round(9 * HR.Ham.K)); Gore.guts.set(h.id, rope); }
        HR.Phys.rope(rope, sp.x, sp.y + 3, 2.2, level, dt);
        if (Math.abs(h.vx) > 10 && Math.random() < 0.35 * Gore.intensity) drop(Math.random, sp.x - h.face * 2, sp.y + 2, -h.face * 10, 10);
        // the open half smears a red trail along the floor while it crawls
        if (dc && h.onGround && Math.abs(h.vx) > 4 && tileSolid(sp.x, h.y + 1)) { dc.fillStyle = bloodCol(Math.random); dc.fillRect(Math.round(sp.x - h.face * 2), Math.round(h.y), 2, 1); }
      } else if (Gore.guts.has(h.id)) Gore.guts.delete(h.id);
      // stumps keep dripping long after the spurt: maimed hamsters leave a trail
      if (!h.dead && !h.inside && Math.random() < 0.18 * Gore.intensity) {
        for (const k of HR.Damage.ORDER) {
          const st = h.body.parts[k];
          if (st.gone && k !== 'belly' && Math.random() < 0.5) { const sp = stumpWorld(h, k); drop(Math.random, sp.x, sp.y + 1, (Math.random() - 0.5) * 10 + h.vx * 0.3, 0); break; }
        }
      }
      if (h.bloody > 0) h.bloody = Math.max(0, h.bloody - dt * 0.025);
      // a pool spreads under every corpse lying on the floor
      if (dc && h.dead && !h.carriedBy && h.onGround) {
        let pool = Gore.pools.get(h.id);
        const px = Math.round(h.x), py = Math.round(h.y);
        if (!pool || Math.abs(pool.x - px) > 6 || Math.abs(pool.y - py) > 3) {
          let gone = 0; for (const k of HR.Damage.ORDER) if (h.body.parts[k].gone) gone++;
          pool = { x: px, y: py, r: 0, drawn: 0, max: (h.flat ? 16 : 6) + gone * 1.6 + (h.body.halved ? 5 : 0), c: bloodCol(Math.random) };
          Gore.pools.set(h.id, pool);
        }
        if (pool.r < pool.max) {
          pool.r = Math.min(pool.max, pool.r + dt * (h.flat ? 9 : 4));
          const R = Math.floor(pool.r);
          if (R > pool.drawn) {
            pool.drawn = R;
            for (let x = -R; x <= R; x++) {
              if (!tileSolid(pool.x + x, pool.y + 1)) continue;   // pools don't hang over edges
              const edge = Math.abs(x) > R - 2;
              dc.fillStyle = edge ? pool.c : darker(pool.c);
              dc.fillRect(pool.x + x, pool.y, 1, 1);
              if (Math.abs(x) < R * 0.7) { dc.fillStyle = pool.c; dc.fillRect(pool.x + x, pool.y - 1, 1, 1); }
            }
          }
        }
      }
      // open wounds drip
      if (!h.dead && Math.random() < 0.04 * Gore.intensity) {
        for (const k of HR.Damage.ORDER) {
          const st = h.body.parts[k];
          if (!st.gone && st.marks.some((m) => m.k === 1)) { const p = HR.Ham.partWorld(h, k); drop(Math.random, p.x, p.y + 2, 0, 0); break; }
        }
      }
    }
    Gore.src = 0;
    // blood-soaked saws fling drops off their teeth as they spin
    for (const o of world.obs) {
      if (!(o.s && o.s.blood > 0) || (o.type !== 'saw' && o.type !== 'sawrail')) continue;
      if (Math.random() > 0.12 * Math.min(1, o.s.blood / 5) * Gore.intensity) continue;
      const c = o.type === 'saw' ? { x: o.x + 16, y: o.y + 16 } : HR.OB.defs.sawrail.pos(o);
      const a = Math.random() * Math.PI * 2;
      drop(Math.random, c.x + Math.cos(a) * 13, c.y + Math.sin(a) * 13, -Math.sin(a) * 220, Math.cos(a) * 220);
    }
    for (const [id, t] of Gore.xray) { if (t - dt <= 0) Gore.xray.delete(id); else Gore.xray.set(id, t - dt); }
    for (const p of Gore.pops) p.t += dt;
    Gore.pops = Gore.pops.filter((p) => p.t < 1.1);
    for (const f of Gore.flashes) f.t += dt;
    Gore.flashes = Gore.flashes.filter((f) => f.t < 0.25);
    Gore.shake = Math.max(0, Gore.shake - dt * 14);
  };

  // ---- draw -------------------------------------------------------------------------------------
  Gore.drawBack = function (ctx) {
    for (const g of Gore.gibs) drawGib(ctx, g);
  };
  function drawGib(ctx, g) {
    if (g.gut) drawRope(ctx, g.gut);
    ctx.save();
    ctx.translate(Math.round(g.x), Math.round(g.y));
    if (g.ang) ctx.rotate(g.rest ? g.ang : Math.round(g.ang / (Math.PI / 8)) * (Math.PI / 8));
    const cv = g.beat > 0 && g.cv2 && Math.sin(g.beat * 14) > 0.3 ? g.cv2 : g.cv;   // a heart still beating on the floor
    ctx.drawImage(cv, -Math.round(g.w / 2), -Math.round(g.h / 2));
    ctx.restore();
  }
  function drawRope(ctx, pts) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
      for (let s = 0; s <= steps; s++) {
        const x = a.x + (b.x - a.x) * s / steps, y = a.y + (b.y - a.y) * s / steps;
        ctx.fillStyle = (i + s) % 3 === 0 ? '#b8485e' : '#ec8fa1';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    const e = pts[pts.length - 1];
    ctx.fillStyle = '#c8102e'; ctx.fillRect(Math.round(e.x), Math.round(e.y) + 1, 1, 1);
  }
  Gore.drawGuts = function (ctx) { for (const rope of Gore.guts.values()) drawRope(ctx, rope); };
  Gore.drawFront = function (ctx) {
    for (const p of Gore.parts) {
      if (p.k === 'smoke') { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.life > 0.4 ? 2 : 1, p.life > 0.4 ? 2 : 1); continue; }
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
    }
    for (const f of Gore.flashes) {
      const rr = f.r * (0.5 + f.t * 3);
      ctx.fillStyle = f.t < 0.08 ? 'rgba(255,250,210,0.85)' : 'rgba(255,170,60,0.45)';
      for (let dy = -rr; dy <= rr; dy += 1) { const w = Math.sqrt(Math.max(0, rr * rr - dy * dy)); ctx.fillRect(Math.round(f.x - w), Math.round(f.y + dy), Math.round(w * 2), 1); }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
