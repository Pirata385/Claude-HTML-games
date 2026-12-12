// save.js — six save slots and the settings, in localStorage (or in memory if it is blocked), and
// taking a slot out as a .rotb file and bringing one back (rotb.js is the file format).
(function () {
  'use strict';
  const RB = globalThis.RB;
  const KEY = 'ringOfTheBeakeds.';
  const OLD_KEY = 'ringOfBeakers.'; // where everything was kept while the game was called Ring of Beakers
  const SLOTS = 6;
  const mem = {};
  let store = null;
  try { store = window.localStorage; store.getItem(KEY + 'probe'); } catch (e) { store = null; }
  // Slots, settings and unlocks from before the rename move to the new name once, key by key (one
  // already under the new name is kept). A key that finds no room to move stays where it was and is
  // still read there, until a later start moves it.
  function moveOld() {
    if (!store) return;
    const old = [];
    try { for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(OLD_KEY)) old.push(k); } } catch (e) { return; }
    for (const k of old) {
      try { const nk = KEY + k.slice(OLD_KEY.length); if (store.getItem(nk) === null) store.setItem(nk, store.getItem(k)); store.removeItem(k); } catch (e) { /* no room: read where it is */ }
    }
  }
  moveOld();
  const get = (k) => { try { if (!store) return mem[k] || null; const v = store.getItem(KEY + k); return v !== null ? v : store.getItem(OLD_KEY + k); } catch (e) { return mem[k] || null; } };
  const set = (k, v) => { mem[k] = v; try { if (store) store.setItem(KEY + k, v); return true; } catch (e) { return false; } };
  const del = (k) => { delete mem[k]; try { if (store) { store.removeItem(KEY + k); store.removeItem(OLD_KEY + k); } } catch (e) { /* nothing to remove */ } };

  // The slot's star, shown on the title screen and in the file's header: the bird with the most wins
  // (or, before any wins, the first grown bird), with what it needs to be drawn.
  function champOf(birds) {
    let best = null;
    for (const c of birds || []) {
      if (!c || !c.g || (c.person && typeof c.person === 'object')) continue;
      if (!best || (c.wins || 0) > (best.wins || 0) || ((c.wins || 0) === (best.wins || 0) && (c.age || 0) > (best.age || 0) && !best.wins)) best = c;
    }
    if (!best) return null;
    const g = typeof best.g.a === 'string' ? best.g : RB.genome.serialize(best.g);
    return { name: best.name, g, age: best.age || 0, wins: best.wins || 0, hat: best.hat || null, clothes: best.clothes || null, acc: best.acc || null, mutant: best.mutant || null };
  }
  function metaOf(S) {
    return { day: S.day, money: S.money, birds: S.birds.length, won: !!S.won, sandbox: !!S.sandbox, champ: champOf(S.birds), at: Date.now() };
  }

  // What the title screen shows for each slot, worked out once (reading a whole save every frame would crawl).
  const infoCache = new Map();
  const forget = (slot) => infoCache.delete(slot);

  // ---- what stays won whatever happens to the slots: unlocks (the title screen's Belt) and the hall
  // of rematches it stages, each boss a champion of yours beat, with both birds as they were then.
  // Only normal games count, not sandbox ones.
  let unl = null; // read once: the title screen asks every frame
  function unlocks() {
    if (!unl) { try { unl = JSON.parse(get('unlocks') || '{}') || {}; } catch (e) { unl = {}; } }
    return Object.assign({}, unl);
  }
  const unlocked = (id) => !!unlocks()[id];
  // Returns true the first time.
  function unlock(id) { const u = unlocks(); if (u[id]) return false; u[id] = Date.now(); unl = u; set('unlocks', JSON.stringify(u)); return true; }
  const HALL = 30;
  const hallKey = (r) => r.arena + '|' + r.champ.name + '|' + r.boss.name + '|' + r.day + '|' + RB.core.hashStr(JSON.stringify(r.champ.g)); // names repeat between games; birds do not
  function rematches() { try { const l = JSON.parse(get('rematches') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function keepRematches(list) {
    if (!list || !list.length) return;
    const hall = rematches(), have = new Set(hall.map(hallKey));
    let added = false;
    for (const r of list) if (r && r.champ && r.boss && !have.has(hallKey(r))) { hall.push(r); have.add(hallKey(r)); added = true; }
    if (added) set('rematches', JSON.stringify(hall.slice(-HALL)));
  }
  // A save written before rematches were kept: the bosses its birds still hold titles over.
  function pastOf(data) {
    if (!data || data.rematch || !Object.values(data.league || {}).some((l) => l && l.boss)) return null;
    try { return RB.state.deserialize(JSON.parse(JSON.stringify(data))).rematch; } catch (e) { return null; }
  }
  function harvest(meta, data) {
    if (!meta || meta.sandbox || !data) return;
    keepRematches(data.rematch || pastOf(data));
    if (meta.won) unlock('belt'); // a game won before the Belt could be unlocked
  }

  // Returns whether the browser kept it.
  function save(slot, S) {
    try {
      forget(slot);
      if (!S.sandbox) keepRematches(S.rematch);
      return set('slot' + slot, JSON.stringify({ meta: metaOf(S), data: RB.state.serialize(S) }));
    } catch (e) { return false; }
  }
  function info(slot) {
    if (infoCache.has(slot)) return infoCache.get(slot);
    let meta = null;
    try {
      const o = JSON.parse(get('slot' + slot) || 'null');
      if (o) {
        meta = o.meta || {};
        if (meta.champ === undefined && o.data) meta.champ = champOf(o.data.birds); // a save from before the slots showed a bird
        harvest(meta, o.data);
      }
    } catch (e) { meta = null; }
    infoCache.set(slot, meta);
    return meta;
  }
  function load(slot) { try { const o = JSON.parse(get('slot' + slot) || 'null'); return o ? RB.state.deserialize(o.data) : null; } catch (e) { return null; } }
  const remove = (slot) => { forget(slot); del('slot' + slot); };
  const used = (slot) => !!get('slot' + slot);

  // ---- .rotb files
  // The slot as a .rotb file: Promise of { name, text }, or null for an empty slot.
  async function exportRotb(slot) {
    const raw = get('slot' + slot);
    if (!raw) return null;
    const meta = info(slot);
    return { name: RB.rotb.fileName(slot, meta), text: await RB.rotb.encode(raw, meta) };
  }
  // Read a .rotb (or .rob) file's text without storing it: Promise of { raw, meta, header }, or rejects with a
  // message for the player. The save inside must load, or it is refused.
  async function readRotb(textIn) {
    const r = await RB.rotb.decode(textIn), o = JSON.parse(r.raw);
    try { RB.state.deserialize(o.data); } catch (e) { throw new Error('That save file is damaged: the game inside will not load.'); }
    const meta = o.meta || {};
    if (meta.champ === undefined) meta.champ = champOf(o.data.birds);
    return { raw: r.raw, meta, header: r.header, legacy: r.legacy };
  }
  // Put a read .rotb file into a slot. Returns whether the browser kept it.
  function storeRotb(slot, read) { forget(slot); const ok = set('slot' + slot, read.raw); info(slot); return ok; }

  // Hand a file to the player: inside the Android app through its bridge (a "save as" dialog), in a
  // browser as a download. Promise of true once it is on its way.
  function saveFile(name, textOut) {
    if (window.RotbAndroid && window.RotbAndroid.saveFile) {
      return new Promise((ok) => { window.__rbFileSaved = (done) => { window.__rbFileSaved = null; ok(!!done); }; window.RotbAndroid.saveFile(name, textOut); });
    }
    try {
      const url = URL.createObjectURL(new Blob([textOut], { type: 'application/octet-stream' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return Promise.resolve(true);
    } catch (e) { return Promise.resolve(false); }
  }
  // Let the player pick a file: Promise of its text, or null if they backed out.
  function openFile() {
    if (window.RotbAndroid && window.RotbAndroid.openFile) {
      return new Promise((ok) => { window.__rbFileOpened = (t) => { window.__rbFileOpened = null; ok(typeof t === 'string' ? t : null); }; window.RotbAndroid.openFile(); });
    }
    return new Promise((ok) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.rotb,.rob,.txt,text/plain,application/octet-stream'; inp.style.display = 'none';
      let done = false;
      const finish = (v) => { if (done) return; done = true; inp.remove(); ok(v); };
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0];
        if (!f) return finish(null);
        const fr = new FileReader();
        fr.onload = () => finish(String(fr.result || ''));
        fr.onerror = () => finish(null);
        fr.readAsText(f);
      });
      inp.addEventListener('cancel', () => finish(null));
      document.body.appendChild(inp);
      inp.click();
    });
  }

  // crispr: play the cutting mini-game for each gene edit (off: edits apply at once)
  // goals: show the next goal as a hint at the top of the yard and the map
  // musicMode: 'always' (one track after another) or 'sometimes' (quiet stretches between the open-air tracks)
  // viewZoom: how far the road map sees, from 1 (the usual view) to 2 (twice as far)
  // impactFrames: a flying kick that lands freezes the bout for a moment with two stark black-and-white frames
  // titleLook: which title screen ('yard' unless changed; title.js has the five)
  // outline: a thin dark line round every bird and person, to make out their shapes (off unless switched on)
  const DEFAULTS = { sfx: 0.8, music: 0.5, fast: false, crispr: true, goals: true, musicMode: 'always', viewZoom: 1, impactFrames: true, titleLook: 'yard', outline: false };
  function settings() { try { return Object.assign({}, DEFAULTS, JSON.parse(get('settings') || '{}')); } catch (e) { return Object.assign({}, DEFAULTS); } }
  const setSettings = (o) => set('settings', JSON.stringify(o));

  // The loading screen's tips already read (short hashes of their text), so each opening starts with ones not seen yet.
  function seenTips() { try { const a = JSON.parse(get('tips') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function setSeenTips(a) { set('tips', JSON.stringify((a || []).slice(-300))); }
  RB.save = { SLOTS, save, info, load, remove, used, champOf, exportRotb, readRotb, storeRotb, saveFile, openFile, settings, setSettings, unlocks, unlocked, unlock, rematches, seenTips, setSeenTips };
})();
