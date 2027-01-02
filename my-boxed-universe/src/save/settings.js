const KEY = 'mbu-settings';
// fish: how many of the small ones are in the water at once, fishFar: and how far one sees them. woodFar, townFar, beastFar: metres from which on somebody in a body sees no trees, houses and beasts
export const PRESETS = {
  low: { fish: 190, fishFar: 34, woodFar: 190, townFar: 270, beastFar: 130, flames: 34, oreFar: 36, gore: 9, deep: 58, px: 34, speck: 3.2, encl: 23, clouds: 22, queue: 2, keep: 260, vol: 96, mouth: 190, dense: false, grass: 1.6, grassFar: 34, treeNear: 32, houseNear: 82, blockNear: 0.5, shade: 0.72, dolls: 12, dollFar: 70, cropFar: 80, crowd: 50, puffs: 9, drops: 420, motes: 320, crowdFar: 120, actNear: 9, icons: 26, shadow: 1024, every: 4, lines: 360, workers: 2 },
  medium: { fish: 400, fishFar: 44, woodFar: 320, townFar: 430, beastFar: 170, flames: 80, oreFar: 50, gore: 20, deep: 74, px: 8.5, speck: 2.4, encl: 34, clouds: 50, queue: 2, keep: 420, vol: 128, mouth: 320, dense: true, grass: 1.25, grassFar: 52, treeNear: 80, houseNear: 170, blockNear: 0.7, shade: 1.5, dolls: 26, dollFar: 110, cropFar: 130, crowd: 115, puffs: 14, drops: 1000, motes: 800, crowdFar: 160, actNear: 24, icons: 44, shadow: 1536, every: 2, lines: 432, workers: 3 },
  high: { fish: 700, fishFar: 56, woodFar: 520, townFar: 700, beastFar: 215, flames: 140, oreFar: 64, gore: 36, deep: 96, px: 5, speck: 1.8, encl: 40, clouds: 90, queue: 3, keep: 700, vol: 192, mouth: 480, dense: true, grass: 1, grassFar: 80, treeNear: 130, houseNear: 280, blockNear: 0.85, shade: 1.5, dolls: 44, dollFar: 170, cropFar: 200, crowd: 180, puffs: 20, drops: 2000, motes: 1600, crowdFar: 210, actNear: 45, icons: 60, shadow: 2048, every: 1, lines: 540, workers: 4 },
};
// Size of one game pixel in screen pixels. Fine draws about twice as many points as normal; on small screens that takes
// half steps, which are enlarged smoothly instead of with hard pixels.
export const PIXELS = ['chunky', 'normal', 'fine', 'ultra'];
export function pixelSize(kind, short, lines) { const n = Math.max(1, Math.round(short / lines)); if (kind === 'chunky') return Math.max(n + 1, Math.round(n * 1.7)); if (kind === 'ultra') return Math.max(1, Math.ceil(short / 1500)); return kind === 'fine' ? (n < 2 ? 1 : n < 5 ? (n === 2 ? 1.5 : n - 1) : Math.round(n / 1.4)) : n; }
// Lowers the resolution when frames take too long. It remembers which scale was too heavy and waits before trying it again,
// twice as long each time, so the picture does not jump back and forth.
export class Pace {
  constructor() { this.reset(); }
  // thin: 0, 1 or 2 steps of detail taken away, once the picture is as small as it gets.
  reset() { this.scale = 1; this.bad = 0; this.until = 0; this.wait = 20; this.good = 0; this.thin = 0; this.heavy = 0; this.easy = 0; }
  // ms: average frame, now: seconds. Returns whether the scale changed.
  feel(ms, now) {
    if (ms > 36) { this.good = this.easy = 0; if (this.scale >= 2.2) { if (this.thin < 2 && ++this.heavy >= 4) { this.heavy = 0; this.thin++; return true; } return false; } if (this.bad && this.scale <= this.bad + 0.01) this.wait = Math.min(600, this.wait * 2); this.bad = this.scale; this.until = now + this.wait; this.scale = Math.min(2.2, this.scale * (ms > 60 ? 1.5 : 1.25)); return true; }
    this.heavy = 0; if (ms < 20 && this.thin) { if (++this.easy < 12) return false; this.easy = 0; this.thin--; return true; } if (ms < 20 && this.scale > 1) { if (++this.good < 3) return false; const next = Math.max(1, this.scale / 1.25); if (this.bad && next <= this.bad + 0.01 && now < this.until) return false; this.good = 0; this.scale = next < 1.05 ? 1 : next; return true; } this.good = 0; return false;
  }
}
// How far away things are drawn, chosen in the settings: land, woods, houses, grass, people, beasts, ore and caves. Normal is what a
// quality has by itself.
export const REACH = [['shortest', 'Shortest', 0.5], ['short', 'Short', 0.72], ['normal', 'Normal', 1], ['far', 'Far', 1.45], ['farthest', 'Farthest', 2]];
export function stretch(q, reach) {
  const f = (REACH.find((e) => e[0] === reach) || REACH[2])[2], o = { ...q }; if (f === 1) return o; for (const e of ['woodFar', 'townFar', 'beastFar', 'treeNear', 'houseNear', 'cropFar', 'crowdFar', 'dollFar', 'oreFar', 'actNear', 'mouth']) o[e] = Math.round(q[e] * f); o.grassFar = Math.round(q.grassFar * f ** 0.8); for (const e of ['crowd', 'dolls']) o[e] = Math.round(q[e] * f ** 0.5);
  o.px = q.px / f ** 0.75; o.speck = q.speck / f ** 0.5; o.vol = Math.round(Math.max(64, Math.min(256, q.vol * f))); o.mouth = Math.max(o.vol, o.mouth); o.keep = Math.round(q.keep * Math.max(0.75, f ** 1.2)); return o;
}
// The same settings with less in view: fewer in the crowd, less grass, houses and trees that turn simple sooner.
export function thinner(q, k) { if (!k) return { ...q }; const f = k > 1 ? 0.45 : 0.7, o = { ...q }; for (const e of ['crowd', 'grassFar', 'treeNear', 'houseNear', 'cropFar', 'motes', 'drops', 'clouds', 'crowdFar', 'actNear', 'oreFar', 'mouth']) o[e] = Math.max(e === 'crowd' ? 18 : 6, Math.round(q[e] * f)); o.vol = Math.max(64, Math.round(q.vol * (k > 1 ? 0.67 : 0.85))); for (const e of ['woodFar', 'townFar', 'beastFar']) o[e] = Math.round(q[e] * (k > 1 ? 0.8 : 0.9)); return o; }
export const guess = () => { const phone = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4; return phone ? (cores >= 8 && mem >= 8 ? 'medium' : 'low') : cores >= 8 && mem >= 8 ? 'medium' : cores <= 2 || mem <= 2 ? 'low' : 'medium'; };
export function loadSettings() { const d = { quality: guess(), reach: 'normal', pixels: 'normal', auto: true, shadows: true, volume: 0.7, stats: false, names: true, minimap: false, invert: false, speed: 1, flight: 1, rush: 1, wings: 1, feet: 1, gore: true, hard: 'fair', music: 0.6, reserve: 'auto', shake: true, guide: '', chest: 'open' /* or 'slots': how one looks into a chest */, safe: false /* a life one leaves is out of the world until one comes back (ui/lives.js) */ }; try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in d) if (typeof s[k] === typeof d[k]) d[k] = s[k]; } catch (e) { /* storage blocked */ } if (!PRESETS[d.quality]) d.quality = guess(); if (!PIXELS.includes(d.pixels)) d.pixels = 'normal'; if (!REACH.some((e) => e[0] === d.reach)) d.reach = 'normal'; if (d.reserve !== 'long') d.reserve = 'auto'; if (d.chest !== 'slots') d.chest = 'open'; return d; }
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ } }
