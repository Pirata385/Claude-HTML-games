// Save and load. The planet is regenerated from its seed, then every field that changes over time
// (climate, chemistry, terrain scars, life) is restored from the snapshot.
(function (root) {
  const PR = root.PR = root.PR || {};
  const KEY = 'primordia-save-v2'; // v2: new body genome and climate (v1 saves are not compatible)
  const FIELDS = ['height', 'vent', 'volcano', 'T', 'ice', 'precip', 'cloud', 'veg', 'waterAct', 'light', 'uv'];
  const SCALARS = ['age', 'time', 'ticks', 'fineUntil', 'dustTau', 'aerosol', 'orbitalForcing', 'uvBurst', 'meanT', 'volcanism', 'glacialUntil',
    'anoxia', 'anoxiaUntil', 'prebiotic', '_lastHist', 'kerogen', 'volatile'];

  function b64(arr) {
    const u8 = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    const s = atob(str), u8 = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
    return new Float32Array(u8.buffer);
  }

  function serialize(world) {
    const snap = { v: 2, seed: world.seed, planetAu: world.planet.au, fields: {}, aq: {}, scalars: {}, atm: { ...world.atm } };
    for (const f of FIELDS) snap.fields[f] = b64(world[f]);
    for (const s in world.aq) snap.aq[s] = b64(world.aq[s]);
    for (const k of SCALARS) snap.scalars[k] = world[k];
    snap.log = world.log.slice(-120); snap.history = world.history.slice(-800); snap.events = world.events.slice(-40);
    snap.firstLife = world.firstLife; snap.trap = world.trap || null; snap.rng = world.rng.state();
    if (world.extraEl) { snap.extraEl = {}; for (const s in world.extraEl) snap.extraEl[s] = b64(world.extraEl[s]); }
    const L = world.life;
    if (L) {
      const genomes = new Map();
      for (const d of L.demes) genomes.set(d.g.id, d.g);
      for (const sp of L.species.values()) genomes.set('f' + sp.id, sp.founder);
      snap.life = {
        genomes: [...genomes.entries()], nextGenome: PR.genome.nextId,
        demes: L.demes.map((d) => ({ id: d.id, g: d.g.id, sp: d.sp, cell: d.cell, B: d.B, age: d.age })),
        species: [...L.species.values()].map((s) => ({ ...s, founder: 'f' + s.id })),
        nextDeme: L.nextDeme, nextSpecies: L.nextSpecies, extinctions: L.extinctions, favorite: L.favorite, dead: L.dead || false, done: L.done || {},
      };
    }
    return snap;
  }

  function restore(snap) {
    const world = PR.world.create(snap.seed);
    world.planet.au = snap.planetAu; world._Q = null;
    for (const f of FIELDS) if (snap.fields[f]) world[f].set(unb64(snap.fields[f]));
    for (const s in snap.aq) if (world.aq[s]) world.aq[s].set(unb64(snap.aq[s]));
    Object.assign(world, snap.scalars);
    world.atm = snap.atm;
    world.log = snap.log || []; world.history = snap.history || []; world.events = snap.events || [];
    world.firstLife = snap.firstLife; world.trap = snap.trap; world.rng.setState(snap.rng);
    if (snap.extraEl) { world.extraEl = {}; for (const s in snap.extraEl) world.extraEl[s] = unb64(snap.extraEl[s]); }
    PR.geochem.refreshCatalysts(world);
    if (snap.life) {
      const L = PR.life.init(world), G = new Map(snap.life.genomes);
      for (const sp of snap.life.species) { sp.founder = G.get(sp.founder); L.species.set(sp.id, sp); }
      for (const d of snap.life.demes) {
        const g = G.get(d.g);
        L.demes.push({ ...d, g, ph: PR.genome.express(g), x: d.cell % world.W + 0.5, y: ((d.cell / world.W) | 0) + 0.5 });
      }
      Object.assign(L, { nextDeme: snap.life.nextDeme, nextSpecies: snap.life.nextSpecies, extinctions: snap.life.extinctions, favorite: snap.life.favorite, dead: snap.life.dead, done: snap.life.done || {} });
      PR.genome.setNextId(snap.life.nextGenome);
      world.life = L;
      PR.life.update(world, 1); // rebuild derived tallies
    }
    return world;
  }

  // Saves are gzip-compressed (an evolved world holds thousands of genomes: ~6 MB of JSON, ~1.5 MB
  // compressed) and stored as base64; genome numbers are rounded to 6 significant digits.
  const round = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(6) : v);
  function toB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function fromB64(str) { const s = atob(str), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); return u8; }
  async function pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
  async function encode(world) {
    const snap = serialize(world);
    if (snap.life) snap.life.genomes = JSON.parse(JSON.stringify(snap.life.genomes, round));
    const json = JSON.stringify(snap);
    if (typeof CompressionStream === 'undefined') return json;
    return 'gz:' + toB64(await pipe(new TextEncoder().encode(json), new CompressionStream('gzip')));
  }
  async function decode(str) {
    if (!str.startsWith('gz:')) return JSON.parse(str);
    return JSON.parse(new TextDecoder().decode(await pipe(fromB64(str.slice(3)), new DecompressionStream('gzip'))));
  }
  async function save(world) {
    try { localStorage.setItem(KEY, await encode(world)); return true; } catch (e) { console.warn(e); return false; }
  }
  async function load() {
    const s = localStorage.getItem(KEY);
    if (!s) return null;
    try { return restore(await decode(s)); } catch (e) { console.warn(e); return null; }
  }
  function hasSave() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }

  PR.save = { serialize, restore, save, load, hasSave, encode, decode };
})(typeof window !== 'undefined' ? window : globalThis);
