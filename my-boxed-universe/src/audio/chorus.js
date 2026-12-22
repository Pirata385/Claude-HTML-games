// What nature lets one hear in a place, from numbers alone: who sings, whether the air moves, whether water drips.
// airless: nothing carries a sound, barren: nothing lives here
// roof: rock or a hall overhead, deep: under rock or water, sunk: head under water, sea: share of open sea all around
const c01 = (v) => Math.max(0, Math.min(1, v || 0));
export function chorus(e) {
  if (e.airless) return { birds: 0, crickets: 0, air: 0, drips: 0 };
  const roof = Math.max(c01(e.roof), c01(e.deep)), open = roof > 0.4 ? 0 : 1 - roof / 0.4, land = c01(1 - (e.sea || 0) / 0.6), green = (e.green || 0) > 0.2 ? Math.min(1, e.green) : 0, dry = (e.rain || 0) > 0.3 || e.barren ? 0 : 1, k = open * land * green * dry; return { birds: e.day > 0.35 ? k : 0, crickets: e.day < 0.1 && (e.cold || 0) < 0.5 ? k : 0, air: 1 - 0.92 * roof, drips: c01(e.roof) > 0.7 && !((e.sunk || 0) > 0.3) ? c01(e.roof) : 0 };
}
