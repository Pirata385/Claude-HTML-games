// The web of life, one step a month. Every cell of the land grid holds grass, leaves and the dead; herds eat what is
// around them, grow while they are full, starve when they are not, and walk to where there is more. Who eats whom is
// never listed anywhere: it follows from size, teeth, armour, speed and the place where both live.
import { BIOMES } from '../world/biomes.js';
import { SPECIES, enroll } from '../creatures/species.js';
import { descend } from '../creatures/orders.js';
import { clamp, smooth } from '../core/noise.js';
import { hashInt } from '../core/rng.js';
import { feed } from './brood.js';
import { gapOf, crowded } from './range.js';
export const mass = (s) => Math.max(0.02, s.big ** 1.7 * (s.realm === 'air' ? 0.12 : s.order === 'serpent' ? 0.5 : 1));
// How readily s eats p: 0 never, 1 gladly.
export function eats(s, p) {
  if (s === p || s.id === p.id || s.diet === 'plant' || p.tame || p.dragon) return 0; const hard = p.fang + (p.shield || 0) * 5; let lim;
  if (s.diet === 'fish') { if (p.realm !== 'sea' || p.big > 1 || p.group < 5 || p.fang > s.fang + 1) return 0; return p.big <= Math.max(0.7, s.big * 0.75) ? 0.9 : 0; }
  if (hard >= s.fang) return 0; if (s.realm === 'sea') { if (p.realm !== 'sea') return 0; lim = s.big * 1.3; } else if (s.realm === 'air') { if (p.realm === 'sea') return 0; lim = s.big * (p.realm === 'air' ? 0.8 : 0.45); } else { if (p.realm !== 'land') return 0; lim = s.big * (s.diet === 'both' ? 0.55 : 2.4); }
  if (p.big > lim + 1e-6) return 0; return clamp(1.15 - 0.4 * p.big / lim - (p.shield || 0) * 0.5 - Math.max(0, p.run / s.run - 1) * 0.5, 0.1, 1) * (p.diet === 'meat' ? 0.35 : 1);
}
// Seasons of growth, month by month from spring to winter.
// MICE: what a hunter finds in the grass when there is nothing better; enough to linger, not to thrive.
const MICE = 0.16, GROW = [0.9, 1.1, 1.2, 1.2, 1.1, 1, 0.8, 0.6, 0.4, 0.25, 0.3, 0.6], TEETH = 0.022;
export class Web {
  constructor(life) { this.l = life; const n = life.land.fert.length; this.green = new Float32Array(n); this.leaf = new Float32Array(n); this.dead = new Float32Array(n); this.capG = new Float32Array(n); this.capL = new Float32Array(n); this.menu = new Map(); this.caps(); this.green.set(this.capG); this.leaf.set(this.capL); }
  // What each cell can carry. Water grows weed and minnows.
  caps() { const L = this.l.land; for (let i = 0; i < L.fert.length; i++) { const b = BIOMES[L.bio[i]], steep = 1 - 0.8 * clamp((L.slope[i] - 0.18) / 0.6, 0, 1); this.capG[i] = L.wet[i] ? 0.55 : clamp(0.1 + b.grass * 0.95, 0.1, 1) * steep; this.capL[i] = L.wet[i] ? 0 : clamp(b.density * 1.15, 0, 1) * steep; } }
  taste(s, p) { let m = this.menu.get(s.id); if (!m) this.menu.set(s.id, m = new Map()); let v = m.get(p.id); if (v === undefined) m.set(p.id, v = eats(s, p)); return v; }
  // Something died here: food for whoever comes first.
  fall(x, z, m) { const c = this.l.land.cellOf(x, z), a = this.l.land.cell ** 2; this.dead[c] = Math.min(60, this.dead[c] + m * 40 / a); }
  // Takes up to `need` from a pool within r metres and returns how much was found. wet: only cells of water.
  _take(pool, x, z, r, need, wet = -1) {
    const L = this.l.land, R = L.R, cl = (v) => clamp(Math.floor((v + L.half) / L.cell), 0, R - 1), i0 = cl(x - r), i1 = cl(x + r), j0 = cl(z - r), j1 = cl(z + r), area = L.cell ** 2; let sum = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * R + i; if (wet < 0 || (L.wet[c] > 0 || L.fresh[c]) === !!wet) sum += pool[c]; } sum *= area; if (sum <= 0) return 0; const take = Math.min(need, sum * 0.5), k = 1 - take / sum; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * R + i; if (wet < 0 || (L.wet[c] > 0 || L.fresh[c]) === !!wet) pool[c] *= k; } return take;
  }
  // crop: how kind the age is to plants. room: how kind it is to beasts.
  step(m, crop = 1, room = 1) {
    const l = this.l, L = l.land, r = l.rng, n = L.fert.length, g = 0.17 * GROW[m % 12]; for (let i = 0; i < n; i++) { this.green[i] += (this.capG[i] * crop - this.green[i]) * g; this.leaf[i] += (this.capL[i] * crop - this.leaf[i]) * g * 0.5; this.dead[i] *= 0.72; }
    for (const h of l.herds.slice()) {
      const s = SPECIES[h.s], M = mass(s); if (s.dragon) { feed(this, h, s, M); continue; } const top = s.group * 1.7 * room, at = L.cellOf(h.x, h.z), home = s.realm === 'sea' ? L.wet[at] === 2 : s.realm === 'air' || s.home.includes(L.bio[at]); if (h.f === undefined) h.f = 0.8; let fed = 0;
      if (s.low) fed = 1; else if (s.diet === 'plant' || s.diet === 'both') { const need = h.n * M * (s.diet === 'both' ? 10 : 20), reach = clamp(40 + 5 * Math.sqrt(h.n * M), 40, 170), a = s.browse ? this._take(this.leaf, h.x, h.z, reach, need) : 0; fed = (a + (a < need ? this._take(this.green, h.x, h.z, reach, need - a) : 0)) / need; } else if (s.diet === 'fish') { const need = h.n * M * 5; fed = this._take(this.green, h.x, h.z, 110, need, 1) / need; }
      if (s.scav || s.diet === 'both') { const need = h.n * M * TEETH * 40; fed = Math.max(fed, this._take(this.dead, h.x, h.z, 170, need) / need * 1.6); } if (s.diet === 'meat' || ((s.diet === 'both' || s.diet === 'fish') && (m + h.id) % 4 === 0)) fed = Math.max(fed, this._hunt(h, s, M));
      if (s.diet === 'meat') fed = Math.max(fed, MICE * this.green[at] / 0.6); h.f = clamp(h.f + (Math.min(1, fed * 1.6) - h.f) * (s.diet === 'meat' ? 0.09 : 0.2), 0, 1); const quick = clamp(s.big ** -0.35, 0.7, 1.7), was = h.n; h.n += h.n * (0.018 * quick * smooth(0.25, 0.6, h.f) * (1 - h.n / top) * (home || h.n >= top ? 1 : -0.35) - Math.max(0, 0.32 - h.f) * 0.26); if (h.due > 0 && (m % 12 < 3 || s.big < 0.8)) { /* the young of those who died of age (litter.js) */ h.due--; h.n++; } this.fall(h.x, h.z, (h.n * 0.006 + Math.max(0, was - h.n)) * M);
      if (h.n > s.group * 1.45 && l.herds.length < l.herdCap && r.next() < 0.02 * quick) { /* half of them go and look for land of their own, if there is any */ const to = this._elsewhere(h, s); if (to) { const half = h.n / 2; h.n -= half; const o = l.addHerd(h.s, h.x, h.z, half); o.f = h.f; o.tx = to[0]; o.tz = to[1]; } } if (h.n < Math.min(1, s.group * 0.6)) l.gone(h);
    }
    if (m % 12 === 0) this._branch();
  }
  // One month of hunting: from 0, nothing, to 1, all they wanted.
  _hunt(h, s, M) {
    const l = this.l, far = 170 + l.land.cell * 1.5 + s.run * 10; let best = null, m = 0; for (const p of l.herds) { if (p === h) continue; const d2 = (p.x - h.x) ** 2 + (p.z - h.z) ** 2; if (d2 > far * far) continue; const q = SPECIES[p.s], t = this.taste(s, q); if (!t) continue; const v = t * Math.min(1, p.n / q.group) / (1 + Math.sqrt(d2) / 100); if (v > m) { m = v; best = p; } } if (!best) return 0;
    const q = SPECIES[best.s], P = mass(q), need = h.n * M * TEETH, plenty = clamp(best.n / q.group - 0.3, 0, 1), got = Math.min(need, best.n * 0.08 * P) * Math.sqrt(this.taste(s, q)) * plenty * (1.25 - 0.25 * best.f); best.n -= got / P; this.fall(best.x, best.z, got * 0.5); if (best.n < 1) l.gone(best); return got / need;
  }
  // Land where nobody lives yet, within a day or two of walking.
  _elsewhere(h, s) { const l = this.l, r = l.rng, edge = l.w.inner - 8, G = gapOf(s, s); for (let i = 0; i < 18; i++) { const a = r.next() * 6.283, d = G * (1.05 + r.next() * 1.1), x = clamp(h.x + Math.cos(a) * d, -edge, edge), z = clamp(h.z + Math.sin(a) * d, -edge, edge); if (l.suits(s, l.land.cellOf(x, z)) && l.fits(s, x, z) && crowded(l.w, s, x, z, l.herds) < 0.06 && !(s.realm === 'land' && l.towns.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 6400))) return [x, z]; } return null; }
  // Where a herd would like to be next: [x, z], or null if nothing nearby will do.
  wish(h, s) {
    const l = this.l, L = l.land, r = l.rng, edge = l.w.inner - 8, f = h.f === undefined ? 0.8 : h.f, hunts = s.diet === 'meat' && !s.low; let goal = null; if (hunts && f < 0.85) { let d = 1e18, best = null; for (const p of l.herds) { if (p === h || !this.taste(s, SPECIES[p.s])) continue; const e = (p.x - h.x) ** 2 + (p.z - h.z) ** 2; if (e < d) { d = e; best = p; } } if (best && l.suits(s, L.cellOf(best.x, best.z)) && r.next() < 0.7 && (s.fang > 5 || l.towns.every((t) => (t.x - best.x) ** 2 + (t.z - best.z) ** 2 > 7000))) { const dx = h.x - best.x, dz = h.z - best.z, e = Math.hypot(dx, dz) || 1, D = gapOf(s, SPECIES[best.s]) * 0.9, X = best.x + dx / e * D, Z = best.z + dz / e * D; if (e > D + 8 && l.suits(s, L.cellOf(X, Z)) && l.fits(s, X, Z) && crowded(l.w, s, X, Z, l.herds, h) < 0.3) return [X, Z]; } goal = best; }
    /* a pack stays within scent of its prey, and does not lie down among it */ const pool = s.scav ? this.dead : s.browse ? this.leaf : this.green, foes = hunts ? [] : l.herds.filter((p) => p !== h && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 2.5e5 && this.taste(SPECIES[p.s], s) > 0); const homes = s.realm === 'land' ? l.towns.filter((t) => (t.x - h.x) ** 2 + (t.z - h.z) ** 2 < 2.5e5) : []; /* only those who live near enough to matter for any of these places */ const mates = l.herds.filter((p) => p !== h && SPECIES[p.s].realm === s.realm && Math.abs(l.w.way(p.x, h.x)) < 560 && Math.abs(l.w.way(p.z, h.z)) < 560), full = crowded(l.w, s, h.x, h.z, mates); let best = null, m = -1e9; for (let i = 0; i < (full > 0.12 ? 16 : 8); i++) { const a = r.next() * 6.283, d = r.range(30, 90) * (1 + r.next() * 2 * Math.max(1 - f, full)) + L.cell * 1.2, X = clamp(h.x + Math.cos(a) * d, -edge, edge), Z = clamp(h.z + Math.sin(a) * d, -edge, edge), c = L.cellOf(X, Z); if (!l.suits(s, c) || homes.some((t) => { const e = Math.hypot(t.x - X, t.z - Z); return e < 80 && e < Math.hypot(t.x - h.x, t.z - h.z) + 10; })) continue; let v = pool[c] * (hunts ? 0.2 : 1.6 - f) + r.next() * 0.3 * f; if (goal) v -= Math.hypot(goal.x - X, goal.z - Z) * 0.01; for (const p of foes) { const e = Math.hypot(p.x - X, p.z - Z); if (e < 110) v -= 0.5 * (1 - e / 110); } v -= 3 * crowded(l.w, s, X, Z, mates); if (v > m && l.fits(s, X, Z)) { m = v; best = [X, Z]; } } return best;
  }
  // Now and then a herd that lives apart from its kin becomes something of its own.
  _branch() {
    const l = this.l, r = l.rng; if (!l.natives.some((q) => q.f.order)) return; const alive = new Set(l.herds.map((h) => h.s)), n = l.natives.filter((q) => q.f.order && alive.has(q.f.id)).length, want = l.kinds + 5; if (r.next() > (n < want ? 0.028 + 0.05 * clamp(1 - n / l.kinds, 0, 1) : 0.004)) return;
    const l1 = l.herds.filter((h) => { const s = SPECIES[h.s]; return s.order && h.n >= Math.min(2, s.group * 0.6) && l.herds.some((q) => q !== h && q.s === h.s); }); if (!l1.length) return; const h = l1[r.int(l1.length)], s = SPECIES[h.s], bio = l.land.bio[l.land.cellOf(h.x, h.z)], place = s.realm === 'sea' ? s.home[0] : s.home.includes(bio) ? bio : s.home[r.int(s.home.length)], q = descend(s, { seed: hashInt(l.w.m.seed, Math.round(l.year * 12), h.id), home: place, lands: l.shares(), strange: l.w.m.params.strange || 0, id: `${l.tag}-${l.next}`, taken: new Set(l.natives.map((e) => e.f.name)) });
    if (!l.suits(q.f, l.land.cellOf(h.x, h.z)) || !l.fits(q.f, h.x, h.z)) return; q.born = Math.floor(l.year); l.natives.push(q); enroll([q]); h.s = q.f.id; h.n = clamp(h.n, 2, q.f.group * 1.5); const where = s.realm === 'land' ? ` of the ${BIOMES[bio].name.toLowerCase()}` : ''; l.tell('kind', `The ${s.plural}${where} have changed so much that they are a kind of their own: ${q.f.plural}.`, h.x, h.z, true);
  }
  // Rounded, so that a saved world and the one still running go on alike.
  serialize() { const pack = (a, k) => { const u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) { u[i] = Math.min(255, Math.round(a[i] * k)); a[i] = u[i] / k; } let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s); }; return [pack(this.green, 200), pack(this.leaf, 200), pack(this.dead, 4)]; }
  restore(d) { if (!Array.isArray(d) || d.length !== 3) return; [this.green, this.leaf, this.dead].forEach((a, j) => { let s; try { s = atob(d[j]); } catch { return; } if (s.length !== a.length) return; const k = j < 2 ? 200 : 4; for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i) / k; }); }
}
