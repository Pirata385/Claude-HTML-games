// Scrawl — the material table. Every world pixel is one of these.
// state: how it moves; dens: what sinks through what; hard: resistance to destruction;
// flam: chance per tick to catch fire next to a flame; burn: how long it burns;
// glow: light it gives off (0-255); debris: what its flying chips turn into when they land.
(function () {
  'use strict';
  const G = window.G;
  const S = (G.S = { NONE: 0, SOLID: 1, POWDER: 2, LIQUID: 3, GAS: 4, FIRE: 5 });

  const defs = [
    ['AIR', S.NONE, { pal: null }],
    ['DIRT', S.SOLID, { dens: 5, hard: 10, debris: 'SOIL', pal: ['#5b4130', '#6a4c37', '#4e3828', '#735440'] }],
    ['GRASS', S.SOLID, { dens: 5, hard: 8, flam: 0.02, burn: 20, debris: 'SOIL', pal: ['#6f7d3e', '#5f7036', '#7c8a47', '#55662f'] }],
    ['STONE', S.SOLID, { dens: 8, hard: 30, debris: 'GRAVEL', pal: ['#5d5e66', '#6a6b73', '#53545c', '#74757d'] }],
    ['BEDROCK', S.SOLID, { dens: 9, hard: 260, debris: 'GRAVEL', pal: ['#24222b', '#2c2a34', '#1f1d25', '#33303c'] }],
    ['SAND', S.POWDER, { dens: 6, hard: 3, debris: 'SAND', pal: ['#c9b27a', '#d4bd84', '#bba66f', '#dcc68e'] }],
    ['GRAVEL', S.POWDER, { dens: 7, hard: 6, debris: 'GRAVEL', pal: ['#6b6a68', '#7a7976', '#5c5b59', '#86847f'] }],
    ['SOIL', S.POWDER, { dens: 6, hard: 4, debris: 'SOIL', pal: ['#634634', '#704f3a', '#56402e', '#7a5944'] }],
    ['SNOW', S.POWDER, { dens: 3, hard: 2, debris: 'SNOW', pal: ['#e8eef5', '#f4f8fc', '#dbe3ec', '#cfd9e4'] }],
    ['ICE', S.SOLID, { dens: 3.5, hard: 20, debris: 'SNOW', pal: ['#a8d8f0', '#b8e2f6', '#9acde8', '#c6ebfa'] }],
    ['WATER', S.LIQUID, { dens: 4, pal: ['#2f6fb0', '#3478bd', '#2b66a4', '#3a82c8'] }],
    ['LAVA', S.LIQUID, { dens: 5.5, visc: 3, glow: 230, light: '#ff7a1a', pal: ['#ff5a14', '#ff7a1e', '#e8400e', '#ffa030'] }],
    ['OIL', S.LIQUID, { dens: 3, flam: 0.3, burn: 40, pal: ['#2a2418', '#332c1e', '#231e14', '#3b3324'] }],
    ['ACID', S.LIQUID, { dens: 4.2, glow: 90, light: '#7dff3a', pal: ['#6ee82c', '#80f53a', '#5ad41f', '#94ff50'] }],
    ['SLIME', S.LIQUID, { dens: 4.5, visc: 3, pal: ['#5aa84a', '#66b855', '#4f9840', '#72c460'] }],
    ['BLOOD', S.LIQUID, { dens: 4.3, visc: 2, pal: ['#8a0f14', '#a01418', '#760c10', '#b21c1f'] }],
    ['ECTO', S.LIQUID, { dens: 3.5, visc: 2, glow: 160, light: '#6ff0d8', pal: ['#58e8c8', '#6ff5d8', '#48d4b4', '#88ffe4'] }],
    ['WOOD', S.SOLID, { dens: 4, hard: 15, flam: 0.04, burn: 90, pal: ['#5e3f24', '#6b482a', '#52361f', '#754f2f'] }],
    ['LEAVES', S.SOLID, { pass: true, dens: 2, hard: 3, flam: 0.15, burn: 15, pal: ['#3a5a2a', '#446833', '#324e24', '#50753b'] }],
    ['BONE', S.SOLID, { dens: 6, hard: 25, debris: 'BONEDUST', pal: ['#d8d0b8', '#e6dfca', '#c8bfa5', '#bfb69a'] }],
    ['BONEDUST', S.POWDER, { dens: 5.5, hard: 2, debris: 'BONEDUST', pal: ['#cfc7ae', '#ddd5bd', '#bfb69c', '#e6dfcb'] }],
    ['COAL', S.SOLID, { dens: 6, hard: 25, flam: 0.01, burn: 255, debris: 'GRAVEL', pal: ['#1d1d22', '#26262c', '#15151a', '#2f2f36'] }],
    ['GOLD', S.SOLID, { dens: 9, hard: 35, cond: 1, glow: 25, light: '#ffcf5a', pal: ['#d8a92a', '#f0c23a', '#b88a1c', '#ffd95a'] }],
    ['CRYSTAL', S.SOLID, { dens: 6, hard: 45, glow: 140, light: '#a070ff', pal: ['#8f5cf0', '#a676ff', '#7848d8', '#c099ff'] }],
    ['GLASS', S.SOLID, { dens: 6, hard: 20, pal: ['#a9cfd8', '#bfe0e8', '#95bcc6', '#d2eef4'] }],
    ['OBSIDIAN', S.SOLID, { dens: 8, hard: 70, debris: 'GRAVEL', pal: ['#1b1626', '#241d33', '#15111e', '#2e2540'] }],
    ['ASH', S.POWDER, { dens: 3.5, hard: 1, debris: 'ASH', pal: ['#5a5856', '#6b6966', '#4d4b49', '#7a7774'] }],
    ['FIRE', S.FIRE, { dens: 0.5, life: 30, glow: 255, light: '#ff9a2a', pal: ['#ff6a10', '#ffa020', '#ffd040', '#ff3c08'] }],
    ['SMOKE', S.GAS, { dens: 0.3, life: 90, pal: ['#3d3a3a', '#4a4646', '#333030', '#575252'] }],
    ['STEAM', S.GAS, { dens: 0.2, life: 110, pal: ['#c8d4dc', '#d6e0e6', '#b9c6cf', '#e4ecf0'] }],
    ['POISON', S.GAS, { dens: 0.4, life: 200, glow: 40, light: '#9cff60', pal: ['#7fbf3f', '#8fcf4a', '#6fae35', '#a0df58'] }],
    ['CLOUD', S.SOLID, { dens: 1, hard: 12, pal: ['#f2f0ff', '#ffffff', '#e4e2f4', '#d8d6ec'] }],
    ['HOLY', S.SOLID, { dens: 9, hard: 600, glow: 200, light: '#fff2b0', pal: ['#fff6c8', '#ffeea0', '#fffbe6', '#ffe680'] }],
    ['FUNGUS', S.SOLID, { dens: 3, hard: 6, flam: 0.05, burn: 30, glow: 80, light: '#40e0ff', pal: ['#2bb3c9', '#38c8de', '#2299ad', '#5ad8ea'] }],
    ['BRICK', S.SOLID, { dens: 8, hard: 40, debris: 'GRAVEL', pal: ['#5a4a48', '#665552', '#4e403e', '#73605c'] }],
    ['METAL', S.SOLID, { dens: 10, hard: 85, cond: 1, pal: ['#6e7480', '#7e8590', '#5f646e', '#8d94a0'] }],
    ['DARKSTONE', S.SOLID, { dens: 8, hard: 55, debris: 'GRAVEL', pal: ['#2a2433', '#332b3e', '#231e2b', '#3b3247'] }],
    ['SANDSTONE', S.SOLID, { dens: 7, hard: 18, debris: 'SAND', pal: ['#b8995e', '#c4a568', '#a98b52', '#cfb174'] }],
    ['MUD', S.LIQUID, { dens: 5, visc: 4, pal: ['#3e3020', '#4a3a27', '#35291b', '#54432e'] }],
    // the unbreakable marble of Heaven's court (no glow: light comes from the sky)
    ['AETHER', S.SOLID, { dens: 9, hard: 600, pal: ['#e9dcc0', '#f3e9d2', '#ddcfb0', '#faf3e2'] }],
    // trees are scenery: creatures and projectiles pass through them (pass), fire and blasts do not spare them
    ['TRUNK', S.SOLID, { pass: true, dens: 4, hard: 15, flam: 0.04, burn: 90, pal: ['#5e3f24', '#6b482a', '#52361f', '#754f2f'] }],
    ['CHARWOOD', S.SOLID, { pass: true, dens: 4, hard: 12, flam: 0.02, burn: 160, pal: ['#1d1d22', '#26262c', '#15151a', '#2f2f36'] }],
    ['RIB', S.SOLID, { pass: true, dens: 6, hard: 25, debris: 'BONEDUST', pal: ['#d8d0b8', '#e6dfca', '#c8bfa5', '#bfb69a'] }],
    ['FROSTLEAF', S.SOLID, { pass: true, dens: 2, hard: 3, flam: 0.05, burn: 10, pal: ['#e8eef5', '#f4f8fc', '#dbe3ec', '#cfd9e4'] }],
  ];

  const M = (G.M = {});
  G.MATS = [];
  G.STATE = new Uint8Array(256);
  G.DENS = new Float32Array(256);
  G.HARD = new Uint16Array(256);
  G.FLAM = new Float32Array(256);
  G.BURN = new Uint8Array(256);
  G.GLOW = new Uint8Array(256);
  G.LIGHT = new Uint32Array(256);
  G.COND = new Uint8Array(256);
  G.LIFE = new Uint8Array(256);
  G.VISC = new Uint8Array(256);
  G.DEBRIS = new Uint8Array(256);
  G.STAND = new Uint8Array(256); // solid or powder: creatures can stand on it
  G.PAL = new Uint32Array(256 * 4);

  defs.forEach((d, id) => { M[d[0]] = id; });
  defs.forEach((d, id) => {
    const o = d[2];
    const m = { id, key: d[0], name: d[0].charAt(0) + d[0].slice(1).toLowerCase(), state: d[1], ...o };
    G.MATS.push(m);
    G.STATE[id] = d[1];
    G.DENS[id] = o.dens || 0;
    G.HARD[id] = o.hard || 0;
    G.FLAM[id] = o.flam || 0;
    G.BURN[id] = o.burn || 0;
    G.GLOW[id] = o.glow || 0;
    G.LIGHT[id] = o.light ? G.hex32(o.light) : 0;
    G.COND[id] = o.cond || 0;
    G.LIFE[id] = o.life || 0;
    G.VISC[id] = o.visc || 1;
    G.DEBRIS[id] = o.debris ? M[o.debris] : 0;
    G.STAND[id] = (d[1] === S.SOLID || d[1] === S.POWDER) && !o.pass ? 1 : 0;
    if (o.pal) for (let s = 0; s < 4; s++) G.PAL[id * 4 + s] = G.hex32(o.pal[s]);
  });
  G.MATS[M.ECTO].name = 'Ectoplasm';
  G.MATS[M.BONEDUST].name = 'Bone dust';
  G.MATS[M.POISON].name = 'Poison gas';
  G.MATS[M.DARKSTONE].name = 'Abyssal stone';
  G.MATS[M.CHARWOOD].name = 'Charred wood';
  G.MATS[M.FROSTLEAF].name = 'Frosted needles';
  G.MATS[M.RIB].name = 'Giant rib';

  // Materials water conducts lightning through, and materials heat melts.
  G.isConductive = (m) => G.COND[m] === 1 || m === M.WATER || m === M.ACID || m === M.BLOOD;
  G.isLiquid = (m) => G.STATE[m] === S.LIQUID;
  G.isGas = (m) => G.STATE[m] === S.GAS;
  G.isEmpty = (m) => m === 0 || G.STATE[m] === S.GAS || G.STATE[m] === S.FIRE;
})();
