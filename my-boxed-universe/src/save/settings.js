const KEY = 'mbu-settings';
export const PRESETS = {
  low: { px: 19, speck: 3.2, encl: 23, clouds: 22, queue: 2, keep: 260, vol: 96, dense: false, grass: 1.6, grassFar: 34, treeNear: 32, houseNear: 95, cropFar: 80, crowd: 44, puffs: 9, drops: 420, motes: 320, crowdFar: 120, actNear: 11, icons: 26, shadow: 1024, every: 4, lines: 360, workers: 2 },
  medium: { px: 8.5, speck: 2.4, encl: 34, clouds: 50, queue: 2, keep: 420, vol: 128, dense: true, grass: 1.25, grassFar: 52, treeNear: 80, houseNear: 170, cropFar: 130, crowd: 90, puffs: 14, drops: 1000, motes: 800, crowdFar: 160, actNear: 24, icons: 44, shadow: 1536, every: 2, lines: 432, workers: 3 },
  high: { px: 5, speck: 1.8, encl: 40, clouds: 90, queue: 3, keep: 700, vol: 192, dense: true, grass: 1, grassFar: 80, treeNear: 130, houseNear: 280, cropFar: 200, crowd: 150, puffs: 20, drops: 2000, motes: 1600, crowdFar: 210, actNear: 45, icons: 60, shadow: 2048, every: 1, lines: 540, workers: 4 },
};
// Size of one game pixel in screen pixels. Every step is really smaller than the one before, whatever the screen.
export const PIXELS = ['chunky', 'normal', 'fine', 'ultra'];
export function pixelSize(kind, short, lines) { const n = Math.max(1, Math.round(short / lines)), f = Math.max(1, Math.min(n - 1, Math.round(short / (lines * 1.7)))); return kind === 'chunky' ? Math.max(n + 1, Math.round(n * 1.7)) : kind === 'fine' ? f : kind === 'ultra' ? Math.max(1, Math.min(f, Math.ceil(short / 1500))) : n; }
export const guess = () => { const phone = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4; return phone ? (cores >= 8 && mem >= 8 ? 'medium' : 'low') : cores >= 8 && mem >= 8 ? 'medium' : cores <= 2 || mem <= 2 ? 'low' : 'medium'; };
export function loadSettings() { const d = { quality: guess(), pixels: 'normal', auto: true, shadows: true, volume: 0.7, stats: false, names: true, invert: false, speed: 1 }; try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in d) if (typeof s[k] === typeof d[k]) d[k] = s[k]; } catch (e) { /* storage blocked */ } if (!PRESETS[d.quality]) d.quality = guess(); if (!PIXELS.includes(d.pixels)) d.pixels = 'normal'; return d; }
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ } }
