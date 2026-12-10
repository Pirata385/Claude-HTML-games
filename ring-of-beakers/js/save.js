// save.js — six save slots and the settings, in localStorage (or in memory if it is blocked), and
// taking a slot out as a .rob file and bringing one back (rob.js is the file format).
(function () {
  'use strict';
  const RB = globalThis.RB;
  const KEY = 'ringOfBeakers.';
  const SLOTS = 6;
  const mem = {};
  let store = null;
  try { store = window.localStorage; store.getItem(KEY + 'probe'); } catch (e) { store = null; }
  const get = (k) => { try { return store ? store.getItem(KEY + k) : mem[k] || null; } catch (e) { return mem[k] || null; } };
  const set = (k, v) => { mem[k] = v; try { if (store) store.setItem(KEY + k, v); return true; } catch (e) { return false; } };
  const del = (k) => { delete mem[k]; try { if (store) store.removeItem(KEY + k); } catch (e) { /* nothing to remove */ } };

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
    return { name: best.name, g, age: best.age || 0, wins: best.wins || 0, hat: best.hat || null, clothes: best.clothes || null, acc: best.acc || null };
  }
  function metaOf(S) {
    return { day: S.day, money: S.money, birds: S.birds.length, won: !!S.won, sandbox: !!S.sandbox, champ: champOf(S.birds), at: Date.now() };
  }

  // What the title screen shows for each slot, worked out once (reading a whole save every frame would crawl).
  const infoCache = new Map();
  const forget = (slot) => infoCache.delete(slot);

  // Returns whether the browser kept it.
  function save(slot, S) {
    try {
      forget(slot);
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
      }
    } catch (e) { meta = null; }
    infoCache.set(slot, meta);
    return meta;
  }
  function load(slot) { try { const o = JSON.parse(get('slot' + slot) || 'null'); return o ? RB.state.deserialize(o.data) : null; } catch (e) { return null; } }
  const remove = (slot) => { forget(slot); del('slot' + slot); };
  const used = (slot) => !!get('slot' + slot);

  // ---- .rob files
  // The slot as a .rob file: Promise of { name, text }, or null for an empty slot.
  async function exportRob(slot) {
    const raw = get('slot' + slot);
    if (!raw) return null;
    const meta = info(slot);
    return { name: RB.rob.fileName(slot, meta), text: await RB.rob.encode(raw, meta) };
  }
  // Read a .rob file's text without storing it: Promise of { raw, meta, header }, or rejects with a
  // message for the player. The save inside must load, or it is refused.
  async function readRob(textIn) {
    const r = await RB.rob.decode(textIn), o = JSON.parse(r.raw);
    try { RB.state.deserialize(o.data); } catch (e) { throw new Error('That save file is damaged: the game inside will not load.'); }
    const meta = o.meta || {};
    if (meta.champ === undefined) meta.champ = champOf(o.data.birds);
    return { raw: r.raw, meta, header: r.header, legacy: r.legacy };
  }
  // Put a read .rob file into a slot. Returns whether the browser kept it.
  function storeRob(slot, read) { forget(slot); return set('slot' + slot, read.raw); }

  // Hand a file to the player: inside the Android app through its bridge (a "save as" dialog), in a
  // browser as a download. Promise of true once it is on its way.
  function saveFile(name, textOut) {
    if (window.RobAndroid && window.RobAndroid.saveFile) {
      return new Promise((ok) => { window.__rbFileSaved = (done) => { window.__rbFileSaved = null; ok(!!done); }; window.RobAndroid.saveFile(name, textOut); });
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
    if (window.RobAndroid && window.RobAndroid.openFile) {
      return new Promise((ok) => { window.__rbFileOpened = (t) => { window.__rbFileOpened = null; ok(typeof t === 'string' ? t : null); }; window.RobAndroid.openFile(); });
    }
    return new Promise((ok) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.rob,.txt,text/plain,application/octet-stream'; inp.style.display = 'none';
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
  // menuStyle: which title screen (1 to 5)
  const DEFAULTS = { sfx: 0.8, music: 0.5, fast: false, crispr: true, goals: true, musicMode: 'always', viewZoom: 1, impactFrames: true, menuStyle: 1 };
  function settings() { try { return Object.assign({}, DEFAULTS, JSON.parse(get('settings') || '{}')); } catch (e) { return Object.assign({}, DEFAULTS); } }
  const setSettings = (o) => set('settings', JSON.stringify(o));

  RB.save = { SLOTS, save, info, load, remove, used, champOf, exportRob, readRob, storeRob, saveFile, openFile, settings, setSettings };
})();
