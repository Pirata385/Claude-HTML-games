// What a town has too much of and what it lacks, for whoever carries goods from one to the other. It follows from the land
// around it and from the season; the same town says the same all season long.
import { ITEMS } from './items.js';
import { B } from '../world/biomes.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
// Goods that travel. at: where there is plenty of it, era: when people begin to deal in it
const GOODS = [['cloth', [B.GRASS, B.SAVANNA]], ['honey', [B.FOREST, B.GRASS, B.AUTUMN]], ['wheat', [B.GRASS, B.SAVANNA, B.AUTUMN]], ['bread', [B.GRASS, B.AUTUMN]], ['wood', [B.FOREST, B.TAIGA, B.JUNGLE, B.AUTUMN, B.SWAMP]], ['stone', [B.ALPINE, B.BADLANDS, B.DESERT]], ['coal', [B.ALPINE, B.TAIGA, B.ASH, B.BADLANDS]], ['hide', [B.TUNDRA, B.TAIGA, B.SAVANNA, B.SNOW]], ['feather', [B.BEACH, B.SWAMP, B.JUNGLE]], ['herb', [B.SWAMP, B.JUNGLE, B.FOREST]], ['horn', [B.TUNDRA, B.SNOW, B.ALPINE]], ['iron', [B.BADLANDS, B.ALPINE, B.ASH], 2], ['bronze', [B.DESERT, B.BADLANDS], 1], ['silver', [B.ALPINE, B.SNOW], 2], ['gold', [B.DESERT, B.SAVANNA], 2], ['gem', [B.JUNGLE, B.DESERT, B.GLASS], 2], ['crystal', [B.GLASS, B.GLOAM, B.SNOW], 1], ['soap', [B.GRASS, B.FOREST], 1], ['blanket', [B.TAIGA, B.TUNDRA, B.SNOW]], ['hat', [B.SAVANNA, B.AUTUMN]], ['mirror', [B.BEACH], 3], ['lantern', [], 5], ['watch', [], 5], ['wool', [B.GRASS, B.TUNDRA, B.ALPINE]], ['flax', [B.GRASS, B.SAVANNA]], ['rope', [B.BEACH, B.GRASS]], ['pearl', [B.BEACH], 1], ['coral', [B.BEACH]], ['sponge', [B.BEACH]]];
export const CHEAP = 0.62, SOUGHT = 1.62, MANY = 4; // of its worth, and how many goods of each sort
export const seasonOf = (year) => Math.floor(year * 4);
const kept = new Map();
// { cheap: [id], dear: [id] } of a town this season. bio: the biome it lies in
export function marketOf(t, bio, era, year) {
  const s = seasonOf(year), key = `${t.id}|${t.seed}|${bio}|${era}|${s}`; let m = kept.get(key); if (m) return m; const L = GOODS.filter((g) => !(g[2] > era)).map(([id, at], i) => [id, (at.includes(bio) ? 1.1 : 0) + hash2(t.seed, i, 71) * 0.7 + hash2(t.seed + 3, i, s) * 0.75]).sort((a, b) => b[1] - a[1]); m = { cheap: L.slice(0, MANY).map((e) => e[0]), dear: L.slice(-MANY).map((e) => e[0]) }; if (kept.size > 200) kept.clear(); kept.set(key, m); return m;
}
export const factorOf = (m, id) => (m.cheap.includes(id) ? CHEAP : m.dear.includes(id) ? SOUGHT : 0.95);
// A town whose quay lies on the sea deals for all those who come over the water.
const atSea = (t) => !!(t.b && t.b.some((b) => b.t === 'dock' && b.q && b.p >= 1));
// How many of a thing change hands in one season: the town has only so much, and needs only so much. done: what went already
export const amountOf = (t, id, done = 0) => Math.max(0, Math.round(clamp((60 + Math.min(260, t.pop) * 1.4) / (ITEMS[id].v + 3), 1, 60) * (atSea(t) ? 2.5 : 1)) - done);
export const buyAt = (m, id) => Math.max(1, Math.ceil(ITEMS[id].v * factorOf(m, id))), sellAt = (m, id) => Math.max(1, Math.floor(ITEMS[id].v * factorOf(m, id)));
// What a load brings in that town: more than it needs of one thing goes for half.
export function loadWorth(m, t, goods) { let s = 0; for (const [id, n] of goods) { const most = amountOf(t, id), c = sellAt(m, id); s += c * Math.min(n, most) + c * 0.5 * Math.max(0, n - most); } return Math.round(s); }
