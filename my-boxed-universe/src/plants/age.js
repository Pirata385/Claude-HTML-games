// Where a plant is in its life, from the year alone: every plant has its own birthday, hidden in its random numbers.
const fract = (v) => v - Math.floor(v);
export const phaseOf = (q, u) => fract(q * 97.31 + u * 13.17);
// [stage 0-4, how much larger or smaller than the shape of that stage, share of its life that is over]
export function stageAt(f) { return f < 0.06 ? [0, 0.6 + 10.8 * f, f] : f < 0.2 ? [1, 0.8 + (f - 0.06) * 2.8, f] : f < 0.78 ? [2, 0.87 + (f - 0.2) * 0.43, f] : f < 0.94 ? [3, 0.95 + (f - 0.78) * 0.35, f] : [4, 1.01, f]; }
export function ageOf(d, year, q, u) { return d.life > 1e5 ? [2, 1, 0] : stageAt(fract(year / d.life + phaseOf(q, u))); }
// Which life of this spot it is; a new number means that another plant grows there now.
export const lifeOf = (d, year, q, u) => (d.life > 1e5 ? 0 : Math.floor(year / d.life + phaseOf(q, u)));
// Trees come in four shapes: two that stood alone and two that grew in a crowd (their turn is marked with +100).
export const variantOf = (d, rot, u) => { const v = fract(u * 71.7) < 0.5 ? 0 : 1; return d.variants > 2 ? (rot >= 100 ? 2 : 0) + v : d.variants > 1 ? v : 0; };
export const luckOf = (scale) => (scale - 0.78) * 2;
