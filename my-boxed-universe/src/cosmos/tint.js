// Ground and leaves of a planet lean towards its own colours: soil and leaf are [r, g, b, how much].
export const lean = (c, t) => { if (!t || !t[3]) return c; const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], k = t[3]; return [0, 1, 2].map((i) => Math.min(255, c[i] * (1 - k) + l * t[i] * k)); };
// Returns (colour, green 0..1) -> colour. green: how much of the ground there is grown over.
export const tinter = (own) => (!own || !own.soil || !(own.soil[3] || own.leaf[3]) ? (c) => c : (c, green) => { const a = lean(c, own.soil); if (green < 0.02) return a; const b = lean(c, own.leaf); return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * green); });
