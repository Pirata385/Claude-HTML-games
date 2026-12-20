// Scrawl — the map: which chunks the player has seen, a small picture of each (one map pixel
// for every 4×4 world pixels), and the marks drawn over it: you, the altars you found, the
// shards you lost, keys left lying, and the lairs whose ground you have walked.
(function () {
  'use strict';
  const G = window.G;
  const T = 16; // map pixels across one chunk
  const STEP = 64 / T;

  const A = (G.Atlas = { T });

  // Marks the chunks on screen as explored; their pictures are redrawn when next asked for.
  A.mark = function (game, dt) {
    game.atlasT = (game.atlasT || 0) + (dt || 1);
    if (game.atlasT < 0.25) return;
    game.atlasT = 0;
    if (!game.explored) game.explored = new Set();
    if (!game.atlasThumbs) game.atlasThumbs = new Map();
    const R = game.R;
    const x0 = Math.floor((game.cam.x - R.vw / 2) / 64), x1 = Math.floor((game.cam.x + R.vw / 2) / 64);
    const y0 = Math.floor((game.cam.y - R.vh / 2) / 64), y1 = Math.floor((game.cam.y + R.vh / 2) / 64);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const k = G.World.key(cx, cy);
      game.explored.add(k);
      game.atlasThumbs.delete(k);
    }
  };
  const darken = (c, k) => {
    const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
    return ((255 << 24) | (Math.round(b * k) << 16) | (Math.round(g * k) << 8) | Math.round(r * k)) >>> 0;
  };
  A.coords = (k) => [Math.floor(k / 65536) - 32768, (k % 65536) - 32768];
  // The picture of one chunk: T×T pixels in ImageData order (0 = open sky).
  // With a budget ({ n }), a picture not drawn yet costs one and none is drawn at 0.
  A.thumb = function (game, k, budget) {
    if (!game.atlasThumbs) game.atlasThumbs = new Map();
    let t = game.atlasThumbs.get(k);
    if (t) return t;
    if (budget) { if (budget.n <= 0) return null; budget.n--; }
    const [cx, cy] = A.coords(k);
    const c = game.world.chunk(cx, cy);
    t = new Uint32Array(T * T);
    for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) {
      const i = ((ty * STEP + 2) << 6) | (tx * STEP + 2);
      const m = c.mat[i];
      let col = 0;
      if (m) col = G.PAL[m * 4 + c.shade[i]] || 0;
      if (m && !col) col = 0xffd0d0d0; // gases and fire without a palette
      if (m && G.STATE[m] === G.S.GAS) col = 0;
      if (!col && c.bg[i]) col = darken(G.PAL[c.bg[i] * 4 + c.shade[i]], 0.42);
      t[ty * T + tx] = col >>> 0;
    }
    game.atlasThumbs.set(k, t);
    return t;
  };
  function seen(game, x, y) { return game.explored && game.explored.has(G.World.key(Math.floor(x / 64), Math.floor(y / 64))); }
  // The marks on the map, in world coordinates.
  A.markers = function (game) {
    const out = [];
    const p = game.player;
    for (const [, a] of game.altars || []) out.push({ kind: 'altar', x: a.x, y: a.y, name: a.name || 'Altar' });
    if (game.pickups) for (const k of game.pickups.list) {
      if (k.kind === 'cache') out.push({ kind: 'cache', x: k.x, y: k.y, name: `Your lost shards (${k.value})` });
      if (k.kind === 'key') out.push({ kind: 'key', x: k.x, y: k.y, name: 'A key' });
    }
    const L = game.gen && game.gen.lairs;
    if (L) for (const l of L) {
      const y = l.cy !== undefined ? l.cy : l.surf;
      const done = !!(game.defeated && game.defeated.has(l.boss));
      if (done || seen(game, l.x, y)) out.push({ kind: 'lair', x: l.x, y, name: G.GUARDIANS[l.boss].name, done });
    }
    if (G.Heaven && G.Heaven.beam && !game.inHeaven) {
      const b = G.Heaven.beam(game);
      if (b) out.push({ kind: 'beam', x: b.x, y: b.y, name: 'The beam of light' });
    }
    if (p) out.push({ kind: 'player', x: p.cx, y: p.cy, name: (p.design && p.design.name) || 'You' });
    return out;
  };
})();
