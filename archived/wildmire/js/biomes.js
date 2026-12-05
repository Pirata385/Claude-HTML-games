// Wildmire — biome definitions: terrain shape, palettes, flora, weather and music character.
// Biomes run left to right across the world in this order.
(function (WM) {
  'use strict';

  const SKY = (dayTop, dayHor, duskTop, duskHor, nightTop, nightHor) => ({ dayTop, dayHor, duskTop, duskHor, nightTop, nightHor });

  WM.BIOMES = [
    {
      key: 'depths', name: 'Glasswater Depths', hue: 190,
      base: 122, amp: 6, freq: 0.03, caves: 0.05,
      sky: SKY('#8fc3d6', '#d4ebe6', '#5f5a8c', '#f0a27a', '#0a1324', '#1b2b46'),
      pal: { far: '#6b9db0', mid: '#4a7c92', near: '#2c5368', rock: '#35495c', rockDark: '#1c2937', soil: '#c2b28a', top: '#ddd0a2',
        metal: '#5a6670', plat: '#6b5a44', trunk: '#4c6a5a', vine: '#3f8f6f', leaf: '#4fa07f', water: '#2a6a8c', glow: '#7ff0e0',
        crystal: '#78e6dc', deco: '#5fbf9f', bgwall: '#24384a' },
      weather: 'rain', plants: { algae: 5, bulb: 2, plankton: 3 },
      music: { root: 45, mode: 'lydian', tempo: 62, pad: 'sine', pluck: 'triangle', bell: true, density: 0.35 },
      desc: 'A drowned basin of glassy water, kelp and glowing crystal.'
    },
    {
      key: 'wetlands', name: 'Mossbank Wetlands', hue: 95,
      base: 79, amp: 5, freq: 0.035, caves: 0.05,
      sky: SKY('#a7c8b6', '#e6e9c4', '#7a5e80', '#f1b07a', '#0d191b', '#1e3331'),
      pal: { far: '#7d9c86', mid: '#587a61', near: '#375643', rock: '#444c3c', rockDark: '#262c22', soil: '#5c5534', top: '#8db654',
        metal: '#5f6458', plat: '#6b5236', trunk: '#5a4a32', vine: '#5b8f3a', leaf: '#6fa445', water: '#3e7a6e', glow: '#d8f07a',
        crystal: '#bfe88a', deco: '#a3cc5c', bgwall: '#2e3529' },
      weather: 'rain', plants: { berry: 4, reedseed: 3, swarm: 4, algae: 2 }, plantMul: 3.5,
      music: { root: 50, mode: 'dorian', tempo: 74, pad: 'triangle', pluck: 'triangle', bell: false, density: 0.5 },
      desc: 'Pools, reeds and mossy poles under a soft, rainy sky.'
    },
    {
      key: 'thornwood', name: 'Thornwood Canopy', hue: 70,
      base: 72, amp: 9, freq: 0.02, caves: 0.06,
      sky: SKY('#b9cfa0', '#efe7b0', '#8a5a6a', '#f0a060', '#0f170f', '#232f1e'),
      pal: { far: '#6f8f5a', mid: '#4b6b3d', near: '#2d4526', rock: '#4a4236', rockDark: '#2a241c', soil: '#5e4a30', top: '#7aa83e',
        metal: '#5c5a50', plat: '#6a4a2a', trunk: '#6b5233', vine: '#4f7a2a', leaf: '#3f7a2f', water: '#3e6e5a', glow: '#ffd27a',
        crystal: '#e0c070', deco: '#94c24c', bgwall: '#2f281f' },
      weather: 'drizzle', plants: { berry: 3, pod: 4, swarm: 3, fungus: 1 },
      music: { root: 52, mode: 'major', tempo: 84, pad: 'triangle', pluck: 'square', bell: false, density: 0.6 },
      desc: 'Tall barbed trees with branch walkways and a crowded canopy.'
    },
    {
      key: 'fungal', name: 'Fungal Hollows', hue: 300,
      base: 52, amp: 8, freq: 0.03, caves: 0.12,
      sky: SKY('#b9a7c9', '#e9cfd9', '#5e4a7a', '#e08a8a', '#130e1e', '#291e39'),
      pal: { far: '#7e6a96', mid: '#5a4a72', near: '#3b2f4f', rock: '#473a53', rockDark: '#241c2e', soil: '#5a4560', top: '#9a78b0',
        metal: '#5e5468', plat: '#d06a7a', trunk: '#cdbca2', vine: '#8a9a6a', leaf: '#b05a8a', water: '#4a5a8a', glow: '#9cf0c8',
        crystal: '#b89cff', deco: '#e08ab0', bgwall: '#2b2236' },
      weather: 'spores', plants: { fungus: 5, bulb: 4, swarm: 2 },
      music: { root: 47, mode: 'phrygian', tempo: 66, pad: 'sine', pluck: 'sine', bell: true, density: 0.4 },
      desc: 'A high plateau riddled with caverns of giant glowing mushrooms.'
    },
    {
      key: 'foundry', name: 'Drowned Foundry', hue: 30,
      base: 76, amp: 3, freq: 0.02, caves: 0.07,
      sky: SKY('#b8b2a2', '#e2d6bc', '#6a5048', '#e09060', '#12100e', '#29231f'),
      pal: { far: '#857c6c', mid: '#62594c', near: '#403a31', rock: '#4a4540', rockDark: '#28241f', soil: '#5c5045', top: '#7f8a52',
        metal: '#6e6a62', plat: '#7a7468', trunk: '#5a5048', vine: '#5f7a3a', leaf: '#6f8a40', water: '#4a6a5a', glow: '#ffb347',
        crystal: '#e0a060', deco: '#8a9a5a', bgwall: '#332d27', rust: '#a0582e' },
      weather: 'rain', plants: { lichen: 3, fungus: 2, bulb: 2, swarm: 2, algae: 1 },
      music: { root: 43, mode: 'minor', tempo: 70, pad: 'sawtooth', pluck: 'square', bell: false, density: 0.4 },
      desc: 'Rusting towers of an unknown industry, their basements flooded.'
    },
    {
      key: 'ashen', name: 'Ashen Flats', hue: 20,
      base: 70, amp: 10, freq: 0.015, caves: 0.05,
      sky: SKY('#d9c2a3', '#f2dcc0', '#8a4a3a', '#f09050', '#19110f', '#32231b'),
      pal: { far: '#a58a72', mid: '#7e6450', near: '#574334', rock: '#6a5444', rockDark: '#3a2c22', soil: '#9a8268', top: '#b8a084',
        metal: '#6a6058', plat: '#7a6a5a', trunk: '#6a5a3a', vine: '#6a5a3a', leaf: '#8a7a4a', water: '#5a6a6a', glow: '#ff7a4a',
        crystal: '#ff9a6a', deco: '#c9b090', bgwall: '#3a2d24' },
      weather: 'ash', plants: { ashroot: 4, swarm: 2, fungus: 1 },
      music: { root: 48, mode: 'harmonicMinor', tempo: 58, pad: 'sawtooth', pluck: 'triangle', bell: false, density: 0.3 },
      desc: 'Wind-scoured dunes, stone spires and old bones.'
    },
  ];

  // Food sources (producers). diet: 'plant' for herbivores, 'insect' for insectivores.
  WM.PLANTS = {
    algae:    { name: 'glass algae', diet: 'plant', food: 4, regrow: 35, water: true },
    plankton: { name: 'plankton cloud', diet: 'insect', food: 5, regrow: 30, water: true, swarm: true },
    bulb:     { name: 'lantern bulb', diet: 'plant', food: 3, regrow: 60, glow: true, hang: true },
    berry:    { name: 'bog berries', diet: 'plant', food: 4, regrow: 45 },
    reedseed: { name: 'reed seeds', diet: 'plant', food: 3, regrow: 35 },
    swarm:    { name: 'gnat swarm', diet: 'insect', food: 5, regrow: 30, swarm: true },
    pod:      { name: 'thorn pods', diet: 'plant', food: 3, regrow: 50, hang: true },
    fungus:   { name: 'shelf fungus', diet: 'plant', food: 4, regrow: 45 },
    lichen:   { name: 'rust lichen', diet: 'plant', food: 3, regrow: 40 },
    ashroot:  { name: 'ash root', diet: 'plant', food: 4, regrow: 55 },
  };
})(globalThis.WM = globalThis.WM || {});
