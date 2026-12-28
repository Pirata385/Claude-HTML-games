// Machines of war that somebody can sit in and steer: armoured cars, tanks and rocket launchers, one of each for the age of
// steam and one for the modern age. Numbers and words only, and the sums for where a turret is; what they do is in war.js,
// how they look in build/warfare.js. Lengths in metres, +z is ahead, as in the shapes.
//   craft: what the hero in it needs to know (hero/wheels.js), hull: how much it stands, plate: share of a blow the steel keeps out
//   pivot: where the turret turns, gun: where the barrel tips up, seen from there, out: from there to the muzzle, turn: radians a second,
//   low, high: how far the barrel goes down and up. main, side: what the two buttons do:
//   gun: { dmg, rate, spread, far }, shell: { dmg, blast, rate, v }, rockets: { dmg, blast, n, gap, load, v, g }
const MG = { k: 'gun', ammo: 'bullet' }, SHELL = { k: 'shell', ammo: 'round' }, ROCKETS = { k: 'rockets', ammo: 'rocket' };
export const MACHINES = {
  scout1: { n: 'Armoured car', v: 1400, era: 5, model: 'SCOUT1', craft: { top: 17, long: 2.45, wide: 0.95, arm: 4.8, eye: 2.75, high: 2.6 }, hull: 420, plate: 0.5, turn: 3, low: -0.2, high: 0.75, pivot: [0, 1.72, -0.55], gun: [0, 0.3, 0.42], out: 0.85, main: { ...MG, dmg: 15, rate: 0.13, spread: 0.016, far: 130 }, make: [{ iron: 14, steel: 6, wood: 4 }, 19], t: 'A car that has stopped being polite. Quick on a road, and nothing smaller than a cannon gets through its doors.' },
  tank1: { n: 'Tank', v: 2500, era: 5, model: 'PANZER1', craft: { top: 8.5, long: 2.6, wide: 1.15, arm: 5.4, eye: 2.9, high: 2.4, tracks: 1, heavy: 1 }, hull: 720, plate: 0.62, turn: 1.3, low: -0.18, high: 0.5, pivot: [0, 1.62, 0.1], gun: [0, 0.36, 0.5], out: 1.15, side: { ...MG, dmg: 12, rate: 0.14, spread: 0.02, far: 110, at: [0.34, 0.36, 0.55] }, main: { ...SHELL, dmg: 130, blast: 4, rate: 3.2, v: 85 }, make: [{ iron: 24, steel: 14, wood: 4 }, 22], t: 'It is slow, it is loud, and trees move out of its way.' },
  rocket1: { n: 'Rocket truck', v: 2300, era: 5, model: 'LAUNCH1', craft: { top: 14, long: 3, wide: 1.05, arm: 6, eye: 3.1, high: 2.6 }, hull: 360, plate: 0.4, turn: 1.1, low: 0.05, high: 1, pivot: [0, 1.55, -1.2], gun: [0, 0.35, -0.2], out: 1.7, main: { ...ROCKETS, dmg: 70, blast: 4.4, n: 8, gap: 0.22, load: 9, v: 64, g: 20 }, make: [{ iron: 18, steel: 9, wood: 8 }, 21], t: 'Eight rockets on rails. Nobody has ever asked for a second row of eight.' },
  scout2: { n: 'Armoured scout', v: 2300, era: 6, model: 'SCOUT2', craft: { top: 27, long: 2.9, wide: 1.25, arm: 5.6, eye: 2.95, high: 2.6 }, hull: 600, plate: 0.58, turn: 3.4, low: -0.2, high: 0.8, pivot: [0, 1.78, -0.35], gun: [0, 0.3, 0.6], out: 1.75, main: { ...MG, dmg: 20, rate: 0.12, spread: 0.01, far: 180 }, make: [{ steel: 14, iron: 10, cloth: 4 }, 24], t: 'Four wheels, one long gun, and a heater. The heater is what its crews talk about.' },
  tank2: { n: 'Battle tank', v: 4400, era: 6, model: 'PANZER2', craft: { top: 15, long: 3.4, wide: 1.72, arm: 6.6, eye: 3, high: 2.4, tracks: 1, heavy: 1 }, hull: 1100, plate: 0.7, turn: 2, low: -0.16, high: 0.45, pivot: [0, 1.42, -0.1], gun: [0, 0.4, 1.1], out: 4.1, side: { ...MG, dmg: 17, rate: 0.11, spread: 0.014, far: 150, at: [0.3, 0.42, 1.2] }, main: { ...SHELL, dmg: 240, blast: 5, rate: 2.6, v: 130 }, make: [{ steel: 32, iron: 18, cloth: 4 }, 27], t: 'Sixty tons of last word.' },
  rocket2: { n: 'Rocket carrier', v: 3900, era: 6, model: 'LAUNCH2', craft: { top: 14, long: 3.3, wide: 1.5, arm: 6.6, eye: 3.3, high: 2.7, tracks: 1, heavy: 1 }, hull: 640, plate: 0.55, turn: 1.4, low: 0.05, high: 1, pivot: [0, 1.5, -1.5], gun: [0, 0.45, -0.7], out: 2.3, main: { ...ROCKETS, dmg: 95, blast: 5, n: 12, gap: 0.16, load: 8, v: 72, g: 20 }, make: [{ steel: 24, iron: 20, cloth: 6 }, 26], t: 'Twelve tubes and one button. The button has a cover, and the cover has a lock. The key is on a string round somebody’s neck.' },
};
export const isMachine = (id) => !!MACHINES[id], PAINT = [[106, 114, 82], [132, 120, 90], [96, 104, 112], [122, 92, 70], [84, 100, 92], [140, 134, 116], [92, 88, 78], [112, 104, 72]];
// What it takes to mend one: for each quarter of the hull, and on top of it for one that has burnt out.
export const MEND = { iron: 2 }, RAISE = { iron: 4, steel: 2 };
// Two bars of iron, one of steel. For what a thing takes: { item: how many }
const BARS = new Set(['iron', 'steel']), ONES = { powder: 'gunpowder', coal: 'coal' };
export const words = (need) => Object.entries(need).map(([k, n]) => (BARS.has(k) ? `${n} ${n > 1 ? 'bars' : 'bar'} of ${k}` : `${n} ${ONES[k] || k}`)).join(' and '), brief = (need) => Object.entries(need).map(([k, n]) => `${n} ${ONES[k] || k}`).join(', '); // and for a small label
export const machinesIn = (add) => { for (const [id, M] of Object.entries(MACHINES)) add(id, M.n, 'place', M.v, { era: M.era, model: M.model, craft: { ...M.craft, seat: [0, 0, 0] }, war: 1, note: M.t }); };
export const plans = (mk) => { for (const [id, M] of Object.entries(MACHINES)) mk(id, M.make[0], 'anvil', { lvl: M.make[1], era: M.era }); };
// ---- where things are
// A body turned the way the shapes are turned on the screen: first to the side (roll), then the nose up (pitch), then round (yaw).
// Its three own directions as [x, y, z]; ahead is (-sin yaw, cos yaw).
export function turned(yaw, pitch = 0, roll = 0) { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), f = (x, y, z) => { const X = x * cr - y * sr, Y = x * sr + y * cr, y2 = Y * cp + z * sp, z2 = z * cp - Y * sp; return [X * cy - z2 * sy, y2, X * sy + z2 * cy]; }; return [f(1, 0, 0), f(0, 1, 0), f(0, 0, 1)]; }
export const into = (M, v) => [0, 1, 2].map((i) => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]), times = (A, B) => B.map((v) => into(A, v));
export const anglesOf = (M) => ({ yaw: Math.atan2(-M[2][0], M[2][2]), pitch: Math.asin(Math.max(-1, Math.min(1, M[2][1]))), roll: Math.atan2(M[0][1], M[1][1]) });
// Everything about a machine that stands at (x, y, z). ty, tp: how far the turret is turned against the hull, and the barrel up.
export function stance(M, q, ty = 0, tp = 0, back = 0) {
  const H = turned(q.yaw, q.pitch || 0, q.roll || 0), at = (F, o, v) => { const p = into(F, v); return [o[0] + p[0], o[1] + p[1], o[2] + p[2]]; }, P = at(H, [q.x, q.y, q.z], M.pivot), T = times(H, turned(ty)), G = at(T, P, M.gun), B = times(T, turned(0, tp)); return { turret: { at: P, ...anglesOf(T) }, barrel: { at: at(B, G, [0, 0, -back]), ...anglesOf(B) }, muzzle: at(B, G, [0, 0, M.out]), ahead: B[2], root: G, side: M.side ? at(T, P, M.side.at) : null };
}
// The way up for something thrown with v that is to come down d metres further and y metres higher: the flat one of the two, or the best there is.
export function lift(d, y, v, g) { const k = v * v, r = k * k - g * (g * d * d + 2 * y * k); return r < 0 ? Math.PI / 4 : Math.atan2(k - Math.sqrt(r), g * d); }
// How a rocket goes there: in a fair curve, over whoever stands in between, as fast as that takes, or as fast as it can. [speed, angle]
export const CURVE = 0.42;
export function lob(d, y, W) { const up = d * Math.tan(CURVE) - y, c = Math.cos(CURVE), v = up > 0.5 ? Math.sqrt(W.g * d * d / (2 * c * c * up)) : 1e9; return v <= W.v ? [Math.max(14, v), v < 14 ? lift(d, y, 14, W.g) : CURVE] : [W.v, lift(d, y, W.v, W.g)]; }
