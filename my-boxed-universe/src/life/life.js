// The living world seen from above: peoples, towns, realms, armies, herds and what is told about them.
// Plain data and plain rules, free of the page, so that it can be tested, saved and run ahead for centuries.
// Time is counted in years; a year has 96 hours (four days, one per season).
import { Rng, hashInt } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { ERAS, AGES, AGE_IDS, HOURS_PER_YEAR, LAST, STEAM, MODERN } from './eras.js';
import { planDistrict, planStrip, cleared, PORT, spanOf } from './district.js';
import { railLine } from './rails.js';
import { CULTURES, BANNERS, TRAITS, personName, townName, realmName } from './names.js';
import { B } from '../world/biomes.js';
import { SPECIES, BEASTS, wild, enroll } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { natives, ORDERS } from '../creatures/orders.js';
import { sound } from '../creatures/check.js';
import { buildBody } from '../creatures/body.js';
import { Wilds } from './wilds.js';
import { Web } from './web.js';
import { Land } from './land.js';
import { findPath, pathLength } from './path.js';
import { planTown, flatness } from './layout.js';
import { bridges, wholeLine } from './marks.js';
import { Decks, byRoad } from './decks.js';
import { ringOf } from './ring.js';

const MONTH = 1 / 12, KEEP = 500, ROOMY = [6.5, 6.5, 6.5, 6.5, 6.5, 8, 12]; // people to a house
const alongStrip = (s) => (s ? [-48, -24, 0, 24, 48].map((u) => [s[0] + Math.cos(s[2]) * u, s[1] + Math.sin(s[2]) * u]) : []);
export const AIRPORT = 22; // from the middle of the runway to the terminal
const LIMITS = { small: [10, 26], medium: [15, 40], large: [30, 60], massive: [56, 80], immense: [90, 100], titanic: [130, 120], colossal: [180, 140] }; // towns, herds
const KINDS = { small: 12, medium: 16, large: 20, massive: 24, immense: 28, titanic: 32, colossal: 36 }; // native species at the start
// Is a saved native fit to walk? A damaged one is left out rather than breaking the box.
const CAUSE = { meteor: 'A falling star strikes', lightning: 'Lightning strikes', fire: 'Fire sweeps through', quake: 'The ground shakes under', volcano: 'Burning rock rains on', tornado: 'A whirlwind tears through', wave: 'A great wave drowns', beast: 'Beasts ravage', war: 'War burns', hero: 'A god in a body strikes', heat: 'A burning gaze falls on' };
const pair = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), num = (n) => (n === 1 ? 'One dies' : `${n} die`);

export class Life {
  constructor(world) {
    this.w = world; this.side = world.m.side; this.land = new Land(world); this.rng = new Rng(hashInt(world.m.seed, 4242)); const [t, h] = LIMITS[world.m.params.size] || LIMITS.medium; let hab = 0; for (const f of this.land.fert) if (f > 0.15) hab++;
    this.cap = Math.max(3, Math.round(t * clamp(hab / this.land.fert.length * 1.5, 0.12, 1))); this.herdCap = h; this.minDist = Math.max(96, 0.6 * this.side / Math.sqrt(t)); this.land.enrich(Math.min(this.minDist * 0.5, 420));
    this.year = 0; this.months = 0; this.acc = 0; this.next = 1; this.towns = []; this.realms = []; this.units = []; this.herds = []; this.roads = []; this.rails = []; this.league = null; this.ruins = []; this.log = []; this.rel = {}; this.lost = []; this.age = { id: 'calm', until: 60, hold: false }; this.opt = { peoples: 'none', beasts: 'all', past: 0 }; this.owner = new Int32Array(this.land.fert.length); this.touching = new Set(); this.mapStale = true; this.hear = null; this.fallen = 0; this.natives = []; this.fossils = []; this.kinds = 0; this.tag = `n${(world.m.seed >>> 0).toString(36)}`; this.web = new Web(this); Object.defineProperty(this, 'wilds', { value: new Wilds(this), enumerable: false }); this.decks = new Decks(this);
  }
  id() { return this.next++; }
  town(id) { for (const t of this.towns) if (t.id === id) return t; return null; }
  realm(id) { for (const r of this.realms) if (r.id === id) return r; return null; }
  townsOf(k) { return this.towns.filter((t) => t.k === k); }
  get population() { let s = 0; for (const t of this.towns) s += t.pop; for (const u of this.units) s += u.n; return s; }
  peopleOf(k) { let s = 0; for (const t of this.towns) if (t.k === k) s += t.pop; for (const u of this.units) if (u.k === k) s += u.n; return s; }
  count(species) { let s = 0; for (const h of this.herds) if (h.s === species) s += h.n; return Math.round(s); }
  // k: kind of event. big ones are announced while the player watches.
  tell(k, t, x, z, big = false) { const e = { y: this.year, k, t, x: Math.round(x), z: Math.round(z) }; if (big) e.big = 1; this.log.push(e); if (this.log.length > KEEP) { const i = this.log.findIndex((q) => !q.big); this.log.splice(i >= 0 && i < KEEP * 0.8 ? i : 0, 1); } if (this.hear) this.hear(e); return e; }

  // ---- beginnings
  // epoch: the era the peoples have reached when the box is opened for the first time
  seed({ peoples = 'few', beasts = 'all', epoch = 0 } = {}) {
    this.opt.peoples = peoples; this.opt.beasts = beasts; const own = this.own; if (own && own.dead) { this.opt.peoples = 'none'; if (own.ruins) this._lost(); this._borders(); return; } const r = this.rng, n = peoples === 'none' ? 0 : peoples === 'many' ? clamp(Math.round(this.cap * 0.55), 2, 14) : clamp(Math.round(this.cap * 0.28), 2, 7);
    let gap = this.side / Math.sqrt(n + 1) * 0.8; for (let i = 0; i < n; i++) { let s = null; while (!s && gap > this.minDist * 0.9) { s = this.site(0, 0, 1e9, gap); if (!s) gap *= 0.8; } if (s) this._birth(s[0], s[1], 14 + r.int(10)); } if (epoch > 0) for (const k of this.realms) { const e = Math.min(LAST, epoch); k.era = e; k.tech = ERAS[e].at + r.range(0, 20); for (const t of this.townsOf(k.id)) { t.pop *= 1 + ERAS[e].cap * 1.3; k.name = realmName(k.cul, t.name, e, 1, r); } }
    if (own && own.ruins) this._lost(); this._populate(beasts); this._borders();
  }
  // Which planet of an infinite box this is; nothing in the finite ones.
  get own() { return this.w.m.params.planet || null; }
  // People lived here once. Only their ruins are left, and a line in the chronicle.
  _lost() { const r = this.rng, n = clamp(Math.round(this.cap * 0.5), 2, 7); let gap = this.side / Math.sqrt(n + 1) * 0.7; for (let i = 0; i < n; i++) { let s = null; while (!s && gap > this.minDist * 0.7) { s = this.site(0, 0, 1e9, gap); if (!s) gap *= 0.8; } if (!s) break; const k = this.realms[0] || this._birth(s[0], s[1], 0), t = this.found(s[0], s[1], k, 60 + r.int(120), false); k.era = 2 + r.int(2); this.ensure(t); } const last = this.towns[0], who = this.realms[0]; this.year = -(200 + r.int(900)); for (const t of this.towns.slice()) { const i = this.towns.indexOf(t); this.towns.splice(i, 1); if (t.b) this.ruins.push({ x: t.x, z: t.z, name: t.name, y: this.year, b: t.b.filter((b) => b.t !== 'fire').slice(0, 14).map((b) => [b.x, b.z, b.r]) }); } this.realms = []; this.roads = []; this.rel = {}; this.log = []; this.year = 0; this.mapStale = true; if (last) this.tell('town', `Nobody is left of the ${CULTURES[who.cul].name} who built ${last.name}. Only ruins stand.`, last.x, last.z, true); }
  // How much of the world each biome covers.
  shares() { if (this._shares) return this._shares; const L = this.land, o = {}, n = L.fert.length; for (let i = 0; i < n; i++) { const b = L.wet[i] === 2 ? (L.deep[i] > 1.2 ? B.OCEAN : -1) : L.wet[i] ? -1 : L.bio[i]; if (b >= 0) o[b] = (o[b] || 0) + 1 / n; } return (this._shares = o); }
  // Beasts to start with. Natives come first, then the creatures of Earth's past, in turns.
  _populate(beasts, late = false) {
    const b = BEASTS[beasts] || BEASTS.all, r = this.rng, full = late ? this.herds.length + Math.max(8, Math.round(this.herdCap * 0.35)) : this.herdCap * 0.8 * (this.own ? 0.25 + 0.75 * this.own.life : 1), mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = r.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }; if (b.natives) { this.natives = natives({ seed: hashInt(this.w.m.seed, 909), strange: this.w.m.params.strange || 0, lands: this.shares(), count: Math.max(5, Math.round((KINDS[this.w.m.params.size] || 16) * (this.own ? 0.2 + 0.8 * this.own.life : 1))), tag: this.tag }); this.kinds = this.natives.length; enroll(this.natives); }
    const own = mix(this.natives.map((q) => q.f)), earth = late ? [] : mix(wild(beasts)), put = (s) => { for (let k = 0; k < 70; k++) { const c = r.int(this.land.fert.length); if (!this.suits(s, c)) continue; const [x, z] = this._spot(c); if (!this.fits(s, x, z) || this.towns.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 6400)) continue; this.addHerd(s.id, x, z, Math.max(1, Math.round(s.group * r.range(0.6, 1.2)))); return; } };
    own.sort((p, q) => (p.diet === 'meat') - (q.diet === 'meat')); let left = earth.length ? Math.ceil(full * 0.55) : 1e9; for (let round = 0; round < 12 && own.length + earth.length && this.herds.length < full; round++) { for (const s of own) { if (left <= 0 || this.herds.length >= full) break; if (round && (s.rare || r.next() < 0.4)) continue; put(s); left--; } if (!round) left = Math.min(left, Math.ceil(full * 0.12)); for (const s of earth) { if (this.herds.length >= full) break; if (round && r.next() < 0.4) continue; put(s); } }
  }
  _spot(c) { const [x, z] = this.land.at(c), q = this.land.cell * 0.4, l = this.w.inner - 6; return [clamp(x + this.rng.range(-q, q), -l, l), clamp(z + this.rng.range(-q, q), -l, l)]; }
  suits(s, c) { const L = this.land; return s.realm === 'sea' ? L.wet[c] === 2 && L.deep[c] > (s.deep || 1.2) : s.home.includes(L.bio[c]) && (s.realm === 'air' || (!L.wet[c] && L.slope[c] < 0.9)); }
  fits(s, x, z) { const q = this.w.sample(x, z, 1), d = q.water - q.h; return s.realm === 'sea' ? d > (s.deep || 1.2) : s.realm === 'air' || d < 0; }
  // Best free place for a town within a distance of a point.
  site(x, z, far, gap = this.minDist) {
    const L = this.land; if (L.dirty) L.enrich(L.reach); const best = [], g2 = gap * gap, lim = this.w.inner - 46, taken = [...this.towns, ...this.units.filter((u) => u.kind === 'settlers' && u.goal).map((u) => ({ x: u.goal[0], z: u.goal[1] }))], strips = this.towns.flatMap((t) => (t.far ? alongStrip(t.far.strip).map((s) => [t.x + s[0], t.z + s[1]]) : []));
    for (let i = 0; i < L.fert.length; i++) { if (L.wet[i] || L.rich[i] < 0.12 || L.slope[i] > 0.4) continue; const [X, Z] = L.at(i), d2 = (X - x) ** 2 + (Z - z) ** 2; if (d2 > far * far || Math.abs(X) > lim || Math.abs(Z) > lim || taken.some((t) => (t.x - X) ** 2 + (t.z - Z) ** 2 < g2) || strips.some((s) => (s[0] - X) ** 2 + (s[1] - Z) ** 2 < 8100)) continue; const v = L.rich[i] + L.fresh[i] * 0.14 - L.slope[i] * 0.4 - (far < 1e8 ? Math.sqrt(d2) / far * 0.25 : 0) + ((hashInt(this.w.m.seed, i, this.next) & 255) / 255) * 0.16; if (best.length < 9 || v > best[best.length - 1][0]) { best.push([v, X, Z]); best.sort((a, b) => b[0] - a[0]); if (best.length > 9) best.pop(); } }
    let top = null, s = 0.5; for (const [v, X, Z] of best) for (let k = 0; k < 5; k++) { const q = k ? L.cell * 0.32 : 0, a = k * 1.571, px = X + Math.cos(a) * q, pz = Z + Math.sin(a) * q, f = flatness(this.w, px, pz); if (f > 0.55 && f + v * 0.6 > s) { s = f + v * 0.6; top = [Math.round(px), Math.round(pz)]; } } return top;
  }
  _birth(x, z, n, cul) {
    const L = this.land, c = L.cellOf(x, z), r = this.rng; if (cul === undefined) { const wet = this.w.m.M[this.w.sample(x, z, 1).mi] / 127, t = L.temp[c]; let best = 1e9; CULTURES.forEach((q, i) => { const d = Math.hypot(q.warm - t, (q.wet - wet) * 0.7) + r.next() * 0.35 + this.realms.filter((k) => k.cul === i).length * 0.3; if (d < best) { best = d; cul = i; } }); }
    const used = new Set(this.realms.map((k) => k.color)), free = BANNERS.map((_, i) => i).filter((i) => !used.has(i)), k = { id: this.id(), name: '', cul, color: free.length ? r.pick(free) : r.int(BANNERS.length), sigil: r.int(8), era: 0, tech: r.range(0, 26), capital: 0, born: this.year, rule: null, kings: 0 }; k.rule = this._ruler(cul); this.realms.push(k);
    if (n) { const t = this.found(x, z, k, n, false); k.capital = t.id; k.name = realmName(cul, t.name, 0, 1, r); } else k.name = `${CULTURES[cul].name} wanderers`; return k;
  }
  _ruler(cul, kin) { const r = this.rng, sex = r.next() < 0.5 ? 0 : 1; return { name: personName(cul, r), sex, born: this.year - (kin ? r.range(17, 34) : r.range(22, 42)), trait: r.pick(Object.keys(TRAITS)), since: this.year }; }
  found(x, z, k, n, say = true) {
    const r = this.rng, L = this.land, c = L.cellOf(x, z); let name; for (let i = 0; i < 20; i++) { name = townName(k.cul, r); if (!this.towns.some((t) => t.name === name)) break; }
    const t = { id: this.id(), name, x: Math.round(x), z: Math.round(z), k: k.id, cul: k.cul, born: this.year, pop: n, wealth: 1, faith: 0.3, fear: 0, sick: 0, loyal: 0.85, blessed: 0, sky: 0, seed: hashInt(this.w.m.seed, this.next, 9), v: 1, plan: null, b: null, wall: null }; this.towns.push(t); this.mapStale = true; if (!this.town(k.capital)) k.capital = t.id;
    if (say) this.tell('town', `${CULTURES[k.cul].name} settlers found ${name}${L.fresh[c] ? ' beside fresh water' : ''}.`, x, z); return t;
  }
  // A herd died out. The last of its kind is remembered; natives leave their name among the fossils.
  gone(h) { const i = this.herds.indexOf(h); if (i < 0) return; this.herds.splice(i, 1); if (this.herds.some((q) => q.s === h.s)) return; const s = SPECIES[h.s]; this.tell('beast', `The last ${s.era === 'Native' || s.era === 'Made' ? s.name : s.name.toLowerCase()} of this world is gone.`, h.x, h.z, true); const q = this.natives.find((e) => e.f.id === h.s); if (q) { this.fossils.push({ id: h.s, name: s.name, order: s.order, born: q.born || 0, end: Math.floor(this.year) }); if (this.fossils.length > 60) this.fossils.shift(); const lost = this.natives.filter((e) => !this.herds.some((k) => k.s === e.f.id)); if (lost.length > 10) this.natives.splice(this.natives.indexOf(lost[0]), 1); } }
  // Creatures from the workshop arrive. Each goes where it belongs or, if there is no such place here, wherever it can stand
  // or swim. Returns the herds that found a place.
  welcome(list) {
    const out = []; for (const q of Array.isArray(list) ? list : []) { if (!q || !sound(q) || q.f.era !== 'Made') continue; enroll([{ f: q.f, g: q.g }]); const s = SPECIES[q.f.id], r = this.rng, C = this.land.fert.length, n = clamp(Math.round(q.n) || s.group, 1, 40); let at = null; for (let k = 0; k < 900 && !at; k++) { const c = r.int(C); if (k < 700 && !this.suits(s, c)) continue; const [x, z] = this._spot(c); if (!this.fits(s, x, z) || (k < 500 && this.towns.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 8100))) continue; at = [x, z]; } if (!at) continue; const h = this.addHerd(s.id, at[0], at[1], n); this.tell('beast', `${s.plural} have come into this world. Nobody knows from where.`, h.x, h.z, true); out.push(h); } return out;
  }
  addHerd(s, x, z, n) { const h = { id: this.id(), s, x: Math.round(x), z: Math.round(z), n, tx: x, tz: z, f: 0.8 }; this.herds.push(h); const own = SPECIES[s]; if (own.era === 'Made' || (this.fossils.length && own.order)) { this.fossils = this.fossils.filter((q) => q.id !== s); if (!this.natives.some((q) => q.f.id === s)) this.natives.push({ f: SPECIES[s], g: GENOMES[s] }); } return h; }
  // A new people walks in and looks for a home nearby. Null where nobody can stand.
  tribe(x, z, cul) {
    if (!(Math.abs(x) < this.w.inner - 4 && Math.abs(z) < this.w.inner - 4)) return null; const s = this.w.sample(x, z, 1); if (s.water > s.h) return null; const k = this._birth(x, z, 0, cul), home = this.site(x, z, Math.max(170, this.land.cell * 2.5), Math.min(this.minDist * 0.6, 110)) || [Math.round(x), Math.round(z)];
    this.units.push({ id: this.id(), kind: 'settlers', k: k.id, cul: k.cul, n: 16, from: 0, to: 0, goal: home, x, z, path: findPath(this.land, x, z, home[0], home[1], false) || [x, z, home[0], home[1]], leg: 0, d: 0, state: 'march', t: 0, rt: 0 }); this.tell('realm', `A band of ${CULTURES[k.cul].name} steps out of nowhere, led by ${k.rule.name}.`, x, z, true); return k;
  }

  // ---- time. real: seconds the player waits meanwhile; 0 when nobody is watching.
  advance(dy, real = 0) {
    this.year += dy; const dh = dy * HOURS_PER_YEAR; this._units(dh, real); this._roam(dh, real); this._builds(dh); this.acc += dy; while (this.acc >= MONTH - 1e-9) { this.acc -= MONTH; this._month(); }
  }
  _month() {
    if (this.realms.length > 1 || !this.realms.length) this.sole = 0; else if (!this.sole) this.sole = this.year; const m = ++this.months, A = AGES[this.age.id]; if (this.land.dirty) { this.land.enrich(this.land.reach); this.web.caps(); this._shares = null; } for (const t of this.towns.slice()) this._town(t, A); for (const r of this.realms.slice()) if ((m + r.id) % 12 === 0 && this.realms.includes(r)) this._reign(r, A); this._beasts(m, A);
    if (this.rng.next() < (this.realms.some((k) => k.era >= STEAM) ? 0.05 : 0.02) * Math.min(1, this.towns.length / 8)) this._caravan(); if (m % 12 === 0) { this._turn(); this._mendRoads(); this.mapStale = true; } if (this.mapStale) this._borders(); this._sweep();
  }
  capacity(t) { const L = this.land, c = L.cellOf(t.x, t.z), k = this.realm(t.k), A = AGES[this.age.id], heat = L.temp[c] + A.temp, cold = clamp(1 + (heat + 0.35) * 1.4, 0.35, 1); return (30 + 300 * Math.pow(L.rich[c], 1.15)) * ERAS[k ? k.era : 0].cap * A.crop * cold * (L.fresh[c] ? 1.12 : 0.9) * (1 + clamp(t.sky, -0.4, 0.4)) * (k && k.capital === t.id ? 1.45 : 1) * (t.blessed > this.year ? 1.2 : 1); }
  _town(t, A) {
    const r = this.rng, k = this.realm(t.k), K = this.capacity(t), over = t.pop / K; t.pop += t.pop * (over < 1 ? 0.0052 * (1 - over) * (t.blessed > this.year ? 2 : 1) : -0.012 * Math.min(1.5, over - 1)); t.sky *= 0.9; t.wealth += t.pop * 0.0006 * (1 + k.era);
    if (t.sick > 0) { const d = t.pop * 0.035; t.pop -= d; t.sick--; if (t.sick <= 0) { t.sick = 0; if (t.pop > 90) this.tell('plague', `The sickness leaves ${t.name}.`, t.x, t.z); } else if (r.next() < 0.05) { const o = this.near(t.x, t.z, this.minDist * 2.2).find((q) => q !== t && !q.sick); if (o) this.plague(o, `The sickness travels from ${t.name} to ${o.name}.`); } } else if (r.next() < 0.00012 * t.pop / 100) this.plague(t);
    t.faith += (0.3 - t.faith) * 0.006; t.fear *= 0.985; const cap = this.town(k.capital), far = cap ? Math.hypot(cap.x - t.x, cap.z - t.z) / (this.minDist * 5) : 0, want = clamp(0.95 - far * 0.35 / ERAS[k.era].reach - (over > 1.05 ? 0.2 : 0) + TRAITS[k.rule.trait].loyal * 3 - (t.cul !== k.cul ? 0.14 : 0) - (this.realms.length < 2 ? clamp((this.year - (this.sole || 0) - 25) / 45, 0, 1) * 0.8 : 0), 0, 1); t.loyal += (want - t.loyal) * 0.012;
    if (t.id !== k.capital && t.loyal < 0.42 && r.next() < 0.004) this._revolt(t, k);
    if (over > 0.62 && t.pop > 38 && r.next() < 0.03 * (A === AGES.ice ? 0.6 : 1) && this.towns.length + this.units.filter((u) => u.kind === 'settlers').length < this.cap) this._settle(t, k);
    if (t.pop < 3) this._ruin(t, `${t.name} stands empty.`);
  }
  near(x, z, r) { return this.towns.filter((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < r * r).sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2); }
  plague(t, text) { t.sick = 4 + this.rng.int(7); this.tell('plague', text || `A sickness breaks out in ${t.name}.`, t.x, t.z, t.pop > 60); }
  _settle(t, k) {
    const s = this.site(t.x, t.z, this.minDist * 2.6 * ERAS[k.era].reach + this.minDist * 0.5); if (!s) return; const p = findPath(this.land, t.x, t.z, s[0], s[1], ERAS[k.era].boats); if (!p || pathLength(p) > this.minDist * 7) return; const n = 10 + t.pop * 0.12; t.pop -= n;
    this.units.push({ id: this.id(), kind: 'settlers', k: k.id, cul: t.cul, n, from: t.id, to: 0, goal: s, x: t.x, z: t.z, path: p, leg: 0, d: 0, state: 'march', t: 0, rt: 0 });
  }
  _ruin(t, text) {
    const i = this.towns.indexOf(t); if (i < 0) return; this.towns.splice(i, 1); this.mapStale = true; this.roads = this.roads.filter((q) => q.a !== t.id && q.b !== t.id); this.rails = this.rails.filter((q) => q.a !== t.id && q.b !== t.id); if (t.b) { this.ruins.push({ x: t.x, z: t.z, name: t.name, y: this.year, b: t.b.filter((b) => b.t !== 'fire').slice(0, 14).map((b) => [b.x, b.z, b.r]) }); if (this.ruins.length > 16) this.ruins.shift(); }
    for (const u of this.units) if (u.to === t.id) this._home(u); if (text) this.tell('town', text, t.x, t.z, true); this._crown(this.realm(t.k)); this.fallen++;
  }
  // Moves the seat of a realm that lost it, or ends the realm.
  _crown(k) {
    if (!k || (this.town(k.capital) && this.town(k.capital).k === k.id)) return; const own = this.townsOf(k.id).sort((a, b) => b.pop - a.pop)[0]; if (own) { k.capital = own.id; if (k.name) this.tell('realm', `${own.name} is now the seat of the ${k.name}.`, own.x, own.z); return; } if (this.units.some((u) => u.k === k.id && u.kind === 'settlers')) return;
    this.realms.splice(this.realms.indexOf(k), 1); this.units = this.units.filter((u) => u.k !== k.id); for (const q of Object.keys(this.rel)) if (q.split('|').includes(String(k.id))) delete this.rel[q]; const l = this.log[this.log.length - 1]; this.lost.push({ name: k.name, color: k.color, born: k.born, end: this.year }); if (this.lost.length > 30) this.lost.shift(); this.tell('realm', `The ${k.name} is no more.`, l ? l.x : 0, l ? l.z : 0, true);
  }
  _sweep() { for (const k of this.realms.slice()) this._crown(k); }

  // ---- realms, once a year
  _reign(k, A) {
    const r = this.rng, own = this.townsOf(k.id); if (!own.length) return; const cap = this.town(k.capital) || own[0], R = k.rule, age = this.year - R.born, T = TRAITS[R.trait]; let folk = 0; for (const t of own) folk += t.pop; const friends = this.realms.filter((q) => q !== k && this.touching.has(pair(q.id, k.id))), ahead = friends.some((q) => q.era > k.era);
    k.tech += (0.42 + 0.17 * Math.log(1 + folk / 18)) * T.tech * A.tech * (ahead ? 1.35 : 1); k.tech += this._learn(k); if (k.era < LAST && k.tech >= ERAS[k.era + 1].at) this._advance(k);
    if (r.next() < (age < 40 ? 0.004 : age < 60 ? 0.025 : 0.02 + (age - 58) * 0.012)) { const was = R, kin = r.next() < 0.75; k.rule = this._ruler(k.cul, kin); k.kings++; this.tell('ruler', `${was.name} ${TRAITS[was.trait].name} dies at ${Math.floor(age)}. ${kin ? `${was.sex ? 'Her' : 'His'} ${k.rule.sex ? 'daughter' : 'son'} ` : 'A stranger, '}${k.rule.name}${kin ? '' : ','} rules the ${k.name}.`, cap.x, cap.z); }
    if (own.length >= 6 && k.era >= 2 && !/Empire|High Realm|Republic|Free/.test(k.name)) { k.name = realmName(k.cul, cap.name, k.era, own.length, r); this.tell('realm', `From now on they call it the ${k.name}.`, cap.x, cap.z, true); }
    for (const t of own) { if (k.era >= 1 && !t.road) { t.road = 1; this._road(t); } if (k.era >= STEAM) { this.farOf(t); this._rail(t); this._mingle(t); if (k.era >= MODERN && !t.far.strip && t.pop > 90 && (k.capital === t.id || t.pop > 160) && !(this.sought > this.year) && this._field(t)) this.sought = this.year + 0.4; } }
    for (const q of friends) {
      const e = this._tie(k.id, q.id), W = TRAITS[q.rule.trait]; if (k.id < q.id) { const want = (k.cul === q.cul ? 14 : -10) - (T.war + W.war) * 34 - (A === AGES.ice ? 16 : 0) + (A === AGES.wonder ? 10 : 0) + (this.leagued(k.id, q.id) ? 34 : 0); e.v = clamp(e.v + (want - e.v) * 0.12 + r.range(-11, 11), -100, 100); if (!e.war && e.v > 42 && !e.ally) { e.ally = 1; this.tell('peace', `The ${k.name} and the ${q.name} swear friendship.`, cap.x, cap.z); } if (e.ally && e.v < 5) e.ally = 0; }
      if (e.war) { if (this.year - e.war > 2 && k.id < q.id && r.next() < 0.16 + (this.year - e.war) * 0.03) this.peace(k.id, q.id); else if (!this.units.some((u) => u.kind === 'army' && u.k === k.id)) this._muster(k, q); }
      else if (!e.ally && k.era + own.length > 1 && e.v < -16 && this.strength(k) > this.strength(q) * 0.75 && r.next() < (0.07 + T.war * 0.2) * (this.leagued(k.id, q.id) ? 0.2 : 1)) this.war(k.id, q.id);
    }
  }
  _advance(k) { k.era++; k.tech = Math.max(k.tech, ERAS[k.era].at); const c = this.town(k.capital), n = this.townsOf(k.id).length; if (c) { k.name = realmName(k.cul, c.name, k.era, n, this.rng); this.tell('era', `The people of ${c.name} enter the ${ERAS[k.era].name}. Their realm is now the ${k.name}.`, c.x, c.z, true); } for (const t of this.townsOf(k.id)) { t.v++; if (k.era >= MODERN && t.wall) t.wall = null; } if (k.era >= STEAM) { for (const r of this.roads) Object.defineProperty(r, 'redo', { value: true, enumerable: false, configurable: true, writable: true }); this.roadsNew = true; } }
  // Whoever is linked to the world learns from those ahead.
  _learn(k) { if (k.era < 3) return 0; let top = 0; for (const q of this.realms) if (q !== k && !this.atWar(q.id, k.id) && q.tech > top) top = q.tech; return top > k.tech ? Math.min(6, (top - k.tech) * (k.era >= STEAM ? 0.03 : 0.012)) : 0; }
  // The new part of a town, planned once and kept.
  farOf(t) { if (t.far) return t.far; let room = 122; for (const q of this.towns) if (q !== t) room = Math.min(room, Math.hypot(q.x - t.x, q.z - t.z) * 0.5 - 3); const P = this.planOf(t); t.far = planDistrict(this.w, t, P, room, this.towns.filter((q) => q !== t && Math.hypot(q.x - t.x, q.z - t.z) < 320).map((q) => [q.x - t.x, q.z - t.z, Math.max(q.far ? q.far.far + 5 : 0, Math.hypot(q.x - t.x, q.z - t.z) / 2 + 1)]), this.towns.filter((q) => q !== t && q.far && Math.hypot(q.x - t.x, q.z - t.z) < 460).flatMap((q) => [q.far.rail, q.far.port, ...alongStrip(q.far.strip)].filter(Boolean).map((s) => [q.x + s[0] - t.x, q.z + s[1] - t.z])), this.land); this._makeWay(t); return t.far; }
  // Fields give way to what is built, here and in the towns around.
  _makeWay(t) { for (const q of this.towns) if (Math.hypot(q.x - t.x, q.z - t.z) < 330 && (q.plan || q._plan)) { const O = q.plan || q._plan, n = O.plots.length; O.plots = cleared(O, t.far, t.x - q.x, t.z - q.z); if (O.plots.length !== n) q.v++; } t.v++; }
  // The airfield is laid out when it is wanted, clear of the railways, roads and towns there are by then.
  _field(t) {
    const F = t.far, n = this.rails.length + this.roads.length + 1; if (F.strip || F.sought === n) return false; F.sought = n; const o = [], add = (x, z, r) => { if (Math.hypot(x - t.x, z - t.z) < 460) o.push([x - t.x, z - t.z, r]); }; for (const r of this.rails) { const l = railLine(this, r); if (l) for (const p of l.p) add(p[0], p[2], 9); } for (const r of this.roads) for (let i = 0; i < r.p.length - 2; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], k = Math.ceil(Math.hypot(dx, dz) / 7) || 1; for (let j = 0; j <= k; j++) add(r.p[i] + dx * j / k, r.p[i + 1] + dz * j / k, 6); }
    for (const q of this.towns) { if (q !== t) { let m = 40; const P = this.planOf(q); for (const s of [...P.slots, ...P.big]) m = Math.max(m, Math.hypot(s[0], s[1])); add(q.x, q.z, Math.max(m + 12, q.far ? q.far.far + 8 : 0)); } if (!q.far) continue; if (q.far.port) add(q.x + q.far.port[0], q.z + q.far.port[1], 18); if (q.far.rail) add(q.x + q.far.rail[0], q.z + q.far.rail[1], 42); for (const s of alongStrip(q.far.strip)) add(q.x + s[0], q.z + s[1], 30); } F.strip = planStrip(this.w, t, F, o, this.land); if (F.strip) { this._makeWay(t); this._pave(t); } return true;
  }
  // Roads and railways of later years go around an airfield.
  _pave(t) { const s = t.far && t.far.strip, L = this.land; if (s) for (let u = -64; u <= 64; u += 6) for (let v = -14; v <= 34; v += 8) { const i = L.cellOf(t.x + s[0] + Math.cos(s[2]) * u - Math.sin(s[2]) * v, t.z + s[1] + Math.sin(s[2]) * u + Math.cos(s[2]) * v); L.slope[i] = Math.max(L.slope[i], 2); } }
  // A railway to towns that a road leads to already.
  _rail(t) {
    if (!t.far.rail || this.rails.filter((r) => r.a === t.id || r.b === t.id).length >= 3) return; for (const w of this.roads) { const o = w.a === t.id ? this.town(w.b) : w.b === t.id ? this.town(w.a) : null, k = o && this.realm(o.k); if (!k || k.era < STEAM || this.atWar(o.k, t.k) || this.rails.some((r) => (r.a === t.id && r.b === o.id) || (r.b === t.id && r.a === o.id)) || this.rails.filter((r) => r.a === o.id || r.b === o.id).length >= 3 || !this.farOf(o).rail) continue;
      const p = findPath(this.land, t.x, t.z, o.x, o.z, false); if (!p) continue; const r = { a: t.id, b: o.id, p: p.map((v) => Math.round(v)) }; this.rails.push(r); if (this.towns.some((q) => q.far && q.far.strip)) { const l = railLine(this, r); if (!l || l.p.some((s) => this.towns.some((q) => q.far && alongStrip(q.far.strip).some((e) => Math.hypot(q.x + e[0] - s[0], q.z + e[1] - s[2]) < 20)))) { this.rails.pop(); continue; } } if (!t.line0) { t.line0 = 1; this.tell('town', `The first train runs from ${t.name} to ${o.name}.`, t.x, t.z, true); } return; }
  }
  // People move where trains and ships go. mix: share of a town whose families came from elsewhere.
  _mingle(t) { const links = this.rails.filter((r) => r.a === t.id || r.b === t.id).length + (t.plan && t.plan.dock ? 1 : 0) + (this.league ? 1 : 0), k = this.realm(t.k), top = Math.min(0.42, links * 0.07 * (k.era >= MODERN ? 1.6 : 1)); t.mix = Math.round(((t.mix || 0) + (top - (t.mix || 0)) * 0.06) * 1000) / 1000; }
  strength(k) { return (this.peopleOf(k.id) + 10) * ERAS[k.era].army; }
  _tie(a, b) { const q = pair(a, b); return this.rel[q] || (this.rel[q] = { v: 0, war: 0, ally: 0 }); }
  tie(a, b) { return this.rel[pair(a, b)] || { v: 0, war: 0, ally: 0 }; }
  atWar(a, b) { return a !== b && !!this.tie(a, b).war; }
  enemies(k) { return this.realms.filter((q) => this.atWar(k, q.id)); }
  war(a, b, alone = false) { const A = this.realm(a), B = this.realm(b); if (!A || !B || A === B) return false; const e = this._tie(a, b); if (e.war) return false; e.war = Math.max(this.year, 0.001); e.ally = 0; e.v = Math.min(e.v, -50); const c = this.town(A.capital); if (c) this.tell('war', `${A.rule.name} ${TRAITS[A.rule.trait].name} leads the ${A.name} to war against the ${B.name}.`, c.x, c.z, true); this._muster(A, B); this._muster(B, A); if (alone) return true; /* railways and treaties: friends are drawn in */ let n = 2; if (A.era >= STEAM && B.era >= STEAM) for (const [x, y] of [[A, B], [B, A]]) for (const q of this.realms.slice()) if (q !== x && q !== y && q.era >= STEAM && this.tie(q.id, x.id).ally && !this.tie(q.id, y.id).ally && this.rng.next() < 0.75 && this.war(q.id, y.id, true)) n++; if (n >= 4 && c) this.tell('war', `${n} realms are at war. People call it the war of the whole box.`, c.x, c.z, true); return true; }
  peace(a, b) { const e = this._tie(a, b); if (!e.war) return false; e.war = 0; e.v = Math.max(e.v, -4); const A = this.realm(a), B = this.realm(b), c = A && this.town(A.capital); for (const u of this.units) if (u.kind === 'army' && u.state !== 'home' && (u.k === a || u.k === b)) { const t = this.town(u.to); if (t && (t.k === a || t.k === b)) this._home(u); } if (A && B && c) this.tell('peace', `The ${A.name} and the ${B.name} make peace.`, c.x, c.z, true); return true; }
  inspire(id) { const k = this.realm(id); if (!k || k.era >= LAST) return false; k.tech = ERAS[k.era + 1].at; this._advance(k); return true; }
  _muster(k, q) {
    const own = this.townsOf(k.id), foes = this.townsOf(q.id); let best = null, d = 1e18; for (const a of own) if (a.pop > 18) for (const b of foes) { const v = (a.x - b.x) ** 2 + (a.z - b.z) ** 2; if (v < d) { d = v; best = [a, b]; } } if (!best) return null; const [a, b] = best, p = this.way(a, b, ERAS[k.era].boats); if (!p) return null;
    let n = 0; for (const t of own) { const s = t.pop * (t === a ? 0.24 : 0.09); t.pop -= s; n += s; } const u = { id: this.id(), kind: 'army', k: k.id, cul: k.cul, n, from: a.id, to: b.id, goal: null, x: a.x, z: a.z, path: p, leg: 0, d: 0, state: 'march', t: 0, rt: 0, luck: this.rng.range(0.75, 1.3), era: k.era, name: personName(k.cul, this.rng) }; this.units.push(u); return u;
  }
  _revolt(t, k) { t.loyal = 0.9; const free = this._birth(t.x, t.z, 0, t.cul); free.era = k.era; free.tech = k.tech * 0.95; free.capital = t.id; t.k = free.id; free.name = realmName(t.cul, t.name, free.era, 1, this.rng); this._tie(k.id, free.id).v = -60; this.mapStale = true; this.tell('war', `${t.name} rises against the ${k.name}. ${free.rule.name} ${TRAITS[free.rule.trait].name} leads the revolt.`, t.x, t.z, true); if (this.rng.next() < 0.6) this.war(k.id, free.id); }
  _road(t) { const o = this.near(t.x, t.z, this.minDist * 2.4).filter((q) => q !== t && !this.atWar(q.k, t.k) && !this.roads.some((w) => (w.a === t.id && w.b === q.id) || (w.b === t.id && w.a === q.id))).slice(0, 2); for (const q of o) { const p = findPath(this.land, t.x, t.z, q.x, q.z, false); if (p && pathLength(p) < this.minDist * 3.4) this.roads.push({ a: t.id, b: q.id, p: p.map((v) => Math.round(v)) }); } this.roadsNew = true; }
  // Once a year the modern realms sit down at one table.
  _council() {
    const L = this.league, M = this.realms.filter((k) => k.era >= MODERN); if (!L) { if (M.length < 3 && !(M.length === 2 && this.realms.length === 2)) return; const c = this.town(M[0].capital) || this.townsOf(M[0].id)[0]; if (!c) return; this.league = { name: `League of ${c.name}`, since: this.year, in: M.map((k) => k.id) }; this.tell('peace', `The ${M.length === 2 ? 'two' : M.length} great realms meet in ${c.name} and found the League of ${c.name}. They want to talk before they shoot.`, c.x, c.z, true); return; }
    L.in = L.in.filter((id) => this.realm(id)); if (L.in.length < 2) { this.league = null; return; } for (const k of this.realms) if (k.era >= STEAM && !L.in.includes(k.id) && this.rng.next() < 0.25 && !this.enemies(k.id).length) { L.in.push(k.id); const c = this.town(k.capital); if (c) this.tell('peace', `The ${k.name} joins the ${L.name}.`, c.x, c.z); }
  }
  leagued(a, b) { return !!this.league && this.league.in.includes(a) && this.league.in.includes(b); }
  _turn() { // the mood of the world
    this._council();
    const a = this.age; if (a.hold || this.year < a.until) return; const o = AGE_IDS.filter((q) => q !== a.id && q !== 'calm' && q !== a.last); this.setAge(a.id !== 'calm' && this.rng.next() < 0.45 ? 'calm' : this.rng.pick(o), false);
  }
  setAge(id, hold = false) { if (!AGES[id]) return; const same = this.age.id === id; this.age = { id, last: this.age.id, until: this.year + (id === 'calm' ? 26 : 16) + this.rng.range(0, 24), hold }; if (!same) this.tell('age', `The ${AGES[id].name} begins.`, 0, 0, true); }

  // ---- on the road
  _home(u) { const t = this.town(u.from) || this.townsOf(u.k).sort((a, b) => (a.x - u.x) ** 2 + (a.z - u.z) ** 2 - (b.x - u.x) ** 2 - (b.z - u.z) ** 2)[0]; u.state = 'home'; u.to = t ? t.id : 0; u.goal = null; u.path = t ? findPath(this.land, u.x, u.z, t.x, t.z, true) || [u.x, u.z, t.x, t.z] : [u.x, u.z, u.x, u.z]; u.leg = 0; u.d = 0; u.len = 0; }
  _caravan() { const r = this.rng, a = this.towns.length > 1 && r.pick(this.towns); if (!a || this.units.filter((u) => u.kind === 'caravan').length > 1 + this.towns.length / 6) return; const b = this.near(a.x, a.z, this.minDist * 4).filter((q) => q !== a && !this.atWar(q.k, a.k)).slice(0, 3); if (!b.length) return; const t = r.pick(b), p = this.way(a, t, ERAS[this.realm(a.k).era].boats); if (p) this.units.push({ id: this.id(), kind: 'caravan', k: a.k, cul: a.cul, n: 3, from: a.id, to: t.id, goal: null, x: a.x, z: a.z, path: p, leg: 0, d: 0, state: 'march', t: 0, rt: 0 }); }
  _units(dh, real) {
    for (const u of this.units.slice()) {
      if (u.state === 'siege') { u.t += dh; u.rt += real; if (u.t >= 3 && (!real || u.rt >= 2.5)) this._battle(u); continue; }
      const p = u.path; if (!u.len) u.len = pathLength(p) || 1; const E = this.realm(u.k), fast = E && E.era >= MODERN ? 2.6 : E && E.era >= STEAM ? 1.6 : 1; let go = Math.min((u.kind === 'army' ? 74 : 68) * fast * dh, real ? Math.max(u.len / 5, 1.6) * real : 1e9);
      while (go > 0 && u.leg < p.length / 2 - 1) { const i = u.leg * 2, l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1e-6; if (u.d + go < l) { u.d += go; go = 0; } else { go -= l - u.d; u.d = 0; u.leg++; } } const i = u.leg * 2; if (u.leg >= p.length / 2 - 1) { u.x = p[p.length - 2]; u.z = p[p.length - 1]; this._arrive(u); } else { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1, f = u.d / l; u.x = p[i] + (p[i + 2] - p[i]) * f; u.z = p[i + 1] + (p[i + 3] - p[i + 1]) * f; }
    }
    // Armies of enemies that meet on the way fight it out.
    const A = this.units.filter((u) => u.kind === 'army' && u.state === 'march'); for (let i = 0; i < A.length; i++) for (let j = 0; j < i; j++) { const a = A[i], b = A[j]; if (a.n > 0 && b.n > 0 && this.atWar(a.k, b.k) && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 900) this._clash(a, b); }
  }
  _drop(u) { const i = this.units.indexOf(u); if (i >= 0) this.units.splice(i, 1); }
  _arrive(u) {
    const t = this.town(u.to), k = this.realm(u.k); if (!k) { this._drop(u); return; }
    if (u.state === 'home') { this._drop(u); if (t && t.k === u.k) t.pop += u.n; return; }
    if (u.kind === 'settlers') { this._drop(u); const [x, z] = u.goal; let s = this.towns.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 9000) || flatness(this.w, x, z) < 0.4 ? this.site(x, z, this.minDist * 1.6, 96) : u.goal; if (!s) { const o = this.near(x, z, 1e9)[0]; if (o) o.pop += u.n; return; } const had = this.townsOf(k.id).length, n = this.found(s[0], s[1], k, u.n); if (!had) { k.capital = n.id; k.name = realmName(k.cul, n.name, k.era, 1, this.rng); } return; }
    if (u.kind === 'caravan') { this._drop(u); const f = this.town(u.from); if (!t || !f) return; t.wealth += 2; f.wealth += 3; const q = this.realm(t.k); if (q !== k) { const e = this._tie(k.id, q.id); e.v = Math.min(100, e.v + 4); const lag = q.tech > k.tech ? k : q; lag.tech += 1.5; } if ((f.sick || t.sick) && this.rng.next() < 0.5) { const o = f.sick ? t : f; if (!o.sick) this.plague(o, `Traders carry the sickness to ${o.name}.`); } return; }
    if (!t || !this.atWar(u.k, t.k)) { const e = this.enemies(u.k)[0], q = e && this.townsOf(e.id).sort((a, b) => (a.x - u.x) ** 2 + (a.z - u.z) ** 2 - (b.x - u.x) ** 2 - (b.z - u.z) ** 2)[0], p = q && findPath(this.land, u.x, u.z, q.x, q.z, ERAS[k.era].boats); if (p) { u.to = q.id; u.path = p; u.leg = 0; u.d = 0; u.len = 0; } else this._home(u); return; }
    u.state = 'siege'; u.t = 0; u.rt = 0; this.tell('battle', `${Math.round(u.n)} of the ${k.name} reach the gates of ${t.name}.`, t.x, t.z, t.pop > 40);
  }
  _clash(a, b) { const A = a.n * ERAS[a.era].army * a.luck, B = b.n * ERAS[b.era].army * b.luck, [w, l] = A >= B ? [a, b] : [b, a], q = Math.min(A, B) / Math.max(A, B), dead = Math.round(l.n * 0.85 + w.n * 0.5 * q); w.n *= 1 - 0.5 * q; l.n = 0; this._drop(l); this.tell('battle', `Two armies meet in the open. ${w.name} of the ${this.realm(w.k).name} holds the field; ${num(dead).toLowerCase()}.`, a.x, a.z, true); if (this.onBattle) this.onBattle(a.x, a.z, dead); }
  _battle(u) {
    const t = this.town(u.to), k = this.realm(u.k); if (!t || !k || !this.atWar(u.k, t.k)) { this._home(u); return; } const q = this.realm(t.k), A = u.n * ERAS[k.era].army * u.luck, D = (t.pop * 0.24 + 4) * ERAS[q.era].army * (1 + (t.wall ? t.wall[1] * 0.4 : 0)) * (0.7 + t.loyal * 0.4) * (t.sick ? 0.6 : 1), win = A > D, dead = Math.round(win ? t.pop * 0.2 + u.n * 0.45 * D / A : u.n * 0.8 + t.pop * 0.1);
    if (!win) { t.pop *= 0.9; this._drop(u); this.tell('battle', `${t.name} holds against the ${k.name}. ${num(dead)}.`, t.x, t.z, true); return; }
    this._drop(u); t.pop = t.pop * 0.8; const cruel = k.rule.trait === 'cruel' && this.rng.next() < 0.5; if (t.b) for (const b of t.b) if (b.t !== 'fire' && this.rng.next() < (cruel ? 0.8 : 0.22)) this._break(t, b); if (cruel || t.pop < 6) { this.tell('war', `${u.name} burns ${t.name} to the ground.`, t.x, t.z, true); this._ruin(t, ''); this._sweep(); return; }
    const first = q.capital === t.id; t.k = k.id; t.loyal = 0.5; t.pop += u.n * (1 - 0.45 * D / A); t.v++; this.mapStale = true; this.tell('war', `${u.name} takes ${t.name} from the ${q.name}. ${num(dead)}.`, t.x, t.z, true); if (first) this._crown(q); const e = this.realm(q.id) && this._tie(k.id, q.id); if (e && this.rng.next() < 0.35) this.peace(k.id, q.id);
  }

  // ---- beasts
  _beasts(m, A) {
    const r = this.rng; this.web.step(m, A.crop, A.beasts);
    if (m % 6 === 0) for (const t of this.towns) { if (t.pop < 15) continue; const h = this.herds.find((q) => SPECIES[q.s].realm === 'land' && (q.x - t.x) ** 2 + (q.z - t.z) ** 2 < (this.minDist * 0.8) ** 2); if (!h) continue; const s = SPECIES[h.s]; if (s.fang > 3 && r.next() < 0.02 * s.fang) { const d = Math.min(t.pop * 0.2, 1 + r.int(2 + s.fang)); t.pop -= d; if (r.next() < 0.3) this.tell('beast', `${s.plural} prowl around ${t.name}. ${num(Math.ceil(d))}.`, t.x, t.z); } else h.n -= Math.min(h.n * 0.06, t.pop * 0.003) * clamp(h.n / s.group - 0.35, 0, 1); }
  }
  _roam(dh, real) {
    const r = this.rng, H = this.herds; for (const h of H) { const s = SPECIES[h.s], dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz), v = Math.min(s.walk * (s.realm === 'land' ? 9 : 16) * dh, real ? Math.max(3, this.land.cell * 0.4) * real : 1e9); if (d > 2) { const k = Math.min(1, v / d), x = h.x + dx * k, z = h.z + dz * k; if (this.suits(s, this.land.cellOf(x, z)) || !this.suits(s, this.land.cellOf(h.x, h.z))) { h.x = x; h.z = z; continue; } } if (r.next() > dh * 0.5) continue; const q = this.web.wish(h, s); if (q) { h.tx = q[0]; h.tz = q[1]; } }
  }

  // ---- buildings of the towns the player has come close to
  // Bridges of a road.
  spansOf(r) { if (!r.spans) Object.defineProperty(r, 'spans', { value: bridges(this, r), enumerable: false, configurable: true, writable: true }); return r.spans; }
  lineOf(r) { return wholeLine(this, r); }
  // From town to town: by road where one leads there without too long a detour, else across country.
  way(a, b, boats) { const p = findPath(this.land, a.x, a.z, b.x, b.z, boats), q = byRoad(this, a, b); return q && (!p || pathLength(q) < pathLength(p) * 1.8 + 120) ? q : p; }
  // The plan of a town, whether or not anybody has looked at it yet.
  planOf(t) { if (t.plan || t._plan) return t.plan || t._plan; Object.defineProperty(t, '_plan', { value: planTown(this.w, t.x, t.z, t.seed), enumerable: false, configurable: true, writable: true }); for (const q of this.towns) if (q.far && Math.hypot(q.x - t.x, q.z - t.z) < 330) t._plan.plots = cleared(t._plan, q.far, q.x - t.x, q.z - t.z); return t._plan; }
  ensure(t) { if (t.b) return t; t.plan = this.planOf(t); t.b = []; const e = this.realm(t.k).era; for (let i = 0; i < 190; i++) { const w = this._want(t); if (!w) break; t.b.push({ ...w, p: 1, l: e }); } this._ring(t); t.v++; return t; }
  _want(t) { // the next thing to build, or null
    const k = this.realm(t.k), e = k.era, has = (q) => t.b.some((b) => b.t === q && b.p >= 0), homes = t.b.filter((b) => b.t === 'home' && b.p >= 0 && b.own === undefined).length, P = t.plan, F = e >= STEAM ? this.farOf(t) : t.far || null, many = (q) => t.b.reduce((n, b) => n + (b.t === q && b.p >= 0 ? 1 : 0), 0), at = (q, s, i) => ({ t: q, s: i, x: t.x + s[0], z: t.z + s[1], r: s[2] }), used = new Set(t.b.map((b) => b.s)), lot = (q) => { const i = F ? F.lots.findIndex((_, j) => !used.has(-20 - j)) : -1; return i < 0 ? null : at(q, F.lots[i], -20 - i); }, big = (q) => { const i = P.big.findIndex((_, j) => !used.has(-2 - j)); return i < 0 ? lot(q) : at(q, P.big[i], -2 - i); }, small = (q) => { const i = P.slots.findIndex((_, j) => !used.has(j)); if (i >= 0) return at(q, P.slots[i], i); const k = F ? F.slots.findIndex((_, j) => !used.has(100 + j)) : -1; return k < 0 ? null : at(q, F.slots[k], 100 + k); };
    if (!has('fire')) return at('fire', [0, 0, 0], -1); if (homes < 2) return small('home'); if (F && F.rail && !has('station') && this.rails.some((r) => r.a === t.id || r.b === t.id)) return at('station', F.rail, -60); if (homes < Math.min(P.slots.length + (F ? F.slots.length : 0) - 7, Math.ceil(t.pop / ROOMY[e]))) return small('home');
    const list = [[t.pop > 26, 'shrine', big], [t.pop > 40 && e >= 1, 'store', small], [t.pop > 46 && e >= 1, 'well', small], [k.capital === t.id && t.pop > 50 && e >= 2, 'keep', big], [t.pop > 60 && e >= 1, 'market', small], [t.pop > 70 && e >= 2, 'forge', small], [t.pop > 95 && e >= 3, 'mill', small], [t.pop > 120 && e >= 2, 'hall', big], [t.pop > 80 && t.faith > 0.55, 'idol', small]]; for (const [ok, q, f] of list) if (ok && !has(q)) { const b = f(q); if (b) return b; } if (e >= STEAM) for (const [n, q] of [[t.pop > 80 ? 1 : 0, 'factory'], [t.pop > 120 ? 1 : 0, 'school'], [e >= MODERN && t.pop > 110 ? 1 : 0, 'office'], [e >= MODERN && t.pop > 150 ? 1 : 0, 'hospital'], [e >= MODERN && t.pop > 200 ? 1 : 0, 'power'], [e >= MODERN ? Math.min(6, Math.floor(t.pop / 120)) : 0, 'office'], [Math.min(3, Math.floor(t.pop / 230)), 'factory']]) if (many(q) < n) { const b = lot(q) || big(q); if (b) return b; } if (e >= MODERN && F && F.strip && !has('airport') && t.pop > 90 && (k.capital === t.id || t.pop > 160)) { const [x, z, r] = F.strip; return at('airport', [x - Math.sin(r) * AIRPORT, z + Math.cos(r) * AIRPORT, r], -61); } if (t.pop > 24 && e >= 1 && P.dock && !t.b.some((b) => b.s === -9 && b.p >= 0)) return at('dock', P.dock, -9); if (t.pop > 60 && e >= STEAM && F && F.port && !t.b.some((b) => b.s === PORT && b.p >= 0)) return at('dock', F.port, PORT); return null;
  }
  _ring(t) { const e = this.realm(t.k).era; if (e >= STEAM) return; /* towns with factories have outgrown walls; an old one stays until the modern age */ const l = e >= 3 && t.pop > 120 ? 2 : e >= 2 && t.pop > 75 ? 1 : 0; if (!l) { if (t.wall && t.pop < 50) { t.wall = null; t.v++; } return; } let far = 0; for (const b of t.b) if (b.t !== 'dock') far = Math.max(far, Math.hypot(b.x - t.x, b.z - t.z)); const r = Math.ceil((far + 9) / 6) * 6; if (!t.wall || t.wall[1] < l || t.wall[0] < r - 6) { t.wall = [r, l]; t.v++; } }
  fields(t) { const k = this.realm(t.k); return t.plan ? Math.min(t.plan.plots.length, Math.ceil(t.pop * (k && k.era ? 0.07 : 0.03))) : 0; }
  _builds(dh) {
    for (const t of this.towns) {
      if (!t.b) continue; if (t.gaps && t.gaps.length && !(this.year - t.gaps[0][3] < 0.3)) { t.gaps.shift(); t.v++; } let busy = 0; const e = this.realm(t.k).era, crews = 1 + Math.floor(t.pop / 60); for (const b of t.b) if (b.own === 0 && b.p >= 0) continue; /* land that somebody bought and has not built on */ else if (b.p >= 0 && b.p < 1) { if (b.own === undefined) busy++; b.p = Math.min(1, b.p + dh / (b.t === 'home' ? 2.4 : 5) * (t.blessed > this.year ? 2 : 1)); if (b.p >= 1) { b.l = b.own || e; t.v++; } } else if (b.p < 0) { b.p -= dh * 0.02; if (b.p < -1.5) { t.b.splice(t.b.indexOf(b), 1); t.v++; } }
      if (busy < crews) { const w = this._want(t); if (w) { t.b.push({ ...w, p: 0.01, l: e }); t.v++; } else { for (const b of t.b) if (b.t === 'fire' && b.l < e) { b.l = e; t.v++; } const old = t.b.find((b) => b.p >= 1 && b.l < e && b.t !== 'fire' && b.own === undefined); if (old && dh > 0) { old.p = 0.3; t.v++; } const homes = t.b.filter((b) => b.t === 'home' && b.p >= 1 && b.own === undefined); if (homes.length > Math.ceil(t.pop / ROOMY[e]) + 3) this._break(t, homes[homes.length - 1]); } this._ring(t); }
    }
  }
  // A piece of wall comes down. It is mended after a season.
  breach(x, z, r) { let n = 0; for (const t of this.towns) { if (!t.wall || Math.hypot(t.x - x, t.z - z) > t.wall[0] + r + 12) continue; const W = ringOf(this, t); if (!W || !W.solids.some((q) => Math.hypot(q.x - x, q.z - z) < r)) continue; t.gaps = [...(Array.isArray(t.gaps) ? t.gaps : []), [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(r * 10) / 10, Math.round(this.year * 1000) / 1000]].slice(-24); t.v++; n++; } return n; }
  _break(t, b) { b.p = -0.5; t.v++; if (this.onBreak) this.onBreak(b, t); }
  // The ground under a road was changed. Within the year it finds its way again, with bridges where they are needed.
  _worn(r) { Object.defineProperty(r, 'worn', { value: true, enumerable: false, configurable: true, writable: true }); }
  _mendRoads() { for (const r of this.roads) if (r.worn) { r.worn = false; r.line = r.spans = r.br = undefined; for (const k of ['fresh', 'redo']) Object.defineProperty(r, k, { value: true, enumerable: false, configurable: true, writable: true }); this.roadsNew = true; } }
  // Rebuilds plans after the land under a town was changed; houses left hanging or drowned are lost.
  shaken(x0, z0, x1, z1, read = false) {
    if (!read) { this.land.refresh(x0, z0, x1, z1); for (const t of this.towns) this._pave(t); } let lost = 0; for (const r of this.roads) for (let i = 0; i < r.p.length - 2; i += 2) if (Math.min(r.p[i], r.p[i + 2]) < x1 + 8 && Math.max(r.p[i], r.p[i + 2]) > x0 - 8 && Math.min(r.p[i + 1], r.p[i + 3]) < z1 + 8 && Math.max(r.p[i + 1], r.p[i + 3]) > z0 - 8) { this._worn(r); break; } for (const t of this.towns.slice()) { const far = Math.max(90, spanOf(t)); if (t.x < x0 - far || t.x > x1 + far || t.z < z0 - far || t.z > z1 + far) continue; const s = this.w.sample(t.x, t.z, 1); if (t._plan) t._plan = null; for (const r of this.roads) if (r.a === t.id || r.b === t.id) this._worn(r); if (t.b) { for (const b of t.b) if (b.p >= 0 && b.t !== 'dock' && b.t !== 'fire') { const q = this.w.sample(b.x, b.z, 1); if (q.water > q.h + 0.2 || q.h < q.h0 - 1) { this._break(t, b); lost++; } } t.plan = planTown(this.w, t.x, t.z, t.seed); if (t.far) t.plan.plots = cleared(t.plan, t.far); t.v++; } for (const r of this.rails) if (r.a === t.id || r.b === t.id) r.line = undefined; if (s.water > s.h + 0.5) { this.tell('wrath', `The waters close over ${t.name}.`, t.x, t.z, true); t.pop *= 0.2; const n = this.near(t.x, t.z, this.minDist * 3).find((q) => q !== t); if (n) n.pop += t.pop; this._ruin(t, ''); this._sweep(); lost++; } } return lost;
  }

  // ---- the hand of the god
  // Everything breakable inside a circle. power 0..1, fading towards the rim.
  strike(x, z, r, { power = 1, cause = 'meteor', people = 1, quiet = false } = {}) {
    const out = { dead: 0, beasts: 0, houses: 0, towns: [] }, R = this.rng; if (power >= 0.45) this.breach(x, z, r * 0.9 + 1); for (const t of this.towns.slice()) {
      const d = Math.hypot(t.x - x, t.z - z); if (d > r + Math.max(95, spanOf(t))) continue; this.ensure(t); let hit = 0, homes = 0; for (const b of t.b) { if (b.p < 0) continue; const home = b.t === 'home'; if (home) homes++; const e = Math.hypot(b.x - x, b.z - z); if (b.t !== 'fire' && e < r && R.next() < power * (1.1 - 0.6 * e / r)) { this._break(t, b); out.houses++; if (home) hit++; } } const share = clamp((homes ? hit / homes : 0) * 0.8 + (d < r ? 0.12 * power * (1 - d / r) : 0), 0, 0.95) * people; if (!hit && !share) continue; const dead = Math.min(t.pop, Math.max(share > 0 ? 1 : 0, Math.round(t.pop * share))); t.pop -= dead; t.fear = Math.min(1, t.fear + 0.25 + share * 0.5); out.dead += dead; out.towns.push(t); if (!quiet) this.tell('wrath', `${CAUSE[cause] || 'Ruin comes to'} ${t.name}. ${dead ? num(dead) : 'Nobody dies'}.`, t.x, t.z, dead > 5); if (t.pop < 5) { this._ruin(t, `Nothing is left of ${t.name}.`); }
    }
    for (const u of this.units.slice()) { const d = Math.hypot(u.x - x, u.z - z); if (d < r) { const dead = Math.min(u.n, Math.ceil(u.n * power * people * (1 - 0.5 * d / r))); u.n -= dead; out.dead += dead; if (u.n < 1.5) this._drop(u); } } for (const h of this.herds.slice()) { const d = Math.hypot(h.x - x, h.z - z); if (d < r) { const dead = Math.min(h.n, h.n * power * (1 - 0.5 * d / r)); h.n -= dead; out.beasts += Math.ceil(dead); if (h.n < 1) this.gone(h); } }
    this._sweep(); return out;
  }
  // One life lost by the avatar's hand: a person of a town, a soldier or a beast.
  lose(a) { if (a.role) return; const t = a.town, u = a.unit, h = a.herd; if (t) { t.pop = Math.max(0, t.pop - 1); t.fear = Math.min(1, t.fear + 0.09); t.faith = Math.max(0, t.faith - 0.06); if (t.pop < 5 && this.towns.includes(t)) { this._ruin(t, `The last people of ${t.name} are gone.`); this._sweep(); } } else if (u) { u.n -= 1; if (u.n < 1.5 && this.units.includes(u)) this._drop(u); } else if (h && h.wild) this.wilds.lose(h); else if (h) { h.n -= 1; if (h.n < 0.8 && this.herds.includes(h)) this.gone(h); } }
  bless(x, z, r) { const l = this.towns.filter((t) => Math.hypot(t.x - x, t.z - z) < r + 40); for (const t of l) { t.sick = 0; t.blessed = this.year + 6; t.faith = Math.min(1, t.faith + 0.3); t.fear *= 0.4; t.loyal = Math.min(1, t.loyal + 0.2); if (!(t.told > this.year - 1)) { t.told = this.year; this.tell('bless', `Warm light falls on ${t.name}. The sick rise and the fields swell.`, t.x, t.z, true); } } for (const h of this.herds) if (Math.hypot(h.x - x, h.z - z) < r) h.n = Math.min(SPECIES[h.s].group * 1.7, h.n * 1.15 + 0.3); return l.length; }
  realmAt(x, z) { const c = this.land.cellOf(x, z), t = this.owner[c] ? this.town(this.owner[c]) : null; return t ? this.realm(t.k) : null; }

  // ---- borders: every cell belongs to the town that reaches it best
  _borders() {
    this.mapStale = false; const L = this.land, R = L.R, best = new Float32Array(R * R).fill(1e9), own = this.owner.fill(0); for (const t of this.towns) { const k = this.realm(t.k); if (!k) continue; const reach = this.minDist * (0.42 + 0.42 * ERAS[k.era].reach) * (0.8 + Math.min(0.5, t.pop / 500)), q = Math.ceil(reach / L.cell), ci = L.cellOf(t.x, t.z), ci0 = ci % R, cj0 = (ci / R) | 0; for (let j = Math.max(0, cj0 - q); j <= Math.min(R - 1, cj0 + q); j++) for (let i = Math.max(0, ci0 - q); i <= Math.min(R - 1, ci0 + q); i++) { const c = j * R + i; if (L.wet[c] === 2) continue; const [x, z] = L.at(c), d = Math.hypot(x - t.x, z - t.z) / reach * (1 + Math.min(1, L.slope[c]) * 0.6); if (d < 1 && d < best[c]) { best[c] = d; own[c] = t.id; } } }
    const of = new Map(this.towns.map((t) => [t.id, t.k])); this.touching.clear(); for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const a = of.get(own[j * R + i]); if (!a) continue; for (const [X, Y] of [[i + 1, j], [i, j + 1], [i + 2, j], [i, j + 2]]) if (X < R && Y < R) { const b = of.get(own[Y * R + X]); if (b && b !== a) this.touching.add(pair(a, b)); } }
    for (let i = 0; i < this.towns.length; i++) for (let j = 0; j < i; j++) { const a = this.towns[i], b = this.towns[j]; if (a.k !== b.k && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < (this.minDist * 1.7) ** 2) this.touching.add(pair(a.k, b.k)); } this.mapV = (this.mapV || 0) + 1;
  }

  // ---- saving
  serialize() { const r = this.rng, { year, months, acc, next, towns, realms, units, herds, roads, rails, league, ruins, log, rel, lost, age, opt, natives, fossils, kinds, sole } = this; return { v: 1, sole, web: this.web.serialize(), natives, fossils, kinds, rng: [r.a, r.b, r.c, r.d], year, months, acc, next, towns, realms, units, herds, roads, rails, league, ruins, log, rel, lost, age, opt }; }
  static parse(world, d) {
    try {
      if (!d || d.v !== 1) return null; for (const k of ['rng', 'towns', 'realms', 'units', 'herds', 'roads', 'ruins', 'log', 'lost']) if (!Array.isArray(d[k])) return null; const c = JSON.parse(JSON.stringify(d)); const had = Array.isArray(c.natives); c.natives = (had ? c.natives : []).filter(sound); c.fossils = Array.isArray(c.fossils) ? c.fossils.filter((q) => q && (ORDERS[q.order] || (q.order === undefined && /^m/.test(q.id))) && typeof q.name === 'string') : []; c.kinds = Number.isFinite(c.kinds) ? c.kinds : c.natives.length; enroll(c.natives); if (had) c.herds = c.herds.filter((h) => h && (SPECIES[h.s] || !/^[nm]/.test(h.s))); const fin = (...v) => v.every((q) => Number.isFinite(q)), ok = fin(c.year, c.months, c.acc, c.next, ...c.rng) && c.rng.length === 4 && c.towns.every((t) => fin(t.id, t.x, t.z, t.pop, t.k) && c.realms.some((r) => r.id === t.k)) && c.realms.every((r) => fin(r.id, r.era, r.tech) && ERAS[r.era] && r.rule && TRAITS[r.rule.trait] && CULTURES[r.cul] && BANNERS[r.color]) && c.herds.every((h) => SPECIES[h.s] && fin(h.x, h.z, h.n)) && c.units.every((u) => Array.isArray(u.path) && fin(u.x, u.z, u.n)) && c.age && AGES[c.age.id]; if (!ok) return null; c.rails = (Array.isArray(c.rails) ? c.rails : []).filter((r) => r && Array.isArray(r.p) && r.p.length >= 4 && r.p.every((v) => Number.isFinite(v)) && c.towns.some((t) => t.id === r.a) && c.towns.some((t) => t.id === r.b)); if (!c.league || !Array.isArray(c.league.in)) c.league = null;
      const l = new Life(world); [l.rng.a, l.rng.b, l.rng.c, l.rng.d] = c.rng; for (const k of ['year', 'months', 'acc', 'next', 'towns', 'realms', 'units', 'herds', 'roads', 'rails', 'league', 'ruins', 'log', 'rel', 'lost', 'age', 'opt', 'natives', 'fossils', 'kinds']) if (c[k] !== undefined) l[k] = c[k]; for (const t of l.towns) l._pave(t); l.sole = Number.isFinite(c.sole) ? c.sole : 0; l.web.restore(c.web); if (!had && (BEASTS[l.opt.beasts] || BEASTS.all).natives) { l._populate(l.opt.beasts, true); l.came = true; } l._borders(); return l;
    } catch (e) { return null; }
  }
}
