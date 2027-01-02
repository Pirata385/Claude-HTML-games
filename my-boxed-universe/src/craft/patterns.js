// How garments are cut. Cloth is folded once and only half of the shape is cut, from the hem up to the neck; unfolded it is
// whole. x: 0 at the fold, 1 as wide as it gets, z: -1 at the top, 1 at the hem. wide: its width for its height.
// seam: where it is sewn together, on this side and in the mirror on the other.
export const PATTERNS = {
  shirt: { wide: 1.0, half: [[0.5, 1], [0.5, -0.08], [0.82, 0.34], [1, 0.1], [0.64, -0.7], [0.27, -0.94], [0, -0.74]], seam: [[0.82, 0.34], [0.5, -0.08], [0.5, 1]] },
  dress: { wide: 0.86, half: [[1, 1], [0.4, -0.02], [0.4, -0.3], [0.72, 0], [0.86, -0.22], [0.52, -0.82], [0.24, -0.97], [0, -0.7]], seam: [[0.4, -0.3], [0.4, -0.02], [1, 1]] },
  cloak: { wide: 0.92, half: [[1, 1], [0.84, 0.1], [0.56, -0.62], [0.24, -1], [0, -0.86]], seam: [[1, 1], [0.84, 0.1], [0.56, -0.62], [0.24, -1]] },
  tunic: { wide: 0.95, half: [[0.62, 1], [0.48, 0.02], [0.5, -0.2], [0.84, 0.24], [1, 0], [0.64, -0.74], [0.26, -0.95], [0, -0.72]], seam: [[0.84, 0.24], [0.5, -0.2], [0.48, 0.02], [0.62, 1]] },
  waistcoat: { wide: 0.8, half: [[0.5, 0.92], [0.74, 0.62], [0.7, -0.1], [0.6, -0.4], [0.76, -0.8], [0.34, -0.94], [0, -0.2]], seam: [[0.6, -0.4], [0.7, -0.1], [0.74, 0.62]] },
  coat: { wide: 0.86, half: [[0.74, 1], [0.5, 0.1], [0.5, -0.3], [0.88, 0.26], [1, 0.04], [0.62, -0.8], [0.25, -0.98], [0, -0.5]], seam: [[0.88, 0.26], [0.5, -0.3], [0.5, 0.1], [0.74, 1]] },
  trousers: { wide: 0.62, half: [[0, -0.12], [0.14, 1], [0.84, 1], [1, -0.35], [0.84, -0.96], [0, -0.96]], seam: [[0.84, 1], [1, -0.35], [0.84, -0.96]] },
  skirt: { wide: 0.82, half: [[1, 1], [0.52, -0.7], [0.46, -0.96], [0, -0.96]], seam: [[1, 1], [0.52, -0.7], [0.46, -0.96]] },
  scarf: { wide: 0.3, half: [[1, 1], [1, 0], [1, -1], [0, -1]], seam: [[1, 1], [1, 0], [1, -1]] },
  hood: { wide: 0.86, half: [[1, 1], [0.9, 0.3], [0.62, -0.1], [0.7, -0.7], [0.3, -1], [0, -0.96]], seam: [[1, 1], [0.9, 0.3], [0.62, -0.1]] },
  blanket: { wide: 1.35, half: [[1, 0.82], [1, 0], [1, -0.82], [0.5, -0.82], [0, -0.82]], seam: [[1, 0.82], [1, 0], [1, -0.82]] },
  duelcoat: { wide: 0.9, half: [[0.62, 1], [0.44, 0.1], [0.48, -0.3], [0.86, 0.2], [1, -0.02], [0.62, -0.78], [0.25, -0.97], [0, -0.55]], seam: [[0.86, 0.2], [0.48, -0.3], [0.44, 0.1], [0.62, 1]] },
  huntcape: { wide: 1.15, half: [[1, 0.6], [0.92, -0.1], [0.6, -0.68], [0.22, -0.9], [0, -0.7]], seam: [[1, 0.6], [0.92, -0.1], [0.6, -0.68]] },
  mantle: { wide: 0.92, half: [[0.9, 1], [0.78, 0.2], [1, -0.3], [0.62, -0.8], [0.24, -0.98], [0, -0.78]], seam: [[1, -0.3], [0.78, 0.2], [0.9, 1]] },
  vestment: { wide: 0.88, half: [[0.8, 1], [0.44, 0.1], [0.44, -0.26], [0.9, 0.24], [1, -0.02], [0.6, -0.8], [0.24, -0.96], [0, -0.66]], seam: [[0.9, 0.24], [0.44, -0.26], [0.44, 0.1], [0.8, 1]] },
  vest: { wide: 0.84, half: [[0.74, 0.86], [0.7, 0], [0.62, -0.36], [0.76, -0.78], [0.34, -0.92], [0, -0.3]], seam: [[0.62, -0.36], [0.7, 0], [0.74, 0.86]] },
  racegarb: { wide: 0.78, half: [[0.62, 0.9], [0.66, 0.1], [0.56, -0.3], [0.72, -0.62], [0.42, -0.94], [0.2, -0.94], [0, -0.52]], seam: [[0.56, -0.3], [0.66, 0.1], [0.62, 0.9]] },
  overalls: { wide: 0.72, half: [[0.12, 0.98], [0.68, 1], [0.74, 0], [0.5, -0.36], [0.46, -0.92], [0.24, -0.92], [0, -0.44]], seam: [[0.68, 1], [0.74, 0], [0.5, -0.36]] },
  divedress: { wide: 0.9, half: [[0.14, 0.98], [0.7, 1], [0.74, 0.1], [0.98, -0.5], [0.72, -0.7], [0.5, -0.4], [0.4, -0.94], [0, -0.8]], seam: [[0.5, -0.4], [0.74, 0.1], [0.7, 1]] },
  scuba: { wide: 0.74, half: [[0.1, 0.98], [0.52, 1], [0.56, 0.1], [0.94, -0.46], [0.7, -0.64], [0.46, -0.36], [0.34, -0.96], [0, -0.84]], seam: [[0.46, -0.36], [0.56, 0.1], [0.52, 1]] },
};
// Cut like something else: breeches and leggings like trousers, hoods like a hood.
for (const [k, as] of [['duelhose', 'trousers'], ['wardhose', 'trousers'], ['gravewraps', 'trousers'], ['racehose', 'trousers'], ['fieldhose', 'trousers'], ['headband', 'scarf'], ['hunthood', 'hood'], ['cowl', 'hood']]) PATTERNS[k] = PATTERNS[as];
// Which of them a thing is cut by, or ''. k_duelcoat2 is a duelcoat.
export const patternOf = (id) => { const k = id.replace(/^k_/, '').replace(/[1-3]$/, ''); return PATTERNS[k] ? k : ''; };
// More points along a line, none farther apart than `most`.
export function finer(l, most) { const o = [l[0]]; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / most)); for (let j = 1; j <= n; j++) o.push([a + (c - a) * j / n, b + (d - b) * j / n]); } return o; }
// Both halves as one outline, from the hem on one side to the hem on the other.
export const whole = (P) => [...P.half, ...P.half.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
