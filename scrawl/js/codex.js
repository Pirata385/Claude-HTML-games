// Scrawl — the Codex: every foe seen (and how many fell), the guardians and the angel faced,
// the relics found and the materials touched. Entries stay hidden ("???") until found.
(function () {
  'use strict';
  const G = window.G;
  const SECTS = ['foes', 'guardians', 'relics', 'materials'];

  const LORE = {
    wolf: 'Grey hunters of the plains. They run in packs and circle before they bite.',
    boar: 'It lowers its tusks and charges in a straight line. Step aside, then strike.',
    beetle: 'A slow, plated scavenger. Its shell turns aside weak blows.',
    spider: 'Long legs, eight of them, and a bite that finds the gaps in armor.',
    bat: 'It flits in the dark beneath the earth and swoops at anything warm.',
    serpent: 'It glides through the mire and strikes from the water.',
    worm: 'It swims through earth as fish swim through water, and rises beneath your feet.',
    wisp: 'A drifting light that leads travellers astray, then strikes with bolts of its own.',
    eyes: 'A knot of eyes that hurls bolts drawn from the same mathematics as yours.',
    tentacles: 'A writhing mass that floats where it pleases and grasps at what comes near.',
    shade: 'A shadow that walks through stone. Walls do not stop it.',
    zombie: 'It limps, but it does not stop. Fire and holy light undo it.',
    skeleton: 'An archer of bone. Its arrows fly in true parabolas.',
    ghoul: 'It runs on all fours, faster than you would like.',
    knight: 'Armor that remembers how to fight. Heavy, slow and very hard to bring down.',
    necromancer: 'It raises the dead from the bone in the earth. Kill it first.',
  };
  const FAMILY = { beast: 'Beast — weak to ice and acid.', entity: 'Entity — weak to lightning and resonance.', undead: 'Undead — weak to fire and holy light.' };
  const STATE = ['', 'Solid', 'Powder', 'Liquid', 'Gas', 'Fire'];

  const C = (G.Codex = { SECTS, T: 0, MT: 0 });

  C.ensure = function (game) {
    if (!game.codex || typeof game.codex !== 'object') game.codex = {};
    for (const s of SECTS) if (!game.codex[s]) game.codex[s] = {};
    return game.codex;
  };
  function nameOf(sect, id) {
    if (sect === 'foes') return G.ENEMIES[id] ? G.ENEMIES[id].name : id;
    if (sect === 'guardians') {
      if (G.GUARDIANS && G.GUARDIANS[id]) return G.GUARDIANS[id].name;
      const f = G.ANGEL && G.ANGEL.find((q) => q.id === id);
      return f ? f.name : id;
    }
    if (sect === 'relics') { const a = G.ARTIFACTS.find((q) => q.id === id); return a ? a.name : id; }
    if (sect === 'materials') return G.MATS[id] ? G.MATS[id].name : id;
    return id;
  }
  // Records an entry; returns true and announces it the first time.
  C.note = function (game, sect, id) {
    const cx = C.ensure(game)[sect];
    if (!cx || id === undefined || id === null) return false;
    if (cx[id]) return false;
    cx[id] = { kills: 0, t: Math.round(game.time || 0) };
    if (game.emit) game.emit('codex', { sect, id, name: nameOf(sect, id) });
    return true;
  };
  C.kill = function (game, c) {
    if (!c || c.isPlayer) return;
    let sect = null, id = null;
    if (c.boss !== undefined && c.boss < 7) { sect = 'guardians'; id = c.boss; } else if (c.kind && G.ENEMIES[c.kind]) { sect = 'foes'; id = c.kind; }
    if (!sect) return;
    C.note(game, sect, id);
    game.codex[sect][id].kills++;
  };
  C.onEvent = function (type, d, game) {
    if (type === 'bossStart' && d) {
      if (d.i === 7) { const f = G.ANGEL[d.form || 0]; if (f) C.note(game, 'guardians', f.id); } else if (d.i !== undefined) C.note(game, 'guardians', d.i);
    }
    if (type === 'take' && d && d.item && d.item.kind === 'artifact') C.note(game, 'relics', d.item.id);
  };
  // Watches what is on screen: foes twice a second, the ground and relics once a second.
  C.update = function (game, dt) {
    const p = game.player;
    if (!p) return;
    C.ensure(game);
    game.codexT = (game.codexT || 0) + dt;
    if (game.codexT < 0.5) return;
    game.codexT = 0;
    const R = game.R, hw = R.vw / 2 + 10, hh = R.vh / 2 + 10;
    for (const c of game.creatures) {
      if (c.dead || c.isPlayer || c.hidden) continue;
      if (Math.abs(c.cx - game.cam.x) > hw || Math.abs(c.cy - game.cam.y) > hh) continue;
      if (c.kind && G.ENEMIES[c.kind]) C.note(game, 'foes', c.kind);
      else if (c.boss !== undefined && c.boss < 7) C.note(game, 'guardians', c.boss);
    }
    game.codexM = !game.codexM;
    if (!game.codexM) return;
    for (const a of p.artifacts || []) C.note(game, 'relics', a.id);
    // the ground around the body
    const w = game.world, x0 = Math.round(p.cx), y0 = Math.round(p.cy);
    for (let dy = -36; dy <= 48; dy += 6) for (let dx = -48; dx <= 48; dx += 6) {
      const m = w.get(x0 + dx, y0 + dy);
      if (m && G.MATS[m]) C.note(game, 'materials', m);
    }
  };
  function textOf(sect, id) {
    if (sect === 'foes') { const d = G.ENEMIES[id]; return (LORE[id] || '') + ' ' + (FAMILY[d.family] || ''); }
    if (sect === 'guardians') {
      if (G.GUARDIANS[id]) { const d = G.GUARDIANS[id]; return `${d.title}. Guards the ${d.key}.`; }
      const f = G.ANGEL.find((q) => q.id === id);
      return `“${f.title}” — ${f.verse}`;
    }
    if (sect === 'relics') { const a = G.ARTIFACTS.find((q) => q.id === id); return a.text; }
    if (sect === 'materials') {
      const m = G.MATS[id];
      const bits = [STATE[m.state] || ''];
      if (m.state === G.S.SOLID) bits.push(m.hard >= 200 ? 'all but unbreakable' : m.hard >= 25 ? 'hard' : 'soft');
      if (m.pass) bits.push('you pass through it');
      if (m.flam) bits.push('burns');
      if (m.glow) bits.push('glows');
      if (G.isConductive && G.isConductive(id)) bits.push('carries lightning');
      return bits.filter(Boolean).join(', ') + '.';
    }
    return '';
  }
  function ids(sect) {
    if (sect === 'foes') return Object.keys(G.ENEMIES);
    if (sect === 'guardians') return G.GUARDIANS.map((g, i) => i).concat(G.ANGEL.map((f) => f.id));
    if (sect === 'relics') return G.ARTIFACTS.map((a) => a.id);
    if (sect === 'materials') return G.MATS.map((m) => m.id).filter((id) => id !== G.M.AIR);
    return [];
  }
  // Every entry of a section, known or not, in a fixed order.
  C.entries = function (game, sect) {
    const cx = C.ensure(game)[sect];
    return ids(sect).map((id) => {
      const e = cx[id];
      return e ? { id, known: true, name: nameOf(sect, id), text: textOf(sect, id), kills: e.kills } : { id, known: false, name: '???', text: '', kills: 0 };
    });
  };
  // The notice for finds that came together: "Codex: A", "A and B", or "A and 3 more".
  C.summary = function (names) {
    if (names.length <= 1) return 'Codex: ' + (names[0] || '');
    if (names.length === 2) return `Codex: ${names[0]} and ${names[1]}`;
    return `Codex: ${names[0]} and ${names.length - 1} more`;
  };
  C.count = function (game, sect) {
    const all = ids(sect), cx = C.ensure(game)[sect];
    return [all.filter((id) => cx[id]).length, all.length];
  };
})();
