// A universe without an edge, made from a seed and an address: galaxy (two whole numbers), star, planet, moon.
// Nothing here is stored. The same address always leads to the same place.
import { Rng, hashInt, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { KINDS, dress } from './planet.js';
export const HOME = '0.0.0.2'; // the first world
export const GALAXIES = { spiral: { name: 'Spiral galaxy', p: 0.4 }, barred: { name: 'Barred galaxy', p: 0.18 }, ball: { name: 'Round galaxy', p: 0.2 }, ring: { name: 'Ring galaxy', p: 0.08 }, cloud: { name: 'Shapeless galaxy', p: 0.14 } };
// Every star is a bulb. light: what it does to the light of its worlds. warm: how far out it keeps them warm.
export const STARS = { ember: { name: 'Ember bulb', p: 0.3, light: [1.12, 0.66, 0.42], glow: [1, 0.36, 0.12], r: 7, warm: 0.7 }, amber: { name: 'Amber bulb', p: 0.25, light: [1.08, 0.86, 0.62], glow: [1, 0.6, 0.22], r: 9, warm: 0.9 }, gold: { name: 'Golden bulb', p: 0.22, light: [1, 1, 1], glow: [1, 0.86, 0.5], r: 10, warm: 1.1 }, white: { name: 'White bulb', p: 0.14, light: [0.96, 1.02, 1.14], glow: [0.92, 0.95, 1], r: 12, warm: 1.35 }, blue: { name: 'Blue bulb', p: 0.09, light: [0.74, 0.92, 1.35], glow: [0.5, 0.72, 1], r: 15, warm: 1.7 } };
const pickBy = (o, u) => { let last; for (const k of Object.keys(o)) { last = k; u -= o[k].p; if (u <= 0) return k; } return last; }, whole = (s) => /^-?\d{1,9}$/.test(s);
const ON = 'b c d f g h k l m n p r s t v z th sh br kr dr st ph qu'.split(' '), VO = 'a e i o u ae ia ou y'.split(' '), CO = 'n r l s x th m ss rn nd k'.split(' '), END = ['a', 'us', 'is', 'on', 'ar', 'eth', 'ium', 'os', 'ae', 'ir'];
export function skyName(r, long) { let s = r.pick(ON) + r.pick(VO); if (r.next() < 0.6) s += r.pick(CO); if (long || r.next() < 0.45) s += r.pick(ON) + r.pick(VO); s = s.replace(/(.)\1\1+/g, '$1$1'); s = /[aeiouy]$/.test(s) ? s + r.pick(['n', 'r', 's', 'l', 'x', 'th']) + (r.next() < 0.4 ? r.pick(['a', 'is', 'o', 'us']) : '') : s + r.pick(END); return s[0].toUpperCase() + s.slice(1); }
const own = (taken, r, long) => { let n = skyName(r, long); for (let i = 0; taken.has(n) && i < 40; i++) n = skyName(r, true); taken.add(n); return n; };

export function galaxyAt(seed, gx, gy) {
  const s = hashInt(seedFrom(seed), gx, gy, 41), r = new Rng(s), home = gx === 0 && gy === 0; if (!home && r.next() > 0.6) return null;
  const kind = home ? 'spiral' : pickBy(GALAXIES, r.next()), hue = r.next(), warm = r.next(), core = [1, 0.82 - warm * 0.16, 0.62 - warm * 0.3], arm = hue < 0.5 ? [0.5 + hue * 0.5, 0.66, 1] : hue < 0.8 ? [0.8, 0.6, 1] : [1, 0.68, 0.6];
  return { id: `${gx}.${gy}`, gx, gy, seed: s, kind, x: gx + r.range(-0.28, 0.28), y: r.range(-0.3, 0.3), z: gy + r.range(-0.28, 0.28), r: home ? 0.34 : r.range(0.16, 0.42), lean: [r.range(-0.6, 0.6), r.range(-0.6, 0.6)], turn: r.range(0, 6.283), arms: kind === 'barred' ? 2 : 2 + r.int(4), wind: r.range(2.2, 4.4) * (r.next() < 0.5 ? -1 : 1), core, arm, n: home ? 170 : 60 + r.int(150), name: skyName(r, true) };
}
// Its stars, in units where the galaxy is about 100 across the middle to the rim.
export function starsOf(seed, g) {
  const r = new Rng(hashInt(g.seed, 7)), out = [], names = new Set(), tryAt = () => {
    const a = r.next() * 6.283, u = r.next(); let q = 100 * Math.sqrt(u), y = (r.next() + r.next() - 1) * 7, x, z;
    if (g.kind === 'ball') { q = 82 * Math.pow(u, 0.7); const c = r.range(-1, 1), k = Math.sqrt(1 - c * c); return [Math.cos(a) * k * q, c * q * 0.75, Math.sin(a) * k * q]; } if (g.kind === 'ring') { if (u < 0.2) q = 20 * Math.sqrt(r.next()); else q = 78 + (r.next() + r.next() - 1) * 18; } else if (g.kind === 'cloud') { const m = 3, c = r.int(m) * 2.1 + g.turn; return [Math.cos(c) * 38 + Math.cos(a) * q * 0.55, y * 2.6, Math.sin(c) * 34 + Math.sin(a) * q * 0.5]; }
    let t = a; if (g.kind === 'spiral' || g.kind === 'barred') { if (u < 0.12) { q = 26 * Math.sqrt(r.next()); y *= 1.7; } else { t = g.turn + r.int(g.arms) * 6.283 / g.arms + g.wind * (q / 100) + (r.next() + r.next() - 1) * (0.62 - q / 260); if (g.kind === 'barred' && q < 42) { t = g.turn + r.int(2) * 3.1416 + (r.next() - 0.5) * 0.3; } } }
    x = Math.cos(t) * q; z = Math.sin(t) * q; return [x, y, z];
  };
  for (let i = 0, miss = 0; i < g.n; i++) { let p = i === 0 && g.gx === 0 && g.gy === 0 ? [46, 1, 30] : tryAt(); while (out.some((o) => (o.x - p[0]) ** 2 + (o.y - p[1]) ** 2 + (o.z - p[2]) ** 2 < 12.2)) { p = tryAt(); if (++miss > 40000) break; if (miss % 9 === 0) p[1] *= 1 + (miss % 40) / 12; } const cls = i === 0 && g.gx === 0 && g.gy === 0 ? 'gold' : pickBy(STARS, r.next()); out.push({ id: `${g.id}.${i}`, i, x: p[0], y: p[1], z: p[2], cls, r: STARS[cls].r * r.range(0.85, 1.2), name: own(names, r) }); } return out;
}
const memo = new Map(), keep = (k, make) => { if (!memo.has(k)) { if (memo.size > 60) memo.delete(memo.keys().next().value); memo.set(k, make()); } return memo.get(k); };
export const galaxyOf = (seed, id) => { const [x, y] = String(id).split('.'); return whole(x) && whole(y) ? keep(`g${seed}|${+x}.${+y}`, () => { const g = galaxyAt(seed, +x, +y); return g ? { ...g, stars: starsOf(seed, g) } : null; }) : null; };

// A star and everything around it. Distances are in planet radii of the first world.
export function systemOf(seed, id) {
  const p = String(id).split('.'); if (p.length < 3 || !p.slice(0, 3).every(whole)) return null; const key = p.slice(0, 3).map(Number).join('.');
  return keep(`s${seed}|${key}`, () => {
    const g = galaxyOf(seed, key), star = g && g.stars[+p[2]]; if (!star) return null; const home = key === '0.0.0', r = new Rng(hashInt(g.seed, 13, star.i)), n = home ? 6 : 2 + r.int(6), names = new Set([star.name]), planets = [], warm = STARS[star.cls].warm; let at = star.r + r.range(6, 11);
    for (let i = 0; i < n; i++) {
      const first = home && i === 2, far = i / Math.max(3, n - 1), heat = first ? 0 : clamp(0.95 * warm - 0.12 - far * 1.75 + r.range(-0.22, 0.22), -1, 1), kind = first ? 'garden' : pick(heat, r, false), b = body(`${key}.${i}`, kind, heat, r, names, 0, first); const M = first ? 1 : kind === 'gas' ? 1 + r.int(4) : r.next() < 0.45 ? 1 + r.int(2) : 0; let o = b.r * (b.ring ? 2.5 : 1.5) + 0.8;
      for (let m = 0; m < M; m++) { const mk = first ? 'rock' : pick(heat, r, true), q = body(`${b.id}.${m}`, mk, clamp(heat - 0.05, -1, 1), r, names, 1, false); q.orbit = o + q.r + r.range(0.5, 1.4); o = q.orbit + q.r; q.around = b.id; b.moons.push(q); }
      const reach = Math.max(b.r, ...b.moons.map((m) => m.orbit + m.r)); b.orbit = at + reach + r.range(3, 7); at = b.orbit + reach; planets.push(b);
    }
    return { id: key, galaxy: g.id, star, planets, reach: at };
  });
}
// Which kinds a place around a star can have.
function pick(heat, r, moon) { const u = r.next(); if (moon) return u < 0.5 ? 'rock' : u < 0.62 ? (heat < 0 ? 'ice' : 'desert') : u < 0.7 && heat > -0.5 ? 'garden' : u < 0.76 && heat > -0.4 ? 'ocean' : u < 0.84 ? 'strange' : u < 0.9 ? 'lava' : heat < -0.2 ? 'ice' : 'rock'; if (heat > 0.55) return u < 0.36 ? 'lava' : u < 0.62 ? 'desert' : u < 0.84 ? 'rock' : u < 0.93 ? 'jungle' : 'strange'; if (heat > -0.45) return u < 0.3 ? 'garden' : u < 0.45 ? 'ocean' : u < 0.6 ? (heat > -0.05 ? 'jungle' : 'ice') : u < 0.74 ? 'strange' : u < 0.86 ? 'desert' : u < 0.94 ? 'gas' : 'rock'; return u < 0.42 ? 'gas' : u < 0.76 ? 'ice' : u < 0.92 ? 'rock' : 'strange'; }
function body(id, kind, heat, r, names, moon, first) {
  const K = KINDS[kind], air = K.air, life = first ? 1 : air && r.next() < K.life[0] ? r.range(K.life[1], 1) : 0, gone = !first && air && life >= 0 && r.next() < 0.14, some = first || (life > 0.25 && !gone && r.next() < K.folk), size = kind === 'gas' ? 3 : moon ? (r.next() < 0.75 ? 0 : 1) : first ? 1 : r.next() < 0.3 ? 0 : r.next() < 0.72 ? 1 : 2;
  return dress({ id, kind, name: own(names, r), heat: first ? 0.05 : heat, r: kind === 'gas' ? r.range(2.3, 3.6) : [0.55, 1, 1.5][size] * r.range(0.88, 1.12), size: ['medium', 'large', 'massive', null][size], orbit: 0, phase: r.next() * 6.283, tilt: r.range(-0.4, 0.4), spin: r.range(0.5, 1.4) * (r.next() < 0.15 ? -1 : 1), ring: !moon && !first && r.next() < (kind === 'gas' ? 0.5 : 0.08), air, life, folk: first ? 'many' : some ? (r.next() < 0.6 ? 'few' : 'many') : 'none', ruins: gone, land_ok: kind !== 'gas', first: !!first, moons: [] }, r);
}
export const bodies = (sys) => sys.planets.flatMap((p) => [p, ...p.moons]);
export function bodyOf(seed, id) { const p = String(id ?? '').split('.'); if (p.length < 4 || p.length > 5 || !p.every(whole)) return null; const s = systemOf(seed, id), b = s && s.planets[+p[3]]; if (!b) return null; return p.length === 4 ? b : b.moons[+p[4]] || null; }
