// Ships: what each of them is, and the shape of its decks, so that the model (build/ships.js), the rules (fleets.js) and
// whoever walks on board all speak of the same boards. Metres from the middle of the ship: x across, z towards the bow,
// y above the water.
//   L, W: half its length and half its width, D: how deep it lies. decks: [z from, z to, y] from stern to bow.
//   isles: [x0, z0, x1, z1, y] houses on deck whose roof one can stand on. stairs: [x0, x1, z0, z1, y at z0, y at z1].
//   masts: [z, height above deck]. guns: z of the cannons of each side. turrets: [z, size]. helm, hatch: [x, z].
//   hull: how much it stands, hold: how many crates, crew: [the least, all], v: metres a second, turn: radians a second
import { clamp } from '../core/noise.js';
const both = (l) => l.flatMap(([x0, x1, ...r]) => [[x0, x1, ...r], [-x1, -x0, ...r]]);
export const SHIPS = {
  sloop: { n: 'Sloop', era: 4, use: 'both', sail: 1, form: 0, L: 7.2, W: 2.15, D: 1.1, decks: [[-7.2, -2.9, 2], [-2.9, 7.2, 1.25]], stairs: both([[0.5, 1.25, -2.9, -1.7, 2, 1.25]]), masts: [[0.9, 11.5]], guns: [-0.9, 2.6], helm: [0, -5], hatch: [0, 2.9], hull: 260, hold: 12, crew: [2, 8], v: 6.4, turn: 0.42, price: 700, note: 'Small, quick and easy to turn. Two can sail it.' },
  brig: { n: 'Brig', era: 4, use: 'both', sail: 1, form: 0, L: 10.6, W: 2.9, D: 1.4, decks: [[-10.6, -4.8, 3], [-4.8, 10.6, 1.75]], stairs: both([[1, 2, -4.8, -3, 3, 1.75]]), masts: [[4.3, 14.5], [-2, 15.5]], guns: [-1, 1.4, 3.2, 5.6], helm: [0, -7.6], hatch: [0, 1.5], hull: 480, hold: 24, crew: [4, 16], v: 5.8, turn: 0.3, price: 1700, note: 'Two masts and a belly for cargo. What most captains sail.' },
  galleon: { n: 'Galleon', era: 4, use: 'both', sail: 1, form: 0, L: 14, W: 3.7, D: 1.7, decks: [[-14, -10, 5], [-10, -5, 3.7], [-5, 8.2, 2.2], [8.2, 14, 3.2]], stairs: both([[1.5, 2.6, -5, -3, 3.7, 2.2], [1.2, 2.2, -10, -8.2, 5, 3.7], [1, 2, 6.8, 8.2, 2.2, 3.2]]), masts: [[6, 16], [-0.6, 19], [-8.2, 12]], guns: [-3.8, -2.2, 1, 2.7, 4.4, 5.6, 7.2], helm: [0, -6.4], hatch: [0, 2.8], hull: 820, hold: 40, crew: [8, 28], v: 4.9, turn: 0.2, price: 3900, note: 'A castle that swims. Slow, and nobody likes to come near its broadside.' },
  steamer: { n: 'Steamer', era: 5, use: 'trade', form: 1, L: 9.6, W: 2.5, D: 1.3, decks: [[-9.6, 9.6, 1.72]], isles: [[-1.35, -4.4, 1.35, 2.6, 3.6]], stairs: [[-0.6, 0.6, -6.4, -4.4, 1.72, 3.6]], masts: [[6, 6.5]], guns: [4.2], funnels: [[-0.9, 0.5], [-2.9, 0.5]], helm: [0, 1.9], hatch: [0, 4.6], hull: 560, hold: 32, crew: [3, 12], v: 7.4, turn: 0.26, price: 2900, note: 'It does not ask the wind. It asks for coal.' },
  ironclad: { n: 'Ironclad', era: 5, use: 'war', form: 1, L: 11.6, W: 3, D: 1.5, decks: [[-11.6, 11.6, 1.45]], isles: [[-1.45, -1, 1.45, 2, 3.4]], stairs: [[-0.6, 0.6, -3, -1, 1.45, 3.4]], masts: [[-7.6, 7]], guns: [], turrets: [[6, 1], [-9, 1]], funnels: [[-4.9, 0.72]], helm: [0, 1.3], hatch: [0, 3.4], hull: 1500, hold: 12, crew: [6, 20], v: 6.6, turn: 0.2, price: 5200, note: 'Plates of iron and two turrets. Round shot bounces off it.' },
  trawler: { n: 'Trawler', era: 6, use: 'fish', form: 1, L: 7.8, W: 2.4, D: 1.3, decks: [[-7.8, 7.8, 1.5]], isles: [[-1.35, -5.4, 1.35, -2.6, 3.5]], stairs: [[-0.6, 0.6, -2.6, -0.7, 3.5, 1.5]], masts: [[2.2, 5.5]], guns: [], funnels: [[-4.8, 0.3]], helm: [0, -3.3], hatch: [0, 4], hull: 380, hold: 24, crew: [2, 6], v: 7.6, turn: 0.4, price: 1600, note: 'A winch, a net and a cold store.' },
  freighter: { n: 'Freighter', era: 6, use: 'trade', form: 1, L: 14.5, W: 3.3, D: 1.7, decks: [[-14.5, 14.5, 2.4]], isles: [[-2.2, -11.4, 2.2, -8.2, 5]], stairs: [[1, 2.1, -8.2, -5.7, 5, 2.4]], boxes: [[-1.75, -4.9, 1.75, 7.9, 2.4, 5.2]], masts: [[9.6, 6]], guns: [], funnels: [[-12.4, 0.6]], helm: [0, -9.2], hatch: [0, 8.9], hull: 1200, hold: 64, crew: [3, 10], v: 8.2, turn: 0.16, price: 4800, note: 'Boxes upon boxes. What the whole world buys comes on one of these.' },
  patrol: { n: 'Patrol boat', era: 6, use: 'war', form: 2, L: 8.4, W: 2.1, D: 1, decks: [[-8.4, 8.4, 1.5]], isles: [[-1.2, -2, 1.2, 1.9, 3.4]], stairs: [[-0.6, 0.6, -4, -2, 1.5, 3.4]], masts: [[-0.9, 5.6]], guns: [], turrets: [[4.6, 0.75]], funnels: [], helm: [0, 1.3], hatch: [0, -5.6], hull: 620, hold: 8, crew: [3, 9], v: 12.5, turn: 0.45, price: 4200, note: 'Two engines too many. Nothing on the sea outruns it.' },
  destroyer: { n: 'Destroyer', era: 6, use: 'war', form: 2, L: 18, W: 3.2, D: 1.7, decks: [[-18, 18, 2.3]], isles: [[-1.9, -2, 1.9, 4.6, 4.8]], stairs: [[-0.7, 0.7, -4.6, -2, 2.3, 4.8]], masts: [[-0.6, 11]], guns: [], turrets: [[11.4, 1.15], [7.4, 1.15], [-13.6, 1.15]], funnels: [[-6.2, 0.8], [-9.4, 0.8]], helm: [0, 3.9], hatch: [0, -11.4], hull: 2100, hold: 12, crew: [8, 26], v: 10.5, turn: 0.2, price: 9800, note: 'Three turrets and a name that is read out in parliament.' },
};
export const SHIP_IDS = Object.keys(SHIPS);
// Boats of the fishers, one for each age. Nobody walks about on them.
export const BOATS = ['DUGOUT', 'BOAT', 'BOAT', 'SMACK', 'SMACK', 'SMACK', 'TRAWLER'];
// How wide the hull is along its length: [z / L, share of W]. 0: wood, 1: iron, 2: the slim ones of the navies
const FORMS = [[[-1, 0.62], [-0.86, 0.8], [-0.55, 0.96], [-0.15, 1], [0.3, 1], [0.55, 0.9], [0.75, 0.66], [0.9, 0.34], [1, 0.05]], [[-1, 0.66], [-0.9, 0.86], [-0.6, 1], [-0.1, 1], [0.45, 1], [0.7, 0.72], [0.88, 0.36], [1, 0.05]], [[-1, 0.8], [-0.7, 0.96], [-0.2, 1], [0.2, 0.96], [0.5, 0.78], [0.75, 0.46], [1, 0.04]]];
export const formOf = (S) => FORMS[S.form];
export function halfAt(S, z) { const F = FORMS[S.form], t = clamp(z / S.L, -1, 1); let i = 0; while (i < F.length - 2 && F[i + 1][0] < t) i++; const [a, p] = F[i], [b, q] = F[i + 1]; return S.W * (p + (q - p) * clamp((t - a) / (b - a), 0, 1)); }
export const RAIL = 0.95; // how high the sides stand above the deck
// The deck at z, whatever stands on it.
export const deckAt = (S, z) => { for (const [a, b, y] of S.decks) if (z < b || b === S.decks[S.decks.length - 1][1]) return y; return S.decks[0][2]; };
// The boards under a point, or null over the side.
export function floorAt(S, x, z) {
  if (Math.abs(z) > S.L - 0.25 || Math.abs(x) > halfAt(S, z) - 0.12) return null; for (const [x0, x1, z0, z1, y0, y1] of S.stairs || []) if (x > x0 && x < x1 && z >= z0 && z <= z1) return y0 + (y1 - y0) * (z - z0) / (z1 - z0); for (const [x0, z0, x1, z1, y] of S.isles || []) if (x > x0 && x < x1 && z > z0 && z < z1) return y; return deckAt(S, z);
}
// What stands in the way: [{ x, z, hx, hz, y0, y1 }] and round ones with r instead of hx and hz.
const kept = new WeakMap();
export function solidsOn(S) {
  if (kept.has(S)) return kept.get(S); const o = [], box = (x0, z0, x1, z1, y0, y1) => o.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y0, y1 }), D = S.decks;
  /* the walls where one deck lies higher than the next */ for (let i = 0; i < D.length - 1; i++) { const z = D[i][1], up = D[i][2] > D[i + 1][2], lo = Math.min(D[i][2], D[i + 1][2]), hi = Math.max(D[i][2], D[i + 1][2]), w = halfAt(S, z), S0 = (S.stairs || []).filter((s) => Math.abs(s[2] - z) < 0.01 || Math.abs(s[3] - z) < 0.01).sort((a, b) => a[0] - b[0]); let x = -w; for (const s of [...S0, [w, w]]) { if (s[0] > x + 0.05) box(x, up ? z - 0.3 : z, s[0], up ? z : z + 0.3, lo - 0.1, hi); x = s[1]; } }
  for (const [x0, z0, x1, z1, y] of S.isles || []) box(x0, z0, x1, z1, deckAt(S, (z0 + z1) / 2) - 0.1, y); for (const b of S.boxes || []) box(...b); for (const [z, h] of S.masts) o.push({ x: 0, z, r: S.sail ? 0.3 : 0.15, y0: deckAt(S, z), y1: deckAt(S, z) + h }); for (const [z, r] of S.funnels || []) o.push({ x: 0, z, r: r + 0.06, y0: floorAt(S, 0, z), y1: floorAt(S, 0, z) + 3 }); for (const [z, k] of S.turrets || []) o.push({ x: 0, z, r: 1.25 * k, y0: deckAt(S, z), y1: deckAt(S, z) + 1.5 * k }); for (const [x, z] of gunsOf(S)) box(x - 0.42, z - 0.4, x + 0.42, z + 0.4, deckAt(S, z), deckAt(S, z) + 0.75); /* the wheel */ o.push({ x: S.helm[0], z: S.helm[1] + 0.62, r: 0.16, y0: floorAt(S, ...S.helm), y1: floorAt(S, ...S.helm) + 1.2 });
  /* the sides */ for (let i = 0; i < 26; i++) { const a = -S.L + 0.2 + i / 26 * (2 * S.L - 0.5), b = a + (2 * S.L - 0.5) / 26, m = (a + b) / 2, w = halfAt(S, m); for (const e of [1, -1]) o.push({ x: e * w, z: m, hx: 0.12 + Math.abs(halfAt(S, a) - halfAt(S, b)) / 2, hz: (b - a) / 2 + 0.02, y0: 0, y1: deckAt(S, m) + RAIL, side: 1 }); } box(-halfAt(S, -S.L), -S.L - 0.1, halfAt(S, -S.L), -S.L + 0.25, 0, deckAt(S, -S.L) + RAIL); kept.set(S, o); return o;
}
// The cannons of both sides: [x, z, side]
export const gunsOf = (S) => S.guns.flatMap((z) => [1, -1].map((e) => [e * (halfAt(S, z) - 0.72), z, e]));
// How much iron it throws: cannons of one side, and a turret counts for more.
export const broadside = (S) => S.guns.length * 30 * (S.era > 4 ? 1.6 : 1) + (S.turrets || []).reduce((a, [, k]) => a + k * k * (S.era > 5 ? 150 : 110), 0);
// Where the crew stands: [x, z, looks towards, doing]. The first ones matter most.
export function postsOf(S) { const o = [[S.helm[0], S.helm[1], 0, 'helm']]; for (const [z] of S.masts) o.push([0.75, z + 0.3, Math.PI, 'rope']); for (const [x, z, e] of gunsOf(S)) o.push([x - e * 0.95, z, -e * Math.PI / 2, 'gun']); const D = S.decks; o.push([halfAt(S, S.L * 0.62) - 0.7, S.L * 0.62, -0.6, 'watch'], [-(halfAt(S, -S.L * 0.3) - 0.6), -S.L * 0.3, Math.PI / 2, 'watch'], [0.5, D[0][0] + 1.3, Math.PI, 'watch'], [-0.7, S.hatch[1] + 1, 2, 'mop'], [0.9, S.hatch[1] - 1.1, 0.4, 'mop']); const B = solidsOn(S); return o.filter(([x, z]) => { const y = floorAt(S, x, z); return y !== null && B.every((b) => b.side || b.y0 > y + 1.2 || b.y1 < y + 0.3 || (b.r !== undefined ? Math.hypot(b.x - x, b.z - z) > b.r + 0.25 : Math.abs(b.x - x) > b.hx + 0.25 || Math.abs(b.z - z) > b.hz + 0.25)); }); }
// What a shipyard of an age builds.
export const builtIn = (era, use = null) => SHIP_IDS.filter((c) => SHIPS[c].era <= era && SHIPS[c].era >= era - 1 && (!use || SHIPS[c].use === use || SHIPS[c].use === 'both'));
// ---- names
const A = 'Grey Swift Merry Silent Golden Northern Lucky Bold Salt Evening Morning Red Old Little Brave Distant White Iron Wandering Patient'.split(' '), N = 'Gull Star Lark Maid Heron Wind Widow Whale Lantern Promise Fox Daughter Tide Anchor Swallow Crown Hope Seal Bell Errand'.split(' ');
export const shipName = (h, h2, of = null) => (of && h2 < 0.24 ? `${h < 0.5 ? 'Pride' : 'Spirit'} of ${of}` : `${A[Math.floor(h * 0.99999 * A.length)]} ${N[Math.floor(h2 * 0.99999 * N.length)]}`);
