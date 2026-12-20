// Scrawl — three save slots in localStorage. A save holds the seed, the drawn body, the
// player's powers and gear, what was opened and found, and every chunk of earth the player
// changed (RLE). If storage is full, the farthest changed chunks are given back to the seed.
(function () {
  'use strict';
  const G = window.G;
  const PREFIX = 'scrawl.save.';
  const SLOTS = 3;
  const CARRY = ['powers', 'grimoire', 'slot', 'shards', 'equip', 'bag', 'artifacts', 'keys'];

  const S = (G.Save = {
    storage: (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })(),
    SLOTS,
    key: (slot) => PREFIX + slot,
  });

  function snapshot(game) {
    const p = game.player;
    const pl = {};
    for (const k of CARRY) if (p[k] !== undefined) pl[k] = p[k];
    pl.hp = Math.max(1, Math.round(p.hp));
    pl.x = Math.round(p.x); pl.y = Math.round(p.y);
    const caches = game.pickups ? game.pickups.list.filter((k) => k.kind === 'cache').map((k) => ({ x: Math.round(k.x), y: Math.round(k.y), value: k.value })) : [];
    return {
      v: 1, t: Date.now(), seed: game.seed, name: p.design.name || 'Creature',
      design: G.Design.encode(p.design), clock: game.clock, time: game.time, played: (game.played || 0) + game.time,
      spawn: game.spawnPoint, lastAltar: game.lastAltar || null,
      used: [...(game.used || [])], altars: [...(game.altars || new Map())], caches, defeated: [...(game.defeated || [])],
      angelForm: game.angelForm || 0, angelSlain: !!game.angelSlain, endingSeen: !!game.endingSeen,
      keysOnGround: game.pickups ? game.pickups.list.filter((k) => k.kind === 'key').map((k) => ({ x: Math.round(k.x), y: Math.round(k.y), boss: k.boss })) : [],
      codex: game.codex || null, explored: [...(game.explored || [])], keysFound: game.keysFound || [], ascended: !!game.ascended,
      player: pl, world: game.world.serialize(),
    };
  }
  S.serialize = (game) => JSON.stringify(snapshot(game));

  // Writes the slot; on a full storage, drops the farthest changed chunks until it fits.
  S.write = function (game, slot) {
    if (!S.storage) return false;
    const data = snapshot(game);
    const p = game.player;
    const keys = Object.keys(data.world).map((k) => {
      const cx = Math.floor(+k / 65536) - 32768, cy = (+k % 65536) - 32768;
      return { k, d: Math.hypot(cx * 64 + 32 - p.x, cy * 64 + 32 - p.y) };
    }).sort((a, b) => b.d - a.d);
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        S.storage.setItem(S.key(slot), JSON.stringify(data));
        return true;
      } catch (e) {
        if (!keys.length) return false;
        const drop = Math.max(1, Math.ceil(keys.length * 0.2));
        for (const { k } of keys.splice(0, drop)) delete data.world[k];
      }
    }
    return false;
  };
  S.raw = function (slot) {
    if (!S.storage) return null;
    try { const s = S.storage.getItem(S.key(slot)); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  };
  // Builds a running game from a slot. opts pass through to G.Game (renderer stays the caller's).
  S.read = function (slot, R, opts) {
    const d = S.raw(slot);
    return d ? S.revive(d, R, opts) : null;
  };
  S.revive = function (d, R, opts) {
    const design = G.Design.decode(d.design);
    const game = new G.Game(R, Object.assign({ seed: d.seed, design, player: d.player, spawn: d.spawn, clock: d.clock }, opts || {}));
    game.gen.heavenOpen = !!d.angelSlain;
    game.world.restore(d.world || {});
    game.used = new Set(d.used || []);
    game.altars = new Map(d.altars || []);
    game.lastAltar = d.lastAltar;
    game.played = d.played || 0;
    game.codex = d.codex || game.codex;
    game.explored = new Set(d.explored || []);
    game.keysFound = d.keysFound || [];
    game.ascended = !!d.ascended;
    game.angelForm = d.angelForm || 0;
    game.angelSlain = !!d.angelSlain;
    game.endingSeen = !!d.endingSeen;
    for (const c of d.caches || []) game.pickups.add('cache', c.x, c.y, { value: c.value, still: true });
    game.defeated = new Set(d.defeated || []);
    for (const k of d.keysOnGround || []) game.pickups.add('key', k.x, k.y, { boss: k.boss, col: '#fff2b0', still: true });
    const p = game.player;
    p.x = d.player.x; p.y = d.player.y; p.vx = p.vy = 0;
    for (let i = 0; i < 80 && p.collidesAt(p.X, p.Y); i++) p.y -= 1;
    p.hp = Math.min(p.maxHp, d.player.hp || p.maxHp);
    game.cam.x = p.cx; game.cam.y = p.cy;
    game.slot = opts && opts.slot !== undefined ? opts.slot : game.slot;
    return game;
  };
  // Summaries for the slot picker.
  S.list = function () {
    const out = [];
    for (let i = 0; i < SLOTS; i++) {
      const d = S.raw(i);
      out.push(d ? { slot: i, name: d.name, t: d.t, played: d.played || 0, keys: (d.player.keys || []).length, shards: d.player.shards || 0, ascended: !!d.ascended } : null);
    }
    return out;
  };
  S.latest = function () {
    let best = -1, bt = -1;
    S.list().forEach((s, i) => { if (s && s.t > bt) { bt = s.t; best = i; } });
    return best;
  };
  S.remove = (slot) => { if (S.storage) S.storage.removeItem(S.key(slot)); };
  // A save as text, to carry between browsers.
  S.exportCode = function (slot) {
    const s = S.storage && S.storage.getItem(S.key(slot));
    if (!s) return null;
    const bytes = new TextEncoder().encode(s);
    return 'SCRAWLSAVE1:' + G.b64enc(bytes);
  };
  S.importCode = function (slot, code) {
    code = String(code || '').trim();
    if (!code.startsWith('SCRAWLSAVE1:')) return false;
    try {
      const s = new TextDecoder().decode(G.b64dec(code.slice(12)));
      const d = JSON.parse(s);
      if (!d || d.v !== 1 || !d.design) return false;
      S.storage.setItem(S.key(slot), s);
      return true;
    } catch (e) { return false; }
  };
})();
