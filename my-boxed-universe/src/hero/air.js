// How far up the air of a round world of this side reaches. Above it there is only space.
export const airOf = (side) => Math.min(1700, Math.max(700, side * 0.8));
// How strongly a round world is bent when seen from h metres up (1 / radius). No more than there is may come in sight, so
// the higher the eye, the smaller the ball; at the edge of the air the map has closed around it.
export function roundness(side, h) { const most = side * 0.62, A = airOf(side); let lo = 0.55 / side, hi = Math.PI * 2 / side; const far = (k) => { const R = 1 / k; return R * Math.acos(R / (R + Math.max(1, h))); }; let k = lo; if (far(lo) > most) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (far(m) > most) lo = m; else hi = m; } k = hi; } const t = Math.min(1, Math.max(0, (h / A - 0.55) / 0.45)), e = t * t * (3 - 2 * t); return k + (Math.PI * 2 / side - k) * e; }
